# Top Operator: a director-of-football game (design)

Date: 2026-12-23 · First built as "Top Operator"; named Top Operator by Dan on 24 December.

## Intent

Dan wants a game like Football Manager seen from the executive floor. The player is the **director of
football**: hires the manager, does the deals, answers to an owner, and never picks the team. It is a
**separate app** from BetWise that uses BetWise's data.

## Goals

1. Pick any of the 116 clubs in the top five English divisions, with its **real current squad**.
2. A season takes about 20-30 minutes on a phone, from the summer window to the final day, as a series
   of stages. Each stage puts a few decisions on the desk.
3. You never pick the team. Managers have a style and opinions, and leave out signings who don't fit.
4. Scouting is uncertain: you see a **range**, not a rating. Better scouts and scout reports narrow it.
5. Money lasts: fees are paid over three seasons, so one bad summer hurts for three.
6. Your job is at risk. Miss targets and you're sacked, then look for work at a smaller club. Do well
   and bigger clubs call.
7. The world carries on: players age, clubs go up and down, new youngsters come through.

## Decided with Dan

- Director of football first; the owner role comes later.
- Separate app: own folder, address, icon and name. No link to BetWise in either direction.
- **Real players**: names, ages, positions, nationalities and market values from FotMob squad pages.
  Wages, contracts, potential and playing traits are made up.
- **Real managers** (added 24 December at Dan's request): names, ages, nationalities and usual formations from
  FotMob, plus a hiring list of real managers without a club. Playing styles are set by hand for the better-known
  ones. Clubs with nobody listed, and clubs overseas, get an invented manager.
- **Owners, scouts, agents and journalists are invented**, because the game puts words in their mouths and the
  site is public. Real players and managers are never quoted, and only appear in ordinary football situations:
  transfers, contracts, game time, injuries, form, hirings and sackings. Off-field stories only ever involve
  invented people.

## Non-goals (v1)

Owner mode, European competitions (qualifying for them pays money), a loan market, tactics, match-day
control, more than one saved career, accounts or syncing between devices.

## Anti-goals

- A decision with an obviously right answer. Every option costs something.
- Results that feel arbitrary. The game says why: who the manager left out, and who didn't fit.
- Anything that reads as a real claim about a real person. The start screen says it is fiction.

## Constraints

Static files on the existing GitHub Pages site at `/top-operator/`, built by the existing Action. No server.
Works offline once opened. Saves on the phone. Must work at 360px wide, in light and dark.

## Approaches

1. **One static page with its own rules engine, separate from the screens (chosen).** Free to host, works
   offline, and the rules can be tested by playing thousands of matches with no screen.
2. **Streamlit app like the dashboard.** Less new code, but needs a running server and is poor on a phone.
3. **Native iPhone app.** Best feel, but needs a Mac, a developer account and review.

## How it plays

**Stages:** 1 Jul window opens, 25 Jul pre-season, 31 Aug deadline day, 10 Oct, 21 Nov, 2 Jan window opens,
2 Feb deadline day, 20 Mar run-in, final day and season review.

**Players** have ability and potential (hidden, 0-100), two playing traits out of five (Technical, Quick,
Strong, Tireless, Composed), wage, contract, morale. **Managers** have a style that wants two traits, a
formation, a rating and a relationship with you. A player with both traits is ideal, one is fine, none is a
poor fit and usually sits on the bench.

**Strength** comes from the eleven the manager would pick, plus the manager and morale. Goals are Poisson.
Starting strengths match BetWise's real ratings.

**Money:** a transfer kitty for the season, a wage cap, and instalments already committed for later
seasons. Fees can be paid up front (cheaper) or over three seasons. Sales work the same way.

**Owner** has a type (e.g. impatient billionaire, supporters' trust, data-minded fund), a league target and
one side target. Confidence moves with results against target, money and decisions.

**Decisions** come from named people: the manager wants a striker, a club bids for your best player, a
contract runs down, a promise comes due. Some choices come back later.

**Performance** (added 24 December at Dan's request): each of your matches records what the chances were worth and a
mark out of 10 for every starter. The Performance side of the Squad tab turns that into a few plain statements, a
league-place line, a table by part of the season, each part of the team ranked in the division, and a list of
players with their form. The desk names who did well and who struggled. Marks are a description, not an input:
they change nothing about results.

**Rivals** (added 24 December after Dan played it): bitter rivals never sell to each other, for you or for other clubs,
though a player can cross over once his contract is up. Lesser rivals rarely deal, ask about a third more, and your fans
mind. A manager who has left a club isn't offered back to it for five seasons, or to its bitterest rival for a year.

**Finding a manager** (added 24 December after Dan played it): the managers' side of the Market tab can be searched and
sorted like the players' side. Anyone out of work can start today. One in a job costs compensation, may say no, and his old
club appoints somebody else. Hiring over the top of your current manager means paying him off, and counts as a sacking.

**Against expectations** (added 24 December at Dan's request): points won, less the points a squad that good would usually
get under an average manager. Every club is measured the same way after every game. The average manager comes out close to
nought, and a season of plain luck can be worth eight points or so, which is why the wording stays careful. A manager's
standing moves a little each season with this figure.

**History** (added 24 December at Dan's request): one short row for each person, season and club. Your own players also keep
assists and an average mark. People who worked for you are remembered after they leave the game.

**Situations** (added 24 December after Dan found them repetitive): everyday business is dealt in three kinds (somebody to
sign, somebody to sell, somebody with something on their mind), at most one of each at a time, and the rest are stories. The
game remembers when you last saw each one, even if you change clubs. A story rests for about three seasons. Some choices
bring a second part a stage or two later.

## Left to the builder

Numbers and balance, the full decision list, and the look. Balance is checked by simulated careers.
