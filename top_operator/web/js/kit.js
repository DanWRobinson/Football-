// Small things every card needs: who's writing, what things cost at this club, and how to follow a story up later.
import { chance } from './rng.js';
import { nice, money, surname } from './values.js';
import { club, boss, fx, stage } from './market.js';
import { anyone } from './names.js';

export const P = (g, id) => g.P[id];
const ROLE = { chief: 'Head of recruitment', phys: 'Head physio', acad: 'Academy manager', fin: 'Finance director', fan: 'Supporters’ trust', press: 'Local paper', asst: 'Assistant manager', agent: 'Agent', data: 'Head of analysis',
  grd: 'Head groundsman', kit: 'Kit manager', chef: 'Club chef', comm: 'Commercial manager', safe: 'Safety officer', wom: 'Women’s team manager' };
export const staffUp = (g, s) => { for (const k in ROLE) s[k] ||= anyone(g); return s; };                             // careers begun earlier get the new people too
export const mkStaff = g => staffUp(g, {});
export const who = (g, r) => ({ n: g.me.staff[r] || 'A colleague', r: ROLE[r] });
export const mgr = g => ({ n: boss(g).n, r: 'Manager' });
export const own = g => ({ n: g.me.oname, r: 'Owner' });
export const unit = g => g.me.grant0 / 100;                          // 1% of a normal season's budget at this club
export const cash = (g, pct) => nice(unit(g) * pct);
export const low1 = t => t[0].toLowerCase() + t.slice(1);
export const his = { GK: 'keeper', CB: 'centre-half', FB: 'full-back', MF: 'midfielder', WG: 'winger', ST: 'striker' };
export const AT = { GK: 'in goal', CB: 'at centre-back', FB: 'at full-back', MF: 'in midfield', WG: 'out wide', ST: 'up front' };
export const later = (g, k, o) => g.me.prom.push({ k, y: g.year, s: g.stage, ...o });
export const done = (t, chips = []) => ({ t, chips });
export const starts = (g, p) => { const n = g.L[club(g).tier].r; return n ? `He has started ${p.st} of ${n}.` : ''; };
export const pick2 = (key, arr) => arr[[...String(key)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % arr.length];   // same card, same words
export const abs = g => g.year * 9 + g.stage;                        // stages since the beginning of time
export const then = (g, t, n = 1, d = null) => (g.me.fol ||= []).push({ t, at: abs(g) + n, d });

// ---- a story told as data ----
// {£5} is 5% of a normal budget, {club} {boss} {Boss} are who you'd think, and anything else comes from the card's own facts.
const WORDS = { club: g => club(g).s, boss: g => (boss(g) ? surname(boss(g).n) : 'the manager'), Boss: g => (boss(g) ? surname(boss(g).n) : 'The manager') };
export const fill = (g, d, s) => (typeof s === 'function' ? s(g, d) : s).replace(/\{(£?)([\w.]+)\}/g, (_, c, k) => (c ? money(cash(g, +k)) : WORDS[k] ? WORDS[k](g) : d[k]));
const pay = (g, e) => fx(g, { ...e, cash: e.cash ? Math.sign(e.cash) * cash(g, Math.abs(e.cash)) : 0 });
// options: [label, hint, outcome, effects, also?] or, when it could go either way, [label, hint, [chance, outcome, effects, outcome, effects], also?]
// `also(g, d, won)` does anything the effects can't. from: a job from ROLE, 'own' for the owner, or [name, role].
export function tale(when, from, t, b, o, x = {}) {
  const days = when.split(' ').filter(Boolean);
  return { rest: 27, ...x,
    w: g => (days.includes(stage(g).k) && (!x.if || x.if(g)) ? x.w ?? 1 : 0),
    make: x.make || (() => ({})),
    view: (g, d) => ({ from: from === 'own' ? own(g) : typeof from === 'string' ? who(g, from) : { n: fill(g, d, from[0]), r: from[1] }, t: fill(g, d, t), b: fill(g, d, b),
      o: o.map(([l, h, , e, also]) => ({ l: fill(g, d, l), h: fill(g, d, h), x: (also && also.bar && also.bar(g, d)) || (typeof e === 'function' && e.bar && e.bar(g, d)) || '' })) }),
    act(g, d, i) {
      const [, , out, e, also] = o[i];
      if (!Array.isArray(out)) { const text = fill(g, d, out), chips = pay(g, e || {}); if (also) also(g, d, true); return done(text, chips); }
      const won = chance(g, out[0]), k = won ? 1 : 3, text = fill(g, d, out[k]), chips = pay(g, out[k + 1] || {}); if (e) e(g, d, won);
      return done(text, chips);
    } };
}
