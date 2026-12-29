import logging
import uuid
from datetime import date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .auth import UserId
from .config import get_settings
from .db import Card, Deck, get_db
from .scheduler import schedule
from .schemas import CardIn, CardOut, DeckDetail, DeckIn, DeckOut, ReviewIn

logger = logging.getLogger(__name__)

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


def today() -> date:
    return datetime.now(get_settings().timezone).date()


# ASVS 8.2.2: every lookup includes the owner. Someone else's id gives the same
# 404 as an id that does not exist.
def owned_deck(db: Session, user_id: uuid.UUID, deck_id: uuid.UUID) -> Deck:
    deck = db.scalar(select(Deck).where(Deck.id == deck_id, Deck.user_id == user_id))
    if deck is None:
        raise HTTPException(404, "Không tìm thấy bộ thẻ.")
    return deck


def owned_card(db: Session, user_id: uuid.UUID, card_id: uuid.UUID) -> Card:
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
    return CardOut(
        id=card.id,
        deck_id=card.deck_id,
        front=card.front,
        back=card.back,
        due_on=card.due_on,
        is_due=card.due_on <= today(),
    )


def deck_fields(deck: Deck) -> dict:
    return {
        "id": deck.id,
        "title": deck.title,
        "study_date": deck.study_date,
        "front_lang": deck.front_lang,
        "back_lang": deck.back_lang,
    }


def deck_detail(db: Session, deck: Deck) -> DeckDetail:
    rows = db.scalars(
        select(Card).where(Card.deck_id == deck.id).order_by(Card.created_at, Card.id)
    )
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
def list_decks(db: Db, user_id: UserId) -> list[DeckOut]:
    rows = db.execute(
        select(
            Deck,
            func.count(Card.id),
            func.count(Card.id).filter(Card.due_on <= today()),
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


@router.post("/decks", status_code=201)
def create_deck(body: DeckIn, db: Db, user_id: UserId) -> DeckDetail:
    deck = Deck(user_id=user_id, **body.model_dump())
    db.add(deck)
    db.commit()
    return deck_detail(db, deck)


@router.get("/decks/{deck_id}")
def get_deck(deck_id: uuid.UUID, db: Db, user_id: UserId) -> DeckDetail:
    return deck_detail(db, owned_deck(db, user_id, deck_id))


@router.put("/decks/{deck_id}")
def update_deck(deck_id: uuid.UUID, body: DeckIn, db: Db, user_id: UserId) -> DeckDetail:
    deck = owned_deck(db, user_id, deck_id)
    for name, value in body.model_dump().items():
        setattr(deck, name, value)
    db.commit()
    return deck_detail(db, deck)


@router.delete("/decks/{deck_id}", status_code=204)
def delete_deck(deck_id: uuid.UUID, db: Db, user_id: UserId) -> None:
    db.delete(owned_deck(db, user_id, deck_id))
    db.commit()


@router.post("/decks/{deck_id}/cards", status_code=201)
def create_card(deck_id: uuid.UUID, body: CardIn, db: Db, user_id: UserId) -> CardOut:
    deck = owned_deck(db, user_id, deck_id)
    card = Card(deck_id=deck.id, due_on=today(), **body.model_dump())
    db.add(card)
    db.commit()
    return card_out(card)


@router.put("/cards/{card_id}")
def update_card(card_id: uuid.UUID, body: CardIn, db: Db, user_id: UserId) -> CardOut:
    card = owned_card(db, user_id, card_id)
    card.front, card.back = body.front, body.back
    db.commit()
    return card_out(card)


@router.delete("/cards/{card_id}", status_code=204)
def delete_card(card_id: uuid.UUID, db: Db, user_id: UserId) -> None:
    db.delete(owned_card(db, user_id, card_id))
    db.commit()


@router.post("/cards/{card_id}/review")
def review_card(card_id: uuid.UUID, body: ReviewIn, db: Db, user_id: UserId) -> CardOut:
    card = owned_card(db, user_id, card_id)
    card.interval_days, card.ease = schedule(body.rating, card.interval_days, card.ease)
    card.due_on = today() + timedelta(days=card.interval_days)
    db.commit()
    return card_out(card)


app.include_router(router)
