// The calendar: moving from stage to stage, judging you at the end, and starting again next summer.
import { rnd, rint, pick, norm, chance, clamp, weighted, shuffle } from './rng.js';
import { TIER, value, wageFor, nice, money, surname, ord, FORM, STYLE } from './values.js';
import { squad, squads, move, strength, fit, playTo, cupTo, newCup, newLeagues, newSeason, endLeagues, table, posOf, RULES, ROUNDS, DIV, CUPR } from './sim.js';
import { makePlayer, makeManager, newOwner, OWNERS, MINPOS, NEED } from './world.js';
import { closeBooks, settleUp, bank, keep, now, bestBoss } from './record.js';
import { sackings } from './bosses.js';
import * as K from './market.js';
import { deal, mkStaff, mid, tidy, open } from './desk.js';

const { fx, club, boss, mine, stage, say, STAGES } = K;
export const label = y => `${y}-${String(y + 1).slice(2)}`;

// ---- taking a job ----
const BASE = [0, 45000, 5000, 700, 200, 70];                         // normal transfer budget by division, £k
export const baseGrant = c => BASE[c.tier] * Math.exp(0.08 * (c.lvl - TIER[c.tier]));
export function takeJob(g, cid) {
  const c = g.C[cid], old = g.me, him = g.M[c.m];
  if (old && g.M[g.C[old.club].m]) settleUp(g, g.M[g.C[old.club].m]);
  if (old) for (const p of squad(g, old.club)) bank(g, p);
  if (him && old) settleUp(g, him);                                    // what he did before you came isn't yours
  if (old) { const o = g.C[old.club]; o.B = (o.B + o.lvl) / 2; o.W = o.lvl; for (const p of squad(g, old.club)) p.loan = 0; }
  const t = newOwner(g, c.tier), d = () => clamp(Math.round((c.lvl - 44) / 9 + norm(g, 0.6, 0.6)), 1, 5);
  g.me = { club: cid, own: t.t, oname: t.n, conf: 60, fans: 55, rep: old ? old.rep : Math.max(c.lvl, 46), staff: null, dept: { sc: d(), ac: d(), tr: d() },
    kitty: 0, owe: [0, 0], due: [0, 0], cap: 0, cut: OWNERS[t.t].cut, prom: [], since: g.year, jobs: old ? old.jobs + 1 : 1, bonus: 0 };
  g.me.staff = mkStaff(g);
  g.hist ||= [];
  g.sacked = null; g.jobs = null; g.cards = []; g.rev = null; g.report = null; g.neg = {};
  for (const p of Object.values(g.P)) { p.k = 0; delete p.se; delete p.lr; }
  if (old && old.club !== cid) refill(g, g.C[old.club]);              // whoever replaces you sorts the squad out
  if (stage(g).k === 'end') return nextSeason(g);
  openBooks(g, 1 - STAGES[g.stage].f * 0.7);
  say(g, `You take over at ${c.n}.`);
  deal(g);
  return g;
}
function openBooks(g, share = 1) {                                   // a season's money, wage cap and targets
  const me = g.me, c = club(g), o = OWNERS[me.own], b = K.bill(g), norm_ = wageFor(c.lvl) * 13.5;
  me.grant0 = baseGrant(c); me.grant = me.grant0 * o.kit + me.bonus + (me.extra || 0);
  me.kitty = me.grant * share + (me.kitty < 0 ? me.kitty : me.kitty * 0.6) - me.owe[0] + me.due[0];
  me.owe = [me.owe[1], 0]; me.due = [me.due[1], 0]; me.bonus = 0; me.extra = 0;
  me.cap = me.cap ? Math.max(me.cap * 0.45 + norm_ * 0.55, norm_ * 0.85) : Math.max(b * 1.05, norm_);
  Object.assign(me, { spent: 0, sold: 0, in: [], out: [], sacks: 0, boost: 0, data: 0, phys: 1, warned: 0, poached: 0, up: {}, sp: 0, leg: 0, doc: 0, spo: 0, fr: 0, forum: 0, boil: 0, kar: 0, lastq: -1 });
  me.sea = newSeason(g.L[c.tier].r, g.stage);
  me.rep_ = K.reportsFor(g);
  setTarget(g);
}
function setTarget(g) {
  const c = club(g), t = c.tier, me = g.me, all = squads(g), R = RULES[t], n = g.L[t].ids.length;
  const ranked = g.L[t].ids.map(i => [i, strength(g, g.C[i], all[i]).s]).sort((a, b) => b[1] - a[1]);
  const rank = ranked.findIndex(x => x[0] === c.id) + 1, e = clamp(rank - OWNERS[me.own].amb, 1, n);
  me.rank0 = rank;
  const T = (k, pos, txt) => ({ k, pos, t: txt });
  me.tgt = t === 1 ? (e <= 1 ? T('title', 1, 'Win the league') : e <= 5 ? T('cl', 5, 'Reach the Champions League places') : e <= 8 ? T('eur', 8, 'Qualify for Europe') : e <= 12 ? T('half', 12, 'Finish 12th or better') : T('stay', 17, 'Stay up'))
    : e <= R.up + 1 ? T('promo', R.up, 'Win promotion') : e <= R.po[1] + 1 ? T('po', R.po[1], 'Reach the play-offs')
      : e <= 15 ? T('half', 12, 'Finish in the top half') : t === 5 ? T('stay', 20, 'Stay clear of the bottom four') : T('stay', n - R.down, 'Stay up');
  const k = me.own, bill = K.bill(g), S = (key, v, txt) => ({ k: key, v, t: txt });
  const side = { profit: S('profit', 0, 'Bring in more than you spend'), wages: S('wages', nice(bill * 0.97), `Finish with wages under ${money(nice(bill * 0.97))} a week`),
    kids: S('kids', 25, 'Give 25 starts to players of 21 or under'), cup: S('cup', t <= 2 ? 5 : t === 3 ? 4 : 3, `Win an FA Cup ${t <= 2 ? 'fifth' : t === 3 ? 'fourth' : 'third'}-round tie`),
    star: S('star', nice(me.grant * 0.5), `Sign someone for ${money(nice(me.grant * 0.5))} or more`), fans: S('fans', 58, 'Keep the fans on side') };
  me.side = side[pick(g, [['star', 'cup', 'star'], ['kids', 'cup', 'fans'], ['fans', 'kids', 'wages'], ['profit', 'profit', 'kids'], ['wages', 'profit', 'wages']][k])];
}

// ---- one stage to the next ----
export function advance(g) {
  if (g.sacked || g.rev || open(g)) return false;                    // unanswered cards, or already judged
  const from = stage(g), me = g.me;
  const news = [];
  if (from.k in K.WINDOWS) {
    const d = K.aiMarket(g, { jul: 45, aug: 45, dead: 25, jan: 25, feb: 20 }[from.k]);
    for (const x of d.slice(0, 3)) if (x.fee) news.push(`${x.p} moves${x.from ? ` from ${x.from}` : ''} to ${x.to} for ${money(x.fee)}.`);
    for (const x of d) if (x.cut) news.unshift(`${x.p} leaves ${x.from} for ${money(x.fee)}. Your share is ${money(x.cut)}.`);
    g.neg = {};
    if (K.lastDay(g)) settleLevels(g);
  }
  clauses(g, news);
  g.stage++;
  const st = stage(g), before = posOf(g, me.club), rep = playTo(g, st.f);
  rep.cup = cupTo(g, { nov: 1, jan: 2, feb: 4, mar: 6, end: 8 }[st.k] || g.cup.r);
  for (const c of rep.cup) if (c.cash) me.kitty += nice(c.cash);
  rep.pos0 = before; rep.pos = posOf(g, me.club); rep.stage = st.k; rep.news = news;
  grow(g, 1 / 8, rep.n || 0);
  feelings(g, rep);
  injuries(g, rep);
  rep.why = why(g, rep);
  if (rep.games.length) churn(g, news);
  me.rep_ = K.reportsFor(g);
  g.report = rep;
  promises(g, rep);
  if (st.k === 'end') { finish(g); return true; }
  if (me.conf <= 6 && g.stage >= 4) { fire(g, 'The owner has run out of patience.'); return true; }
  deal(g);
  return true;
}
function settleLevels(g) { const all = squads(g); for (const id in g.C) g.C[id].lvl = strength(g, g.C[id], all[id]).s; }

function clauses(g, news) {                                          // release clauses get noticed
  if (!K.isOpen(g)) return;
  for (const p of mine(g)) {
    if (!p.rc || p.loan || p.home || value(p) < p.rc * 0.95 || !chance(g, 0.45)) continue;
    const c = K.buyers(g, p, 1)[0];
    if (!c) continue;
    const fee = p.rc, n = p.n; K.sell(g, p.i, c.id, fee, 0); tidy(g);
    news.unshift(`${c.s} trigger ${n}’s release clause. He’s gone for ${money(fee)}.`);
  }
}
export function grow(g, f, rounds) {
  const tr = g.me ? g.me.dept.tr : 3;
  for (const id in g.P) {
    const p = g.P[id], own = g.me && p.c === g.me.club, x = p.age - (p.pos === 'GK' ? 3 : 0);
    if (p.age <= 26) {
      const share = p.loan ? 0.85 : own ? (rounds ? p.rn / rounds : 0.3) : 0.55;
      const rate = (p.age <= 23 ? 0.3 : 0.18) * (0.55 + 0.85 * share) * (own ? 0.8 + 0.07 * tr : 1) * (p.ft ? 1.3 : 1);
      p.a = Math.min(p.p, p.a + (p.p - p.a) * rate * f);
      if (p.age <= 22) p.p = clamp(p.p + norm(g, 0, 0.5), p.a, 96);
    }
    if (x >= 30) { p.a -= (x <= 31 ? 0.6 : x <= 33 ? 1.5 : 2.5) * f * (0.6 + rnd(g) * 0.8); p.p = p.a; }
  }
}
function feelings(g, rep) {
  const me = g.me, t = me.tgt, st = stage(g).k, n = rep.n || 0, tight = K.bill(g) > me.cap;
  const ppg = n ? rep.pts / n : 0;
  const ps = mine(g).sort((a, b) => b.a - a.a);
  ps.forEach((p, i) => {
    let d = (58 - p.m) * 0.08;
    if (n && p.age > 20 && !p.inj && !p.loan) { const s = p.rn / n; d += s > 0.6 ? 5 : i < 11 && s < 0.35 ? -13 : i < 17 && s < 0.2 ? -6 : 0; d += (ppg - 1.35) * 5; }
    if (p.y === 1 && g.stage >= 3) d -= 2;
    p.m = clamp(p.m + d, 3, 97); p.moan = p.m > 45 ? 0 : p.moan;
  });
  if (!n) return;
  const gap = mid(g, t) - rep.pos, w = { dead: 0.3, oct: 0.8, nov: 1, jan: 1.1, feb: 1, mar: 1.1, end: 0 }[st] ?? 0;
  const own = OWNERS[me.own];
  let conf = (gap >= 0 ? clamp(gap * 0.55, 1.5, 4) : clamp(gap * 0.6, -5, -0.6)) * w; if (conf < 0) conf *= own.pat;
  if (tight) conf -= 1; if (me.own === 2) conf += (me.fans - 50) / 14;
  const cup = rep.cup.reduce((s, c) => s + (c.won ? 2 : -1), 0);
  me.conf = clamp(me.conf + conf, 0, 100); me.fans = clamp(me.fans + clamp(gap * 0.5, -5, 3) * w + (ppg - 1.4) * 3.5 + cup * 1.5 + (52 - me.fans) * 0.07, 0, 100);
  rep.conf = Math.round(conf);
  const m = boss(g); if (m) m.rel = clamp(m.rel + (ppg - 1.3) * 3, 0, 100);
}
function injuries(g, rep) {
  rep.hurt = [];
  for (const p of mine(g)) {
    if (p.inj) { p.inj--; continue; }
    if (rep.n && !p.loan && chance(g, 0.05 * (1.25 - 0.1 * g.me.dept.tr) * g.me.phys * (p.age > 30 ? 1.4 : 1))) { p.inj = rint(g, 1, 3); rep.hurt.push(p.i); }
  }
}
const names = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
function why(g, rep) {                                               // plain reasons for what just happened
  const out = [], m = boss(g), n = rep.n;
  if (!n) return out;
  const d = rep.pts - rep.xp;
  out.push(Math.abs(d) < 2.5 ? `${rep.pts} points from ${n} games, about what your squad is worth.` : d > 0 ? `${rep.pts} points from ${n} games. A squad like yours would usually get about ${Math.round(rep.xp)}. That’s good management, and some luck.` : `${rep.pts} points from ${n} games. A squad like yours would usually get about ${Math.round(rep.xp)}. That’s partly the manager and partly bad luck.`);
  if (m) {
    const out_ = g.me.in.map(x => g.P[x[0]]).filter(p => p && p.c === g.me.club && !p.inj && p.rn / n < 0.3 && p.age > 20);
    for (const p of out_.slice(0, 2)) out.push(fit(p, m) === 0 ? `${surname(p.n)} started ${p.rn} of ${n}. He isn’t ${surname(m.n)}’s kind of player.` : `${surname(p.n)} started ${p.rn} of ${n}. ${surname(m.n)} thinks others are better.`);
    const poor = mine(g).filter(p => p.rn / n > 0.5 && fit(p, m) === 0).length;
    if (poor >= 4) out.push(`${poor} of the regulars don’t suit ${surname(m.n)}’s ${STYLE[m.st].n.toLowerCase()} football.`);
  }
  const s = strength(g, club(g), mine(g));
  if (s.kids) out.push(`You don’t have enough players. ${s.kids === 1 ? 'A youth-team player is' : `${s.kids} youth-team players are`} starting.`);
  const wide = m && !FORM[m.f].s.WG && mine(g).filter(p => p.pos === 'WG').length;
  if (wide >= 4) out.push(`${surname(m.n)} plays ${FORM[m.f].n}, so your ${wide} wingers have nowhere to play.`);
  return out;
}
function churn(g, news) {                                            // other clubs sack managers too
  const rows = [];
  for (let t = 1; t <= 5; t++) {
    const T = table(g, t), by = T.slice().sort((a, b) => g.C[b.id].W - g.C[a.id].W);
    T.forEach((x, i) => { if (x.r[0] >= 8) rows.push([g.C[x.id], t, i - by.indexOf(x)]); });
  }
  sackings(g, news, rows);
}
function promises(g, rep) {
  const me = g.me, keep = [];
  const tell = (t, o) => rep.why.push([t, fx(g, o)]);
  for (const x of me.prom) {
    const st = stage(g).k;
    if (x.k === 'pos' && (g.stage === 3 || g.stage === 7 || st === 'end')) {
      const got = me.in.slice(x.n).some(i => g.P[i[0]] && g.P[i[0]].pos === x.pos);
      got ? tell('You got your manager the player you promised.', { rel: 7 }) : tell('The deadline passed and the player you promised your manager never came.', { rel: -15 });
    } else if (x.k === 'play' && (g.stage > x.s + 1 || st === 'end' || x.y !== g.year)) {
      const p = g.P[x.id];
      if (p && p.c === me.club && !p.inj) (p.rn / Math.max(rep.n, 1) > 0.45) ? (p.m += 12, tell(`${surname(p.n)} is playing more, as you promised.`, { mood: 1 })) : (p.m = clamp(p.m - 22, 0, 100), tell(`${surname(p.n)} was promised games and hasn’t had them. The dressing room has noticed.`, { mood: -4 }));
    } else if (x.k === 'debt' && (g.stage === 3 || g.stage === 7)) {
      if (me.kitty < 0) tell(`The kitty is still ${money(-me.kitty)} short. The finance director has told the owner.`, { conf: -14 }); else tell('You found the money in time.', { conf: 3 });
    } else if (x.k === 'film' && st === 'end') {
      me.conf > 50 ? tell('The documentary comes out. You come across well.', { fans: 6, rep: 1 }) : tell('The documentary comes out. Episode four is mostly you, looking at your phone.', { fans: -8, rep: -1 });
    } else if (x.k === 'finish' && st === 'end') keep.push(x);
    else keep.push(x);
  }
  me.prom = keep;
}

// ---- the end of the season ----
function cast(g) {                                                   // who the season was about, for your history
  const m = boss(g), l = mine(g).filter(p => p.se && p.se.n >= g.me.sea.n * 0.4), by = f => l.slice().sort((a, b) => f(b) - f(a))[0], b = by(p => p.se.r / p.se.n), t = by(p => p.se.g);
  return { boss: m ? [m.i, m.n, Math.round(now(g, m).d)] : null, best: b ? [b.i, b.n, Math.round(b.se.r / b.se.n * 100) / 100] : null, top: t && t.se.g ? [t.i, t.n, t.se.g] : null };
}
const award = (g, t) => { const x = bestBoss(g, t); return x && x.d > 0 ? [x.m.i, x.m.n, x.m.c, Math.round(x.d)] : null; };
export function fire(g, reason) {
  const c = club(g), me = g.me;
  g.sacked = { club: c.id, n: c.n, reason, y: g.year, d: stage(g).d };
  if (stage(g).k !== 'end') g.hist.push({ y: g.year, club: c.id, tier: c.tier, pos: posOf(g, c.id), t: me.tgt.t, ok: 0, spent: me.spent, sold: me.sold, sack: 1, ...cast(g) });
  me.rep = clamp(me.rep - 5, 40, 95);
  g.cards = [];
  g.jobs = openJobs(g, false);
  say(g, `${c.n} sack their director of football.`);
}
export function openJobs(g, better) {
  const cur = club(g), rep = g.me.rep, all = Object.values(g.C).filter(c => c.tier && c.id !== cur.id);
  let l = better ? all.filter(c => c.lvl > cur.lvl + 1.5 && c.lvl < rep + 5) : all.filter(c => c.lvl <= rep - 1 && c.lvl > rep - 13);
  if (!better && l.length < 3) l = all.slice().sort((a, b) => a.lvl - b.lvl).slice(0, 8);
  l = shuffle(g, l).slice(0, better ? 2 : 4).sort((a, b) => b.lvl - a.lvl);
  return l.slice(0, better ? 2 : 3).map(c => c.id);
}
function finish(g) {
  const me = g.me, c = club(g), t0 = c.tier, res = endLeagues(g), pos = res.final[t0].indexOf(c.id) + 1, t = me.tgt;
  const up = c.tier < t0, down = c.tier > t0, title = pos === 1, ps = mine(g), chips = [];
  const hit = t.k === 'promo' ? up : pos <= t.pos || up;
  const well = hit && (up && t.k !== 'promo' || pos <= t.pos - (t0 === 1 ? 4 : 5) || (title && t.k !== 'title'));
  const kids = ps.filter(p => p.age <= 21).reduce((s, p) => s + p.st, 0), top = me.in.reduce((m, x) => Math.max(m, x[2]), 0);
  const cupw = g.cup.mine.filter(x => x.won).length ? Math.max(...g.cup.mine.filter(x => x.won).map(x => x.r + 1)) : 0;
  const side = { profit: me.sold >= me.spent, wages: K.bill(g) <= me.side.v, kids: kids >= me.side.v, cup: cupw >= me.side.v, star: top >= me.side.v, fans: me.fans >= me.side.v }[me.side.k];
  const miss = hit ? 0 : t.k === 'promo' ? Math.max(1, pos - 4) : pos - t.pos;
  const o = OWNERS[me.own], par = pos <= me.rank0 + 1 ? 0.6 : 1;          // finishing where the squad belonged is half forgiven
  chips.push(...fx(g, { conf: Math.round((hit ? (well ? 25 : 17) + (title || up ? 10 : 0) : -(9 + Math.min(miss, 12) * 1.8) * o.pat * par) + (down && t.k !== 'stay' ? -8 : 0) + (side ? 6 : -4)),
    fans: up || title ? 18 : down ? -22 : hit ? 7 : -7, rep: (well ? 4 : hit ? 2 : -2.5) + (up ? 2 : 0) + (title ? 2 : 0) + (down ? -3 : 0) + (g.cup.winner === c.id ? 4 : 0) + (side ? 0.5 : 0) }));
  const fin = me.prom.find(x => x.k === 'finish'), lines = [];
  if (fin) { const ok = fin.need === 'up' ? up : pos <= 8; lines.push(ok ? 'You promised it to four hundred fans, and you delivered.' : 'You promised the fans something you couldn’t deliver. They kept the T-shirts.'); fx(g, { fans: ok ? 12 : -16 }); }
  const prize = t0 === 1 ? (21 - pos) * 900 + (pos <= 5 ? 22000 : pos <= 8 ? 6000 : 0) : (25 - pos) * BASE[t0] * 0.008;
  me.bonus = nice(prize * 0.5) + (down ? BASE[t0] * 0.18 : 0);        // half the prize money; a parachute if relegated
  const best = me.out.filter(x => x[3]).map(x => ({ n: x[1], d: x[2] - x[3] })).sort((a, b) => b.d - a.d)[0];
  const star = ps.slice().sort((a, b) => b.g - a.g)[0];
  g.hist.push({ y: g.year, club: c.id, tier: t0, pos, t: t.t, ok: hit ? 1 : 0, up, down, title, cup: g.cup.winner === c.id, spent: me.spent, sold: me.sold, ...cast(g) });
  g.rev = { y: g.year, tier: t0, pos, hit, well, up, down, title, cup: g.cup.winner === c.id, cupr: g.cup.mine.length ? g.cup.mine[g.cup.mine.length - 1] : null, side: !!side, st: me.side.t, tt: t.t, chips, lines, prize: me.bonus,
    spent: me.spent, sold: me.sold, best: best && best.d > 0 ? best : null, star: star && star.g ? [star.i, star.g] : null, champs: res.champ, ups: res.up, downs: res.down, po: res.po[t0], cupw: g.cup.winner, mgr: award(g, t0) };
  if (me.conf < 24 && !up && !(hit && me.conf > 12)) { fire(g, hit ? 'You hit the target, but the owner had already made up their mind.' : `You were asked to ${t.t[0].toLowerCase() + t.t.slice(1)}. You finished ${ord(pos)}.`); return; }
  g.jobs = (well || (hit && me.conf > 72)) && me.rep > c.lvl && chance(g, 0.7) ? openJobs(g, true) : [];
}
export function nextSeason(g) {
  const me = g.me, myId = me.club, news = [];
  const hitLast = g.rev && g.rev.hit;
  closeBooks(g);
  g.year++; g.stage = 0; g.rev = null; g.report = null; g.jobs = null; g.neg = {}; g.cards = [];
  me.prom = [];
  for (const id of Object.keys(g.P)) {                               // everyone gets a year older
    const p = g.P[id]; p.age++; p.y--; p.lg = p.g; p.la = p.ap; if (p.se && p.se.n > 4) p.lr = p.se.r / p.se.n; else delete p.lr; delete p.se; p.g = p.ap = p.st = p.rn = 0; p.inj = 0; p.k *= 0.35; p.loan = 0; p.hot = p.hype = p.moan = p.noRenew = 0; p.ls = 0; p.pub = p.pub * 0.6 + norm(g, 0, 1.6);
    p.nz = clamp(p.nz * 0.5 + norm(g, 0, 0.45), -1.6, 1.6); p.nq = clamp(p.nq * 0.7 + norm(g, 0, 0.35), -1.6, 1.6); delete p.won;
    if (p.home) K.join(g, p, p.home, p.hw, Math.max(2, p.hy));             // borrowed players go home
    const old = p.age - (p.pos === 'GK' ? 3 : 0), c = g.C[p.c];
    if (old >= 39 || (old >= 34 && chance(g, c && p.a > c.lvl - 3 ? 0.12 : 0.5))) { if (p.c === myId) news.push(`${p.n} retires.`); keep(g, p); move(g, p, null); continue; }
    if (p.y > 0) continue;
    if (p.c === myId) { news.push(`${p.n}’s contract is up. He leaves for nothing.`); if (p.a < club(g).lvl - 12) { keep(g, p); move(g, p, null); } else K.join(g, p, '', p.w, 0); }
    else if (c) { if (p.a > c.lvl - 7 && chance(g, 0.82)) { p.y = rint(g, 2, 4); p.w = wageFor(p.a, p.age); } else K.join(g, p, '', p.w, 0); }
    else if (chance(g, 0.45)) { keep(g, p); move(g, p, null); }                         // unsigned for a year: moves abroad
  }
  for (const id in g.C) {                                            // clubs drift towards their natural size
    const c = g.C[id];
    if (c.tier) { c.B += norm(g, 0, 0.5); c.W += 0.4 * (clamp(c.B, TIER[c.tier] - 6, TIER[c.tier] + 10) - c.W) + norm(g, 0, 0.6); }
    if (id !== myId) { refill(g, c); const m = g.M[c.m]; if (m && m.age++ > 68) { m.c = ''; c.m = makeManager(g, c.W, id).i; g.M[c.m].at = g.year * 10; } }
  }
  for (const m of Object.values(g.M)) { if (!m.c) { m.age++; m.idle = (m.idle || 0) + 1; if (m.age > 68 || m.idle > 4) { keep(g, m); delete g.M[m.i]; } } else m.idle = 0; if (m.c && --m.yrs < 1) m.yrs = 2; }
  while (Object.values(g.M).filter(m => !m.c).length < 34) makeManager(g, 44 + rnd(g) * 38);
  let free = Object.values(g.P).filter(p => !p.c).length;
  for (; free < 45; free++) makePlayer(g, { pos: pick(g, Object.keys(NEED)), a: 42 + rnd(g) * 26, age: rint(g, 23, 33), y: 0 });
  settleLevels(g); newLeagues(g); newCup(g);
  openBooks(g);
  me.streak = hitLast ? (me.streak || 0) + 1 : 0; me.conf = clamp(me.conf * 0.65 + 60 * 0.35 + Math.min(me.streak * 4, 12), 0, 95); me.fans = me.fans * 0.8 + 11;
  say(g, `The ${label(g.year)} season begins.`);
  g.report = { news, why: [], games: [], cup: [], hurt: [], stage: 'jul' };
  deal(g);
  return g;
}
function refill(g, c) {                                              // keep the other 171 clubs realistic
  let ps = squad(g, c.id);
  const add = o => { const p = makePlayer(g, { c: c.id, ...o }); ps.push(p); return p; }, home = c.tier > 0;
  if (chance(g, 0.85)) add({ pos: pick(g, Object.keys(NEED)), age: 17, a: norm(g, c.W - 15, 3), p: norm(g, c.W - 1, 5), y: 3, home });
  for (const pos in MINPOS) while (ps.filter(p => p.pos === pos).length < MINPOS[pos]) add({ pos, age: rint(g, 19, 28), a: norm(g, c.W - 2, 2.5), y: rint(g, 2, 4), home });
  while (ps.length < 21) add({ pos: pick(g, Object.keys(NEED)), age: rint(g, 18, 27), a: norm(g, c.W - 4, 3), y: rint(g, 2, 4), home });
  while (ps.length > 27) { const w = ps.filter(p => ps.filter(q => q.pos === p.pos).length > MINPOS[p.pos]).sort((a, b) => a.p - b.p)[0] || ps[0]; K.join(g, w, '', w.w, 0); ps = ps.filter(p => p !== w); }
  for (let k = 0; k < 6; k++) {
    const s = strength(g, c, ps);
    if (s.s < c.W - 0.8) {                                           // sign someone better in the weakest spot
      const [low, slot] = s.xi.length ? s.xi.reduce((a, b) => (b[0].a < a[0].a ? b : a)) : [null, 'MF'];
      add({ pos: slot, age: rint(g, 21, 28), a: norm(g, Math.max(c.W + 1.5, (low ? low.a : 0) + 3), 1.5), y: rint(g, 2, 4), home });
      if (low && ps.length > 26) { K.join(g, low, '', low.w, 0); ps = ps.filter(p => p !== low); }
    } else if (s.s > c.W + 1.2 && s.xi.length) {                     // too good to keep: someone gets sold
      const p = s.xi.map(x => x[0]).sort((a, b) => b.a - a.a)[rint(g, 0, 3)], l = Object.values(g.C).filter(o => o.id !== c.id && o.id !== g.me.club && Math.abs(o.lvl - p.a) < 5 && squad(g, o.id).length < 27);
      if (!p || !l.length) break;
      K.join(g, p, pick(g, l).id, wageFor(p.a, p.age), rint(g, 2, 4)); ps = ps.filter(q => q !== p);
    } else break;
  }
  while (ps.length < 21) add({ pos: pick(g, Object.keys(NEED)), age: rint(g, 18, 23), a: norm(g, c.W - 7, 2), p: norm(g, c.W - 2, 3), y: rint(g, 2, 4), home });
}

// ---- departments ----
export const DEPT = { sc: ['Scouting', 'Narrower ranges and more reports each month.'], ac: ['Academy', 'Better youngsters each spring.'], tr: ['Training ground', 'Young players improve faster. Fewer injuries.'] };
export const deptCost = (g, k) => nice(g.me.grant0 * (0.1 + 0.07 * g.me.dept[k]));
export function upgrade(g, k) {
  const me = g.me, cost = deptCost(g, k);
  if (me.dept[k] >= 5) return { r: 'no', t: 'It’s already as good as it gets.' };
  if (me.up[k]) return { r: 'no', t: 'One improvement a season. The builders are still here.' };
  if (cost > me.kitty) return { r: 'cant', t: `It costs ${money(cost)} and the kitty is ${money(me.kitty)}.` };
  me.kitty -= cost; me.dept[k]++; me.up[k] = 1; if (k === 'sc') me.rep_++;
  return { r: 'yes', t: `${DEPT[k][0]} is now level ${me.dept[k]}.` };
}
export { STAGES, CUPR, DIV };
