import test from 'node:test';
import assert from 'node:assert/strict';
import { start, data, dice, clear, careful } from './helpers.mjs';
import { feud, PAIRS } from '../../top_operator/web/js/rivals.js';
import * as K from '../../top_operator/web/js/market.js';
import * as D from '../../top_operator/web/js/desk.js';
import * as S from '../../top_operator/web/js/season.js';
import * as Sim from '../../top_operator/web/js/sim.js';

const by = (g, s) => Object.values(g.C).find(c => c.s === s);
const boss = g => K.boss(g);

test('the rivalry list only names clubs that exist, and works both ways', () => {
  const ids = new Set([...data.clubs.map(c => c.id), ...data.abroad.map(c => '~' + c.id)]);
  for (const [a, b] of PAIRS) { assert.ok(ids.has(a), a); assert.ok(ids.has(b), b); assert.notEqual(a, b); assert.equal(feud(a, b), feud(b, a)); assert.ok(feud(a, b)); }
  assert.equal(new Set(PAIRS.map(p => p.slice(0, 2).sort().join('|'))).size, PAIRS.length);
  assert.equal(feud('liverpool', 'man united'), 2); assert.equal(feud('liverpool', 'brighton'), 0); assert.equal(feud('', 'liverpool'), 0); assert.equal(feud(null, undefined), 0);
});

test('other clubs never buy from a bitter rival, and rarely from a neighbour', () => {
  let bitter = 0, local = 0, n = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const d = start('brentford', seed);
    for (let k = 0; k < 4; k++) {
      for (const p of Object.values(d.P)) delete p.new;
      for (const x of K.aiMarket(d, 90)) { if (!x.from) continue; n++; const f = feud(by(d, x.from).id, by(d, x.to).id); bitter += f === 2; local += f === 1; }
    }
  }
  assert.ok(n > 600, `${n} transfers`); assert.equal(bitter, 0); assert.ok(local / n < 0.006, `${local} of ${n}`);
});

test('no bitter rival is ever a way in or out for your players', () => {
  const g = start('liverpool', 4); g.stage = 1;
  const utd = Sim.squad(g, 'man united'), mine = K.mine(g);
  for (const p of utd) { assert.equal(K.keen(g, p), 0); const r = K.bid(g, p.i, 90000); assert.equal(r.r, 'no'); assert.match(r.t, /Man U.* Liverpool/); }
  for (const p of mine) for (let i = 0; i < 40; i++) for (const c of K.buyers(g, p, 3)) assert.ok(feud('liverpool', c.id) < 2, c.s);
  const p = utd[0]; K.join(g, p, '', p.w, 0); K.join(g, mine[0], '', 1, 0);         // once a contract is up, he can go where he likes
  assert.notEqual(K.feudWith(g, p), 2);
});

test('a neighbour asks more, and selling to one costs you with the fans', () => {
  const g = start('leeds', 6), p = Sim.squad(g, 'hull').sort((a, b) => b.a - a.a)[0], q = { ...p, i: 'copy', c: 'hull' };
  assert.equal(feud('leeds', 'hull'), 1);
  const there = K.ask(g, p); g.me.club = 'brighton'; const other = K.ask(g, p); g.me.club = 'leeds';
  assert.ok(there > other * 1.2, `${there} against ${other}`); assert.ok(q);
  const drop = cid => { const h = start('leeds', 6); h.me.fans = 60; const x = K.mine(h).sort((a, b) => b.a - a.a)[4]; K.sell(h, x.i, cid, 5000, 0); return 60 - h.me.fans; };
  assert.ok(drop('hull') >= drop('brighton') + 4);
});

test('desk cards never pair rivals', () => {
  for (const club of ['liverpool', 'arsenal', 'newcastle', 'norwich', 'southampton', 'wimbledon']) for (let seed = 1; seed <= 3; seed++) {
    const g = start(club, seed), r = dice(seed), ok = id => assert.equal(feud(club, id), 0, `${club} ${id}`);
    for (let k = 0; k < 6; k++) {
      for (const c of g.cards) {
        if (c.type === 'bid') assert.ok(feud(club, c.d.c) < 2, c.d.c);
        if (c.type === 'poach' || c.type === 'loan') ok(c.d.c);
        if (c.type === 'want') for (const q of [c.d.a, c.d.b]) if (q) ok(q.c);
      }
      for (const t of ['poach', 'loan', 'bid', 'want']) for (let j = 0; j < 6; j++) { if (!boss(g)) break; const d = D.CARDS[t].make(g); if (!d) continue; if (t === 'bid') assert.ok(feud(club, d.c) < 2); else if (t !== 'want') ok(d.c); else for (const q of [d.a, d.b]) if (q) ok(q.c); }
      clear(g, careful.pick, r); if (!S.advance(g) || g.sacked || g.rev) break;
    }
  }
});

test('a manager who has left is not offered the job again', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const g = start(['norwich', 'liverpool', 'grimsby'][seed % 3], seed), gone = [];
    for (let k = 0; k < 4; k++) {
      const m = boss(g); gone.push(m.i); D.sackManager(g);
      const d = D.CARDS.hire.make(g); assert.ok(d.l.length >= 3);
      for (const i of gone) assert.ok(!d.l.includes(i), `${g.M[i].n} is back on the list`);
      D.appoint(g, g.M[d.l[0]]);
    }
  }
  const g = start('norwich', 3), m = boss(g); D.leave(g, m, ''); assert.ok(!D.CARDS.hire.make(g).l.includes(m.i));     // or if he walked out
  const h = start('norwich', 3), x = boss(h); D.leave(h, x, ''); delete x.was; assert.ok(!D.CARDS.hire.make(h).l.includes(x.i));       // or left before the game kept track
});

test('real managers without a club are not offered the club they have just left, or its bitterest rival', () => {
  const row = data.free.find(r => (r[4] || []).includes('liverpool'));
  assert.ok(row, 'somebody has left Liverpool');
  for (const club of ['liverpool', 'man united', 'everton']) for (let seed = 1; seed <= 12; seed++) {
    const g = start(club, seed), who = Object.values(g.M).find(m => m.n === row[0]);
    who.q = K.club(g).lvl; D.sackManager(g);
    assert.ok(!D.CARDS.hire.make(g).l.includes(who.i), `${row[0]} offered to ${club}`);
  }
});

test('other clubs do not take back a manager they have sacked', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const g = start('brentford', seed), r = dice(seed), had = {};
    for (let k = 0; k < 8; k++) {
      const before = Object.fromEntries(Object.values(g.C).map(c => [c.id, c.m]));
      clear(g, careful.pick, r); if (!S.advance(g) || g.sacked || g.rev) break;
      for (const c of Object.values(g.C)) if (c.tier && c.id !== 'brentford' && c.m !== before[c.id]) { (had[c.id] ||= new Set()).add(before[c.id]); assert.ok(!had[c.id].has(c.m), c.s); }
    }
  }
});
