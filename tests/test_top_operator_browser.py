"""Plays Top Operator in a real browser: whole seasons by tapping, saves, double taps and buying a player.

Set TOP_OPERATOR_PAGE to check an already built page; otherwise a fresh one is built.
"""
import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).parent / "top_operator" / "browser.cjs"


def _playwright() -> bool:
    return bool(shutil.which("node")) and subprocess.run(
        ["node", "-e", "require('playwright')"], capture_output=True, cwd=SCRIPT.parent).returncode == 0


pytestmark = pytest.mark.skipif(not _playwright(), reason="needs node and playwright")


@pytest.fixture(scope="module")
def page(tmp_path_factory):
    if given := os.environ.get("TOP_OPERATOR_PAGE"):
        return Path(given).resolve()
    from top_operator.build import build
    return build(tmp_path_factory.mktemp("site"))


def play(page, scene):
    r = subprocess.run(["node", str(SCRIPT), page.as_uri(), scene], capture_output=True, text=True, timeout=150)
    assert r.returncode == 0, r.stderr[-3000:]
    out = json.loads(r.stdout)
    assert out["errs"] == [], "script errors"
    assert out["wide"] == [], "scrolls sideways at 360px"
    assert out["words"] == [], "broken text on screen"
    return out


@pytest.mark.parametrize("scene", ["season-light", "season-dark"])
def test_a_whole_season_by_tapping(page, scene):
    out = play(page, scene)
    assert out["end"]
    assert out.get("sacked", "You need a manager") == "You need a manager"
    assert out["cards"] >= 1                       # the next season, or the next job, has something on the desk


def test_reload_carries_on_where_you_were(page):
    out = play(page, "resume")
    assert out["same"] and out["n"][1] == out["n"][0] - 1
    assert out["renamed"] == [True, [True, None]]   # careers begun when the game was called Upstairs still open


def test_a_broken_or_old_save_starts_again_with_a_message(page):
    out = play(page, "bad-save")
    broken, old, wrong = out["notes"]
    assert "couldn’t be read" in broken[0] and "older version" in old[0] and "couldn’t be read" in wrong[0]
    assert all(kept for _, kept in out["notes"])   # the unreadable save is set aside, not lost
    assert out["after"] >= 1


def test_a_save_that_cannot_be_drawn_never_leaves_a_blank_page(page):
    out = play(page, "undrawable")
    assert "couldn’t be opened" in out["note"] and out["after"] >= 1


@pytest.mark.parametrize("scene", ["double-tap", "double-tap-slow"])
def test_double_taps_count_once(page, scene):
    out = play(page, scene)
    assert out["answered"] == 1
    assert out["dates"] == ["1 July 2026", "25 July 2026"]
    assert out["untouched"] == 0


def test_plays_without_storage_and_says_so(page):
    out = play(page, "no-storage")
    assert "won’t let the game save" in out["note"] and out["h"] == "Pre-season"


def test_performance_screen(page):
    r = play(page, "performance")
    assert "hasn’t started" in r["before"]
    assert 1 <= r["said"] <= 5 and r["months"] == 3 and r["units"] == 4
    assert "The target is" in r["chart"] and r["first"].endswith("after 1 game")
    assert len(r["marks"]) >= 11 and all(3 <= m <= 10 for m in r["marks"])
    assert r["latest"] == sorted(r["latest"], reverse=True) and "goal" in r["top"]
    assert "Average mark" in r["file"] and "Goals and assists" in r["file"]
    assert r["again"] == r["marks"]


def test_buying_a_player(page):
    out = play(page, "buy")
    assert out["squad"][1] == out["squad"][0] + 1 and "signs" in out["said"] and out["closed"]


def test_managers_can_be_searched_compared_and_hired(page):
    out = play(page, "managers")
    assert out["mine"] == 0 and out["found"] >= 10               # you can't hire the man you already have
    assert out["searched"][0] == out["searched"][1] == out["boss"]
    assert out["said"].startswith(f"{out['boss']} is your manager. ") and "has gone" in out["said"]
    assert out["hire"] == "You need a manager"                   # hiring from the search settles the card on your desk
    assert "usually have about" in out["gauge"] and out["league"] >= 10
    assert out["rows"] >= 1 and out["bosses"] >= 1
    assert out["players"] == 10 and out["seasons"] >= 1 and out["kept"]
