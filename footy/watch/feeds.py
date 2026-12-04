"""Official YouTube uploads: Data API (uploads playlist, 1 unit a page) with RSS fallback.

`search.list` is never used (100 units a call). The API key comes from YOUTUBE_API_KEY and
is scrubbed from anything logged.
"""

from __future__ import annotations

import datetime as dt
import logging
import os
import xml.etree.ElementTree as ET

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
