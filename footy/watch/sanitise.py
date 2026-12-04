"""The spoiler wall: nothing with a score or a result word gets published.

Public labels are built from structured fixture data only. `assert_clean_tree` is run over
every file before it's written, so a bug elsewhere fails the build instead of spoiling a game.
"""

from __future__ import annotations

import datetime as dt
import re
from zoneinfo import ZoneInfo

from ..names import ALIASES, canonical
from . import Fixture

UK = ZoneInfo("Europe/London")
SCORE_RE = re.compile(r"\b\d{1,2}\s*[-–:]\s*\d{1,2}\b")
RESULT_WORDS = frozenset({
    "win", "wins", "won", "winner", "beat", "beats", "beaten", "defeat", "defeats", "loss", "lose", "loses",
    "draw", "draws", "drew", "thrash", "thrashing", "thriller", "comeback", "rout", "hammer", "hammered",
    "stunner", "late", "equaliser", "equalizer", "hat-trick", "hattrick", "goal", "goals", "scores", "scored",
    "victory", "penalty", "red card", "own goal", "clean sheet", "unbeaten", "dramatic", "stoppage"})
_WORDS_RE = re.compile(r"(?<![\w-])(" + "|".join(sorted((re.escape(w) for w in RESULT_WORDS), key=len, reverse=True))
                       + r")(?![\w-])", re.I)
_YEAR_RE = re.compile(r"\b(?:19|20)\d\d(?:/\d\d)?\b")
_SKIP_RE = re.compile(r"^(?:https?://|stremio://)|^[A-Za-z0-9_-]{11}$|^\d{4}-\d{2}-\d{2}|^bwwatch[a-z0-9_-]*$")


class SpoilerError(ValueError):
    def __init__(self, path: str, text: str):
        super().__init__(f"spoiler at {path}: {text!r}")
        self.path, self.text = path, text


def is_clean(text: str) -> bool:
    return not SCORE_RE.search(text) and not _WORDS_RE.search(text)


def fixture_label(f: Fixture) -> str:
    return f"{f.home} v {f.away}"


def fixture_sub(f: Fixture, comp_name: str) -> str:
    d = dt.datetime.fromisoformat(f.kickoff_utc.replace("Z", "+00:00")).astimezone(UK)
    parts = [comp_name] + ([f"GW{f.round}"] if f.round else []) + [f"{d:%a} {d.day} {d:%b}"]
    return " · ".join(parts)


def _tidy(s: str) -> str:
    s = re.sub(r"[()\[\]]", " ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip(" :-–—!?,.")


def known_clubs(extra=()) -> set[str]:
    """Canonical club keys we trust as a label side: the alias table plus anything passed in."""
    return set(ALIASES) | set(ALIASES.values()) | {canonical(x) for x in extra}


def _is_club(side: str, known: set[str]) -> bool:
    return canonical(side) in known


def classic_label(title: str, team: str, known: set[str] | None = None) -> str | None:
    """'Home v Away · year' only when both sides are known clubs, else 'Team classic · year'.

    Editorial words ("fightback", "pens", "Firmino double") can't all be blocklisted, so a side
    is only shown when it resolves to a club we know.
    """
    known = known_clubs([team]) if known is None else known | {canonical(team)}
    ym = _YEAR_RE.search(title)
    year = f" · {ym.group()}" if ym else ""
    segs = title.split("|")
    seg = next((x for x in segs if team.lower() in x.lower()), segs[0])
    seg = _YEAR_RE.sub(" ", seg)
    seg = re.sub(r"full\s+match|full\s+game|classic|extended\s+highlights|highlights", " ", seg, flags=re.I)
    seg = re.sub(r"[()\[\]]", " ", seg)
    m = SCORE_RE.search(seg)
    sides = [seg[:m.start()], seg[m.end():]] if m else re.split(r"\s+(?:v|vs\.?)\s+", seg, maxsplit=1, flags=re.I)
    if len(sides) == 2:
        home = _tidy(re.split(r":", sides[0])[-1])
        away = _tidy(re.split(r":|\s[-–—]\s", sides[1])[0])
        label = f"{home} v {away}{year}"
        if (home and away and canonical(team) in (canonical(home), canonical(away))
                and _is_club(home, known) and _is_club(away, known) and is_clean(label)):
            return label
    return f"{team} classic{year}" if year else None


def assert_clean_tree(obj, path: str = "") -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            assert_clean_tree(v, f"{path}.{k}" if path else str(k))
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            assert_clean_tree(v, f"{path}[{i}]")
    elif isinstance(obj, str):
        if not _SKIP_RE.search(obj) and not is_clean(obj):
            raise SpoilerError(path, obj)
