"""Spoiler-free Watch: official highlights and classic full matches, never a current score.

Fixtures come from FotMob with scores dropped on arrival; videos from official YouTube
channels. Everything published goes through `sanitise.assert_clean_tree` first.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import yaml

from .. import config

CONFIG_FILE = config.ROOT / "config" / "watch.yaml"


@dataclass
class Fixture:
    match_id: str
    comp: str
    season: int
    round: int | None
    kickoff_utc: str          # ISO, e.g. 2026-11-29T16:30:00Z
    home: str                 # display names
    away: str
    home_id: str | None = None   # FotMob team ids (crests)
    away_id: str | None = None


@dataclass
class Video:
    video_id: str
    channel: str              # config handle, e.g. @SkySportsPremierLeague
    title: str                # raw YouTube title: private, never published
    published_utc: str


def load_config(path: Path | str | None = None) -> dict:
    with open(path or CONFIG_FILE, encoding="utf-8") as f:
        return yaml.safe_load(f)
