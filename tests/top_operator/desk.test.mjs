import test from 'node:test';
import assert from 'node:assert/strict';
import { start, dice, clear, random, data } from './helpers.mjs';
import * as D from '../../top_operator/web/js/desk.js';
import * as K from '../../top_operator/web/js/market.js';
import * as S from '../../top_operator/web/js/season.js';

const REAL = new Set([...data.clubs, ...data.abroad].flatMap(c => c.sq.map(r => r[0])));
// Cards allowed to be about a real player: ordinary football business only.
const FOOTBALL = new Set(['want', 'bid', 'renew', 'bench', 'loan', 'hot', 'gem', 'auction', 'swap', 'kidbid', 'loanin', 'captain', 'wantaway']);

function make(g, type) {                                             // put the game in a state where this card can appear
  const C = D.CARDS[type], stages = [0, 1, 2, 3, 4, 5, 6, 7];
  if (type === 'renew') K.mine(g).slice(0, 12).forEach(p => { p.y = 1; });
  if (type === 'bench') K.mine(g).forEach(p => { p.m = 10; });
  if (type === 'broke') g.me.kitty = -1e6;
  if (type === 'hot') { const p = K.mine(g).find(q => q.pos === 'ST'); p.g = 14; p.st = 12; g.L[2].r = 20; }
  for (const s of stages) { g.stage = s; const d = C.make(g); if (d) { const c = { id: 'c' + type, type, d, done: 0 }; g.cards = [c]; if (!C.w || C.w(g) > 0 || s === 7) return c; } }
  return g.cards[0];
}

test('every card builds, reads properly and resolves for every option', () => {
  for (const type in D.CARDS) {
    let made = 0;
    for (let i = 0; i < 4; i++) {
      const g = start('norwich', 20 + i), c = make(g, type);
      if (!c) continue;
      const v = D.look(g, c);
      if (i >= v.o.length) continue;
      made++;
      assert.ok(v.t && v.b && v.from.n && v.from.r, `${type} reads`);
      assert.ok(v.o.length >= 2 && v.o.length <= 4, `${type} has ${v.o.length} options`);
      const words = [v.t, v.b, v.from.n, ...v.o.flatMap(o => [o.l, o.h])].join(' ');
      assert.doesNotMatch(words, /undefined|NaN|null|\[object|  +\S/, `${type}: ${words}`);
      v.o.forEach(o => assert.ok(o.l && o.h, `${type}: every option says what it costs`));
      if (!FOOTBALL.has(type)) for (const n of REAL) if (n.includes(' ') && words.includes(n)) assert.fail(`${type} names a real player: ${n}`);
      if (v.o[i].x) continue;
      const r = D.choose(g, c.id, i);
      assert.ok(r && (r.again || r.res), `${type} option ${i} has an outcome`);
      if (!r.again) assert.doesNotMatch(r.res, /undefined|NaN/, `${type}: ${r.res}`);
      if (REAL.has(v.from.n)) assert.doesNotMatch(v.b + r.res, /“/, `${type} puts words in a real player’s mouth: ${r.res}`);
    }
    assert.ok(made, `${type} never appeared`);
  }
});

test('answering twice has one effect', () => {
  const g = start('norwich', 3), c = make(g, 'tickets');
  D.choose(g, c.id, 0); const k = g.me.kitty, f = g.me.fans;
  assert.equal(D.choose(g, c.id, 0), null); assert.equal(D.choose(g, c.id, 1), null);
  assert.equal(g.me.kitty, k); assert.equal(g.me.fans, f);
});

test('you cannot move on with a decision waiting', () => {
  const g = start('norwich', 3); assert.ok(D.open(g) > 0); const s = g.stage;
  assert.equal(S.advance(g), false); assert.equal(g.stage, s);
  clear(g, random.pick, dice(4)); assert.ok(S.advance(g)); assert.equal(g.stage, s + 1);
});

test('sacking the manager means hiring another, who changes who fits', () => {
  const g = start('norwich', 3), old = K.boss(g);
  g.cards = []; const r = D.sackManager(g); D.push(g, r.next);
  assert.equal(K.boss(g), null); assert.equal(g.cards[0].type, 'hire');
  D.choose(g, g.cards[0].id, 0);
  assert.ok(K.boss(g) && K.boss(g).i !== old.i);
});

test('a card about a player who has just been sold is withdrawn', () => {
  const g = start('norwich', 3), p = K.mine(g).sort((a, b) => b.a - a.a)[0];
  g.cards = [{ id: 'z', type: 'renew', d: { id: p.i, w: 10, y: 3, rc: 100 }, done: 0 }];
  K.sell(g, p.i, 'west ham', 5000, 0); D.tidy(g);
  assert.equal(D.open(g), 0);
});

test('buying the player he asked for settles the card', () => {
  const g = start('norwich', 3), c = make(g, 'want'), pos = c.d.pos;
  g.stage = 0; g.me.kitty = g.me.grant = 1e6; g.me.cap = 1e5;
  const p = Object.values(g.P).find(q => q.c && q.c !== 'norwich' && q.pos === pos && K.keen(g, q) === 2 && K.opinion(g, q).ok);
  K.sign(g, p.i, 100, false, 3, 5); D.tidy(g);
  assert.equal(D.open(g), 0); assert.match(g.cards[0].res, /he asked for/);
});

test('when the manager goes, everything else on the desk can still be read', () => {
  for (const type in D.CARDS) {
    if (type === 'hire') continue;
    const g = start('norwich', 20), c = make(g, type);
    if (!c) continue;
    const r = D.sackManager(g); D.push(g, r.next); D.tidy(g);
    for (const x of g.cards) assert.ok(D.look(g, x).t, type);
    if (['want', 'quits', 'sackq', 'poach', 'mouth', 'row', 'captain'].includes(type)) assert.ok(c.done, `${type} was about the old manager`);
    assert.equal(g.cards[0].type, 'hire');
  }
});

// Managers are real people, so nothing on this public page may be written as if they said it. The only quotes
// allowed on cards about them are your own words, or an invented person talking.
const YOURS = /My door’s open|had everything he asked for/;
test('no made-up quote is ever put in the manager’s mouth', () => {
  for (const type of ['hire', 'want', 'sackq', 'poach', 'quits', 'row', 'mouth', 'docu', 'legend', 'bench', 'friend', 'bid', 'auction', 'swap', 'loanin', 'captain', 'wantaway', 'napkin', 'meeting']) {
    for (let k = 0; k < 24; k++) {
      const g = start('norwich', 60 + k), c = make(g, type);
      if (!c) continue;
      if (type !== 'hire') K.boss(g).d = k % 2;                       // both easy-going and demanding
      const v = D.look(g, c), i = k % v.o.length;
      if (v.from.r === 'Manager') assert.doesNotMatch(v.b, /[“”]/, `${type}: ${v.b}`);
      if (v.o[i].x) continue;
      const r = D.choose(g, c.id, i), said = r.res || r.t;
      if (!YOURS.test(said) && !(type === 'friend' && i === 2)) assert.doesNotMatch(said, /[“”]/, `${type}: ${said}`);
    }
  }
  const g = start('norwich', 4);
  for (const p of Object.values(g.P).slice(0, 400)) assert.doesNotMatch(K.opinion(g, p).t, /[“”]/);
});
