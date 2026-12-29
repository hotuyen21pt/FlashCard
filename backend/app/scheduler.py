"""Spaced repetition: a small variant of SM-2 that works in whole days."""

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
