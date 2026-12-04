from pathlib import Path

import pytest

from footy.sources.http import FetchError
from footy.watch import Video, feeds, load_config, store

FIX = Path(__file__).parent / "fixtures" / "watch"
CFG = load_config()
SKY = {"handle": "@SkySportsPremierLeague", "name": "Sky Sports", "role": "highlights", "comps": ["premier-league"]}


def item(vid, published, title="A v B | Highlights"):
    return {"snippet": {"publishedAt": published, "title": title, "resourceId": {"videoId": vid}}}


class FakeYT:
    """Serves YouTube API / RSS responses by URL; records what was called."""

    def __init__(self, pages=None, fail_playlist=False):
        self.calls, self.pages, self.fail_playlist = [], pages or {}, fail_playlist

    def __call__(self, url, params=None, **kw):
        params = params or {}
        if "feeds/videos.xml" in url:
            self.calls.append("rss")
            return (FIX / "yt_rss.xml").read_text()
        name = url.rsplit("/", 1)[-1]
        self.calls.append(name)
        if name == "channels":
            h = params["forHandle"].lstrip("@")
            return {"items": [{"id": f"UC{h}", "contentDetails": {"relatedPlaylists": {"uploads": f"UU{h}"}}}]}
        if self.fail_playlist:
            raise FetchError(f"{url}: HTTP 403 for {url}?key={params.get('key')}")
        return self.pages[params.get("pageToken", "")]


@pytest.fixture
def con(tmp_path):
    return store.connect(tmp_path / "w.db")


def test_pages_until_known(monkeypatch, con):
    for v in ("known000001", "known000002"):
        store.upsert_video(con, Video(v, "@SkySportsPremierLeague", "t", "2026-11-01T00:00:00Z"))
    fake = FakeYT({"": {"items": [item("new00000001", "2026-11-30T18:00:00Z"), item("new00000002", "2026-11-29T18:00:00Z")],
                        "nextPageToken": "P2"},
                   "P2": {"items": [item("known000001", "2026-11-01T00:00:00Z"), item("known000002", "2026-11-01T00:00:00Z")],
                          "nextPageToken": "P3"}})
    monkeypatch.setattr(feeds, "get", fake)
    vids = feeds.api_videos("UUsky", "KEY", "@SkySportsPremierLeague", "2026-08-01", feeds.known_ids(con, "@SkySportsPremierLeague"))
    assert fake.calls == ["playlistItems", "playlistItems"]
    assert [v.video_id for v in vids] == ["new00000001", "new00000002"]


def test_stops_at_season_start(monkeypatch, con):
    fake = FakeYT({"": {"items": [item("new00000001", "2026-08-03T18:00:00Z"), item("old00000001", "2026-07-20T18:00:00Z")],
                        "nextPageToken": "P2"}})
    monkeypatch.setattr(feeds, "get", fake)
    vids = feeds.api_videos("UUsky", "KEY", "@SkySportsPremierLeague", "2026-08-01", set())
    assert fake.calls == ["playlistItems"]
    assert [v.video_id for v in vids] == ["new00000001"]


def test_full_scan_without_cutoff_follows_all_pages(monkeypatch, con):
    fake = FakeYT({"": {"items": [item("a0000000001", "2026-01-01T00:00:00Z")], "nextPageToken": "P2"},
                   "P2": {"items": [item("b0000000001", "1999-01-01T00:00:00Z")]}})
    monkeypatch.setattr(feeds, "get", fake)
    assert len(feeds.api_videos("UUlfc", "KEY", "@LiverpoolFC", None, set())) == 2


def test_refresh_with_key_uses_api_and_remembers_channel(monkeypatch, con):
    monkeypatch.setenv("YOUTUBE_API_KEY", "KEY")
    fake = FakeYT({"": {"items": [item("new00000001", "2026-11-30T18:00:00Z")]}})
    monkeypatch.setattr(feeds, "get", fake)
    CFG = {**globals()["CFG"], "channels": [{k: v for k, v in c.items() if k != "channel_id"} for c in globals()["CFG"]["channels"]]}
    status = feeds.refresh_videos(con, CFG, "2026-08-01")
    assert status == {c["handle"]: "api" for c in CFG["channels"]}
    row = con.execute("select channel_id, uploads_id, last_full_scan from channel_state where handle='@LiverpoolFC'").fetchone()
    assert row[0] == "UCLiverpoolFC" and row[1] == "UULiverpoolFC" and row[2]


def test_quota_error_falls_back_to_rss(monkeypatch, con):
    monkeypatch.setenv("YOUTUBE_API_KEY", "SECRETKEY")
    for c in CFG["channels"]:
        con.execute("insert into channel_state values (?,?,?,NULL)", (c["handle"], "UCsky", "UUsky"))
    fake = FakeYT(fail_playlist=True)
    monkeypatch.setattr(feeds, "get", fake)
    status = feeds.refresh_videos(con, {**CFG, "channels": [SKY]}, "2026-08-01")
    assert set(status.values()) == {"rss"}
    assert con.execute("select count(*) from videos").fetchone()[0] == 15


def test_quota_error_never_leaks_key(monkeypatch, con, caplog):
    monkeypatch.setenv("YOUTUBE_API_KEY", "SECRETKEY")
    monkeypatch.setattr(feeds, "get", FakeYT(fail_playlist=True))
    with caplog.at_level("DEBUG"):
        feeds.refresh_videos(con, {**CFG, "channels": [SKY]}, "2026-08-01")
    assert "SECRETKEY" not in caplog.text


def test_no_key_and_unknown_channel_is_failed_not_crash(monkeypatch, con):
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    monkeypatch.setattr(feeds, "get", FakeYT())
    no_ids = {**CFG, "channels": [{k: v for k, v in c.items() if k != "channel_id"} for c in CFG["channels"]]}
    assert feeds.refresh_videos(con, no_ids, "2026-08-01") == {
        "@SkySportsPremierLeague": "failed", "@premierleague": "failed", "@LiverpoolFC": "failed"}


def test_rss_parse():
    vids = feeds.parse_rss((FIX / "yt_rss.xml").read_text(), "@SkySportsPremierLeague")
    assert len(vids) == 15 and vids[0].video_id == "rss00000000" and vids[0].published_utc.endswith("Z")


def test_configured_channel_id_needs_no_lookup(monkeypatch, con):
    monkeypatch.setenv("YOUTUBE_API_KEY", "KEY")
    fake = FakeYT({"": {"items": [item("new00000001", "2026-11-30T18:00:00Z")]}})
    monkeypatch.setattr(feeds, "get", fake)
    ch = {"handle": "sky-pl", "channel_id": "UCNAf1k0yIjyGu3k9BwAg3lg", "role": "highlights", "comps": ["premier-league"]}
    assert feeds.refresh_videos(con, {**CFG, "channels": [ch]}, "2026-08-01") == {"sky-pl": "api"}
    assert "channels" not in fake.calls


def test_configured_channel_id_allows_rss_without_key(monkeypatch, con):
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    fake = FakeYT()
    monkeypatch.setattr(feeds, "get", fake)
    ch = {"handle": "sky-pl", "channel_id": "UCNAf1k0yIjyGu3k9BwAg3lg", "role": "highlights", "comps": ["premier-league"]}
    assert feeds.refresh_videos(con, {**CFG, "channels": [ch]}, "2026-08-01") == {"sky-pl": "rss"}
