import uuid
from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, StringConstraints

from .scheduler import Rating

# Keep in step with LANGUAGES in frontend/src/lib/speech.ts.
Lang = Literal["vi-VN", "en-US", "en-GB", "ja-JP", "ko-KR", "zh-CN", "fr-FR", "de-DE"]


def blank_to_none(value: object) -> object:
    return None if isinstance(value, str) and not value.strip() else value


# ASVS 2.2.1, 2.2.2: every field is checked here, whatever the browser sent.
Title = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] | None,
    BeforeValidator(blank_to_none),
]
CardText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=2000, pattern=r"^[^\x00]*$"
    ),
]


class DeckIn(BaseModel):
    title: Title = None
    study_date: date
    front_lang: Lang = "en-US"
    back_lang: Lang = "vi-VN"


class CardIn(BaseModel):
    front: CardText
    back: CardText


class ReviewIn(BaseModel):
    rating: Rating


class CardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    deck_id: uuid.UUID
    front: str
    back: str
    due_on: date
    is_due: bool


class DeckOut(BaseModel):
    id: uuid.UUID
    title: str | None
    study_date: date
    front_lang: str
    back_lang: str
    card_count: int
    due_count: int


class DeckDetail(DeckOut):
    cards: list[CardOut]
