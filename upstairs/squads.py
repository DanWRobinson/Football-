"""Real squads from FotMob's public squad pages: name, nationality, position, age, market value."""

from __future__ import annotations

import logging

from footy.sources.fotmob import BASE, _next_data
from footy.sources.http import get

log = logging.getLogger(__name__)

# FotMob position code -> the game's six positions. The first code listed is the main one.
POS = {"GK": "GK", "CB": "CB", "RCB": "CB", "LCB": "CB", "SW": "CB",
       "RB": "FB", "LB": "FB", "RWB": "FB", "LWB": "FB",
       "CDM": "MF", "DM": "MF", "CM": "MF", "CAM": "MF", "AM": "MF",
       "RM": "WG", "LM": "WG", "RW": "WG", "LW": "WG",
       "ST": "ST", "CF": "ST", "SS": "ST"}
GROUP = {"keepers": "GK", "defenders": "CB", "midfielders": "MF", "attackers": "ST"}


def _find_squad(o):
    """The first `squad` list of groups with members, wherever the page keeps it."""
    if isinstance(o, dict):
        s = o.get("squad")
        s = s.get("squad") if isinstance(s, dict) else s
        if isinstance(s, list) and any(isinstance(g, dict) and "members" in g for g in s):
            return s
        for v in o.values():
            if (hit := _find_squad(v)) is not None:
                return hit
    return None


def parse(payload: dict) -> list[list]:
    """[[name, country code, position, age, value in £k], ...]; the coach is left out."""
    out, seen = [], set()
    for grp in _find_squad(payload) or []:
        title = str(grp.get("title", "")).lower()
        if title not in GROUP:
            continue
        for m in grp.get("members") or []:
            age, name = m.get("age"), (m.get("name") or "").strip()
            if not name or not age or m.get("id") in seen:
                continue
            seen.add(m.get("id"))
            codes = [c.strip() for c in str(m.get("positionIdsDesc") or "").split(",") if c.strip()]
            pos = POS.get(codes[0], GROUP[title]) if codes else GROUP[title]
            value = m.get("transferValue") or 0           # euros
            out.append([name, m.get("ccode") or "", pos, int(age), round(value * 0.86 / 1000)])
    return out


def fetch(fotmob_id: str | int, ttl: float = 6 * 86400) -> list[list]:
    nd = _next_data(get(f"{BASE}/teams/{fotmob_id}/squad", ttl=ttl))
    if not nd:
        raise ValueError(f"FotMob team {fotmob_id}: page had no data")
    return parse(nd)


def add_squads(clubs: list[dict], previous: dict[str, list] | None = None) -> int:
    """Fill club["sq"]. A club whose page fails keeps its previous squad. Returns how many were fresh."""
    fresh = 0
    for c in clubs:
        try:
            sq = fetch(c["fm"])
            if len(sq) < 5:
                raise ValueError(f"only {len(sq)} players")
            c["sq"], fresh = sq, fresh + 1
        except Exception as e:  # noqa: BLE001 - one bad page must not lose the other 115
            log.warning("squad for %s: %s", c["name"], e)
            c["sq"] = (previous or {}).get(c["id"], [])
    return fresh
