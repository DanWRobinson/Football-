import pytest

from footy.watch import Fixture, Video, load_config, store
from footy.watch.match import find_fixture, kind_of, match_all, team_terms
from footy.watch.sanitise import is_clean


def F(mid, home, away, ko, comp="premier-league", rnd=14):
    return Fixture(mid, comp, 2026, rnd, ko, home, away)


def test_manchester_derby_matches_right_fixture():
    city_utd = F("pl-1", "Manchester City", "Manchester United", "2026-11-29T16:30:00Z")
    city_ars = F("pl-2", "Manchester City", "Arsenal", "2026-11-22T16:30:00Z")
    hit = find_fixture("Man City 1-1 Man Utd | Premier League Highlights", "2026-11-29T20:00:00Z",
                       [city_utd, city_ars], None)
    assert hit.match_id == "pl-1"


def test_one_club_mentioned_twice_is_not_a_derby():
    utd_new = F("pl-3", "Manchester United", "Newcastle", "2026-11-29T16:30:00Z")
    city_utd = F("pl-1", "Manchester City", "Manchester United", "2026-11-29T16:30:00Z")
    hit = find_fixture("Manchester United v Newcastle | Man Utd Highlights", "2026-11-29T20:00:00Z",
                       [city_utd, utd_new], None)
    assert hit.match_id == "pl-3"


def test_same_pair_two_competitions():
    pl = F("premier-league-1", "Liverpool", "Arsenal", "2026-11-29T16:30:00Z")
    lc = F("league-cup-2", "Liverpool", "Arsenal", "2026-12-02T19:45:00Z", comp="league-cup")
    assert find_fixture("Liverpool v Arsenal | Carabao Cup Highlights", "2026-12-02T23:00:00Z",
                        [pl, lc], "league-cup").match_id == "league-cup-2"
    assert find_fixture("Liverpool v Arsenal | Premier League Highlights", "2026-11-30T09:00:00Z",
                        [pl, lc], "premier-league").match_id == "premier-league-1"


def test_latest_kicked_off_wins_without_hint():
    pl = F("premier-league-1", "Liverpool", "Arsenal", "2026-11-29T16:30:00Z")
    lc = F("league-cup-2", "Liverpool", "Arsenal", "2026-12-02T19:45:00Z", comp="league-cup")
    assert find_fixture("Liverpool v Arsenal | Highlights", "2026-12-02T23:00:00Z", [pl, lc], None) is lc


def test_video_before_kickoff_not_matched():
    f = F("pl-1", "Arsenal", "Liverpool", "2026-11-29T16:30:00Z")
    assert find_fixture("Arsenal v Liverpool | Highlights", "2026-11-28T10:00:00Z", [f], None) is None


def test_video_long_after_not_matched():
    f = F("pl-1", "Arsenal", "Liverpool", "2026-11-29T16:30:00Z")
    assert find_fixture("Arsenal v Liverpool | Highlights", "2026-12-05T10:00:00Z", [f], None) is None


def test_brighton_ampersand_and_forest():
    f = F("pl-3", "Brighton & Hove Albion", "Nottingham Forest", "2026-11-29T15:00:00Z")
    assert find_fixture("Brighton 0-0 Nott'm Forest | Highlights", "2026-11-29T19:00:00Z", [f], None) is f


def test_team_terms_drop_generic_words():
    t = team_terms("Manchester United")
    assert "man utd" in t and "united" not in t


def test_kind_of():
    assert [kind_of(t) for t in ["X v Y | Highlights", "FULL MATCH | X v Y", "Press conference",
                                 "X v Y | Extended Highlights"]] == ["highlights", "full", "other", "highlights"]


@pytest.fixture
def con(tmp_path):
    c = store.connect(tmp_path / "w.db")
    store.upsert_fixture(c, F("premier-league-1", "Arsenal", "Liverpool", "2026-11-29T16:30:00Z"))
    store.upsert_fixture(c, F("champions-league-7", "Liverpool", "Real Madrid", "2026-11-25T20:00:00Z",
                              comp="champions-league", rnd=5))
    return c


def _row(con, vid):
    return con.execute("select kind, match_id, label from videos where video_id=?", (vid,)).fetchone()


def test_match_all_sets_kinds_and_clean_labels(con):
    vids = [Video("sky00000001", "@SkySportsPremierLeague", "Arsenal 1-2 Liverpool | Premier League Highlights", "2026-11-29T19:00:00Z"),
            Video("sky00000002", "@SkySportsPremierLeague", "Liverpool v Real Madrid | Highlights", "2026-11-25T23:00:00Z"),
            Video("lfc00000001", "@LiverpoolFC", "Late winner! Liverpool v Real Madrid | Highlights", "2026-11-26T09:00:00Z"),
            Video("lfc00000002", "@LiverpoolFC", "Liverpool 4-3 Newcastle | Full Match | Premier League 1995/96", "2026-10-01T09:00:00Z"),
            Video("lfc00000003", "@LiverpoolFC", "Inside training", "2026-11-27T09:00:00Z")]
    for v in vids:
        store.upsert_video(con, v)
    counts = match_all(con, load_config())
    assert _row(con, "sky00000001") == ("highlights", "premier-league-1", "Arsenal v Liverpool")
    assert _row(con, "sky00000002")[1] is None            # Sky channel isn't used for the Champions League
    assert _row(con, "lfc00000001")[:2] == ("highlights", "champions-league-7")
    assert _row(con, "lfc00000002") == ("classic", None, "Liverpool v Newcastle · 1995/96")
    assert _row(con, "lfc00000003")[0] == "other"
    assert counts["highlights"] == 2 and counts["classic"] == 1
    assert all(is_clean(l) for (l,) in con.execute("select label from videos where label is not null"))


def test_unmatched_highlight_retried_when_fixture_arrives(con):
    store.upsert_video(con, Video("sky00000009", "@SkySportsPremierLeague", "Chelsea v Spurs | Highlights", "2026-11-30T19:00:00Z"))
    match_all(con, load_config())
    assert _row(con, "sky00000009")[1] is None
    store.upsert_fixture(con, F("premier-league-9", "Chelsea", "Tottenham Hotspur", "2026-11-30T16:30:00Z"))
    match_all(con, load_config())
    assert _row(con, "sky00000009")[1] == "premier-league-9"
