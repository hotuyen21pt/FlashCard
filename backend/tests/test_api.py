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


PROGRESS = {
    "log": {"2026-12-29": 12, "2026-12-30": 3},
    "right": 11,
    "best_combo": 6,
    "plants": [
        {
            "deck_id": str(uuid.uuid4()),
            "color": 2,
            "picture": 0,
            "times": 1,
            "last": "2026-12-30",
        }
    ],
    "badges": {"first": "2026-12-29"},
    "tree_days": 2,
    "tree_last": "2026-12-30",
}


@pytest.fixture
def device():
    device_id = str(uuid.uuid4())
    yield device_id
    with get_engine().begin() as conn:
        query = text("delete from progress where device_id = :id")
        conn.execute(query, {"id": device_id})


def saved_progress(device):
    rows = client.get("/api/progress").json()
    return [row["data"] for row in rows if row["device_id"] == device]


def test_progress_is_kept_for_each_device(device):
    url = f"/api/progress/{device}"
    assert client.put(url, json=PROGRESS).status_code == 204
    assert saved_progress(device) == [PROGRESS]
    assert client.put(url, json=PROGRESS | {"right": 20}).status_code == 204
    assert saved_progress(device) == [PROGRESS | {"right": 20}]


@pytest.mark.parametrize(
    "bad",
    [
        {"right": -1},
        {"log": {"not a day": 1}},
        {"badges": {"<script>": "2026-12-29"}},
        {"plants": PROGRESS["plants"] * 501},
        {"tree_last": "x"},
    ],
)
def test_bad_progress_is_refused(device, bad):
    url = f"/api/progress/{device}"
    assert client.put(url, json=PROGRESS | bad).status_code == 422
    assert saved_progress(device) == []


def test_missing_table_does_not_break_the_rest(created_decks, device):
    rename = "alter table {} rename to {}"
    with get_engine().begin() as conn:
        conn.execute(text(rename.format("progress", "progress_away")))
    try:
        assert client.get("/api/progress").status_code == 503
        url = f"/api/progress/{device}"
        assert client.put(url, json=PROGRESS).status_code == 503
        assert new_deck(created_decks)["id"]
        assert client.get("/api/library").status_code == 200
    finally:
        with get_engine().begin() as conn:
            conn.execute(text(rename.format("progress_away", "progress")))


ENTRY = {
    "word": "borrow",
    "sounds": [{"region": "UK", "text": "/ˈbɒrəʊ/"}],
    "senses": [
        {
            "kind": "động từ",
            "meaning": "To receive for a time.",
            "examples": ["Can I borrow a sheet of paper?"],
            "synonyms": ["adopt", "use"],
        }
    ],
}


def test_dictionary_entry_is_kept(created_decks):
    deck = new_deck(created_decks)
    url = f"/api/decks/{deck['id']}/cards"
    body = {"front": "borrow", "back": "mượn"}
    card = client.post(url, json=body | {"entry": ENTRY}).json()
    assert card["entry"] == ENTRY
    card_url = f"/api/cards/{card['id']}"
    # An older app sends no entry: it stays. Null takes it away.
    assert client.put(card_url, json=body).json()["entry"] == ENTRY
    review = client.post(f"{card_url}/review", json={"rating": "good"})
    assert review.json()["entry"] == ENTRY
    assert client.get("/api/library").status_code == 200
    assert client.put(card_url, json=body | {"entry": None}).json()["entry"] is None
    assert client.post(url, json=body).json()["entry"] is None


@pytest.mark.parametrize(
    "change",
    [
        {"word": ""},
        {"word": "a\x00"},
        {"word": "a" * 101},
        {"sounds": [{"region": "XX", "text": "a"}]},
        {"senses": ENTRY["senses"] * 7},
        {"senses": [ENTRY["senses"][0] | {"meaning": "a" * 501}]},
        {"senses": [ENTRY["senses"][0] | {"synonyms": ["a"] * 7}]},
    ],
)
def test_bad_dictionary_entry_is_refused(created_decks, change):
    deck = new_deck(created_decks)
    body = {"front": "borrow", "back": "mượn", "entry": ENTRY | change}
    res = client.post(f"/api/decks/{deck['id']}/cards", json=body)
    assert res.status_code == 422


def test_largest_dictionary_entry_fits(created_decks):
    deck = new_deck(created_decks)
    sense = {
        "kind": "字" * 40,
        "meaning": "字" * 500,
        "examples": ["字" * 300] * 2,
        "synonyms": ["字" * 60] * 6,
    }
    entry = {"word": "字" * 100, "sounds": [], "senses": [sense] * 6}
    body = {"front": "字", "back": "chữ", "entry": entry}
    res = client.post(f"/api/decks/{deck['id']}/cards", json=body)
    assert res.status_code == 201


def test_shelf_and_goal_are_kept(device):
    url = f"/api/progress/{device}"
    ids = [str(uuid.uuid4()) for _ in range(2)]
    extra = {
        "shelf": {"order": ids, "pinned": ids[:1], "at": 1_798_000_000_000},
        "goal": {"cards": 30, "at": 1_798_000_000_000},
    }
    assert client.put(url, json=PROGRESS | extra).status_code == 204
    assert saved_progress(device) == [PROGRESS | extra]


@pytest.mark.parametrize(
    "bad",
    [
        {"goal": {"cards": 0, "at": 1}},
        {"goal": {"cards": 20, "at": -1}},
        {"shelf": {"order": ["x"], "pinned": [], "at": 1}},
        {"shelf": {"order": [str(uuid.UUID(int=1))] * 501, "pinned": [], "at": 1}},
    ],
)
def test_bad_shelf_or_goal_is_refused(device, bad):
    assert client.put(f"/api/progress/{device}", json=PROGRESS | bad).status_code == 422


def test_card_tells_its_interval(created_decks):
    card = new_card(new_deck(created_decks))
    assert card["interval_days"] == 0
    url = f"/api/cards/{card['id']}/review"
    assert client.post(url, json={"rating": "good"}).json()["interval_days"] == 1
