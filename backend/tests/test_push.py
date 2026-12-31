import base64
import json
import os
from datetime import datetime, timedelta

import http_ece
import pytest
import requests
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from sqlalchemy import select, text, update
from sqlalchemy.orm import Session

from app import main, push
from app.config import get_settings
from app.db import Card, PushDevice, get_engine
from test_api import new_card, new_deck

BROWSER = ec.generate_private_key(ec.SECP256R1())
AUTH = os.urandom(16)
POINT = BROWSER.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
DEVICE = {
    "endpoint": "https://fcm.googleapis.com/fcm/send/abc",
    "p256dh": push.encode(POINT),
    "auth": push.encode(AUTH),
}


@pytest.fixture
def clock(monkeypatch):
    """A clock that the test moves, starting at nine in the morning."""

    class Clock:
        now = datetime(2027, 3, 1, 9, 0, tzinfo=get_settings().timezone)

        def forward(self, **time):
            self.now += timedelta(**time)

    clock = Clock()
    monkeypatch.setattr(main, "local_now", lambda: clock.now)
    return clock


@pytest.fixture
def outside(monkeypatch):
    """Instead of the push service: keeps what it got and answers with .status."""

    class Outside:
        status = 201
        sent = []

    outside = Outside()
    outside.sent = []

    def post(session, url, data=None, headers=None, **options):
        assert session.max_redirects == 0 and options["timeout"]
        outside.sent.append((url, data, headers))
        answer = requests.Response()
        answer.status_code = outside.status
        return answer

    monkeypatch.setattr(requests.Session, "post", post)
    return outside


def tick(clock):
    with Session(get_engine(), expire_on_commit=False) as db:
        return push.send_reminders(db, clock.now)


def add_device(client, clock, **fields):
    assert client.put("/api/push", json=DEVICE | fields).status_code == 204
    # The database has its own clock.
    with Session(get_engine()) as db:
        db.execute(update(PushDevice).values(last_sent=clock.now))
        db.commit()


def rate(client, card, rating="good"):
    res = client.post(f"/api/cards/{card['id']}/review", json={"rating": rating})
    return res.json()


def read(sent):
    _, data, _ = sent
    clear = http_ece.decrypt(data, private_key=BROWSER, auth_secret=AUTH, version="aes128gcm")
    return json.loads(clear)


def test_new_card_comes_back_twice_on_its_day(client, clock):
    card = new_card(client, new_deck(client))
    seen = rate(client, card)
    assert (seen["is_due"], seen["interval_days"]) == (False, 1)
    clock.forward(minutes=19)
    assert client.get("/api/decks").json()[0]["due_count"] == 0
    clock.forward(minutes=1)
    assert client.get("/api/decks").json()[0]["due_count"] == 1
    assert client.get("/api/library").json()[0]["cards"][0]["is_due"]
    # The short review does not push the next day away.
    again = rate(client, card)
    assert (again["is_due"], again["due_on"]) == (False, seen["due_on"])
    clock.forward(hours=8)
    assert client.get("/api/decks").json()[0]["due_count"] == 1
    last = rate(client, card)
    assert (last["recall_at"], last["due_on"]) == (None, seen["due_on"])
    clock.forward(days=1)
    assert rate(client, card)["interval_days"] == 3


def test_early_look_restarts_the_wait(client, clock):
    card = new_card(client, new_deck(client))
    first = rate(client, card)
    clock.forward(minutes=5)
    early = rate(client, card)
    assert early["due_on"] == first["due_on"]
    clock.forward(minutes=16)
    assert client.get("/api/decks").json()[0]["due_count"] == 0
    clock.forward(minutes=4)
    assert client.get("/api/decks").json()[0]["due_count"] == 1


def test_forgetting_and_easy(client, clock):
    deck = new_deck(client)
    easy = rate(client, new_card(client, deck), "easy")
    assert (easy["recall_at"], easy["interval_days"]) == (None, 3)
    card = new_card(client, deck)
    rate(client, card)
    clock.forward(minutes=30)
    forgotten = rate(client, card, "again")
    assert forgotten["is_due"] and forgotten["interval_days"] == 0
    assert rate(client, card)["interval_days"] == 1


def test_reminder_after_a_session(client, clock, outside):
    deck = new_deck(client, title="IELTS")
    add_device(client, clock)
    for _ in range(3):
        rate(client, new_card(client, deck))
        clock.forward(minutes=3)
    # The first card is back, but the others follow soon.
    clock.forward(minutes=12)
    assert tick(clock) == 0
    clock.forward(minutes=6)
    assert tick(clock) == 1
    assert tick(clock) == 0
    message = read(outside.sent[0])
    assert message["title"] == "IELTS: 3 thẻ cần ôn"
    assert message["url"] == f"/decks/{deck['id']}/study?due=1"
    headers = outside.sent[0][2]
    assert headers["ttl"] == str(3 * 3600)
    assert "authorization" in {name.lower() for name in headers}


def test_long_session_does_not_hold_the_reminder_back(client, clock, outside):
    deck = new_deck(client)
    add_device(client, clock)
    sent = []
    for minute in range(0, 50, 5):
        rate(client, new_card(client, deck))
        if tick(clock):
            sent.append(minute)
        clock.forward(minutes=5)
    assert sent == [40]


def test_no_reminder_when_it_was_studied(client, clock, outside):
    card = new_card(client, new_deck(client))
    add_device(client, clock)
    rate(client, card)
    clock.forward(minutes=20)
    rate(client, card)
    clock.forward(minutes=5)
    assert tick(clock) == 0


def test_quiet_at_night_then_once_in_the_morning(client, clock, outside):
    card = new_card(client, new_deck(client))
    add_device(client, clock)
    clock.forward(hours=12, minutes=50)
    rate(client, card)
    for _ in range(150):
        clock.forward(minutes=5)
        if tick(clock):
            break
    assert (clock.now.hour, clock.now.minute) == (7, 0)
    clock.forward(minutes=5)
    assert tick(clock) == 0


def test_at_most_three_a_day(client, clock, outside):
    deck = new_deck(client)
    add_device(client, clock, from_hour=0, to_hour=24)
    for _ in range(5):
        rate(client, new_card(client, deck))
        clock.forward(minutes=30)
        tick(clock)
    assert len(outside.sent) == 3
    clock.forward(days=1)
    assert tick(clock) == 1


def test_nobody_hears_about_the_cards_of_others(sign_in, clock, outside):
    ann, bob = sign_in(), sign_in()
    add_device(bob, clock)
    rate(ann, new_card(ann, new_deck(ann)))
    clock.forward(minutes=30)
    assert tick(clock) == 0
    clock.forward(days=1)
    assert tick(clock) == 0


def test_the_device_follows_who_is_signed_in(sign_in, clock, outside):
    ann, bob = sign_in(), sign_in()
    add_device(ann, clock)
    target = {"endpoint": DEVICE["endpoint"]}
    assert bob.post("/api/push/test", json=target).status_code == 404
    assert bob.post("/api/push/remove", json=target).status_code == 204
    assert ann.post("/api/push/test", json=target).status_code == 204
    add_device(bob, clock)
    assert ann.post("/api/push/test", json=target).status_code == 404
    assert bob.post("/api/push/remove", json=target).status_code == 204
    assert bob.post("/api/push/test", json=target).status_code == 404


@pytest.mark.parametrize("status, stays", [(410, False), (404, False), (500, True)])
def test_a_device_that_is_gone_is_forgotten(client, clock, outside, status, stays):
    add_device(client, clock)
    rate(client, new_card(client, new_deck(client)))
    clock.forward(minutes=20)
    outside.status = status
    assert tick(clock) == 0
    with Session(get_engine()) as db:
        found = db.scalar(select(PushDevice).where(PushDevice.user_id == client.user_id))
    assert (found is not None) == stays


@pytest.mark.parametrize(
    "bad",
    [
        {"endpoint": "http://fcm.googleapis.com/x"},
        {"endpoint": "https://169.254.169.254/latest"},
        {"endpoint": "https://fcm.googleapis.com.evil.example/x"},
        {"endpoint": "https://evil-push.apple.com.example/x"},
        {"endpoint": "https://evilnotify.windows.com/x"},
        {"endpoint": "https://user@fcm.googleapis.com/x"},
        {"endpoint": "https://fcm.googleapis.com:8443/x"},
        {"endpoint": "https://evil.example\\@fcm.googleapis.com/x"},
        {"p256dh": base64.urlsafe_b64encode(b"\x04" + b"\x01" * 64).decode()},
        {"auth": "x"},
        {"from_hour": 9, "to_hour": 9},
        {"to_hour": 25},
    ],
)
def test_bad_devices_are_refused(client, bad):
    assert client.put("/api/push", json=DEVICE | bad).status_code == 422


def test_limit_of_devices(client):
    for i in range(12):
        res = client.put("/api/push", json=DEVICE | {"endpoint": f"{DEVICE['endpoint']}{i}"})
        assert res.status_code == (204 if i < 10 else 409)


def test_the_key_stays_the_same(client):
    key = client.get("/api/push/key").json()["key"]
    push.private_key.cache_clear()
    assert client.get("/api/push/key").json()["key"] == key
    assert push.is_public_key(key)


def test_the_timer_gets_in(client):
    with get_engine().connect() as conn:
        secret = conn.scalar(text("select value from app_secrets where name = 'cron'"))
    headers = {"Authorization": f"Bearer {secret}"}
    res = client.post("/api/push/tick", headers=headers)
    assert (res.status_code, set(res.json())) == (200, {"sent"})


def test_old_card_has_no_short_reviews(client, clock):
    card = new_card(client, new_deck(client))
    with Session(get_engine()) as db:
        db.execute(update(Card).where(Card.id == card["id"]).values(interval_days=8))
        db.commit()
    assert rate(client, card)["recall_at"] is None
