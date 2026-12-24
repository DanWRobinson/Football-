"""Top Operator: a director-of-football game. A separate app that reads BetWise's club data.

Python here only prepares data and bundles the page; the game itself is JavaScript in web/js.
"""

from __future__ import annotations

from pathlib import Path

APP_NAME = "Top Operator"
HERE = Path(__file__).resolve().parent
WORLD = HERE / "data" / "world.json"
COLOURS = HERE / "data" / "colours.json"
DIVISIONS = ("E0", "E1", "E2", "E3", "EC")          # tier 1..5
SIZES = (20, 24, 24, 24, 24)
