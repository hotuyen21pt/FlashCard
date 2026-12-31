import uuid
from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints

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


# Keep in step with COLORS and PICTURES in frontend/src/lib/accent.ts.
CoverChoice = Annotated[int, Field(ge=0, le=5)] | None


class DeckIn(BaseModel):
    title: Title = None
    study_date: date
    front_lang: Lang = "en-US"
    back_lang: Lang = "vi-VN"
    color: CoverChoice = None
    picture: CoverChoice = None


# ASVS 2.2.1: a dictionary answer comes through the browser, so it is checked like
# anything else. Postgres refuses JSON with a zero byte.
def short_text(max_length: int, min_length: int = 0):
    return Annotated[
        str,
        StringConstraints(
            strip_whitespace=True,
            min_length=min_length,
            max_length=max_length,
            pattern=r"^[^\x00]*$",
        ),
    ]


class Pronunciation(BaseModel):
    region: Literal["UK", "US", ""]
    text: short_text(100, 1)


class Sense(BaseModel):
    kind: short_text(40)
    meaning: short_text(500, 1)
    examples: Annotated[list[short_text(300, 1)], Field(max_length=2)]
    synonyms: Annotated[list[short_text(60, 1)], Field(max_length=6)]


class WordEntry(BaseModel):
    """From a dictionary. Kept in step with frontend/src/lib/dictionary.ts."""

    word: short_text(100, 1)
    sounds: Annotated[list[Pronunciation], Field(max_length=4)]
    senses: Annotated[list[Sense], Field(max_length=6)]


class CardIn(BaseModel):
    front: CardText
    back: CardText
    entry: WordEntry | None = None


class NewCardIn(CardIn):
    # Chosen by the browser, so that sending the same card twice adds it once.
    id: uuid.UUID | None = None


class ReviewIn(BaseModel):
    rating: Rating
    # Sending the same review twice counts it once.
    id: uuid.UUID | None = None


Count = Annotated[int, Field(ge=0, le=10_000_000)]
CoverPlace = Annotated[int, Field(ge=0, le=5)]
BadgeId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]{1,20}$")]


class Plant(BaseModel):
    deck_id: uuid.UUID
    color: CoverPlace
    picture: CoverPlace
    times: Count
    last: date


# When a setting was changed, in milliseconds, so that the newest of all devices counts.
ChangedAt = Annotated[int, Field(ge=0, le=10_000_000_000_000)]


class Shelf(BaseModel):
    order: Annotated[list[uuid.UUID], Field(max_length=500)]
    pinned: Annotated[list[uuid.UUID], Field(max_length=500)]
    at: ChangedAt


class Goal(BaseModel):
    cards: Annotated[int, Field(ge=1, le=1000)]
    at: ChangedAt


class ProgressIn(BaseModel):
    """What one device has studied. Kept in step with frontend/src/lib/progress.ts."""

    # Limits on the lists keep one request from filling the database.
    log: Annotated[dict[date, Count], Field(max_length=1100)]
    right: Count
    best_combo: Count
    plants: Annotated[list[Plant], Field(max_length=500)]
    badges: Annotated[dict[BadgeId, date], Field(max_length=50)]
    tree_days: Count
    tree_last: date | None
    shelf: Shelf | None = None
    goal: Goal | None = None


class ProgressOut(BaseModel):
    device_id: uuid.UUID
    data: dict


class CardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    deck_id: uuid.UUID
    front: str
    back: str
    due_on: date
    is_due: bool
    interval_days: int
    entry: WordEntry | None


class DeckOut(BaseModel):
    id: uuid.UUID
    title: str | None
    study_date: date
    front_lang: str
    back_lang: str
    color: int | None
    picture: int | None
    card_count: int
    due_count: int


class DeckDetail(DeckOut):
    cards: list[CardOut]
