import uuid
from collections.abc import Iterator
from datetime import date, datetime
from functools import lru_cache

from sqlalchemy import Engine, ForeignKey, NullPool, create_engine, func
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from .config import get_settings


class Base(DeclarativeBase):
    pass


# The schema itself lives in supabase/migrations.
class Deck(Base):
    __tablename__ = "decks"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID]
    title: Mapped[str | None]
    study_date: Mapped[date]
    front_lang: Mapped[str]
    back_lang: Mapped[str]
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
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


@lru_cache
def get_engine() -> Engine:
    # Supabase's transaction pooler does the pooling and does not support
    # prepared statements.
    return create_engine(
        get_settings().database_url,
        poolclass=NullPool,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


def get_db() -> Iterator[Session]:
    with Session(get_engine(), expire_on_commit=False) as session:
        yield session
