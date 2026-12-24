// How the season is going: results against what they deserved, each part of the team, and each player.
// Everything here only reads the game. The numbers are gathered match by match in sim.js.
import { surname, ord } from './values.js';
import { table, strength, squad, worth, ROUNDS } from './sim.js';
import { club, mine, STAGES } from './market.js';

const sum = l => l.reduce((a, b) => a + b, 0);
export const avg = p => (p.se && p.se.n ? p.se.r / p.se.n : 0);
export const since = k => STAGES[Math.max(0, k - 1)].d;              // when a stretch of the season began

export const tier = g => (g.rev ? g.rev.tier : club(g).tier);        // clubs have already moved up or down by the summer review
export const from = g => (g.me.sea && g.me.sea.r0 ? STAGES[g.me.sea.from].d : '');   // when the count began, if not at the start

export function players(g) {                                         // your squad's season, best average first
  return mine(g).map(p => {
    const s = p.se || { n: 0, g: 0, a: 0, cs: 0, fm: [] }, now = s.fm.at(-1), old = s.fm.slice(0, -1), m = sum(old.map(x => x[1]));
    const last = now && now[0] === g.stage ? now[2] : null, before = m >= 3 ? sum(old.map(x => x[1] * x[2])) / m : null;
    return { p, n: s.n, g: s.g, a: s.a, cs: s.cs, avg: avg(p), last, d: last !== null && before !== null && now[1] >= 2 ? last - before : 0, fm: s.fm };
  }).sort((a, b) => (b.n >= 3) - (a.n >= 3) || b.avg - a.avg);
}
export const regulars = g => { const n = g.me.sea ? g.me.sea.n : 0; return players(g).filter(x => x.n >= Math.max(3, n * 0.3)); };

const UNITS = [['GK', 'Goalkeeper', ['GK']], ['DEF', 'Defence', ['CB', 'FB']], ['MID', 'Midfield', ['MF']], ['ATT', 'Attack', ['WG', 'ST']]];
export function units(g) {                                           // each part of the team against the rest of the division
  const ids = g.L[tier(g)].ids, me = club(g).id, val = {};
  for (const id of ids) {
    const c = g.C[id], m = g.M[c.m] || null, xi = strength(g, c, squad(g, id)).xi;
    val[id] = UNITS.map(([, , slots]) => { const l = xi.filter(x => slots.includes(x[1])); return l.length ? sum(l.map(([p, s]) => worth(p, s, m))) / l.length : 0; });
  }
  return UNITS.map(([k, n, slots], i) => {
    const l = mine(g).filter(p => slots.includes(p.pos) && p.se), t = sum(l.map(p => p.se.n));
    return { k, n, rank: 1 + ids.filter(id => val[id][i] > val[me][i]).length, of: ids.length, avg: t ? sum(l.map(p => p.se.r)) / t : 0 };
  });
}
export function goals(g) {                                           // where you stand for goals scored and conceded
  const T = table(g, tier(g)), me = T.find(x => x.id === club(g).id).r;
  return { more: T.filter(x => x.r[4] > me[4]).length, fewer: T.filter(x => x.r[4] < me[4]).length, tighter: T.filter(x => x.r[5] < me[5]).length, leakier: T.filter(x => x.r[5] > me[5]).length, of: T.length };
}

const clubs = (n, verb) => (n === 0 ? `nobody has ${verb}` : n === 1 ? `only one club has ${verb}` : `only ${n} clubs have ${verb}`);
export function verdict(g) {                                         // up to five plain statements, most important first
  const s = g.me.sea, out = [];
  if (!s || s.n < 3) return out;
  const r = goals(g), few = r.of * 0.2, d = Math.round(s.pts - s.xp), P = d => `${d} point${d === 1 ? '' : 's'}`;
  out.push(`${P(s.pts)} from ${s.n} games${Math.abs(d) < 3 ? ', about what this squad should have.' : d > 0 ? `, ${d} more than this squad should have. Some of that is luck.` : `, ${-d} fewer than this squad should have. Some of that is bad luck.`}`);
  const gap = s.f - s.xf, leak = s.x - s.xx, big = v => Math.max(4, v * 0.18);
  if (r.fewer <= few) out.push(`Goals are the problem: ${clubs(r.fewer, 'scored fewer')}. ${gap < -3 ? 'The chances are there, but they aren’t being taken.' : 'They aren’t making enough chances.'}`);
  else if (Math.abs(gap) > big(s.xf)) out.push(gap > 0 ? `They’ve scored ${s.f} from chances worth about ${Math.round(s.xf)}. That rarely lasts.` : `They’ve scored only ${s.f} from chances worth about ${Math.round(s.xf)}. That usually improves.`);
  else if (r.more <= few) out.push(`Scoring isn’t a worry: ${clubs(r.more, 'scored more')}.`);
  if (r.leakier <= few) out.push(`They let in too many: ${clubs(r.leakier, 'conceded more')}.${leak > big(s.xx) ? ' Some of that is bad luck.' : ''}`);
  else if (Math.abs(leak) > big(s.xx)) out.push(leak < 0 ? `They’ve conceded only ${s.x} from chances worth about ${Math.round(s.xx)}. That rarely lasts.` : `They’ve conceded ${s.x} from chances worth about ${Math.round(s.xx)}. That’s worse than they deserve.`);
  else if (r.tighter <= few) out.push(`They’re hard to score against: ${clubs(r.tighter, 'conceded fewer')}.`);
  const ppg = ([w, d, l]) => (w * 3 + d) / Math.max(1, w + d + l), h = ppg(s.home), a = ppg(s.away);
  if (sum(s.home) >= 5 && sum(s.away) >= 5 && Math.abs(h - a) > 1.1) out.push(h > a ? `They’re a different team away from home: ${P(s.away[0] * 3 + s.away[1])} from ${sum(s.away)} games.` : `Oddly, they’re better away. At home they have ${P(s.home[0] * 3 + s.home[1])} from ${sum(s.home)} games.`);
  const now = s.st.at(-1), m = s.n - now.n;
  if (now.n >= 4 && m >= 4) { const t = now.pts / now.n - (s.pts - now.pts) / m; if (Math.abs(t) > 0.6) out.push(`${t > 0 ? 'Results are improving' : 'Results have dropped off'}: ${P(now.pts)} from the last ${now.n} games.`); }
  const u = units(g).sort((x, y) => y.rank - x.rank)[0];
  if (u.rank > u.of * 0.55) out.push(`${u.k === 'GK' ? 'Goalkeeper' : u.n} is where you’re weakest: ${ord(u.rank)} of ${u.of} in the division.`);
  return out.slice(0, 5);
}

const HOW = x => (x >= 7.1 ? 'He’s having a very good season.' : x >= 6.8 ? 'He’s doing well.' : x >= 6.45 ? 'He’s doing his job.' : x >= 6.2 ? 'He’s been below par.' : 'He’s struggling.');
export function note(g, p) {                                         // one player's season in a sentence or two
  const s = g.me.sea, n = p.se ? p.se.n : 0;
  if (!s || !s.n) return '';
  if (!n) return `He hasn’t started a game since ${from(g) || 'the season began'}.`;
  if (n < 3) return `He’s only started ${n === 1 ? 'once' : 'twice'}, so it’s too early to judge him.`;
  const l = regulars(g), i = l.findIndex(x => x.p === p), me = players(g).find(x => x.p === p);
  const rank = i === 0 ? ' Nobody in your team has a better average.' : i > 0 && i < 3 ? ' Only ' + (i === 1 ? 'one regular has' : 'two regulars have') + ' a better average.' : i > 7 && i === l.length - 1 ? ' No regular has a lower average.' : '';
  const trend = me.d > 0.35 ? ` He’s been better since ${since(g.stage)}.` : me.d < -0.35 ? ` He’s dipped since ${since(g.stage)}.` : '';
  return HOW(me.avg) + rank + trend;
}
export function best(g) { const s = g.me.sea; return s && s.n ? players(g).find(x => x.n >= s.n * 0.4) || null : null; }
export function scorers(g, t, n = 8) {                               // the division's leading scorers
  return g.L[t].ids.flatMap(id => squad(g, id)).filter(p => p.g > 0).sort((a, b) => b.g - a.g || a.ap - b.ap).slice(0, n);
}
export const rounds = g => ROUNDS[tier(g)];
