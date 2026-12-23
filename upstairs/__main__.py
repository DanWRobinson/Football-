"""python -m upstairs refresh|build"""

from __future__ import annotations

import argparse
import datetime as dt
import json
from pathlib import Path

from . import WORLD


def refresh(db_path: str | None = None, out: Path = WORLD) -> dict:
    """Rebuild world.json from the database and FotMob's squad pages."""
    from footy import config, db

    from . import clubs, squads
    old = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {"clubs": []}
    con = db.connect(db_path)
    cs = clubs.export(con)
    con.close()
    fresh = squads.add_squads(cs, {c["id"]: c.get("sq", []) for c in old["clubs"]})
    try:
        ab = clubs.abroad(config.current_season(), old.get("abroad"))
    except Exception as e:  # noqa: BLE001 - overseas clubs are a bonus; keep the last good copy
        print(f"upstairs: overseas clubs not refreshed ({e})")
        ab = old.get("abroad", [])
    world = {"made": dt.date.today().isoformat(), "clubs": cs, "abroad": ab}

    def rows(items):          # one club per line keeps the file's diffs readable
        return ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in items)
    out.write_text(f'{{"made":"{world["made"]}","clubs":[\n{rows(cs)}\n],"abroad":[\n{rows(ab)}\n]}}\n', encoding="utf-8")
    print(f"upstairs: {len(cs)} clubs, {fresh} fresh squads, {sum(len(c['sq']) for c in cs)} players, "
          f"{len(ab)} overseas clubs")
    return world


def main() -> None:
    ap = argparse.ArgumentParser(prog="upstairs", description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("refresh", help="rebuild the club and squad data")
    p.add_argument("--db", help="path to footy.db (default: the app's own)")
    p = sub.add_parser("build", help="write the game's page")
    p.add_argument("--out", default="site", help="site folder; the game goes in <out>/upstairs")
    a = ap.parse_args()
    if a.cmd == "refresh":
        refresh(a.db)
    else:
        from .build import build
        print(f"upstairs: wrote {build(Path(a.out))}")


if __name__ == "__main__":
    main()
