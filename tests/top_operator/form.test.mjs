import test from 'node:test';
import assert from 'node:assert/strict';
import { start, season, careful, random, dice, clear } from './helpers.mjs';
import * as F from '../../top_operator/web/js/form.js';
import * as K from '../../top_operator/web/js/market.js';
import * as S from '../../top_operator/web/js/season.js';
import * as Sim from '../../top_operator/web/js/sim.js';

const half = (club = 'norwich', seed = 7, stages = 5) => { const g = start(club, seed), r = dice(seed); for (let i = 0; i < stages; i++) { clear(g, careful.pick, r); S.advance(g); if (g.sacked) break; } return g; };
const sum = l => l.reduce((a, b) => a + b, 0);

test('the season’s numbers agree with the league table', () => {
  const g = half(), c = K.club(g), T = Sim.table(g, c.tier).find(x => x.id === c.id).r, s = g.me.sea;
  assert.ok(T[0] > 20);
  assert.deepEqual([s.n, s.w, s.d, s.l, s.f, s.x], T);
  assert.equal(s.w * 3 + s.d, s.pts);
  assert.equal(sum(s.home) + sum(s.away), s.n);
  assert.equal(s.run.length, s.n); assert.equal(s.run.at(-1), Sim.posOf(g, c.id));
  assert.deepEqual(['n', 'pts', 'f', 'x'].map(k => sum(s.st.map(x => x[k]))), [s.n, s.pts, s.f, s.x]);
  assert.ok(s.st.every(x => x.n > 0));
  assert.ok(Math.abs(s.xf - s.f) < 25 && s.xf > 5 && s.xx > 5);
});

test('players’ goals, assists, starts and clean sheets add up to the team’s', () => {
  const g = half(), s = g.me.sea, all = Object.values(g.P).filter(p => p.se);
  assert.ok(all.length >= 14);
  assert.ok(sum(all.map(p => p.se.n)) <= s.n * 11 && sum(all.map(p => p.se.n)) > s.n * 9);
  const goals = sum(all.map(p => p.se.g)), assists = sum(all.map(p => p.se.a));
  assert.ok(goals <= s.f && goals >= s.f - 2, `${goals} of ${s.f}`);
  assert.ok(assists > goals * 0.45 && assists < goals, `${assists} assists for ${goals} goals`);
  for (const p of all) {
    assert.ok(p.se.r / p.se.n > 4.5 && p.se.r / p.se.n < 9, `${p.n} ${p.se.r / p.se.n}`);
    assert.equal(sum(p.se.fm.map(x => x[1])), p.se.n);
  }
  const gk = all.filter(p => p.pos === 'GK');
  assert.ok(sum(gk.map(p => p.se.cs)) <= s.n);
});

test('better players rate better, so ratings are worth reading', () => {
  let hits = 0, n = 0;
  for (let seed = 1; seed <= 12; seed++) {                            // one season has only two or three pairs worth comparing
    const g = half('norwich', seed, 7), l = F.players(g).filter(x => x.n >= 12 && ['CB', 'MF', 'WG', 'ST'].includes(x.p.pos));
    for (const a of l) for (const b of l) if (a.p.pos === b.p.pos && a.p.a - b.p.a > 4) { n++; hits += a.avg > b.avg; }
  }
  assert.ok(n > 12 && hits / n > 0.7, `${hits} of ${n}`);
});

test('ratings start afresh with a new season and a new club', () => {
  let g, seed = 5;
  do { g = start('norwich', seed); season(g, careful, dice(seed++)); } while (g.sacked);
  assert.ok(F.players(g).some(x => x.n > 20));                        // still there to read in the summer
  S.nextSeason(g);
  assert.equal(g.me.sea.n, 0); assert.ok(!Object.values(g.P).some(p => p.se));
  assert.ok(Object.values(g.P).some(p => p.lr > 5));                  // last season's average is remembered
  const h = half('norwich', 6, 4); S.fire(h, 'Testing.'); S.takeJob(h, h.jobs[0]);
  assert.ok(!Object.values(h.P).some(p => p.se)); assert.equal(h.me.sea.n, 0);
  assert.equal(F.from(h), K.STAGES[h.stage].d);                       // the count says when it started
  const k = h.stage; clear(h, careful.pick, dice(4)); S.advance(h);
  assert.equal(F.from(h), K.STAGES[k].d); assert.equal(h.me.sea.run.length, h.me.sea.n);
  assert.ok(F.players(h).filter(x => !x.n).every(x => F.note(h, x.p).includes(K.STAGES[k].d)));
});

test('a player you sell or sign does not bring another club’s ratings', () => {
  const g = half('norwich', 7, 3), p = F.players(g).find(x => x.n > 0).p;
  K.sell(g, p.i, 'west ham', 100, 0); assert.equal(p.se, undefined);
});

test('each part of the team is ranked against the division', () => {
  const g = half(), u = F.units(g), n = g.L[K.club(g).tier].ids.length;
  assert.deepEqual(u.map(x => x.k), ['GK', 'DEF', 'MID', 'ATT']);
  for (const x of u) assert.ok(Number.isInteger(x.rank) && x.rank >= 1 && x.rank <= n && x.of === n, x.k);
  const att = Sim.squad(g, 'norwich').filter(p => p.pos === 'ST' || p.pos === 'WG'); att.forEach(p => { p.a = 25; });
  assert.ok(F.units(g).find(x => x.k === 'ATT').rank >= n - 1);
});

test('what it says about the team is true, plain and never empty once there is something to say', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = half(['liverpool', 'norwich', 'bromley', 'worthing'][seed % 4], seed, 3 + (seed % 5)), l = F.verdict(g);
    if (g.sacked) continue;
    assert.ok(l.length >= 1 && l.length <= 5, `${l.length} lines`);
    for (const t of l) assert.doesNotMatch(t, /undefined|NaN|null|\b1 (games|points|goals|clubs)\b|  /, t);
    for (const x of F.players(g)) assert.doesNotMatch(F.note(g, x.p), /undefined|NaN|null|\b1 (games|starts)\b|  /);
  }
  assert.deepEqual(F.verdict(start('norwich', 3)), []);
});

test('the report names who did well and who did not, from those who played', () => {
  const g = half('norwich', 9, 4), s = g.report.star, w = g.report.flop, n = g.report.n;
  assert.ok(s && g.P[s[0]].rn >= n / 2); if (w) { assert.ok(w[1] < s[1]); assert.ok(g.P[w[0]].rn >= n / 2); }
});

test('a career saved before ratings existed carries on', () => {
  const g = half('norwich', 7, 3); delete g.me.sea; for (const p of Object.values(g.P)) { delete p.se; delete p.lr; } delete g.report.star; delete g.report.flop;
  assert.deepEqual(F.verdict(g), []); assert.ok(F.players(g).every(x => x.n === 0)); F.units(g); F.scorers(g, 2);
  const k = g.stage; clear(g, random.pick, dice(3)); assert.ok(S.advance(g)); assert.ok(g.me.sea.n > 0 && g.me.sea.run.length === g.me.sea.n); assert.equal(F.from(g), K.STAGES[k].d);
});

test('after promotion or relegation the summer still shows the division you played in', () => {
  let moved = 0;
  for (let seed = 1; seed < 40 && moved < 3; seed++) {
    const g = start(['norwich', 'wrexham', 'leicester', 'hull'][seed % 4], seed), t = K.club(g).tier, n = g.L[t].ids.length; season(g, careful, dice(seed));
    if (K.club(g).tier === t) continue;
    moved++; assert.equal(F.tier(g), t); assert.equal(F.rounds(g), Sim.ROUNDS[t]);
    assert.ok(F.units(g).every(u => u.of === n && u.rank <= n)); assert.equal(F.goals(g).of, n); assert.ok(F.verdict(g).length);
    assert.ok(F.scorers(g, t).every(p => g.L[t].ids.includes(p.c)));
  }
  assert.equal(moved, 3);
});

test('the top scorers list is in order and from that division', () => {
  const g = half(), l = F.scorers(g, 2);
  assert.ok(l.length >= 5); assert.ok(l.every((p, i) => g.C[p.c].tier === 2 && (!i || l[i - 1].g >= p.g)));
});
