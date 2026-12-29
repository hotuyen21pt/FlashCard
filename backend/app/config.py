import os
from dataclasses import dataclass
from functools import lru_cache
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class Settings:
    database_url: str
    timezone: ZoneInfo


@lru_cache
def get_settings() -> Settings:
    # ASVS 13.3.1: secrets come from the environment, never from the source.
    url = os.environ["DATABASE_URL"]
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix) :]
    return Settings(
        database_url=url,
        timezone=ZoneInfo(os.environ.get("APP_TIMEZONE") or "Asia/Ho_Chi_Minh"),
    )
