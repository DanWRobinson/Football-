import test from 'node:test';
import assert from 'node:assert/strict';
import { start, dice, season, careful, random, clear } from './helpers.mjs';
import * as R from '../../top_operator/web/js/record.js';
import * as K from '../../top_operator/web/js/market.js';
import * as D from '../../top_operator/web/js/desk.js';
import * as S from '../../top_operator/web/js/season.js';
import * as Sim from '../../top_operator/web/js/sim.js';
import { pack, unpack } from '../../top_operator/web/js/save.js';

const on = g => (g.sacked ? S.takeJob(g, g.jobs[0]) : S.nextSeason(g));
const loyal = { ...careful, pick: (g, c, v, r) => (c.type === 'sackq' ? 1 : careful.pick(g, c, v, r)) };              // never changes the manager himself
const step = (g, r, n = 1) => { for (let i = 0; i < n; i++) { g.me.conf = 70; if (K.boss(g)) K.boss(g).rel = 70; clear(g, loyal.pick, r); S.advance(g); } };
const near = (a, b, d, t) => assert.ok(Math.abs(a - b) <= d, `${t}: ${a} against ${b}`);

test('every club’s points are set against what its squad would usually get', () => {
  const g = start('norwich', 11), r = dice(4); step(g, r, 5);
  for (let t = 1; t <= 5; t++) {
    let got = 0, due = 0;
    for (const x of Sim.table(g, t)) { const v = g.L[t].v[x.id]; assert.equal(v[0], x.r[0]); assert.equal(v[1], x.pts); got += v[1]; due += v[2]; }
    near(got / due, 1, 0.05, `division ${t}`);
  }
  near(g.me.sea.xp, g.L[2].v.norwich[2], 1e-6, 'one figure for your club, wherever it’s shown');
  const c = R.now(g, K.boss(g)); assert.equal(c.n, g.me.sea.n); assert.equal(c.pts, g.me.sea.pts); near(c.d, c.pts - c.xp, 1e-9, 'difference');
});

test('a better manager, and one who suits the squad, comes out ahead over time', () => {
  const run = (dq, st) => { let d = 0; for (let s = 1; s <= 10; s++) { const g = start('norwich', s), m = K.boss(g), f = [0, 1, 2, 3, 4].map(i => K.mine(g).reduce((n, p) => n + Sim.fit(p, { st: i }), 0)); m.q = K.club(g).lvl + dq; m.st = f.indexOf(Math[st](...f)); Sim.playTo(g, 1); d += R.now(g, m).d / 10; } return d; };
  const good = run(9, 'max'), bad = run(-9, 'min'); assert.ok(good > bad + 8, `${good.toFixed(1)} against ${bad.toFixed(1)}`); assert.ok(good > 0 && bad < 0);
});

test('a manager is only judged on his own games', () => {
  const g = start('norwich', 5), r = dice(2); step(g, r, 4); const old = K.boss(g), was = R.now(g, old); assert.ok(was.n > 5);
  D.sackManager(g); const h = old.h.at(-1); assert.equal(h[3], was.n); assert.equal(h[4], was.pts); assert.equal(h[7] & 1, 1); assert.equal(R.now(g, old).n, 0);
  D.push(g, 'hire'); const id = g.cards[0].d.l[0]; D.choose(g, g.cards[0].id, 0); assert.equal(K.boss(g).i, id); assert.equal(R.now(g, K.boss(g)).n, 0);
  step(g, r); const c = R.now(g, K.boss(g)); assert.equal(c.n, g.L[2].v.norwich[0] - was.n); assert.equal(c.pts, g.L[2].v.norwich[1] - was.pts);
});

test('managers’ rows cover every league game of a season, with the finish', () => {
  const g = start('norwich', 9), r = dice(6); season(g, careful, r); const y = g.year, fin = {}, tiers = {};
  for (let t = 1; t <= 5; t++) Sim.table(g, t).forEach((x, i) => { fin[x.id] = i + 1; tiers[x.id] = t; });
  on(g); const n = {}, last = {};
  for (const m of Object.values(g.M)) for (const h of R.career(g, m)) if (h.y === y) { n[h.club] = (n[h.club] || 0) + h.n; if (!h.left) last[h.club] = h; }
  for (const id in fin) { assert.equal(n[id], Sim.ROUNDS[tiers[id]], id); assert.equal(last[id].pos, fin[id]); assert.equal(last[id].tier, tiers[id]); assert.equal(!!last[id].up, g.C[id].tier < tiers[id]); assert.equal(!!last[id].down, g.C[id].tier > tiers[id]); }
});

test('good results raise a manager’s standing and bad ones lower it, a little', () => {
  const g = start('norwich', 9), r = dice(6); season(g, careful, r); const l = Object.values(g.M).filter(m => R.now(g, m).n > 30).map(m => [m, R.now(g, m).d, m.q]); on(g);
  assert.ok(l.length > 60);
  for (const [m, d, q] of l) { assert.ok(Math.abs(m.q - q) <= 1.5 + 1e-9); if (Math.abs(d) > 3 && q > 40 && q < 90) assert.equal(Math.sign(m.q - q), Math.sign(d)); }
});

test('players keep a row for every season and every club', () => {
  const g = start('norwich', 7), r = dice(9), seen = {};
  for (let y = 0; y < 4; y++) {
    season(g, careful, r); if (g.sacked) break;
    for (const p of Object.values(g.P)) seen[p.i] = [g.year, p.ap, p.g, p.c, p.loan];
    const year = g.year; on(g);
    for (const p of Object.values(g.P)) {
      const s = seen[p.i]; if (!s || s[0] !== year || s[1] < 1) continue;
      const l = R.career(g, p).filter(x => x.y === year && !x.loan);
      assert.equal(l.reduce((a, x) => a + x.n, 0), s[1], `${p.n} games`); assert.equal(l.reduce((a, x) => a + x.g, 0), s[2], `${p.n} goals`);
    }
  }
  assert.ok(Object.values(g.P).some(p => new Set(R.career(g, p).map(x => x.y + x.club)).size > R.career(g, p).reduce((s, x) => s.add(x.y), new Set()).size), 'somebody moved in mid-season');
});

test('yours are remembered after they have gone, with the marks they earned', () => {
  const g = start('norwich', 7), r = dice(9); step(g, r, 5); const p = K.mine(g).sort((a, b) => (b.se?.n || 0) - (a.se?.n || 0))[0], n = p.se.n, gl = p.se.g, a = p.se.r / p.se.n;
  g.stage = 5; K.sell(g, p.i, 'hull', 1000, 0);
  const x = R.alumni(g).find(q => q.id === p.i); assert.equal(x.n, n); assert.equal(x.g, gl); near(x.avg, a, 0.006, 'average'); assert.ok(!x.here);
  p.age = 44; step(g, r, 3); assert.ok(g.rev || g.sacked); on(g);
  assert.ok(!g.P[p.i]); const z = R.alumni(g).find(q => q.id === p.i); assert.equal(z.n, n); assert.equal(z.name, p.n); assert.ok(R.career(g, g.past[p.i]).length);
  assert.ok(Object.keys(g.past).length < 60, 'only people who worked under you are kept');
});

test('your managers are listed with how each one did for you', () => {
  const g = start('norwich', 5), r = dice(2); step(g, r, 4); const a = K.boss(g), n = R.now(g, a).n; D.sackManager(g); D.push(g, 'hire'); D.tidy(g); step(g, r, 2);
  const l = R.bosses(g); assert.deepEqual(l.map(x => x.id), [K.boss(g).i, a.i]); assert.equal(l[1].n, n); assert.equal(l[0].n + l[1].n, g.L[2].v.norwich[0]); assert.ok(l[0].here && !l[1].here);
});

test('changing jobs keeps the two clubs apart', () => {
  const g = start('norwich', 5), r = dice(2); step(g, r, 4); const a = K.boss(g), n = R.now(g, a).n, star = K.mine(g).sort((x, y) => (y.se?.n || 0) - (x.se?.n || 0))[0], sn = star.se.n;
  S.fire(g, 'x'); S.takeJob(g, g.jobs[0]); step(g, r, 2);
  const l = R.bosses(g), mine = l.find(x => x.id === a.i); assert.equal(mine.n, n); assert.equal(l.find(x => x.here).n, g.me.sea.n);
  assert.equal(R.alumni(g).find(x => x.id === star.i).n, sn);
});

test('careers begun before records were kept carry on, and count from now', () => {
  const g = start('norwich', 5), r = dice(2); step(g, r, 4);
  for (const m of Object.values(g.M)) { delete m.h; delete m.s0; delete m.at; } for (const p of Object.values(g.P)) delete p.h; for (let t = 1; t <= 5; t++) delete g.L[t].v; delete g.past;
  const h = unpack(pack(g)); assert.equal(R.now(h, K.boss(h)).n, 0); assert.deepEqual(R.bosses(h).length, 1); R.alumni(h);
  step(h, r); const c = R.now(h, K.boss(h)); assert.ok(c.n > 0 && c.n < h.me.sea.n);
  season(h, careful, r); on(h); season(h, random, r); on(h); assert.ok(R.alumni(h).length > 15);
});

test('fifteen seasons of records still fit in a browser’s storage', () => {
  const g = start('norwich', 3), r = dice(5); for (let y = 0; y < 15; y++) { season(g, careful, r); on(g); }
  const n = pack(g).length; assert.ok(n < 1.9e6, `${(n / 1e6).toFixed(2)}M characters`);
});
