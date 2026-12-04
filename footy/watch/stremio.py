"""A static Stremio add-on: plain JSON files under site/stremio/ served by GitHub Pages.

Stremio fetches <base>/manifest.json, then /catalog/series/<id>.json, /meta/series/<id>.json
and /stream/series/<videoId>.json. GitHub Pages sends Access-Control-Allow-Origin: *.
Each catalogue is a single "series"; Premier League gameweeks are its seasons.
"""

from __future__ import annotations

import json
from pathlib import Path

from .poster import write_posters
from .sanitise import assert_clean_tree

CREST = "https://images.fotmob.com/image_resources/logo/teamlogo/{}.png"
SERIES = [("bwwatch-pl", "PL highlights", "pl.png", "Every Premier League game, spoiler-free."),
          ("bwwatch-team", "Liverpool", "team.png", "Liverpool highlights and Sky Go replays, spoiler-free."),
          ("bwwatch-classics", "Liverpool classics", "classics.png", "Official full-match uploads of past Liverpool games.")]


def _write(path: Path, obj) -> Path:
    assert_clean_tree(obj)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path


def _match_streams(m: dict, prov: dict) -> list[dict]:
    out = []
    for s in m["sources"]:
        title = "Highlights" if "note" not in s else f"Highlights — {s['note']}"
        if s.get("note") == "Full match":
            title = "Full match"
        out.append({"ytId": s["yt"], "name": s["name"], "title": title})
    if m.get("replay"):
        out.append({"externalUrl": prov["url"], "name": prov["name"],
                    "title": f"Full replay on {prov['name']} — may show the score"})
    return out


def _video(m: dict, season: int, episode: int) -> dict:
    v = {"id": m["id"], "title": m["label"], "season": season, "episode": episode,
         "released": m["ko"], "overview": m["sub"]}
    if m.get("crest") and m["crest"][0]:
        v["thumbnail"] = CREST.format(m["crest"][0])
    return v


def write_addon(cat: dict, out_dir: Path, base_url: str) -> list[Path]:
    root = Path(out_dir) / "stremio"
    base = base_url.rstrip("/")
    has_posters = write_posters(out_dir)
    prov = cat["provider"]
    written: list[Path] = []

    streams: dict[str, list] = {}
    pl_videos, team_videos, classic_videos = [], [], []
    for g in cat["highlights"]:
        ep = 0
        for m in g["matches"]:
            st = _match_streams(m, prov)
            if st:
                ep += 1
                pl_videos.append(_video(m, g["gw"], ep))
                streams[m["id"]] = st
    for i, m in enumerate(cat["team"]["matches"], 1):
        st = _match_streams(m, prov)
        if st:
            team_videos.append(_video(m, 1, len(team_videos) + 1))
            streams[m["id"]] = st
    for c in cat["classics"]:
        classic_videos.append({"id": c["id"], "title": c["label"], "season": 1, "episode": len(classic_videos) + 1})
        streams[c["id"]] = [{"ytId": c["yt"], "name": c.get("name", "Official"), "title": "Full match"}]

    manifest = {"id": "community.betwise.watch", "version": "1.0.0", "name": "Spoiler-free football",
                "description": "Premier League highlights and Liverpool replays, spoiler-free.",
                "types": ["series"], "idPrefixes": ["bwwatch"], "resources": ["catalog", "meta", "stream"],
                "catalogs": [{"type": "series", "id": sid, "name": name} for sid, name, _, _ in SERIES],
                "behaviorHints": {"configurable": False}}
    written.append(_write(root / "manifest.json", manifest))

    for (sid, name, poster, desc), videos in zip(SERIES, (pl_videos, team_videos, classic_videos)):
        preview = {"id": sid, "type": "series", "name": name, "description": desc}
        if has_posters:
            preview["poster"] = f"{base}/stremio/posters/{poster}"
            preview["background"] = preview["poster"]
        written.append(_write(root / "catalog" / "series" / f"{sid}.json", {"metas": [preview]}))
        written.append(_write(root / "meta" / "series" / f"{sid}.json", {"meta": {**preview, "videos": videos}}))
    for vid, st in streams.items():
        written.append(_write(root / "stream" / "series" / f"{vid}.json", {"streams": st}))
    return written
