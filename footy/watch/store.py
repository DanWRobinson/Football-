"""watch.db: fixtures and videos. Deliberately has nowhere to put a score."""

from __future__ import annotations

import sqlite3
from pathlib import Path

from .. import config
from . import Fixture, Video

WATCH_DB = config.DATA_DIR / "watch" / "watch.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS fixtures (
    match_id    TEXT PRIMARY KEY,
    comp        TEXT NOT NULL,
    season      INTEGER NOT NULL,
    round       INTEGER,
    kickoff_utc TEXT NOT NULL,
    home        TEXT NOT NULL,
    away        TEXT NOT NULL,
    home_id     TEXT,
    away_id     TEXT
);
CREATE TABLE IF NOT EXISTS videos (
    video_id      TEXT PRIMARY KEY,
    channel       TEXT NOT NULL,
    title         TEXT NOT NULL,
    published_utc TEXT NOT NULL,
    kind          TEXT,            -- highlights | full | classic | other
    match_id      TEXT,
    label         TEXT
);
CREATE INDEX IF NOT EXISTS ix_videos_match ON videos(match_id);
CREATE TABLE IF NOT EXISTS search_state (
    query    TEXT PRIMARY KEY,
    last_run TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS channel_state (
    handle         TEXT PRIMARY KEY,
    channel_id     TEXT,
    uploads_id     TEXT,
    last_full_scan TEXT
);
"""


def connect(path: Path | str | None = None) -> sqlite3.Connection:
    p = Path(path or WATCH_DB)
    p.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(p)
    con.executescript(SCHEMA)
    have = {r[1] for r in con.execute("PRAGMA table_info(videos)")}
    for col, typ in (("source_name", "TEXT"), ("duration_s", "INTEGER")):   # added for classics search
        if col not in have:
            con.execute(f"ALTER TABLE videos ADD COLUMN {col} {typ}")
    return con


def upsert_fixture(con, f: Fixture) -> None:
    con.execute(
        "INSERT INTO fixtures VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(match_id) DO UPDATE SET "
        "comp=excluded.comp, season=excluded.season, round=excluded.round, kickoff_utc=excluded.kickoff_utc, "
        "home=excluded.home, away=excluded.away, home_id=excluded.home_id, away_id=excluded.away_id",
        (f.match_id, f.comp, f.season, f.round, f.kickoff_utc, f.home, f.away, f.home_id, f.away_id))


def upsert_video(con, v: Video) -> None:
    con.execute(
        "INSERT INTO videos(video_id, channel, title, published_utc) VALUES (?,?,?,?) "
        "ON CONFLICT(video_id) DO UPDATE SET title=excluded.title",
        (v.video_id, v.channel, v.title, v.published_utc))


def set_match(con, video_id: str, kind: str, match_id: str | None, label: str | None) -> None:
    con.execute("UPDATE videos SET kind=?, match_id=?, label=? WHERE video_id=?",
                (kind, match_id, label, video_id))
