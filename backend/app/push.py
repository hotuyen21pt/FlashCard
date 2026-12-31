"""Reminders on phones and computers, through Web Push."""

import base64
import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from functools import lru_cache
from urllib.parse import urlsplit

from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .config import get_settings
from .db import AppSecret, Card, Deck, PushDevice, get_engine

logger = logging.getLogger(__name__)

MAX_PER_DAY = 3
# Cards of one session come back within minutes of each other: wait for the rest of
# them, but not for ever.
GATHER = timedelta(minutes=10)
GATHER_AT_MOST = timedelta(minutes=20)
SECONDS_PER_CARD = 15
# A phone that was off gets the reminder when it is on again, unless it is too old.
KEEP_FOR = timedelta(hours=3)
TIMEOUT_SECONDS = 8

# ASVS 1.3.6, 13.2.4: the address comes from the browser and the server sends to it, so
# only the push services of the browsers are allowed.
PUSH_HOSTS = {
    "fcm.googleapis.com",
    "updates.push.services.mozilla.com",
    "web.push.apple.com",
}
PUSH_DOMAINS = (".push.apple.com", ".notify.windows.com", ".push.services.mozilla.com")


def is_push_service(endpoint: str) -> bool:
    try:
        url = urlsplit(endpoint)
        port = url.port
    except ValueError:
        return False
    host = url.hostname or ""
    return (
        url.scheme == "https"
        and port in (None, 443)
        and url.username is None
        and url.password is None
        and (host in PUSH_HOSTS or host.endswith(PUSH_DOMAINS))
    )


def decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def is_public_key(value: str) -> bool:
    try:
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), decode(value))
    except ValueError:
        return False
    return True


def read_secret(db: Session, name: str) -> str | None:
    return db.scalar(select(AppSecret.value).where(AppSecret.name == name))


@lru_cache
def private_key() -> str:
    """Tells push services that all reminders come from this app. Made on first use."""
    # ASVS 13.3.2: it lives in a table that only the server can read. A new key would
    # cut off every device, so it must be the same for all server instances.
    with Session(get_engine()) as db:
        fresh = ec.generate_private_key(ec.SECP256R1()).private_numbers().private_value
        db.execute(
            insert(AppSecret)
            .values(name="vapid", value=encode(fresh.to_bytes(32, "big")))
            .on_conflict_do_nothing()
        )
        db.commit()
        return read_secret(db, "vapid")


def public_key() -> str:
    number = int.from_bytes(decode(private_key()), "big")
    key = ec.derive_private_key(number, ec.SECP256R1()).public_key()
    return encode(key.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint))


# ---- What to say ----


def is_due(now: datetime):
    return or_(Card.due_on <= now.date(), Card.recall_at <= now)


@dataclass(frozen=True)
class Message:
    title: str
    body: str
    url: str


def due_message(db: Session, user_id: uuid.UUID, now: datetime) -> Message | None:
    rows = db.execute(
        select(Deck, func.count(Card.id).label("due"))
        .join(Card, Card.deck_id == Deck.id)
        .where(Deck.user_id == user_id, is_due(now))
        .group_by(Deck.id)
        .order_by(func.count(Card.id).desc(), Deck.created_at)
    ).all()
    if not rows:
        return None
    deck, due = rows[0]
    others = sum(row.due for row in rows[1:])
    name = deck.title or f"Thẻ ngày {deck.study_date:%d/%m/%Y}"
    minutes = max(1, round(due * SECONDS_PER_CARD / 60))
    body = f"Ôn lúc sắp quên thì nhớ lâu hơn. Khoảng {minutes} phút."
    if others:
        body += f" Còn {others} thẻ ở bộ khác."
    return Message(
        title=f"{name}: {due} thẻ cần ôn",
        body=body,
        url=f"/decks/{deck.id}/study?due=1",
    )


# ---- When to say it ----


def count_of(device: PushDevice, *conditions):
    return (
        select(func.count())
        .join_from(Card, Deck, Card.deck_id == Deck.id)
        .where(Deck.user_id == device.user_id, *conditions)
    )


def wants_reminder(db: Session, device: PushDevice, now: datetime) -> bool:
    """Also remembers that the cards of this day were looked at."""
    if not device.from_hour <= now.hour < device.to_hour:
        return False
    today: date = now.date()
    new_day = device.daily_on != today
    device.daily_on = today
    if device.sent_on == today and device.sent_count >= MAX_PER_DAY:
        return False
    if new_day and db.scalar(count_of(device, Card.due_on <= today)):
        return True
    # Short reviews that this device was not told about yet.
    first = db.scalar(
        select(func.min(Card.recall_at))
        .join(Deck, Card.deck_id == Deck.id)
        .where(
            Deck.user_id == device.user_id,
            Card.recall_at > device.last_sent,
            Card.recall_at <= now,
        )
    )
    if first is None:
        return False
    more_soon = db.scalar(
        count_of(device, Card.recall_at > now, Card.recall_at <= now + GATHER)
    )
    return not more_soon or now - first >= GATHER_AT_MOST


def take_due_devices(db: Session, now: datetime) -> list[PushDevice]:
    """Counts the reminder before it is sent, so that two timers cannot send it twice."""
    # ASVS 15.4.2: skip_locked leaves a device to the timer that holds it.
    devices = db.scalars(select(PushDevice).with_for_update(skip_locked=True)).all()
    chosen = []
    for device in devices:
        if not wants_reminder(db, device, now):
            continue
        device.sent_count = device.sent_count + 1 if device.sent_on == now.date() else 1
        device.sent_on = now.date()
        device.last_sent = now
        chosen.append(device)
    db.commit()
    return chosen


# ---- Sending ----


def send(device: PushDevice, message: Message) -> str:
    """Returns "sent", "gone" when the device does not want reminders any more, or "failed"."""
    # Loaded here, because most requests do not need them.
    import json

    import requests
    from py_vapid import Vapid
    from pywebpush import WebPushException, webpush

    host = urlsplit(device.endpoint).hostname
    try:
        with requests.Session() as session:
            session.max_redirects = 0  # ASVS 1.3.6: stay at the checked address.
            webpush(
                {
                    "endpoint": device.endpoint,
                    "keys": {"p256dh": device.p256dh, "auth": device.auth},
                },
                data=json.dumps(message.__dict__, ensure_ascii=False),
                vapid_private_key=Vapid.from_raw(private_key().encode()),
                vapid_claims={"sub": get_settings().site_url},
                ttl=int(KEEP_FOR.total_seconds()),
                timeout=TIMEOUT_SECONDS,
                requests_session=session,
            )
        return "sent"
    except WebPushException as exc:
        status = getattr(exc.response, "status_code", None)
        if status in (404, 410):
            return "gone"
        # ASVS 16.2.5: the address works like a password, so only its host is logged.
        logger.error("Push service %s answered %s", host, status)
    except requests.RequestException as exc:
        logger.error("Push service %s failed: %s", host, type(exc).__name__)
    return "failed"


def send_reminders(db: Session, now: datetime) -> int:
    devices = take_due_devices(db, now)
    messages = {
        user_id: due_message(db, user_id, now)
        for user_id in {device.user_id for device in devices}
    }
    # Everything may have been studied in the meantime.
    jobs = [(device, messages[device.user_id]) for device in devices]
    jobs = [job for job in jobs if job[1]]
    if not jobs:
        return 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda job: send(*job), jobs))
    for (device, _), result in zip(jobs, results, strict=True):
        if result == "gone":
            db.delete(device)
    db.commit()
    return results.count("sent")
