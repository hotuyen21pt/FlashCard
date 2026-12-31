import logging
import secrets
import uuid
from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.orm import Session

from . import push
from .auth import UserId
from .config import get_settings
from .db import Card, Deck, Progress, PushDevice, get_db
from .scheduler import RECALLS, first_recall, next_recall, schedule
from .schemas import (
    CardIn,
    CardOut,
    DeckDetail,
    DeckIn,
    DeckOut,
    NewCardIn,
    ProgressIn,
    ProgressOut,
    PushDeviceIn,
    PushTarget,
    ReviewIn,
)

logger = logging.getLogger(__name__)

MAX_DEVICES = 200
MAX_PUSH_DEVICES = 10

app = FastAPI(title="Flashcard API", docs_url=None, redoc_url=None, openapi_url=None)
router = APIRouter(prefix="/api")
Db = Annotated[Session, Depends(get_db)]


@app.middleware("http")
async def no_store(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"  # ASVS 14.3.2
    response.headers["X-Content-Type-Options"] = "nosniff"  # ASVS 3.4.4
    return response


@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    # ASVS 16.5.1: the details go to the server log only.
    logger.error("Unhandled error on %s", request.url.path, exc_info=exc)
    return JSONResponse({"detail": "Máy chủ gặp lỗi. Hãy thử lại."}, status_code=500)


@app.exception_handler(ProgrammingError)
async def old_database(request: Request, exc: ProgrammingError) -> JSONResponse:
    # Most likely a file in supabase/migrations was not run yet.
    logger.error("Database schema problem on %s", request.url.path, exc_info=exc)
    return JSONResponse({"detail": "Máy chủ chưa sẵn sàng."}, status_code=503)


def local_now() -> datetime:
    return datetime.now(get_settings().timezone)


def today() -> date:
    return local_now().date()


# ASVS 8.2.2: another user's deck or card looks the same as one that does not exist.
def get_deck_or_404(db: Session, user_id: uuid.UUID, deck_id: uuid.UUID) -> Deck:
    deck = db.get(Deck, deck_id)
    if deck is None or deck.user_id != user_id:
        raise HTTPException(404, "Không tìm thấy bộ thẻ.")
    return deck


def get_card_or_404(db: Session, user_id: uuid.UUID, card_id: uuid.UUID) -> Card:
    card = db.scalar(
        select(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .where(Card.id == card_id, Deck.user_id == user_id)
        .with_for_update(of=Card)
    )
    if card is None:
        raise HTTPException(404, "Không tìm thấy thẻ.")
    return card


def card_out(card: Card) -> CardOut:
    now = local_now()
    recall_due = card.recall_at is not None and card.recall_at <= now
    return CardOut(
        id=card.id,
        deck_id=card.deck_id,
        front=card.front,
        back=card.back,
        due_on=card.due_on,
        is_due=card.due_on <= now.date() or recall_due,
        interval_days=card.interval_days,
        recall_at=card.recall_at,
        entry=card.entry,
    )


def deck_fields(deck: Deck) -> dict:
    return {
        "id": deck.id,
        "title": deck.title,
        "study_date": deck.study_date,
        "front_lang": deck.front_lang,
        "back_lang": deck.back_lang,
        "color": deck.color,
        "picture": deck.picture,
    }


def deck_detail(db: Session, deck: Deck) -> DeckDetail:
    rows = db.scalars(
        select(Card).where(Card.deck_id == deck.id).order_by(Card.created_at, Card.id)
    )
    return with_cards(deck, rows)


def with_cards(deck: Deck, rows: Iterable[Card]) -> DeckDetail:
    cards = [card_out(card) for card in rows]
    return DeckDetail(
        **deck_fields(deck),
        card_count=len(cards),
        due_count=sum(card.is_due for card in cards),
        cards=cards,
    )


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/decks")
def list_decks(user_id: UserId, db: Db) -> list[DeckOut]:
    rows = db.execute(
        select(
            Deck,
            func.count(Card.id),
            func.count(Card.id).filter(push.is_due(local_now())),
        )
        .outerjoin(Card, Card.deck_id == Deck.id)
        .where(Deck.user_id == user_id)
        .group_by(Deck.id)
        .order_by(Deck.study_date.desc(), Deck.created_at.desc())
    )
    return [
        DeckOut(**deck_fields(deck), card_count=total, due_count=due)
        for deck, total, due in rows
    ]


@router.get("/library")
def library(user_id: UserId, db: Db) -> list[DeckDetail]:
    """Every deck with its cards, so that the browser can keep a copy for offline use."""
    cards = defaultdict(list)
    rows = db.scalars(
        select(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .where(Deck.user_id == user_id)
        .order_by(Card.created_at, Card.id)
    )
    for card in rows:
        cards[card.deck_id].append(card)
    decks = db.scalars(
        select(Deck)
        .where(Deck.user_id == user_id)
        .order_by(Deck.study_date.desc(), Deck.created_at.desc())
    )
    return [with_cards(deck, cards[deck.id]) for deck in decks]


@router.post("/decks", status_code=201)
def create_deck(body: DeckIn, user_id: UserId, db: Db) -> DeckDetail:
    deck = Deck(user_id=user_id, **body.model_dump())
    db.add(deck)
    db.commit()
    return deck_detail(db, deck)


@router.get("/decks/{deck_id}")
def get_deck(deck_id: uuid.UUID, user_id: UserId, db: Db) -> DeckDetail:
    return deck_detail(db, get_deck_or_404(db, user_id, deck_id))


@router.put("/decks/{deck_id}")
def update_deck(deck_id: uuid.UUID, body: DeckIn, user_id: UserId, db: Db) -> DeckDetail:
    deck = get_deck_or_404(db, user_id, deck_id)
    # Only what was sent: an older version of the app does not know every field.
    for name, value in body.model_dump(exclude_unset=True).items():
        setattr(deck, name, value)
    db.commit()
    return deck_detail(db, deck)


@router.delete("/decks/{deck_id}", status_code=204)
def delete_deck(deck_id: uuid.UUID, user_id: UserId, db: Db) -> None:
    db.delete(get_deck_or_404(db, user_id, deck_id))
    db.commit()


@router.post("/decks/{deck_id}/cards", status_code=201)
def create_card(deck_id: uuid.UUID, body: NewCardIn, user_id: UserId, db: Db) -> CardOut:
    get_deck_or_404(db, user_id, deck_id)
    card_id = body.id or uuid.uuid4()
    fields = body.model_dump(exclude={"id"})
    card = Card(id=card_id, deck_id=deck_id, due_on=today(), **fields)
    db.add(card)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        # The same card sent again, because its first answer got lost on the way.
        card = db.get(Card, card_id)
        if card is None or card.deck_id != deck_id:
            raise HTTPException(409, "Không thêm được thẻ này. Hãy thử lại.") from None
    return card_out(card)


@router.put("/cards/{card_id}")
def update_card(card_id: uuid.UUID, body: CardIn, user_id: UserId, db: Db) -> CardOut:
    card = get_card_or_404(db, user_id, card_id)
    # Only what was sent: an older version of the app does not know about "entry".
    for name, value in body.model_dump(exclude_unset=True).items():
        setattr(card, name, value)
    db.commit()
    return card_out(card)


@router.delete("/cards/{card_id}", status_code=204)
def delete_card(card_id: uuid.UUID, user_id: UserId, db: Db) -> None:
    db.delete(get_card_or_404(db, user_id, card_id))
    db.commit()


@router.post("/cards/{card_id}/review")
def review_card(card_id: uuid.UUID, body: ReviewIn, user_id: UserId, db: Db) -> CardOut:
    card = get_card_or_404(db, user_id, card_id)
    if body.id is not None and body.id == card.last_review:
        return card_out(card)
    card.last_review = body.id
    now = local_now()
    short = card.recall_at is not None and card.due_on > now.date()
    if short and body.rating != "again":
        # Remembering it on the same day must not push its next day further away.
        step = next_recall(body.rating, card.recall_step or 0, now < card.recall_at)
    else:
        step = first_recall(body.rating, card.interval_days)
        card.interval_days, card.ease = schedule(
            body.rating, card.interval_days, card.ease
        )
        card.due_on = now.date() + timedelta(days=card.interval_days)
    card.recall_step = step
    card.recall_at = None if step is None else now + RECALLS[step]
    db.commit()
    return card_out(card)


@router.get("/progress")
def list_progress(user_id: UserId, db: Db) -> list[ProgressOut]:
    rows = db.scalars(
        select(Progress)
        .where(Progress.user_id == user_id)
        .order_by(Progress.updated_at.desc())
        .limit(MAX_DEVICES)
    )
    return [ProgressOut(device_id=row.device_id, data=row.data) for row in rows]


@router.put("/progress/{device_id}", status_code=204)
def save_progress(device_id: uuid.UUID, body: ProgressIn, user_id: UserId, db: Db) -> None:
    data = body.model_dump(mode="json", exclude_unset=True)
    db.execute(
        insert(Progress)
        .values(user_id=user_id, device_id=device_id, data=data)
        .on_conflict_do_update(
            index_elements=[Progress.user_id, Progress.device_id],
            set_={"data": data, "updated_at": func.now()},
        )
    )
    db.commit()


# ---- Reminders ----


def get_push_device(db: Session, user_id: uuid.UUID, endpoint: str) -> PushDevice:
    device = db.get(PushDevice, endpoint)
    if device is None or device.user_id != user_id:
        raise HTTPException(404, "Máy này chưa bật nhắc ôn.")
    return device


@router.get("/push/key")
def push_key(user_id: UserId) -> dict[str, str]:
    return {"key": push.public_key()}


@router.put("/push", status_code=204)
def save_push_device(body: PushDeviceIn, user_id: UserId, db: Db) -> None:
    others = select(func.count()).where(
        PushDevice.user_id == user_id, PushDevice.endpoint != body.endpoint
    )
    if db.scalar(others) >= MAX_PUSH_DEVICES:  # ASVS 2.4.1
        raise HTTPException(409, "Đã có quá nhiều máy bật nhắc ôn.")
    # The address belongs to the browser: it follows whoever is signed in there now.
    fields = {"user_id": user_id} | body.model_dump(exclude={"endpoint"})
    db.execute(
        insert(PushDevice)
        # The first reminder about the cards of a day comes tomorrow.
        .values(endpoint=body.endpoint, daily_on=today(), **fields)
        .on_conflict_do_update(index_elements=[PushDevice.endpoint], set_=fields)
    )
    db.commit()


# The address works like a password, so it is never part of a URL (ASVS 14.2.1).
@router.post("/push/remove", status_code=204)
def remove_push_device(body: PushTarget, user_id: UserId, db: Db) -> None:
    device = db.get(PushDevice, body.endpoint)
    if device is not None and device.user_id == user_id:
        db.delete(device)
        db.commit()


@router.post("/push/test", status_code=204)
def test_push(body: PushTarget, user_id: UserId, db: Db) -> None:
    device = get_push_device(db, user_id, body.endpoint)
    message = push.Message(
        title="Nhắc ôn đã bật",
        body="Khi có thẻ sắp quên, máy này sẽ nhận thông báo như thế này.",
        url="/",
    )
    result = push.send(device, message)
    if result == "gone":
        db.delete(device)
        db.commit()
        raise HTTPException(404, "Máy này không còn nhận thông báo. Hãy bật lại.")
    if result == "failed":
        raise HTTPException(502, "Chưa gửi được thông báo. Hãy thử lại sau.")


@router.post("/push/tick")
def push_tick(
    db: Db, authorization: Annotated[str, Header(max_length=200)] = ""
) -> dict[str, int]:
    """Called every few minutes by the timer in supabase/migrations/0006_reminders.sql."""
    secret = push.read_secret(db, "cron")
    # ASVS 8.2.1, 11.2.4: only the timer knows the secret; compared in constant time.
    expected = f"Bearer {secret}".encode()
    if not secret or not secrets.compare_digest(authorization.encode(), expected):
        raise HTTPException(401, "Không được phép.")
    return {"sent": push.send_reminders(db, local_now())}


app.include_router(router)
