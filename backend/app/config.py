import os
from dataclasses import dataclass
from functools import lru_cache
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class Settings:
    database_url: str
    issuer: str
    jwks_url: str
    timezone: ZoneInfo


@lru_cache
def get_settings() -> Settings:
    # ASVS 13.3.1: secrets come from the environment, never from the source.
    url = os.environ["DATABASE_URL"]
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix) :]
    issuer = os.environ["SUPABASE_URL"].rstrip("/") + "/auth/v1"
    return Settings(
        database_url=url,
        issuer=issuer,
        # Overridden only in Docker, where the auth host has another name.
        jwks_url=os.environ.get("SUPABASE_JWKS_URL") or issuer + "/.well-known/jwks.json",
        timezone=ZoneInfo(os.environ.get("APP_TIMEZONE") or "Asia/Ho_Chi_Minh"),
    )
