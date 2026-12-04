# Spoiler-free "Watch" page and Stremio add-on — design

Date: 2026-12-04 · Repo: BetWise (`footy`)

## Intent

Dan wants to catch up on Premier League football without learning the score first:
highlights for every Premier League game, and full-match replays for Liverpool. He watches on
his **phone** and on his **TV through Stremio**, so both must show the same catalogue.

Today he uses unlicensed replay sites (footballorgin, fullmatchreplays) that are unreliable to
reach. This project replaces that with **official, licensed sources only**.

## Goals

1. **Highlights, every PL match** of the current season, from official YouTube uploads,
   grouped by gameweek, newest gameweek first.
2. **Liverpool full replays**: every Liverpool match (all competitions) listed with a button that
   opens the replay on the paid service Dan subscribes to (Sky Go; configurable).
3. **Classics**: free official full-match uploads of past Liverpool games (LFC and Premier League
   YouTube channels).
4. **No spoilers before pressing play**, on both front ends: no score, no thumbnail from the
   video, no video title from YouTube, no video length, no "result-shaped" ordering.
5. Same data on phone and TV: one catalogue file feeds both.

## Non-goals

- Hosting, downloading, re-streaming or proxying any video.
- Any unlicensed source, including the sites above or Stremio torrent/debrid add-ons.
- Deep links into a specific Sky Go match page (their URLs aren't predictable); v1 links to the
  service's replay area, labelled with the fixture.
- Showing scores at all in v1 (no "reveal score" button).
- Search inside Stremio, accounts, push notifications.

## Anti-goals (failure even if it "works")

- A score, scoreline-bearing title, goal-celebration thumbnail or result word ("thrashing",
  "comeback", "late winner") reaching the screen before the user presses play.
- The watch page linking prominently to the BetWise report, which is full of results.
- Anything that sends Dan to or relies on a pirate source.

## Constraints

- Lives in this repo, Python 3.12, built by GitHub Actions, published on the existing GitHub
  Pages site. No server, no new language.
- UK viewer: the Premier League's own channel geo-blocks many highlights in the UK; **Sky Sports
  Football** (UK highlight rights holder) is the primary highlight channel.
- Free inputs only: YouTube **channel RSS feeds** (`youtube.com/feeds/videos.xml?channel_id=…`,
  no API key, ~15 most recent videos per channel) and the FotMob fixture/result data the repo
  already fetches. `YOUTUBE_API_KEY` (YouTube Data API v3, free quota) as the main source — see below.
- The BetWise design system (`DESIGN.md`, tokens in `footy/ui.py`) applies to the phone page.

## Approaches considered

1. **One feed, two front ends (chosen).** A daily job builds a score-free `watch.json`, then
   renders a phone page and a *static* Stremio add-on (plain JSON files) onto GitHub Pages.
   No server; same data on both screens; reuses fixtures, names and publishing.
2. **Separate Node Stremio add-on server** (stremio-addon-sdk on a host). More flexible (live
   search) but a server to keep up and a second codebase.
3. **Stremio only**, including on the phone. Least work, but Stremio's iPhone support is poor.

Dan picked 1.

## Design

### Data flow

```
FotMob fixtures (existing db)  ─┐
YouTube channel RSS / Data API ─┼─> footy/watch/ build  ─> data/watch.db (videos, matches)
config/watch.yaml              ─┘                         └─> site/watch/watch.json  (score-free)
                                                               ├─> site/watch/index.html (phone)
                                                               └─> site/stremio/... (static add-on)
```

### New module `footy/watch/`

- `feeds.py` — fetch channel RSS (and optionally Data API search) via the existing
  `footy/sources/http.py` helper (rate limit, cache). Store every video seen (id, channel,
  title, published) in a table so videos older than the RSS window aren't lost.
- `match.py` — classify a video (highlights / full match / other) from title keywords per
  channel, extract the two team names, normalise with `footy/names.py`, and match to a FotMob
  fixture by team pair + nearest kick-off within 3 days after it. Classics match by team pair
  + year/date in the title when present; otherwise kept as an unmatched classic with a
  neutral label built from the teams only.
- `sanitise.py` — the spoiler wall. Builds the public label **only from structured data**
  (`"Arsenal v Liverpool · GW14 · Sat 29 Nov"`), never from the YouTube title. The YouTube
  title is kept only in the private db, never written to `watch.json`. A test asserts no
  `\d+\s*[-–]\s*\d+` pattern and no result words appear anywhere in the published files.
- `build.py` — writes `watch.json`, the phone page and the Stremio files.

### `config/watch.yaml`

Channel list with role (highlights / classics) and title keyword rules; replay provider for
Liverpool (`name`, `url`, Sky Go); team for full replays (`favourite_team` from
`my.yaml`); season scope.

### Phone page `site/watch/index.html`

Separate page, own home-screen icon/name ("Watch"). Tabs: **Highlights** (gameweek groups,
each fixture a row: crests, "Home v Away", date; "Not up yet" when no video), **Liverpool**
(every match; "Highlights" and "Full replay on Sky Go" buttons), **Classics**.

Playback without spoilers:
- No YouTube thumbnail; rows use club crests and our own label.
- Tapping a row swaps in a `youtube-nocookie.com` embed with `autoplay=1&rel=0&modestbranding=1`,
  using the IFrame API. An opaque band covers the player's top title strip; on `ENDED` the
  player is destroyed and replaced by a "Watched ✓" card, so YouTube's end-screen suggestions
  (which carry other scores) never show.
- Watched state stored in `localStorage`.
- No link to the BetWise report from this page.

### Stremio add-on (static, on GitHub Pages)

Install URL: `https://<pages-host>/stremio/manifest.json`. GitHub Pages sends
`Access-Control-Allow-Origin: *`, which Stremio requires.

- `manifest.json` — id `community.betwise.watch`, types `["series"]`, catalogs
  `pl-highlights`, `lfc-matches`, `lfc-classics`, resources `catalog`, `meta`, `stream`.
- Each catalog is one "series"; **gameweeks are seasons/episodes** so Stremio's UI groups them
  (Highlights: season = gameweek, episode = fixture). Posters/backgrounds are our own neutral
  images (crests on the BetWise dark background), episode titles are our label, no
  descriptions from YouTube.
- `stream/series/<episode-id>.json` — `{ "ytId": "<videoId>", "title": "Highlights" }` (Stremio
  plays it natively, no YouTube UI); for Liverpool also
  `{ "externalUrl": "<replay provider url>", "title": "Full replay on Sky Go" }`.

### Schedule and publishing

Add a step to `daily-report.yml` after "Build report": `python -m footy watch build --out site`.
Plus a light cron for highlight freshness (e.g. every 2 h on match days, 12:00–23:59 UK), which
runs only the watch build against the cached db. CLI: `footy watch build|refresh|doctor`
(`doctor` shows how each recent video was classified/matched).

### Tests

Unit tests for title classification, team extraction/matching (fixtures in `tests/fixtures/`),
and the spoiler wall over the built files; browser test (existing Playwright pattern) that the
page renders and contains no scoreline pattern.

## Decided by Dan

- Approach 1; highlights for the whole PL; full replays Liverpool only; phone and Stremio; legal
  sources only (official YouTube uploads + paid replay service links).
- **YouTube Data API is the main ingest path**: Dan has added `YOUTUBE_API_KEY` as a repo secret.
  RSS is the fallback when the key is missing or the daily quota (10,000 units) runs out. Use
  `playlistItems.list` on each channel's uploads playlist (1 unit/call), not `search.list`
  (100 units), so back-filling the season and the classics fits easily in the quota.
- **Replay service: Sky Go** (Dan subscribes). Sky Go only carries replays of games **Sky
  showed**: most Premier League games and the League Cup. TNT's Premier League games and the
  Champions League aren't on it. The button appears on Liverpool's Premier League and League Cup
  matches. If the builder can tell the UK broadcaster from FotMob's TV listings, show the button
  only on Sky games. Otherwise show it on all of them, labelled "Full replay on Sky Go (if Sky
  showed it)". Set in `config/watch.yaml` (`provider.name`, `provider.url`,
  `provider.competitions`), so it can change without code.
- **Warning before leaving**: tapping "Full replay" shows one line first, "This opens Sky Go,
  which may show the score", with Continue / Cancel. In Stremio the stream's title carries the
  same warning, because an `externalUrl` stream can't show a dialog.

## My calls (Claude), open to correction

- Sky Sports Football as primary highlight channel, PL channel as fallback; Sky Go as the replay
  provider (Dan's subscription).
- Liverpool tab covers all competitions; Highlights tab is PL only.
- No scores anywhere in v1.
- **Liverpool's non-PL highlights** come from Liverpool's official channel (LFCTV), which posts
  highlights for every competition. Cup fixtures (FA Cup, League Cup) are fetched from FotMob
  **for Watch only**, into a separate table, *not* added to `config/leagues.yaml`, so the
  BetWise models are untouched.
- **Geo-blocked fallback**: Sky video preferred. If only a PL-channel video exists, list it with
  the note "May not play in the UK". When several candidate videos exist for a match, the phone
  page and Stremio both offer them as alternatives ("Source 2"), so a blocked one has a fallback.
- **Classics** = any official full-match upload of a past Liverpool game on the LFC or PL
  channel, wins and defeats alike. Classified by "full match" in the title. Labelled from teams
  + date/season parsed from the title; not required to match a fixture in the db.
- **Frequent refresh without wiping the site**: the daily job saves the built `site/` folder to
  the Actions cache. The 2-hourly watch job restores the last `site/`, rebuilds only
  `site/watch/` and `site/stremio/`, and redeploys, so the BetWise report, `.ics` and db
  download stay in place. It uses its own small cache for `data/watch.db`.

## Left to the builder

Exact keyword rules, crest/poster image generation, file layout under `site/`, Stremio ids,
cron times, how far back the optional Data API back-fill goes.

## Changes after launch (2026-12-04)

- **Sky Go replay button removed**: its links didn't open usable pages. The Liverpool tab now
  shows highlights only.
- **Classics widened**: besides official channels, each run makes ~3 YouTube searches
  (`classics:` in `config/watch.yaml`), rotating through years and competitions, each query
  repeated after 30 days. Kept: titles naming Liverpool and a year before this season, 60+
  minutes long, not women's/youth/legends. Classics keep their real titles (scores allowed) and
  are exempt from the spoiler check; sorted by year and grouped by decade on the page and as
  Stremio seasons.
