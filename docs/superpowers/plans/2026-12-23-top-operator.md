# Top Operator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone game where you are a club's director of football, using real clubs and squads.

**Architecture:** `top_operator/` is a self-contained package. Python builds a data snapshot (`world.json`) from
`footy.db` and FotMob squad pages, and bundles plain ES modules into one HTML file. The JS engine is pure
(state in, state out, seeded randomness inside the state) and never touches the page; `ui.js` only draws it.

**Tech Stack:** Python 3.10+, plain JavaScript modules (no libraries), `node --test`, pytest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-top-operator-design.md`

## Global Constraints

- Published at `site/top-operator/`; storage keys start `top-operator:`; no link to or from BetWise.
- 116 clubs: 20/24/24/24/24. Championship play-offs are 3rd-8th; League One and Two 3rd-6th and 4th-7th.
- Owners, staff, agents and journalists are invented. No off-field story names a real player or manager, and neither is ever quoted.
- The start screen says the clubs and players are real but everything that happens is fiction.
- Build must not fail the BetWise site: any error drops the game from that deploy and keeps the rest.
- Works at 360px wide with no sideways scroll; tap targets at least 44px; light and dark.

## Review Focus

1. Save from an older version, or a corrupt one: start screen appears with a message, no crash (Task 5).
2. Squad sold down or injured below eleven: youth players fill in and matches still play (Task 2).
3. Kitty pushed below zero by instalments: signing is blocked with the reason, selling still works (Task 3).
4. Double-tapping an option or Continue: one effect only (Tasks 3, 5).
5. Sacked while a window is open or cards are unanswered: the new club starts with a clean desk (Task 4).

---

### Task 1: Real clubs and squads
**Files:** Create `top_operator/{__init__,__main__,clubs,squads}.py`, `top_operator/data/{world,colours}.json`; Test `tests/test_top_operator_data.py`
**Produces:** `clubs.export(con) -> list[dict]` with `id,name,short,tier,lvl,last,c1,c2`; `squads.parse(html) -> list[dict]`
with `n,nat,pos,age,v`; `world.json` = `{made, clubs:[{..., sq:[[name,nat,pos,age,value],...]}]}`.
- [ ] Tests: 116 clubs split 20/24/24/24/24; levels fall by division; `parse` maps `RB,CB`→`FB`, `CDM`→`MF`, `LW`→`WG`, skips the coach; every club has ≥ 11 players incl. a keeper or is flagged for filling.
- [ ] Implement, run `python -m top_operator refresh`, commit the snapshot.

### Task 2: The football world
**Files:** Create `top_operator/web/js/{rng,names,values,world,sim}.js`; Test `tests/top_operator/world.test.mjs`, `tests/test_top_operator_engine.py`
**Produces:** `newGame(data,clubId,seed)->g`, `pickXI(g,clubId)->{xi,bench,str}`, `playTo(g,frac)`, `table(g,tier)`, `endLeagues(g)`, `value(p)`, `wageFor(a)`.
- [ ] Tests: same seed gives the same season; club strength at kick-off within 1 of `lvl`; each club plays 38/46; about 2.4-3.1 goals a game; poor fit lowers selection; a squad of 5 still fields 11; promotion and relegation keep 20/24/24/24/24.

### Task 3: The director's job
**Files:** Create `top_operator/web/js/{market,desk}.js`; Test `tests/top_operator/market.test.mjs`, `tests/top_operator/desk.test.mjs`
**Produces:** `view(g,p)->{lo,hi,plo,phi}`, `scout(g,pid)`, `ask(g,p)`, `bid(g,pid,fee,terms)`, `terms(g,pid,wage,years)`, `sell(g,pid,offer)`, `deal(g,card)`, `choose(g,cardId,i)`.
- [ ] Tests: range contains the true ability at least 85% of the time and narrows with a report; £9m over three seasons takes £3m from each; signing refused when the kitty is short; choosing twice has one effect; every card type builds, renders and resolves for every option.

### Task 4: Seasons and careers
**Files:** Create `top_operator/web/js/season.js`; Test `tests/top_operator/season.test.mjs`
**Produces:** `advance(g)`, `takeJob(g,clubId)`, `openJobs(g)`.
- [ ] Tests: 10 seasons run with no error at a club from each division; division averages stay within 3 of the start; squads stay 18-34; sacking gives at least 3 jobs and a clean desk; save and load gives the same next stage.

### Task 5: Screens
**Files:** Create `top_operator/web/{index.html,style.css,sw.js}`, `top_operator/web/js/ui.js`, `top_operator/build.py`; Test `tests/test_top_operator_browser.py`
- [ ] Tests: play a full season by tapping, no script errors, no sideways scroll at 360px, both themes; reload resumes; corrupt save shows the start screen.

### Task 6: Balance and publishing
**Files:** Modify `.github/workflows/daily-report.yml`, `README.md`, `pyproject.toml`
- [ ] Bot careers: a careful bot keeps its job most seasons, a reckless one is sacked within a few.
- [ ] Workflow step builds `site/top-operator`, soft-failing.
