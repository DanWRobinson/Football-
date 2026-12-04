"""Classify official videos and attach them to fixtures.

A video matches a fixture when both clubs are named in its title (by distinct, non-overlapping
words), it was published after kick-off and within four days, and the channel covers that
competition. The title is only read here; it never leaves watch.db.
"""

from __future__ import annotations

import re
from functools import lru_cache

from ..names import ALIASES, canonical, normalise
from . import Fixture, store
from .. import config
from .sanitise import classic_title, classic_year, fixture_label

GENERIC = {"united", "city", "town", "athletic", "rovers", "county", "fc", "afc", "real", "sporting"}
WINDOW_DAYS = 4
COMP_HINTS = [("carabao", "league-cup"), ("league cup", "league-cup"), ("efl cup", "league-cup"),
              ("fa cup", "fa-cup"), ("emirates fa cup", "fa-cup"), ("champions league", "champions-league"),
              ("ucl", "champions-league"), ("premier league", "premier-league")]


# never the men's first team: these videos must not attach to a fixture or become classics
NOT_FIRST_TEAM = re.compile(r"\b(women|wsl|u1[789]s?|u2[13]s?|academy|legends|premier league 2|pl2|youth|reserves)\b", re.I)
# looking back at an old game: never a source for this season's fixture
RETRO = re.compile(r"\b(classic|throwback|rewind|on this day|flashback|archive)\b", re.I)
# long videos about Liverpool that aren't one match: season reviews, TV round-ups, goal reels
NOT_A_MATCH = re.compile(r"season review|review of the season|match of the day|\bmotd\b|goals of|all the goals|"
                         r"every goal|best goals|compilation|documentary|the story of|\bmontage\b|\btribute\b|"
                         r"\btop \d+\b|watch ?along|reaction|podcast|\bshow\b|live stream|press conference|preview|fan ?cam",
                         re.I)
# competitions named in old titles, to tell two games against the same club in one year apart
CLASSIC_COMPS = [("cwc", r"cup winners|\becwc\b"), ("ec", r"european cup|champions league|\becc\b|copa de europa"),
                 ("uefa", r"uefa cup|europa league"), ("sc", r"super cup"), ("cs", r"charity shield|community shield"),
                 ("lc", r"league cup|milk cup|littlewoods|rumbelows|coca cola cup|worthington|carling|carabao"),
                 ("fa", r"fa cup")]
LEGS = [(1, r"\b(1st|first) leg\b"), (2, r"\b(2nd|second) leg\b")]
# old European opponents the alias table doesn't know (club keys of names.ALIASES cover the rest)
EXTRA_TERMS = {"m gladbach": {"monchengladbach", "borussia monchengladbach", "gladbach"},
               "club brugge": {"bruges", "brugge"}, "inter": {"internazionale", "inter milan"}}
EXTRA_CLUBS = ["zurich", "juventus", "real madrid", "arsenal", "everton", "chelsea",
               "tottenham", "man city", "aston villa", "nottingham forest", "derby", "ipswich", "qpr", "west ham",
               "leicester", "southampton", "sunderland", "norwich", "coventry", "wimbledon", "bournemouth",
               "barcelona", "bayern", "ajax", "porto", "anderlecht", "standard liege", "ferencvaros",
               "honved", "dinamo tbilisi", "aberdeen", "celtic", "olympiakos", "alaves", "basel"]


def kind_of(title: str) -> str:
    t = title.lower()
    if NOT_FIRST_TEAM.search(t):
        return "other"
    if re.search(r"full\s+(match|game|90)", t):
        return "full"
    if "highlights" in t:
        return "highlights"
    return "other"


@lru_cache(maxsize=None)
def team_terms(name: str) -> frozenset[str]:
    canon = canonical(name)
    terms = {normalise(name), canon} | {k for k, v in ALIASES.items() if v == canon}
    return frozenset(t for t in terms if t and not (" " not in t and t in GENERIC))


def comp_hint(title: str) -> str | None:
    t = normalise(title)
    for word, comp in COMP_HINTS:
        if re.search(rf"\b{word}\b", t):
            return comp
    return None


def _spans(text: str, terms) -> list[tuple[int, int]]:
    out = []
    for term in terms:
        for m in re.finditer(rf"\b{re.escape(term)}\b", text):
            out.append((m.start(), m.end()))
    return sorted(out, key=lambda s: s[0] - s[1])   # longest first


def _names_both(text: str, f: Fixture) -> bool:
    hs, as_ = _spans(text, team_terms(f.home)), _spans(text, team_terms(f.away))
    return any(h[1] <= a[0] or a[1] <= h[0] for h in hs for a in as_)


def _iso_plus_days(iso: str, days: int) -> str:
    import datetime as dt
    d = dt.datetime.fromisoformat(iso.replace("Z", "+00:00")) + dt.timedelta(days=days)
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def find_fixture(title: str, published_utc: str, fixtures: list[Fixture], comp_hint: str | None) -> Fixture | None:
    text = normalise(title)
    cands = [f for f in fixtures
             if f.kickoff_utc <= published_utc <= _iso_plus_days(f.kickoff_utc, WINDOW_DAYS) and _names_both(text, f)]
    if comp_hint and any(f.comp == comp_hint for f in cands):
        cands = [f for f in cands if f.comp == comp_hint]
    return max(cands, key=lambda f: f.kickoff_utc) if cands else None


def mentions(title: str, team: str) -> bool:
    return bool(_spans(normalise(title), team_terms(team)))


def _classic(title: str, team: str, season: int) -> str | None:
    """Label for an old full match, or None. Needs a year before this season: a recent upload
    with the score in its title must never reach the Classics tab."""
    year = classic_year(title)
    if (not year or year >= season or NOT_FIRST_TEAM.search(title) or NOT_A_MATCH.search(title)
            or not mentions(title, team) or not classic_key(title, team)[1]):
        return None
    return classic_title(title) or None


@lru_cache(maxsize=None)
def _clubs() -> tuple[tuple[str, frozenset[str]], ...]:
    names = sorted({canonical(c) for c in [*ALIASES.values(), *EXTRA_CLUBS]})
    return tuple((c, team_terms(c) | {c} | EXTRA_TERMS.get(c, set())) for c in names)


def classic_key(title: str, team: str) -> tuple:
    """(year, opponent, competition, leg) of an old game, from its title; parts it can't tell are None."""
    text = normalise(title)
    mine = _spans(text, team_terms(team))
    own = canonical(team)
    best = None
    for club, terms in _clubs():
        if club == own:
            continue
        for a, b in _spans(text, terms):
            if all(b <= x or y <= a for x, y in mine) and (best is None or (a, a - b) < best[0]):
                best = ((a, a - b), club)
    comp = next((k for k, rx in CLASSIC_COMPS if re.search(rx, text)), None)
    leg = next((k for k, rx in LEGS if re.search(rx, text)), None)
    return classic_year(title), best and best[1], comp, leg


def same_game(a: tuple, b: tuple) -> bool:
    """Same opponent and year (or the next year, when both name the same competition: "1965/66"
    and "1966"), and no competition or leg that tells them apart."""
    if not a[0] or not a[1] or a[1] != b[1] or not b[0]:
        return False
    if a[0] != b[0] and not (abs(a[0] - b[0]) == 1 and a[2] and a[2] == b[2]):
        return False
    return all(x is None or y is None or x == y for x, y in zip(a[2:], b[2:]))


def match_all(con, cfg: dict, season: int | None = None) -> dict[str, int]:
    season = season or config.current_season()
    min_s = int((cfg.get("classics") or {}).get("min_minutes", 60)) * 60
    fixtures = [Fixture(*r) for r in con.execute(
        "select match_id, comp, season, round, kickoff_utc, home, away, home_id, away_id from fixtures")]
    team = cfg["team"]
    team_key = canonical(team)
    channels = {c["handle"]: c for c in cfg["channels"]}
    counts: dict[str, int] = {}
    rows = con.execute("select video_id, channel, title, published_utc, duration_s from videos "
                       "where kind is null or (kind in ('highlights','full') and match_id is null)").fetchall()
    for vid, handle, title, pub, dur in rows:
        ch = channels.get(handle)
        kind = kind_of(title)
        match = label = None
        if handle == "search":       # found by the classics search: never a current fixture
            label = _classic(title, team, season) if (dur or 0) >= min_s else None
            kind = "classic" if label else "other"
        elif ch and kind in ("highlights", "full"):
            pool = fixtures
            if ch.get("comps") != "all":
                pool = [f for f in pool if f.comp in ch.get("comps", [])]
            if ch.get("role") == "team":
                pool = [f for f in pool if team_key in (canonical(f.home), canonical(f.away))]
            retro = bool(RETRO.search(title))
            hit = None if retro else find_fixture(title, pub, pool, comp_hint(title))
            if retro and kind == "highlights":
                kind = "other"
            elif hit:
                match, label = hit.match_id, fixture_label(hit)
            elif kind == "full" and mentions(title, team):
                label = _classic(title, team, season)
                kind = "classic" if label else "other"
        elif not ch:
            kind = "other"
        store.set_match(con, vid, kind, match, label)
        if match or kind == "classic":
            counts[kind] = counts.get(kind, 0) + 1
    con.commit()
    return counts
