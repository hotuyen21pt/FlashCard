import uuid
from collections.abc import Iterator
from datetime import date, datetime
from functools import lru_cache

from sqlalchemy import Engine, ForeignKey, create_engine, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from .config import get_settings


class Base(DeclarativeBase):
    pass


# The schema itself lives in supabase/migrations.
class Deck(Base):
    __tablename__ = "decks"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    title: Mapped[str | None]
    study_date: Mapped[date]
    front_lang: Mapped[str]
    back_lang: Mapped[str]
    color: Mapped[int | None]
    picture: Mapped[int | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Card(Base):
    __tablename__ = "cards"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    deck_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("decks.id"))
    front: Mapped[str]
    back: Mapped[str]
    interval_days: Mapped[int] = mapped_column(default=0)
    ease: Mapped[float] = mapped_column(default=2.5)
    due_on: Mapped[date]
    last_review: Mapped[uuid.UUID | None]
    entry: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Progress(Base):
    __tablename__ = "progress"

    device_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())


@lru_cache
def get_engine() -> Engine:
    # Opening a connection takes several round trips to the database, so a server
    # instance keeps a few for its next requests. pool_pre_ping replaces the ones
    # that were closed while the instance slept. Supabase's transaction pooler
    # does not support prepared statements.
    return create_engine(
        get_settings().database_url,
        pool_size=2,
        max_overflow=8,
        pool_pre_ping=True,
        pool_recycle=300,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


def get_db() -> Iterator[Session]:
    with Session(get_engine(), expire_on_commit=False) as session:
        yield session
