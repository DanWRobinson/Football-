"""The spoiler wall: nothing with a score or a result word gets published.

Public labels are built from structured fixture data only. `assert_clean_tree` is run over
every file before it's written, so a bug elsewhere fails the build instead of spoiling a game.
"""

from __future__ import annotations

import datetime as dt
import html
import re
from zoneinfo import ZoneInfo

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


_CLASSIC_YEAR_RE = re.compile(r"\b(19[4-9]\d|20[0-4]\d)\b")
_FULL_RE = re.compile(r"[\[(]\s*full\s+(?:match(?:es)?|game)\s*[\])]|\bfull\s+(?:match(?:es)?|game)\b\s*:?", re.I)
_LEAD_RE = re.compile(r"^\s*(?:classic|throwback|rewind|flashback|on this day)\b\s*[:|\-–—]?\s*", re.I)
_SEP_RE = re.compile(r"(\s*\|\s*|\s+[-–—]\s+)")


def classic_year(title: str) -> int | None:
    m = _CLASSIC_YEAR_RE.search(title)
    return int(m.group()) if m else None


def classic_title(title: str, limit: int = 120) -> str:
    """An old game's own title, scores and all, minus 'Full Match' tags, hashtags and emoji."""
    t = html.unescape(title)
    t = re.sub(r"#\w+", " ", t)
    t = "".join(c for c in t if ord(c) < 0x2300 or c in "–—")
    t = _LEAD_RE.sub("", _FULL_RE.sub(" ", t))
    out = ""
    pieces = _SEP_RE.split(t)
    for i in range(0, len(pieces), 2):
        text = re.sub(r"\s+", " ", pieces[i]).strip(" :")
        if not text:
            continue
        if out:
            sep = pieces[i - 1]
            out += " | " if "|" in sep else f" {sep.strip()} "
        out += text
    out = out.strip(" :|-–—")
    if len(out) > limit:
        out = out[:limit].rsplit(" ", 1)[0].rstrip(" :|-–—")
    return out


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
