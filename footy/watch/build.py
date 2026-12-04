"""Build everything Watch publishes: watch.json, the phone page and the Stremio add-on."""

from __future__ import annotations

import datetime as dt
import logging
import os
from pathlib import Path

from .. import config
from . import feeds, fixtures, load_config, store
from .catalog import build_catalog, write_catalog
from .match import match_all
from .page import build_page
from .stremio import write_addon

log = logging.getLogger(__name__)


def default_base_url() -> str:
    if os.environ.get("WATCH_BASE_URL"):
        return os.environ["WATCH_BASE_URL"].rstrip("/")
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    if "/" in repo:
        owner, name = repo.split("/", 1)
        return f"https://{owner.lower()}.github.io/{name}"
    return "."


def run(out: Path | str, refresh: bool = True, db_path: Path | None = None,
        now_utc: str | None = None, base_url: str | None = None) -> dict:
    out = Path(out)
    cfg = load_config()
    con = store.connect(db_path)
    now_utc = now_utc or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    report: dict = {"fixtures": 0, "feeds": {}, "matched": {}}
    if refresh:
        try:
            report["fixtures"] = fixtures.refresh_fixtures(con, cfg)
        except Exception as e:
            log.warning("watch: fixture refresh failed: %s", e)
            report["fixtures"] = f"error: {e}"
        try:
            season_start = f"{config.current_season()}-{cfg.get('season_start', '08-01')}"
            report["feeds"] = feeds.refresh_videos(con, cfg, season_start)
        except Exception as e:
            log.warning("watch: video refresh failed: %s", e)
            report["feeds"] = {"error": str(e)}
        try:
            report["classics_search"] = feeds.search_classics(con, cfg)
        except Exception as e:
            log.warning("watch: classics search failed: %s", e)
            report["classics_search"] = {"error": str(e)}
    report["matched"] = match_all(con, cfg)
    cat = build_catalog(con, cfg, now_utc)
    write_catalog(cat, out)
    build_page(cat, out)
    write_addon(cat, out, base_url or default_base_url())
    report["videos"] = con.execute("select count(*) from videos").fetchone()[0]
    con.close()
    return report


def doctor(days: int = 7, db_path: Path | None = None) -> None:
    con = store.connect(db_path)
    since = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    print("WARNING: this list contains spoilers (raw YouTube titles). It is never published.\n")
    for ch, kind, label, title, pub in con.execute(
            "select channel, kind, label, title, published_utc from videos where published_utc >= ? "
            "order by channel, published_utc desc", (since,)):
        shown = label if label and kind != "other" else ("UNMATCHED" if kind in ("highlights", "full") else "-")
        print(f"{pub[:16]}  {ch:<20} {kind or '?':<10} {shown:<40} {title}")
