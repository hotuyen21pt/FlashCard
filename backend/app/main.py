import logging
import uuid
from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.orm import Session

from .config import get_settings
from .db import Card, Deck, Progress, get_db
from .scheduler import schedule
from .schemas import (
    CardIn,
    CardOut,
    DeckDetail,
    DeckIn,
    DeckOut,
    NewCardIn,
    ProgressIn,
    ProgressOut,
    ReviewIn,
)

logger = logging.getLogger(__name__)

MAX_DEVICES = 200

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


def today() -> date:
    return datetime.now(get_settings().timezone).date()


def get_deck_or_404(db: Session, deck_id: uuid.UUID) -> Deck:
    deck = db.get(Deck, deck_id)
    if deck is None:
        raise HTTPException(404, "Không tìm thấy bộ thẻ.")
    return deck


def get_card_or_404(db: Session, card_id: uuid.UUID) -> Card:
    card = db.scalar(
        select(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .where(Card.id == card_id)
        .with_for_update(of=Card)
    )
    if card is None:
        raise HTTPException(404, "Không tìm thấy thẻ.")
    return card


def card_out(card: Card) -> CardOut:
    return CardOut(
        id=card.id,
        deck_id=card.deck_id,
        front=card.front,
        back=card.back,
        due_on=card.due_on,
        is_due=card.due_on <= today(),
        interval_days=card.interval_days,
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
def list_decks(db: Db) -> list[DeckOut]:
    rows = db.execute(
        select(
            Deck,
            func.count(Card.id),
            func.count(Card.id).filter(Card.due_on <= today()),
        )
        .outerjoin(Card, Card.deck_id == Deck.id)
        .group_by(Deck.id)
        .order_by(Deck.study_date.desc(), Deck.created_at.desc())
    )
    return [
        DeckOut(**deck_fields(deck), card_count=total, due_count=due)
        for deck, total, due in rows
    ]


@router.get("/library")
def library(db: Db) -> list[DeckDetail]:
    """Every deck with its cards, so that the browser can keep a copy for offline use."""
    cards = defaultdict(list)
    for card in db.scalars(select(Card).order_by(Card.created_at, Card.id)):
        cards[card.deck_id].append(card)
    decks = db.scalars(
        select(Deck).order_by(Deck.study_date.desc(), Deck.created_at.desc())
    )
    return [with_cards(deck, cards[deck.id]) for deck in decks]


@router.post("/decks", status_code=201)
def create_deck(body: DeckIn, db: Db) -> DeckDetail:
    deck = Deck(**body.model_dump())
    db.add(deck)
    db.commit()
    return deck_detail(db, deck)


@router.get("/decks/{deck_id}")
def get_deck(deck_id: uuid.UUID, db: Db) -> DeckDetail:
    return deck_detail(db, get_deck_or_404(db, deck_id))


@router.put("/decks/{deck_id}")
def update_deck(deck_id: uuid.UUID, body: DeckIn, db: Db) -> DeckDetail:
    deck = get_deck_or_404(db, deck_id)
    # Only what was sent: an older version of the app does not know every field.
    for name, value in body.model_dump(exclude_unset=True).items():
        setattr(deck, name, value)
    db.commit()
    return deck_detail(db, deck)


@router.delete("/decks/{deck_id}", status_code=204)
def delete_deck(deck_id: uuid.UUID, db: Db) -> None:
    db.delete(get_deck_or_404(db, deck_id))
    db.commit()


@router.post("/decks/{deck_id}/cards", status_code=201)
def create_card(deck_id: uuid.UUID, body: NewCardIn, db: Db) -> CardOut:
    get_deck_or_404(db, deck_id)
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
def update_card(card_id: uuid.UUID, body: CardIn, db: Db) -> CardOut:
    card = get_card_or_404(db, card_id)
    # Only what was sent: an older version of the app does not know about "entry".
    for name, value in body.model_dump(exclude_unset=True).items():
        setattr(card, name, value)
    db.commit()
    return card_out(card)


@router.delete("/cards/{card_id}", status_code=204)
def delete_card(card_id: uuid.UUID, db: Db) -> None:
    db.delete(get_card_or_404(db, card_id))
    db.commit()


@router.post("/cards/{card_id}/review")
def review_card(card_id: uuid.UUID, body: ReviewIn, db: Db) -> CardOut:
    card = get_card_or_404(db, card_id)
    if body.id is not None and body.id == card.last_review:
        return card_out(card)
    card.last_review = body.id
    card.interval_days, card.ease = schedule(body.rating, card.interval_days, card.ease)
    card.due_on = today() + timedelta(days=card.interval_days)
    db.commit()
    return card_out(card)


@router.get("/progress")
def list_progress(db: Db) -> list[ProgressOut]:
    rows = db.scalars(
        select(Progress).order_by(Progress.updated_at.desc()).limit(MAX_DEVICES)
    )
    return [ProgressOut(device_id=row.device_id, data=row.data) for row in rows]


@router.put("/progress/{device_id}", status_code=204)
def save_progress(device_id: uuid.UUID, body: ProgressIn, db: Db) -> None:
    data = body.model_dump(mode="json", exclude_unset=True)
    db.execute(
        insert(Progress)
        .values(device_id=device_id, data=data)
        .on_conflict_do_update(
            index_elements=[Progress.device_id],
            set_={"data": data, "updated_at": func.now()},
        )
    )
    db.commit()


app.include_router(router)
