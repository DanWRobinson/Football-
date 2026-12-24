"""Real clubs from BetWise's database: division, strength and last season's finish."""

from __future__ import annotations

import json

import pandas as pd

from footy import config
from footy.models.data import match_frame
from footy.models.ratings import fit_all
from footy.names import canonical
from footy.sources.fotmob import FotMob, extract_league_matches

from . import COLOURS, DIVISIONS, SIZES

# Average club level per division on the game's 0-100 scale. Gaps follow ClubElo's usual gaps
# between the divisions; the spread inside a division comes from BetWise's fitted ratings.
TIER_LEVEL = (76.0, 65.5, 57.5, 51.5, 46.0)
GOALS_PER_LEVEL = 0.035      # must match K in web/js/sim.js


def level(tier: int, strength: float) -> float:
    """strength = attack minus defensive leakiness, in log goals, relative to the division average."""
    return round(TIER_LEVEL[tier - 1] + strength / (2 * GOALS_PER_LEVEL), 1)


def _names(season: int) -> list[tuple[int, str, str, str, str]]:
    """(tier, id, full name, short name, FotMob id) for every club in the five divisions."""
    fm, out = FotMob(), []
    for tier, lg in enumerate(DIVISIONS, 1):
        seen = {}
        for m in extract_league_matches(fm.league_payload(config.league(lg), season)):
            for side in ("home", "away"):
                t = m[side]
                seen[canonical(t["name"])] = (t["name"], t.get("shortName") or t["name"], str(t["id"]))
        out += [(tier, k, *v) for k, v in sorted(seen.items())]
    return out


ABROAD = ("SP1", "I1", "D1", "F1", "N1", "P1", "SC0")
ABROAD_CLUBS, ABROAD_PLAYERS = 56, 20


def abroad(season: int, previous: list[dict] | None = None) -> list[dict]:
    """The strongest overseas clubs by squad value: somewhere to buy from and sell to."""
    from .squads import fetch
    fm, out, old = FotMob(), [], {c["id"]: c for c in previous or []}
    for lg in ABROAD:
        info, teams = config.league(lg), {}
        for m in extract_league_matches(fm.league_payload(info, season)):
            for side in ("home", "away"):
                t = m[side]
                teams[canonical(t["name"])] = t
        for key, t in teams.items():
            try:
                sq = fetch(t["id"])
            except Exception:  # noqa: BLE001 - keep last week's copy of this club, if any
                sq = old.get(key, {}).get("sq", [])
            sq = sorted(sq, key=lambda r: -r[4])[:ABROAD_PLAYERS]
            if len(sq) >= 11:
                out.append(dict(id=key, name=t["name"], short=t.get("shortName") or t["name"], at=info.country, sq=sq))
    out.sort(key=lambda c: -sum(r[4] for r in c["sq"]))
    return out[:ABROAD_CLUBS]


def last_finish(frame: pd.DataFrame, season: int) -> dict[str, list[int]]:
    """club id -> [tier, position] in `season`, by points, goal difference, goals (no deductions)."""
    out = {}
    for tier, lg in enumerate(DIVISIONS, 1):
        d = frame[(frame.league == lg) & (frame.season == season) & (frame.status == "played")]
        rows: dict[str, list[float]] = {}
        for h, a, hg, ag in zip(d.home, d.away, d.hg, d.ag):
            for t, f, g in ((h, hg, ag), (a, ag, hg)):
                r = rows.setdefault(t, [0, 0, 0])
                r[0] += 3 if f > g else 1 if f == g else 0
                r[1] += f - g
                r[2] += f
        for pos, t in enumerate(sorted(rows, key=lambda t: rows[t], reverse=True), 1):
            out[t] = [tier, pos]
    return out


def export(con, season: int | None = None) -> list[dict]:
    season = season or config.current_season()
    frame = match_frame(con, list(DIVISIONS))
    ratings = fit_all(frame, list(DIVISIONS))
    last = last_finish(frame, season - 1)
    colours = json.loads(COLOURS.read_text(encoding="utf-8"))
    out = []
    for tier, key, name, short, fm in _names(season):
        r = ratings[DIVISIONS[tier - 1]]
        s = r.att.get(key, 0.0) - r.dfn.get(key, 0.0)
        out.append(dict(id=key, name=name, short=short, tier=tier, s=s, last=last.get(key), fm=fm,
                        c=colours.get(key, ["#1f3a5f", "#ffffff"])))
    for tier in range(1, 6):          # centre each division on its own average club
        grp = [c for c in out if c["tier"] == tier]
        mean = sum(c["s"] for c in grp) / max(len(grp), 1)
        for c in grp:
            c["lvl"] = level(tier, c.pop("s") - mean)
    check(out)
    return out


def check(clubs: list[dict]) -> None:
    got = tuple(sum(c["tier"] == t for c in clubs) for t in range(1, 6))
    if got != SIZES:
        raise ValueError(f"expected {SIZES} clubs per division, got {got}")
    if len({c["id"] for c in clubs}) != sum(SIZES):
        raise ValueError("duplicate club ids")
