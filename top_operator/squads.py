"""Real squads and managers from FotMob's public pages."""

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
OLDEST, FEWEST = 66, 10             # who counts as looking for work: age, and league games since last season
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


def _find(o, key):
    """The first non-empty value stored under `key`, wherever the page keeps it."""
    if isinstance(o, dict):
        if o.get(key):
            return o[key]
        o = list(o.values())
    if isinstance(o, list):
        for v in o:
            if (hit := _find(v, key)) is not None:
                return hit
    return None


def _coach(payload: dict) -> dict:
    for grp in _find_squad(payload) or []:
        if str(grp.get("title", "")).lower() == "coach":
            return next(iter(grp.get("members") or []), {})
    return {}


def parse_manager(payload: dict) -> list | None:
    """[name, country code, age, last formation], or None when the page lists nobody."""
    m = _coach(payload)
    if not m.get("name") or not m.get("age"):
        return None
    shape = (_find(payload, "lastLineupStats") or {}).get("formation") or ""
    return [m["name"].strip(), m.get("ccode") or "", int(m["age"]), shape]


def parse_unemployed(payload: dict) -> list | None:
    """[name, country code, age] from a manager's own page, or None if they have a club or have stopped."""
    d = next((x for x in _dicts(payload) if "isCoach" in x and "primaryTeam" in x), {})
    info = {i.get("translationKey"): i for i in d.get("playerInformation") or []}
    age = ((info.get("age_sentencecase") or {}).get("value") or {}).get("numberValue")
    if not d.get("isCoach") or d.get("primaryTeam") or not age or age > OLDEST:
        return None
    return [d["name"].strip(), (info.get("country_sentencecase") or {}).get("countryCode") or "", int(age)]


def _dicts(o):
    if isinstance(o, dict):
        yield o
        o = list(o.values())
    if isinstance(o, list):
        for v in o:
            yield from _dicts(v)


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


def page(path: str, ttl: float = 6 * 86400) -> dict:
    nd = _next_data(get(f"{BASE}/{path}", ttl=ttl))
    if not nd:
        raise ValueError(f"FotMob {path}: page had no data")
    return nd


def fetch(fotmob_id: str | int) -> list[list]:
    return parse(page(f"teams/{fotmob_id}/squad"))


def add_squads(clubs: list[dict], previous: dict[str, dict] | None = None) -> int:
    """Fill club["sq"] and club["m"] (its manager). A club whose page fails keeps what it had before.
    Returns how many were fresh."""
    fresh = 0
    for c in clubs:
        try:
            nd = page(f"teams/{c['fm']}/squad")
            sq = parse(nd)
            if len(sq) < 5:
                raise ValueError(f"only {len(sq)} players")
            c["sq"], c["m"], fresh = sq, parse_manager(nd), fresh + 1
            c["past"] = (_coach(nd).get("id"), _find(nd, "coachHistory") or [])
        except Exception as e:  # noqa: BLE001 - one bad page must not lose the other 115
            log.warning("squad for %s: %s", c["name"], e)
            old = (previous or {}).get(c["id"], {})
            c["sq"], c["m"] = old.get("sq", []), old.get("m")
    return fresh


def out_of_work(clubs: list[dict], season: int, previous: list[list] | None = None) -> list[list]:
    """[[name, country code, age, level, [club, ...]], ...]: managers who left these clubs this season or last
    and have no job now. Their level is their last club's, nudged by their results there."""
    busy, seen, old = set(), {}, {r[0]: r for r in previous or []}
    recent = {f"{y}/{y + 1}" for y in (season - 1, season)}
    for c in clubs:
        now, past = c.pop("past", (None, []))
        busy.add(now)
        for h in past:
            if h.get("season") not in recent:
                continue
            n = h.get("win", 0) + h.get("draw", 0) + h.get("loss", 0)
            s = seen.setdefault(h["id"], dict(name=h["name"], games=0, points=0.0, last=("", 0, 0), clubs=[]))
            s["games"] += n
            s["points"] += n * (h.get("pointsPerGame") or 0)
            s["last"] = max(s["last"], (h["season"], n, c["lvl"]))
            if c["id"] not in s["clubs"]:
                s["clubs"].append(c["id"])
    out, names = [], {c["m"][0] for c in clubs if c.get("m")}
    for i, s in seen.items():
        if i in busy or s["games"] < FEWEST:
            continue
        try:
            who = parse_unemployed(page(f"players/{i}"))
            row = who and [*who, round(s["last"][2] + max(-4, min(4, (s["points"] / s["games"] - 1.35) * 5)), 1), s["clubs"]]
        except Exception as e:  # noqa: BLE001 - keep last week's entry, if there was one
            log.warning("manager %s: %s", s["name"], e)
            row = old.get(s["name"])
        if row and row[0] not in names:
            names.add(row[0])
            out.append(row)
    return out
