import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import * as K from '../../top_operator/web/js/market.js';
import * as Sim from '../../top_operator/web/js/sim.js';

const target = (g, f = () => true) => Object.values(g.P).filter(p => p.c && p.c !== g.me.club && K.keen(g, p) === 2 && K.ask(g, p) > 100 && f(p))[0];

test('scouts usually have the truth inside their range, and a report narrows it', () => {
  const g = start('norwich', 2), ps = Object.values(g.P).filter(p => p.c !== 'norwich');
  const inside = ps.filter(p => { const v = K.view(g, p); return p.a >= v.lo && p.a <= v.hi; }).length / ps.length;
  assert.ok(inside >= 0.85 && inside < 1, `${inside}`);
  const p = target(g), before = K.view(g, p), n = g.me.rep_;
  assert.ok(K.scout(g, p.i));
  const after = K.view(g, p);
  assert.ok(after.hi - after.lo < (before.hi - before.lo) * 0.75);
  assert.equal(g.me.rep_, n - 1);
});

test('better scouts give narrower ranges', () => {
  const g = start('norwich', 2), p = target(g), w = () => { const v = K.view(g, p); return v.hi - v.lo; };
  g.me.dept.sc = 1; const poor = w(); g.me.dept.sc = 5; assert.ok(w() < poor * 0.7);
});

test('no report left, no report given', () => { const g = start('norwich', 2); g.me.rep_ = 0; assert.equal(K.scout(g, target(g).i), false); });

test('a £9m fee over three seasons takes £3m from each', () => {
  const g = start('norwich', 2); g.me.kitty = 10000; g.me.owe = [0, 0];
  K.pay(g, 9000, false);
  assert.deepEqual([g.me.kitty, ...g.me.owe], [7000, 3000, 3000]);
  g.me.kitty = 10000; g.me.owe = [0, 0]; K.pay(g, 9000, true);
  assert.deepEqual([g.me.kitty, ...g.me.owe], [1900, 0, 0]);
});

test('signing is refused, with a reason, when the money is not there', () => {
  const g = start('norwich', 2), p = target(g), fee = K.ask(g, p), from = p.c;
  g.me.kitty = -500;
  const r = K.sign(g, p.i, fee, false, 3, 10);
  assert.equal(r.r, 'cant'); assert.match(r.t, /kitty/); assert.equal(p.c, from);
  g.me.kitty = 1e6; g.me.grant = 1e6; g.me.cap = K.bill(g);
  assert.match(K.sign(g, p.i, fee, false, 3, g.me.cap).t, /wage bill/);
});

test('with the kitty below zero you can still sell your way out', () => {
  const g = start('norwich', 2), p = K.mine(g).sort((a, b) => b.a - a.a)[4];
  g.me.kitty = -500;
  const r = K.sell(g, p.i, 'west ham', 9000, 1);
  assert.equal(r.r, 'yes'); assert.equal(p.c, 'west ham'); assert.ok(g.me.kitty > 0);
  assert.equal(K.sell(g, p.i, 'west ham', 9000, 1).r, 'no');            // and not twice
});

test('bids: the asking price is accepted, a silly one insults, three is the limit', () => {
  const g = start('norwich', 2); g.me.kitty = g.me.grant = 1e6; g.me.cap = 1e5;
  const [a, b] = Object.values(g.P).filter(p => p.c && p.c !== 'norwich' && K.keen(g, p) === 2 && K.ask(g, p) > 500);
  assert.equal(K.bid(g, a.i, K.ask(g, a)).r, 'yes');
  const before = K.ask(g, b);
  assert.equal(K.bid(g, b.i, before * 0.2).r, 'no'); assert.ok(K.ask(g, b) > before);
  K.bid(g, b.i, 1); K.bid(g, b.i, 1);
  assert.match(K.bid(g, b.i, before * 0.5).t, /stopped answering/);
});

test('nothing can be bought once the window shuts', () => {
  const g = start('norwich', 2), p = target(g); g.stage = 3;
  assert.equal(K.bid(g, p.i, 1e6).r, 'no');
});

test('you cannot sell below a workable squad', () => {
  const g = start('norwich', 2);
  for (const p of K.mine(g).slice(15)) Sim.move(g, p, '');
  assert.equal(K.sell(g, K.mine(g)[0].i, 'west ham', 100, 0).r, 'no');
});

test('a signing the manager does not fancy costs you with him', () => {
  const g = start('norwich', 2); g.me.kitty = g.me.grant = 1e6; g.me.cap = 1e5;
  const p = target(g, q => q.pos !== 'GK' && Sim.fit(q, K.boss(g)) === 0), rel = K.boss(g).rel;
  assert.equal(K.opinion(g, p).ok, 0);
  K.sign(g, p.i, 100, false, 3, 5);
  assert.ok(K.boss(g).rel < rel); assert.equal(p.won, -1);
});

test('a new signing cannot be sold on the same season', () => {
  const g = start('norwich', 2), p = Object.values(g.P).filter(q => !q.c).sort((a, b) => b.a - a.a)[0];
  g.me.kitty = g.me.grant = 1e6; g.me.cap = 1e5;
  assert.equal(K.sign(g, p.i, 0, true, 3, 10).r, 'yes');
  assert.deepEqual(K.offers(g, p.i), []);
  g.year++; assert.ok(Array.isArray(K.offers(g, p.i)));
});

test('one new contract a season, so nobody can be cheered up on repeat', () => {
  const g = start('norwich', 2), p = K.mine(g)[0]; g.me.cap = 1e5; p.m = 40;
  assert.equal(K.renew(g, p.i, 10, 1).r, 'yes'); const m = p.m;
  assert.equal(K.renew(g, p.i, 10, 1).r, 'no'); assert.equal(p.m, m);
});
