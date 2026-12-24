"""Top Operator: the club and squad snapshot the game starts from."""
import json
from pathlib import Path

import pytest

from top_operator import SIZES, WORLD, clubs, squads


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


def test_a_failed_page_keeps_the_previous_squad_and_manager(monkeypatch):
    monkeypatch.setattr(squads, "page", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("down")))
    cs = [{"id": "x", "name": "X", "fm": "1"}, {"id": "y", "name": "Y", "fm": "2"}]
    old = {"x": {"id": "x", "sq": [["A", "ENG", "GK", 25, 0]], "m": ["Boss", "ENG", 50, "4-4-2"]}}
    assert squads.add_squads(cs, old) == 0
    assert cs[0]["sq"] == old["x"]["sq"] and cs[0]["m"] == old["x"]["m"]
    assert cs[1]["sq"] == [] and cs[1]["m"] is None


def _club_page(coach, history=(), formation="4-2-3-1"):
    p = _page(("coach", coach), ("keepers", [_m(i, f"P{i}", "GK") for i in range(20, 26)]))
    p["props"]["fallback"]["team-1"] |= {"overview": {"lastLineupStats": {"formation": formation}},
                                        "coachHistory": list(history)}
    return p


def _spell(i, name, season, games, ppg=1.35):
    return {"id": i, "name": name, "season": season, "win": games, "draw": 0, "loss": 0, "pointsPerGame": ppg}


def test_manager_comes_from_the_squad_page():
    assert squads.parse_manager(_club_page([_m(1, "The Boss", None, 50, cc="WAL")])) == ["The Boss", "WAL", 50, "4-2-3-1"]
    assert squads.parse_manager(_club_page([])) is None                      # nobody in charge: the game invents one
    assert squads.parse_manager(_club_page([_m(1, "The Boss", None, None)])) is None
    assert squads.parse_manager(_club_page([_m(1, "B", None, 50)], formation=None)) == ["B", "ENG", 50, ""]


def _coach_page(name, age, team=None, coach=True):
    return {"props": {"pageProps": {"data": {
        "name": name, "isCoach": coach, "primaryTeam": team and {"teamName": team},
        "playerInformation": [{"title": "Age", "translationKey": "age_sentencecase", "value": {"numberValue": age}},
                              {"title": "Country", "translationKey": "country_sentencecase", "countryCode": "ENG"}]}}}}


def test_hiring_list_is_recent_managers_without_a_job(monkeypatch):
    club = _club_page([_m(1, "The Boss", None, 50)], [
        _spell(9, "Long Gone", "2019/2020", 40), _spell(2, "Just Left", "2025/2026", 30, 1.75),
        _spell(3, "Caretaker", "2026/2027", 3), _spell(4, "New Job", "2025/2026", 20), _spell(5, "Retired", "2025/2026", 20),
        _spell(6, "Page Down", "2025/2026", 20), _spell(7, "New Page Down", "2025/2026", 20), _spell(1, "The Boss", "2026/2027", 20)])
    asked = []

    def page(path, **k):
        asked.append(path)
        if path.startswith("teams"):
            return club
        i = int(path.split("/")[1])
        if i in (6, 7):
            raise RuntimeError("down")
        return {2: _coach_page("Just Left", 47), 4: _coach_page("New Job", 50, "Benfica"), 5: _coach_page("Retired", 71)}[i]
    monkeypatch.setattr(squads, "page", page)
    cs = [{"id": "x", "name": "X", "fm": "1", "lvl": 60.0}]
    assert squads.add_squads(cs) == 1
    free = squads.out_of_work(cs, 2026, [["Page Down", "SCO", 55, 58.0]])
    assert free == [["Just Left", "ENG", 47, 62.0, ["x"]], ["Page Down", "SCO", 55, 58.0]]
    assert "players/9" not in asked and "players/3" not in asked and "players/1" not in asked
    assert "past" not in cs[0]                                               # working notes stay out of the snapshot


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
    managers = [c["m"] for c in cs if c["m"]]
    assert len(managers) >= 100 and all(n and 25 <= age <= 80 for n, nat, age, shape in managers)
    free = w["free"]
    assert len(free) >= 25 and all(n and 25 <= age <= 66 and 30 <= q <= 95 and left <= {c["id"] for c in cs}
                                  for n, nat, age, q, left in ((*r[:4], set(r[4])) for r in free))
    names = [m[0] for m in managers] + [m[0] for m in free]
    assert len(set(names)) == len(names)                       # nobody is in work and out of it


def test_page_is_one_file_and_installable(tmp_path):
    from top_operator import build
    page = build.build(tmp_path)
    html = page.read_text(encoding="utf-8")
    assert html.startswith("<!DOCTYPE html>") and "<title>Top Operator</title>" in html
    assert "/*JS*/" not in html and "https://" not in html.split("<script")[0]      # nothing fetched from elsewhere
    man = json.loads((page.parent / "manifest.webmanifest").read_text())
    assert man["name"] == "Top Operator" and man["scope"] == "./"                        # its own app, not BetWise's
    assert all((page.parent / i["src"]).exists() for i in man["icons"])
    alone = build.page(installable=False)
    assert "manifest" not in alone.split("<style>")[0] and "serviceWorker" not in alone


def test_bundler_refuses_what_it_cannot_join(tmp_path):
    from top_operator import build
    (tmp_path / "a.js").write_text("import x from './b.js';\n")
    with pytest.raises(ValueError, match="can't bundle"):
        build.bundle("a", tmp_path)
    (tmp_path / "a.js").write_text("import { b } from './b.js';\nexport const a = 1;\n")
    (tmp_path / "b.js").write_text("import { a } from './a.js';\nexport const b = 1;\n")
    with pytest.raises(ValueError, match="circular"):
        build.bundle("a", tmp_path)
    (tmp_path / "b.js").write_text("export const b = 1, c = 2;\n")      # c would silently go missing
    for use in ("import { b, c } from './b.js';", "import * as B from './b.js';\nB.c();", "import * as B from './b.js';\nconst { b, c } = B;"):
        (tmp_path / "a.js").write_text(use + "\n")
        with pytest.raises(ValueError, match="doesn't export c"):
            build.bundle("a", tmp_path)


def test_committed_snapshot_is_tracked():
    """The repo ignores folders called data/; this one must not be."""
    import subprocess
    root = Path(__file__).parent.parent
    if (root / ".git").exists():
        assert subprocess.run(["git", "check-ignore", "-q", "top_operator/data/world.json"], cwd=root).returncode == 1
