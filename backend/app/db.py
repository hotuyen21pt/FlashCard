import uuid
from collections.abc import Iterator
from datetime import date, datetime
from functools import lru_cache

from sqlalchemy import DateTime, Engine, ForeignKey, create_engine, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from .config import get_settings


class Base(DeclarativeBase):
    pass


# The schema itself lives in supabase/migrations.
class Deck(Base):
    __tablename__ = "decks"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # Null: from before there were accounts.
    user_id: Mapped[uuid.UUID | None]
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
    recall_step: Mapped[int | None]
    recall_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    entry: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Progress(Base):
    __tablename__ = "progress"

    user_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    device_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())


class PushDevice(Base):
    __tablename__ = "push_devices"

    endpoint: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID]
    p256dh: Mapped[str]
    auth: Mapped[str]
    from_hour: Mapped[int]
    to_hour: Mapped[int]
    last_sent: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    sent_on: Mapped[date | None]
    sent_count: Mapped[int] = mapped_column(server_default="0")
    daily_on: Mapped[date | None]


class AppSecret(Base):
    __tablename__ = "app_secrets"

    name: Mapped[str] = mapped_column(primary_key=True)
    value: Mapped[str]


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
