from footy.watch import Video, load_config
from footy.watch import store


def test_schema_has_no_score_columns(tmp_path):
    con = store.connect(tmp_path / "w.db")
    cols = {r[1] for t in ("fixtures", "videos") for r in con.execute(f"PRAGMA table_info({t})")}
    assert cols
    assert not {c for c in cols if "goal" in c or "score" in c}


def test_upsert_video_keeps_match_on_resave(tmp_path):
    con = store.connect(tmp_path / "w.db")
    store.upsert_video(con, Video("abc", "@SkySportsPremierLeague", "t", "2026-11-29T18:00:00Z"))
    store.set_match(con, "abc", "highlights", "pl-1", "Arsenal v Liverpool")
    store.upsert_video(con, Video("abc", "@SkySportsPremierLeague", "t", "2026-11-29T18:00:00Z"))
    assert con.execute("select match_id from videos").fetchone()[0] == "pl-1"


def test_connect_creates_parent_dir(tmp_path):
    store.connect(tmp_path / "a" / "b" / "w.db")
    assert (tmp_path / "a" / "b" / "w.db").exists()


def test_config_loads():
    c = load_config()
    assert c["provider"]["name"] == "Sky Go" and c["channels"][0]["handle"] == "@SkySportsPremierLeague"
    assert c["provider"]["competitions"] == ["premier-league", "league-cup"]
