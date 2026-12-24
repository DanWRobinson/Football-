// What lands on your desk. Each card has make (the facts, saved), view (the words) and act (what you chose).
import { rnd, rint, pick, norm, chance, clamp, weighted, shuffle } from './rng.js';
import { value, wageFor, nice, money, wage, TRAIT, STYLE, FORM, surname, ord } from './values.js';
import { fit, eye, posOf, RULES, ROUNDS } from './sim.js';
import { makePlayer, makeManager } from './world.js';
import { person, anyone } from './names.js';
import { feud, shun } from './rivals.js';
import { quality, severance, suits, price, welcome, leave, appoint, sackManager } from './bosses.js';
import { now } from './record.js';
import * as K from './market.js';
import { P, who, mgr, own, unit, cash, low1, his, AT, later, done, starts, pick2, abs, staffUp, mkStaff } from './kit.js';
import { DEALS, quote, still, quoteHint } from './deals.js';
import { STORIES } from './stories.js';

const { fx, club, boss, mine, stage, isOpen, lastDay, bill } = K;
const say = (d, key, l) => (d.v === undefined ? pick2(key, l) : l[d.v % l.length]);      // several ways to put the same thing

// ---- targets for the manager and the scouts ----
export function needs(g) {                                           // positions, weakest first, in the manager's eyes
  const m = boss(g), ps = mine(g), lvl = club(g).lvl, out = [];
  for (const pos in FORM[m.f].s) {
    const n = FORM[m.f].s[pos];
    if (!n) continue;
    const e = ps.filter(p => p.pos === pos && !p.inj).map(p => eye(p, pos, m)).sort((a, b) => b - a);
    out.push({ pos, gap: lvl - (e[n - 1] ?? lvl - 14) + (e.length <= n ? 3 : 0) });
  }
  return out.sort((a, b) => b.gap - a.gap);
}
function targets(g, pos) {
  const m = boss(g), me = g.me, ps = mine(g).filter(p => p.pos === pos).map(p => eye(p, pos, m)).sort((a, b) => b - a);
  const bar = ps[Math.max(0, FORM[m.f].s[pos] - 1)] ?? club(g).lvl - 8, room = me.cap * 1.1 - bill(g), most = Math.min(me.kitty, me.grant * 1.1 - me.owe[0] + me.due[0]) * 3;
  let a = null, as = -1e9, b = null, bs = -1e9;
  for (const id in g.P) {
    const p = g.P[id];
    if (p.pos !== pos || p.c === me.club || p.new === g.year || K.feudWith(g, p) || !K.keen(g, p)) continue;
    const e = eye(p, pos, m);
    if (e < bar - 1 && p.age > 22) continue;
    const fee = K.ask(g, p), w = K.wants(g, p);
    if (fee > most || w > room || K.signOn(g, p) > me.kitty) continue;
    const s = e + (fit(p, m) - 1) * 2 - fee / Math.max(most, 1) * 2 - Math.max(0, p.age - 30) + rnd(g) * 2;
    if (e > bar + 0.5 && p.age > 22 && s > as) { as = s; a = p; }
    const v = p.p + rnd(g) * 5 - fee / Math.max(most, 1) * 14;
    if (p.age <= 22 && p.p > club(g).lvl - 1 && v > bs) { bs = v; b = p; }
  }
  return [a, b];
}
export const CARDS = {
  // ================= the job itself =================
  hire: {
    make(g) {
      const c = club(g), pool = Object.values(g.M).filter(m => !m.c && Math.abs(m.q - c.lvl) < 9 && !shun(g, m, c.id));
      while (pool.length < 4 || !pool.some(m => !price(g, m))) pool.push(makeManager(g, c.lvl - 1));
      const pickd = [], styles = new Set(), free = m => !price(g, m), l = shuffle(g, pool), first = l.find(free);          // at least one costs nothing
      for (const m of [first, ...l]) if (pickd.length < 4 && !styles.has(m.st)) { styles.add(m.st); pickd.push(m.i); }
      for (const m of l) if (pickd.length < 3 && !pickd.includes(m.i)) pickd.push(m.i);
      return { l: pickd };
    },
    view(g, d) {
      return { from: who(g, 'chief'), t: 'You need a manager', b: `The ${club(g).s} job is open. These are the best of those out of work. Whoever you pick will want players who suit his football, so check how many of your best 16 fit.`,
        o: d.l.map(i => { const m = g.M[i], fee = price(g, m);
          return { l: m.n, h: `${STYLE[m.st].n}, ${FORM[m.f].n}. ${quality(g, m)}. ${m.y > 0.65 ? 'Trusts young players. ' : m.y < 0.3 ? 'Prefers experience. ' : ''}${m.d > 0.65 ? 'Demanding. ' : ''}Suits ${suits(g, m)} of your best 16.${fee ? ` Wants ${money(fee)} to sign.` : ''}`, m: i, x: fee && fee > g.me.kitty ? `He wants ${money(fee)} to sign and the kitty is ${money(g.me.kitty)}.` : '' }; }) };
    },
    act(g, d, i) { const m = g.M[d.l[i]], fee = price(g, m); appoint(g, m); return done(`${m.n} is your manager. ${pick(g, ['He asks for the scouting reports before he asks where to park.', 'He’s on the training pitch within the hour.', 'By lunchtime he’s moved every magnet on the tactics board.'])}`, welcome(g, m, fee)); },
  },
  want: {
    w: g => (isOpen(g) && boss(g) && stage(g).k !== 'jul' ? 3 : stage(g).k === 'jul' ? 4 : 0),
    make(g) {
      const nd = needs(g).slice(0, 3);
      for (const { pos } of nd) {
        const [a, b] = targets(g, pos);
        if (a || b) return { pos, v: rint(g, 0, 999), n: g.me.in.length, a: a && { ...quote(g, a), c: a.c }, b: b && b !== a ? { ...quote(g, b), c: b.c } : null };
      }
      return null;
    },
    view(g, d) {
      const m = boss(g), n = his[d.pos], last = lastDay(g), A = still(g, d.a), B = still(g, d.b), o = [];
      const v = B ? K.view(g, P(g, d.b.id)) : null;
      if (A) o.push({ k: 'a', l: `Back him: sign ${surname(P(g, d.a.id).n)}`, h: quoteHint(g, d.a), x: K.afford(g, d.a.fee, false, d.a.w), p: d.a.id });
      if (B) o.push({ k: 'b', l: `Offer your scouts’ pick: ${surname(P(g, d.b.id).n)}`, h: `${quoteHint(g, d.b)} ${v.phi > club(g).lvl + 4 ? 'Could become better than anyone you have.' : 'One for later.'} ${K.opinion(g, P(g, d.b.id)).ok ? '' : 'Your manager wouldn’t play him.'}`, x: K.afford(g, d.b.fee, false, d.b.w), p: d.b.id });
      if (!last) o.push({ k: 'c', l: 'Tell him he’ll have one by the deadline', h: 'He’ll hold you to it.' });
      o.push({ k: 'd', l: 'Say no', h: m.d > 0.6 ? 'He won’t take it well.' : 'He’ll be disappointed.' });
      return { from: mgr(g), t: last ? `He wants a ${n} tonight` : say(d, 'x', [`He wants a ${n}`, `Your manager needs a ${n}`, `A gap ${AT[d.pos]}`, `Can you find him a ${n}?`]), b: say(d, d.pos + m.i, [`You’re short ${AT[d.pos]} and everyone can see it. He’d like one who can play his way.`, `It isn’t a long list. One ${n}, ready to play. That’s all.`, `He’s been through what you’ve got ${AT[d.pos]} and he doesn’t think it’s enough.`,
        `He’s drawn next season’s team on a whiteboard. There’s a question mark ${AT[d.pos]}.`, `He came to talk about parking and ended up talking about who plays ${AT[d.pos]}.`, `He’s left a note on your desk with one position on it, underlined twice: ${n}.`, `He’s happy with most of the team. He isn’t happy ${AT[d.pos]}.`,
        `One injury ${AT[d.pos]} and he’d be asking the kit man to play. He’d like you to do something about it.`, `He’s sent you a clip of last season’s worst moment ${AT[d.pos]}, with no message.`]), o };
    },
    act(g, d, i, k) {
      if (k === 'a' || k === 'b') {
        const q = d[k], r = K.sign(g, q.id, q.fee, false, q.y, q.w, k === 'a' ? 1 : 0);
        if (r.r !== 'yes') return { again: 1, t: r.t };
        return done(r.t, r.chips);
      }
      if (k === 'c') { later(g, 'pos', { pos: d.pos, n: g.me.in.length }); return done('He writes the date in his diary. In pen.', fx(g, { rel: 3 })); }
      const m = boss(g);
      return done(m.d > 0.6 ? 'He doesn’t argue. He doesn’t finish his coffee either.' : 'He’ll work with what he’s got.', fx(g, { rel: -Math.round(6 + m.d * 9), conf: 1 }));
    },
  },
  bid: {
    w: g => (isOpen(g) ? 3 : 0),
    make(g) {
      const ps = mine(g).filter(p => p.age < 33 && p.new !== g.year && !p.loan && !p.home && (p.noBid || 0) < g.year * 10 + g.stage).sort((a, b) => b.a - a.a).slice(0, 16);
      for (let t = 0; t < 6; t++) {
        const p = weighted(g, ps, q => Math.sqrt(value(q)) * (q.ls ? 6 : 1) * (q.m < 35 ? 2 : 1)), c = p && K.buyers(g, p, 1)[0];
        if (c) return { id: p.i, v: rint(g, 0, 999), c: c.id, fee: nice(value(p) * (0.95 + rnd(g) * 0.45) * (lastDay(g) ? 1.15 : 1)), up: chance(g, 0.3) ? 1 : 0 };
      }
      return null;
    },
    view(g, d) {
      const p = P(g, d.id), c = g.C[d.c], m = boss(g), r = K.rank(g, p), more = nice(d.fee * 1.25), bigger = c.lvl > club(g).lvl + 2, hot = feud(c.id, club(g).id) ? ' They’re rivals. The fans won’t like it.' : '';
      return { from: { n: c.n, r: 'Bid received' }, p: p.i, t: say(d, 'x', [`${c.s} want ${surname(p.n)}`, `An offer for ${surname(p.n)}`, `${c.s} have rung about ${surname(p.n)}`, `Would you sell ${surname(p.n)}?`]),
        b: `${say(d, 'x', [`${money(d.fee)} for your ${p.age}-year-old ${his[p.pos]}`, `They’ve watched your ${his[p.pos]} four times this month and they’ve put ${money(d.fee)} on the table`, `It came by email with no greeting: ${money(d.fee)} for a ${his[p.pos]} of ${p.age}`, `Their director of football calls it a fair price. It’s ${money(d.fee)}, and he’s ${p.age}`, `They’ve lost a ${his[p.pos]} of their own and they like yours. They’re offering ${money(d.fee)}`])}${lastDay(g) ? ', and the window shuts tonight' : ''}. ${starts(g, p)} ${m ? (r < 6 ? `He’s the last player ${surname(m.n)} would want to lose.` : r < 13 ? `${surname(m.n)} would rather keep him.` : `${surname(m.n)} wouldn’t miss him.`) : ''} ${p.paid ? `You paid ${money(p.paid)}.` : ''}`,
        o: [{ l: `Sell him for ${money(d.up ? nice(d.fee * 0.9) : d.fee)}`, h: (d.up ? 'They’ll pay it all now.' : 'Paid over three seasons.' + (g.me.cut < 1 ? ` The owner keeps ${Math.round((1 - g.me.cut) * 100)}%.` : '')) + hot },
          { l: `Hold out for ${money(more)}`, h: 'They might pay. They might walk.' },
          { l: 'Turn it down', h: bigger ? 'It’s a bigger club. He may sulk.' : 'He’s staying.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.id), c = g.C[d.c], bigger = c.lvl > club(g).lvl + 2, no = () => { p.noBid = g.year * 10 + g.stage + 2; if (bigger) p.m = clamp(p.m - 14, 0, 100); };
      if (i === 2) { no(); return done(bigger ? `${surname(p.n)} wanted to hear them out. He’s not happy.` : `${surname(p.n)} never knew.`, fx(g, { rel: K.rank(g, p) < 8 ? 4 : 0, fans: K.rank(g, p) < 4 ? 3 : 0 })); }
      let fee = d.fee;
      if (i === 1) {
        if (rnd(g) < 0.42) fee = nice(d.fee * 1.25);
        else { no(); return done(`${c.s} walk away. They’ve moved on to someone else.`, fx(g, { rel: 2 })); }
      }
      const r = K.sell(g, p.i, c.id, fee, d.up);
      return done((i === 1 ? 'They blink first. ' : '') + r.t, r.chips);
    },
  },
  renew: {
    w: g => (['oct', 'nov', 'jan', 'mar', 'jul'].includes(stage(g).k) ? 3.2 : 0),
    make(g) {
      const p = mine(g).filter(q => q.y <= (stage(g).k === 'jul' ? 2 : 1) && !q.noRenew && q.sg !== g.year && !q.home && q.a > club(g).lvl - 6 && q.age < 35).sort((a, b) => value({ ...b, y: 3 }) - value({ ...a, y: 3 }))[0];
      if (!p) return null;
      return { id: p.i, v: rint(g, 0, 999), w: K.renewAsk(g, p), y: p.age >= 31 ? 2 : p.age >= 28 ? 3 : 4, rc: nice(value({ ...p, y: 3 }) * 1.35) };
    },
    view(g, d) {
      const p = P(g, d.id), full = value({ ...p, y: 3 }), over = bill(g) - p.w + d.w > g.me.cap;
      return { from: { n: g.me.staff.agent, r: `${surname(p.n)}’s agent` }, p: p.i, t: say(d, 'x', [`${surname(p.n)}’s contract is running down`, `Time to talk about ${surname(p.n)}`, `${surname(p.n)} hasn’t signed yet`, `A new deal for ${surname(p.n)}?`]),
        b: `${say(d, 'x', ['', 'His agent has booked your meeting room without asking.', 'Other clubs can read a calendar too.', 'His agent has brought a folder, and a second folder.', ''])} He has ${p.y === 1 ? 'until the summer' : `${p.y} years`} left. He earns ${wage(p.w)} and wants ${wage(d.w)}. ${starts(g, p)} Signed up he’s worth about ${money(nice(full))}. ${p.y === 1 ? 'If it runs out he leaves for nothing.' : ''}`,
        o: [{ l: `Give him ${d.y} years at ${wage(d.w)}`, h: over ? 'Breaks the wage cap.' : 'What he’s asking for.' },
          { l: `Offer ${wage(nice(d.w * 0.88))} and a release clause`, h: `Cheaper, but any club that bids ${money(d.rc)} can take him.` },
          { l: `Offer ${wage(nice(d.w * 0.88))} and nothing else`, h: p.m > 60 ? 'He’s happy here. It could work.' : 'He’s unhappy enough to say no.' },
          { l: 'Let it run', h: p.y === 1 ? 'He could walk away free in the summer.' : 'You can come back to it.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.id), low = nice(d.w * 0.88);
      if (i === 3) { p.noRenew = 1; p.m = clamp(p.m - 8, 0, 100); return done('His agent says he’ll keep his options open.', fx(g, { rel: K.rank(g, p) < 8 ? -3 : 0 })); }
      if (i === 2 && rnd(g) > 0.15 + p.m / 160) { p.noRenew = 1; p.m = clamp(p.m - 12, 0, 100); return done(`${surname(p.n)} turns it down, and word of the offer gets round the dressing room.`, fx(g, { mood: -2 })); }
      const r = K.renew(g, p.i, i === 0 ? d.w : low, d.y, i === 1 ? d.rc : 0);
      if (r.r !== 'yes') return { again: 1, t: r.t };
      return done(r.t, r.chips);
    },
  },
  bench: { rest: 2,
    w: g => (['oct', 'nov', 'jan', 'mar'].includes(stage(g).k) ? 2.4 : 0),
    make(g) { const p = mine(g).filter(q => q.m < 38 && q.age > 20 && !q.home && K.rank(g, q) < 18 && !q.moan).sort((a, b) => a.m - b.m)[0]; return p ? { id: p.i, v: rint(g, 0, 999), st: p.st } : null; },
    view(g, d) {
      const p = P(g, d.id), m = boss(g), f = m ? fit(p, m) : 1;
      return { from: { n: p.n, r: 'Player' }, p: p.i, t: say(d, 'x', [`${surname(p.n)} wants to know where he stands`, `${surname(p.n)} isn’t happy`, `${surname(p.n)} is outside your office`]), b: `${starts(g, p)} ${m && f === 0 ? `He doesn’t suit ${surname(m.n)}’s football and he knows it.` : 'Others are ahead of him.'} ${say(d, 'x', ['He’d like an answer from you.', 'He’s been patient. He’d like to know what for.', 'He’s asked for ten minutes of your time.', 'He’d rather hear it from you than read it.'])}`,
        o: [{ l: 'Promise he’ll play more', h: 'You’ll have to lean on the manager.' }, { l: 'Tell him he can go', h: 'Clubs will hear he’s available.' }, { l: 'Tell him to earn it', h: 'Honest. He might not like it.' }] };
    },
    act(g, d, i) {
      const p = P(g, d.id); p.moan = 1;
      if (i === 0) { p.m += 18; p.won = 1; later(g, 'play', { id: p.i }); return done(`He leaves smiling. ${boss(g) ? surname(boss(g).n) : 'The manager'} isn’t when he hears.`, fx(g, { rel: -7 })); }
      if (i === 1) { p.ls = 1; p.m += 6; return done('He takes it well. His agent is on the phone before he’s out of the building.'); }
      if (rnd(g) < 0.45) { p.m += 14; return done('He nods. He’s first in for training the next morning.'); }
      p.m -= 8; return done('He says nothing, and says it loudly.', fx(g, { mood: -2 }));
    },
  },
  sackq: {
    must: 1,
    w: g => { const m = boss(g), t = g.me.tgt, ps = posOf(g, club(g).id); return m && ['oct', 'nov', 'jan', 'feb', 'mar'].includes(stage(g).k) && (ps - mid(g, t) >= 5 || (g.me.conf < 26 && ps > mid(g, t))) && m.since !== g.year * 10 + g.stage && g.me.lastq !== g.stage && g.me.newm !== g.year ? 5 : 0; },
    make(g) { g.me.lastq = g.stage; g.me.lastq2 = g.stage + 1; return { pos: posOf(g, club(g).id) }; },
    view(g, d) {
      const m = boss(g), pay = severance(g, m), s = now(g, m);
      return { from: own(g), t: `Is it time for ${surname(m.n)} to go?`, b: `“We’re ${ord(d.pos)}. I asked you to ${low1(g.me.tgt.t)}. You chose to stand by him${m.since ? '' : ' when you arrived'}. Tell me why I shouldn’t ask for his keys.”${s.n > 3 ? ` He has ${s.pts} points from ${s.n} games. A squad like yours would usually have about ${Math.round(s.xp)}.` : ''}`,
        o: [{ l: `Sack ${surname(m.n)}`, h: `Costs ${money(pay)}. It buys you time, and the next one is on you.` }, { l: 'Back him in public', h: 'He’ll fight for you. If it goes wrong, you both go.' }, { l: 'Ask for three more games', h: 'Everyone will know what that means.' }] };
    },
    act(g, d, i) {
      const m = boss(g);
      if (i === 0) return { ...sackManager(g), };
      if (i === 1) { return done(`“My door’s open and his job is safe.” ${surname(m.n)} rings to say thank you.`, fx(g, { rel: 14, conf: -7, mood: 4 })); }
      return done(`${surname(m.n)} reads it in the paper before you’ve rung him.`, fx(g, { rel: -14, conf: -1, mood: -3 }));
    },
  },
  poach: { rest: 9,
    w: g => (boss(g) && ['jul', 'nov', 'jan', 'mar'].includes(stage(g).k) && posOf(g, club(g).id) <= mid(g, g.me.tgt) - 2 && !g.me.poached ? 2 : 0),
    make(g) { const m = boss(g), l = Object.values(g.C).filter(c => c.tier && c.lvl > club(g).lvl + 3 && c.lvl < m.q + 9 && !feud(c.id, club(g).id)); if (!l.length) return null; g.me.poached = 1; return { c: pick(g, l).id, comp: cash(g, 28 + rint(g, 0, 20)) }; },
    view(g, d) {
      const m = boss(g), c = g.C[d.c];
      return { from: { n: c.n, r: 'Official approach' }, t: `${c.s} want your manager`, b: `They’ve asked for permission to talk to ${m.n}. They’ll pay ${money(d.comp)} compensation. ${m.rel > 65 ? 'He seems happy here. It would help to hear that you want him to stay.' : 'He hasn’t said which way he’s leaning.'}`,
        o: [{ l: 'Refuse permission', h: m.rel > 60 ? 'He’ll probably accept it.' : 'You’ll have a manager who wants to be elsewhere.' }, { l: `New deal, and ${money(cash(g, 10))} for his staff`, h: 'Shows him he matters.' }, { l: `Take the ${money(d.comp)}`, h: 'You’ll need a new manager straight away.' }] };
    },
    act(g, d, i) {
      const m = boss(g), c = g.C[d.c];
      if (i === 0) return m.rel > 60 ? done('He gets on with training. He wasn’t going anyway.', fx(g, { rel: -2, fans: 3 })) : done('He turns up on time and says very little.', fx(g, { rel: -18, fans: 2 }));
      if (i === 1) { m.yrs = 3; return done('He signs in front of the cameras, scarf and all.', fx(g, { rel: 14, cash: -cash(g, 10), fans: 4 })); }
      const chips = fx(g, { cash: d.comp, fans: -7 }); leave(g, m, c.id); return { ...done(`${m.n} is their manager by teatime.`, chips), next: 'hire' };
    },
  },
  quits: {
    must: 1, w: g => (boss(g) && boss(g).rel < 14 ? 9 : 0), make: () => ({}),
    view(g) { const m = boss(g); return { from: mgr(g), t: 'He’s had enough', b: 'He has asked you for things all season and been given reasons instead. His resignation letter is on your desk. It’s short.', o: [{ l: `Beg him to stay, with ${money(cash(g, 12))} for his staff`, h: 'He might.' }, { l: 'Accept his resignation', h: 'No pay-off. You need a new manager.' }] }; },
    act(g, d, i) {
      const m = boss(g);
      if (i === 0 && rnd(g) < 0.6) return done('He puts the letter back in his pocket. He doesn’t tear it up.', fx(g, { rel: 24, cash: -cash(g, 12), conf: -2 }));
      leave(g, m, ''); return { ...done(`${i === 0 ? 'He hears you out, then goes anyway. ' : ''}${surname(m.n)} clears his office before lunch.`, fx(g, { fans: -4, conf: -5 })), next: 'hire' };
    },
  },
  warn: {
    must: 1, w: g => (g.me.conf < 24 && !g.me.warned && g.stage > 1 ? 8 : 0), make(g) { g.me.warned = 1; return {}; },
    view(g) { return { from: own(g), t: 'A quiet word', b: `“I like you. I’m running out of reasons to. I want us to ${low1(g.me.tgt.t)} and I don’t see it happening. What are you going to do about it?”`, o: [{ l: 'Give me until the end of the season', h: 'Buys a little time.' }, { l: `Offer to cut your budget by ${money(cash(g, 15))}`, h: 'Shows willing, and leaves you less to fix it with.' }, { l: 'Tell them they set the target too high', h: 'True, perhaps. Brave, certainly.' }] }; },
    act(g, d, i) { return i === 0 ? done('“Then make it count.”', fx(g, { conf: 6 })) : i === 1 ? done('“At least you’re serious.”', fx(g, { conf: 13, cash: -cash(g, 15) })) : chance(g, 0.35) ? done('A long pause. “You might have a point.”', fx(g, { conf: 14 })) : done('“I’ll remember that.”', fx(g, { conf: -7 })); },
  },
  broke: {
    must: 1, w: g => (g.me.kitty < -unit(g) * 2 && isOpen(g) && !lastDay(g) ? 7 : 0), make: () => ({}),
    view(g) { return { from: who(g, 'fin'), t: 'We’ve spent money we don’t have', b: `“Instalments on old signings have eaten this season’s budget. We’re ${money(-g.me.kitty)} short. Either you sell someone by the deadline or I have to tell the owner.”`, o: [{ l: 'I’ll sell someone', h: 'If the kitty is still short at the deadline, the owner hears about it.' }, { l: 'Borrow from next season', h: 'Costs 20% more than you borrow.' }, { l: 'Tell the owner yourself', h: 'Better from you than from the accounts.' }] }; },
    act(g, d, i) {
      if (i === 0) { later(g, 'debt', {}); return done('“I’ll hold them off until the deadline.”'); }
      if (i === 1) { const x = -g.me.kitty; g.me.kitty = 0; g.me.owe[0] += x * 1.2; return done(`Next season starts ${money(x * 1.2)} lighter.`); }
      const x = -g.me.kitty * 0.7; return done('A cheque arrives. So does a reminder that it won’t happen twice.', fx(g, { conf: -13, cash: x }));
    },
  },
  intake: {
    must: 1, w: g => (stage(g).k === 'mar' ? 6 : 0),
    make(g) {
      const c = club(g), ac = g.me.dept.ac + (g.me.crop || 0), l = [];
      for (let i = 0; i < 3; i++) l.push(makePlayer(g, { c: c.id, pos: pick(g, ['GK', 'CB', 'CB', 'FB', 'MF', 'MF', 'WG', 'ST', 'ST']), age: rint(g, 16, 18), a: norm(g, c.lvl - 17 + ac, 3), p: norm(g, c.lvl - 6 + ac * 1.8, 5.5), nat: chance(g, 0.8) ? 'ENG' : undefined, y: 3 }));
      for (const p of l) { p.hg = 1; p.w = Math.max(0.15, p.w * 0.3); p.k = 0; }
      g.me.crop = 0; return { l: l.map(p => p.i), v: rint(g, 0, 999) };
    },
    view(g, d) { return { from: who(g, 'acad'), t: 'Three lads, one place in the first-team group', b: `${say(d, 'x', ['“They all get a scholarship.', '“I’ve known all three since they were nine, so I’m no use to you.', '“They’ve been told somebody’s deciding today. They’ve all had a haircut.', '“One’s mum has already rung.'])} Only one can train with the first team, and that’s the one who’ll come on fastest. Your call.”`, o: d.l.map(i => { const p = P(g, i), k = kidView(g, p); return { l: `${p.n}, ${p.age}, ${his[p.pos]}`, h: `${p.t.map(x => TRAIT[x]).join(' and ').toLowerCase().replace(/^./, x => x.toUpperCase())}. ${k}`, p: i }; }) }; },
    act(g, d, i) { const p = P(g, d.l[i]); p.a += 3; p.p = Math.max(p.p + 2, p.a); p.ft = 1; return done(`${surname(p.n)} gets a peg in the first-team dressing room. The other two go back to the under-18s.`); },
  },

  // ================= stories: invented people only =================
  setpiece: { rest: 18,
    w: g => (['aug', 'oct', 'nov'].includes(stage(g).k) && !g.me.sp ? 1 : 0), make: g => ({ n: anyone(g) }),
    view(g, d) { return { from: who(g, 'data'), t: 'A set-piece coach is available', b: `“We’ve been average at corners for years. ${d.n} has never been average at corners. It’s the cheapest goals you’ll ever buy, but the coaching staff will roll their eyes.”`, o: [{ l: `Hire ${surname(d.n)} for ${money(cash(g, 9))}`, h: 'A few more goals this season.' }, { l: 'Leave the staff alone', h: 'Keeps the manager happy.' }] }; },
    act(g, d, i) { if (i) return done('“Fine. We’ll keep hitting the first defender.”', fx(g, { rel: 3 })); g.me.sp = 1; g.me.boost += 0.7; return done('By Friday there are diagrams on every wall.', fx(g, { rel: -4, cash: -cash(g, 9) })); },
  },
  tickets: { rest: 18,
    w: g => (['aug', 'mar'].includes(stage(g).k) && g.me.own !== 2 ? 1.2 : 0), make: () => ({}),
    view(g) { return { from: own(g), t: 'Ticket prices', b: `“I want to put season tickets up 9%. That’s ${money(cash(g, 14))} for your transfers. I need someone the fans trust to say it out loud.”`, o: [{ l: 'Say it for them', h: 'More money. The fans will know it was you.' }, { l: 'Suggest a freeze for under-21s', h: 'Half the money, most of the goodwill.' }, { l: 'Refuse to defend it', h: 'The fans hear about that too.' }] }; },
    act(g, d, i) { return i === 0 ? done('The phone-in runs forty minutes over.', fx(g, { cash: cash(g, 14), fans: -13, conf: 6 })) : i === 1 ? done('Nobody’s thrilled. Nobody’s marching either.', fx(g, { cash: cash(g, 7), fans: -3, conf: 1 })) : done('“I thought we were on the same side.”', fx(g, { fans: 9, conf: -9 })); },
  },
  leak: { rest: 27,
    w: g => (isOpen(g) || stage(g).k === 'nov' ? 0.6 : 0), make: () => ({}),
    view(g) { return { from: who(g, 'press'), t: 'They’ve got your transfer list', b: `“I’ve got a list of who you’re trying to sign. It’s good. It runs tomorrow unless you can give me something better.”`, o: [{ l: 'Give them an interview instead', h: 'You’ll have to say something interesting.' }, { l: 'Call it nonsense', h: 'Fine, if nobody proves otherwise.' }, { l: 'Find out who talked', h: 'It’ll be an unhappy week in the office.' }] }; },
    act(g, d, i) {
      if (i === 0) return chance(g, 0.65) ? done('Two pages, a nice photo, and no list.', fx(g, { fans: 6, conf: 1 })) : done('The headline is the one thing you wish you hadn’t said.', fx(g, { fans: -3, conf: -5, rel: -4 }));
      if (i === 1) return chance(g, 0.5) ? done('It dies by lunchtime.') : done('They print the list, then your denial, then the emails.', fx(g, { fans: -6, conf: -4 }));
      return done('It was the photocopier. Someone left it on the photocopier.', fx(g, { rel: -3, conf: 3 }));
    },
  },
  forum: { rest: 18,
    w: g => (['aug', 'oct'].includes(stage(g).k) && !g.me.forum ? 1.4 : 0), make(g) { g.me.forum = 1; return {}; },
    view(g) { const t = g.me.tgt, up = club(g).tier > 1; return { from: who(g, 'fan'), t: 'Four hundred fans and a microphone', b: `“Last question of the night, from the back: ‘Where are we finishing?’ The owner wants you to ${low1(t.t)}. The room’s gone quiet.”`, o: [{ l: up ? 'Promise them promotion' : 'Promise them Europe', h: 'They’ll love you tonight.' }, { l: `Say it straight: ${low1(t.t)}`, h: 'Honest. A few groans.' }, { l: 'One game at a time', h: 'Safe, and everyone knows it.' }] }; },
    act(g, d, i) { if (i === 0) { later(g, 'finish', { need: club(g).tier > 1 ? 'up' : 'eur' }); return done('The roof comes off. Someone’s already making the T-shirts.', fx(g, { fans: 14, conf: -2 })); } return i === 1 ? done('Polite applause, and one loud “Fair enough.”', fx(g, { fans: 3, conf: 2 })) : done('You hear a chair scrape.', fx(g, { fans: -4 })); },
  },
  legend: { rest: 27,
    w: g => (stage(g).k === 'oct' || stage(g).k === 'feb' ? 0.9 : 0) * (g.me.leg ? 0 : 1), make: g => ({ n: person(g, 'ENG'), a: rint(g, 212, 604) }),
    view(g, d) { return { from: { n: d.n, r: 'Former captain' }, t: 'An old captain wants to come home', b: `“${d.a} games for this club. I’m not after charity. Give me something to do.” The fans still sing his name. Some of them would like him to have the manager’s job.`, o: [{ l: 'Put him on the coaching staff', h: 'The fans will be delighted. The manager won’t.' }, { l: 'Make him an ambassador', h: `${money(cash(g, 4))} a year for handshakes.` }, { l: 'Let him down gently', h: 'He’ll tell people.' }] }; },
    act(g, d, i) { g.me.leg = 1; return i === 0 ? done('He’s in the photo on the front page. The manager is behind him, slightly out of focus.', fx(g, { fans: 11, rel: -10, mood: 3 })) : i === 1 ? done('He’s brilliant at it. He remembers everyone’s mum.', fx(g, { fans: 6, cash: -cash(g, 4) })) : done('He’s gracious in the interview. That makes it worse.', fx(g, { fans: -7 })); },
  },
  docu: { rest: 27,
    w: g => (['jul', 'aug'].includes(stage(g).k) && club(g).tier < 5 ? 0.8 : 0) * (g.me.doc ? 0 : 1), make: () => ({}),
    view(g) { return { from: { n: 'Longshot Films', r: 'Production company' }, t: 'They want to film the whole season', b: `“Full access. Dressing room, boardroom, the lot. ${money(cash(g, 18))}, paid up front.” ${boss(g) ? surname(boss(g).n) : 'The manager'} would rather they didn’t.`, o: [{ l: 'Let them in everywhere', h: 'All the money. All the risk.' }, { l: 'Boardroom only', h: 'Half the money. You’re the star.' }, { l: 'No cameras', h: 'The manager will thank you.' }] }; },
    act(g, d, i) { g.me.doc = 1; if (i === 0) { later(g, 'film', {}); return done('There’s a man with a boom mic in the lift.', fx(g, { cash: cash(g, 18), rel: -11, mood: -3 })); } return i === 1 ? done('You buy a better jacket.', fx(g, { cash: cash(g, 9), conf: -2 })) : done('The dressing room door stays shut. The manager is grateful.', fx(g, { rel: 7 })); },
  },
  headhunt: { rest: 18,
    w: g => (g.me.dept.sc > 1 && ['oct', 'mar', 'nov'].includes(stage(g).k) ? 1 : 0), make: g => { const c = pick(g, Object.values(g.C).filter(x => x.tier && x.lvl > club(g).lvl)) || pick(g, Object.values(g.C).filter(x => x.tier === 1)); return { c: c.id }; },
    view(g, d) { return { from: who(g, 'chief'), t: `${g.C[d.c].s} have offered me a job`, b: '“It’s double the money. I’d rather stay, but I’ve got two kids and a roof that leaks. Can you do anything?”', o: [{ l: `Match it: ${money(cash(g, 8))}`, h: 'Keeps your scouting where it is.' }, { l: 'Promote the deputy', h: 'Might be just as good. Might not.' }, { l: 'Wish them well', h: 'Your scouting gets worse until you rebuild it.' }] }; },
    act(g, d, i) { if (i === 0) return done('The roof gets fixed. So do the reports.', fx(g, { cash: -cash(g, 8) })); if (i === 1 && chance(g, 0.5)) { g.me.staff.chief = anyone(g); return done(`${g.me.staff.chief} turns out to have been doing most of the work anyway.`); } g.me.dept.sc--; g.me.staff.chief = anyone(g); return done('The new reports arrive. They mention “good engine” a lot. Your scouting has slipped a level.'); },
  },
  friend: { rest: 27,
    w: g => (isOpen(g) && !lastDay(g) && [0, 1, 4].includes(g.me.own) ? 1.1 : 0) * (g.me.fr ? 0 : 1), make: g => ({ n: person(g, 'BRA'), w: nice(wageFor(club(g).lvl - 1) * 1.4), pos: pick(g, ['ST', 'WG', 'MF']) }),
    view(g, d) { return { from: own(g), t: 'A favour', b: `“A friend of mine looks after a ${his[d.pos]}, ${d.n}. Lovely lad. He’d come for nothing. Your scouts say he’s nowhere near it, but scouts always say that.”`, o: [{ l: `Sign him at ${wage(d.w)}`, h: 'He won’t play. The owner will be grateful.', x: bill(g) + d.w > g.me.cap * 1.1 ? 'You can’t fit his wages under the cap.' : '' }, { l: 'Give him a week’s trial', h: 'Let the manager say no for you.' }, { l: 'Say no', h: 'It’s your department. In theory.' }] }; },
    act(g, d, i) { g.me.fr = 1; if (i === 0) { const p = makePlayer(g, { n: d.n, nat: 'BRA', pos: d.pos, c: club(g).id, a: club(g).lvl - 13, p: club(g).lvl - 10, age: 24, y: 2 }); p.real = 0; p.w = d.w; p.won = -1; return done(`${surname(d.n)} arrives in sunglasses.`, fx(g, { conf: 11, rel: -8, mood: -3 })); } return i === 1 ? done('He lasts until Wednesday. The manager enjoys telling you.', fx(g, { conf: chance(g, 0.5) ? 1 : -5, rel: 3 })) : done('“I see.”', fx(g, { conf: -8, rel: 4 })); },
  },
  row: { rest: 27,
    w: g => (boss(g) && ['oct', 'nov', 'feb'].includes(stage(g).k) ? 1 : 0), make: () => ({}),
    view(g) { const m = boss(g); return { from: who(g, 'asst'), t: 'The assistant wants a word', b: `“${surname(m.n)} and I want different things from training, and the players can tell. It’s him or me, and I know how that sounds.”`, o: [{ l: 'Back the manager', h: 'The assistant goes. He’s popular with the players.' }, { l: 'Back the assistant', h: 'The manager will take it personally.' }, { l: 'Lock them in a room', h: 'It’s worked before.' }] }; },
    act(g, d, i) { if (i === 0) { g.me.staff.asst = anyone(g); return done('The assistant shakes every player’s hand on the way out.', fx(g, { rel: 9, mood: -5 })); } if (i === 1) return done('The manager takes the next session on his own.', fx(g, { rel: -15, mood: 5 })); return chance(g, 0.55) ? done('An hour of silence, then laughing. You don’t ask.', fx(g, { rel: 5, mood: 3 })) : done('An hour of silence, then a door.', fx(g, { rel: -6, mood: -4 })); },
  },
  sponsor: { rest: 18,
    w: g => (['jul', 'aug', 'jan'].includes(stage(g).k) ? 0.9 : 0) * (g.me.spo ? 0 : 1), make: g => ({ n: pick(g, ['QuikBet', 'CoinHarbour', 'VapeTown', 'LoanRanger']) }),
    view(g, d) { return { from: who(g, 'fin'), t: `${d.n} want the sleeve`, b: `“It’s the best offer we’ve had: ${money(cash(g, 13))} for one season. The junior supporters’ club has written a letter. In crayon.”`, o: [{ l: 'Take the money', h: 'It goes straight in the kitty.' }, { l: 'Offer it to the local hospice', h: 'No money. Worth something, though.' }, { l: `Hold out for a duller firm`, h: 'About half as much.' }] }; },
    act(g, d, i) { g.me.spo = 1; return i === 0 ? done('The crayon letter is framed in the finance office. Nobody knows who hung it.', fx(g, { cash: cash(g, 13), fans: -9 })) : i === 1 ? done('It makes the evening news. The good end of it.', fx(g, { fans: 11, conf: -5 })) : done('A regional tile warehouse. Everyone can live with it.', fx(g, { cash: cash(g, 6) })); },
  },
  loan: { rest: 4,
    w: g => (['aug', 'dead', 'jan'].includes(stage(g).k) ? 1.8 : 0),
    make(g) { const p = mine(g).filter(q => q.age <= 21 && !q.loan && !q.home && !q.inj && K.rank(g, q) > 13 && q.p > club(g).lvl - 2).sort((a, b) => b.p - a.p)[0]; if (!p) return null; const l = Object.values(g.C).filter(c => c.tier > club(g).tier && Math.abs(c.lvl - p.a) < 6 && !feud(c.id, club(g).id)); return { id: p.i, v: rint(g, 0, 999), c: (l.length ? pick(g, l) : pick(g, Object.values(g.C).filter(c => c.tier === 5 && !feud(c.id, club(g).id)))).id }; },
    view(g, d) { const p = P(g, d.id), c = g.C[d.c]; return { from: { n: c.n, r: 'Loan enquiry' }, p: p.i, t: `${c.s} want to borrow ${surname(p.n)}`, b: `He’s ${p.age} and isn’t near your team yet. ${say(d, 'x', ['They say he’d start every week.', 'They’ve lost two to injury and they’d play him on Saturday.', 'It’s a small ground and a rough league. He’d learn a lot.', 'They looked after the last one you sent.'])} You’d have him back in the summer.`, o: [{ l: 'Let him go and play', h: 'He’ll improve faster. You can’t call him back.' }, { l: 'Keep him here', h: 'Cover, if you need it.' }] }; },
    act(g, d, i) { const p = P(g, d.id); if (i) return done('He stays, and trains with the first team.'); p.loan = d.c; p.m = clamp(p.m + 10, 0, 100); return done(`${surname(p.n)} packs a bag for ${g.C[d.c].s}.`); },
  },
  hot: { rest: 3,
    w: g => (['nov', 'jan', 'feb'].includes(stage(g).k) ? 1.2 : 0),
    make(g) { const r = g.L[club(g).tier].r, p = mine(g).filter(q => q.g >= 4 && q.g / Math.max(q.st, 1) > (q.pos === 'ST' ? 0.5 : 0.32) && !q.hot && !q.home).sort((a, b) => b.g - a.g)[0]; if (!p || r < 8) return null; p.hot = 1; return { id: p.i, x: Math.max(1, Math.round(p.g * (0.55 + rnd(g) * 0.2))) }; },
    view(g, d) { const p = P(g, d.id); return { from: who(g, 'data'), p: p.i, t: `${surname(p.n)} can’t keep this up`, b: `“${p.g} goals from chances worth about ${d.x}. He’s a good finisher having a lucky year. If you were ever going to sell him, this is what the top of the market looks like.”`, o: [{ l: 'Put the word out quietly', h: 'Expect a big bid when the window’s open.' }, { l: 'Give him a new contract while he’s happy', h: 'You’d be paying for the hot streak.', x: p.sg === g.year ? 'He’s already signed one this season.' : '' }, { l: 'Ignore it', h: 'The fans sing his name. Let them.' }] }; },
    act(g, d, i) { const p = P(g, d.id); if (i === 0) { p.ls = 1; p.pub += 3; p.hype = 1; return done('Three agents ring before you’ve put the phone down.', fx(g, { rel: -3 })); } if (i === 1) { const w = nice(K.renewAsk(g, p) * 1.15), r = K.renew(g, p.i, w, 4); return r.r === 'yes' ? done(r.t + ` He’s on ${wage(w)}.`, r.chips.concat(fx(g, { fans: 5 }))) : { again: 1, t: r.t }; } return done('He scores on Saturday. Naturally.', fx(g, { fans: 2 })); },
  },
  vet: { rest: 7,
    w: g => (['dead', 'oct', 'nov', 'feb'].includes(stage(g).k) ? 1.3 : 0),
    make(g) { const p = Object.values(g.P).filter(q => !q.c && !q.real && q.a > club(g).lvl - 7 && q.a < club(g).lvl + 3).sort((a, b) => b.a - a.a)[0]; return p ? { id: p.i, w: nice(wageFor(p.a, p.age) * 0.9) } : null; },
    view(g, d) { const p = P(g, d.id), v = K.view(g, p), l = club(g).lvl; return { from: { n: g.me.staff.agent, r: 'Agent' }, p: p.i, t: 'He’s free, he’s fit and he’s bored', b: `“${p.n}. ${p.age}, ${his[p.pos]}, ${pick2(d.id, ['hasn’t got a club', 'between clubs, and running up hills', 'and he’s been training with his brother-in-law'])}. He’ll sign tonight until the summer. ${wage(d.w)}, no fee.” Your scouts think he’s ${v.mid > l ? 'good enough to start' : v.mid > l - 5 ? 'decent cover' : 'past it'}.`, o: [{ l: 'Sign him until the summer', h: K.opinion(g, p).t, x: bill(g) + d.w > g.me.cap * 1.1 ? 'You can’t fit his wages under the cap.' : '' }, { l: 'Pass', h: 'Someone else will take him.' }] }; },
    act(g, d, i) { const p = P(g, d.id); if (i) return done('He signs somewhere else and scores against you. Probably.'); K.join(g, p, club(g).id, d.w, 1); p.new = g.year; g.me.in.push([p.i, p.n, 0]); K.say(g, `${p.n} signs until the end of the season.`); return done(`${surname(p.n)} is in training by Thursday.`, fx(g, { rel: K.opinion(g, p).ok ? 4 : -3 })); },
  },
  bonus: { rest: 9,
    w: g => (stage(g).k === 'mar' && posOf(g, club(g).id) <= mid(g, g.me.tgt) + 2 ? 2.2 : 0), make: () => ({}),
    view(g) { return { from: { n: 'The players’ committee', r: 'Dressing room' }, t: 'The players want a bonus', b: `“If we get there, we want it to mean something. ${money(cash(g, 16))} between us. We’re only asking.” There are ${ROUNDS[club(g).tier] - g.L[club(g).tier].r} games left and they’ve picked their moment.`, o: [{ l: 'Agree to all of it', h: 'You’ll have a happy team for the run-in.' }, { l: 'Pay half, and only if they do it', h: 'Fair enough, most of them will say.' }, { l: 'They’re already paid to win', h: 'Correct, and cold.' }] }; },
    act(g, d, i) { return i === 0 ? done('You can hear them from your office.', fx(g, { cash: -cash(g, 16), mood: 11 })) : i === 1 ? done('They shake on it.', fx(g, { cash: -cash(g, 5), mood: 4 })) : done('They go back down the stairs very quietly.', fx(g, { mood: -10, conf: 4 })); },
  },
  mouth: { rest: 9,
    w: g => (boss(g) && boss(g).rel < 45 && g.stage > 2 ? 2 : 0), make: () => ({}),
    view(g) { const m = boss(g); return { from: who(g, 'press'), t: `They think you and ${surname(m.n)} have fallen out`, b: '“People are saying the two of you only talk through the receptionist. I’m running something tomorrow either way. Do you want to respond before six?”', o: [{ l: 'Give your side of it', h: 'You’ll win the headline and lose the manager.' }, { l: 'Take him to lunch', h: 'Costs you an afternoon and some pride.' }, { l: 'No comment', h: 'It’ll look true.' }] }; },
    act(g, d, i) { return i === 0 ? done('“The manager had everything he asked for that made sense.” It runs for three days.', fx(g, { rel: -14, conf: 5, fans: -3 })) : i === 1 ? done('Two courses of silence, then he laughs at something. It’s a start.', fx(g, { rel: 12, conf: -2 })) : done('It gets a second day in the paper all by itself.', fx(g, { rel: 1, fans: -4, conf: -3 })); },
  },
  protest: { rest: 7,
    w: g => (g.me.fans < 32 && g.stage > 1 ? 2.6 : 0), make: () => ({}),
    view(g) { return { from: who(g, 'fan'), t: 'There’ll be banners on Saturday', b: '“I’ve told them to keep it clean. Mostly it’s about the owner. Some of it’s about you. If you came down and talked to people first, it’d help.”', o: [{ l: 'Go down and talk to them', h: 'No script. No escape either.' }, { l: 'Release a statement', h: 'It’ll use the word “journey”.' }, { l: 'Quietly agree with them about the owner', h: 'They’ll love it. It will get back.' }] }; },
    act(g, d, i) { if (i === 0) return chance(g, 0.7) ? done('An hour in the rain. By the end someone’s bought you a tea.', fx(g, { fans: 14 })) : done('It’s going well until someone asks about the ticket prices.', fx(g, { fans: 3, conf: -4 })); return i === 1 ? done('Someone turns it into a banner.', fx(g, { fans: -4 })) : done('It gets back.', fx(g, { fans: 13, conf: -14 })); },
  },
  boiler: { rest: 27,
    w: g => (['nov', 'jan'].includes(stage(g).k) && club(g).tier > 1 && !g.me.boil ? 1 : 0), make(g) { g.me.boil = 1; return {}; },
    view(g) { return { from: who(g, 'phys'), t: 'The training pitches are ruined', b: '“They’re like concrete on Monday and soup by Thursday. I’ve got players pulling muscles for no reason. Either we fix the drainage or I need more physios.”', o: [{ l: `Fix the drainage: ${money(cash(g, 11))}`, h: 'Fewer injuries for the rest of the season.' }, { l: `Rent the university’s pitches: ${money(cash(g, 4))}`, h: 'Helps a bit. The students heckle.' }, { l: 'They’ll have to cope', h: 'Expect injuries.' }] }; },
    act(g, d, i) { if (i === 0) { g.me.phys = 0.4; return done('Diggers by Monday. Grass by March.', fx(g, { cash: -cash(g, 11), mood: 3 })); } if (i === 1) { g.me.phys = 0.8; return done('A philosophy student offers tactical advice from the touchline.', fx(g, { cash: -cash(g, 4) })); } g.me.phys = 1.8; return done('“I’ll put it in writing that I asked.”', fx(g, { rel: -5, mood: -4 })); },
  },
  analyst: { rest: 18,
    w: g => (['aug', 'nov', 'mar'].includes(stage(g).k) && !g.me.data ? 0.9 : 0), make: g => ({ n: anyone(g) }),
    view(g, d) { return { from: who(g, 'data'), t: 'Someone very clever wants to work here', b: `“${d.n}. Physics doctorate. Built a model that spotted two of last year’s best signings before anyone. ${who(g, 'chief').n} thinks football is played on grass, not in spreadsheets.”`, o: [{ l: `Hire ${surname(d.n)}: ${money(cash(g, 10))}`, h: 'Sharper scouting on every player this season.' }, { l: 'Trust your scouts’ eyes', h: 'They’ll appreciate it.' }] }; },
    act(g, d, i) { if (i) { g.me.rep_ += 1; return done('Your scouts work an extra weekend to prove you right. One more report this month.'); } g.me.data = 0.12; return done('The first email arrives at 5.14am. It has footnotes.', fx(g, { cash: -cash(g, 10) })); },
  },
  assistant: { rest: 27,
    w: g => (['oct', 'nov', 'feb'].includes(stage(g).k) && !g.me.kar ? 0.7 : 0), make(g) { g.me.kar = 1; return {}; },
    view(g) { return { from: who(g, 'press'), t: 'There’s a video', b: `“It’s your assistant manager, ${g.me.staff.asst}. It’s a karaoke bar. It’s two in the morning, the night before a game. In fairness, the song choice is excellent.”`, o: [{ l: 'A week’s wages, fined', h: 'The proper thing to do.' }, { l: 'An encore at the Christmas party', h: 'The players will love you.' }, { l: 'Sack the assistant', h: 'Sends a message. Possibly the wrong one.' }] }; },
    act(g, d, i) { if (i === 0) return done('It’s paid in coins.', fx(g, { conf: 3, mood: -1 })); if (i === 1) return done('It brings the house down. The owner isn’t sure about the example it sets.', fx(g, { mood: 7, fans: 4, conf: -4 })); g.me.staff.asst = anyone(g); return done('The players find out from the video’s comments.', fx(g, { mood: -8, rel: -6, conf: 4 })); },
  },
  ...DEALS, ...STORIES,
};

export { quality, severance, leave, appoint, sackManager, kidView, mkStaff };
function kidView(g, p) {                                             // the academy knows its own, but not perfectly
  const v = p.p + p.nq * (5 - g.me.dept.ac) * 1.3, l = club(g).lvl;
  return v > l + 5 ? 'The coaches think he could be special.' : v > l - 1 ? 'The coaches see a first-team player.' : v > l - 6 ? 'The coaches see a useful squad man.' : 'The coaches aren’t sure.';
}
export function mid(g, t) {                                          // where you'd need to sit during the season
  const R = RULES[club(g).tier];
  return t.k === 'promo' ? R.up + 2 : t.k === 'title' ? 2 : t.pos;
}
const tidyText = s => s.replace(/\s+/g, ' ').trim();
const neat = v => ({ ...v, b: tidyText(v.b), o: v.o.map(o => ({ ...o, h: tidyText(o.h) })) });

// ---- dealing and answering ----
const card = (g, type, d) => ({ id: g.nid++, type, d, m: club(g).m, done: 0 });
const HIS = new Set(['want', 'quits', 'sackq', 'poach', 'mouth', 'row', 'captain']);      // cards that mean nothing once the manager they're about has gone
export function push(g, type) { const C = CARDS[type], d = C.make(g); if (d) g.cards.unshift(card(g, type, d)); return !!d; }
// The everyday business comes in three kinds, and you get at most one of each at a time. Everything else is a story.
const KINDS = [['want', 'gem', 'loanin'], ['bid', 'auction', 'swap', 'kidbid'], ['renew', 'bench', 'wantaway', 'captain', 'loan', 'hot', 'vet']], DAILY = new Set(KINDS.flat());
// g.desk remembers when you last saw each thing, whichever club you were at. A story rests before it can come back,
// and for as long again it's only half as likely.
function memory(g) {
  if (g.desk) return g.desk;
  g.desk = {}; for (const t in g.me.seen || {}) g.desk[t] = Math.floor(g.me.seen[t] / 10) * 9 + g.me.seen[t] % 10;       // careers begun earlier
  return g.desk;
}
export function deal(g) {
  g.cards = []; staffUp(g, g.me.staff);
  if (!boss(g)) push(g, 'hire');
  const seen = memory(g), t0 = abs(g), w = {}, want = isOpen(g) ? 4 : 3;
  for (const t in CARDS) if (CARDS[t].w) { const rest = CARDS[t].rest || 0, ago = t0 - (seen[t] ?? -999); w[t] = ago < rest ? 0 : CARDS[t].w(g) * (ago < rest * 2 ? 0.5 : 1); }
  const add = (t, d = CARDS[t].make(g)) => { w[t] = 0; if (d) { g.cards.push(card(g, t, d)); seen[t] = t0; } return !!d; };
  for (const t in w) if (CARDS[t].must && w[t] > 0) add(t);
  const due = (g.me.fol || []).filter(f => f.at <= t0);              // what came of something you did earlier
  g.me.fol = (g.me.fol || []).filter(f => f.at > t0);
  for (const f of due) if (CARDS[f.t]) add(f.t, f.d || undefined);
  KINDS.forEach((l, i) => {
    if (g.cards.length >= want - 1 || rnd(g) > (isOpen(g) ? [0.9, 0.7, 0.5][i] : 0.8)) return;
    for (let k = 0; k < 4; k++) { const on = l.filter(t => w[t] > 0); if (!on.length || add(weighted(g, on, t => w[t]))) break; }
    for (const t of l) w[t] *= 0.15;
  });
  for (let k = 0; k < 14 && g.cards.length < want; k++) { const l = Object.keys(w).filter(t => w[t] > 0); if (!l.length) break; add(weighted(g, l, t => w[t])); }
}
export function look(g, c) {                                         // a card's words, or its outcome once answered
  if (c.done) return c.v;
  return neat(CARDS[c.type].view(g, c.d));
}
const gone = (g, c) => {                                             // the player a card is about has left
  const away = id => id && !(g.P[id] && (g.P[id].c === g.me.club || c.type === 'vet')); return away(c.d.id) || (c.type === 'captain' && away(c.d.y));
};
export function tidy(g) {                                            // settle cards that events have overtaken
  for (const c of g.cards) {
    if (c.done) continue;
    if (HIS.has(c.type) && (!boss(g) || (c.m && c.m !== club(g).m))) Object.assign(c, { done: 1, v: { from: { n: '', r: '' }, t: 'No longer needed', b: '' }, res: 'The manager it was about has gone.', chips: [] });
    else if (gone(g, c)) Object.assign(c, { done: 1, v: { from: { n: '', r: '' }, t: 'No longer needed', b: '' }, res: 'He’s left the club.', chips: [] });
    else if (c.type === 'want' && boss(g)) {
      const got = g.me.in.slice(c.d.n).map(x => g.P[x[0]]).find(p => p && p.pos === c.d.pos && p.c === g.me.club && p.won !== -1);
      if (got) { const v = neat(CARDS.want.view(g, c.d)); Object.assign(c, { done: 1, v, res: `${surname(got.n)} is the ${his[c.d.pos]} he asked for.`, chips: fx(g, { rel: 4 }) }); }
    }
  }
}
export function choose(g, id, i) {
  const c = g.cards.find(x => x.id === id);
  if (!c || c.done) return null;                                     // a second tap does nothing
  const v = neat(CARDS[c.type].view(g, c.d)), o = v.o[i];
  if (!o || o.x) return { t: o ? o.x : '', again: 1 };
  const r = CARDS[c.type].act(g, c.d, i, o.k);
  if (r.again) return r;
  c.done = 1; c.v = { from: v.from, t: v.t, b: v.b, p: v.p }; c.pick = o.l; c.res = r.t; c.chips = r.chips || [];
  if (r.next) push(g, r.next);
  tidy(g);
  return c;
}
export const open = g => g.cards.filter(c => !c.done).length;
