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
    assert _row(con, "lfc00000002") == ("classic", None, "Liverpool 4-3 Newcastle | Premier League 1995/96")
    assert _row(con, "lfc00000003")[0] == "other"
    assert counts["highlights"] == 2 and counts["classic"] == 1
    assert all(is_clean(l) for (l,) in con.execute("select label from videos where label is not null and kind != 'classic'"))


def test_unmatched_highlight_retried_when_fixture_arrives(con):
    store.upsert_video(con, Video("sky00000009", "@SkySportsPremierLeague", "Chelsea v Spurs | Highlights", "2026-11-30T19:00:00Z"))
    match_all(con, load_config())
    assert _row(con, "sky00000009")[1] is None
    store.upsert_fixture(con, F("premier-league-9", "Chelsea", "Tottenham Hotspur", "2026-11-30T16:30:00Z"))
    match_all(con, load_config())
    assert _row(con, "sky00000009")[1] == "premier-league-9"


@pytest.mark.parametrize("title", [
    "Liverpool Women 2-1 Arsenal Women | WSL Highlights",
    "Liverpool U21 v Arsenal U21 | Premier League 2 Highlights",
    "Liverpool U18 v Arsenal U18 | Highlights",
    "LFC Legends v Arsenal Legends | Highlights",
    "Classic highlights: Liverpool v Arsenal 2009",
    "Throwback | Liverpool v Arsenal | Highlights",
    "On this day: Liverpool v Arsenal | Highlights",
])
def test_women_youth_and_retro_videos_never_match(con, title):
    store.upsert_fixture(con, F("premier-league-5", "Liverpool", "Arsenal", "2026-12-01T20:00:00Z"))
    store.upsert_video(con, Video("lfc00000099", "@LiverpoolFC", title, "2026-12-02T09:00:00Z"))
    match_all(con, load_config())
    kind, mid, _ = _row(con, "lfc00000099")
    assert mid is None and kind in ("other", "classic")


def test_retro_full_match_goes_to_classics_not_current_fixture(con):
    store.upsert_fixture(con, F("premier-league-5", "Liverpool", "Arsenal", "2026-12-01T20:00:00Z"))
    store.upsert_video(con, Video("lfc00000098", "@LiverpoolFC", "Classic full match: Liverpool v Arsenal 2009", "2026-12-02T09:00:00Z"))
    match_all(con, load_config())
    assert _row(con, "lfc00000098") == ("classic", None, "Liverpool v Arsenal 2009")


def test_womens_full_match_is_not_a_classic(con):
    store.upsert_video(con, Video("lfc00000097", "@LiverpoolFC", "Full match: Liverpool Women v Everton Women 2021", "2026-10-02T09:00:00Z"))
    match_all(con, load_config())
    assert _row(con, "lfc00000097")[0] == "other"



def _search(con, vid, title, minutes):
    store.upsert_video(con, Video(vid, "search", title, "2015-01-01T00:00:00Z"))
    con.execute("update videos set source_name='Retro Reds', duration_s=? where video_id=?", (minutes * 60, vid))


def test_search_results_become_classics_with_real_titles(con):
    _search(con, "srch0000001", "Liverpool 3-1 Borussia Monchengladbach 1977 European Cup Final", 100)
    match_all(con, load_config(), season=2026)
    assert _row(con, "srch0000001") == ("classic", None, "Liverpool 3-1 Borussia Monchengladbach 1977 European Cup Final")


@pytest.mark.parametrize("title,minutes", [
    ("Liverpool 2-1 Sunderland 2026 full match", 100),        # this season: could spoil
    ("Liverpool v Everton full match", 100),                   # no year: can't tell how old
    ("Liverpool v Everton 1984 Milk Cup Final", 30),           # too short to be a full match
    ("Liverpool Legends v Milan Glorie 2015", 100),           # not the first team
    ("Everton v Leeds 1975", 100),                             # not Liverpool
])
def test_search_results_rejected(con, title, minutes):
    _search(con, "srch0000002", title, minutes)
    match_all(con, load_config(), season=2026)
    assert _row(con, "srch0000002")[0] == "other"


def test_official_full_match_this_season_is_not_a_classic(con):
    store.upsert_video(con, Video("lfc00000096", "@LiverpoolFC", "Full match: Liverpool v Leeds 2026 friendly", "2026-08-01T09:00:00Z"))
    match_all(con, load_config(), season=2026)
    assert _row(con, "lfc00000096")[0] == "other"


@pytest.mark.parametrize("title", [
    "Liverpool F.C 1976/77 Season Review",
    "1978/79 - Match Of The Day (Everton v Liverpool & Wolves v Man Utd - 28.10.78)",
    "1996 01 20 MOTD Liverpool v Leeds United Newcastle Utd v Bolton Wanderers",
    "Liverpool 1980s - all the goals",
])
def test_search_results_that_are_not_one_match_rejected(con, title):
    _search(con, "srch0000003", title, 100)
    match_all(con, load_config(), season=2026)
    assert _row(con, "srch0000003")[0] == "other"


@pytest.mark.parametrize("a,b,same", [
    ("08 05 1971 FA Cup Final Arsenal v Liverpool ITV HD AI", "1971 FA Cup Final | Arsenal vs. Liverpool", True),
    ("04 05 1974 Liverpool v Newcastle Utd ITV HD AI", "LIVERPOOL FC vs NEWCASTLE UNITED (1974 - FA CUP)", True),
    ("ECC 1964-65. Quarter-finals. Decisive match. Liverpool FC - FC Köln.", "Liverpool FC vs. 1. FC Köln (1964) | Replay", True),
    ("Liverpool v Everton 1984 Milk Cup Final", "Everton v Liverpool 1984 Charity Shield", False),
    ("Inter v Liverpool 1965 European Cup semi-final 1st leg", "Liverpool v Inter 1965 European Cup semi-final 2nd leg", False),
    ("Liverpool v Everton 1984", "Liverpool v Newcastle 1984", False),
    ("Liverpool v Everton 1984", "Liverpool v Everton 1986", False),
])
def test_same_classic_game(a, b, same):
    from footy.watch.match import classic_key, same_game
    ka, kb = classic_key(a, "Liverpool"), classic_key(b, "Liverpool")
    assert same_game(ka, kb) is same, (ka, kb)


@pytest.mark.parametrize("a,b,same", [
    ("Liverpool - Borussia Dortmund 1965/1966 Cup Winners Cup Final", "UEFA Cup Winners Cup 1966 Final Borussia Dortmund vs FC Liverpool", True),
    ("Liverpool v Everton 1984-85", "Liverpool v Everton 1985 FA Cup", False),      # season spans need the same competition
])
def test_same_classic_game_across_season_years(a, b, same):
    from footy.watch.match import classic_key, same_game
    assert same_game(classic_key(a, "Liverpool"), classic_key(b, "Liverpool")) is same


@pytest.mark.parametrize("title", ["August 23, 2025 - Liverpool FULL SHOW", "Liverpool v Everton 1989 WATCHALONG",
                                   "Liverpool 1977 European Cup final reaction", "Liverpool podcast 2019 special"])
def test_shows_and_watchalongs_are_not_classics(con, title):
    _search(con, "srch0000004", title, 100)
    match_all(con, load_config(), season=2026)
    assert _row(con, "srch0000004")[0] == "other"
