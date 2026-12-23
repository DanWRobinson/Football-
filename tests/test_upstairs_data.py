"""Upstairs: the club and squad snapshot the game starts from."""
import json
from pathlib import Path

import pytest

from upstairs import SIZES, WORLD, clubs, squads


def _page(*groups):
    return {"props": {"fallback": {"team-1": {"squad": [
        {"title": t, "members": ms} for t, ms in groups]}}}}


def _m(i, name, desc, age=25, value=1_000_000, cc="ENG"):
    return {"id": i, "name": name, "positionIdsDesc": desc, "age": age, "transferValue": value, "ccode": cc}


def test_parse_maps_positions_and_skips_the_coach():
    rows = squads.parse(_page(
        ("coach", [_m(1, "The Coach", None, 50)]),
        ("keepers", [_m(2, "A", "GK")]),
        ("defenders", [_m(3, "B", "RB,CB"), _m(4, "C", "CB")]),
        ("midfielders", [_m(5, "D", "CDM,CM"), _m(6, "E", "LM")]),
        ("attackers", [_m(7, "F", "LW"), _m(8, "G", "ST"), _m(9, "H", None)])))
    assert [(r[0], r[2]) for r in rows] == [("A", "GK"), ("B", "FB"), ("C", "CB"), ("D", "MF"), ("E", "WG"),
                                            ("F", "WG"), ("G", "ST"), ("H", "ST")]


def test_parse_copes_with_missing_value_age_and_duplicates():
    rows = squads.parse(_page(("keepers", [_m(1, "A", "GK", value=None), _m(1, "A", "GK"), _m(2, "B", "GK", age=None)])))
    assert rows == [["A", "ENG", "GK", 25, 0]]
    assert squads.parse({"nothing": 1}) == []


def test_a_failed_page_keeps_the_previous_squad(monkeypatch):
    monkeypatch.setattr(squads, "fetch", lambda fm: (_ for _ in ()).throw(RuntimeError("down")))
    cs = [{"id": "x", "name": "X", "fm": "1"}, {"id": "y", "name": "Y", "fm": "2"}]
    assert squads.add_squads(cs, {"x": [["A", "ENG", "GK", 25, 0]]}) == 0
    assert cs[0]["sq"] == [["A", "ENG", "GK", 25, 0]] and cs[1]["sq"] == []


def test_check_refuses_a_short_division():
    good = [{"id": f"{t}-{i}", "tier": t} for t, n in enumerate(SIZES, 1) for i in range(n)]
    clubs.check(good)
    with pytest.raises(ValueError):
        clubs.check(good[1:])


def test_snapshot_is_complete():
    w = json.loads(WORLD.read_text(encoding="utf-8"))
    cs = w["clubs"]
    clubs.check(cs)
    mean = [sum(c["lvl"] for c in cs if c["tier"] == t) / SIZES[t - 1] for t in range(1, 6)]
    assert mean == sorted(mean, reverse=True)
    assert sum(len(c["sq"]) >= 15 for c in cs) >= 110          # the game fills any gaps itself
    for c in cs:
        assert len(c["c"]) in (2, 3) and c["name"] and c["short"]
        for name, nat, pos, age, value in c["sq"]:
            assert name and pos in {"GK", "CB", "FB", "MF", "WG", "ST"} and 14 <= age <= 46 and value >= 0


def test_page_is_one_file_and_installable(tmp_path):
    from upstairs import build
    page = build.build(tmp_path)
    html = page.read_text(encoding="utf-8")
    assert html.startswith("<!DOCTYPE html>") and "<title>Upstairs</title>" in html
    assert "/*JS*/" not in html and "https://" not in html.split("<script")[0]      # nothing fetched from elsewhere
    man = json.loads((page.parent / "manifest.webmanifest").read_text())
    assert man["name"] == "Upstairs" and man["scope"] == "./"                        # its own app, not BetWise's
    assert all((page.parent / i["src"]).exists() for i in man["icons"])
    alone = build.page(installable=False)
    assert "manifest" not in alone.split("<style>")[0] and "serviceWorker" not in alone


def test_bundler_refuses_what_it_cannot_join(tmp_path):
    from upstairs import build
    (tmp_path / "a.js").write_text("import x from './b.js';\n")
    with pytest.raises(ValueError, match="can't bundle"):
        build.bundle("a", tmp_path)
    (tmp_path / "a.js").write_text("import { b } from './b.js';\nexport const a = 1;\n")
    (tmp_path / "b.js").write_text("import { a } from './a.js';\nexport const b = 1;\n")
    with pytest.raises(ValueError, match="circular"):
        build.bundle("a", tmp_path)


def test_committed_snapshot_is_tracked():
    """The repo ignores folders called data/; this one must not be."""
    import subprocess
    root = Path(__file__).parent.parent
    if (root / ".git").exists():
        assert subprocess.run(["git", "check-ignore", "-q", "upstairs/data/world.json"], cwd=root).returncode == 1
