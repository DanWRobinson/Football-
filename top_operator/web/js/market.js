// Scouting, bidding, contracts and the kitty. Every signing costs money, wages, or the manager's goodwill.
import { rnd, rint, pick, norm, chance, clamp, weighted } from './rng.js';
import { value, wageFor, nice, money, wage, POSN, TRAIT, STYLE, FORM, surname } from './values.js';
import { squad, squads, move, fit, eye, strength } from './sim.js';
import { MINPOS } from './world.js';
import { feud } from './rivals.js';
import { bank } from './record.js';

export const WINDOWS = { jul: 1, aug: 1, dead: 1, jan: 1, feb: 1 };
export const STAGES = [
  { k: 'jul', d: '1 July', n: 'The summer window opens', f: 0 }, { k: 'aug', d: '25 July', n: 'Pre-season', f: 0 },
  { k: 'dead', d: '31 August', n: 'Deadline day', f: 0.09 }, { k: 'oct', d: '10 October', n: 'Autumn', f: 0.2 },
  { k: 'nov', d: '21 November', n: 'The nights draw in', f: 0.34 }, { k: 'jan', d: '2 January', n: 'The January window opens', f: 0.53 },
  { k: 'feb', d: '2 February', n: 'Deadline day', f: 0.66 }, { k: 'mar', d: '20 March', n: 'The run-in', f: 0.82 },
  { k: 'end', d: 'End of season', n: 'Season review', f: 1 }];
export const stage = g => STAGES[g.stage];
export const isOpen = g => !!WINDOWS[stage(g).k];
export const lastDay = g => stage(g).k === 'dead' || stage(g).k === 'feb';
export const club = g => g.C[g.me.club];
export const boss = g => g.M[club(g).m] || null;
export const mine = g => squad(g, g.me.club);
export const bill = g => mine(g).reduce((s, p) => s + p.w, 0);
export const say = (g, t) => { g.news.unshift({ d: stage(g).d, y: g.year, t }); g.news.length = Math.min(g.news.length, 40); };

// Every change to how people feel about you goes through here, so the screens can show it.
export function fx(g, o) {
  const me = g.me, m = boss(g), out = [];
  const add = (label, key, v, set) => { if (v) { set(v); out.push([label, key, v]); } };
  add('Owner', 'conf', o.conf, v => { me.conf = clamp(me.conf + v, 0, 100); });
  add('Fans', 'fans', o.fans, v => { me.fans = clamp(me.fans + v, 0, 100); });
  if (m) add('Manager', 'rel', o.rel, v => { m.rel = clamp(m.rel + v, 0, 100); });
  add('Dressing room', 'mood', o.mood, v => { for (const p of mine(g)) p.m = clamp(p.m + v, 0, 100); });
  add('Kitty', 'cash', o.cash, v => { me.kitty += v; });
  add('Reputation', 'rep', o.rep, v => { me.rep = clamp(me.rep + v, 20, 95); });
  return out;
}

// ---- scouting: you see a range, never the number ----
const BASE = [0, 0.22, 0.36, 0.48, 0.6, 0.72];
export function know(g, p) {
  if (p.c === g.me.club) return 0.93;
  const c = g.C[p.c], near = c && c.tier === club(g).tier ? 0.07 : 0;
  return clamp(BASE[g.me.dept.sc] + near + p.k + (g.me.data || 0), 0, 0.94);
}
export function view(g, p) {
  const k = know(g, p), w = 11 * (1 - k) + 0.7, mid = p.a + p.nz * w * 0.85;
  const young = p.age <= 24, w2 = (young ? 13 : 4) * (1 - k * 0.8) + 0.5, top = p.p + p.nq * w2 * 0.85;
  const lo = clamp(mid - w, 15, 97), hi = clamp(mid + w, 18, 98);
  return { lo, hi, mid: (lo + hi) / 2, plo: clamp(Math.max(top - w2, lo), 15, 99), phi: clamp(Math.max(top + w2, hi), 18, 99), k };
}
export const reportsFor = g => 2 + g.me.dept.sc;
export function scout(g, pid) {
  const p = g.P[pid];
  if (!p || g.me.rep_ <= 0 || p.k >= 0.6 || p.c === g.me.club) return false;
  g.me.rep_--; p.k = Math.min(0.75, p.k + 0.33);
  return true;
}
// How good your side is, on the same scale: the bar the scouts judge everyone against.
export function level(g) { const s = strength(g, club(g), mine(g)); const xi = s.xi.map(([p]) => p.a); return xi.length ? xi.reduce((a, b) => a + b, 0) / xi.length : club(g).lvl; }

// ---- would he come, what would he cost ----
const suit = (g, cid, p) => {                                       // how attractive club cid is to player p
  const c = g.C[cid], from = g.C[p.c];
  let d = c.lvl - (from ? from.lvl : c.lvl - 6);
  if (from && p.a < from.lvl - 3) d += 6;                            // not playing where he is
  if (from && from.tier !== 1 && c.tier === 1) d += 4;
  if (from && from.tier === 0) d += from.lvl > 76.5 ? -4 : c.tier === 1 ? 5 : -7;       // the giants abroad don't sell easily
  if (from && from.tier && c.tier > from.tier) d -= 3 * (c.tier - from.tier);          // nobody likes dropping a division
  if (p.a > c.lvl + 6) d -= (p.a - c.lvl - 6) * 2;
  return d;
};
export const feudWith = (g, p) => feud(p.c, g.me.club);
export function keen(g, p, cid = g.me.club) { if (feud(p.c, cid) === 2) return 0; const d = suit(g, cid, p) + p.nz; return d >= -2.5 ? 2 : d >= -8 ? 1 : 0; }
export const KEEN = ['Not interested', 'Could be talked round', 'Would come'];
export function ask(g, p) {
  const from = g.C[p.c];
  if (!from) return 0;
  const ps = squad(g, p.c), same = ps.filter(q => q.pos === p.pos).sort((a, b) => b.a - a.a), key = same.indexOf(p) < 2 && p.a > from.lvl - 3;
  const pub = value({ ...p, a: p.a + p.pub, p: p.p + p.pub });
  const n = g.neg[p.i];
  return nice(Math.max(pub * (key ? 1.35 : 0.95) * (ps.length < 20 ? 1.15 : 1) * (lastDay(g) ? 1.12 : 1) * (feudWith(g, p) ? 1.35 : 1) * (n ? n.x : 1), 10));
}
// The scouts' guess at the price, which can be wrong in both directions.
export function guide(g, p) { const a = ask(g, p); return a ? [nice(a * (0.86 + p.nz * 0.06)), nice(a * (1.12 + p.nz * 0.06))] : [0, 0]; }
export function wants(g, p, years = 3) {
  const lift = keen(g, p) === 2 ? 1.05 : 1.35, base = Math.max(wageFor(p.a, p.age) * lift, p.c ? p.w * (keen(g, p) === 2 ? 1 : 1.12) : 0);
  const y = p.age >= 30 ? 1 - (years - 2) * 0.05 : 1 + (years - 3) * 0.03;    // older players pay for security
  return Math.max(0.3, Math.round(base * y * 100) / 100);
}
export const signOn = (g, p) => (p.c ? 0 : nice(wants(g, p) * 8));

// ---- the kitty ----
export function split(fee, up) { return up ? [nice(fee * 0.9), 0, 0] : [fee / 3, fee / 3, fee / 3]; }
export function afford(g, fee, up, w = 0) {
  const me = g.me, s = split(fee, up), b = bill(g) + w;
  if (s[0] > 0 && s[0] > me.kitty + 0.5) return `The kitty is ${money(me.kitty)} and this needs ${money(s[0])} now.`;
  if (s[1] && me.owe[0] - me.due[0] + s[1] > me.grant * 1.1) return `Next season’s money is spoken for: ${money(me.owe[0])} is already owed. The owner won’t commit more.`;
  if (b > me.cap * 1.1) return `That takes the wage bill to ${wage(b)}. The cap is ${wage(me.cap)} and the owner will only stretch 10%.`;
  return '';
}
export function pay(g, fee, up) { const s = split(fee, up); g.me.kitty -= s[0]; g.me.owe[0] += s[1]; g.me.owe[1] += s[2]; g.me.spent += fee; }
export function receive(g, fee, up) {
  const cut = g.me.cut, s = split(fee, up).map(x => x * cut);
  g.me.kitty += s[0]; g.me.due[0] += s[1]; g.me.due[1] += s[2]; g.me.sold += fee;
}

// ---- buying ----
export function bid(g, pid, fee, up = false) {
  const p = g.P[pid];
  if (!p || !isOpen(g) || p.c === g.me.club) return { r: 'no', t: 'The window is shut.' };
  if (feudWith(g, p) === 2) return { r: 'no', t: `${g.C[p.c].s} won’t sell to ${club(g).s}, whatever you offer.` };
  if (!keen(g, p)) return { r: 'no', t: `${surname(p.n)} doesn’t want to come. You’d need to be a bigger club.` };
  const why = afford(g, fee, up);
  if (why) return { r: 'cant', t: why };
  const n = g.neg[pid] ||= { n: 0, x: 1 }, from = g.C[p.c];
  if (n.ok && fee >= n.ok) return { r: 'yes', fee, up };
  if (n.n >= 3) return { r: 'no', t: `${from.s} have stopped answering. Try again in the next window.` };
  const a = ask(g, p), q = fee / a;                                  // paying up front counts for a little more
  n.n++;
  if (q >= 0.97 || (q > 0.84 && rnd(g) < (q - 0.84) / 0.13)) { n.ok = fee; return { r: 'yes', fee, up, t: `${from.s} accept ${money(fee)}.` }; }
  if (q < 0.6) { n.x *= 1.1; return { r: 'no', t: `${from.s} call it an insult. The price just went up.`, left: 3 - n.n }; }
  const c = nice(Math.max(fee, a * (0.92 + rnd(g) * 0.08)));
  n.ok = c;
  return { r: 'counter', c, t: `${from.s} say no, but they’d take ${money(c)}.`, left: 3 - n.n };
}
export function opinion(g, p) {                                      // what your manager says, before you sign him
  const m = boss(g);
  if (!m) return { ok: 1, t: 'There’s no manager to ask.' };
  const f = fit(p, m), slots = FORM[m.f].s[p.pos], ps = mine(g).filter(q => q !== p);
  const rivals = ps.filter(q => q.pos === p.pos).map(q => eye(q, q.pos, m)).sort((a, b) => b - a);
  const e = eye(p, p.pos, m), bar = rivals[slots - 1] ?? 0, who = surname(m.n);
  if (!slots) return { ok: 0, t: `${who} plays ${FORM[m.f].n}. There’s no place for a ${POSN[p.pos].toLowerCase()} in it.` };
  if (f === 0) return { ok: 0, t: `He isn’t ${who}’s kind of player. ${who} wants ${STYLE[m.st].t.map(i => TRAIT[i].toLowerCase()).join(' or ')} players and would leave him out.` };
  if (e > bar + 1) return { ok: 2, t: `${who} would put him straight into the team.` };
  if (e > bar - 3) return { ok: 1, t: `${who} can use him, but he’d have to fight for his place.` };
  return { ok: 0, t: `${who} has better already.` };
}
export function join(g, p, cid, w, y) { if (cid !== p.c) bank(g, p); move(g, p, cid); p.w = w; p.y = y; p.st = 0; p.rn = 0; p.loan = 0; p.of = null; p.ls = 0; p.rc = 0; p.m = 65; delete p.won; delete p.paid; delete p.se; delete p.lr; delete p.home; delete p.so; }
// Final step: agree wages and bring him in. `wanted` marks a signing the manager asked for.
export function sign(g, pid, fee, up, years, w, wanted = 0) {
  const p = g.P[pid], op = opinion(g, p), from = g.C[p.c], on = signOn(g, p);
  if (p.c === g.me.club) return { r: 'no', t: 'He’s already yours.' };
  const why = afford(g, fee, up, w) || (on > g.me.kitty + 0.5 ? `His signing-on fee is ${money(on)} and the kitty is ${money(g.me.kitty)}.` : '');
  if (why) return { r: 'cant', t: why };
  const over = bill(g) + w > g.me.cap, name = surname(p.n);
  if (on) { g.me.kitty -= on; g.me.spent += on; } else pay(g, fee, up);
  join(g, p, g.me.club, w, years);
  p.paid = fee || on; p.won = wanted ? 1 : op.ok === 0 ? -1 : 0; p.new = g.year;
  delete g.neg[pid];
  const chips = fx(g, { rel: wanted ? 9 : op.ok === 2 ? 4 : op.ok === 0 ? -7 : 1, conf: over ? -3 : 0, fans: p.a > level(g) + 2 ? 4 : 1 });
  g.me.in.push([p.i, p.n, fee || on]);
  say(g, `${p.n} joins ${from ? `from ${from.s}${fee ? ` for ${money(fee)}` : ' in exchange'}` : 'on a free transfer'}.`);
  return { r: 'yes', t: `${name} signs. ${over ? 'He breaks the wage cap, and the owner has noticed. ' : ''}${op.t}`, chips };
}
export function haggle(g, pid, w) {                                  // offer less than he wants, once
  const p = g.P[pid], n = g.neg[pid] ||= { n: 0, x: 1 };
  if (n.hag) return { r: 'no', t: `“We’ve been through this,” says his agent.` };
  n.hag = 1;
  if (rnd(g) < (keen(g, p) === 2 ? 0.6 : 0.25)) { n.w = w; return { r: 'yes', t: 'His agent sighs, and says yes.' }; }
  return { r: 'no', t: 'His agent won’t move. That’s the price.' };
}

// ---- selling ----
export function buyers(g, p, n = 3) {
  const v = value(p), all = Object.values(g.C).filter(c => c.id !== g.me.club && p.a > c.lvl - 5 && p.a < c.lvl + 6 && keen(g, p, c.id));
  return all.length ? Array.from({ length: n }, () => weighted(g, all, c => (1 + (c.lvl > p.a - 1 ? 1 : 0) + (v > 20000 && c.tier === 1 ? 2 : 0)) * (feud(p.c, c.id) ? 0.12 : 1))) : [];
}
export function offers(g, pid) {                                     // hawk him around: one go per stage
  const p = g.P[pid];
  if (!isOpen(g) || p.new === g.year || p.home) return [];                     // nobody buys what you've just bought
  if (p.of && p.of.s === g.stage && p.of.y === g.year) return p.of.l;
  const seen = new Set(), l = [];
  for (const c of buyers(g, p, 3)) {
    if (seen.has(c.id) || (l.length && chance(g, 0.4))) continue;
    seen.add(c.id);
    l.push({ c: c.id, fee: nice(value(p) * (0.72 + rnd(g) * 0.3) * (p.m < 35 ? 0.9 : 1)), up: chance(g, 0.35) ? 1 : 0 });
  }
  p.of = { s: g.stage, y: g.year, l };
  return l;
}
export function rank(g, p) { return mine(g).filter(q => q.a > p.a).length; }
export function sell(g, pid, cid, fee, up) {
  const p = g.P[pid], c = g.C[cid], r = rank(g, p), hot = feudWith(g, { c: cid }), left = mine(g).filter(q => q.pos === p.pos).length - 1;
  if (p.c !== g.me.club) return { r: 'no', t: 'He’s already gone.' };
  if (p.home) return { r: 'no', t: BORROWED(g, p) };
  if (mine(g).length <= 15) return { r: 'no', t: 'You can’t sell. You’d struggle to name a bench.' };
  const f = up ? nice(fee * 0.9) : fee, was = p.paid;
  receive(g, fee, up);
  g.me.out.push([p.i, p.n, f, was || 0]);
  join(g, p, cid, Math.max(p.w, wageFor(p.a, p.age)), rint(g, 3, 5));
  const chips = fx(g, { rel: r < 5 ? -9 : r < 11 ? -5 : left < MINPOS[p.pos] - 1 ? -3 : 1, fans: (r < 3 ? -9 : r < 8 ? -4 : 0) - (hot ? (r < 16 ? 6 : 2) : 0), conf: g.me.own === 4 || g.me.own === 3 ? 2 : 0 });
  say(g, `${p.n} leaves for ${c.s}, ${money(f)}${up ? ' up front' : ' over three seasons'}.`);
  return { r: 'yes', t: `${surname(p.n)} goes to ${c.s} for ${money(f)}.${was && f > was ? ` That’s ${money(f - was)} more than you paid.` : ''}`, chips };
}
export const BORROWED = (g, p) => `He’s on loan from ${g.C[p.home].s}. He goes back in the summer.`;
export const payoff = p => nice(p.w * 26 * Math.max(1, p.y) * 0.6);
export function release(g, pid) {
  const p = g.P[pid], cost = payoff(p);
  if (p.home) return { r: 'no', t: BORROWED(g, p) };
  if (cost > g.me.kitty) return { r: 'cant', t: `Paying him off costs ${money(cost)} and the kitty is ${money(g.me.kitty)}.` };
  if (mine(g).length <= 15) return { r: 'no', t: 'You’d struggle to name a bench without him.' };
  g.me.kitty -= cost; join(g, p, '', p.w, 0);
  say(g, `${p.n} is released.`);
  return { r: 'yes', t: `${surname(p.n)}’s contract is paid up for ${money(cost)}.`, chips: fx(g, { rel: rank(g, p) < 14 ? -4 : 0 }) };
}

// ---- contracts ----
export function renewAsk(g, p) {
  const fair = wageFor(p.a, p.age) * (p.m < 40 ? 1.25 : 1.05) * (p.a > club(g).lvl + 5 ? 1.12 : 1);
  return Math.round(Math.max(fair, p.w * (p.age > 31 ? 0.8 : 1.02)) * 100) / 100;
}
export function renew(g, pid, w, y, rc = 0) {
  const p = g.P[pid], b = bill(g) - p.w + w;
  if (p.home) return { r: 'no', t: BORROWED(g, p) };
  if (p.sg === g.year) return { r: 'no', t: 'He’s already signed one new contract this season.' };
  if (b > g.me.cap * 1.1) return { r: 'cant', t: `That takes the wage bill to ${wage(b)}, more than 10% over the cap.` };
  const over = b > g.me.cap && w > p.w;
  p.sg = g.year; p.w = w; p.y = y; p.rc = rc; p.m = clamp(p.m + 15, 0, 100); p.noRenew = 0;
  say(g, `${p.n} signs a new deal to ${g.year + y}.`);
  return { r: 'yes', t: `${surname(p.n)} signs until ${g.year + y}.${over ? ' It breaks the wage cap.' : ''}`, chips: fx(g, { rel: 2, conf: over ? -2 : 0 }) };
}

// ---- the rest of the market moves too ----
export function aiMarket(g, n) {
  const all = squads(g), ids = Object.keys(g.C).filter(i => i !== g.me.club), big = [], byPos = {};
  for (const id in g.P) { const p = g.P[id]; if (p.c !== g.me.club && p.new !== g.year) (byPos[p.pos] ||= []).push(p); }
  for (let k = 0; k < n; k++) {
    const c = g.C[weighted(g, ids, i => 1 + Math.max(0, g.C[i].W - g.C[i].lvl))], m = g.M[c.m];
    const pos = pick(g, Object.keys(MINPOS)), have = all[c.id].filter(p => p.pos === pos).sort((a, b) => b.a - a.a);
    const slots = m ? FORM[m.f].s[pos] : 1, bar = (have[Math.max(0, slots - 1)] || { a: c.lvl - 6 }).a;
    if (!slots) continue;
    let best = null, bs = 0;
    for (const p of byPos[pos] || []) {
      if (p.a < bar + 1 || p.a > c.lvl + 6 || p.c === c.id || p.new === g.year) continue;
      const from = g.C[p.c], hot = feud(p.c, c.id);
      if (hot && (hot === 2 || !chance(g, 0.1))) continue;
      if (from && (all[p.c].length <= 19 || (from.lvl > c.lvl + 1 && p.a > from.lvl - 3))) continue;
      const s = (p.a - bar) * (fit(p, m) === 0 ? 0.3 : 1) * (p.age > 30 ? 0.6 : 1) * (0.4 + rnd(g));
      if (s > bs) { bs = s; best = p; }
    }
    if (!best) continue;
    const from = g.C[best.c], fee = from ? nice(value(best) * (1 + rnd(g) * 0.3)) : 0;
    if (from) all[from.id] = all[from.id].filter(p => p !== best);
    const cut = from && best.so === g.me.club ? nice(fee / 4) : 0;                      // you kept a share of him
    if (cut) { g.me.kitty += cut; say(g, `${best.n} moves on from ${from.s}. Your quarter is ${money(cut)}.`); }
    join(g, best, c.id, wageFor(best.a, best.age) * 1.05, rint(g, 2, 4)); best.new = g.year;
    all[c.id].push(best);
    big.push({ p: best.n, from: from ? from.s : null, to: c.s, fee, tier: c.tier, cut });
    if (all[c.id].length > 27) {                                     // make room
      const w = all[c.id].filter(p => all[c.id].filter(q => q.pos === p.pos).length > MINPOS[p.pos]).sort((a, b) => a.p - b.p)[0];
      if (w && w !== best) { join(g, w, '', w.w, 0); all[c.id] = all[c.id].filter(p => p !== w); }
    }
  }
  return big.sort((a, b) => b.fee - a.fee);
}
