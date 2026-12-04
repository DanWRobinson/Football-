import json
import re

import pytest

from footy.watch.sanitise import assert_clean_tree
from footy.watch.stremio import write_addon

BASE = "https://example.github.io/Football-"


def M(mid, label, ko, sources):
    return {"id": f"bwwatch-{mid}", "label": label, "sub": "Premier League · GW14 · Sun 29 Nov", "ko": ko,
            "crest": ["9825", "8650"], "sources": sources}


SKY = {"yt": "sky00000001", "name": "Sky Sports"}
PLC = {"yt": "pl000000001", "name": "Premier League", "note": "May not play in the UK"}
CAT = {"built": "2026-12-04T18:00:00Z",
       "highlights": [{"gw": 14, "label": "Gameweek 14", "matches": [
           M("premier-league-2", "Chelsea v Tottenham", "2026-11-29T12:30:00Z", [SKY]),
           M("premier-league-1", "Arsenal v Liverpool", "2026-11-29T16:30:00Z", [SKY, PLC])]},
                      {"gw": 13, "label": "Gameweek 13", "matches": [
           M("premier-league-4", "Wolves v Fulham", "2026-11-22T15:00:00Z", [])]}],
       "team": {"name": "Liverpool", "matches": [
           M("league-cup-8", "Liverpool v Crystal Palace", "2026-12-02T19:45:00Z", []),
           M("premier-league-1", "Arsenal v Liverpool", "2026-11-29T16:30:00Z", [SKY, PLC]),
           M("champions-league-7", "Liverpool v Real Madrid", "2026-11-25T20:00:00Z",
             [{"yt": "lfc00000001", "name": "Liverpool FC"}])]},
       "classics": [{"id": "bwwatch-c-srch0000001-abcdef", "label": "Liverpool 3-1 Gladbach 1977", "yt": "srch0000001",
                     "name": "Retro Reds", "year": 1977, "decade": "1970s"},
                    {"id": "bwwatch-c-srch0000002-abcdef", "label": "Liverpool 2-1 Gladbach 1978", "yt": "srch0000002",
                     "name": "Retro Reds", "year": 1978, "decade": "1970s"},
                    {"id": "bwwatch-c-lfc00000003-abcdef", "label": "Liverpool 1-0 Everton 2001", "yt": "lfc00000003",
                     "name": "Liverpool FC", "year": 2001, "decade": "2000s"}]}


@pytest.fixture
def out(tmp_path):
    write_addon(CAT, tmp_path, BASE)
    return tmp_path / "stremio"


def load(out, *parts):
    return json.loads(out.joinpath(*parts).read_text())


def streams(out, vid):
    return load(out, "stream", "series", f"{vid}.json")["streams"]


def test_manifest(out):
    man = load(out, "manifest.json")
    assert man["id"] == "community.betwise.watch" and man["types"] == ["series"]
    assert man["idPrefixes"] == ["bwwatch"] and set(man["resources"]) == {"catalog", "meta", "stream"}
    assert [c["id"] for c in man["catalogs"]] == ["bwwatch-pl", "bwwatch-team", "bwwatch-classics"]
    assert [c["name"] for c in man["catalogs"]] == ["PL highlights", "Liverpool", "Liverpool classics"]


def test_catalog_has_one_series_each(out):
    for cid in ("bwwatch-pl", "bwwatch-team", "bwwatch-classics"):
        metas = load(out, "catalog", "series", f"{cid}.json")["metas"]
        assert len(metas) == 1 and metas[0]["id"] == cid and metas[0]["type"] == "series"
        assert metas[0]["poster"].startswith(BASE + "/stremio/posters/")


def test_every_meta_video_has_stream_file(out):
    for cid in ("bwwatch-pl", "bwwatch-team", "bwwatch-classics"):
        for v in load(out, "meta", "series", f"{cid}.json")["meta"]["videos"]:
            assert streams(out, v["id"])


def test_matches_without_any_stream_are_left_out(out):
    ids = [v["id"] for v in load(out, "meta", "series", "bwwatch-pl.json")["meta"]["videos"]]
    assert "bwwatch-premier-league-4" not in ids
    team_ids = [v["id"] for v in load(out, "meta", "series", "bwwatch-team.json")["meta"]["videos"]]
    assert "bwwatch-league-cup-8" not in team_ids


def test_ids_are_url_safe(out):
    assert all(re.fullmatch(r"[a-z0-9_-]+", p.stem) for p in (out / "stream" / "series").iterdir())


def test_gameweek_is_season_and_episode_by_kickoff(out):
    vids = {v["id"]: v for v in load(out, "meta", "series", "bwwatch-pl.json")["meta"]["videos"]}
    assert (vids["bwwatch-premier-league-2"]["season"], vids["bwwatch-premier-league-2"]["episode"]) == (14, 1)
    assert (vids["bwwatch-premier-league-1"]["season"], vids["bwwatch-premier-league-1"]["episode"]) == (14, 2)
    v = vids["bwwatch-premier-league-1"]
    assert v["title"] == "Arsenal v Liverpool" and v["released"] == "2026-11-29T16:30:00Z"
    assert v["thumbnail"].endswith("/teamlogo/9825.png")


def test_streams_in_source_order_with_note(out):
    s = streams(out, "bwwatch-premier-league-1")
    assert [(x.get("ytId"), x["name"]) for x in s[:2]] == [("sky00000001", "Sky Sports"), ("pl000000001", "Premier League")]
    assert s[0]["title"] == "Highlights" and s[1]["title"] == "Highlights — May not play in the UK"


def test_no_external_links(out):
    for p in (out / "stream" / "series").iterdir():
        assert not any("externalUrl" in x for x in json.loads(p.read_text())["streams"])


def test_classic_stream(out):
    assert streams(out, "bwwatch-c-lfc00000003-abcdef") == [{"ytId": "lfc00000003", "name": "Liverpool FC", "title": "Full match"}]


def test_classics_seasons_are_decades(out):
    vids = load(out, "meta", "series", "bwwatch-classics.json")["meta"]["videos"]
    assert [(v["title"], v["season"], v["episode"]) for v in vids] == [
        ("Liverpool 3-1 Gladbach 1977", 1970, 1), ("Liverpool 2-1 Gladbach 1978", 1970, 2), ("Liverpool 1-0 Everton 2001", 2000, 1)]
    assert vids[0]["overview"] == "1977 · Retro Reds"


def test_every_file_but_classics_is_clean(out):
    for p in out.rglob("*.json"):
        if p.stem not in ("bwwatch-classics",) and not p.stem.startswith("bwwatch-c-"):
            assert_clean_tree(json.loads(p.read_text()))


def test_posters_written(out):
    pytest.importorskip("PIL")
    assert {p.name for p in (out / "posters").iterdir()} == {"pl.png", "team.png", "classics.png"}
