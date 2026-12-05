"""A static Stremio add-on: plain JSON files under site/stremio/ served by GitHub Pages.

Stremio fetches <base>/manifest.json, then /catalog/series/<id>.json, /meta/series/<id>.json
and /stream/series/<videoId>.json. GitHub Pages sends Access-Control-Allow-Origin: *.
Stremio labels seasons "Season N" and add-ons can't rename them, so nothing here uses seasons:
each gameweek ("Gameweek 14") and each classics decade ("1970s") is its own tile, listing its
games in a plain list.
"""

from __future__ import annotations

import json
from pathlib import Path

from .poster import write_posters
from .sanitise import assert_clean_tree

CREST = "https://images.fotmob.com/image_resources/logo/teamlogo/{}.png"
SERIES = [("bwwatch-pl", "PL highlights", "pl.png", "Every Premier League game, spoiler-free."),
          ("bwwatch-team", "Liverpool", "team.png", "Liverpool highlights in every competition, spoiler-free."),
          ("bwwatch-classics", "Liverpool classics", "classics.png", "Full matches of past Liverpool games, by decade. Titles can include the score.")]


def _write(path: Path, obj, check: bool = True) -> Path:
    if check:            # classics carry their real titles (scores of old games) on purpose
        assert_clean_tree(obj)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path


def _match_streams(m: dict) -> list[dict]:
    out = []
    for s in m["sources"]:
        title = "Highlights" if "note" not in s else f"Highlights — {s['note']}"
        if s.get("note") == "Full match":
            title = "Full match"
        out.append({"ytId": s["yt"], "name": s["name"], "title": title})
    return out


def _video(m: dict) -> dict:
    v = {"id": m["id"], "title": m["label"], "released": m["ko"], "overview": m["sub"]}
    if m.get("crest") and m["crest"][0]:
        v["thumbnail"] = CREST.format(m["crest"][0])
    return v


def write_addon(cat: dict, out_dir: Path, base_url: str) -> list[Path]:
    root = Path(out_dir) / "stremio"
    base = base_url.rstrip("/")
    has_posters = write_posters(out_dir)
    written: list[Path] = []

    streams: dict[str, list] = {}
    # (catalogue, tile id, tile name, videos), in the order the tiles are shown
    tiles: list[tuple[str, str, str, list]] = []
    for g in cat["highlights"]:                         # newest gameweek first
        videos = []
        for m in g["matches"]:
            st = _match_streams(m)
            if st:
                videos.append(_video(m))
                streams[m["id"]] = st
        if videos:
            tiles.append(("bwwatch-pl", f"bwwatch-pl-gw{g['gw']}", g["label"], videos))
    team_videos = []
    for m in cat["team"]["matches"]:
        st = _match_streams(m)
        if st:
            team_videos.append(_video(m))
            streams[m["id"]] = st
    tiles.append(("bwwatch-team", "bwwatch-team", cat["team"].get("name", "Liverpool"), team_videos))
    classic_ids = set()
    decades: dict[str, list] = {}
    for c in cat["classics"]:                           # already oldest first
        decades.setdefault(c["decade"], []).append(
            {"id": c["id"], "title": c["label"], "overview": f"{c['year']} · {c.get('name', 'YouTube')}"})
        streams[c["id"]] = [{"ytId": c["yt"], "name": c.get("name", "YouTube"), "title": "Full match"}]
        classic_ids.add(c["id"])
    for dec, videos in decades.items():
        tiles.append(("bwwatch-classics", f"bwwatch-classics-{dec.lower()}", dec, videos))

    manifest = {"id": "community.betwise.watch", "version": "1.1.0", "name": "Spoiler-free football",
                "description": "Premier League highlights, Liverpool games and classic full matches.",
                "types": ["series"], "idPrefixes": ["bwwatch"], "resources": ["catalog", "meta", "stream"],
                "catalogs": [{"type": "series", "id": sid, "name": name} for sid, name, _, _ in SERIES],
                "behaviorHints": {"configurable": False}}
    written.append(_write(root / "manifest.json", manifest))

    for sid, _, poster, desc in SERIES:
        metas = []
        for cid, tid, name, videos in tiles:
            if cid != sid:
                continue
            preview = {"id": tid, "type": "series", "name": name, "description": desc}
            if has_posters:
                preview["poster"] = f"{base}/stremio/posters/{poster}"
                preview["background"] = preview["poster"]
            metas.append(preview)
            written.append(_write(root / "meta" / "series" / f"{tid}.json", {"meta": {**preview, "videos": videos}},
                                  check=sid != "bwwatch-classics"))
        written.append(_write(root / "catalog" / "series" / f"{sid}.json", {"metas": metas}))
    for vid, st in streams.items():
        written.append(_write(root / "stream" / "series" / f"{vid}.json", {"streams": st}, check=vid not in classic_ids))
    return written
