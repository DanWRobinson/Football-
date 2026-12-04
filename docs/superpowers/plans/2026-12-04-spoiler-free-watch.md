# Spoiler-free Watch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A daily-built, score-free catalogue of official Premier League highlights, Liverpool matches (with Sky Go replay links) and Liverpool classics, published as a phone page and a static Stremio add-on on the existing GitHub Pages site.

**Architecture:** New package `footy/watch/` with its own SQLite file `data/watch/watch.db`. It fetches fixtures from FotMob *without scores* and videos from the YouTube Data API (RSS fallback). It matches videos to fixtures and writes `site/watch/watch.json`, which feeds `site/watch/index.html` and static Stremio JSON under `site/stremio/`. Scores never enter `watch.db`. Every published string goes through one spoiler-wall check.

**Tech Stack:** Python 3.12, sqlite3, requests (via `footy/sources/http.py`), PyYAML, pytest, Node Playwright for the browser test, GitHub Actions + Pages.

**Spec:** `docs/superpowers/specs/2026-12-04-spoiler-free-watch-design.md`

## Global Constraints

- Official sources only: YouTube channels listed in `config/watch.yaml` + Sky Go links. No other video source, no downloading or proxying video.
- No score, scoreline pattern `\d+\s*[-–:]\s*\d+`, YouTube video title, YouTube thumbnail, video duration or result word (list in Task 4) in any published file under `site/watch/` or `site/stremio/`.
- Public labels are built only from structured data: `"{Home} v {Away}"`, gameweek, date.
- `watch.db` has no score columns. The fixture fetch drops `score`/`scoreStr`.
- Replay button: Liverpool matches in competitions listed in `provider.competitions` (default `[premier-league, league-cup]`). Label `Full replay on Sky Go (if Sky showed it)`. Phone shows the confirm text `This opens Sky Go, which may show the score.` with Continue / Cancel. The Stremio `externalUrl` stream title is `Full replay on Sky Go — may show the score`.
- Highlights tab: Premier League only, current season, grouped by gameweek, newest gameweek first. Within a gameweek, order by kick-off time (never by video length or publish time).
- YouTube: use `channels.list` (forHandle) + `playlistItems.list` on the uploads playlist (1 unit/call). Never `search.list`. Key from env `YOUTUBE_API_KEY`. Missing key or HTTP 403 quota error → RSS fallback, and the build still succeeds.
- Watch page has no link to the BetWise report. Phone page uses `footy/ui.py` tokens / `DESIGN.md`.
- Stremio: ids start with `bwwatch`, contain only `[a-z0-9_-]` (no colons), type `series`.
- Don't touch `config/leagues.yaml`, which feeds the betting models.

## Review Focus

1. **Derbies and look-alike names** ("Man City v Man United", "Nottm Forest" vs "Forest Green"): each video must match exactly the fixture whose *both* teams appear in the title → test in Task 5 `test_manchester_derby_matches_right_fixture`.
2. **Same pair twice in a short span** (Liverpool v Arsenal in the PL and then the League Cup within the window): match to the most recent fixture that kicked off before the video was published, preferring the competition named in the title → test in Task 5 `test_same_pair_two_competitions`.
3. **Previews and old-meeting clips published before kick-off** ("Arsenal v Liverpool | Preview", or highlights from last season's meeting): never attach to a fixture that hadn't kicked off when the video was published → test in Task 5 `test_video_before_kickoff_not_matched`.
4. **No key / quota exhausted on a Saturday**: the build falls back to RSS, keeps everything already stored, and still publishes → test in Task 3 `test_quota_error_falls_back_to_rss`.
5. **YouTube player script blocked or offline**: the page still renders, and tapping a row shows "Couldn't load the player" instead of throwing (and never opens youtube.com, which would show the title) → test in Task 8 browser check `ytFail`.

---

### Task 1: Config and the score-free store

**Files:**
- Create: `config/watch.yaml`, `footy/watch/__init__.py`, `footy/watch/store.py`
- Test: `tests/test_watch_store.py`

**Interfaces:**
- Produces:
  - `footy.watch.store.WATCH_DB: Path` = `config.DATA_DIR / "watch" / "watch.db"`
  - `connect(path: Path | None = None) -> sqlite3.Connection` (creates the parent dir and schema)
  - Tables. `fixtures(match_id TEXT PK, comp TEXT, season INT, round INT NULL, kickoff_utc TEXT, home TEXT, away TEXT, home_id TEXT, away_id TEXT)`, with `home`/`away` as display names. `videos(video_id TEXT PK, channel TEXT, title TEXT, published_utc TEXT, kind TEXT NULL, match_id TEXT NULL, label TEXT NULL)`, where `kind` is one of `highlights|full|classic|other`. `channel_state(handle TEXT PK, uploads_id TEXT, last_full_scan TEXT)`
  - `upsert_fixture(con, f: Fixture)`, `upsert_video(con, v: Video)`, `set_match(con, video_id, kind, match_id, label)`
  - dataclasses in `footy/watch/__init__.py`: `Fixture(match_id, comp, season, round, kickoff_utc, home, away, home_id, away_id)`, `Video(video_id, channel, title, published_utc)`
  - `footy.watch.load_config() -> dict` reads `config/watch.yaml`

`config/watch.yaml` content (values fixed by the spec):

```yaml
team: Liverpool                    # full replays + classics
competitions:                      # FotMob league ids
  premier-league: {fotmob: 47, name: Premier League, highlights: true}
  champions-league: {fotmob: 42, name: Champions League}
  fa-cup: {fotmob: 132, name: FA Cup}
  league-cup: {fotmob: 133, name: League Cup}
channels:                          # tried in this order; first = preferred source
  - {handle: "@SkySportsFootball", role: highlights, comps: [premier-league, league-cup]}
  - {handle: "@premierleague", role: highlights, comps: [premier-league], note: "May not play in the UK"}
  - {handle: "@LiverpoolFC", role: team, comps: all}     # Liverpool highlights in every competition + classics
provider:
  name: Sky Go
  url: https://www.skysports.com/watch/sky-go
  competitions: [premier-league, league-cup]
season_start: "08-01"              # back-fill highlights channels to 1 Aug of the current season
```

- [ ] **Step 1: Write the failing tests**

```python
def test_schema_has_no_score_columns(tmp_path):
    con = store.connect(tmp_path / "w.db")
    cols = {r[1] for t in ("fixtures", "videos") for r in con.execute(f"PRAGMA table_info({t})")}
    assert not {c for c in cols if "goal" in c or "score" in c}

def test_upsert_video_keeps_match_on_resave(tmp_path):
    con = store.connect(tmp_path / "w.db")
    store.upsert_video(con, Video("abc", "@SkySportsFootball", "t", "2026-11-29T18:00:00Z"))
    store.set_match(con, "abc", "highlights", "pl-1", "Arsenal v Liverpool")
    store.upsert_video(con, Video("abc", "@SkySportsFootball", "t", "2026-11-29T18:00:00Z"))
    assert con.execute("select match_id from videos").fetchone()[0] == "pl-1"

def test_config_loads():
    c = load_config()
    assert c["provider"]["name"] == "Sky Go" and c["channels"][0]["handle"] == "@SkySportsFootball"
```

- [ ] **Step 2:** Run `pytest tests/test_watch_store.py -v`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement the dataclasses, `load_config`, `store.py`. `upsert_video` uses `INSERT ... ON CONFLICT(video_id) DO UPDATE SET title=excluded.title`, so the match fields survive.
- [ ] **Step 4:** Run `pytest tests/test_watch_store.py -v`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): config and score-free store`.

---

### Task 2: Fixtures from FotMob without scores

**Files:**
- Create: `footy/watch/fixtures.py`
- Test: `tests/test_watch_fixtures.py`, fixture `tests/fixtures/watch/fotmob_pl.json` (hand-made allMatches with `round`, `scoreStr`, `home.score`, one cancelled match, one unfinished)

**Interfaces:**
- Consumes: `footy.sources.fotmob.FotMob().league_payload`, `extract_league_matches`, `config.current_season()`, Task 1 `Fixture`, `store.upsert_fixture`
- Produces: `parse_fixtures(payload, comp: str, season: int) -> list[Fixture]`, `refresh_fixtures(con, cfg: dict, season: int | None = None) -> int`

`match_id` = `f"{comp}-{fotmob id}"`. `round` = int of `m["round"]`, else the first integer in `m["roundName"]`, else `None`. `home_id`/`away_id` = FotMob team ids (for crests). Skip cancelled matches. Uses `league_payload(League-like with .fotmob, .key)`; pass a small `SimpleNamespace(fotmob=..., key=comp)`.

- [ ] **Step 1: Write the failing tests**

```python
def test_parse_drops_scores():
    fx = parse_fixtures(json.load(open(FIX / "fotmob_pl.json")), "premier-league", 2026)
    blob = json.dumps([dataclasses.asdict(f) for f in fx])
    assert "score" not in blob and "1 - 2" not in blob
    assert all(not hasattr(f, "home_goals") for f in fx)

def test_round_and_ids():
    fx = {f.match_id: f for f in parse_fixtures(json.load(open(FIX / "fotmob_pl.json")), "premier-league", 2026)}
    f = fx["premier-league-4813001"]
    assert (f.round, f.home, f.away, f.home_id) == (14, "Arsenal", "Liverpool", "9825")

def test_cancelled_skipped():
    ids = {f.match_id for f in parse_fixtures(json.load(open(FIX / "fotmob_pl.json")), "premier-league", 2026)}
    assert "premier-league-4813999" not in ids
```

(The fixture file must contain match `4813001` Arsenal (id 9825) v Liverpool (id 8650), round 14, with `scoreStr: "1 - 2"`, plus cancelled `4813999`.)

- [ ] **Step 2:** Run `pytest tests/test_watch_fixtures.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement. Build `Fixture` from explicit fields only, never by copying the dict.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): score-free fixtures from FotMob`.

---

### Task 3: YouTube feeds (Data API + RSS fallback)

**Files:**
- Create: `footy/watch/feeds.py`
- Test: `tests/test_watch_feeds.py`, fixtures `tests/fixtures/watch/yt_channels.json`, `yt_playlist_p1.json`, `yt_playlist_p2.json`, `yt_rss.xml`

**Interfaces:**
- Consumes: `footy.sources.http.get`, `FetchError`; Task 1 `Video`, `store.upsert_video`, `channel_state`
- Produces:
  - `class QuotaOrKeyError(Exception)`
  - `uploads_playlist(handle: str, key: str) -> tuple[str, str]` returns `(channel_id, uploads_id)` via `https://www.googleapis.com/youtube/v3/channels?part=contentDetails&forHandle=...`
  - `api_videos(uploads_id, key, handle, stop_before: str | None, known: set[str]) -> list[Video]` pages `playlistItems?part=snippet&maxResults=50`. It stops when a page's items are all in `known`, or when the oldest item is older than `stop_before`.
  - `rss_videos(channel_id: str, handle: str) -> list[Video]` from `https://www.youtube.com/feeds/videos.xml?channel_id=...` (parse with `xml.etree`)
  - `refresh_videos(con, cfg: dict, season_start_iso: str) -> dict[str, str]` returns `{handle: "api"|"rss"|"failed"}`

Rules: `role: highlights` channels use `stop_before=season_start_iso`. The `team` channel uses `stop_before=None` on its first run (full scan for classics; record `last_full_scan`), then the `known` rule. `ttl=0` for playlist pages (fresh), `ttl=-1` for the channel lookup (cached forever; store `uploads_id` in `channel_state`). HTTP 403 or missing key → `QuotaOrKeyError` → RSS for that channel and every later channel in this run. RSS needs the channel id: take it from `channel_state`, and when it's unknown and there's no key, mark the channel `failed`.

- [ ] **Step 1: Write the failing tests** (monkeypatch `footy.watch.feeds.get` to serve the fixture files by URL)

```python
def test_pages_until_known(monkeypatch, tmp_path): ...
    # p1 has 2 new ids, p2 has only known ids -> exactly 2 playlist calls, 2 new videos stored
    assert calls == ["channels", "playlistItems", "playlistItems"]

def test_stops_at_season_start(monkeypatch, tmp_path): ...
    # p1 oldest item published 2026-07-20, stop_before 2026-08-01 -> one page only, items before cutoff dropped

def test_quota_error_falls_back_to_rss(monkeypatch, tmp_path):
    # channels cached in channel_state; playlistItems raises FetchError("HTTP 403 for ...")
    status = refresh_videos(con, cfg, "2026-08-01")
    assert set(status.values()) == {"rss"}
    assert con.execute("select count(*) from videos").fetchone()[0] == 15   # rss fixture has 15 entries

def test_no_key_and_unknown_channel_is_failed_not_crash(monkeypatch, tmp_path):
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    assert refresh_videos(store.connect(tmp_path / "w.db"), cfg, "2026-08-01") == {
        "@SkySportsFootball": "failed", "@premierleague": "failed", "@LiverpoolFC": "failed"}
```

- [ ] **Step 2:** Run `pytest tests/test_watch_feeds.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement. Never log or print the key, and strip it from any error text (`str(e).replace(key, "***")`).
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): YouTube uploads via Data API with RSS fallback`.

---

### Task 4: The spoiler wall and labels

**Files:**
- Create: `footy/watch/sanitise.py`
- Test: `tests/test_watch_sanitise.py`

**Interfaces:**
- Produces:
  - `SCORE_RE = re.compile(r"\b\d{1,2}\s*[-–:]\s*\d{1,2}\b")`
  - `RESULT_WORDS: frozenset[str]` = `{"win","wins","won","winner","beat","beats","beaten","defeat","defeats","loss","lose","loses","draw","draws","drew","thrash","thrashing","thriller","comeback","rout","hammer","hammered","stunner","late","equaliser","equalizer","hat-trick","hattrick","goal","goals","scores","scored","victory","penalty","red card","own goal","clean sheet","unbeaten","dramatic","stoppage"}`
  - `is_clean(text: str) -> bool`: no `SCORE_RE` match and no whole-word (case-insensitive) result word. Kick-off times like `15:00` are *not* in labels, so the regex doesn't need an exception.
  - `fixture_label(f: Fixture) -> str` → `"Arsenal v Liverpool"`
  - `fixture_sub(f: Fixture, comp_name: str) -> str` → `"Premier League · GW14 · Sat 29 Nov"` (no `GW` part when `round` is None; date in UK time)
  - `classic_label(title: str, team: str) -> str | None`: takes the first `|` segment. Splits it at the score match or at ` v `/` vs `, then strips `full match`, `classic`, `highlights` and brackets. If the year can be found (`(19|20)\d\d(/\d\d)?`), it's appended as `" · 1995/96"`. Returns `"{Home} v {Away}{year}"` only if `team` is one side and the result `is_clean`, else `f"{team} classic{year}"` when a year is found, else `None`.
  - `assert_clean_tree(obj) -> None`: walks any JSON-like object and raises `SpoilerError(path, text)` on the first unclean string. Keys and URLs are skipped, as are strings matching `^[A-Za-z0-9_-]{11}$` (YouTube ids) and ISO dates `^\d{4}-\d{2}-\d{2}`.

- [ ] **Step 1: Write the failing tests**

```python
@pytest.mark.parametrize("s", ["Liverpool 3-1 Arsenal", "2 - 2", "Late winner at Anfield", "Salah hat-trick", "3:0"])
def test_dirty(s): assert not is_clean(s)

@pytest.mark.parametrize("s", ["Arsenal v Liverpool", "Premier League · GW14 · Sat 29 Nov", "Liverpool classic · 1995/96"])
def test_clean(s): assert is_clean(s)

def test_classic_label():
    assert classic_label("Liverpool 4-3 Newcastle | Full Match | Premier League 1995/96", "Liverpool") == "Liverpool v Newcastle · 1995/96"
    assert classic_label("FULL MATCH: Liverpool v AC Milan (2005)", "Liverpool") == "Liverpool v AC Milan · 2005"
    assert classic_label("Incredible comeback! Full match", "Liverpool") is None

def test_assert_clean_tree_finds_path():
    with pytest.raises(SpoilerError) as e:
        assert_clean_tree({"a": [{"title": "ok"}, {"title": "Liverpool 2-0 Spurs"}], "yt": "dQw4w9WgXcQ"})
    assert "a[1].title" in str(e.value)
```

- [ ] **Step 2:** Run `pytest tests/test_watch_sanitise.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): spoiler wall and structured labels`.

---

### Task 5: Classify videos and match them to fixtures

**Files:**
- Create: `footy/watch/match.py`
- Test: `tests/test_watch_match.py`

**Interfaces:**
- Consumes: Task 1 store/dataclasses, Task 4 `fixture_label`, `classic_label`, `footy.names.normalise`, `footy.names.canonical`, `footy.names.ALIASES`
- Produces:
  - `kind_of(title: str) -> str`: `"full"` if `full match`/`full game`/`full 90` is in the title; `"highlights"` if `highlights` is (incl. `extended highlights`); else `"other"`
  - `team_terms(name: str) -> set[str]`: normalised forms that identify a club in a title. These are the `normalise(name)` and `canonical(name)` results plus every alias key mapping to that canonical, minus generic single words (`{"united","city","town","athletic","rovers","county","fc","afc"}`).
  - `find_fixture(title: str, published_utc: str, fixtures: list[Fixture], comp_hint: str | None) -> Fixture | None`
  - `match_all(con, cfg: dict) -> dict[str, int]` sets `kind`, `match_id`, `label` on every video with `kind IS NULL` or `match_id IS NULL`, and returns counts per kind.

`find_fixture` rule: candidates are fixtures where both teams' `team_terms` appear as whole words in `normalise(title)`. A term may only count for one side: the longest matching term wins, so "man city" can't also satisfy "man united". Then `kickoff_utc <= published_utc <= kickoff_utc + 4 days`. If `comp_hint` (from the title: `carabao`/`league cup` → `league-cup`, `fa cup` → `fa-cup`, `champions league` → `champions-league`, `premier league` → `premier-league`) is set, filter to it when that leaves ≥1. Pick the latest kick-off.

Videos only from a channel's `comps`. Classics are videos on the `team` channel with `kind_of == "full"` that matched no current-season fixture: `kind="classic"`, `label=classic_label(...)`, and dropped (`kind="other"`) when the label is None.

- [ ] **Step 1: Write the failing tests** (build fixtures in-test)

```python
def test_manchester_derby_matches_right_fixture():
    city_utd = F("pl-1", "Man City", "Man United", "2026-11-29T16:30:00Z")
    city_ars = F("pl-2", "Man City", "Arsenal", "2026-11-22T16:30:00Z")
    assert find_fixture("Man City 1-1 Man Utd | Premier League Highlights", "2026-11-29T20:00:00Z", [city_utd, city_ars], None).match_id == "pl-1"

def test_same_pair_two_competitions():
    pl = F("premier-league-1", "Liverpool", "Arsenal", "2026-11-29T16:30:00Z", comp="premier-league")
    lc = F("league-cup-2", "Liverpool", "Arsenal", "2026-12-02T19:45:00Z", comp="league-cup")
    t = "Liverpool v Arsenal | Carabao Cup Highlights"
    assert find_fixture(t, "2026-12-02T23:00:00Z", [pl, lc], "league-cup").match_id == "league-cup-2"
    assert find_fixture("Liverpool v Arsenal | Premier League Highlights", "2026-11-30T09:00:00Z", [pl, lc], "premier-league").match_id == "premier-league-1"

def test_video_before_kickoff_not_matched():
    f = F("pl-1", "Arsenal", "Liverpool", "2026-11-29T16:30:00Z")
    assert find_fixture("Arsenal v Liverpool | Highlights", "2026-11-28T10:00:00Z", [f], None) is None

def test_brighton_ampersand_and_forest():
    f = F("pl-3", "Brighton & Hove Albion", "Nottingham Forest", "2026-11-29T15:00:00Z")
    assert find_fixture("Brighton 0-0 Nott'm Forest | Highlights", "2026-11-29T19:00:00Z", [f], None) is f

def test_kind_of():
    assert [kind_of(t) for t in ["X v Y | Highlights", "FULL MATCH | X v Y", "Press conference"]] == ["highlights", "full", "other"]

def test_match_all_sets_classic_and_labels_are_clean(tmp_path): ...
    # one LFC-channel "Liverpool 4-3 Newcastle | Full Match | 1995/96" -> kind classic, label clean
```

- [ ] **Step 2:** Run `pytest tests/test_watch_match.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement. Add aliases needed by the tests (e.g. `"nott m forest"` already exists, `"man utd"` exists) to `footy/names.py` only if missing.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): classify and match videos to fixtures`.

---

### Task 6: The catalogue (`watch.json`)

**Files:**
- Create: `footy/watch/catalog.py`
- Test: `tests/test_watch_catalog.py`

**Interfaces:**
- Consumes: Tasks 1, 4, 5
- Produces: `build_catalog(con, cfg: dict, now_utc: str) -> dict` and `write_catalog(cat: dict, out_dir: Path) -> Path` (writes `out_dir/"watch"/"watch.json"`, calling `assert_clean_tree` first). Shape:

```json
{"built": "2026-12-04T18:00:00Z",
 "provider": {"name": "Sky Go", "url": "...", "warn": "This opens Sky Go, which may show the score."},
 "highlights": [{"gw": 14, "label": "Gameweek 14", "matches": [MATCH, ...]}],
 "team": {"name": "Liverpool", "matches": [MATCH, ...]},
 "classics": [{"id": "bwwatch-c-<videoId lowercased+escaped>", "label": "...", "yt": "<videoId>"}]}
```

MATCH = `{"id": "bwwatch-<match_id>", "label", "sub", "ko": kickoff_utc, "crest": [home_id, away_id], "sources": [{"yt": id, "name": "Sky Sports"|"Premier League"|"Liverpool FC", "note": optional}], "replay": true|false}`

Rules: `highlights` only lists `premier-league` fixtures that have kicked off (`ko <= now`), newest gameweek first, matches by `ko` ascending. A match with no video is still listed with `sources: []` (page shows "Not up yet"). Sources follow channel order in config; a channel's `note` is copied. `team` lists every kicked-off fixture involving `cfg["team"]` in any competition, newest first. `replay = comp in provider.competitions`. Classics are newest upload first. Stremio-safe ids: replace anything outside `[a-z0-9_-]` with `_`.

- [ ] **Step 1: Write the failing tests**

```python
def test_sky_first_and_pl_note(cat): assert [s["name"] for s in m(cat, "premier-league-1")["sources"]] == ["Sky Sports", "Premier League"]
def test_unplayed_fixture_hidden_unvideoed_played_listed(cat): ...
def test_order_is_by_kickoff_not_video(cat): ...
def test_replay_only_pl_and_league_cup(cat): assert {x["id"]: x["replay"] for x in cat["team"]["matches"]} == {..."bwwatch-champions-league-7": False...}
def test_write_refuses_dirty(tmp_path):
    with pytest.raises(SpoilerError): write_catalog({"highlights": [{"label": "Liverpool 2-0 Spurs"}]}, tmp_path)
def test_no_youtube_titles_in_output(cat, con):
    blob = json.dumps(cat)
    assert not any(t in blob for (t,) in con.execute("select title from videos"))
```

- [ ] **Step 2:** Run `pytest tests/test_watch_catalog.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement. The channel display name comes from a new optional `name` key per channel in `config/watch.yaml` (add `name: Sky Sports`, `name: Premier League`, `name: Liverpool FC`).
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): score-free catalogue`.

---

### Task 7: Static Stremio add-on

**Files:**
- Create: `footy/watch/stremio.py`, `footy/watch/poster.py`
- Test: `tests/test_watch_stremio.py`

**Interfaces:**
- Consumes: Task 6 catalogue dict, `assert_clean_tree`
- Produces: `write_addon(cat: dict, out_dir: Path, base_url: str) -> list[Path]` writes under `out_dir/"stremio"`. `poster.write_posters(out_dir) -> None` writes three 600×900 PNGs (`pl.png`, `team.png`, `classics.png`) on `#0b0d10` with the catalogue name in `#e9ebee`, via Pillow. If Pillow is missing it writes nothing and the metas omit `poster`.

Files written (all `json.dumps`, and each passes `assert_clean_tree`):
- `manifest.json`: `{"id": "community.betwise.watch", "version": "1.0.0", "name": "Spoiler-free football", "description": "Premier League highlights and Liverpool replays, no scores.", "types": ["series"], "idPrefixes": ["bwwatch"], "resources": ["catalog", "meta", "stream"], "catalogs": [{"type": "series", "id": "bwwatch-pl", "name": "PL highlights"}, {"type": "series", "id": "bwwatch-team", "name": "Liverpool"}, {"type": "series", "id": "bwwatch-classics", "name": "Liverpool classics"}], "behaviorHints": {"configurable": false}}`
- `catalog/series/<catalogId>.json`: `{"metas": [one meta preview]}`. Each catalogue is a single "series" whose id equals the catalogue id.
- `meta/series/<catalogId>.json`: `{"meta": {"id", "type": "series", "name", "poster", "background", "videos": [...]}}`. For PL, each video is `{"id": MATCH.id, "title": label, "season": gw, "episode": i (1-based within GW by ko), "released": ko, "overview": sub, "thumbnail": crest URL of home team}`. For the team series, season = 1 and episode = newest first. For classics, season = 1.
- `stream/series/<videoId>.json`: `{"streams": [...]}` with `{"ytId": yt, "name": source name, "title": "Highlights" + (" — " + note if note)}` per source. When `replay` is set, it adds `{"externalUrl": provider.url, "name": "Sky Go", "title": "Full replay on Sky Go — may show the score"}`. Classics: `{"ytId", "name": "Liverpool FC", "title": "Full match"}`.

- [ ] **Step 1: Write the failing tests**

```python
def test_manifest(addon): assert man["idPrefixes"] == ["bwwatch"] and {c["id"] for c in man["catalogs"]} == {"bwwatch-pl", "bwwatch-team", "bwwatch-classics"}
def test_every_meta_video_has_stream_file(addon): ...
def test_ids_are_url_safe(addon): assert all(re.fullmatch(r"[a-z0-9_-]+", p.stem) for p in (out/"stremio"/"stream"/"series").iterdir())
def test_replay_stream_carries_warning(addon): assert any(s.get("externalUrl") and "may show the score" in s["title"] for s in streams("bwwatch-premier-league-1"))
def test_no_replay_stream_for_champions_league(addon): ...
def test_gameweek_is_season(addon): ...
```

- [ ] **Step 2:** Run `pytest tests/test_watch_stremio.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(watch): static Stremio add-on`.

---

### Task 8: Phone page

**Files:**
- Create: `footy/watch/page.py`
- Test: `tests/test_watch_page.py`, `tests/test_watch_browser.py`

**Interfaces:**
- Consumes: Task 6 catalogue, `footy.ui.CSS` and tokens, `footy.mobile.write_icon` pattern
- Produces: `build_page(cat: dict, out_dir: Path) -> Path` writes `out_dir/"watch"/"index.html"` (catalogue inlined as `const W = {...}`), an icon, and `manifest.webmanifest` with name `Watch`.

Page behaviour (fixed by the spec):
- Bottom tab bar: **Highlights**, **Liverpool**, **Classics**. Rows show both crests (FotMob `_small.png` URL with an initials fallback, as in `ui.py`), the label and the sub line. Rows with no sources show "Not up yet" in `--muted`.
- Tapping a row with a source opens a player panel: a 16:9 box with `youtube-nocookie.com` via the IFrame API (`playerVars: {autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1}`). An opaque `--bg` band, 56px high, sits over the top of the player (`pointer-events: auto`, so the title link can't be tapped). On `onStateChange` = `ENDED` the page calls `player.destroy()` and shows a "Watched ✓" card. "Source 2" etc. buttons appear when `sources.length > 1`, with `note` shown under them.
- If the IFrame API hasn't loaded 8 s after a tap, the panel shows `Couldn't load the player. Check your connection and try again.`. It never falls back to a youtube.com link.
- Liverpool rows with `replay` show a `Full replay on Sky Go (if Sky showed it)` button. Tapping it calls `confirm(W.provider.warn)`, and only on OK runs `location.href = W.provider.url`.
- Watched state lives in `localStorage["bwwatch:watched"]` (array of ids) and shows as a ✓ on rows.
- The header shows the Stremio install link, `stremio://<host>/stremio/manifest.json`, under a small "Watch on TV" disclosure. The host is derived from `location.host` at runtime.
- No `<a>` to `../` or `index.html` of BetWise.

- [ ] **Step 1: Write the failing tests**

`tests/test_watch_page.py`:

```python
def test_page_has_no_scores_or_titles(page_html, con):
    text = re.sub(r"<script.*?</script>", "", page_html, flags=re.S)
    assert is_clean(re.sub(r"<[^>]+>", " ", text))
    assert not any(t in page_html for (t,) in con.execute("select title from videos"))
def test_no_link_to_betwise(page_html): assert 'href="../' not in page_html and 'href="/index.html' not in page_html
```

`tests/test_watch_browser.py` (same skip rule and Node runner pattern as `tests/test_page_browser.py`; block `**/*youtube*` and `**/fotmob*` with `page.route(..., r => r.abort())`): for each tab, no `pageerror`, no horizontal scroll at 375px, `document.body.innerText` passes the score regex. Then:
- **`ytFail`**: tap the first row with a source, wait 9 s (or override the timeout via `window.W_YT_TIMEOUT = 300`) and expect the text `Couldn't load the player`. Expect no navigation.
- **`replayConfirm`**: dismiss the dialog (`page.on('dialog', d => d.dismiss())`), tap the replay button and expect `location.href` unchanged.

- [ ] **Step 2:** Run `pytest tests/test_watch_page.py tests/test_watch_browser.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement. Honour `window.W_YT_TIMEOUT || 8000`.
- [ ] **Step 4:** Run the tests again. Expected: PASS (browser test skipped locally if no Playwright; in this container Playwright exists, so it must pass).
- [ ] **Step 5:** Commit `feat(watch): spoiler-free phone page`.

---

### Task 9: CLI, workflows and docs

**Files:**
- Create: `footy/watch/build.py`, `.github/workflows/watch.yml`, `tests/test_watch_build.py`
- Modify: `footy/cli.py` (new `watch` sub-command next to `tickets`), `.github/workflows/daily-report.yml` (after "Build report"), `README.md` (new "Spoiler-free Watch" section), `.env.example` (add `YOUTUBE_API_KEY=`)

**Interfaces:**
- Consumes: Tasks 1–8
- Produces:
  - `build.run(out: Path, refresh: bool = True, db_path: Path | None = None) -> dict` refreshes fixtures and videos (when `refresh`), runs `match_all`, then `build_catalog`, `write_catalog`, `build_page`, `write_addon`. It returns `{"fixtures": n, "videos": n, "feeds": {...}, "matched": {...}}`. A failure in fixture or feed refresh is logged, and the build continues from what's stored.
  - CLI `footy watch build [--out site] [--no-refresh]`, `footy watch doctor [--days 7]`. `doctor` prints, per video of the last N days: channel, kind, matched label or `UNMATCHED`, and the *raw* title. It's local only and never published, and it warns "contains spoilers" before printing.

Workflows:
- `daily-report.yml`: before "Build report", restore cache `path: data/watch`, `key: watch-db-${{ github.run_id }}`, `restore-keys: watch-db-`. Add `YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}` to the job env. After "Build report", run `python -m footy watch build --out site || echo "watch build failed"`. After the browser check, save `data/watch` (key `watch-db-${{ github.run_id }}`) and `site` (key `site-${{ github.run_id }}`).
- `watch.yml`: name `Watch refresh`, cron `"23 11-23/2 * * *"` + `workflow_dispatch`, concurrency group `daily-report` (shared, so the two never deploy at once), `cancel-in-progress: false`. Steps: checkout, Python 3.12 + `pip install -r requirements.txt`. Restore `site` (`restore-keys: site-`), **stop with success if nothing was restored**, because deploying would wipe the BetWise page. Restore `data/watch` (`restore-keys: watch-db-`). Run `python -m footy watch build --out site` and `pytest -q tests/test_watch_browser.py` with `FOOTY_WATCH_PAGE=site/watch/index.html`. Save `data/watch` and `site` under new run-id keys, upload the Pages artifact and deploy (same `deploy` job as daily-report).

README section (short): what it is; "add to home screen" from `https://<pages-host>/watch/`; Stremio: open the page, tap **Watch on TV**, or paste `https://<pages-host>/stremio/manifest.json` into Stremio's add-on search; `YOUTUBE_API_KEY` secret; Sky Go caveat; `footy watch doctor` for unmatched videos.

- [ ] **Step 1: Write the failing test** (end to end with monkeypatched `fixtures.refresh_fixtures` / `feeds.refresh_videos` loading the Task 2/3 fixture files)

```python
def test_build_writes_everything_clean(tmp_path, monkeypatch):
    r = build.run(tmp_path / "site", db_path=tmp_path / "w.db")
    for p in ["watch/index.html", "watch/watch.json", "stremio/manifest.json", "stremio/catalog/series/bwwatch-pl.json"]:
        assert (tmp_path / "site" / p).exists()
    for p in (tmp_path / "site").rglob("*.json"):
        assert_clean_tree(json.loads(p.read_text()))

def test_feed_failure_still_builds(tmp_path, monkeypatch):
    monkeypatch.setattr(feeds, "refresh_videos", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("down")))
    assert (build.run(tmp_path / "site", db_path=tmp_path / "w.db") and (tmp_path / "site/watch/index.html").exists())

def test_cli_watch_build(tmp_path, monkeypatch): cli.main(["watch", "build", "--out", str(tmp_path / "s"), "--no-refresh"])
```

- [ ] **Step 2:** Run `pytest tests/test_watch_build.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement `build.py` and the CLI. Edit the workflows, README and `.env.example`.
- [ ] **Step 4:** Run `pytest -q` (whole suite). Expected: all pass, with no regressions in the existing tests. Validate the YAML with `python -c "import yaml,sys;[yaml.safe_load(open(f)) for f in sys.argv[1:]]" .github/workflows/*.yml`.
- [ ] **Step 5:** Smoke run against the live internet (FotMob + RSS, no key): `python -m footy watch build --out "$(mktemp -d)/site"`, then `python -m footy watch doctor --days 7`. Expected: Premier League fixtures listed, some highlights matched. Fix matching rules for any systematic `UNMATCHED` Sky highlight before committing.
- [ ] **Step 6:** Commit `feat(watch): CLI, scheduled refresh and docs`.
