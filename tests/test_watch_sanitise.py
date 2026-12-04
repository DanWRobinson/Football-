import pytest

from footy.watch import Fixture
from footy.watch.sanitise import (SpoilerError, assert_clean_tree, classic_title, classic_year, fixture_label,
                                  fixture_sub, is_clean)


@pytest.mark.parametrize("s", ["Liverpool 3-1 Arsenal", "2 - 2", "Late winner at Anfield", "Salah hat-trick",
                               "3:0", "Spurs 1–0 Chelsea", "Dramatic comeback", "Own goal decides it"])
def test_dirty(s):
    assert not is_clean(s)


@pytest.mark.parametrize("s", ["Arsenal v Liverpool", "Premier League · GW14 · Sat 29 Nov",
                               "Liverpool classic · 1995/96", "Wolves v Brighton & Hove Albion",
                               "Gameweek 14", "Highlights — May not play in the UK"])
def test_clean(s):
    assert is_clean(s)


F = Fixture("premier-league-1", "premier-league", 2026, 14, "2026-11-29T16:30:00Z", "Arsenal", "Liverpool")


def test_fixture_label_and_sub():
    assert fixture_label(F) == "Arsenal v Liverpool"
    assert fixture_sub(F, "Premier League") == "Premier League · GW14 · Sun 29 Nov"


def test_sub_without_round_and_uk_date():
    # 23:30 UTC on 31 May is already 1 Jun in the UK (BST)
    f = Fixture("fa-cup-1", "fa-cup", 2026, None, "2027-05-31T23:30:00Z", "Liverpool", "Chelsea")
    assert fixture_sub(f, "FA Cup") == "FA Cup · Tue 1 Jun"


@pytest.mark.parametrize("title,want", [
    ("Liverpool 4-3 Newcastle | Full Match | Premier League 1995/96", "Liverpool 4-3 Newcastle | Premier League 1995/96"),
    ("FULL MATCH: Liverpool v AC Milan (2005)", "Liverpool v AC Milan (2005)"),
    ("Liverpool 3-1 Borussia M&#39;gladbach - 1977 European Cup Final [Full Match] #LFC 🔴", "Liverpool 3-1 Borussia M'gladbach - 1977 European Cup Final"),
    ("Liverpool v Everton 1984 Milk Cup Final  -  full game", "Liverpool v Everton 1984 Milk Cup Final"),
])
def test_classic_title_keeps_scores_drops_junk(title, want):
    assert classic_title(title) == want


def test_classic_title_caps_length():
    assert len(classic_title("Liverpool v Everton 1984 " + "x" * 300)) <= 120


@pytest.mark.parametrize("title,want", [
    ("Liverpool 4-3 Newcastle | Premier League 1995/96", 1995), ("Liverpool v St Etienne 1977", 1977),
    ("Liverpool v Spurs", None), ("Liverpool 2026 vs Arsenal", 2026)])
def test_classic_year(title, want):
    assert classic_year(title) == want


def test_assert_clean_tree_finds_path():
    with pytest.raises(SpoilerError) as e:
        assert_clean_tree({"a": [{"title": "ok"}, {"title": "Liverpool 2-0 Spurs"}], "yt": "dQw4w9WgXcQ"})
    assert "a[1].title" in str(e.value)


def test_assert_clean_tree_skips_urls_ids_dates():
    assert_clean_tree({"u": "https://x.com/a-1-2", "yt": "ab3-4cd_EF1", "ko": "2026-11-29T16:30:00Z",
                       "gw": 14, "ok": True, "n": None})

