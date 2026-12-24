// Builds the football world from the real club and squad data, and invents whatever is missing.
import { rnd, rint, pick, norm, chance, weighted, clamp } from './rng.js';
import { person, nation, anyone } from './names.js';
import { TIER, TRAIT, STYLE, FORM, fromValue, wageFor } from './values.js';
import { styleOf, shapeOf } from './managers.js';
import { squad, squads, move, strength, newLeagues, newCup, fit } from './sim.js';

export const VERSION = 1;
const NEED = { GK: 3, CB: 4, FB: 4, MF: 6, WG: 4, ST: 3 };            // smallest sensible squad: 24
export const MINPOS = { GK: 2, CB: 4, FB: 3, MF: 5, WG: 3, ST: 3 };
const TW = {                                                        // which traits each position tends to have
  GK: [2, 1, 3, 1, 5], CB: [2, 2, 5, 2, 4], FB: [2, 4, 2, 5, 2], MF: [4, 2, 2, 4, 4], WG: [5, 6, 1, 3, 1], ST: [3, 4, 4, 2, 3] };

const LEAN = 1.4;                                                    // a squad leans towards its manager's football by this much
function traits(g, pos, st) {
  const w = st === undefined ? TW[pos] : TW[pos].map((x, i) => (STYLE[st].t.includes(i) ? x * LEAN : x)), idx = TRAIT.map((_, i) => i), a = weighted(g, idx, i => w[i]);
  return [a, weighted(g, idx.filter(i => i !== a), i => w[i])];
}
export function makePlayer(g, o) {
  const age = o.age ?? rint(g, 19, 31), pos = o.pos, nat = o.nat || nation(g, o.home !== false);
  const a = clamp(o.a, 20, 94), p = Math.max(a, clamp(o.p ?? a, 20, 96));
  const pl = {
    i: 'p' + g.nid++, n: o.n || person(g, nat), nat, c: o.c || '', pos, age, a, p, t: o.t || traits(g, pos, o.st),
    w: 0, y: o.y ?? weighted(g, [1, 2, 3, 4], y => (age > 31 ? [5, 3, 1, 0] : [2, 3, 3, 2])[y - 1]), m: 60,
    g: 0, ap: 0, st: 0, rn: 0, inj: 0, k: 0, nz: clamp(norm(g, 0, 0.55), -1.6, 1.6), nq: clamp(norm(g, 0, 0.55), -1.6, 1.6), pub: norm(g, 0, 2.2), real: o.n ? 1 : 0,
  };
  pl.w = Math.max(0.2, Math.round(wageFor(a, age) * (0.85 + rnd(g) * 0.3) * 100) / 100);
  move(g, pl, pl.c);
  return pl;
}
// `who` is a real manager: [name, country, age, formation]. Without one, somebody is invented.
export function makeManager(g, lvl, club = '', who = null) {
  const nat = nation(g, chance(g, lvl > 72 ? 0.3 : 0.75));
  const m = { i: 'm' + g.nid++, n: person(g, nat), nat, age: rint(g, 36, 63), st: rint(g, 0, 4), f: rint(g, 0, FORM.length - 1), q: clamp(norm(g, lvl + 1, 3.5), 38, 92),
    d: rnd(g), y: rnd(g), c: club, rel: 60, yrs: rint(g, 1, 3), since: g.year || 0 };
  if (who) Object.assign(m, { n: who[0], nat: who[1], age: who[2], st: styleOf(who[0]), f: shapeOf(who[3], who[0]), real: 1 });
  g.M[m.i] = m;
  return m;
}
export const mgrWage = m => Math.max(0.6, wageFor(m.q, 30) * 0.9);

export const OWNERS = [
  { k: 'tycoon', n: 'Impatient billionaire', kit: 1.6, cut: 1, pat: 1.35, amb: 2, d: 'Spends freely, forgives slowly.' },
  { k: 'local', n: 'Local businessman', kit: 0.85, cut: 0.9, pat: 0.85, amb: 0, d: 'A fan with a chequebook, and a limit to it.' },
  { k: 'trust', n: 'Supporters’ trust', kit: 0.6, cut: 1, pat: 0.7, amb: -1, d: 'Little money and a lot of patience. The fans’ mood counts double.' },
  { k: 'fund', n: 'Data-minded fund', kit: 1, cut: 1, pat: 1, amb: 0, d: 'Wants players bought cheap and sold dear.' },
  { k: 'seller', n: 'Owner looking to sell', kit: 0.5, cut: 0.7, pat: 0.9, amb: -1, d: 'Keeps a slice of every sale. Hates a rising wage bill.' }];
const OWNERBY = [null, [5, 1, 0, 3, 1], [3, 3, 0.5, 3, 2], [1, 4, 2, 2, 2], [0.5, 5, 3, 1, 2], [0.3, 6, 4, 0.6, 1.5]];
export const newOwner = (g, tier) => ({ t: weighted(g, [0, 1, 2, 3, 4], i => OWNERBY[tier][i]), n: anyone(g) });

export function setPlayers(g, c, rows, st) {                         // rows: [name, nat, pos, age, value £k]
  const drafts = rows.map(([n, nat, pos, age, v]) => {
    const f = v ? fromValue(v, age, pos) : null, a = f ? f.a : null, room = f ? f.room : (age < 22 ? 8 : age < 25 ? 3 : 0);
    return { n, nat, pos, age, a, room };
  });
  const known = drafts.filter(d => d.a !== null).map(d => d.a).sort((x, y) => x - y);
  const low = known.length ? known[Math.floor(known.length * 0.25)] : c.lvl - 6;
  for (const d of drafts) if (d.a === null) d.a = low + norm(g, 0, 3);
  drafts.sort((x, y) => y.a - x.a);
  const keep = [], count = {};
  for (const d of drafts) if (keep.length < 30 && (count[d.pos] || 0) < NEED[d.pos] + 4) { keep.push(d); count[d.pos] = (count[d.pos] || 0) + 1; }
  const mid = keep.length ? keep[Math.min(keep.length - 1, 14)].a : c.lvl - 3;
  for (const d of keep) makePlayer(g, { ...d, st, c: c.id, p: d.a + Math.max(0, norm(g, d.room, d.room * 0.45)) });
  for (const pos in MINPOS) for (let k = count[pos] || 0; k < MINPOS[pos]; k++) makePlayer(g, { pos, st, c: c.id, a: norm(g, mid - 1, 2.5), age: rint(g, 19, 32) });
}
// Give the club its manager (an invented one gets a style to suit the squad), then shift abilities so its strength is c.lvl.
export function settle(g, c, who) {
  const ps = squad(g, c.id), m = makeManager(g, c.lvl, c.id, who);
  const score = STYLE.map((_, st) => ps.reduce((s, p) => s + fit(p, { st }), 0) + norm(g, 0, 1.5));
  if (!who) m.st = score.indexOf(Math.max(...score));
  const wide = ps.filter(p => p.pos === 'WG').length;
  if (!who && !FORM[m.f].s.WG && wide >= 4) m.f = 0;
  c.m = m.i;
  for (let i = 0; i < 2; i++) {
    const d = c.lvl - strength(g, c, ps).s;
    for (const p of ps) { p.a = clamp(p.a + d, 20, 94); p.p = clamp(Math.max(p.p + d, p.a), 20, 96); }
  }
  const key = ps.slice().sort((a, b) => b.a - a.a).slice(0, 11);
  for (const p of ps) p.w = Math.max(0.2, Math.round(wageFor(p.a, p.age) * (0.85 + rnd(g) * 0.3) * 100) / 100);
  for (const p of key) if (p.y === 1 && p.age < 31 && chance(g, 0.9)) p.y = rint(g, 2, 4);       // clubs rarely let these run down
}
const seasonOf = made => +made.slice(0, 4) - (+made.slice(5, 7) < 7 ? 1 : 0);          // squads from March 2027 are 2026-27's
export function newGame(data, clubId, seed, name = '') {
  const g = { v: VERSION, rs: seed | 0, nid: 1, year: seasonOf(data.made), stage: 0, P: {}, M: {}, C: {}, L: [], news: [], neg: {}, name, made: data.made };
  for (const c of data.clubs) g.C[c.id] = { id: c.id, n: c.name, s: c.short, tier: c.tier, lvl: c.lvl, W: c.lvl, B: c.lvl, last: c.last, c: c.c, m: '' };
  for (const c of data.abroad || []) g.C['~' + c.id] = { id: '~' + c.id, n: c.name, s: c.short, tier: 0, lvl: 0, W: 0, B: 0, last: null, c: ['#444444', '#ffffff'], m: '', at: c.at };
  for (const c of data.clubs) { setPlayers(g, g.C[c.id], c.sq, c.m ? styleOf(c.m[0]) : undefined); settle(g, g.C[c.id], c.m); }
  for (const c of data.abroad || []) {
    const cl = g.C['~' + c.id];
    setPlayers(g, cl, c.sq);
    const m = makeManager(g, 70, cl.id); cl.m = m.i;
    cl.lvl = 74; for (let i = 0; i < 2; i++) cl.lvl = strength(g, cl, squad(g, cl.id)).s;
    cl.W = cl.B = cl.lvl; m.q = cl.lvl;
  }
  for (let i = 0; i < 45; i++) { const lvl = 42 + rnd(g) * 26; makePlayer(g, { pos: pick(g, Object.keys(NEED)), a: lvl, age: rint(g, 24, 35), y: 0 }); }
  const jobless = data.free || [];                                   // real managers between jobs, then invented ones
  for (const w of jobless) Object.assign(makeManager(g, w[3], '', w), { q: clamp(w[3], 38, 92), was: Object.fromEntries((w[4] || []).map(id => [id, g.year])) });
  for (let i = jobless.length; i < 40; i++) makeManager(g, 44 + rnd(g) * 38);
  newLeagues(g); newCup(g);
  return g;
}
export { TIER, squads, NEED };
