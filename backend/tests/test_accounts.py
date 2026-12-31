import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db import get_engine
from app.main import app, router
from conftest import token
from test_api import PROGRESS, new_card, new_deck

NOBODY = TestClient(app)
ENDPOINT = {"endpoint": "https://fcm.googleapis.com/fcm/send/x"}


def test_every_address_needs_an_account():
    public = {"/api/health", "/api/push/tick"}
    checked = 0
    for route in router.routes:
        if route.path in public:
            continue
        path = route.path
        for name in ("deck_id", "card_id", "device_id"):
            path = path.replace("{%s}" % name, str(uuid.uuid4()))
        for method in route.methods - {"HEAD", "OPTIONS"}:
            assert NOBODY.request(method, path).status_code == 401, (method, path)
            checked += 1
    assert checked >= 14


def test_bad_tokens_are_refused():
    me = uuid.uuid4()
    stranger = ec.generate_private_key(ec.SECP256R1())
    claims = {"sub": str(me), "aud": "authenticated"}
    bad = [
        "x",
        token(me, exp=int(time.time()) - 5),
        token(me, aud="anon"),
        token(me, iss="https://evil.example/auth/v1"),
        token("not-an-id"),
        token(me, key=stranger),
        jwt.encode(claims, None, algorithm="none"),
        jwt.encode(claims, "x" * 40, algorithm="HS256"),
    ]
    for value in bad:
        headers = {"Authorization": f"Bearer {value}"}
        assert NOBODY.get("/api/decks", headers=headers).status_code == 401, value


def test_people_only_see_their_own(sign_in):
    ann, bob = sign_in(), sign_in()
    deck = new_deck(ann, title="Ann")
    card = new_card(ann, deck)
    mine = new_deck(bob, title="Bob")
    for path in ("/api/decks", "/api/library"):
        assert [d["title"] for d in ann.get(path).json()] == ["Ann"]
        assert [d["title"] for d in bob.get(path).json()] == ["Bob"]

    deck_url, card_url = f"/api/decks/{deck['id']}", f"/api/cards/{card['id']}"
    text_ = {"front": "x", "back": "x"}
    tries = [
        bob.get(deck_url),
        bob.put(deck_url, json={"study_date": "2026-12-29", "title": "x"}),
        bob.delete(deck_url),
        bob.post(f"{deck_url}/cards", json=text_),
        bob.put(card_url, json=text_),
        bob.post(f"{card_url}/review", json={"rating": "easy"}),
        bob.delete(card_url),
    ]
    assert [res.status_code for res in tries] == [404] * len(tries)
    # Taking the id of someone else's card does not reveal or change it.
    res = bob.post(f"/api/decks/{mine['id']}/cards", json=text_ | {"id": card["id"]})
    assert res.status_code == 409
    assert ann.get(deck_url).json()["cards"] == [card]


def test_progress_is_personal_even_on_one_device(sign_in):
    ann, bob = sign_in(), sign_in()
    url = f"/api/progress/{uuid.uuid4()}"
    assert ann.put(url, json=PROGRESS).status_code == 204
    assert bob.get("/api/progress").json() == []
    assert bob.put(url, json=PROGRESS | {"right": 1}).status_code == 204
    assert [row["data"]["right"] for row in ann.get("/api/progress").json()] == [11]
    assert [row["data"]["right"] for row in bob.get("/api/progress").json()] == [1]


def test_decks_without_an_owner_are_hidden(client):
    with get_engine().begin() as conn:
        query = text("insert into decks (study_date) values ('2026-12-29') returning id")
        old = conn.scalar(query)
    try:
        assert client.get("/api/decks").json() == []
        assert client.get(f"/api/decks/{old}").status_code == 404
    finally:
        with get_engine().begin() as conn:
            conn.execute(text("delete from decks where id = :id"), {"id": old})


@pytest.mark.parametrize("value", ["", "Bearer ", "Bearer x", "Bearer é"])
def test_only_the_timer_may_send(value):
    headers = {"Authorization": value.encode()}
    assert NOBODY.post("/api/push/tick", headers=headers).status_code == 401
