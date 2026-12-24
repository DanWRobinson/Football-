// Who did what, and for whom. There are thousands of people, so a season is one short row; career() turns rows into words.
// player:  [year, club, games, goals]            and for yours   [..., assists, average mark x 100]. Games of -1: out on loan there.
// manager: [year, club, division, games, points, usual points, place, notes]
import { table, ROUNDS } from './sim.js';
import { clamp } from './rng.js';

const LEFT = 1, TITLE = 2, UP = 4, DOWN = 8, YOURS = 16, CUP = 32, Y0 = 2000;
const IDS = new WeakMap();
function ids(g) { let x = IDS.get(g.C); if (!x) { const l = Object.keys(g.C); IDS.set(g.C, x = { l, at: new Map(l.map((id, i) => [id, i])) }); } return x; }
const ci = (g, id) => ids(g).at.get(id) ?? -1, cid = (g, i) => ids(g).l[i];
const yours = h => (h.length > 7 ? !!(h[7] & YOURS) : h.length === 6);

// ---- players ----
export function bank(g, p) {                                         // write down what he has done here since his last row
  const y = g.year - Y0, s = g.me && p.c === g.me.club ? p.se : null, c = ci(g, p.c);
  const had = (p.h || []).filter(h => h[0] === y && h[2] > 0), n = (p.ap || 0) - had.reduce((a, h) => a + h[2], 0) - (s ? s.n : 0), gl = (p.g || 0) - had.reduce((a, h) => a + h[3], 0) - (s ? s.g : 0);
  if (n > 0) (p.h ||= []).push([y, c, n, Math.max(0, gl)]);
  if (s && s.n) (p.h ||= []).push([y, c, s.n, s.g, s.a, Math.round(s.r / s.n * 100)]);
  if (p.loan && g.C[p.loan]) (p.h ||= []).push([y, ci(g, p.loan), -1, 0]);
}
export function keep(g, x) {                                         // someone is leaving the game: remember him if he was yours
  if ((x.h || []).some(yours)) (g.past ||= {})[x.i] = { i: x.i, n: x.n, pos: x.pos, h: x.h };
}

// ---- managers ----
const tierOf = (g, id) => g.L.findIndex(L => L && L.ids.includes(id));
const tally = (g, id) => { const t = tierOf(g, id); return (t > 0 && g.L[t].v && g.L[t].v[id]) || [0, 0, 0]; };
export function now(g, m) {                                          // his season so far at this club
  const v = m && m.c ? tally(g, m.c) : [0, 0, 0], s = (m && m.s0) || [0, 0, 0], n = v[0] - s[0], pts = v[1] - s[1], xp = v[2] - s[2];
  return { n, pts, xp, d: pts - xp };
}
export function settleUp(g, m, notes = 0) {                          // write down his spell so far, and start a new count
  const t = tierOf(g, m.c), x = now(g, m); if (t < 1 || x.n < 1) return;
  const pos = table(g, t).findIndex(r => r.id === m.c) + 1, c = g.C[m.c], end = !(notes & LEFT) && g.L[t].r >= ROUNDS[t];
  if (g.me && g.me.club === m.c) notes |= YOURS;
  if (end) notes |= (pos === 1 ? TITLE : 0) | (c.tier < t ? UP : 0) | (c.tier > t ? DOWN : 0) | (g.cup.winner === m.c ? CUP : 0);
  (m.h ||= []).push([g.year - Y0, ci(g, m.c), t, x.n, x.pts, Math.round(x.xp * 10) / 10, pos, notes]);
  m.s0 = tally(g, m.c).slice();
  if (x.n >= 12) m.q = clamp(m.q + clamp(x.d * 0.1, -1.5, 1.5), 38, 92);            // results move his standing, slowly
}
export function depart(g, m) { settleUp(g, m, g.L[1].r >= ROUNDS[1] ? 0 : LEFT); m.c = ''; delete m.s0; }
export function arrive(g, m, id) { m.c = id; g.C[id].m = m.i; m.at = g.year * 10 + g.stage; m.s0 = tally(g, id).slice(); m.idle = 0; }
export function closeBooks(g) {                                      // the season is over: everybody gets their row
  for (const m of Object.values(g.M)) {
    if (!m.c) continue;
    settleUp(g, m); delete m.s0;
  }
  for (const id in g.P) bank(g, g.P[id]);
}
export function bestBoss(g, tier) {                                   // the manager who did most with what he had
  const l = Object.values(g.M).filter(m => m.c && tierOf(g, m.c) === tier).map(m => ({ m, ...now(g, m) })).filter(x => x.n >= ROUNDS[tier] / 2);
  return l.sort((a, b) => b.d - a.d)[0] || null;
}

// How far from usual that is. One season of plain luck can be worth eight points or so, and the words allow for it.
export function gauge({ n, d }) {
  if (n < 4) return { k: 0, t: 'Too early to say' };
  const z = d / (1.25 * Math.sqrt(n)), k = z > 1.1 ? 2 : z > 0.45 ? 1 : z < -1.1 ? -2 : z < -0.45 ? -1 : 0;
  return { k, t: ['Well below what he should get', 'Underperforming', 'About what you’d expect', 'Overperforming', 'Well above what he should get'][k + 2] };
}

// ---- reading it back, newest first ----
export function career(g, x) {
  const out = [], boss = !x.pos, live = [];
  if (boss && x.c) { const s = now(g, x); if (s.n > 0) live.push([g.year - Y0, ci(g, x.c), tierOf(g, x.c), s.n, s.pts, s.xp, table(g, tierOf(g, x.c)).findIndex(r => r.id === x.c) + 1, (g.me.club === x.c ? YOURS : 0), 1]); }
  if (!boss && g.P[x.i]) { const t = { ...x, h: (x.h || []).slice() }, k = t.h.length; bank(g, t); live.push(...t.h.slice(k).map(h => Object.assign(h, { live: 1 }))); }
  for (const h of [...(x.h || []), ...live]) {
    const club = cid(g, h[1]), last = out.at(-1), y = h[0] + Y0, me = yours(h);
    const same = last && last.y === y && last.club === club;
    if (boss) {
      const e = same ? last : { y, club, tier: h[2], n: 0, pts: 0, xp: 0, me: false, mn: 0, mp: 0, mx: 0 }; if (!same) out.push(e);
      e.n += h[3]; e.pts += h[4]; e.xp += h[5]; e.pos = h[6]; e.live = !!h[8]; if (me) { e.me = true; e.mn += h[3]; e.mp += h[4]; e.mx += h[5]; }
      Object.assign(e, { d: e.pts - e.xp, left: !!(h[7] & LEFT), title: !!(h[7] & TITLE), up: !!(h[7] & UP), down: !!(h[7] & DOWN), cup: !!(h[7] & CUP) });
    } else if (h[2] < 0) out.push({ y, club, n: 0, g: 0, loan: true });
    else {
      const e = same && !last.loan ? last : { y, club, n: 0, g: 0, a: null, avg: 0, me: false, mn: 0, mg: 0 }; if (e !== last) out.push(e);
      e.n += h[2]; e.g += h[3]; e.live = !!h.live; if (me) { e.me = true; e.a = (e.a || 0) + h[4]; e.avg = (e.avg * e.mn + h[5] / 100 * h[2]) / (e.mn + h[2]); e.mn += h[2]; e.mg += h[3]; }
    }
  }
  return out.reverse();
}
export function total(l) { return l.reduce((s, x) => ({ n: s.n + x.n, pts: s.pts + x.pts, xp: s.xp + x.xp, d: s.d + x.pts - x.xp }), { n: 0, pts: 0, xp: 0, d: 0 }); }
const people = (g, now_) => [...now_, ...Object.values(g.past || {})];
export function alumni(g) {                                          // everyone who has played for you
  return people(g, Object.values(g.P)).filter(p => p.pos && ((p.h || []).some(yours) || (p.c === g.me.club && p.se && p.se.n))).map(p => {
    const l = career(g, p).filter(x => x.me), n = l.reduce((s, x) => s + x.mn, 0);
    return { id: p.i, name: p.n, pos: p.pos, n, g: l.reduce((s, x) => s + x.mg, 0), a: l.reduce((s, x) => s + x.a, 0), avg: l.reduce((s, x) => s + x.avg * x.mn, 0) / n, from: l.at(-1).y, to: l[0].y, clubs: [...new Set(l.map(x => x.club))], here: !!g.P[p.i] && p.c === g.me.club, gone: !g.P[p.i] };
  });
}
export function bosses(g) {                                          // and everyone who has managed for you, latest first
  const me = g.M[g.C[g.me.club].m];
  return people(g, Object.values(g.M)).filter(m => !m.pos && (m === me || (m.h || []).some(yours))).map(m => {
    const l = career(g, m).filter(x => x.me), n = l.reduce((s, x) => s + x.mn, 0), pts = l.reduce((s, x) => s + x.mp, 0), xp = l.reduce((s, x) => s + x.mx, 0);
    return { id: m.i, name: m.n, n, pts, xp, d: pts - xp, from: l.length ? l.at(-1).y : g.year, to: l.length ? l[0].y : g.year, clubs: [...new Set(l.map(x => x.club))], here: m === me, gone: !g.M[m.i], at: m === me ? 1e9 : m.at || 0 };
  }).sort((a, b) => b.here - a.here || b.to - a.to || b.at - a.at);
}
