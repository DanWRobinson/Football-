// The screens. Everything here draws the game or passes a tap on to it; no rules live in this file.
import { value, wageFor, money, wage, nice, POSN, POS, TRAIT, STYLE, FORM, ord, surname, TIER } from './values.js';
import { squad, fit, pickXI, mood, table, posOf, DIV, RULES, CUPR } from './sim.js';
import { newGame, OWNERS } from './world.js';
import * as K from './market.js';
import * as D from './desk.js';
import * as S from './season.js';
import * as F from './form.js';
import * as B from './bosses.js';
import { now, career } from './record.js';
import * as H from './people.js';
import { esc, on, above, plural, views } from './bits.js';
import { placeChart, placeAt, formBars } from './charts.js';
import { store, load, wipe, setAside } from './save.js';
import { scene, shirt, mix, ink, main as lead, readable, contrast } from './scene.js';

const data = JSON.parse(document.getElementById('world').textContent);
const $ = id => document.getElementById(id), app = $('app'), tabs = $('tabs'), dlg = $('sheet'), live = $('live');

let g = null, note = '', unsaved = false, tab = 'desk', deaf = 0;
let pick = { tier: 2, q: '', id: '' };                               // choosing a club
let list = { by: 'pos', show: 'squad', rank: 'avg', page: 'club' }, view = { tier: 0 }, ask = '';   // squad order, league shown, question waiting for a yes
let find = { pos: '', sort: 'now', come: true, can: true, suit: false, q: '', club: '', n: 25, side: 'players' };
let seek = { q: '', by: 'best', come: true, free: false, st: -1, n: 20 }, past = { by: 'n', n: 10 };   // the managers' market, and your history
let file = null;                                                     // the open file: { id, step, ... }, with kind 'boss' for a manager and 'past' for someone long gone

// ---- colours and small pieces ----
function dress(c) {
  const root = document.documentElement.style, a = lead(c), b = c[0] === a ? c[1] : c[0];
  const set = (k, bg, card, base, dark) => {
    const fill = [a, b].find(x => contrast(x, bg) >= 1.9) || readable(a, bg, 1.9);
    root.setProperty(`--${k}-bg`, bg); root.setProperty(`--${k}-club`, fill); root.setProperty(`--${k}-on`, ink(fill));
    root.setProperty(`--${k}-acc`, readable([a, b].find(x => contrast(x, bg) >= 3) || a, mix(bg, card, 0.5), 5.2));
    root.setProperty(`--${k}-well`, mix(bg, base, dark ? 0.13 : 0.075)); root.setProperty(`--${k}-line`, mix(bg, base, dark ? 0.2 : 0.17)); root.setProperty(`--${k}-card`, card);
  };
  set('l', mix(a, '#f3f6f8', 0.95), '#ffffff', '#1d2a35', false);
  set('d', mix(a, '#0e1318', 0.94), mix(a, '#192027', 0.93), '#ffffff', true);
  document.querySelector('meta[name="theme-color"]').content = a;
}
const kit = (id, size) => shirt(g.C[id] ? g.C[id].c : ['#8a949c', '#c9d0d5'], size);
const club = () => K.club(g), my = p => p.c === g.me.club;
const place = p => (g.C[p.c] ? g.C[p.c].s : 'Free agent');
const link = p => `<button class="lnk" ${on('file', p.i)}>${esc(p.n)}</button>`;
const X = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" class="good" role="img" aria-label="Done"><path d="M4 13l5 5L20 6"/></svg>', CROSS = '<svg viewBox="0 0 24 24" class="bad" role="img" aria-label="Missed"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function chips(l) {
  const out = (l || []).filter(c => Math.abs(c[2]) >= 0.4).map(([n, k, v]) => `<span class="chip ${v > 0 ? 'up' : 'dn'}">${n} ${v > 0 ? '+' : '−'}${k === 'cash' ? money(Math.abs(v)) : Math.max(1, Math.round(Math.abs(v)))}</span>`);
  return out.length ? `<div class="chips">${out.join('')}</div>` : '';
}
const WORD = {
  Owner: ['Losing patience', 'Worried', 'Watching', 'Happy', 'Delighted'], Fans: ['Furious', 'Grumbling', 'Patient', 'On side', 'Singing'],
  Manager: ['Close to quitting', 'Frosty', 'Civil', 'Trusts you', 'Loyal'], 'Dressing room': ['In revolt', 'Unhappy', 'Settled', 'Happy', 'Flying'] };
function gauge(n, v, none) {
  const i = v < 20 ? 0 : v < 38 ? 1 : v < 58 ? 2 : v < 80 ? 3 : 4;
  return `<div><p><span>${n}</span><b>${none || WORD[n][i]}</b></p><div class="meter ${i === 0 ? 'low' : i === 1 ? 'mid' : ''}"><i style="width:${none ? 0 : Math.max(4, Math.round(v))}%"></i></div></div>`;
}
const year = () => g.year + (g.stage >= 5 ? 1 : 0);
const when = () => (K.stage(g).k === 'end' ? `Summer ${g.year + 1}` : `${K.stage(g).d} ${year()}`);

// A player's ability as a range, against the line your own team sets.
let lvl = 0;
function bar(p, big) {
  const v = K.view(g, p), a = lvl - 20, z = lvl + 18, x = n => Math.max(0, Math.min(100, (n - a) / (z - a) * 100)), seg = (c, l, h) => { const s = Math.min(x(l), 94); return `<i class="${c}" style="left:${s.toFixed(1)}%;width:${Math.max(5, x(h) - s).toFixed(1)}%"></i>`; };
  const up = p.age <= 24 && v.phi > v.hi + 1;
  return `<span class="bar ${big ? 'big' : ''}" style="display:block" role="img" aria-label="${rangeText(v, up)}">${up ? seg('p', v.hi - 0.5, v.phi) : ''}${seg('', v.lo, v.hi)}<i class="l" style="left:${x(lvl).toFixed(1)}%"></i></span>`;
}
const span = (a, b) => (Math.round(a) === Math.round(b) ? `${Math.round(a)}` : `${Math.round(a)} to ${Math.round(b)}`);
const rangeText = (v, up) => `Rated ${span(v.lo, v.hi)}${up ? `, could reach ${span(v.plo, v.phi)}` : ''}`;
const KEY = '<p class="key"><span><i></i>How good he is now</span><span><i class="p"></i>How good he could get</span><span><i class="l"></i>Your team’s average</span></p>';
const until = p => (p.y > 0 ? `${g.year + p.y}` : 'ended');

// ---- choosing a club ----
function drawStart() {
  const c = data.clubs.find(x => x.id === pick.id), q = pick.q.trim().toLowerCase();
  const l = data.clubs.filter(x => (q ? x.name.toLowerCase().includes(q) : x.tier === pick.tier)).sort((a, b) => a.name.localeCompare(b.name));
  dress(c ? c.c : ['#1f5f8b', '#ffffff']);
  app.className = 'start';
  app.innerHTML = `<div class="window">${scene({ c: c ? c.c : undefined, name: c ? c.short : 'Top Operator', stage: c ? 0 : 3, fans: 70 })}<div class="ledge"></div></div>
<h1>Top Operator</h1><p class="lede">You’re the director of football. You find the players, hire and sack the managers, and answer to the owner. You never pick the team.</p>
${note ? `<p class="note" role="status">${esc(note)}</p>` : ''}
<section><h2>Choose your club</h2>
<label class="sr" for="q">Find a club by name</label><input id="q" class="field" type="search" placeholder="Find a club" value="${esc(pick.q)}" autocomplete="off">
<div class="seg" style="margin-top:.6rem">${[1, 2, 3, 4, 5].map(t => `<button ${on('tier', t)} aria-pressed="${!q && pick.tier === t}">${DIV[t]}</button>`).join('')}</div>
<ul class="clubs">${l.map(x => `<li><button ${on('club', x.id)} aria-pressed="${x.id === pick.id}">${shirt(x.c, 30)}<span>${esc(x.name)}</span></button></li>`).join('') || '<li class="soft">No club by that name.</li>'}</ul></section>
<p class="small soft" style="margin-top:1.5rem">Clubs, players and managers are real, from public squad lists on ${new Date(data.made).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Owners, staff, wages, contracts, playing styles and everything that happens in the game are invented.</p>
<div class="go">${c ? `<button class="btn" ${on('begin')}>Take the job at ${esc(c.short)}<small>${DIV[c.tier]}. Expect about ${money(nice(S.baseGrant(c)))} a year to spend.</small></button>` : `<button class="btn" ${on('lucky')}>Surprise me<small>Any club, any division</small></button>`}</div>`;
  tabs.hidden = true;
}

// ---- the first day, and every new season ----
function drawBrief() {
  const me = g.me, o = OWNERS[me.own], c = club(), m = K.boss(g), again = me.since < g.year;
  return `${windowOf()}<div class="moment"><h1 tabindex="-1">${again ? `The ${S.label(g.year)} season` : `Welcome to ${esc(c.n)}`}</h1>
<p class="lede">${again ? `${esc(me.oname)} has set your targets.` : `${esc(me.oname)} owns the club. ${o.n === 'Supporters’ trust' ? 'They chair the supporters’ trust.' : `${o.n}.`} ${o.d}`}</p></div>
<div class="card" style="margin-top:1.1rem"><div class="line"><span>Your target</span><b>${me.tgt.t}</b></div><div class="line"><span>Also</span><b>${me.side.t}</b></div>
<div class="line"><span>Your squad ranks</span><b>${ord(me.rank0)} in the ${DIV[c.tier]}</b></div><div class="line"><span>To spend</span><b>${money(me.kitty)}</b></div><div class="line"><span>Wages</span><b>${wage(K.bill(g))} of ${wage(me.cap)}</b></div>
${m ? `<div class="line"><span>Manager</span><b>${esc(m.n)}<br><span class="soft small">${STYLE[m.st].n}, ${FORM[m.f].n}</span></b></div>` : ''}</div>
${again ? '' : `<section><h2>How it works</h2><ul class="why" style="margin-top:0"><li>A season has eight stops. At each one, a few things land on your desk. Answer them and move on.</li><li>Your manager picks the team, and leaves out players who don’t suit his football.</li><li>Scouts give you a range, not a number. A report narrows it.</li><li>Lose the owner and you lose the job. There’s usually a smaller club that will have you.</li></ul></section>`}
<div class="go"><button class="btn" ${on('ready')}>${again ? 'Start the season' : 'Go to your desk'}</button></div>`;
}
const windowOf = (fans = g.me.fans) => `<div class="window">${scene({ c: club().c, name: club().s, stage: g.stage, fans })}<div class="ledge"></div></div>`;

// ---- desk ----
function drawDesk() {
  if (g.sacked) return drawSacked();
  if (g.rev) return drawReview();
  if (g.me.brief !== g.year * 10 + g.me.jobs % 10) return drawBrief();
  const me = g.me, c = club(), st = K.stage(g), m = K.boss(g), b = K.bill(g), left = D.open(g), n = g.L[c.tier].r, next = K.STAGES[g.stage + 1];
  const over = b > me.cap;
  return `${windowOf()}<div class="date"><h1 tabindex="-1">${st.n}</h1><p>${when()}</p></div>
<dl class="keys"><div><dt>${DIV[c.tier]}</dt><dd>${n ? ord(posOf(g, c.id)) : 'Not begun'}</dd><small>${n ? `Target: ${me.tgt.t.toLowerCase()}` : me.tgt.t}</small></div>
<div><dt>Kitty</dt><dd class="${me.kitty < 0 ? 'bad' : ''}">${money(me.kitty)}</dd><small>${K.isOpen(g) ? (K.lastDay(g) ? 'Window shuts tonight' : 'Window open') : 'Window shut'}</small></div>
<div><dt>Wages a week</dt><dd class="${over ? 'bad' : ''}">${money(b)}</dd><small>${over ? 'Over the' : 'Cap'} ${money(me.cap)}${over ? ' cap' : ''}</small></div></dl>
<div class="moods">${gauge('Owner', me.conf)}${gauge('Fans', me.fans)}${gauge('Manager', m ? m.rel : 0, m ? '' : 'Nobody')}${gauge('Dressing room', mood(K.mine(g)))}</div>
${unsaved ? '<p class="note">This browser won’t let the game save. If you close this page you’ll lose your career.</p>' : ''}
${drawReport()}
<section><h2>On your desk</h2><div class="stack">${g.cards.map(drawCard).join('')}</div></section>
<div class="go">${left ? `<button class="btn wait" ${on('nextcard')}>${left === 1 ? 'One thing needs' : `${left} things need`} an answer</button>` : `<button class="btn" ${on('advance')}>${next.k === 'end' ? 'Play out the season' : `Continue to ${next.d}`}</button>`}</div>`;
}
function drawReport() {
  const r = g.report;
  if (!r) return '';
  const W = r.games.filter(x => x.f > x.x).length, L = r.games.filter(x => x.f < x.x).length, Dr = r.games.length - W - L;
  const tile = (x, i, label) => { const k = x.f > x.x ? 'W' : x.f < x.x ? 'L' : 'D', o = g.C[x.o]; return `<li style="--i:${i}">${kit(x.o, 26)}<b>${x.f}–${x.x}</b><span class="${k === 'W' ? 'good' : k === 'L' ? 'bad' : 'soft'}" aria-hidden="true">${k}</span><span class="sr">${label || (k === 'W' ? 'Won' : k === 'L' ? 'Lost' : 'Drew')} against ${esc(o.s)}${x.h ? ' at home' : ' away'}</span></li>`; };
  const cup = r.cup.map(x => `<li>FA Cup ${CUPR[x.r].toLowerCase()}: ${x.won ? 'beat' : 'lost to'} ${esc(g.C[x.o].s)} ${x.f}–${x.x}${x.pens ? ' on penalties' : ''}.${x.cash ? ` Worth ${money(nice(x.cash))}.` : ''}</li>`);
  const why = r.why.map(w => (Array.isArray(w) ? `<li>${esc(w[0])}${chips(w[1])}</li>` : `<li>${esc(w)}</li>`));
  const hurt = r.hurt.filter(i => g.P[i] && my(g.P[i])).map(i => `<li>${link(g.P[i])} is injured${g.P[i].inj > 1 ? ', and it’s a long one' : ''}.</li>`);
  const news = r.news.map(t => `<li>${esc(t)}</li>`);
  const mv = r.games.length && r.pos0 !== r.pos && r.pos0 ? ` ${r.pos < r.pos0 ? 'Up' : 'Down'} from ${ord(r.pos0)} to ${ord(r.pos)}.` : r.games.length ? ` You’re ${ord(r.pos)}.` : '';
  if (!r.games.length && !cup.length && !why.length && !news.length) return '';
  return `<section><h2>Since last time</h2><div class="card">${r.games.length ? `<p><b>Won ${W}, drew ${Dr}, lost ${L}.</b>${mv}</p><ul class="run">${r.games.map((x, i) => tile(x, i)).join('')}</ul>${stood(r)}` : ''}
${why.length + cup.length + hurt.length ? `<ul class="why">${[...why, ...cup, ...hurt].join('')}</ul>` : ''}${news.length ? `<ul class="why soft small">${news.join('')}</ul>` : ''}</div></section>`;
}
function stood(r) {                                                  // who did well and who didn't, and the way to the rest
  const say = (x, w) => { const p = x && g.P[x[0]]; return p && my(p) ? `<li>${w}: ${link(p)}, averaging ${x[1].toFixed(1)}${x[2] ? `, ${x[2]} goal${x[2] > 1 ? 's' : ''}` : ''}${x[3] ? `, ${x[3]} assist${x[3] > 1 ? 's' : ''}` : ''}.</li>` : ''; };
  const l = say(r.star, 'Best') + say(r.flop, 'Struggled');
  return l ? `<ul class="why">${l}</ul><p style="margin:.6rem 0 .2rem"><button class="lnk" ${on('perf')}>How the team is doing</button></p>` : '';
}
const EYE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/></svg>';
function drawCard(c) {
  const v = D.look(g, c), from = v.from.n ? `<p class="from"><b>${esc(v.from.n)}</b>${v.from.r ? `, ${esc(/’s agent$/.test(v.from.r) ? v.from.r : v.from.r[0].toLowerCase() + v.from.r.slice(1))}` : ''}</p>` : '';
  if (c.done) return `<article class="memo card done" id="c${c.id}" tabindex="-1">${from}<h3>${esc(v.t)}</h3>${c.pick ? `<p class="choice">${esc(c.pick)}</p>` : ''}<p>${esc(c.res)}</p>${chips(c.chips)}</article>`;
  const p = v.p && g.P[v.p];
  return `<article class="memo card" id="c${c.id}" data-open>${from}<h3>${esc(v.t)}</h3><p>${esc(v.b)}</p>${c.said ? `<p class="say big" role="status">${esc(c.said)}</p>` : ''}${p ? `<p class="small" style="margin-top:.4rem">${link(p)}</p>` : ''}
<div class="opts">${v.o.map((o, i) => `<div class="opt"><button ${on('choose', `${c.id}:${i}`)} ${o.x ? 'disabled' : ''}><b>${esc(o.l)}</b><span>${esc(o.x || o.h)}</span></button>${o.p && g.P[o.p] ? `<button class="peek" ${on('file', o.p)} aria-label="Look at ${esc(g.P[o.p].n)}">${EYE}</button>` : o.m && g.M[o.m] ? `<button class="peek" ${on('who', o.m)} aria-label="Look at ${esc(g.M[o.m].n)}">${EYE}</button>` : ''}</div>`).join('')}${c.type === 'hire' ? `<button class="btn alt" ${on('bosses')}>Look at every manager<small>Including the ones who already have a job</small></button>` : ''}</div></article>`;
}

// ---- the end of a season, and the end of a job ----
const jobs = (l, w) => l.map(id => { const c = g.C[id]; return `<button class="job" ${on('job', id)}>${shirt(c.c, 40)}<span><b>${w} ${esc(c.n)}</b><span class="small soft">${DIV[c.tier]}. About ${money(nice(S.baseGrant(c)))} a year to spend.</span></span></button>`; }).join('');
function drawReview() {
  const r = g.rev, me = g.me, c = club(), star = r.star && g.P[r.star[0]];
  const head = r.title ? 'Champions' : r.up ? 'Promoted' : r.down ? 'Relegated' : r.hit ? 'Job done' : r.pos <= me.tgt.pos + 2 ? 'Not quite' : 'A bad year';
  const po = (r.po || []).filter(m => m.a === c.id || m.b === c.id).map(m => { const o = m.a === c.id ? m.b : m.a, us = m.a === c.id; return `<li>Play-offs: ${m.w === c.id ? 'beat' : 'lost to'} ${esc(g.C[o].s)} ${us ? `${m.f}–${m.x}` : `${m.x}–${m.f}`}${m.pens ? ' on penalties' : ''}.</li>`; }).join('');
  const t0 = r.tier, line = (a, b) => `<div class="line"><span>${a}</span><b>${b}</b></div>`, nm = l => l.map(i => esc(g.C[i].s)).join(', '), b = r.mgr;
  return `${windowOf()}<div class="moment"><p class="num">${ord(r.pos)}</p><h1 tabindex="-1">${head}</h1><p class="soft">${esc(c.n)}, ${DIV[t0]}, ${S.label(r.y)}</p></div>
<div class="verdict"><p>${r.hit ? TICK : CROSS}<span>${r.tt}</span></p><p>${r.side ? TICK : CROSS}<span>${r.st}</span></p></div>${chips(r.chips)}
${r.cup ? '<p class="note"><b>You won the FA Cup.</b></p>' : ''}${r.lines.map(x => `<p class="say">${esc(x)}</p>`).join('')}${po ? `<ul class="why">${po}</ul>` : ''}
<section><h2>Your year</h2><div class="card">${line('Spent', money(r.spent))}${line('Sold', money(r.sold))}${r.best ? line('Best sale', `${esc(r.best.n)}, ${money(r.best.d)} profit`) : ''}${star ? line('Top scorer', `${esc(star.n)}, ${r.star[1]}`) : ''}${F.best(g) ? line('Best player', `${esc(F.best(g).p.n)}, averaging ${F.best(g).avg.toFixed(1)}`) : ''}${r.cupr ? line('FA Cup', r.cup ? 'Winners' : `Out in the ${CUPR[r.cupr.r].toLowerCase()}`) : ''}${line('Extra for next season', money(r.prize))}</div></section>
${drawReport()}
<section><h2>Elsewhere</h2><div class="card">${line('League champions', esc(g.C[r.champs[1]].s))}${line('FA Cup', esc(g.C[r.cupw].s))}${b ? line('Manager of the season', `${H.who(b[0], b[1])}<br><span class="small soft">${b[2] === c.id ? 'Yours' : esc(g.C[b[2]].s)}, ${above(b[3])}</span>`) : ''}${t0 > 1 ? line(`Up from the ${DIV[t0]}`, nm(r.ups[t0])) : line('Up from the Championship', nm(r.ups[2]))}${r.downs[t0].length ? line(`Down from the ${DIV[t0]}`, nm(r.downs[t0])) : ''}</div></section>
${g.jobs && g.jobs.length ? `<section><h2>${g.jobs.length > 1 ? 'Bigger clubs have called' : 'A bigger club has called'}</h2><div class="stack">${jobs(g.jobs, 'Join')}</div></section>` : ''}
<div class="go"><button class="btn" ${on('next')}>${g.jobs && g.jobs.length ? `Stay at ${esc(c.s)}` : `On to ${S.label(g.year + 1)}`}</button></div>`;
}
function drawSacked() {
  const s = g.sacked, l = g.hist.filter(h => h.club === s.club).slice(-6), r = g.rev;
  return `${windowOf(20)}<div class="moment"><h1 tabindex="-1">You’ve been sacked</h1><p class="lede">${esc(s.reason)}</p></div>${r ? chips(r.chips) : ''}
<section><h2>Your time at ${esc(s.n)}</h2><div class="card">${l.map(h => H.season(g, h)).join('') || '<p>It didn’t last a season.</p>'}</div></section>
<section><h2>Who’d have you now</h2><p class="soft" style="margin:-.3rem 0 .7rem">Three clubs rang back.</p><div class="stack">${jobs(g.jobs, 'Join')}</div></section>`;
}

// ---- squad ----
function tags(p) {
  const m = K.boss(g), t = [];
  if (p.inj) t.push(['Injured', 'bad']);
  if (p.loan) t.push(['On loan', 'soft']);
  if (p.home) t.push([`Borrowed from ${esc(g.C[p.home].s)}`, 'soft']);
  if (p.m < 35 && p.age > 18) t.push(['Unhappy', 'bad']);
  if (p.y === 1 && !p.home) t.push(['Last year', 'warn']);
  if (m && fit(p, m) === 0) t.push(['Poor fit', 'warn']);
  return t.map(([a, b]) => `<em class="${b}">${a}</em>`).join(', ');
}
function rowMine(p, xi) {
  const t = tags(p);
  return `<li><button class="row" ${on('file', p.i)}><span class="pos ${xi.has(p.i) ? 'in' : ''}">${p.pos}</span><span><b>${esc(p.n)}</b><span class="sub">${p.age}, ${wage(p.w)}, to ${until(p)}${t ? `<br>${t}` : ''}</span></span><span class="end">${bar(p)}${money(nice(value(p)))}</span></button></li>`;
}
// ---- how the season is going ----
const spells = () => [...new Set(g.me.sea.st.map(x => x.k))];
const formOf = x => formBars(x.fm, spells(), `Average by part of the season: ${x.fm.map(f => f[2].toFixed(1)).join(', ')}`);
const RANK = { avg: 'Average', form: 'Latest', goals: 'Goals', cs: 'Clean sheets' };
const nth = (n, of, most, least) => (n === 1 ? `The ${most} in the division` : n === of ? `The ${least} in the division` : `${ord(n)} ${most} in the division`);
function rowForm(x) {
  const p = x.p, back = ['GK', 'CB', 'FB'].includes(p.pos), bits = [`${x.n} start${x.n === 1 ? '' : 's'}`, x.g && `${x.g} goal${x.g > 1 ? 's' : ''}`, x.a && `${x.a} assist${x.a > 1 ? 's' : ''}`, back && x.cs && `${x.cs} clean sheet${x.cs > 1 ? 's' : ''}`].filter(Boolean);
  const t = p.inj ? '<em class="bad">Injured</em>' : p.loan ? '<em class="soft">On loan</em>' : x.d > 0.35 ? '<em class="good">Improving</em>' : x.d < -0.35 ? '<em class="warn">Dipping</em>' : '';
  return `<li><button class="row" ${on('file', p.i)}><span class="pos">${p.pos}</span><span><b>${esc(p.n)}</b><span class="sub">${bits.join(', ')}${t ? `<br>${t}` : ''}</span></span><span class="end mark">${x.n ? `${formOf(x)}<b>${list.rank !== 'form' ? x.avg.toFixed(1) : x.last === null ? '–' : x.last.toFixed(1)}</b>` : ''}</span></button></li>`;
}
function drawForm() {
  const s = g.me.sea, n = g.L[F.tier(g)].ids.length;
  if (!s || !s.n) return `<p class="card empty" style="margin-top:.9rem">${g.stage ? 'Nothing to go on yet. Results and ratings will appear here after your next games.' : 'The season hasn’t started. Results and ratings will appear here after the first games.'}</p>`;
  const G = F.goals(g), tot = F.rounds(g), marks = K.STAGES.slice(3, 8).filter((x, i) => i % 2 === 0).map(x => [Math.round(tot * x.f), x.d.replace(/(\w{3})\w*$/, '$1')]);
  const rec = l => `${l[0]} won, ${l[1]} drawn, ${l[2]} lost`, one = v => Math.round(v), all = s.r0 ? ' over the whole season' : '', line = (a, b, z) => `<div class="line"><span>${a}</span><b>${b}${z ? `<br><span class="small soft">${z}</span>` : ''}</b></div>`;
  const by = list.rank, cmp = { avg: null, form: (a, b) => (b.last ?? -1) - (a.last ?? -1), goals: (a, b) => b.g - a.g || b.a - a.a || b.avg - a.avg, cs: (a, b) => b.cs - a.cs || b.avg - a.avg }[by];
  let l = F.players(g); if (by === 'cs') l = l.filter(x => ['GK', 'CB', 'FB'].includes(x.p.pos)); const on_ = l.filter(x => x.n), off = l.filter(x => !x.n); if (cmp) on_.sort(cmp);
  return `<ul class="why" style="margin-top:.9rem">${F.verdict(g).map(t => `<li>${esc(t)}</li>`).join('') || '<li>It’s too early to say much.</li>'}</ul>
<section><h2>League place</h2><div class="card"><p id="placeat" class="small soft">${s.n > 1 ? 'Touch the line to see any game.' : 'After the first game.'}</p>${placeChart({ run: s.run, r0: s.r0, games: tot, clubs: n, target: g.me.tgt.pos, marks, ord })}
<table class="owed months"><thead><tr><th scope="col">Up to</th><th scope="col">Played</th><th scope="col">Points</th><th scope="col">Goals</th><th scope="col">Place</th></tr></thead><tbody>${s.st.map(x => `<tr><th scope="row">${K.STAGES[x.k].k === 'end' ? 'Final day' : K.STAGES[x.k].d}</th><td>${x.n}</td><td>${x.pts}</td><td>${x.f}–${x.x}</td><td>${ord(x.pos)}</td></tr>`).join('')}</tbody></table></div></section>
<section><h2>The team</h2><div class="card">${line('Points', s.pts, `A squad like yours would usually have about ${one(s.xp)}`)}${line('Goals scored', s.f, `${nth(G.more + 1, n, 'most', 'fewest')}${all}. Chances were worth ${one(s.xf)}`)}${line('Goals conceded', s.x, `${nth(G.tighter + 1, n, 'fewest', 'most')}${all}. Chances were worth ${one(s.xx)}`)}${line('At home', rec(s.home))}${line('Away', rec(s.away))}</div></section>
<section><h2>Strongest and weakest</h2><div class="card"><p class="small soft">How good each part of the team is against the other ${n - 1} clubs, and its average rating this season.</p>${F.units(g).map(u => `<div class="unit"><p><span>${u.n}</span><b>${ord(u.rank)} of ${u.of}</b></p><div class="meter ac"><i style="width:${Math.max(4, Math.round((u.of - u.rank + 1) / u.of * 100))}%"></i></div><span class="small soft">${u.avg ? `Averaging ${u.avg.toFixed(1)}` : 'Nobody has started'}</span></div>`).join('')}</div></section>
<section><h2>The players</h2><p class="small soft" style="margin:-.3rem 0 .6rem">Marks out of 10, averaged over the games each man started. The bars show each part of the season, latest last.</p>
<div class="seg" role="group" aria-label="Order by" style="margin-bottom:.5rem">${Object.entries(RANK).map(([k, t]) => `<button ${on('rank', k)} aria-pressed="${by === k}">${t}</button>`).join('')}</div><ul class="list">${on_.map(rowForm).join('')}</ul>
${off.length ? `<p class="small soft" style="margin-top:.7rem">Not started${s.r0 ? ` since ${F.from(g)}` : ''}: ${off.map(x => link(x.p)).join(', ')}.</p>` : ''}</section>`;
}
function drawSquad() {
  const show = list.show, tog = views('show', [['squad', 'Players'], ['form', 'Performance']], show);
  if (show === 'form') return `<div class="date"><h1 tabindex="-1">Squad</h1><p>${g.me.sea ? g.me.sea.n : 0} played${F.from(g) ? ` since ${F.from(g)}` : ''}</p></div>${tog}${drawForm()}`;
  const ps = K.mine(g), m = K.boss(g), xi = new Set(pickXI(ps, m, club().lvl).xi.map(x => x[0].i)), by = list.by;
  const sorts = { pos: 'Position', best: 'Best', young: 'Youngest', end: 'Contract', wage: 'Wage' };
  const cmp = { best: (a, b) => b.a - a.a, young: (a, b) => a.age - b.age || b.p - a.p, end: (a, b) => a.y - b.y || b.a - a.a, wage: (a, b) => b.w - a.w }[by];
  const f = m ? FORM[m.f].s : null, ul = l => `<ul class="list">${l.map(p => rowMine(p, xi)).join('')}</ul>`;
  return `<div class="date"><h1 tabindex="-1">Squad</h1><p>${ps.length} players</p></div>${tog}
<p style="margin:.4rem 0 .8rem">${m ? `${esc(m.n)} plays ${STYLE[m.st].n.toLowerCase()} football in a ${FORM[m.f].n}. He wants ${STYLE[m.st].t.map(i => TRAIT[i].toLowerCase()).join(' and ')} players.` : 'You have no manager, so nobody is picking the team.'}</p>
<div class="seg" role="group" aria-label="Order by">${Object.entries(sorts).map(([k, n]) => `<button ${on('order', k)} aria-pressed="${by === k}">${n}</button>`).join('')}</div>
${KEY}<p class="small soft">A filled position means he’d start today.</p>
${by === 'pos' ? POS.map(k => { const l = ps.filter(p => p.pos === k).sort((a, b) => b.a - a.a); return `<div class="group"><h3>${POSN[k]}s</h3><span class="small soft">${f ? (f[k] ? `${f[k]} start${f[k] > 1 ? '' : 's'}` : 'Not used in this formation') : ''}</span></div>${l.length ? ul(l) : '<p class="card empty">Nobody.</p>'}`; }).join('') : `<div style="margin-top:.8rem">${ul(ps.sort(cmp))}</div>`}`;
}

// ---- market ----
function search() {
  const me = g.me, m = K.boss(g), q = find.q.trim().toLowerCase(), room = me.cap * 1.1 - K.bill(g), most = Math.min(me.kitty, me.grant * 1.1 - me.owe[0] + me.due[0]) * 3, out = [];
  for (const id in g.P) {
    const p = g.P[id];
    if (p.c === me.club || (find.pos && p.pos !== find.pos)) continue;
    if (find.club === 'free' ? p.c : find.club && p.c !== find.club) continue;
    if (q && !p.n.toLowerCase().includes(q)) continue;
    const loose = q || (find.club && find.club !== 'free');
    if (!loose) {
      if (find.come && !K.keen(g, p)) continue;
      if (find.suit && m && fit(p, m) === 0) continue;
      if (find.can && (K.guide(g, p)[0] > most || K.wants(g, p) > room)) continue;
    }
    const v = K.view(g, p);
    out.push([p, find.sort === 'now' ? v.mid : find.sort === 'later' ? (v.plo + v.phi) / 2 - Math.max(0, p.age - 23) * 3 : -K.guide(g, p)[1] + (v.mid > lvl - 4 ? 1e6 : 0)]);
  }
  return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function rowTheirs(p) {
  const [a, b] = K.guide(g, p), kn = K.keen(g, p), m = K.boss(g);
  const t = [K.feudWith(g, p) === 2 ? '<em class="bad">Won’t sell to you</em>' : kn === 0 ? '<em class="bad">Won’t come</em>' : kn === 1 ? '<em class="warn">Needs persuading</em>' : '', m && fit(p, m) === 0 ? '<em class="warn">Poor fit</em>' : ''].filter(Boolean).join(', ');
  return `<li><button class="row" ${on('file', p.i)}><span class="pos">${p.pos}</span><span><b>${esc(p.n)}</b><span class="sub">${p.age}, ${esc(place(p))}${t ? `<br>${t}` : ''}</span></span><span class="end">${bar(p)}${p.c ? (a === b ? money(a) : `${money(a)}–${money(b).replace('£', '')}`) : 'Free'}</span></button></li>`;
}
function results() {
  const l = search();
  return l.length ? `<ul class="list">${l.slice(0, find.n).map(rowTheirs).join('')}</ul>${l.length > find.n ? `<button class="btn alt" style="margin-top:.7rem" ${on('more')}>Show more</button>` : ''}` : '<p class="card empty">Nobody fits. Try another position, or switch off a filter.</p>';
}
function drawMarket() {
  const me = g.me, shut = !K.isOpen(g), m = K.boss(g), nd = m ? D.needs(g).slice(0, 2).map(x => POSN[x.pos].toLowerCase()) : [], tog = (k, n) => `<button ${on('toggle', k)} aria-pressed="${find[k]}">${n}</button>`;
  const from = find.club === 'free' ? 'Free agents' : find.club ? g.C[find.club].s : '';
  const top = `<div class="date"><h1 tabindex="-1">Market</h1><p>${shut ? 'Window shut' : K.lastDay(g) ? 'Shuts tonight' : 'Window open'}</p></div>${views('side', [['players', 'Players'], ['bosses', 'Managers']], find.side)}`;
  if (find.side === 'bosses') return top + H.bossMarket(g, seek);
  const his = find.club && g.C[find.club] && g.M[g.C[find.club].m];
  return `${top}
<p style="margin:.4rem 0 .8rem">${shut ? `You can’t buy or sell until ${g.stage < 5 ? '2 January' : 'the summer'}, but you can still scout.` : `You have ${money(me.kitty)} now, and fees can be spread over three seasons.`} ${me.rep_ ? `Your scouts can file ${me.rep_} more report${me.rep_ > 1 ? 's' : ''} this month.` : 'Your scouts are fully booked this month.'}${nd.length ? ` ${esc(surname(m.n))} most wants a ${nd.join(' or a ')}.` : ''}</p>
<div class="filters"><div><label class="sr" for="fq">Find a player by name</label><input id="fq" class="field" type="search" placeholder="Find a player" value="${esc(find.q)}" autocomplete="off"></div>
${from ? `<p><b>${esc(from)}</b> <button class="lnk" ${on('from', '')}>Show everyone</button>${his ? `<br><span class="small">Manager: ${H.who(his.i, his.n)}${now(g, his).n > 3 ? `, ${above(now(g, his).d)}` : ''}</span>` : ''}</p>` : ''}
<div class="seg" role="group" aria-label="Position"><button ${on('pos', '')} aria-pressed="${!find.pos}">All</button>${POS.map(k => `<button ${on('pos', k)} aria-pressed="${find.pos === k}" aria-label="${POSN[k]}s">${k}</button>`).join('')}</div>
<div class="seg" role="group" aria-label="Order by">${[['now', 'Best now'], ['later', 'Best later'], ['cheap', 'Cheapest']].map(([k, n]) => `<button ${on('sort', k)} aria-pressed="${find.sort === k}">${n}</button>`).join('')}</div>
<div class="seg" role="group" aria-label="Only show">${tog('can', 'In budget')}${tog('come', 'Would come')}${tog('suit', 'Suits manager')}<button ${on('from', find.club === 'free' ? '' : 'free')} aria-pressed="${find.club === 'free'}">Free agents</button></div></div>
${KEY}<div id="found">${results()}</div>`;
}

// ---- league ----
function drawLeague() {
  const t = view.tier || (g.rev ? g.rev.tier : club().tier), T = table(g, t), R = RULES[t], n = T.length, zone = {};
  if (t === 1) { zone[1] = 'Champions League'; zone[6] = 'Europe'; zone[9] = ' '; } else { zone[1] = 'Promoted'; zone[R.up + 1] = R.po[0] > R.up + 1 ? ' ' : 'Play-offs'; zone[R.po[0]] = 'Play-offs'; zone[R.po[1] + 1] = ' '; }
  if (R.down) zone[n - R.down + 1] = 'Relegated';
  const top = F.scorers(g, t);
  const cup = g.cup.mine.map(x => `<div class="line"><span>${CUPR[x.r]}</span><b class="${x.won ? 'good' : 'bad'}">${x.won ? 'Beat' : 'Lost to'} ${esc(g.C[x.o].s)} ${x.f}–${x.x}${x.pens ? ' (pens)' : ''}</b></div>`).join('');
  return `<div class="date"><h1 tabindex="-1">League</h1><p>${T[0].r[0]} played</p></div>
<div class="seg" style="margin-top:.7rem;margin-bottom:.6rem">${[1, 2, 3, 4, 5].map(x => `<button ${on('div', x)} aria-pressed="${x === t}">${DIV[x]}</button>`).join('')}</div>
<div class="list"><table class="tbl"><thead><tr><th scope="col"><span class="sr">Position</span></th><th scope="col">Club</th><th scope="col">P</th><th scope="col" class="wide">W</th><th scope="col" class="wide">D</th><th scope="col" class="wide">L</th><th scope="col">GD</th><th scope="col">Pts</th></tr></thead><tbody>
${T.map((x, i) => { const z = zone[i + 1], c = g.C[x.id], gd = x.gd; return `${z && z.trim() ? `<tr class="zone"><td colspan="8">${z}</td></tr>` : ''}<tr class="${x.id === g.me.club ? 'me' : ''} ${z === ' ' ? 'cut' : ''}"><td>${i + 1}</td><td><button class="who" ${on('visit', x.id)}>${shirt(c.c, 24)}<span>${esc(c.s)}</span></button></td><td>${x.r[0]}</td><td class="wide">${x.r[1]}</td><td class="wide">${x.r[2]}</td><td class="wide">${x.r[3]}</td><td>${gd > 0 ? '+' : gd < 0 ? '−' : ''}${Math.abs(gd)}</td><td>${x.pts}</td></tr>`; }).join('')}</tbody></table></div>
<p class="small soft" style="margin-top:.6rem">Tap a club to see its players and manager.</p>
<section><h2>FA Cup</h2><div class="card">${cup || `<p class="soft">${club().tier <= 2 ? 'You enter in the third round, in January.' : 'The first round is in November.'}</p>`}</div></section>${top.length ? `<section><h2>Top scorers</h2><div class="card">${top.map(p => `<div class="line"><span>${link(p)}<br><span class="small soft">${esc(place(p))}</span></span><b>${p.g}</b></div>`).join('')}</div></section>` : ''}${H.against(g, t)}`;
}

// ---- club ----
function drawClub() {
  const me = g.me, c = club(), o = OWNERS[me.own], m = K.boss(g), moved = (l, n) => l.length ? l.map(x => `<div class="line"><span>${g.P[x[0]] ? link(g.P[x[0]]) : esc(x[1])}</span><b>${x[2] ? money(x[2]) : 'Free'}</b></div>`).join('') : `<p class="soft">${n}</p>`;
  const busy = !!(g.rev || g.sacked), pips = n => `<span class="pips" role="img" aria-label="Level ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  const top = `<div class="date"><h1 tabindex="-1">${esc(c.n)}</h1><p>${kit(c.id, 40)}</p></div>${views('page', [['club', 'Club'], ['history', 'History']], list.page)}`;
  if (list.page === 'history') return top + H.drawHistory(g, past);
  return `${top}
<section><h2>The owner</h2><div class="card"><p><b>${esc(me.oname)}</b>, ${o.n.toLowerCase()}. ${o.d}</p><div class="line" style="margin-top:.5rem"><span>Target</span><b>${me.tgt.t}</b></div><div class="line"><span>Also</span><b>${me.side.t}</b></div>${me.cut < 1 ? `<div class="line"><span>Share of every sale the owner keeps</span><b>${Math.round((1 - me.cut) * 100)}%</b></div>` : ''}</div></section>
<section><h2>The manager</h2><div class="card">${m ? `<p><b>${esc(m.n)}</b>, ${m.age}. ${D.quality(g, m)}.</p><div style="margin:.5rem 0">${H.aboutBoss(m)}</div>${H.gaugeOf(g, m)}<p class="links"><button class="lnk" ${on('who', m.i)}>His record</button><button class="lnk" ${on('bosses')}>Look at other managers</button></p>
<div class="btns">${ask === 'sack' ? `<p class="say big">Sack him? It costs ${money(D.severance(g, m))} and you’ll need to hire someone today.</p><div class="pair"><button class="btn danger" ${on('sack')}>Sack him</button><button class="btn alt" ${on('ask', '')}>Keep him</button></div>` : `<button class="btn alt" ${on('ask', 'sack')} ${busy || g.cards.some(x => !x.done && ['hire', 'poach', 'quits', 'sackq'].includes(x.type)) ? 'disabled' : ''}>Sack him<small>${busy ? 'Finish the season first.' : g.cards.some(x => !x.done && ['poach', 'quits', 'sackq'].includes(x.type)) ? 'His future is already on your desk.' : `Costs ${money(D.severance(g, m))}`}</small></button>`}</div>` : `<p>Nobody. Some candidates are on your desk.</p><p class="links"><button class="lnk" ${on('bosses')}>Look at every manager</button></p>`}</div></section>
<section><h2>The money</h2><div class="card"><div class="line"><span>Kitty</span><b class="${me.kitty < 0 ? 'bad' : ''}">${money(me.kitty)}</b></div><div class="line"><span>Wages</span><b>${wage(K.bill(g))} of ${wage(me.cap)}</b></div><div class="line"><span>Usual budget</span><b>${money(me.grant0)} a season</b></div><table class="owed"><thead><tr><th scope="col">Fees on instalments</th>${[1, 2].map(i => `<th scope="col">${S.label(g.year + i)}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">You still owe</th>${me.owe.map(x => `<td>${money(x)}</td>`).join('')}</tr><tr><th scope="row">You’re still owed</th>${me.due.map(x => `<td>${money(x)}</td>`).join('')}</tr></tbody></table></div></section>
<section><h2>Departments</h2><div class="card" style="padding-block:.2rem">${Object.entries(S.DEPT).map(([k, [n, d]]) => `<div class="dept"><div><b>${n}</b> ${pips(me.dept[k])}<br><span class="small soft">${d}</span></div><button class="btn alt" ${on('improve', k)} aria-label="Improve ${n.toLowerCase()} for ${money(S.deptCost(g, k))}" ${busy || me.dept[k] >= 5 || me.up[k] || S.deptCost(g, k) > me.kitty ? 'disabled' : ''}>${me.dept[k] >= 5 ? 'Top level' : me.up[k] ? 'Improved' : money(S.deptCost(g, k))}</button></div>`).join('')}</div></section>
<section><h2>This season’s deals</h2><div class="card"><h3>In</h3>${moved(me.in, 'Nobody yet.')}<h3 style="margin-top:1rem">Out</h3>${moved(me.out, 'Nobody yet.')}</div></section>
<section><h2>News</h2><div class="card">${g.news.slice(0, 14).map(x => `<div class="line"><span>${esc(x.t)}</span><span class="small soft" style="white-space:nowrap">${x.d === 'End of season' ? 'Season’s end' : x.d}</span></div>`).join('')}</div></section>
<section>${ask === 'new' ? `<p class="say big">Start again? This career will be gone for good.</p><div class="pair" style="margin-top:.6rem"><button class="btn danger" ${on('restart')}>Start again</button><button class="btn alt" ${on('ask', '')}>Carry on</button></div>` : `<button class="btn alt" ${on('ask', 'new')}>Start a new career</button>`}
<p class="small soft" style="margin-top:1rem">Clubs, players and managers are real to begin with. Owners, staff, wages, contracts, playing styles and everything that happens here are invented.</p></section>`;
}

// ---- a player's file ----
const show_ = () => { drawFile(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
function openWho(id) {                                              // anyone at all: a player, a manager, or someone who has left the game
  if (g.P[id]) return openFile(id);
  const kind = g.M[id] ? 'boss' : g.past && g.past[id] ? 'past' : ''; if (!kind) return;
  file = { id, kind, step: 'look', msg: '', chips: null }; show_();
}
function openFile(id) { const n = g.neg[id]; file = { id, step: 'look', y: g.P[id].age > 30 ? 2 : 4, up: false, off: n && n.w ? 0.9 : 1, msg: '', chips: null }; show_(); }
const terms = p => Math.round(K.wants(g, p, file.y) * file.off * 100) / 100;
function feeLines(p) {
  const f = file, me = g.me, s = K.split(f.fee, f.up), why = K.afford(g, f.fee, f.up);
  return { price: money(f.up ? s[0] : f.fee), line: why || (f.up ? `${money(s[0])} today and nothing more to pay. That leaves ${money(me.kitty - s[0])}.` : `${money(s[0])} today, and the same in each of the next two summers. That leaves ${money(me.kitty - s[0])}.`), bad: !!why };
}
function seasonFacts(p) {
  const s = p.se, back = ['GK', 'CB', 'FB'].includes(p.pos), f = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
  return `${f('Average mark', `<span class="mark">${F.avg(p).toFixed(1)} ${formOf({ fm: s.fm })}</span>`)}${f('Starts', `${s.n} of ${g.me.sea.n}`)}${f('Goals and assists', `${s.g} and ${s.a}`)}${back ? f('Clean sheets', s.cs) : ''}`;
}
const sheet = (club, name, under, body) => { dlg.innerHTML = `<div class="top">${kit(g.C[club] ? club : '', 40)}<div><h2 id="sheet-title" tabindex="-1">${esc(name)}</h2><p class="small soft">${under}</p></div><button class="x" ${on('close')} aria-label="Close">${X}</button></div>${body}`; };
function drawFile() {
  const p = g.P[file.id], f = file;
  if (f.kind === 'boss') { const m = g.M[f.id]; if (!m) return dlg.close(); return sheet(m.c, m.n, `${m.age}, manager. ${m.c ? esc(g.C[m.c].s) : 'Out of work'}`, H.bossFile(g, f, f.msg ? `<p class="say big" role="status">${esc(f.msg)}</p>${chips(f.chips)}` : '')); }
  if (f.kind === 'past') { const x = g.past[f.id]; return sheet('', x.n, H.pastTitle(x), H.pastFile(g, x)); }
  if (!p) return dlg.close();
  const m = K.boss(g), v = K.view(g, p), own = my(p), shut = !K.isOpen(g), nat = p.nat === 'ENG' ? '' : `, ${p.nat}`, up = p.age <= 24 && v.phi > v.hi + 1;
  const opin = own ? null : K.opinion(g, p), kn = own ? 2 : K.keen(g, p), [a, b] = own ? [0, 0] : K.guide(g, p), msg = f.msg ? `<p class="say big" role="status">${esc(f.msg)}</p>${chips(f.chips)}` : '';
  const stepper = (t, k, val, lo, hi) => `<div class="step"><span>${t}</span><div><button ${on('step', `${k}:-1`)} aria-label="Fewer" ${f[k] <= lo ? 'disabled' : ''}>−</button><b>${val}</b><button ${on('step', `${k}:1`)} aria-label="More" ${f[k] >= hi ? 'disabled' : ''}>+</button></div></div>`;
  const yrs = n => `${n} year${n > 1 ? 's' : ''}`;
  let body = '';
  if (f.step === 'bid') {
    const l = feeLines(p);
    body = `<div class="card"><p class="soft">Your scouts think ${esc(g.C[p.c].s)} want ${money(a)} to ${money(b)}.${K.feudWith(g, p) ? ' You’re rivals, so they’re asking for more.' : ''}</p><p class="price" id="price" style="margin-top:.6rem">${l.price}</p>
<div class="fee"><button ${on('fee', -1)} aria-label="Lower">−</button><input type="range" id="slide" min="0" max="100" value="${f.at}" aria-label="Your bid"><button ${on('fee', 1)} aria-label="Higher">+</button></div>
<div class="two"><button ${on('up', '')} aria-pressed="${!f.up}">Over three seasons<span>Full price</span></button><button ${on('up', 1)} aria-pressed="${f.up}">All up front<span>10% cheaper</span></button></div>
<p id="feeline" class="${l.bad ? 'bad' : ''}">${l.line}</p>${msg}<div class="btns"><button class="btn" id="bidbtn" ${on('bid')} ${l.bad ? 'disabled' : ''}>Make the bid</button>${f.counter ? `<button class="btn alt" ${on('meet')}>Agree to ${money(f.up ? K.split(f.counter, true)[0] : f.counter)}</button>` : ''}<button class="btn alt" ${on('back')}>Walk away</button></div></div>`;
  } else if (f.step === 'terms') {
    const w = terms(p), bill = K.bill(g), so = K.signOn(g, p), over = bill + w > g.me.cap, bad = K.afford(g, f.fee || 0, f.up, w) || (so > g.me.kitty ? `His signing-on fee is ${money(so)} and the kitty is ${money(g.me.kitty)}.` : '');
    body = `<div class="card"><p><b>${f.fee ? `${esc(g.C[p.c].s)} accept ${money(f.up ? K.split(f.fee, true)[0] : f.fee)}.` : 'No fee to pay.'}</b> Now agree terms with his agent.</p>${stepper('Contract', 'y', yrs(f.y), 1, 5)}<div class="line"><span>He wants</span><b>${wage(w)}</b></div>${so ? `<div class="line"><span>Signing-on fee</span><b>${money(so)}</b></div>` : ''}<div class="line"><span>Wage bill after</span><b class="${over ? 'bad' : ''}">${wage(bill + w)} of ${wage(g.me.cap)}</b></div>
${over && !bad ? '<p class="warn say">This breaks the wage cap. The owner won’t like it.</p>' : ''}${bad ? `<p class="bad say">${esc(bad)}</p>` : ''}<p class="say">${esc(opin.t)}</p>${msg}<div class="btns"><button class="btn" ${on('sign')} ${bad ? 'disabled' : ''}>Sign him</button>${g.neg[p.i] && g.neg[p.i].hag ? '' : `<button class="btn alt" ${on('haggle')}>Offer ${wage(Math.round(w * 90) / 100)} instead<small>His agent will only listen once</small></button>`}<button class="btn alt" ${on('back')}>Walk away</button></div></div>`;
  } else if (f.step === 'offers') {
    const l = K.offers(g, p.i);
    body = `<div class="card"><p><b>${l.length ? 'These clubs would take him.' : 'Nobody wants him this month.'}</b>${l.length ? '' : ' Try again next time.'}</p>${p.paid ? `<p class="small soft">You paid ${money(p.paid)}.</p>` : ''}${msg}<div class="btns">${l.map((o, i) => `<button class="btn alt" ${on('sell', i)}>${esc(g.C[o.c].s)}: ${money(o.up ? nice(o.fee * 0.9) : o.fee)}<small>${o.up ? 'All up front' : 'Over three seasons'}${g.me.cut < 1 ? `. The owner keeps ${Math.round((1 - g.me.cut) * 100)}%.` : ''}${K.feudWith(g, { c: o.c }) ? `${g.me.cut < 1 ? '' : '.'} They’re rivals. The fans won’t like it.` : ''}</small></button>`).join('')}<button class="btn alt" ${on('back')}>${l.length ? 'Keep him' : 'Back'}</button></div></div>`;
  } else if (f.step === 'renew') {
    const w = K.renewAsk(g, p);
    body = `<div class="card">${stepper('New contract', 'y', yrs(f.y), 1, 5)}<div class="line"><span>He wants</span><b>${wage(w)}</b></div><div class="line"><span>He earns now</span><b>${wage(p.w)}</b></div>${msg}<div class="btns"><button class="btn" ${on('renew')}>Give him the deal</button><button class="btn alt" ${on('back')}>Not now</button></div></div>`;
  } else if (f.step === 'release') {
    body = `<div class="card"><p class="say big" style="margin-top:0">Pay up his contract? It costs ${money(K.payoff(p))} and he leaves for nothing.</p>${msg}<div class="btns pair"><button class="btn danger" ${on('release')}>Pay him off</button><button class="btn alt" ${on('back')}>Keep him</button></div></div>`;
  } else if (f.step === 'done') {
    body = `<div class="card">${msg}<div class="btns"><button class="btn" ${on('close')}>Done</button></div></div>`;
  } else {
    const busy = g.rev || g.sacked, seen = career(g, p);
    const acts = busy ? '' : own ? `<button class="btn" ${on('go', 'offers')} ${shut || p.loan || p.home || p.new === g.year ? 'disabled' : ''}>Find a buyer${p.home ? `<small>He’s on loan from ${esc(g.C[p.home].s)}</small>` : shut ? '<small>The window is shut</small>' : p.new === g.year ? '<small>He only joined this season</small>' : p.loan ? '<small>He’s out on loan</small>' : ''}</button><div class="pair"><button class="btn alt" ${on('go', 'renew')} ${p.y > 2 || p.noRenew || p.loan || p.home || p.sg === g.year ? 'disabled' : ''}>New contract${p.home ? '' : p.sg === g.year ? '<small>Signed one this season</small>' : p.y > 2 ? `<small>He has ${p.y} years left</small>` : p.noRenew ? '<small>Talks have broken down</small>' : ''}</button><button class="btn alt" ${on('go', 'release')} ${p.home ? 'disabled' : ''}>Release him</button></div>`
      : `${kn && !shut ? `<button class="btn" ${on('go', p.c ? 'bid' : 'terms')}>${p.c ? 'Make a bid' : 'Offer him a contract'}</button>` : `<button class="btn" disabled>${shut ? 'The window is shut' : K.feudWith(g, p) === 2 ? `${esc(g.C[p.c].s)} won’t sell to you` : 'He won’t come here'}</button>`}${p.k >= 0.6 ? '' : `<button class="btn alt" ${on('scout')} ${g.me.rep_ ? '' : 'disabled'}>Send a scout<small>${g.me.rep_ ? `${g.me.rep_} report${g.me.rep_ > 1 ? 's' : ''} left this month` : 'No reports left this month'}</small></button>`}`;
    body = `<div class="card">${bar(p, 1)}<p><b>${rangeText(v, up)}.</b> Your team averages ${Math.round(lvl)}.</p><div class="chips">${p.t.map(i => `<span class="chip ${m && p.pos !== 'GK' && STYLE[m.st].t.includes(i) ? 'up' : ''}">${TRAIT[i]}</span>`).join('')}</div>
${own && F.note(g, p) ? `<p class="say">${esc(F.note(g, p))}</p>` : ''}${own ? (m && p.pos !== 'GK' ? `<p class="say">${['He isn’t your manager’s kind of player.', 'He suits your manager well enough.', 'He’s just what your manager wants.'][fit(p, m)]}</p>` : '') : `<p class="say">${esc(opin.t)}</p>`}${msg}</div>
<div class="card"><dl class="facts">${own ? `<div><dt>Worth</dt><dd>${money(nice(value(p)))}</dd></div><div><dt>Mood</dt><dd>${WORD['Dressing room'][p.m < 20 ? 0 : p.m < 38 ? 1 : p.m < 58 ? 2 : p.m < 80 ? 3 : 4].replace('In revolt', 'Wants out')}</dd></div>` : `<div><dt>Likely fee</dt><dd>${p.c ? `${money(a)} to ${money(b)}` : 'Free'}</dd></div><div><dt>Interest</dt><dd>${K.feudWith(g, p) === 2 ? 'Won’t join a rival' : K.KEEN[kn]}</dd></div>`}<div><dt>Wage</dt><dd>${wage(own || !p.c ? (own ? p.w : terms(p)) : p.w)}</dd></div><div><dt>Contract</dt><dd>${p.home ? 'On loan until the summer' : p.c ? `Until ${until(p)}` : 'None'}</dd></div>${own && p.se ? seasonFacts(p) : `<div><dt>This season</dt><dd>${p.ap || 0} games, ${p.g || 0} goal${p.g === 1 ? '' : 's'}</dd></div>`}${p.la !== undefined && !seen.some(x => x.y === g.year - 1) ? `<div><dt>Last season</dt><dd>${p.la || 0} games, ${p.lg || 0} goal${p.lg === 1 ? '' : 's'}${own && p.lr ? `, averaging ${p.lr.toFixed(1)}` : ''}</dd></div>` : p.paid ? `<div><dt>You paid</dt><dd>${money(p.paid)}</dd></div>` : ''}</dl></div>${H.seasons(g, p)}<div class="btns">${acts}</div>`;
  }
  sheet(p.c, p.n, `${p.age}, ${POSN[p.pos].toLowerCase()}${nat}. ${esc(place(p))}`, body);
}

// ---- drawing and saving ----
const ICON = {
  desk: '<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1.500 2.500h5L16 13h5"/>', squad: '<path d="M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z"/>', market: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
  league: '<path d="M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h10"/>', club: '<path d="M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6z"/>' };
const DRAW = { desk: drawDesk, squad: drawSquad, market: drawMarket, league: drawLeague, club: drawClub };
function draw(top) {
  if (!g) { drawStart(); if (top) scrollTo(0, 0); return; }
  const at = document.activeElement, key = app.contains(at) && at.dataset.a ? `[data-a="${at.dataset.a}"][data-v="${CSS.escape(at.dataset.v)}"]` : '';
  lvl = K.level(g); dress(club().c); app.className = tab; app.innerHTML = DRAW[tab]();
  tabs.hidden = false; const n = g.sacked || g.rev ? 0 : D.open(g);
  tabs.innerHTML = Object.keys(DRAW).map(k => `<button ${on('tab', k)} ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${k[0].toUpperCase() + k.slice(1)}${k === 'desk' && n ? `<i aria-label="${n} waiting">${n}</i>` : ''}</button>`).join('');
  if (top) { scrollTo(0, 0); const h = app.querySelector('h1'); if (h) h.focus({ preventScroll: true }); } else if (key) { const e = app.querySelector(key); if (e) e.focus({ preventScroll: true }); }
}
let timer = 0;
function flush() { if (timer) { clearTimeout(timer); timer = 0; if (g) unsaved = !store(g); } }
function save() { clearTimeout(timer); timer = setTimeout(flush, 250); }
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

// ---- taps ----
const feeAt = x => nice(file.lo * (file.hi / file.lo) ** (x / 100));
function setFee(x) {
  file.at = Math.max(0, Math.min(100, x)); file.fee = feeAt(file.at);
  const l = feeLines(g.P[file.id]);
  $('price').textContent = l.price; $('feeline').textContent = l.line; $('feeline').className = l.bad ? 'bad' : ''; $('bidbtn').disabled = l.bad;
}
const finish = r => { file.msg = r.t; file.chips = r.chips; if (r.r === 'yes') file.step = 'done'; D.tidy(g); save(); drawFile(); draw(); };
const DO = {
  tier(v) { pick.tier = +v; pick.q = ''; draw(); }, club(v) { pick.id = v; const y = scrollY; draw(); scrollTo(0, y); },
  lucky() { const c = data.clubs[Math.floor(Math.random() * data.clubs.length)]; pick = { tier: c.tier, q: '', id: c.id }; draw(true); },
  begin() { g = newGame(data, pick.id, Math.floor(Math.random() * 2 ** 31)); S.takeJob(g, pick.id); note = ''; tab = 'desk'; save(); draw(true); },
  ready() { g.me.brief = g.year * 10 + g.me.jobs % 10; save(); draw(true); },
  tab(v) { ask = ''; tab = v; draw(true); }, ask(v) { ask = v; draw(); },
  choose(v) {
    const [id, i] = v.split(':').map(Number), r = D.choose(g, id, i);
    if (!r) return;
    const c = g.cards.find(x => x.id === id);
    c.said = r.again ? r.t : '';
    save(); draw(); live.textContent = r.again ? r.t : r.res;
    const e = $(`c${id}`); if (e) { if (c.done) e.focus({ preventScroll: true }); const b = e.getBoundingClientRect(); if (b.top < 0 || b.top > innerHeight * 0.7) e.scrollIntoView({ block: 'center' }); }
  },
  nextcard() { const e = app.querySelector('[data-open]'); if (e) { e.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const b = e.querySelector('.opt button:not(:disabled)'); if (b) b.focus({ preventScroll: true }); } },
  advance() { if (S.advance(g)) { view.tier = 0; find.n = 25; save(); draw(true); } },
  next() { S.nextSeason(g); view.tier = 0; save(); draw(true); },
  job(v) { S.takeJob(g, v); view.tier = 0; find.club = ''; tab = 'desk'; save(); draw(true); },
  order(v) { list.by = v; draw(); }, rank(v) { list.rank = v; draw(); }, show(v) { list.show = v; draw(); }, perf() { list.show = 'form'; tab = 'squad'; draw(true); }, pos(v) { find.pos = v; find.n = 25; draw(); }, sort(v) { find.sort = v; find.n = 25; draw(); }, toggle(v) { find[v] = !find[v]; find.n = 25; draw(); }, more() { find.n += 25; seek.n += 20; draw(); },
  side(v) { find.side = v; draw(); }, page(v) { list.page = v; draw(); }, pby(v) { past.by = v; past.n = 10; draw(); }, pmore() { past.n += 20; draw(); },
  mby(v) { seek.by = v; seek.n = 20; draw(); }, mtoggle(v) { seek[v] = !seek[v]; seek.n = 20; draw(); }, mstyle(v) { seek.st = seek.st === +v ? -1 : +v; seek.n = 20; draw(); },
  bosses() { seek.q = ''; seek.n = 20; find.side = 'bosses'; tab = 'market'; draw(true); }, who(v) { openWho(v); }, swap() { file.step = 'swap'; file.msg = ''; drawFile(); dlg.scrollTop = 0; },
  hire() { finish(B.take(g, file.id)); dlg.scrollTop = 0; live.textContent = file.msg; },
  from(v) { find.club = v; find.n = 25; find.q = ''; draw(); }, div(v) { view.tier = +v; draw(); },
  visit(v) { if (v === g.me.club) tab = 'squad'; else { find.side = 'players'; find.club = v; find.pos = ''; find.q = ''; find.n = 40; tab = 'market'; } draw(true); },
  sack() { ask = ''; const r = D.sackManager(g); D.push(g, r.next); D.tidy(g); save(); tab = 'desk'; draw(true); live.textContent = r.t; },
  improve(v) { const r = S.upgrade(g, v); save(); draw(); live.textContent = r.t; },
  restart() { ask = ''; clearTimeout(timer); timer = 0; wipe(); g = null; pick.id = ''; draw(true); },
  file(v) { if (g.P[v]) openFile(v); }, close() { dlg.close(); },
  go(v) { const p = g.P[file.id]; file.msg = ''; file.chips = null; file.step = v;
    if (v === 'bid') { const [a, b] = K.guide(g, p); file.lo = a * 0.5; file.hi = b * 1.5; file.at = Math.round(100 * Math.log((a + b) / 2 / file.lo) / Math.log(file.hi / file.lo)); file.fee = feeAt(file.at); file.counter = 0; }
    if (v === 'terms') { file.fee = 0; file.up = true; } drawFile(); save(); },
  back() { file.step = 'look'; file.msg = ''; file.chips = null; file.up = false; drawFile(); },
  fee(v) { setFee(file.at + +v * 2); $('slide').value = file.at; }, up(v) { file.up = !!v; drawFile(); },
  step(v) { const [k, d] = v.split(':'); file[k] = Math.max(1, Math.min(5, file[k] + +d)); drawFile(); },
  scout() { K.scout(g, file.id); file.msg = 'The report is in.'; save(); drawFile(); draw(); },
  bid() { answer(K.bid(g, file.id, file.fee, file.up)); }, meet() { file.fee = file.counter; answer(K.bid(g, file.id, file.fee, file.up)); },
  haggle() { const p = g.P[file.id], r = K.haggle(g, p.i, Math.round(terms(p) * 90) / 100); if (r.r === 'yes') file.off = 0.9; file.msg = r.t; save(); drawFile(); },
  sign() { const p = g.P[file.id]; finish(K.sign(g, p.i, file.fee, file.up, file.y, terms(p))); },
  sell(v) { const o = K.offers(g, file.id)[+v]; if (o) finish(K.sell(g, file.id, o.c, o.fee, o.up)); },
  renew() { finish(K.renew(g, file.id, K.renewAsk(g, g.P[file.id]), file.y)); }, release() { finish(K.release(g, file.id)); },
};
function answer(r) {
  save();
  if (r.r === 'yes') { file.fee = r.fee; file.step = 'terms'; file.msg = ''; file.counter = 0; } else { file.msg = r.t; file.counter = r.r === 'counter' ? r.c : 0; }
  drawFile();
}
dlg.addEventListener('close', () => { const e = file && app.querySelector(`[data-a="file"][data-v="${file.id}"], [data-a="who"][data-v="${file.id}"]`); if (e) e.focus({ preventScroll: true }); });
// After these, a second quick tap would land on whatever has just appeared under the finger, so it's ignored.
const HUSH = new Set(['begin', 'ready', 'choose', 'advance', 'next', 'job', 'sack', 'swap', 'hire', 'restart', 'go', 'bid', 'meet', 'haggle', 'sign', 'sell', 'renew', 'release']);
document.addEventListener('click', e => {
  if (e.target === dlg) return performance.now() < deaf ? null : dlg.close();        // tapped outside the file
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled || (performance.now() < deaf && !b.classList.contains('x'))) return;
  DO[b.dataset.a](b.dataset.v);
  if (HUSH.has(b.dataset.a)) deaf = performance.now() + 350;         // counted from when the new screen is up, however slow the phone
});
// Moving along the league-place line shows the place after that game.
function trace(e) {
  const svg = e.target.closest && e.target.closest('svg.place'), at = $('placeat');
  if (!svg || !at) return;
  const p = placeAt(svg, e.clientX), x = svg.querySelector('.cross'), c = svg.querySelector('.at');
  x.removeAttribute('hidden'); c.removeAttribute('hidden'); x.setAttribute('transform', `translate(${p.cx} 0)`); c.setAttribute('cx', p.cx); c.setAttribute('cy', p.cy);
  at.innerHTML = `<b>${ord(p.place)}</b> after ${p.game} game${p.game === 1 ? '' : 's'}`;
}
document.addEventListener('pointermove', trace); document.addEventListener('pointerdown', trace);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'slide') setFee(+t.value);
  if (t.id === 'q') { pick.q = t.value; const s = t.selectionStart; drawStart(); $('q').focus(); $('q').setSelectionRange(s, s); }
  if (t.id === 'mq') { seek.q = t.value; seek.n = 20; $('found').innerHTML = H.foundBosses(g, seek); }
  if (t.id === 'fq') { find.q = t.value; find.n = 25; $('found').innerHTML = results(); }
});

const old = load();
g = old.g; note = old.note || '';
try { draw(true); } catch (e) {                                      // a save that loads but can't be drawn must never leave a blank page
  if (!g) throw e;
  console.warn(e); setAside(); g = null; note = 'Your saved game couldn’t be opened, so you’ll need to start again.'; draw(true);
}
