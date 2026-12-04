"""watch.json: the one score-free list both the phone page and Stremio are built from."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

from ..names import canonical, normalise
from . import Fixture
from .match import NOT_A_MATCH, classic_key, same_game
from .sanitise import assert_clean_tree, classic_year, fixture_label, fixture_sub


def safe_id(raw: str) -> str:
    """Stremio/URL-safe id; a short hash keeps case-only differences (YouTube ids) apart."""
    tail = re.sub(r"[^a-z0-9_-]", "_", raw.lower())
    return f"bwwatch-{tail}-{hashlib.sha1(raw.encode()).hexdigest()[:6]}"


def _match_id(match_id: str) -> str:
    return "bwwatch-" + re.sub(r"[^a-z0-9_-]", "_", match_id.lower())


def build_catalog(con, cfg: dict, now_utc: str) -> dict:
    comps = cfg["competitions"]
    order = {c["handle"]: i for i, c in enumerate(cfg["channels"])}
    chans = {c["handle"]: c for c in cfg["channels"]}
    team, team_key = cfg["team"], canonical(cfg["team"])

    sources: dict[str, list] = {}
    for vid, handle, kind, mid, pub in con.execute(
            "select video_id, channel, kind, match_id, published_utc from videos "
            "where match_id is not null and kind in ('highlights','full')"):
        sources.setdefault(mid, []).append((order.get(handle, 99), pub, vid, handle, kind))

    def entry(f: Fixture) -> dict:
        srcs = []
        for _, _, vid, handle, kind in sorted(sources.get(f.match_id, [])):
            ch = chans.get(handle, {})
            s = {"yt": vid, "name": ch.get("name", handle)}
            note = "Full match" if kind == "full" else ch.get("note")
            if note:
                s["note"] = note
            srcs.append(s)
        return {"id": _match_id(f.match_id), "label": fixture_label(f),
                "sub": fixture_sub(f, comps.get(f.comp, {}).get("name", f.comp)),
                "ko": f.kickoff_utc, "crest": [f.home_id, f.away_id], "sources": srcs}

    played = [Fixture(*r) for r in con.execute(
        "select match_id, comp, season, round, kickoff_utc, home, away, home_id, away_id from fixtures "
        "where kickoff_utc <= ?", (now_utc,))]

    gws: dict[int, list] = {}
    for f in played:
        if comps.get(f.comp, {}).get("highlights"):
            gws.setdefault(f.round or 0, []).append(f)
    highlights = [{"gw": gw, "label": f"Gameweek {gw}" if gw else "Premier League",
                   "matches": [entry(f) for f in sorted(fs, key=lambda f: f.kickoff_utc)]}
                  for gw, fs in sorted(gws.items(), reverse=True)]

    team_fx = sorted((f for f in played if team_key in (canonical(f.home), canonical(f.away))),
                     key=lambda f: f.kickoff_utc, reverse=True)

    # old games: their own titles (scores allowed), oldest first; official uploads win duplicates
    ccfg = cfg.get("classics") or {}
    excl = [(str(e), set(normalise(str(e)).split())) for e in ccfg.get("exclude") or []]
    classics, kept = [], []
    rows = con.execute("select video_id, label, channel, source_name, published_utc from videos where kind='classic'")
    for vid, label, handle, source, _ in sorted(rows, key=lambda r: (r[2] not in chans, r[4])):
        label = label or ""
        words = set(normalise(label).split())
        year, key = classic_year(label), classic_key(label, team)
        if (not year or not key[1] or NOT_A_MATCH.search(label) or any(vid == raw or (ws and ws <= words) for raw, ws in excl)
                or any(same_game(key, k) or normalise(label) == l for k, l in kept)):
            continue
        kept.append((key, normalise(label)))
        classics.append({"id": safe_id("c-" + vid), "label": label, "yt": vid, "year": year,
                         "decade": f"{year // 10 * 10}s",
                         "name": chans.get(handle, {}).get("name") or source or "YouTube"})
    classics.sort(key=lambda c: (c["year"], c["label"]))

    return {"built": now_utc,
            "highlights": highlights,
            "team": {"name": team, "matches": [entry(f) for f in team_fx]},
            "classics": classics}


def write_catalog(cat: dict, out_dir: Path) -> Path:
    # Classics are old games shown with their real titles: everything else must be score-free
    assert_clean_tree({k: v for k, v in cat.items() if k != "classics"})
    p = Path(out_dir) / "watch" / "watch.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(cat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return p
