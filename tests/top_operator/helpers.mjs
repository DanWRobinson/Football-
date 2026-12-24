import fs from 'node:fs';
import { newGame } from '../../top_operator/web/js/world.js';
import * as S from '../../top_operator/web/js/season.js';
import * as D from '../../top_operator/web/js/desk.js';
import * as K from '../../top_operator/web/js/market.js';

export const data = JSON.parse(fs.readFileSync(new URL('../../top_operator/data/world.json', import.meta.url), 'utf8'));
export function start(club = 'norwich', seed = 7) { const g = newGame(data, club, seed); S.takeJob(g, club); return g; }
let salt = 1;
export const dice = (s = 1) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
// Bots answer every card, then move on. `pickOpt(g, card, view, rnd)` returns an option index.
export function clear(g, pickOpt, rnd) {
  for (let n = 0; n < 60; n++) {
    for (const x of g.cards) D.look(g, x);                             // the screen draws every card, not just the next one
    const c = g.cards.find(x => !x.done);
    if (!c) return;
    const v = D.look(g, c), ok = v.o.map((o, i) => i).filter(i => !v.o[i].x);
    if (!ok.length) throw new Error(`card ${c.type} has no option you can take`);
    let i = pickOpt(g, c, v, rnd); if (!ok.includes(i)) i = ok[Math.floor(rnd() * ok.length)];
    const r = D.choose(g, c.id, i);
    if (r && r.again) { const j = ok[ok.length - 1]; const r2 = D.choose(g, c.id, j); if (r2 && r2.again) throw new Error(`card ${c.type}: last option refused: ${r2.t}`); }
  }
  throw new Error('cards never ran out');
}
export function season(g, bot, rnd, onStage = () => {}) {
  for (let n = 0; n < 12; n++) {
    if (bot.act) bot.act(g, rnd);
    clear(g, bot.pick, rnd);
    onStage(g);
    if (!S.advance(g)) throw new Error('could not advance');
    if (g.sacked || g.rev) return;
  }
  throw new Error('season never ended');
}
export const random = { pick: (g, c, v, r) => Math.floor(r() * v.o.length) };
// Careful: backs the manager when affordable, sells at a good price, renews, plugs gaps with fits.
export const careful = {
  pick(g, c, v) {
    const i = k => v.o.findIndex(o => o.k === k && !o.x);
    if (c.type === 'want') { const over = o => /Breaks/.test(o.h); return i('a') >= 0 && !over(v.o[i('a')]) ? i('a') : i('b') >= 0 ? i('b') : v.o.length - 1; }
    if (c.type === 'bid') { const p = g.P[c.d.id]; return K.rank(g, p) > 7 || p.age > 28 ? 0 : 1; }
    if (c.type === 'hire') { const n = v.o.map(o => +o.h.match(/Suits (\d+)/)[1] + (/coup|Well/.test(o.h) ? 3 : 0)); return n.indexOf(Math.max(...n)); }
    return { renew: 0, sackq: 0, warn: 0, broke: 0, bench: 2, setpiece: 0, loan: 0, poach: 1, quits: 0, mouth: 1, forum: 1, friend: 1 }[c.type] ?? 1;
  },
  act(g) {
    if (!K.isOpen(g) || !K.boss(g)) return;
    for (let k = 0; k < 3; k++) {
      const nd = D.needs(g)[0], lvl = K.level(g);
      const l = Object.values(g.P).filter(p => p.pos === nd.pos && p.c !== g.me.club && p.age < 29 && K.keen(g, p) === 2 && K.opinion(g, p).ok === 2 && K.view(g, p).mid > lvl - 1)
        .map(p => [p, K.ask(g, p), K.wants(g, p, 4)]).filter(([p, f, w]) => !K.afford(g, f, false, w) && f / 3 < g.me.kitty * 0.6 && K.bill(g) + w <= g.me.cap && K.signOn(g, p) < g.me.kitty * 0.5).sort((a, b) => K.view(g, b[0]).mid - K.view(g, a[0]).mid);
      if (!l.length) return;
      const [p, f, w] = l[0];
      if (p.c) { const r = K.bid(g, p.i, f); if (r.r !== 'yes') continue; }
      K.sign(g, p.i, f, false, 4, w);
    }
  } };
// Reckless: spends everything on whoever is best, never mind the fit, the wages or next year.
export const reckless = {
  pick(g, c, v, r) { return { renew: 3, warn: 2, bid: 2, sackq: 1, tickets: 2, forum: 0, broke: 0 }[c.type] ?? (c.type === 'want' ? v.o.length - 1 : Math.floor(r() * v.o.length)); },
  act(g) {
    if (!K.isOpen(g)) return;
    const l = Object.values(g.P).filter(p => p.c !== g.me.club && p.age > 28 && K.keen(g, p)).map(p => [p, K.ask(g, p), K.wants(g, p, 4)]).filter(([p, f, w]) => !K.afford(g, f, false, w)).sort((a, b) => b[0].a - a[0].a);
    for (const [p, f, w] of l.slice(0, 2)) K.sign(g, p.i, f, false, 4, w);
  } };
