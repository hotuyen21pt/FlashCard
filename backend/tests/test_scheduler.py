import pytest

from app.scheduler import MAX_INTERVAL, MIN_EASE, schedule


def test_good_answers_space_out():
    interval, ease, seen = 0, 2.5, []
    for _ in range(4):
        interval, ease = schedule("good", interval, ease)
        seen.append(interval)
    assert seen == [1, 3, 8, 20]


def test_again_returns_the_card_today():
    assert schedule("again", 30, 2.5) == (0, 2.3)


@pytest.mark.parametrize("interval", [0, 1, 2, 3, 10, 100])
@pytest.mark.parametrize("ease", [MIN_EASE, 2.5])
def test_better_ratings_never_come_back_sooner(interval, ease):
    days = [schedule(r, interval, ease)[0] for r in ("again", "hard", "good", "easy")]
    assert days == sorted(days)


def test_limits():
    assert schedule("easy", 300, 2.5)[0] == MAX_INTERVAL
    assert schedule("again", 1, MIN_EASE)[1] == MIN_EASE
