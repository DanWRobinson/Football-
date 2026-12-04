import json

import pytest

from footy.watch import Fixture, Video, load_config, store
from footy.watch.catalog import build_catalog, safe_id, write_catalog
from footy.watch.sanitise import SpoilerError, assert_clean_tree

NOW = "2026-12-04T18:00:00Z"


def F(mid, comp, rnd, ko, home, away):
    return Fixture(mid, comp, 2026, rnd, ko, home, away, "1", "2")


@pytest.fixture
def con(tmp_path):
    c = store.connect(tmp_path / "w.db")
    for f in [F("premier-league-1", "premier-league", 14, "2026-11-29T16:30:00Z", "Arsenal", "Liverpool"),
              F("premier-league-2", "premier-league", 14, "2026-11-29T12:30:00Z", "Chelsea", "Tottenham"),
              F("premier-league-3", "premier-league", 15, "2026-12-06T15:00:00Z", "Liverpool", "Everton"),
              F("premier-league-4", "premier-league", 13, "2026-11-22T15:00:00Z", "Wolves", "Fulham"),
              F("champions-league-7", "champions-league", 5, "2026-11-25T20:00:00Z", "Liverpool", "Real Madrid"),
              F("league-cup-8", "league-cup", 4, "2026-12-02T19:45:00Z", "Liverpool", "Crystal Palace")]:
        store.upsert_fixture(c, f)
    vids = [("pl000000001", "@premierleague", "Arsenal 1-2 Liverpool | Highlights", "2026-11-29T18:00:00Z", "highlights", "premier-league-1"),
            ("sky00000001", "@SkySportsPremierLeague", "Arsenal 1-2 Liverpool | Highlights", "2026-11-29T19:00:00Z", "highlights", "premier-league-1"),
            ("sky00000002", "@SkySportsPremierLeague", "Chelsea 0-3 Spurs | Highlights", "2026-11-29T15:00:00Z", "highlights", "premier-league-2"),
            ("lfc00000001", "@LiverpoolFC", "Liverpool 2-2 Real Madrid | Highlights", "2026-11-26T09:00:00Z", "highlights", "champions-league-7"),
            ("lfc00000002", "@LiverpoolFC", "Liverpool 4-3 Newcastle | Full Match", "2026-10-01T09:00:00Z", "classic", None),
            ("lfc00000003", "@LiverpoolFC", "Liverpool 1-0 Everton | Full Match", "2026-11-01T09:00:00Z", "classic", None)]
    for vid, ch, title, pub, kind, mid in vids:
        store.upsert_video(c, Video(vid, ch, title, pub))
        label = {"lfc00000002": "Liverpool v Newcastle · 1995/96", "lfc00000003": "Liverpool v Everton · 2001"}.get(vid, "x")
        store.set_match(c, vid, kind, mid, label)
    return c


@pytest.fixture
def cat(con):
    return build_catalog(con, load_config(), NOW)


def m(cat, match_id):
    every = [x for g in cat["highlights"] for x in g["matches"]] + cat["team"]["matches"]
    return next(x for x in every if x["id"] == "bwwatch-" + match_id)


def test_sky_first_and_pl_note(cat):
    srcs = m(cat, "premier-league-1")["sources"]
    assert [s["name"] for s in srcs] == ["Sky Sports", "Premier League"]
    assert srcs[1]["note"] == "May not play in the UK" and "note" not in srcs[0]


def test_unplayed_fixture_hidden_unvideoed_played_listed(cat):
    ids = [x["id"] for g in cat["highlights"] for x in g["matches"]]
    assert "bwwatch-premier-league-3" not in ids
    assert m(cat, "premier-league-4")["sources"] == []


def test_gameweeks_newest_first_and_pl_only(cat):
    assert [g["gw"] for g in cat["highlights"]] == [14, 13]
    assert cat["highlights"][0]["label"] == "Gameweek 14"
    assert all(x["id"].startswith("bwwatch-premier-league") for g in cat["highlights"] for x in g["matches"])


def test_order_is_by_kickoff_not_video(cat):
    assert [x["id"] for x in cat["highlights"][0]["matches"]] == ["bwwatch-premier-league-2", "bwwatch-premier-league-1"]


def test_team_newest_first_all_comps(cat):
    assert [x["id"] for x in cat["team"]["matches"]] == [
        "bwwatch-league-cup-8", "bwwatch-premier-league-1", "bwwatch-champions-league-7"]
    assert cat["team"]["name"] == "Liverpool"


def test_replay_only_pl_and_league_cup(cat):
    assert {x["id"]: x["replay"] for x in cat["team"]["matches"]} == {
        "bwwatch-league-cup-8": True, "bwwatch-premier-league-1": True, "bwwatch-champions-league-7": False}
    assert m(cat, "premier-league-2")["replay"] is False


def test_provider_and_warning(cat):
    assert cat["provider"] == {"name": "Sky Go", "url": "https://www.skysports.com/watch/sky-go",
                               "warn": "This opens Sky Go, which may show the score."}


def test_classics_newest_first_with_unique_safe_ids(cat):
    assert [c["label"] for c in cat["classics"]] == ["Liverpool v Everton · 2001", "Liverpool v Newcastle · 1995/96"]
    assert cat["classics"][0]["yt"] == "lfc00000003" and cat["classics"][0]["name"] == "Liverpool FC"
    assert safe_id("c-AbC") != safe_id("c-abc")
    assert all(c["id"].startswith("bwwatch-c-") for c in cat["classics"])


def test_sub_and_crests(cat):
    x = m(cat, "premier-league-1")
    assert x["sub"] == "Premier League · GW14 · Sun 29 Nov" and x["crest"] == ["1", "2"] and x["ko"] == "2026-11-29T16:30:00Z"


def test_no_youtube_titles_in_output(cat, con):
    blob = json.dumps(cat)
    assert not any(t in blob for (t,) in con.execute("select title from videos"))
    assert_clean_tree(cat)


def test_write_refuses_dirty(tmp_path):
    with pytest.raises(SpoilerError):
        write_catalog({"highlights": [{"label": "Liverpool 2-0 Spurs"}]}, tmp_path)
    assert not (tmp_path / "watch" / "watch.json").exists()


def test_write_catalog(cat, tmp_path):
    p = write_catalog(cat, tmp_path)
    assert p == tmp_path / "watch" / "watch.json" and json.loads(p.read_text())["built"] == NOW
