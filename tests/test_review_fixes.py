"""Regression tests for bugs found in the December code review."""
import datetime as dt

import pandas as pd
import pytest

from footy import db, pipeline, track
from footy.sources.football_data import uk_to_utc


def test_uk_kickoffs_stored_as_utc():
    assert uk_to_utc(dt.date(2026, 8, 15), "15:00") == "14:00"     # BST
    assert uk_to_utc(dt.date(2026, 12, 5), "12:30") == "12:30"     # GMT
    assert uk_to_utc(dt.date(2026, 8, 15), "nonsense") is None


def test_in_play_snapshot_not_scored_as_pre_kickoff(tmp_path):
    # 15:00 BST kick-off is 14:00 UTC: a 14:30 UTC run is after kick-off and must be ignored
    con = db.connect(tmp_path / "t.db")
    con.executescript(track.SCHEMA)
    day = "2026-08-15"
    db.upsert_match(con, league="E0", season=2026, date=day, home="Arsenal", away="Hull",
                    home_goals=1, away_goals=0, kickoff=uk_to_utc(dt.date(2026, 8, 15), "15:00"))
    mid = f"E0|{day}|arsenal|hull"
    for run_at, ph in ((f"{day}T05:17", 0.60), (f"{day}T14:30", 0.95)):
        con.execute("INSERT INTO pred_log VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    (run_at, mid, "E0", day, "14:00", ph, 0.25, 0.15, 0.5, 0.6, 0.25, 0.15, 0.5))
    s = track.score(con)
    assert s["model_ll"] == pytest.approx(-__import__("math").log(0.60))


def test_refunded_handicap_bet_is_a_refund_not_a_loss(tmp_path):
    con = db.connect(tmp_path / "t.db")
    con.executescript(track.SCHEMA)
    day = "2026-11-08"
    db.upsert_match(con, league="E0", season=2026, date=day, home="Arsenal", away="Hull",
                    home_goals=1, away_goals=1, kickoff="15:00")
    mid = f"E0|{day}|arsenal|hull"
    con.execute("INSERT INTO pred_log VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (f"{day}T05:17", mid, "E0", day, "15:00", 0.5, 0.3, 0.2, 0.5, 0.5, 0.3, 0.2, 0.5))
    for k, pr in (("AH0", 1.80), ("H", 2.10)):
        con.execute("INSERT INTO value_log VALUES(?,?,?,?,?,?,?,?,?)",
                    (f"{day}T05:17", mid, k, "best", pr, 0.65, 0.60, 0.5, "Sky Bet"))
    b = track.score(con)["bets_adj"].set_index("sel_key")
    assert b.loc["AH0", "pnl"] == 0.0                                   # stake back
    assert b.loc["H", "pnl"] == -1.0
    assert b.pnl.notna().all()
    assert "refund" in track.section(con)


def test_one_sided_odds_match_needs_the_other_team_to_look_similar(tmp_path):
    con = db.connect(tmp_path / "t.db")
    day = dt.date.today().isoformat()
    ssn = pipeline.config.current_season()
    db.upsert_match(con, league="UEL", season=ssn, date=day, home="NEC Nijmegen", away="Omonia Nicosia")
    db.put_odds(con, f"UEL|{day}|nec nijmegen|omonia nicosia", [("1X2", "H", "oa:skybet", 2.0, None)])
    # home resolves, but the away side is a completely different club: don't attach, don't wipe
    events = [{"home": "NEC Nijmegen", "away": "Real Betis", "date": day, "kickoff": "20:00",
               "rows": [("1X2", "H", "oa:skybet", 9.9, None)]}]
    assert pipeline.store_odds_api(con, "UEL", events) == 0
    assert con.execute("SELECT price FROM odds WHERE book='oa:skybet'").fetchone()[0] == 2.0


def test_recanonicalise_moves_logged_predictions(tmp_path):
    con = db.connect(tmp_path / "t.db")
    con.executescript(track.SCHEMA)
    old = "B1|2026-08-09|anderlecht|raal la louviere"
    con.execute("INSERT INTO matches(match_id, league, season, date, home, away, home_name, away_name, status) "
                f"VALUES('{old}', 'B1', 2026, '2026-08-09', 'anderlecht', 'raal la louviere', 'Anderlecht', "
                "'RAAL La Louviere', 'fixture')")
    db.upsert_match(con, league="B1", season=2026, date="2026-08-16", home="La Louviere", away="Gent")
    con.execute("INSERT INTO pred_log VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                ("2026-08-09T05:17", old, "B1", "2026-08-09", "18:00", .5, .3, .2, .5, .5, .3, .2, .5))
    con.execute("INSERT INTO value_log VALUES(?,?,?,?,?,?,?,?,?)",
                ("2026-08-09T05:17", old, "H", "best", 2.0, .5, .5, .5, "x"))
    assert pipeline.recanonicalise(con) == 1
    new = "B1|2026-08-09|anderlecht|la louviere"
    for t in ("pred_log", "value_log"):
        assert con.execute(f"SELECT match_id FROM {t}").fetchone()[0] == new
