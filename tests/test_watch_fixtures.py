import dataclasses
import json
from pathlib import Path

from footy.watch import fixtures, load_config, store
from footy.watch.fixtures import parse_fixtures

FIX = Path(__file__).parent / "fixtures" / "watch"


def _load():
    return json.loads((FIX / "fotmob_pl.json").read_text())


def test_parse_drops_scores():
    fx = parse_fixtures(_load(), "premier-league", 2026)
    blob = json.dumps([dataclasses.asdict(f) for f in fx])
    assert "score" not in blob and "1 - 2" not in blob and "3 - 3" not in blob
    assert all(not hasattr(f, "home_goals") for f in fx)


def test_round_and_ids():
    fx = {f.match_id: f for f in parse_fixtures(_load(), "premier-league", 2026)}
    f = fx["premier-league-4813001"]
    assert (f.round, f.home, f.away, f.home_id) == (14, "Arsenal", "Liverpool", "9825")
    assert f.kickoff_utc == "2026-11-29T16:30:00Z" and f.comp == "premier-league" and f.season == 2026


def test_round_from_round_name():
    fx = {f.match_id: f for f in parse_fixtures(_load(), "premier-league", 2026)}
    assert fx["premier-league-4813002"].round == 14


def test_cancelled_skipped_unplayed_kept():
    ids = {f.match_id for f in parse_fixtures(_load(), "premier-league", 2026)}
    assert "premier-league-4813999" not in ids
    assert "premier-league-4813003" in ids


def test_refresh_stores_each_competition_and_survives_failure(tmp_path, monkeypatch):
    seen = []

    def payload(lg, season):
        seen.append(lg.fotmob)
        if lg.fotmob == 42:
            raise RuntimeError("down")
        return _load() if lg.fotmob == 47 else {"allMatches": []}

    monkeypatch.setattr(fixtures, "_league_payload", payload)
    con = store.connect(tmp_path / "w.db")
    n = fixtures.refresh_fixtures(con, load_config(), season=2026)
    assert n == 3 and sorted(seen) == [42, 47, 132, 133]
    assert con.execute("select count(*) from fixtures").fetchone()[0] == 3
