import json
from pathlib import Path

from footy import cli
from footy.watch import Video, build, feeds, fixtures, store
from footy.watch.fixtures import parse_fixtures
from footy.watch.sanitise import assert_clean_tree

FIX = Path(__file__).parent / "fixtures" / "watch"
NOW = "2026-12-04T18:00:00Z"


def fake_fixtures(con, cfg, season=None):
    fx = parse_fixtures(json.loads((FIX / "fotmob_pl.json").read_text()), "premier-league", 2026)
    for f in fx:
        store.upsert_fixture(con, f)
    return len(fx)


def fake_videos(con, cfg, season_start_iso):
    for v in [Video("sky00000001", "@SkySportsPremierLeague", "Arsenal 1-2 Liverpool | Premier League Highlights", "2026-11-29T19:00:00Z"),
              Video("sky00000002", "@SkySportsPremierLeague", "Man City 3-3 Man Utd | Premier League Highlights", "2026-11-30T19:00:00Z"),
              Video("lfc00000002", "@LiverpoolFC", "Liverpool 4-3 Newcastle | Full Match | 1995/96", "2026-10-01T09:00:00Z")]:
        store.upsert_video(con, v)
    return {"@SkySportsPremierLeague": "api"}


def patch(monkeypatch):
    monkeypatch.setattr(fixtures, "refresh_fixtures", fake_fixtures)
    monkeypatch.setattr(feeds, "refresh_videos", fake_videos)


def test_build_writes_everything_clean(tmp_path, monkeypatch):
    patch(monkeypatch)
    r = build.run(tmp_path / "site", db_path=tmp_path / "w.db", now_utc=NOW, base_url="https://x.github.io/F")
    for p in ["watch/index.html", "watch/watch.json", "stremio/manifest.json", "stremio/catalog/series/bwwatch-pl.json",
              "stremio/stream/series/bwwatch-premier-league-4813001.json"]:
        assert (tmp_path / "site" / p).exists(), p
    for p in (tmp_path / "site").rglob("*.json"):
        data = json.loads(p.read_text())
        if p.name == "watch.json":
            data.pop("classics")        # old games keep their real titles on purpose
        if p.name == "bwwatch-classics.json" or p.name.startswith("bwwatch-c-"):
            continue
        assert_clean_tree(data)
    html = (tmp_path / "site" / "watch" / "index.html").read_text()
    assert "Arsenal 1-2 Liverpool" not in html and "Man City 3-3" not in html and "Newcastle" in html
    assert r["fixtures"] == 3 and r["matched"]["highlights"] == 2 and r["matched"]["classic"] == 1


def test_feed_failure_still_builds(tmp_path, monkeypatch):
    patch(monkeypatch)

    def boom(*a, **k):
        raise RuntimeError("down")

    monkeypatch.setattr(feeds, "refresh_videos", boom)
    r = build.run(tmp_path / "site", db_path=tmp_path / "w.db", now_utc=NOW)
    assert (tmp_path / "site" / "watch" / "index.html").exists() and r["feeds"] == {"error": "down"}


def test_base_url_from_github_repository(monkeypatch):
    monkeypatch.delenv("WATCH_BASE_URL", raising=False)
    monkeypatch.setenv("GITHUB_REPOSITORY", "DanWRobinson/Football-")
    assert build.default_base_url() == "https://danwrobinson.github.io/Football-"


def test_cli_watch_build(tmp_path, monkeypatch):
    patch(monkeypatch)
    monkeypatch.setattr(store, "WATCH_DB", tmp_path / "w.db")
    cli.main(["watch", "build", "--out", str(tmp_path / "s"), "--no-refresh"])
    assert (tmp_path / "s" / "watch" / "index.html").exists()


def test_cli_doctor_warns_before_titles(tmp_path, monkeypatch, capsys):
    patch(monkeypatch)
    monkeypatch.setattr(store, "WATCH_DB", tmp_path / "w.db")
    build.run(tmp_path / "s", now_utc=NOW)
    cli.main(["watch", "doctor", "--days", "4000"])
    out = capsys.readouterr().out
    assert out.index("contains spoilers") < out.index("Arsenal 1-2 Liverpool")
