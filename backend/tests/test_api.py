import uuid
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db import get_engine
from app.main import app, today

client = TestClient(app)


@pytest.fixture(autouse=True)
def created_decks():
    deck_ids = []
    yield deck_ids
    with get_engine().begin() as conn:
        conn.execute(text("delete from decks where id = any(:ids)"), {"ids": deck_ids})


def new_deck(created_decks, **fields):
    body = {"study_date": "2026-12-29"} | fields
    res = client.post("/api/decks", json=body)
    assert res.status_code == 201, res.text
    created_decks.append(res.json()["id"])
    return res.json()


def new_card(deck, front="hello", back="xin chào"):
    url = f"/api/decks/{deck['id']}/cards"
    res = client.post(url, json={"front": front, "back": back})
    assert res.status_code == 201, res.text
    return res.json()


def test_title_is_optional(created_decks):
    assert new_deck(created_decks)["title"] is None
    assert new_deck(created_decks, title="   ")["title"] is None
    assert new_deck(created_decks, title=" Từ vựng ")["title"] == "Từ vựng"


def test_card_lifecycle(created_decks):
    deck = new_deck(created_decks)
    card = new_card(deck)
    url = f"/api/cards/{card['id']}"
    res = client.put(url, json={"front": "hi", "back": "chào"})
    assert res.json()["front"] == "hi"
    detail = client.get(f"/api/decks/{deck['id']}").json()
    assert [c["back"] for c in detail["cards"]] == ["chào"]
    assert client.delete(url).status_code == 204
    assert client.get(f"/api/decks/{deck['id']}").json()["cards"] == []


def test_review_moves_the_due_date(created_decks):
    deck = new_deck(created_decks)
    card = new_card(deck)
    url = f"/api/cards/{card['id']}/review"
    res = client.post(url, json={"rating": "good"}).json()
    assert res["due_on"] == str(today() + timedelta(days=1))
    listed = client.get("/api/decks").json()
    assert (listed[0]["card_count"], listed[0]["due_count"]) == (1, 0)


def test_deleting_a_deck_removes_its_cards(created_decks):
    deck = new_deck(created_decks)
    card = new_card(deck)
    assert client.delete(f"/api/decks/{deck['id']}").status_code == 204
    res = client.delete(f"/api/cards/{card['id']}")
    assert res.status_code == 404


@pytest.mark.parametrize("front", ["", "   ", "x" * 2001, "a\x00b"])
def test_invalid_card_text(created_decks, front):
    deck = new_deck(created_decks)
    url = f"/api/decks/{deck['id']}/cards"
    res = client.post(url, json={"front": front, "back": "b"})
    assert res.status_code == 422


def test_sending_twice_counts_once(created_decks):
    deck, other = new_deck(created_decks), new_deck(created_decks)
    url = f"/api/decks/{deck['id']}/cards"
    body = {"id": str(uuid.uuid4()), "front": "a", "back": "b"}
    assert client.post(url, json=body).status_code == 201
    assert client.post(url, json=body).json()["id"] == body["id"]
    assert len(client.get(f"/api/decks/{deck['id']}").json()["cards"]) == 1
    res = client.post(f"/api/decks/{other['id']}/cards", json=body)
    assert res.status_code == 409

    review = f"/api/cards/{body['id']}/review"
    first, second = ({"id": str(uuid.uuid4()), "rating": "good"} for _ in range(2))
    due = [client.post(review, json=r).json()["due_on"] for r in (first, first, second)]
    assert due == [str(today() + timedelta(days=n)) for n in (1, 1, 3)]


def test_cover_choice(created_decks):
    deck = new_deck(created_decks, color=2, picture=5)
    assert (deck["color"], deck["picture"]) == (2, 5)
    url = f"/api/decks/{deck['id']}"
    # An older version of the app leaves the cover out. That must not reset it.
    res = client.put(url, json={"title": "x", "study_date": "2026-12-29"}).json()
    assert (res["title"], res["color"], res["picture"]) == ("x", 2, 5)
    bad = {"study_date": "2026-12-29", "color": 6}
    assert client.put(url, json=bad).status_code == 422


def test_library_has_every_deck_with_its_cards(created_decks):
    full, empty = new_deck(created_decks), new_deck(created_decks)
    card = new_card(full)
    found = {deck["id"]: deck for deck in client.get("/api/library").json()}
    assert [c["id"] for c in found[full["id"]]["cards"]] == [card["id"]]
    assert found[full["id"]]["due_count"] == 1
    assert found[empty["id"]]["cards"] == []
