import test from 'node:test';
import assert from 'node:assert/strict';
import { start, dice, season, careful, clear, data } from './helpers.mjs';
import * as D from '../../top_operator/web/js/desk.js';
import * as K from '../../top_operator/web/js/market.js';
import * as S from '../../top_operator/web/js/season.js';
import { STORIES } from '../../top_operator/web/js/stories.js';
import { DEALS } from '../../top_operator/web/js/deals.js';
import { abs } from '../../top_operator/web/js/kit.js';
import { pack, unpack } from '../../top_operator/web/js/save.js';

const on = g => (g.sacked ? S.takeJob(g, g.jobs[0]) : S.nextSeason(g));
const put = (g, type, d) => { const c = { id: 'c' + type, type, d: d || D.CARDS[type].make(g), done: 0 }; g.cards = [c]; return c; };
const REAL = new Set([...data.clubs, ...data.abroad].flatMap(c => [...c.sq.map(r => r[0]), c.m && c.m[0]]).filter(n => n && n.includes(' ')));

test('every story reads properly whichever way it goes, and never names a real person', () => {
  const g = start('norwich', 11);
  for (const type in STORIES) for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {
    Object.assign(g.me, { kitty: 1e5, cap: 1e6, conf: 60, fans: 60 }); const c = put(g, type), v = D.look(g, c); if (i >= v.o.length) continue;
    const r = D.choose(g, c.id, i), said = [v.from.n, v.from.r, v.t, v.b, ...v.o.flatMap(o => [o.l, o.h]), r.res].join(' ');
    assert.ok(r.res, `${type} ${i}`); assert.doesNotMatch(said, /undefined|NaN|null|\[object|[{}]/, `${type} ${i}: ${said}`);
    const them = new Set([K.boss(g) && K.boss(g).n]); for (const n of said.match(/[A-ZÀ-Þ][\p{L}’'-]+ [A-ZÀ-Þ][\p{L}’'-]+/gu) || []) assert.ok(!REAL.has(n) || them.has(n), `${type}: ${n}`);
  }
});

test('no story comes back for three seasons, even at a new club', () => {
  for (const [club, seed] of [['norwich', 3], ['grimsby', 8]]) {
    const g = start(club, seed), r = dice(seed), last = {}; let types = 0, years = 0;
    for (let y = 0; y < 5; y++) {
      const seen = new Set();
      season(g, careful, r, () => { for (const c of g.cards) { seen.add(c.type); if (!STORIES[c.type]) continue; const t = abs(g), gap = t - (last[c.type] ?? -99); assert.ok(gap === 0 || gap >= STORIES[c.type].rest, `${c.type} came back after ${gap}`); last[c.type] = t; } });
      types += seen.size; years++; on(g);
    }
    assert.ok(types / years > 18, `${types / years} different situations a season`);
  }
});

test('there is always enough on the desk, and never too much', () => {
  const g = start('leeds', 4), r = dice(4);
  for (let y = 0; y < 3; y++) { season(g, careful, r, () => assert.ok(g.cards.length >= 3 && g.cards.length <= 9, `${g.cards.length} cards at stage ${g.stage}`)); on(g); }
});

test('some decisions come back to you later', () => {
  const g = start('norwich', 5); g.stage = 3; const c = put(g, 'mole'); D.choose(g, c.id, 1);
  assert.deepEqual(g.me.fol.map(f => f.t), ['mole2']); const r = dice(3); clear(g, careful.pick, r); S.advance(g);
  assert.ok(g.cards.some(x => x.type === 'mole2')); assert.equal(g.me.fol.length, 0);
  const second = Object.keys(STORIES).filter(t => /\d$|^roman$/.test(t)), reach = new Set();
  for (const type in STORIES) for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { g.me.fol = []; g.me.kitty = 1e5; const x = put(g, type); D.choose(g, x.id, i); g.me.fol.forEach(f => reach.add(f.t)); }
  assert.deepEqual([...reach].sort(), second.sort());                // every second part has a first part that leads to it
});

test('a new owner takes over, with a new temper', () => {
  const g = start('norwich', 5), was = g.me.own, c = put(g, 'takeover2'); D.choose(g, c.id, 0);
  assert.notEqual(g.me.own, was); assert.equal(g.me.oname, c.d.n); assert.match(c.v.b, /new owner is an? /);
});

test('a borrowed player plays for you, can’t be sold, and goes home in the summer', () => {
  let g, c; for (let s = 1; s < 20 && !(c && c.d); s++) { g = start('norwich', s); g.stage = 1; c = put(g, 'loanin'); }
  const p = g.P[c.d.a.id], home = p.c, w = p.w; assert.equal(D.choose(g, c.id, 0).done, 1);
  assert.equal(p.c, 'norwich'); assert.ok(p.w < w); assert.equal(K.sell(g, p.i, 'west ham', 1e4, 0).r, 'no'); assert.equal(K.renew(g, p.i, 5, 3).r, 'no'); assert.equal(K.release(g, p.i).r, 'no'); assert.deepEqual(K.offers(g, p.i), []);
  const r = dice(2); season(g, careful, r); if (!g.sacked) { S.nextSeason(g); assert.equal(g.P[p.i].c, home); assert.ok(Math.abs(g.P[p.i].w - w) < 1e-9 && g.P[p.i].y > 0 && !g.P[p.i].home); }
});

test('a quarter of the next fee finds its way back to you', () => {
  const g = start('norwich', 5); g.stage = 0; for (const p of Object.values(g.P)) if (p.c && p.c !== 'norwich') p.so = 'norwich';
  const k = g.me.kitty, d = K.aiMarket(g, 30), due = d.reduce((s, x) => s + x.cut, 0);
  assert.ok(due > 0); assert.ok(Math.abs(g.me.kitty - k - due) < 1); assert.ok(g.news.some(n => /Your quarter is/.test(n.t)));
});

test('your share of the next fee ends if he comes back to you', () => {
  const g = start('norwich', 5), p = Object.values(g.P).find(x => x.c && x.c !== 'norwich'); p.so = 'norwich';
  K.join(g, p, 'norwich', p.w, 3); assert.equal(p.so, undefined);
});

test('a swap is reported as a swap, not a signing for nothing', () => {
  let g, c; for (let s = 1; s < 40 && !(c && c.d); s++) { g = start('norwich', s); g.stage = 1; c = put(g, 'swap'); }
  const { id, q, c: them } = c.d, name = g.P[q].n; assert.equal(D.choose(g, c.id, 0).done, 1);
  assert.equal(g.P[q].c, 'norwich'); assert.equal(g.P[id].c, them);
  const said = g.news.map(n => n.t).filter(t => t.startsWith(`${name} joins`)); assert.equal(said.length, 1); assert.match(said[0], /in exchange\.$/);
});

test('every kind of football business can turn up in a career', () => {
  const seen = new Set(); for (const [club, s] of [['norwich', 1], ['liverpool', 2], ['wrexham', 3], ['grimsby', 4]]) { const g = start(club, s), r = dice(s); for (let y = 0; y < 5; y++) { season(g, careful, r, () => g.cards.forEach(c => seen.add(c.type))); on(g); } }
  for (const t in DEALS) assert.ok(seen.has(t), t);
});

test('a career begun before all this carries on', () => {
  const g = start('norwich', 5), r = dice(5); season(g, careful, r); on(g);
  delete g.desk; delete g.me.fol; delete g.me.crop; delete g.me.extra; g.me.seen = { leak: g.year * 10 - 3 }; for (const k of ['grd', 'kit', 'chef', 'comm', 'safe', 'wom']) delete g.me.staff[k];
  for (const c of g.cards) if (c.d) delete c.d.v;
  const h = unpack(pack(g)); season(h, careful, r); assert.ok(h.desk && h.me.staff.grd);
});
