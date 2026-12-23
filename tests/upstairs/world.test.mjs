import test from 'node:test';
import assert from 'node:assert/strict';
import { data, start } from './helpers.mjs';
import { newGame, makePlayer } from '../../upstairs/web/js/world.js';
import * as Sim from '../../upstairs/web/js/sim.js';
import { value, money, surname, valueAt, fromValue, ord } from '../../upstairs/web/js/values.js';

const SIZES = [0, 20, 24, 24, 24, 24];
const count = g => [1, 2, 3, 4, 5].map(t => Object.values(g.C).filter(c => c.tier === t).length);

test('the same seed plays out the same season', () => {
  const run = () => { const g = newGame(data, 'norwich', 5); Sim.playTo(g, 1); return JSON.stringify(g.L); };
  assert.equal(run(), run());
});

test('clubs start at their real strength, with real players', () => {
  const g = newGame(data, 'liverpool', 1);
  for (const c of data.clubs) assert.ok(Math.abs(Sim.strength(g, g.C[c.id], Sim.squad(g, c.id)).s - c.lvl) < 1, c.id);
  const names = new Set(Sim.squad(g, 'liverpool').map(p => p.n));
  assert.ok(data.clubs.find(c => c.id === 'liverpool').sq.filter(r => names.has(r[0])).length >= 20);
});

test('the first season is the one the squads came from', () => {
  assert.equal(newGame({ ...data, made: '2026-12-23' }, 'norwich', 1).year, 2026);
  assert.equal(newGame({ ...data, made: '2027-03-01' }, 'norwich', 1).year, 2026);
  assert.equal(newGame({ ...data, made: '2027-08-01' }, 'norwich', 1).year, 2027);
});

test('every club plays a full double round-robin with believable scores', () => {
  const g = newGame(data, 'norwich', 9);
  Sim.playTo(g, 0.5); Sim.playTo(g, 1);
  for (let t = 1; t <= 5; t++) {
    const T = Sim.table(g, t), n = Sim.ROUNDS[t];
    assert.ok(T.every(x => x.r[0] === n && x.r[1] + x.r[2] + x.r[3] === n));
    assert.equal(T.reduce((s, x) => s + x.gd, 0), 0);
    const goals = T.reduce((s, x) => s + x.r[4], 0) / (T.length * n / 2);
    assert.ok(goals > 2.3 && goals < 3.2, `${goals} goals a game`);
  }
});

test('the fixture list gives each pair one game at each ground', () => {
  const g = start('norwich', 3), L = g.L[2], seen = new Map();
  const total = Sim.playTo(g, 1).games;
  for (const x of total) seen.set(x.o + x.h, (seen.get(x.o + x.h) || 0) + 1);
  assert.equal(total.length, 46); assert.equal(seen.size, 46); assert.equal(L.ids.length, 24);
});

test('a manager leaves out a better player who does not fit', () => {
  const m = { st: 0, f: 0, y: 0.5, q: 60 }, mk = (i, a, t) => ({ i, pos: 'ST', a, p: a, age: 26, t, m: 60 });
  const fits = mk('x', 60, [0, 4]), better = mk('y', 64, [1, 3]);
  const { xi } = Sim.pickXI([fits, better], m, 60);
  assert.equal(xi.find(([, s]) => s === 'ST')[0].i, 'x');
});

test('a squad of five still puts eleven on the pitch and finishes the season', () => {
  const g = start('rochdale', 4);
  for (const p of Sim.squad(g, 'rochdale').slice(5)) Sim.move(g, p, '');
  const s = Sim.strength(g, g.C.rochdale, Sim.squad(g, 'rochdale'));
  assert.equal(s.xi.length + s.kids, 11); assert.ok(s.kids >= 6);
  assert.equal(Sim.playTo(g, 1).games.length, 46);
});

test('promotion and relegation keep every division full', () => {
  const g = newGame(data, 'norwich', 11);
  Sim.playTo(g, 1);
  const r = Sim.endLeagues(g);
  assert.deepEqual(count(g), SIZES.slice(1));
  assert.deepEqual(r.up.slice(2).map(x => x.length), [3, 3, 4, 2]);
  assert.deepEqual(r.down.slice(1).map(x => x.length), [3, 3, 4, 2, 0]);
  assert.equal(new Set(r.up.slice(2).flat()).size, 12);
});

test('the cup has one winner and its rounds add up', () => {
  const g = newGame(data, 'norwich', 12), left = [];
  for (let r = 1; r <= 8; r++) { Sim.cupTo(g, r); left.push(g.cup.in.length); }
  assert.deepEqual(left, [40, 20, 32, 16, 8, 4, 2, 1]);
  assert.ok(g.C[g.cup.winner]);
});

test('values survive the round trip and read naturally', () => {
  const { a } = fromValue(30000, 26, 'MF');
  assert.ok(Math.abs(valueAt(a, a, 26, 'MF') - 30000) / 30000 < 0.05);
  assert.deepEqual([money(9000), money(12500), money(180), money(-2500), money(0), money(0.8)], ['£9m', '£12.5m', '£180k', '−£2.5m', '£0', '£800']);
  assert.deepEqual([surname('Virgil van Dijk'), surname('Alisson Becker'), surname('Beto')], ['van Dijk', 'Becker', 'Beto']);
  assert.deepEqual([1, 2, 3, 11, 21, 22].map(ord), ['1st', '2nd', '3rd', '11th', '21st', '22nd']);
  const g = newGame(data, 'norwich', 1), old = makePlayer(g, { pos: 'ST', a: 70, age: 33, y: 3 }), young = makePlayer(g, { pos: 'ST', a: 70, age: 25, y: 3 });
  assert.ok(value(old) < value(young) / 3);
});
