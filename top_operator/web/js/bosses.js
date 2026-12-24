// Managers coming and going: who would take your job, what he'd cost, and what happens to the club he leaves.
import { chance } from './rng.js';
import { nice, money, surname } from './values.js';
import { squad, fit } from './sim.js';
import { makeManager, mgrWage } from './world.js';
import { feud, part, shun } from './rivals.js';
import { arrive, depart, career, total } from './record.js';
import { fx, club, boss, mine, say } from './market.js';

export const severance = (g, m) => nice(Math.min(mgrWage(m) * 52 * 0.3 * Math.max(1, m.yrs), g.me.grant0 * 0.3));
export const quality = (g, m) => { const d = m.q - club(g).lvl; return d > 4 ? 'A coup for a club your size' : d > 1 ? 'Well thought of' : d > -2 ? 'Solid at this level' : 'Has something to prove'; };
export const suits = (g, m) => mine(g).sort((a, b) => b.a - a.a).slice(0, 16).filter(p => fit(p, m) > 0).length;      // of your best 16

// ---- coming and going ----
export function go(g, m) { const id = m.c; if (!id) return; depart(g, m); part(g, m, id); if (g.C[id].m === m.i) g.C[id].m = ''; }
export function leave(g, m, to) {
  g.me.left = m.i; go(g, m);
  if (to) { const o = g.M[g.C[to].m]; if (o) go(g, o); arrive(g, m, to); }
}
export function appoint(g, m) {
  const c = club(g), old = boss(g); if (old) go(g, old);
  arrive(g, m, c.id); m.rel = 62; m.yrs = 3; m.since = g.year * 10 + g.stage; g.me.newm = g.year;
  for (const p of mine(g)) if (p.won) delete p.won;                 // clean slate for the players
  say(g, `${m.n} is appointed manager.`);
}
export function sackManager(g) {
  const m = boss(g), pay = severance(g, m), n = ++g.me.sacks;
  say(g, `${m.n} is sacked.`);
  leave(g, m, '');
  const chips = fx(g, { cash: -pay, conf: n === 1 ? 9 : n === 2 ? 0 : -8, fans: m.rel > 70 ? -4 : 3 });
  return { t: `${surname(m.n)} is gone by lunchtime.${n > 1 ? ' The owner has noticed that you keep needing new managers.' : ''}`, chips, next: 'hire' };
}
export function fill(g, c) {                                         // another club finds a manager
  const ps = squad(g, c.id), l = Object.values(g.M).filter(m => !m.c && Math.abs(m.q - c.lvl) < 8 && !shun(g, m, c.id));
  const score = new Map(l.map(m => [m, ps.reduce((s, p) => s + fit(p, m), 0)]));
  const m = l.sort((a, b) => score.get(b) - score.get(a))[0] || makeManager(g, c.lvl);
  arrive(g, m, c.id);
  return m;
}

// ---- would he come, and for how much: k is 0 no, 1 could be persuaded, 2 yes ----
export function willing(g, m) {
  const c = club(g), from = g.C[m.c], up = m.q - c.lvl, no = t => ({ k: 0, t });
  if (m.c === c.id) return no('He’s already your manager.');
  if (m.i === g.me.left || (m.was && m.was[c.id] !== undefined && g.year - m.was[c.id] < 5)) return no(`He’s managed ${c.s} already, and it ended.`);
  if (from && feud(m.c, c.id) === 2) return no(`He won’t leave ${from.s} for ${c.s}.`);
  if (shun(g, m, c.id)) return no('He’s only just left your rivals.');
  if (up >= 9) return no('You’d need to be a bigger club.');
  if (!from) return up > 5 ? { k: 1, t: 'He could do better, so he wants paying for it.' } : { k: 2, t: 'He’s out of work and would take the job.' };
  if (m.at !== undefined && Math.floor(m.at / 10) === g.year) return no(`He only took the ${from.s} job this season.`);
  const gap = c.lvl - from.lvl;
  return gap < -1 ? no(`He sees no reason to leave ${from.s}.`) : gap < 4 || up > 5 ? { k: 1, t: `He could be tempted away from ${from.s}, at a price.` } : { k: 2, t: `He’d leave ${from.s} for a club this size.` };
}
export const WILL = ['Not interested', 'Could be tempted', 'Would come'];
export function price(g, m) {                                        // compensation to his club, or a signing-on fee
  const { k } = willing(g, m), year = mgrWage(m) * 52;
  return m.c ? nice(Math.min(year * 0.6 * Math.max(1, m.yrs), g.me.grant0 * 0.4) * (k === 1 ? 1.4 : 1)) : k === 1 ? nice(Math.min(year * 0.5, g.me.grant0 * 0.12)) : 0;
}
export function shortlist(g, find = {}) {                            // the managers' market, filtered and in order
  const q = (find.q || '').trim().toLowerCase(), out = [];
  for (const m of Object.values(g.M)) {
    if (m.c === g.me.club || (q && !m.n.toLowerCase().includes(q)) || (find.st >= 0 && m.st !== find.st) || (find.free && m.c)) continue;
    const w = willing(g, m); if (!q && find.come && !w.k) continue;
    out.push({ m, w, fee: price(g, m), rec: total(career(g, m)), n: suits(g, m) });
  }
  const by = { best: (a, b) => b.m.q - a.m.q, rec: (a, b) => (b.rec.n > 9) - (a.rec.n > 9) || b.rec.d - a.rec.d, fit: (a, b) => b.n - a.n || b.m.q - a.m.q, fee: (a, b) => a.fee - b.fee || b.m.q - a.m.q }[find.by || 'best'];
  return out.sort(by);
}
const BUSY = ['poach', 'quits', 'sackq'];
export function blocked(g) {                                         // why you can't change managers right now
  if (g.rev || g.sacked) return 'Finish the season first.';
  return boss(g) && g.cards.some(c => !c.done && BUSY.includes(c.type)) ? 'Your manager’s future is already on your desk.' : '';
}
export const cost = (g, m) => price(g, m) + (boss(g) ? severance(g, boss(g)) : 0);
export function take(g, id) {                                        // hire him from the search, replacing whoever you have
  const m = g.M[id], why = blocked(g); if (!m) return { r: 'no', t: 'He’s no longer looking for work.' };
  const w = willing(g, m); if (why || !w.k) return { r: 'no', t: why || w.t };
  const fee = price(g, m), all = cost(g, m), from = g.C[m.c], old = boss(g);
  if (all > 0 && all > g.me.kitty) return { r: 'cant', t: `That costs ${money(all)} and the kitty is ${money(g.me.kitty)}.` };
  const both = old ? sackManager(g).chips : [];
  if (from) { go(g, m); const n = fill(g, from); say(g, `${m.n} leaves ${from.s}. ${n.n} takes over there.`); }
  appoint(g, m); both.push(...welcome(g, m, fee));
  const chips = both.reduce((l, c) => { const x = l.find(y => y[1] === c[1]); if (x) x[2] += c[2]; else l.push([...c]); return l; }, []);       // one figure for each
  const t = `${m.n} is your manager.${old ? ` ${surname(old.n)} has gone.` : ''}${fee ? ` It cost ${money(fee)}${from ? ` to get him out of ${from.s}` : ' to sign him'}.` : ''}`;
  for (const c of g.cards) if (c.type === 'hire' && !c.done) Object.assign(c, { done: 1, v: { from: { n: '', r: '' }, t: 'You need a manager', b: '' }, pick: 'Found one yourself', res: t, chips });
  return { r: 'yes', t, chips };
}
export const welcome = (g, m, fee) => { const d = m.q - club(g).lvl; return fx(g, { cash: -fee, fans: d > 2 ? 5 : d < -3 ? -4 : 1 }); };
export function sackings(g, news, rows) {                            // other clubs lose patience too. rows: [[club, tier, places below where he should be], ...]
  for (const [c, t, short] of rows) {
    if (c.id === g.me.club || short < 7 || !chance(g, 0.16)) continue;
    const old = g.M[c.m]; if (old) go(g, old);
    const m = fill(g, c);
    if (t === club(g).tier && old) news.push(`${c.s} sack ${old.n}. ${m.n} takes over.`);
  }
}
