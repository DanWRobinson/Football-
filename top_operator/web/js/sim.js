// Matches, tables, promotion and the cup. Teams are always picked by the manager, never by you.
import { rnd, norm, poisson, weighted, clamp, shuffle, chance } from './rng.js';
import { STYLE, FORM } from './values.js';

export const K = 0.035;                       // log goals per level; must match GOALS_PER_LEVEL in clubs.py
const MU = Math.log(1.2), HOME = 0.2;
export const ROUNDS = [0, 38, 46, 46, 46, 46];
export const DIV = ['Overseas', 'Premier League', 'Championship', 'League One', 'League Two', 'National League'];
// automatic places, play-off places, relegation places
export const RULES = [null, { up: 0, po: [], down: 3 }, { up: 2, po: [3, 8], down: 3 }, { up: 2, po: [3, 6], down: 4 },
  { up: 3, po: [4, 7], down: 2 }, { up: 1, po: [2, 7], down: 0 }];

// Who plays where, kept in step by move(), so nobody has to search 4,000 players for a squad.
const INDEX = new WeakMap();
function index(g) {
  let ix = INDEX.get(g);
  if (!ix) {
    ix = { '': [] };
    for (const id in g.C) ix[id] = [];
    for (const id in g.P) (ix[g.P[id].c] ||= []).push(g.P[id]);
    INDEX.set(g, ix);
  }
  return ix;
}
// The only way a player changes club. cid null removes him from the game.
export function move(g, p, cid) {
  const ix = index(g), l = ix[p.c], i = l ? l.indexOf(p) : -1;
  if (i >= 0) l.splice(i, 1);
  if (cid === null) { delete g.P[p.i]; return; }
  p.c = cid; g.P[p.i] = p; (ix[cid] ||= []).push(p);
}
export const squad = (g, cid) => (index(g)[cid] || []).slice();
export const squads = g => Object.fromEntries(Object.entries(index(g)).map(([k, v]) => [k, v.slice()]));

// How many of the manager's two wanted traits a player has: 2 ideal, 1 fine, 0 poor. Keepers suit anyone.
export const fit = (p, m) => (p.pos === 'GK' || !m ? 1 : STYLE[m.st].t.filter(t => p.t.includes(t)).length);
const FITFX = [-3, 0, 2];
const COVER = { CB: { FB: 6, MF: 7 }, FB: { CB: 6, WG: 6, MF: 7 }, MF: { WG: 5, FB: 8, CB: 7 }, WG: { ST: 5, MF: 5, FB: 7 }, ST: { WG: 5, MF: 9 }, GK: {} };
const cover = (pos, slot) => (pos === slot ? 0 : COVER[slot][pos] ?? (slot === 'GK' || pos === 'GK' ? 40 : 15));

// What the player is actually worth to this team on the pitch.
export const worth = (p, slot, m) => p.a - cover(p.pos, slot) + FITFX[fit(p, m)];
// What the manager thinks when picking the team: he is harder on a poor fit, and on signings forced on him.
export function eye(p, slot, m) {
  const f = fit(p, m);
  return worth(p, slot, m) + (f === 0 ? -3.5 : f === 2 ? 1 : 0) + (p.won === 1 ? 1.5 : p.won === -1 ? -2.5 : 0)
    + (p.age <= 21 && m ? (m.y - 0.5) * 5 : 0);
}

const SLOTS = ['GK', 'CB', 'FB', 'MF', 'WG', 'ST'];
export function pickXI(players, m, lvl, jitter = null) {
  const free = players.filter(p => !p.inj && !p.loan), need = { ...FORM[m ? m.f : 0].s }, xi = [];
  const score = new Map();
  const sc = (p, s) => {
    const k = p.i + s;
    if (!score.has(k)) score.set(k, eye(p, s, m) + (jitter ? jitter() : 0));
    return score.get(k);
  };
  const used = new Set();
  for (const natural of [true, false]) {
    for (const s of SLOTS) {
      while (need[s] > 0) {
        let best = null, bs = natural ? lvl - 14 : lvl - 22;         // below this he looks elsewhere
        for (const p of free) {
          if (used.has(p.i) || (natural && p.pos !== s)) continue;
          const v = sc(p, s);
          if (v > bs) { bs = v; best = p; }
        }
        if (!best) break;
        used.add(best.i); need[s]--; xi.push([best, s]);
      }
    }
  }
  const kids = SLOTS.reduce((n, s) => n + need[s], 0);               // empty shirts go to the youth team
  const bench = free.filter(p => !used.has(p.i)).sort((a, b) => sc(b, b.pos) - sc(a, a.pos)).slice(0, 7);
  return { xi, bench, kids };
}
export function strength(g, c, players, jitter = null) {
  const m = g.M[c.m] || null, t = pickXI(players, m, c.lvl, jitter);
  const mean = (t.xi.reduce((s, [p, slot]) => s + worth(p, slot, m), 0) + t.kids * (c.lvl - 16)) / 11;
  const bench = Array.from({ length: 7 }, (_, i) => (t.bench[i] ? t.bench[i].a + FITFX[fit(t.bench[i], m)] : c.lvl - 14));
  let s = 0.9 * mean + 0.1 * (bench.reduce((a, b) => a + b, 0) / 7 + 5);
  s += m ? clamp((m.q - c.lvl) / 4, -2.5, 2.5) : -1.5;
  if (g.me && g.me.club === c.id) s += meFx(g, players);
  return { s, ...t };
}
// What the same players would be worth under an average manager: best keeper, best ten others, then the bench. Everyone is measured against this.
export function plain(c, players) {
  const l = players.filter(p => !p.inj && !p.loan).sort((a, b) => b.a - a.a), gk = l.find(p => p.pos === 'GK'), out = l.filter(p => p.pos !== 'GK'), low = c.lvl - 16;
  let s = gk ? gk.a : low, b = 0;
  for (let i = 0; i < 10; i++) s += out[i] ? out[i].a : low;
  for (let i = 10; i < 17; i++) b += out[i] ? out[i].a : c.lvl - 14;
  return 0.9 * s / 11 + 0.1 * (b / 7 + 5);
}
export function mood(players) {
  const top = players.filter(p => p.age > 20).sort((a, b) => b.a - a.a).slice(0, 18);
  return top.length ? top.reduce((s, p) => s + p.m, 0) / top.length : 50;
}
export const meFx = (g, players) => clamp((mood(players) - 55) / 14, -1.8, 1.5) + (g.me.boost || 0);

const pairs = (n, r) => {                                            // circle method; second half reversed
  const half = r >= n - 1, k = r % (n - 1), out = [];
  for (let i = 0; i < n / 2; i++) {
    const a = i === 0 ? n - 1 : (k + i) % (n - 1), b = i === 0 ? k : (k - i + n - 1) % (n - 1);
    const flip = (i === 0 ? k % 2 === 0 : i % 2 === 0) !== half;
    out.push(flip ? [b, a] : [a, b]);
  }
  return out;
};
export function newLeagues(g) {
  g.L = [null];
  for (let t = 1; t <= 5; t++) {
    const ids = shuffle(g, Object.values(g.C).filter(c => c.tier === t).map(c => c.id));
    g.L.push({ ids, r: 0, tab: Object.fromEntries(ids.map(i => [i, [0, 0, 0, 0, 0, 0]])) });      // P W D L F A
  }
}
export const pts = r => r[1] * 3 + r[2];
export function table(g, tier) {
  const L = g.L[tier];
  return L.ids.map(id => ({ id, r: L.tab[id], pts: pts(L.tab[id]), gd: L.tab[id][4] - L.tab[id][5] }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.r[4] - a.r[4] || g.C[b.id].lvl - g.C[a.id].lvl);
}
export const posOf = (g, id) => { const c = g.C[id]; return c.tier ? table(g, c.tier).findIndex(x => x.id === id) + 1 : 0; };

const lam = (sh, sa, neutral) => [Math.exp(MU + (neutral ? HOME / 2 : HOME) + K * (sh - sa)), Math.exp(MU + (neutral ? HOME / 2 : 0) + K * (sa - sh))];
function xPts(lh, la) {
  const pm = l => { const o = [Math.exp(-l)]; for (let i = 1; i < 9; i++) o.push(o[i - 1] * l / i); return o; };
  const H = pm(lh), A = pm(la);
  let w = 0, d = 0;
  H.forEach((x, i) => A.forEach((y, j) => { if (i > j) w += x * y; else if (i === j) d += x * y; }));
  return [3 * w + d, 3 * (1 - w - d) + d];
}
const GOALW = { ST: 10, WG: 6, MF: 3, FB: 1, CB: 1.3, GK: 0 };
const scorer = (g, xi, base) => (xi.length ? weighted(g, xi, ([p, s]) => (GOALW[s] || 0.01) * Math.exp((p.a - base) * 0.07))[0] : null);

const ASSISTW = { WG: 8, MF: 5, FB: 4, ST: 4, CB: 1, GK: 0.1 };
const helper = (g, xi, by) => { const l = xi.filter(x => x[0] !== by); return l.length && chance(g, 0.74) ? weighted(g, l, ([p, s]) => ASSISTW[s] * Math.exp((p.a - by.a) * 0.03))[0] : null; };

// A player's mark out of 10 for one match: how good he is next to this opponent, the result, his own part in it, and the day.
function mark(g, p, slot, m, opp, f, x, goals, assists) {
  const back = slot === 'GK' || slot === 'CB' || slot === 'FB';
  return clamp(6.45 + (worth(p, slot, m) - opp) * 0.045 + clamp(f - x, -3, 3) * 0.13 + goals * 0.75 + assists * 0.45
    + (back ? (slot === 'FB' ? 0 : 0.15) + (x === 0 ? 0.35 : 0.1 - x * 0.12) : f === 0 ? -0.15 : 0) + norm(g, 0, 0.5), 3, 10);
}
// Your season so far. n w d l f x match the table; x-things (xp, xf, xx) are what the chances were worth; run is your place after each game,
// r0 the games already played and from the stage it was when the count began.
export const newSeason = (r0 = 0, from = 0) => ({ n: 0, w: 0, d: 0, l: 0, f: 0, x: 0, pts: 0, xp: 0, xf: 0, xx: 0, home: [0, 0, 0], away: [0, 0, 0], run: [], r0, from, st: [] });

// Play every division up to `frac` of the season. Returns what happened to your club on the way.
export function playTo(g, frac) {
  const all = squads(g), str = {}, base = {}, mine = g.me && g.me.club, rep = { games: [], xp: 0, pts: 0 };
  for (const id in g.C) if (g.C[id].tier) { str[id] = strength(g, g.C[id], all[id]); base[id] = plain(g.C[id], all[id]); }
  const starts = {}, tally = {}, day = new Map();
  const sea = mine ? (g.me.sea ||= newSeason(g.L[g.C[mine].tier].r, g.stage - 1)) : null, was = sea && { ...sea };
  for (let t = 1; t <= 5; t++) {
    const L = g.L[t], to = Math.round(ROUNDS[t] * frac), n0 = L.r, V = L.v ||= {};      // v: games, points, points such a squad usually gets
    for (; L.r < to; L.r++) {
      for (const [hi, ai] of pairs(L.ids.length, L.r)) {
        const h = L.ids[hi], a = L.ids[ai], me = h === mine ? 0 : a === mine ? 1 : -1;
        let line = null, sh = str[h].s, sa = str[a].s;
        if (me >= 0) {                                               // your side is picked afresh each match
          line = strength(g, g.C[mine], all[mine], () => norm(g, 0, 1.6));
          if (me) sa = line.s; else sh = line.s;
          for (const [p] of line.xi) starts[p.i] = (starts[p.i] || 0) + 1;
        }
        const [l0, l1] = lam(sh, sa), c0 = l0 * Math.exp(norm(g, 0, 0.1)), c1 = l1 * Math.exp(norm(g, 0, 0.1)), hg = poisson(g, c0), ag = poisson(g, c1);
        const due = xPts(...lam(base[h], base[a]));
        for (const [id, f, x, e] of [[h, hg, ag, due[0]], [a, ag, hg, due[1]]]) {
          const r = L.tab[id], v = V[id] ||= [0, 0, 0];
          v[0]++; v[1] += f > x ? 3 : f === x ? 1 : 0; v[2] += e;
          r[0]++; r[f > x ? 1 : f === x ? 2 : 3]++; r[4] += f; r[5] += x;
        }
        if (me >= 0) {
          const f = me ? ag : hg, x = me ? hg : ag, sc = [], as = [], count = (l, p) => l.filter(i => i === p.i).length;
          for (let i = 0; i < f; i++) {
            const p = scorer(g, line.xi, g.C[mine].lvl), q = p && helper(g, line.xi, p);
            if (p) { p.g++; sc.push(p.i); tally[p.i] = (tally[p.i] || 0) + 1; }
            if (q) as.push(q.i);
          }
          for (const [p, slot] of line.xi) {
            const s = p.se ||= { n: 0, r: 0, g: 0, a: 0, cs: 0, fm: [] }, gl = count(sc, p), al = count(as, p), r = mark(g, p, slot, g.M[g.C[mine].m] || null, me ? sh : sa, f, x, gl, al);
            s.n++; s.r += r; s.g += gl; s.a += al; s.cs += x === 0 && (slot === 'GK' || slot === 'CB' || slot === 'FB') ? 1 : 0;
            const t = day.get(p) || [0, 0, 0, 0]; t[0]++; t[1] += r; t[2] += gl; t[3] += al; day.set(p, t);
          }
          const k = f > x ? 0 : f === x ? 1 : 2, xp = due[me];
          sea.n++; sea['wdl'[k]]++; sea[me ? 'away' : 'home'][k]++; sea.f += f; sea.x += x; sea.pts += [3, 1, 0][k]; sea.xp += xp; sea.xf += me ? c1 : c0; sea.xx += me ? c0 : c1;
          rep.games.push({ o: me ? h : a, h: me ? 0 : 1, f, x, sc });
          rep.xp += xp; rep.pts += f > x ? 3 : f === x ? 1 : 0;
        } else {
          for (const [id, k] of [[h, hg], [a, ag]]) for (let i = 0; i < k; i++) { const p = scorer(g, str[id].xi, g.C[id].lvl); if (p) p.g++; }
        }
      }
      if (sea && g.C[mine].tier === t) sea.run.push(posOf(g, mine));
    }
    const n = L.r - n0;
    for (const id of L.ids) {
      if (id === mine) continue;
      for (const [p] of str[id].xi) p.ap += Math.round(n * (0.75 + rnd(g) * 0.25));
      for (const p of str[id].bench) p.ap += Math.round(n * rnd(g) * 0.5);
    }
    if (mine && g.C[mine].tier === t) {
      for (const p of all[mine]) { const s = starts[p.i] || 0; p.ap += s; p.st += s; p.rn = s; }
      rep.n = n;
    }
  }
  rep.tally = tally;
  if (sea && sea.n > was.n) {
    sea.st.push({ k: g.stage, pos: posOf(g, mine), ...Object.fromEntries(['n', 'pts', 'xp', 'f', 'x', 'xf', 'xx'].map(k => [k, sea[k] - was[k]])) });
    for (const [p, t] of day) p.se.fm.push([g.stage, t[0], Math.round(t[1] / t[0] * 100) / 100]);
    const l = [...day].filter(x => x[1][0] >= Math.max(2, (rep.n || 0) / 2)).map(([p, t]) => [p.i, t[1] / t[0], t[2], t[3]]).sort((a, b) => b[1] - a[1]);
    if (l.length > 1) { rep.star = l[0]; if (l.at(-1)[1] < 6.35) rep.flop = l.at(-1); }
  }
  return rep;
}

export function tie(g, a, b, neutral = false, extra = 0) {           // one-off knockout; a at home
  const all = [a, b].map(id => strength(g, g.C[id], squad(g, id)).s + norm(g, 0, 2 + extra));
  const [l0, l1] = lam(all[0], all[1], neutral);
  const f = poisson(g, l0), x = poisson(g, l1), w = f > x ? a : x > f ? b : chance(g, 0.5) ? a : b;
  return { a, b, f, x, w, pens: f === x };
}

// FA Cup: League One, League Two and the National League first (8 byes), the top two divisions from round three.
export const CUPR = ['First round', 'Second round', 'Third round', 'Fourth round', 'Fifth round', 'Quarter-final', 'Semi-final', 'Final'];
const CUPCASH = [48, 80, 125, 230, 450, 900, 1000, 2100];            // £k for winning each round
export function newCup(g) { g.cup = { r: 0, in: Object.values(g.C).filter(c => c.tier >= 3).map(c => c.id), mine: [] }; }
export function cupTo(g, upto) {
  const out = [], mine = g.me && g.me.club;
  while (g.cup.r < upto) {
    const r = g.cup.r;
    let ids = shuffle(g, g.cup.in), next = [];
    if (r === 0) { next = ids.slice(0, 8); ids = ids.slice(8); }
    if (r === 2) ids = shuffle(g, ids.concat(Object.values(g.C).filter(c => c.tier === 1 || c.tier === 2).map(c => c.id)));
    for (let i = 0; i + 1 < ids.length; i += 2) {
      const m = tie(g, ids[i], ids[i + 1], r >= 6, 2);
      next.push(m.w);
      if (ids[i] === mine || ids[i + 1] === mine) {
        const won = m.w === mine, us = m.a === mine;
        const e = { r, o: us ? m.b : m.a, f: us ? m.f : m.x, x: us ? m.x : m.f, won, pens: m.pens, cash: won ? CUPCASH[r] * 0.6 : 0 };
        g.cup.mine.push(e); out.push(e);
      }
    }
    g.cup.in = next; g.cup.r++;
    if (g.cup.r === 8) g.cup.winner = next[0];
  }
  return out;
}

// Finish the season: champions, play-offs, promotion, relegation. Changes every club's division.
export function endLeagues(g) {
  const T = [null, 1, 2, 3, 4, 5].map(t => t && table(g, t).map(x => x.id)), res = { champ: [null], up: [null, []], down: [null], po: [null, null], final: T };
  for (let t = 1; t <= 5; t++) {
    const R = RULES[t];
    res.champ.push(T[t][0]);
    res.down.push(R.down ? T[t].slice(-R.down) : []);
    if (t === 1) continue;
    const s = T[t].slice(R.po[0] - 1, R.po[1]), games = [];
    const play = (a, b, neutral) => { const m = tie(g, a, b, neutral); games.push(m); return m.w; };
    let semi = s;
    if (s.length === 6) {
      const w = [play(s[2], s[5]), play(s[3], s[4])].sort((a, b) => s.indexOf(b) - s.indexOf(a));
      semi = [s[0], s[1], w[1], w[0]];
    }
    const win = play(play(semi[0], semi[3]), play(semi[1], semi[2]), true);
    res.po.push(games);
    res.up.push([...T[t].slice(0, R.up), win]);
  }
  for (let t = 1; t <= 5; t++) {
    for (const id of res.down[t]) g.C[id].tier = t + 1;
    for (const id of res.up[t]) g.C[id].tier = t - 1;
    T[t].forEach((id, i) => { g.C[id].last = [t, i + 1]; });
  }
  return res;
}
