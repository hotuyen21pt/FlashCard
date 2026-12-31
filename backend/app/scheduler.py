"""Spaced repetition: a small variant of SM-2 that works in whole days."""

from datetime import timedelta
from typing import Literal

Rating = Literal["again", "hard", "good", "easy"]

MIN_EASE = 1.3
MAX_INTERVAL = 365


def schedule(rating: Rating, interval: int, ease: float) -> tuple[int, float]:
    """Return the next interval in days and the new ease."""
    if rating == "again":
        return 0, max(MIN_EASE, ease - 0.2)

    hard = max(1, round(interval * 1.2))
    good = {0: 1, 1: 3}.get(interval, round(interval * ease))
    if rating == "hard":
        ease = max(MIN_EASE, ease - 0.15)
        days = hard
    elif rating == "good":
        days = max(hard, good)
    else:
        days = max(good + 1, 3, round(interval * ease * 1.3))
        ease += 0.15
    return min(days, MAX_INTERVAL), ease


# A new or forgotten card fades fastest on its first day, so it comes back twice.
RECALLS = (timedelta(minutes=20), timedelta(hours=8))


def first_recall(rating: Rating, old_interval: int) -> int | None:
    """The short review to start with after a normal review, if the card needs any."""
    needs_it = rating == "again" or (old_interval == 0 and rating != "easy")
    return 0 if needs_it else None


def next_recall(rating: Rating, step: int, too_early: bool) -> int | None:
    """The short review after this one. Seeing a card too early starts the wait again."""
    if rating == "easy":
        return None
    if too_early:
        return step
    return step + 1 if step + 1 < len(RECALLS) else None
