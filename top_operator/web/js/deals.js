// Football business that turns up on your desk: other clubs' ideas, your scouts' finds, and players with something on their minds.
import { rnd, pick, chance, clamp, weighted, rint } from './rng.js';
import { value, nice, money, wage, surname } from './values.js';
import { fit, squad } from './sim.js';
import { feud } from './rivals.js';
import * as K from './market.js';
import { P, who, his, done, starts, pick2 } from './kit.js';

const { fx, club, boss, mine, stage, isOpen, lastDay, bill } = K;
export const inThree = (fee, up) => (fee ? `${money(fee)} ${up ? 'up front' : 'over three seasons'}` : 'Free transfer');
export const quote = (g, p) => { const y = p.age > 30 ? 2 : 4; return { id: p.i, fee: K.ask(g, p), w: K.wants(g, p, y), y, c: p.c }; };
export const still = (g, q) => q && P(g, q.id) && P(g, q.id).c === q.c;
export function quoteHint(g, q) {
  const p = P(g, q.id), over = bill(g) + q.w > g.me.cap;
  return `${p.n}, ${p.age}${g.C[p.c] ? `, ${g.C[p.c].s}` : ', free agent'}. ${inThree(q.fee)}, ${wage(q.w)}.${over ? ' Breaks the wage cap.' : ''}`;
}
const settled = (g, p) => p.new !== g.year && !p.loan && !p.home;     // properly yours, and here
const window_ = (g, w) => (isOpen(g) ? w : 0), keeps = g => (g.me.cut < 1 ? ` The owner keeps ${Math.round((1 - g.me.cut) * 100)}%.` : '');
const rivals = (g, id) => (feud(id, club(g).id) ? ' They’re rivals. The fans won’t like it.' : '');
const miss = (g, p) => { const m = boss(g), r = K.rank(g, p); return !m ? '' : r < 6 ? `He’s the last player ${surname(m.n)} would want to lose.` : r < 13 ? `${surname(m.n)} would rather keep him.` : `${surname(m.n)} wouldn’t miss him.`; };
const move = (g, d, cid, fee, up) => { const r = K.sell(g, d.id, cid, fee, up); return r.r === 'yes' ? done(r.t, r.chips) : { again: 1, t: r.t }; };

export const DEALS = {
  gem: {
    rest: 5, w: g => window_(g, lastDay(g) ? 0 : 1.6),
    make(g) {
      const l = Object.values(g.P).filter(p => p.c && p.c !== g.me.club && p.age <= 21 && p.p > club(g).lvl + 1 && p.a < club(g).lvl && p.k < 0.3 && p.new !== g.year && !K.feudWith(g, p) && K.keen(g, p) === 2);
      for (let i = 0; i < 12 && l.length; i++) { const p = pick(g, l), q = quote(g, p); if (!K.afford(g, q.fee, false, q.w)) return { a: q }; }
      return null;
    },
    view(g, d) {
      const p = P(g, d.a.id), ok = still(g, d.a), c = g.C[d.a.c];
      return { from: who(g, 'chief'), p: ok ? p.i : 0, t: pick2(d.a.id, ['Nobody else has noticed him', 'We’ve found one', 'One for the future']),
        b: ok ? `${pick2(d.a.id + 'b', ['“I’ve seen him twice and told nobody, not even at home.', '“I went to watch somebody else. I stopped watching somebody else.', '“I stood in the rain for this one, so please read to the end.'])} ${p.n}, ${p.age}, a ${his[p.pos]} at ${c.s}. He isn’t ready. When he is, we won’t be able to afford him.”` : '“Forget it. He’s gone somewhere else.”',
        o: [{ l: 'Sign him now', h: ok ? `${inThree(d.a.fee)}, ${wage(d.a.w)}. ${K.opinion(g, p).ok ? '' : 'Your manager wouldn’t play him yet.'}` : 'Too late.', x: ok ? K.afford(g, d.a.fee, false, d.a.w) : 'He’s already moved.' },
          { l: 'Send somebody to be certain', h: 'You’ll know exactly how good he is. So might others.', x: ok ? '' : 'He’s already moved.' }, { l: 'Leave him where he is', h: 'You can’t sign them all.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.a.id);
      if (i === 0) { const r = K.sign(g, p.i, d.a.fee, false, d.a.y, d.a.w); return r.r === 'yes' ? done(r.t, r.chips) : { again: 1, t: r.t }; }
      if (i === 1) { p.k = 0.75; if (chance(g, 0.35)) (g.neg[p.i] ||= { n: 0, x: 1 }).x *= 1.2; const v = K.view(g, p); return done(`The report’s in. He’s rated ${Math.round(v.mid)} and could reach ${Math.round((v.plo + v.phi) / 2)}. ${g.neg[p.i] && g.neg[p.i].x > 1 ? `${g.C[p.c].s} spotted your scout, and the price has gone up.` : 'You’ll find him in the market.'}`); }
      return done('“I’ll send you the clippings,” says your head of recruitment.');
    },
  },
  auction: {
    rest: 6, w: g => window_(g, 1.3),
    make(g) {
      const ps = mine(g).filter(p => p.age < 31 && settled(g, p)).sort((a, b) => b.a - a.a).slice(0, 14);
      for (let t = 0; t < 6 && ps.length; t++) {
        const p = weighted(g, ps, q => Math.sqrt(value(q)) * (q.ls ? 5 : 1)), l = [...new Set(K.buyers(g, p, 8).map(c => c.id))].filter(id => !feud(id, g.me.club));
        if (l.length > 1) { const f = value(p) * (1.02 + rnd(g) * 0.3); return { id: p.i, a: l[0], b: l[1], fa: nice(f * 1.08), fb: nice(f * 0.88) }; }
      }
      return null;
    },
    view(g, d) {
      const p = P(g, d.id), a = g.C[d.a], b = g.C[d.b];
      return { from: who(g, 'chief'), p: p.i, t: `Two clubs want ${surname(p.n)}`, b: `“${a.s} and ${b.s}, within an hour of each other. Neither knows about the other yet.” He’s ${p.age}, a ${his[p.pos]}. ${starts(g, p)} ${miss(g, p)} ${p.paid ? `You paid ${money(p.paid)}.` : ''}`,
        o: [{ l: `${a.s}: ${money(d.fa)}`, h: `Paid over three seasons.${keeps(g)}` }, { l: `${b.s}: ${money(d.fb)}`, h: `Less, but all of it now.${keeps(g)}` }, { l: 'Let each know about the other', h: 'Could go up a lot. Could go quiet.' }, { l: 'Tell both he’s staying', h: K.rank(g, p) < 8 ? 'The manager will thank you.' : 'You might not get two again.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.id), a = g.C[d.a], b = g.C[d.b];
      if (i === 0) return move(g, d, d.a, d.fa, 0);
      if (i === 1) return move(g, d, d.b, nice(d.fb / 0.9), 1);
      if (i === 3) { p.noBid = g.year * 10 + g.stage + 2; p.m = clamp(p.m - 5, 0, 100); return done(`${surname(p.n)} hears about both by the evening. He’s flattered, mostly.`, fx(g, { rel: K.rank(g, p) < 8 ? 5 : 0, fans: K.rank(g, p) < 5 ? 3 : 0 })); }
      const x = rnd(g);
      if (x < 0.45) { const r = move(g, d, d.b, nice(d.fa * 1.22), 0); return r.again ? r : done(`They go back and forth until one of them blinks. ${r.t}`, r.chips); }
      if (x < 0.75) { const r = move(g, d, d.a, nice(d.fa * 0.92), 0); return r.again ? r : done(`${b.s} drop out, and ${a.s} know it. ${r.t}`, r.chips); }
      p.noBid = g.year * 10 + g.stage + 2; return done('They compare notes. Both have found somebody cheaper.', fx(g, { rel: 2, conf: -2 }));
    },
  },
  swap: {
    rest: 7, w: g => window_(g, 1.3),
    make(g) {
      const m = boss(g), ps = mine(g).filter(p => p.age < 31 && settled(g, p)).sort((a, b) => b.a - a.a).slice(2, 16); if (!m) return null;
      for (let t = 0; t < 8 && ps.length; t++) {
        const p = pick(g, ps), c = K.buyers(g, p, 1)[0]; if (!c || !c.tier || feud(c.id, g.me.club)) continue;
        const l = squad(g, c.id).filter(q => q.age < 31 && q.new !== g.year && !q.home && K.keen(g, q) && fit(q, m) > 0 && q.a > club(g).lvl - 6 && value(q) < value(p) * 0.85 && value(q) > value(p) * 0.25); if (!l.length) continue;
        const q = pick(g, l), w = K.wants(g, q, 3); return { id: p.i, c: c.id, q: q.i, w, fee: nice(Math.max(10, (value(p) - value(q)) * (0.95 + rnd(g) * 0.35))) };
      }
      return null;
    },
    view(g, d) {
      const p = P(g, d.id), q = P(g, d.q), c = g.C[d.c], ok = q && q.c === d.c, v = ok && K.view(g, q), x = !ok ? 'The other player has already moved.' : bill(g) - p.w + d.w > g.me.cap * 1.1 ? 'You can’t fit the new man’s wages under the cap.' : '';
      return { from: { n: c.n, r: 'Exchange offer' }, p: ok ? q.i : 0, t: `${c.s} suggest a swap`, b: ok ? `They’d like ${p.n}. You’d get ${q.n}, ${q.age}, a ${his[q.pos]}, and ${money(d.fee)}. Your scouts rate him ${Math.round(v.lo)} to ${Math.round(v.hi)}. ${miss(g, p)}` : 'Part of the deal has fallen through.',
        o: [{ l: `Swap them, and take the ${money(d.fee)}`, h: ok ? `${surname(q.n)} would earn ${wage(d.w)}. ${surname(p.n)} earns ${wage(p.w)}.` : 'Off the table.', x }, { l: `Ask for ${money(nice(d.fee * 1.4))} instead`, h: 'They might stretch. They might stop ringing.', x }, { l: 'Keep the one you’ve got', h: 'You know what he’s like, at least.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.id), q = P(g, d.q), c = g.C[d.c];
      if (i === 2) return done(`${surname(p.n)} stays put.`, fx(g, { rel: K.rank(g, p) < 9 ? 3 : 0 }));
      if (i === 1 && !chance(g, 0.45)) { p.noBid = g.year * 10 + g.stage + 2; return done(`${c.s} thank you for your time and withdraw it.`); }
      const out = K.sell(g, p.i, c.id, i ? nice(d.fee * 1.4) : d.fee, 0); if (out.r !== 'yes') return { again: 1, t: out.t };
      const into = K.sign(g, q.i, 0, false, 3, d.w); return done(`${out.t} ${into.t}`, [...out.chips, ...(into.chips || [])]);
    },
  },
  kidbid: {
    rest: 7, w: g => window_(g, 1.2),
    make(g) {
      const l = mine(g).filter(p => p.age <= 20 && p.p > club(g).lvl + 1 && settled(g, p)).sort((a, b) => b.p - a.p).slice(0, 3); if (!l.length) return null;
      const p = pick(g, l), big = Object.values(g.C).filter(c => c.lvl > club(g).lvl + 4 && c.lvl < p.p + 8 && !feud(c.id, g.me.club)); if (!big.length) return null;
      return { id: p.i, c: pick(g, big).id, fee: nice(value(p) * (1.05 + rnd(g) * 0.4)) };
    },
    view(g, d) {
      const p = P(g, d.id), c = g.C[d.c];
      return { from: who(g, 'acad'), p: p.i, t: `${c.s} have come for ${surname(p.n)}`, b: `“He’s ${p.age}. They’ve offered ${money(d.fee)}, and they’ve sent him a hamper. We’ll see him on television either way. I’d like it to be in our shirt.”`,
        o: [{ l: `Sell him for ${money(d.fee)}`, h: `Paid over three seasons.${keeps(g)}` }, { l: `Take ${money(nice(d.fee * 0.75))}, and a quarter of the next fee`, h: 'If they sell him on, you get a share.' }, { l: 'Move him up to the first-team group', h: 'He’ll improve faster, and he’ll know you believed in him.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.id);
      if (i === 2) { p.ft = 1; p.m = clamp(p.m + 18, 0, 100); p.noBid = g.year * 10 + g.stage + 4; return done(`${surname(p.n)} gets a peg in the first-team dressing room. The hamper’s gone by lunch.`, fx(g, { fans: 4, conf: -2 })); }
      const r = move(g, d, d.c, i ? nice(d.fee * 0.75) : d.fee, 0); if (!r.again && i) { p.so = g.me.club; r.t += ' You’ll get a quarter of whatever comes next.'; } return r;
    },
  },
  loanin: {
    rest: 5, w: g => window_(g, 1.5),
    make(g) {
      const m = boss(g), me = club(g), nd = m ? new Set(mine(g).filter(p => !p.inj && !p.loan).map(p => p.pos)) : null; if (!m) return null;
      const l = Object.values(g.P).filter(p => { const c = g.C[p.c]; return c && c.id !== me.id && p.age >= 18 && p.age <= 23 && c.lvl > me.lvl + 3 && p.a > me.lvl - 3 && p.a < Math.min(me.lvl + 4, c.lvl - 1) && p.new !== g.year && !p.home && !feud(c.id, me.id) && fit(p, m) > 0; });
      if (!l.length || !nd.size) return null;
      const gap = p => mine(g).filter(q => q.pos === p.pos && q.a > p.a).length, p = l.sort((a, b) => gap(a) - gap(b))[rint(g, 0, Math.min(5, l.length - 1))];
      return { a: { id: p.i, c: p.c }, w: Math.max(0.2, Math.round(p.w * 50) / 100) };
    },
    view(g, d) {
      const p = P(g, d.a.id), c = g.C[d.a.c], ok = still(g, d.a), over = w => (!ok ? 'He’s already moved.' : bill(g) + w > g.me.cap * 1.1 ? 'You can’t fit his wages under the cap.' : '');
      return { from: { n: c.n, r: 'Loan offer' }, p: ok ? p.i : 0, t: `${c.s} have a player who needs games`, b: ok ? `${p.n}, ${p.age}, a ${his[p.pos]}. He’d be yours until the summer, then he goes back. They want you to pay half his wages. ${K.opinion(g, p).t}` : 'They’ve sent him somewhere else.',
        o: [{ l: 'Take him', h: `No fee, ${wage(d.w)}. You can’t sell him or keep him.`, x: over(d.w) }, { l: 'Take him if they pay all of it', h: 'Worth asking.', x: over(0) }, { l: 'Say no thank you', h: 'Your own players keep their places.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.a.id), c = g.C[d.a.c]; if (i === 2) return done(`${surname(p.n)} goes somewhere else for the year.`);
      if (i === 1 && !chance(g, 0.45)) return done(`${c.s} find somebody who’ll pay their half.`);
      const op = K.opinion(g, p), w0 = p.w, y0 = p.y; K.join(g, p, g.me.club, i ? 0 : d.w, 1);
      Object.assign(p, { home: c.id, hw: w0, hy: y0, new: g.year, noRenew: 1 }); g.me.in.push([p.i, p.n, 0]); K.say(g, `${p.n} joins on loan from ${c.s}.`);
      return done(`${surname(p.n)} is yours until the summer. ${op.t}`, fx(g, { rel: op.ok === 2 ? 5 : op.ok ? 2 : -3, fans: 1 }));
    },
  },
  captain: {
    rest: 27, w: g => (boss(g) && ['jul', 'aug', 'oct', 'jan'].includes(stage(g).k) ? 1.2 : 0),
    make(g) { const l = mine(g).filter(p => p.age >= 24 && !p.loan && !p.home && p.pos !== 'GK').sort((a, b) => b.a - a.a).slice(0, 12); if (l.length < 4) return null; const x = l.slice().sort((a, b) => fit(b, boss(g)) - fit(a, boss(g)) || b.a - a.a)[0], y = l.filter(p => p !== x).sort((a, b) => b.m + b.age - a.m - a.age)[0]; return { id: x.i, y: y.i }; },
    view(g, d) {
      const x = P(g, d.id), y = P(g, d.y), m = surname(boss(g).n);
      return { from: who(g, 'asst'), t: 'Who gets the armband?', b: `“${m} has ${x.n} in mind. The dressing room would rather it was ${y.n}. Nobody’s fallen out yet. I said you’d have a view.”`,
        o: [{ l: `Back the manager: ${surname(x.n)}`, h: 'The dressing room will get used to it.' }, { l: `Back the players: ${surname(y.n)}`, h: 'The manager will remember.' }, { l: 'Let them vote on it', h: 'Fair. Out of your hands.' }] };
    },
    act(g, d, i) {
      const x = P(g, d.id), y = P(g, d.y), up = (p, n) => { if (p) p.m = clamp(p.m + n, 0, 100); };
      if (i === 0) { up(x, 12); up(y, -10); return done(`${x.n} leads them out on Saturday.`, fx(g, { rel: 6, mood: -3 })); }
      if (i === 1) { up(y, 12); up(x, -8); return done(`${y.n} leads them out on Saturday, to a lot of noise from the dressing room.`, fx(g, { rel: -6, mood: 5 })); }
      const w = chance(g, 0.65) ? y : x; up(w, 10); return done(`It takes two counts. ${w.n} wins it.`, fx(g, { mood: 3, rel: w === x ? 2 : -2 }));
    },
  },
  wantaway: {
    rest: 7, w: g => (['jul', 'aug', 'nov', 'jan'].includes(stage(g).k) ? 1.3 : 0),
    make(g) { const l = mine(g).filter(p => p.a > club(g).lvl + 1.5 && p.age >= 21 && p.age <= 30 && settled(g, p) && p.sg !== g.year && p.y > 1 && !p.ls && K.rank(g, p) < 8); if (!l.length) return null; const p = pick(g, l); return { id: p.i, w: nice(Math.max(K.renewAsk(g, p) * 1.12, p.w * 1.2)) }; },
    view(g, d) {
      const p = P(g, d.id), m = boss(g), top = club(g).tier === 1;
      return { from: { n: g.me.staff.agent, r: `${surname(p.n)}’s agent` }, p: p.i, t: `${surname(p.n)} is looking upwards`, b: `He’s been happy here, but he’d like to play ${top ? 'in Europe every year' : 'in a higher division'} before he’s much older. His agent thought you’d rather be told than read it. ${starts(g, p)} ${m && K.rank(g, p) < 5 ? `${surname(m.n)} builds the team around him.` : ''}`,
        o: [{ l: `A new deal at ${wage(d.w)}`, h: `He earns ${wage(p.w)}. It would settle him.` }, { l: 'Agree to let him go for the right price', h: 'Clubs will hear about it.' }, { l: 'Remind him he has a contract', h: `Until ${g.year + p.y}. He’ll sulk. The fans will be with you.` }] };
    },
    act(g, d, i) {
      const p = P(g, d.id);
      if (i === 0) { const r = K.renew(g, p.i, d.w, 4); return r.r === 'yes' ? done(r.t, r.chips) : { again: 1, t: r.t }; }
      if (i === 1) { p.ls = 1; p.m = clamp(p.m + 10, 0, 100); return done('His agent shakes your hand twice. The phone will start soon.', fx(g, { rel: -4, fans: -2 })); }
      p.m = clamp(p.m - 20, 0, 100); return done('He takes it badly for a few days, then gets on with it. The fans sing about the contract.', fx(g, { fans: 4, rel: 2 }));
    },
  },
};
