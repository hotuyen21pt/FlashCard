import uuid
from datetime import timedelta
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import auth
from app.config import get_settings
from app.db import get_engine
from app.main import app, today

KEY = ec.generate_private_key(ec.SECP256R1())
client = TestClient(app)


def token(user, key=KEY, minutes=5, **claims):
    from datetime import UTC, datetime

    payload = {
        "sub": str(user),
        "aud": "authenticated",
        "iss": get_settings().issuer,
        "exp": datetime.now(UTC) + timedelta(minutes=minutes),
    } | claims
    return {"Authorization": "Bearer " + jwt.encode(payload, key, algorithm="ES256")}


@pytest.fixture(autouse=True)
def signing_key(monkeypatch):
    signing = SimpleNamespace(key=KEY.public_key())
    fake = SimpleNamespace(get_signing_key_from_jwt=lambda _: signing)
    monkeypatch.setattr(auth, "get_jwks_client", lambda: fake)


@pytest.fixture
def user():
    user_id = uuid.uuid4()
    yield token(user_id)
    with get_engine().begin() as conn:
        conn.execute(text("delete from decks where user_id = :u"), {"u": user_id})


def new_deck(user, **fields):
    body = {"study_date": "2026-12-29"} | fields
    res = client.post("/api/decks", json=body, headers=user)
    assert res.status_code == 201, res.text
    return res.json()


def new_card(user, deck, front="hello", back="xin chào"):
    url = f"/api/decks/{deck['id']}/cards"
    res = client.post(url, json={"front": front, "back": back}, headers=user)
    assert res.status_code == 201, res.text
    return res.json()


def test_title_is_optional(user):
    assert new_deck(user)["title"] is None
    assert new_deck(user, title="   ")["title"] is None
    assert new_deck(user, title=" Từ vựng ")["title"] == "Từ vựng"


def test_card_lifecycle(user):
    deck = new_deck(user)
    card = new_card(user, deck)
    url = f"/api/cards/{card['id']}"
    res = client.put(url, json={"front": "hi", "back": "chào"}, headers=user)
    assert res.json()["front"] == "hi"
    detail = client.get(f"/api/decks/{deck['id']}", headers=user).json()
    assert [c["back"] for c in detail["cards"]] == ["chào"]
    assert client.delete(url, headers=user).status_code == 204
    assert client.get(f"/api/decks/{deck['id']}", headers=user).json()["cards"] == []


def test_review_moves_the_due_date(user):
    deck = new_deck(user)
    card = new_card(user, deck)
    url = f"/api/cards/{card['id']}/review"
    res = client.post(url, json={"rating": "good"}, headers=user).json()
    assert res["due_on"] == str(today() + timedelta(days=1))
    listed = client.get("/api/decks", headers=user).json()
    assert (listed[0]["card_count"], listed[0]["due_count"]) == (1, 0)


def test_deleting_a_deck_removes_its_cards(user):
    deck = new_deck(user)
    card = new_card(user, deck)
    assert client.delete(f"/api/decks/{deck['id']}", headers=user).status_code == 204
    res = client.delete(f"/api/cards/{card['id']}", headers=user)
    assert res.status_code == 404


def test_users_cannot_touch_each_other(user):
    deck = new_deck(user)
    card = new_card(user, deck)
    other = token(uuid.uuid4())
    d, c = f"/api/decks/{deck['id']}", f"/api/cards/{card['id']}"
    body = {"front": "x", "back": "y"}
    attempts = [
        client.get(d, headers=other),
        client.put(d, json={"study_date": "2026-01-01"}, headers=other),
        client.delete(d, headers=other),
        client.post(d + "/cards", json=body, headers=other),
        client.put(c, json=body, headers=other),
        client.delete(c, headers=other),
        client.post(c + "/review", json={"rating": "good"}, headers=other),
    ]
    assert [r.status_code for r in attempts] == [404] * len(attempts)
    assert client.get("/api/decks", headers=other).json() == []


def test_bad_tokens_are_rejected():
    user_id = uuid.uuid4()
    unsigned = jwt.encode({"sub": str(user_id)}, None, algorithm="none")
    bad = [
        {},
        {"Authorization": "Bearer nonsense"},
        {"Authorization": f"Bearer {unsigned}"},
        token(user_id, key=ec.generate_private_key(ec.SECP256R1())),
        token(user_id, minutes=-5),
        token(user_id, aud="anon"),
        token(user_id, iss="https://evil.example/auth/v1"),
        token("not-a-uuid"),
    ]
    for headers in bad:
        assert client.get("/api/decks", headers=headers).status_code == 401


@pytest.mark.parametrize("front", ["", "   ", "x" * 2001, "a\x00b"])
def test_invalid_card_text(user, front):
    deck = new_deck(user)
    url = f"/api/decks/{deck['id']}/cards"
    res = client.post(url, json={"front": front, "back": "b"}, headers=user)
    assert res.status_code == 422
