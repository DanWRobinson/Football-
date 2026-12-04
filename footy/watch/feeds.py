"""Official YouTube uploads: Data API (uploads playlist, 1 unit a page) with RSS fallback.

`search.list` is never used (100 units a call). The API key comes from YOUTUBE_API_KEY and
is scrubbed from anything logged.
"""

from __future__ import annotations

import datetime as dt
import logging
import os
import re
import xml.etree.ElementTree as ET

from .. import config
from ..sources.http import FetchError, get
from . import Video, store

log = logging.getLogger(__name__)
API = "https://www.googleapis.com/youtube/v3"
RSS = "https://www.youtube.com/feeds/videos.xml"
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
MAX_PAGES = 400   # safety net: 20k uploads


class QuotaOrKeyError(Exception):
    pass


def _iso(s: str) -> str:
    """Any ISO timestamp -> UTC 'YYYY-MM-DDTHH:MM:SSZ'."""
    d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _api(path: str, params: dict, key: str, ttl: float):
    try:
        return get(f"{API}/{path}", params={**params, "key": key}, as_json=True, ttl=ttl)
    except FetchError as e:
        msg = str(e).replace(key, "***")
        if "HTTP 403" in msg or "HTTP 400" in msg:
            raise QuotaOrKeyError(msg) from None
        raise FetchError(msg) from None


def uploads_playlist(handle: str, key: str) -> tuple[str, str]:
    data = _api("channels", {"part": "contentDetails", "forHandle": handle}, key, ttl=-1)
    items = data.get("items") or []
    if not items:
        raise FetchError(f"no YouTube channel for {handle}")
    return items[0]["id"], items[0]["contentDetails"]["relatedPlaylists"]["uploads"]


def known_ids(con, handle: str) -> set[str]:
    return {r[0] for r in con.execute("select video_id from videos where channel=?", (handle,))}


def api_videos(uploads_id: str, key: str, handle: str, stop_before: str | None,
               known: set[str]) -> list[Video]:
    """Newest first. Stops at a page of only known videos, or once past `stop_before`."""
    out, token = [], ""
    cutoff = _iso(stop_before + "T00:00:00Z") if stop_before and len(stop_before) == 10 else stop_before
    for _ in range(MAX_PAGES):
        params = {"part": "snippet", "playlistId": uploads_id, "maxResults": 50}
        if token:
            params["pageToken"] = token
        page = _api("playlistItems", params, key, ttl=0)
        items = page.get("items") or []
        ids, past_cutoff = [], False
        for it in items:
            sn = it.get("snippet") or {}
            vid = (sn.get("resourceId") or {}).get("videoId")
            if not vid or not sn.get("publishedAt"):
                continue
            pub = _iso(sn["publishedAt"])
            ids.append(vid)
            if cutoff and pub < cutoff:
                past_cutoff = True
                continue
            if vid not in known:
                out.append(Video(vid, handle, sn.get("title", ""), pub))
        token = page.get("nextPageToken")
        if not token or past_cutoff or (ids and all(i in known for i in ids)):
            break
    return out


def parse_rss(text: str, handle: str) -> list[Video]:
    root = ET.fromstring(text)
    out = []
    for e in root.findall("a:entry", NS):
        vid = e.findtext("yt:videoId", namespaces=NS)
        pub = e.findtext("a:published", namespaces=NS)
        if vid and pub:
            out.append(Video(vid, handle, e.findtext("a:title", default="", namespaces=NS), _iso(pub)))
    return out


def rss_videos(channel_id: str, handle: str) -> list[Video]:
    return parse_rss(get(RSS, params={"channel_id": channel_id}, ttl=0), handle)


def refresh_videos(con, cfg: dict, season_start_iso: str) -> dict[str, str]:
    key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    api_ok = bool(key)
    status: dict[str, str] = {}
    for ch in cfg["channels"]:
        handle = ch["handle"]
        row = con.execute("select channel_id, uploads_id, last_full_scan from channel_state where handle=?",
                          (handle,)).fetchone()
        channel_id, uploads_id, full_scan = row if row else (None, None, None)
        if ch.get("channel_id"):   # known id: uploads playlist is UU + the rest of it, no lookup needed
            channel_id = ch["channel_id"]
            uploads_id = "UU" + channel_id[2:]
            con.execute("insert into channel_state(handle, channel_id, uploads_id) values (?,?,?) "
                        "on conflict(handle) do update set channel_id=excluded.channel_id, "
                        "uploads_id=excluded.uploads_id", (handle, channel_id, uploads_id))
        vids, how = None, "failed"
        if api_ok:
            try:
                if not uploads_id:
                    channel_id, uploads_id = uploads_playlist(handle, key)
                    con.execute("insert into channel_state(handle, channel_id, uploads_id) values (?,?,?) "
                                "on conflict(handle) do update set channel_id=excluded.channel_id, "
                                "uploads_id=excluded.uploads_id", (handle, channel_id, uploads_id))
                stop = season_start_iso if ch.get("role") == "highlights" else None
                vids, how = api_videos(uploads_id, key, handle, stop, known_ids(con, handle)), "api"
                if ch.get("role") != "highlights" and not full_scan:
                    con.execute("update channel_state set last_full_scan=? where handle=?",
                                (dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), handle))
            except QuotaOrKeyError as e:
                log.warning("watch: YouTube API refused (%s); using RSS for the rest of this run", e)
                api_ok = False
            except Exception as e:
                log.warning("watch: YouTube API failed for %s: %s", handle, str(e).replace(key, "***"))
        if vids is None and channel_id:
            try:
                vids, how = rss_videos(channel_id, handle), "rss"
            except Exception as e:
                log.warning("watch: RSS failed for %s: %s", handle, e)
        for v in vids or []:
            store.upsert_video(con, v)
        status[handle] = how if vids is not None else "failed"
        con.commit()
    return status


# ---------------------------------------------------------------- classic full matches from all of YouTube

SEARCH_EVERY_DAYS = 30


def parse_duration(iso: str) -> int:
    m = re.fullmatch(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?", iso or "")
    if not m:
        return 0
    d, h, mi, s = (int(x or 0) for x in m.groups())
    return ((d * 24 + h) * 60 + mi) * 60 + s


def classic_queries(team: str, ccfg: dict, season: int) -> list[str]:
    years = [f"{team} full match {y}" for y in range(int(ccfg.get("from_year", 1960)), season)]
    return years + [f"{team} full match {c}" for c in ccfg.get("competitions", [])]


def _next_queries(con, queries: list[str], n: int, now: str) -> list[str]:
    last = dict(con.execute("select query, last_run from search_state"))
    cutoff = (dt.datetime.fromisoformat(now.replace("Z", "+00:00"))
              - dt.timedelta(days=SEARCH_EVERY_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    fresh = [q for q in queries if q not in last]
    stale = sorted((q for q in queries if q in last and last[q] < cutoff), key=lambda q: last[q])
    return (fresh + stale)[:n]


def _durations(ids: list[str], key: str) -> dict[str, int]:
    out = {}
    for i in range(0, len(ids), 50):
        data = _api("videos", {"part": "contentDetails", "id": ",".join(ids[i:i + 50])}, key, ttl=-1)
        for it in data.get("items") or []:
            out[it["id"]] = parse_duration((it.get("contentDetails") or {}).get("duration", ""))
    return out


def search_classics(con, cfg: dict, season: int | None = None, now: str | None = None) -> dict:
    """A few YouTube searches per run ("Liverpool full match 1977", ...), rotating through years and
    competitions. Keeps videos that name the team, give a year before this season, and run long
    enough to be a whole match. search.list costs 100 units, so the budget per run stays small."""
    from html import unescape

    from .match import NOT_FIRST_TEAM, mentions
    from .sanitise import classic_year

    key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    report = {"searches": 0, "added": 0}
    ccfg = cfg.get("classics") or {}
    if not key or ccfg.get("search") is False:
        return report
    season = season or config.current_season()
    now = now or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    min_s = int(ccfg.get("min_minutes", 60)) * 60
    team = cfg["team"]
    have = {r[0] for r in con.execute("select video_id from videos")}
    for q in _next_queries(con, classic_queries(team, ccfg, season), int(ccfg.get("searches_per_run", 3)), now):
        try:
            data = _api("search", {"part": "snippet", "type": "video", "videoDuration": "long",
                                   "maxResults": 50, "q": q}, key, ttl=0)
        except QuotaOrKeyError as e:
            log.warning("watch: YouTube search refused (%s); no more classic searches this run", e)
            break
        except Exception as e:
            log.warning("watch: classic search %r failed: %s", q, str(e).replace(key, "***"))
            continue
        report["searches"] += 1
        con.execute("insert into search_state values (?,?) on conflict(query) do update set last_run=excluded.last_run",
                    (q, now))
        cands = {}
        for it in data.get("items") or []:
            vid = (it.get("id") or {}).get("videoId")
            sn = it.get("snippet") or {}
            title = unescape(sn.get("title", ""))
            year = classic_year(title)
            if (vid and vid not in have and mentions(title, team) and not NOT_FIRST_TEAM.search(title)
                    and year and year < season):
                cands[vid] = (title, sn.get("channelTitle", ""), _iso(sn.get("publishedAt") or now))
        try:
            lengths = _durations(list(cands), key) if cands else {}
        except QuotaOrKeyError:
            break
        for vid, (title, channel_title, pub) in cands.items():
            if lengths.get(vid, 0) >= min_s:
                store.upsert_video(con, Video(vid, "search", title, pub))
                con.execute("update videos set source_name=?, duration_s=? where video_id=?",
                            (channel_title, lengths[vid], vid))
                have.add(vid)
                report["added"] += 1
        con.commit()
    con.commit()
    return report
