"""Fixtures from FotMob, with scores dropped the moment they arrive."""

from __future__ import annotations

import logging
import re
from types import SimpleNamespace

from .. import config
from ..sources.fotmob import FotMob, extract_league_matches
from . import Fixture, store

log = logging.getLogger(__name__)


def _round(m: dict) -> int | None:
    r = m.get("round")
    try:
        return int(r)
    except (TypeError, ValueError):
        pass
    hit = re.search(r"\d+", str(m.get("roundName") or ""))
    return int(hit.group()) if hit else None


def parse_fixtures(payload, comp: str, season: int) -> list[Fixture]:
    out = []
    for m in extract_league_matches(payload):
        if not isinstance(m, dict):
            continue
        status = m.get("status") or {}
        if status.get("cancelled"):
            continue
        home, away = m.get("home") or {}, m.get("away") or {}
        if not isinstance(home.get("name"), str) or not isinstance(away.get("name"), str):
            continue
        ko = status.get("utcTime") or m.get("utcTime")
        if not ko:
            continue
        # explicit fields only: never copy the dict, so score/scoreStr can't come along
        out.append(Fixture(
            match_id=f"{comp}-{m.get('id')}", comp=comp, season=season, round=_round(m),
            kickoff_utc=str(ko), home=home["name"], away=away["name"],
            home_id=str(home["id"]) if home.get("id") else None,
            away_id=str(away["id"]) if away.get("id") else None))
    return out


def _league_payload(lg, season: int):
    return FotMob().league_payload(lg, season)


def refresh_fixtures(con, cfg: dict, season: int | None = None) -> int:
    season = season or config.current_season()
    n = 0
    for comp, c in cfg["competitions"].items():
        try:
            payload = _league_payload(SimpleNamespace(fotmob=c["fotmob"], key=comp), season)
        except Exception as e:  # one competition down must not stop the rest
            log.warning("watch: fixtures for %s failed: %s", comp, e)
            continue
        for f in parse_fixtures(payload, comp, season):
            store.upsert_fixture(con, f)
            n += 1
    con.commit()
    return n
