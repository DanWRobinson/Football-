import test from 'node:test';
import assert from 'node:assert/strict';
import { start, dice, season, random, careful, reckless, clear } from './helpers.mjs';
import * as S from '../../top_operator/web/js/season.js';
import * as K from '../../top_operator/web/js/market.js';
import * as Sim from '../../top_operator/web/js/sim.js';
import { TIER } from '../../top_operator/web/js/values.js';

const on = g => (g.sacked ? S.takeJob(g, g.jobs[0]) : S.nextSeason(g));
for (const [club, bot] of [['liverpool', careful], ['wrexham', random], ['leicester', careful], ['rochdale', reckless], ['worthing', random]]) {
  test(`ten seasons from ${club} hold together`, () => {
    const g = start(club, 77), r = dice(club.length * 13);
    for (let y = 0; y < 10; y++) {
      season(g, bot, r);
      on(g);
      for (let t = 1; t <= 5; t++) {
        const l = Object.values(g.C).filter(c => c.tier === t), mean = l.reduce((s, c) => s + c.lvl, 0) / l.length;
        assert.equal(l.length, t === 1 ? 20 : 24);
        assert.ok(Math.abs(mean - TIER[t]) < 3.2, `division ${t} averages ${mean.toFixed(1)} in ${g.year}`);
      }
      for (const c of Object.values(g.C)) {
        const ps = Sim.squad(g, c.id);
        if (c.id !== g.me.club) assert.ok(ps.length >= 18 && ps.length <= 34, `${c.id} has ${ps.length}`);
        assert.ok(c.id === g.me.club || g.M[c.m], `${c.id} has no manager`);
      }
      for (const p of Object.values(g.P)) assert.ok(Number.isFinite(p.a) && Number.isFinite(p.w) && p.a <= p.p + 0.01 && p.a > 0 && p.age < 45, JSON.stringify(p));
      assert.ok(Number.isFinite(g.me.kitty) && Number.isFinite(g.me.cap) && g.me.conf >= 0 && g.me.conf <= 100);
      assert.ok(Object.keys(g.P).length < 6000);
    }
  });
}

test('being sacked offers three jobs and a clean desk at the new club', () => {
  const g = start('norwich', 5);
  clear(g, random.pick, dice(2)); S.advance(g);
  assert.ok(g.cards.some(c => !c.done));                             // cards still waiting, window still open
  S.fire(g, 'Testing.');
  assert.equal(g.jobs.length, 3); assert.equal(S.advance(g), false);
  S.takeJob(g, g.jobs[1]);
  assert.equal(g.sacked, null); assert.equal(g.me.jobs, 2); assert.notEqual(g.me.club, 'norwich');
  assert.ok(g.cards.length && g.cards.every(c => !c.done));
  assert.ok(g.me.kitty > 0 && g.me.owe[0] === 0);
  clear(g, random.pick, dice(3)); assert.ok(S.advance(g));
});

test('a saved game carries on exactly as it would have', () => {
  const a = start('hull', 6), r1 = dice(8), r2 = dice(8);
  const b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 3; i++) { clear(a, random.pick, r1); S.advance(a); clear(b, random.pick, r2); S.advance(b); }
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('last summer’s signings are still being paid for', () => {
  const g = start('norwich', 6); g.cards = []; g.me.owe = [2000, 2000]; g.me.due = [0, 0]; g.me.kitty = 0;
  g.stage = 7; g.cards = []; S.advance(g); g.sacked = null; g.rev ||= {};
  g.me.kitty = 0; g.me.owe = [2000, 1500];
  S.nextSeason(g);
  assert.ok(Math.abs(g.me.kitty - (g.me.grant - 2000)) < 1); assert.equal(g.me.owe[0], 1500);
});

test('careful play keeps the job more often than reckless play', () => {
  const play = bot => { let sacked = 0, met = 0; for (const [i, c] of ['norwich', 'grimsby', 'wrexham', 'carlisle', 'hull', 'bromley', 'leicester', 'rochdale'].entries()) { const g = start(c, 300 + i), r = dice(50 + i); for (let y = 0; y < 5; y++) { season(g, bot, r); if (g.rev && g.rev.hit) met++; if (g.sacked) sacked++; on(g); } } return { sacked, met }; };
  const a = play(careful), b = play(reckless), all = JSON.stringify({ careful: a, reckless: b });     // 40 seasons each
  assert.ok(a.sacked <= 12, all); assert.ok(a.met > b.met && a.met - a.sacked > b.met - b.sacked, all);
});

test('the club you leave mid-season gets a workable squad back', () => {
  const g = start('norwich', 5);
  for (const p of K.mine(g).slice(8)) Sim.move(g, p, '');
  S.fire(g, 'Testing.'); S.takeJob(g, g.jobs[0]);
  const n = Sim.squad(g, 'norwich').length;
  assert.ok(n >= 18 && n <= 34, `norwich has ${n}`);
});
