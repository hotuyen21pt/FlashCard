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
    # Push services want to know whom to ask about the messages.
    site_url: str


@lru_cache
def get_settings() -> Settings:
    # ASVS 13.3.1: secrets come from the environment, never from the source.
    url = os.environ["DATABASE_URL"]
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix) :]
    # The address of the project is no secret: the browser part of the app has it too.
    supabase = os.environ.get("SUPABASE_URL") or os.environ["VITE_SUPABASE_URL"]
    issuer = supabase.rstrip("/") + "/auth/v1"
    site = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL") or "flash-card-ebon.vercel.app"
    return Settings(
        database_url=url,
        issuer=issuer,
        jwks_url=os.environ.get("SUPABASE_JWKS_URL") or issuer + "/.well-known/jwks.json",
        timezone=ZoneInfo(os.environ.get("APP_TIMEZONE") or "Asia/Ho_Chi_Minh"),
        site_url=f"https://{site}",
    )
