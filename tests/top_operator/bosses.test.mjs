import test from 'node:test';
import assert from 'node:assert/strict';
import { start, dice, season, careful, clear } from './helpers.mjs';
import * as B from '../../top_operator/web/js/bosses.js';
import * as D from '../../top_operator/web/js/desk.js';
import * as K from '../../top_operator/web/js/market.js';
import * as S from '../../top_operator/web/js/season.js';
import { feud } from '../../top_operator/web/js/rivals.js';

const sound = g => {                                                 // every club has one manager, and he knows it
  const seen = new Set();
  for (const c of Object.values(g.C)) { if (c.id === g.me.club && !c.m) continue; const m = g.M[c.m]; assert.ok(m, `${c.id} has nobody`); assert.equal(m.c, c.id, c.id); assert.ok(!seen.has(m.i)); seen.add(m.i); }
  for (const m of Object.values(g.M)) if (m.c) assert.ok(seen.has(m.i), `${m.n} thinks he’s at ${m.c}`);
};
const rich = g => { g.me.kitty = 1e6; return g; };

test('you can look through every manager, in work or out of it', () => {
  const g = start('norwich', 4), all = B.shortlist(g);
  assert.equal(all.length, Object.keys(g.M).length - 1); assert.ok(all.filter(x => x.m.c).length > 150 && all.filter(x => !x.m.c).length >= 40);
  const come = B.shortlist(g, { come: true }); assert.ok(come.length > 15 && come.length < all.length); assert.ok(come.every(x => x.w.k > 0));
  assert.ok(come.some(x => x.m.c) && come.some(x => !x.m.c));
  assert.ok(B.shortlist(g, { free: true }).every(x => !x.m.c)); assert.ok(B.shortlist(g, { st: 1 }).every(x => x.m.st === 1));
  assert.ok(B.shortlist(g, { q: 'slot', come: true }).some(x => x.m.n === 'Arne Slot'), 'a name is always found, even if he won’t come');
  for (const [by, f] of [['best', x => -x.m.q], ['fit', x => -x.n], ['fee', x => x.fee]]) { const l = B.shortlist(g, { by, come: true }).map(f); assert.deepEqual(l, l.slice().sort((a, b) => a - b), by); }
});

test('who would come depends on where he is and who you are', () => {
  const g = start('norwich', 4), at = id => g.M[g.C[id].m];
  assert.equal(B.willing(g, at('liverpool')).k, 0); assert.equal(B.willing(g, at('ipswich')).k, 0); assert.match(B.willing(g, at('ipswich')).t, /won’t leave Ipswich for Norwich/);
  assert.ok(Object.values(g.C).filter(c => c.tier === 4 && !feud(c.id, 'norwich')).every(c => B.willing(g, g.M[c.m]).k > 0));
  const m = at('rochdale'); assert.ok(B.price(g, m) > 0); m.at = g.year * 10; assert.equal(B.willing(g, m).k, 0);
  for (const x of B.shortlist(g)) assert.ok(x.w.t && x.fee >= 0 && Number.isFinite(x.fee));
});

test('taking a manager from another club costs money and leaves them to find another', () => {
  const g = rich(start('norwich', 4)), old = K.boss(g), x = B.shortlist(g, { come: true }).find(x => x.m.c), from = x.m.c, k = g.me.kitty, all = B.cost(g, x.m);
  assert.equal(all, x.fee + B.severance(g, old));
  const r = B.take(g, x.m.i); assert.equal(r.r, 'yes'); assert.equal(K.boss(g), x.m); assert.equal(old.c, ''); assert.notEqual(g.C[from].m, x.m.i); sound(g);
  assert.ok(Math.abs(k - g.me.kitty - all) < 1e-6); assert.equal(g.me.sacks, 1); assert.ok(g.news.some(n => n.t.includes(x.m.n)));
  assert.equal(B.willing(g, old).k, 0); assert.equal(B.take(g, old.i).r, 'no');
});

test('hiring from the search fills the vacancy on your desk', () => {
  const g = rich(start('norwich', 4)); clear(g, careful.pick, dice(2)); const r0 = D.sackManager(g); D.push(g, r0.next); assert.equal(D.open(g), 1);
  const x = B.shortlist(g, { come: true, by: 'fit' })[0]; assert.equal(B.cost(g, x.m), x.fee); assert.equal(B.take(g, x.m.i).r, 'yes');
  assert.equal(D.open(g), 0); assert.ok(D.look(g, g.cards.find(c => c.type === 'hire')).t); assert.ok(S.advance(g)); sound(g);
});

test('you can’t take one you can’t pay for, who won’t come, or while his future is being decided', () => {
  const g = start('norwich', 4), x = B.shortlist(g, { come: true }).find(x => x.m.c); g.me.kitty = 1; const r = B.take(g, x.m.i); assert.equal(r.r, 'cant'); assert.match(r.t, /£/); sound(g);
  rich(g); assert.equal(B.take(g, g.C.liverpool.m).r, 'no'); assert.equal(B.take(g, 'nobody').r, 'no');
  g.cards = [{ id: 'z', type: 'poach', d: { c: 'fulham', comp: 100 }, done: 0 }]; assert.equal(B.take(g, x.m.i).r, 'no'); g.cards = []; g.rev = { tier: 2 }; assert.equal(B.take(g, x.m.i).r, 'no');
});

test('a free manager can always be had, however little is in the kitty', () => {
  for (let s = 1; s <= 20; s++) {
    const g = start(['worthing', 'norwich', 'liverpool'][s % 3], s); D.sackManager(g); g.me.kitty = -500; D.push(g, 'hire'); const v = D.look(g, g.cards[0]);
    assert.ok(v.o.length >= 3 && v.o.length <= 4); assert.ok(v.o.some(o => !o.x)); assert.equal(new Set(v.o.map(o => o.m)).size, v.o.length);
  }
});

test('nobody ends up with two jobs, or none, however often managers move', () => {
  for (const club of ['norwich', 'fulham']) {
    const g = start(club, 8), r = dice(3);
    for (let y = 0; y < 3; y++) {
      season(g, { ...careful, act: h => { careful.act(h, r); if (r() < 0.5) { rich(h); const l = B.shortlist(h, { come: true }); if (l.length) B.take(h, l[Math.floor(r() * l.length)].m.i); } } }, r, sound);
      if (g.sacked) S.takeJob(g, g.jobs[0]); else S.nextSeason(g); sound(g);
    }
  }
});
