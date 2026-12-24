// Managers, and the history of everyone who has worked for you: the search, the files and the long view of your career.
import { money, STYLE, FORM, TRAIT, POSN, ord, surname } from './values.js';
import { squad, DIV } from './sim.js';
import { shirt } from './scene.js';
import { overBar } from './charts.js';
import { esc, on, signed, above, plural, seg } from './bits.js';
import * as K from './market.js';
import * as B from './bosses.js';
import * as R from './record.js';
import { label } from './season.js';

const kit = (g, id, size) => shirt(g.C[id] ? g.C[id].c : ['#8a949c', '#c9d0d5'], size), short = (g, id) => (g.C[id] ? g.C[id].s : 'Free');
export const who = (id, n) => `<button class="lnk" ${on('who', id)}>${esc(n)}</button>`;
const tone = d => (Math.round(d) > 0 ? 'good' : Math.round(d) < 0 ? 'bad' : 'soft');
const versus = (n, d) => (n ? `<b class="${tone(d)}">${signed(d)}</b>` : '<span class="soft">–</span>');

// ---- is he doing better or worse than he should be ----
export function gaugeOf(g, m, mine = g.me.club === m.c) {
  const s = R.now(g, m), v = R.gauge(s);
  if (!s.n) return `<p class="soft">${g.C[m.c] && !g.C[m.c].tier ? 'His league isn’t followed here, so there’s nothing to go on.' : 'No league games yet this season.'}</p>`;
  return `<div class="overs"><p><b>${s.n < 4 ? 'Too early to say' : v.t}</b><span class="num ${tone(s.d)}">${signed(s.d)}</span></p>${overBar(s.d)}
<p>${plural(s.pts, 'point')} from ${plural(s.n, 'game')}. ${mine ? 'A squad like yours' : 'A squad like his'} would usually have about ${Math.round(s.xp)}.</p>
<p class="small soft">${Math.abs(R.gauge(s).k) === 2 ? 'That’s too much to be down to luck alone.' : 'Luck alone can move this by several points either way.'}</p></div>`;
}
const young = m => (m.y > 0.65 ? 'Trusts them' : m.y < 0.3 ? 'Prefers experience' : 'Picks them if they’re ready');
const line = (a, b) => `<div class="line"><span>${a}</span><b>${b}</b></div>`;
export function aboutBoss(m) { return `${line('Style', `${STYLE[m.st].n}, ${FORM[m.f].n}`)}${line('Wants', STYLE[m.st].t.map(i => TRAIT[i]).join(', '))}${line('Young players', young(m))}`; }
export function against(g, tier) {                                   // a division's managers, best against expectations first
  const l = Object.values(g.C).filter(c => c.tier === tier && g.M[c.m]).map(c => ({ m: g.M[c.m], c, ...R.now(g, g.M[c.m]) })).filter(x => x.n > 3).sort((a, b) => b.d - a.d);
  if (l.length < 10) return '';
  const show = [...l.slice(0, 5), ...l.slice(-5)], me = l.find(x => x.c.id === g.me.club); if (me && !show.includes(me)) show.splice(5, 0, me);
  return `<section><h2>Managers against expectations</h2><p class="small soft" style="margin:-.3rem 0 .6rem">Points won, against what a squad that good would usually have by now. The best five and the worst five${me && show.length > 10 ? ', and yours' : ''}.</p>
<ul class="list">${show.map((x, i) => `<li${i && l.indexOf(x) > l.indexOf(show[i - 1]) + 1 ? ' class="gap"' : ''}><button class="row two-up" ${on('who', x.m.i)}><span><b>${esc(x.m.n)}</b><span class="sub">${esc(x.c.s)}</span></span><span class="end">${overBar(x.d)}<b class="${tone(x.d)}">${signed(x.d)}</b></span></button></li>`).join('')}</ul></section>`;
}

// ---- looking for a manager ----
export const HOW = [['best', 'Best known'], ['rec', 'Best results'], ['fit', 'Suits your squad'], ['fee', 'Cheapest']];
function standing(g, m, big) {                                       // how highly he's thought of, against what your club can usually attract
  const l = K.club(g).lvl, x = v => Math.max(4, Math.min(97, (v - l + 14) / 26 * 100)).toFixed(1);
  return `<span class="bar ${big ? 'big' : ''}" style="display:block" role="img" aria-label="${B.quality(g, m)}"><i style="left:0;width:${x(m.q)}%"></i><i class="l" style="left:${x(l)}%"></i></span>`;
}
export const KEYM = '<p class="key"><span><i></i>How highly he’s rated</span><span><i class="l"></i>Usual for your club</span></p>';
function rowBoss(g, { m, w, fee, rec }) {
  const t = [w.k === 0 ? '<em class="bad">Won’t come</em>' : w.k === 1 ? '<em class="warn">Could be tempted</em>' : '', rec.n > 3 ? `<em class="${tone(rec.d)}">${above(rec.d)}</em>` : ''].filter(Boolean).join('<br>');
  return `<li><button class="row" ${on('who', m.i)}><span>${kit(g, m.c, 28)}</span><span><b>${esc(m.n)}</b><span class="sub">${m.age}, ${m.c ? esc(g.C[m.c].s) : 'out of work'}<br>${STYLE[m.st].n}, ${FORM[m.f].n}${t ? `<br>${t}` : ''}</span></span><span class="end">${standing(g, m)}${w.k ? (fee ? money(fee) : 'No fee') : ''}</span></button></li>`;
}
export function foundBosses(g, f) {
  const l = B.shortlist(g, f);
  return l.length ? `<ul class="list">${l.slice(0, f.n).map(x => rowBoss(g, x)).join('')}</ul>${l.length > f.n ? `<button class="btn alt" style="margin-top:.7rem" ${on('more')}>Show more</button>` : ''}` : '<p class="card empty">Nobody fits. Try another style, or switch off a filter.</p>';
}
export function bossMarket(g, f) {
  const m = K.boss(g), tog = (k, n) => `<button ${on('mtoggle', k)} aria-pressed="${!!f[k]}">${n}</button>`;
  return `<p style="margin:.4rem 0 .8rem">${m ? `${who(m.i, m.n)} has the job. To bring in somebody else you’d have to pay him off first, which costs ${money(B.severance(g, m))}.` : 'You need a manager.'} Anyone out of work can start today. One with a job has to be bought out of it.</p>
<div class="filters"><div><label class="sr" for="mq">Find a manager by name</label><input id="mq" class="field" type="search" placeholder="Find a manager" value="${esc(f.q)}" autocomplete="off"></div>
${seg('Order by', 'mby', HOW, f.by)}
<div class="seg" role="group" aria-label="Only show">${tog('come', 'Would come')}${tog('free', 'Out of work')}${STYLE.map((s, i) => `<button ${on('mstyle', i)} aria-pressed="${f.st === i}">${s.n}</button>`).join('')}</div></div>
${KEYM}<div id="found">${foundBosses(g, f)}</div>`;
}

// ---- a manager's file ----
const table = (head, rows) => `<div class="scroll"><table class="owed months"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const won = x => [x.title ? 'champions' : x.up ? 'promoted' : x.down ? 'relegated' : '', x.cup ? 'FA Cup' : '', x.left ? 'left' : ''].filter(Boolean).join(', ');
const cellar = (y, club, extra) => `<th scope="row">${label(y)}<br><span class="small">${esc(club)}${extra ? `, ${extra}` : ''}</span></th>`;
export function record(g, m) {
  const l = R.career(g, m), t = R.total(l); if (!l.length) return '<p class="soft">Nothing yet. His record starts with his next league game.</p>';
  return `${table(['Season', 'Place', 'Games', 'Points', 'Against usual'], l.map(x => `<tr>${cellar(x.y, short(g, x.club), x.live ? 'so far' : won(x))}<td>${x.pos ? ord(x.pos) : '–'}</td><td>${x.n}</td><td>${x.pts}</td><td>${versus(x.n, x.d)}</td></tr>`))}
${l.length > 1 ? `<p class="small soft" style="margin-top:.6rem">In all: ${plural(t.n, 'game')}, ${(t.pts / t.n).toFixed(2)} points a game, ${Math.round(t.d) === 0 ? 'exactly what you’d expect' : `${Math.abs(Math.round(t.d))} ${t.d > 0 ? 'more' : 'fewer'} points than you’d expect`}.</p>` : ''}`;
}
export function bossFile(g, f, said) {
  const m = g.M[f.id], old = K.boss(g), mine = old === m, w = B.willing(g, m), fee = B.price(g, m), all = B.cost(g, m), why = B.blocked(g), short_ = all > 0 && all > g.me.kitty;
  if (f.step === 'done') return `<div class="card">${said}<div class="btns"><button class="btn" ${on('close')}>Done</button></div></div>`;
  if (f.step === 'swap') return `<div class="card"><p class="say big" style="margin-top:0">Sack ${esc(surname(old.n))} and hire ${esc(surname(m.n))}?</p>${line(`Paying off ${esc(surname(old.n))}`, money(B.severance(g, old)))}${line(m.c ? `Buying him out at ${esc(g.C[m.c].s)}` : 'His signing-on fee', fee ? money(fee) : 'Nothing')}${line('Left in the kitty', `<span class="${short_ ? 'bad' : ''}">${money(g.me.kitty - all)}</span>`)}
${g.me.sacks ? '<p class="warn say">You’ve already sacked one this season. The owner won’t like another.</p>' : ''}${short_ ? '<p class="bad say">You can’t afford it.</p>' : ''}${said}<div class="btns pair"><button class="btn danger" ${on('hire')} ${short_ ? 'disabled' : ''}>Do it</button><button class="btn alt" ${on('back')}>Not now</button></div></div>`;
  const n = squad(g, g.me.club).length ? B.suits(g, m) : 0, f_ = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
  const act = mine ? '' : `<div class="btns"><button class="btn" ${on(old ? 'swap' : 'hire')} ${why || !w.k || (!old && short_) ? 'disabled' : ''}>${old ? `Replace ${esc(surname(old.n))} with him` : 'Hire him'}<small>${why || (!w.k ? 'He won’t come here' : short_ && !old ? `He costs ${money(all)} and the kitty is ${money(g.me.kitty)}` : all ? `Costs ${money(all)} in all` : 'Costs nothing')}</small></button></div>`;
  return `<div class="card">${standing(g, m, 1)}<p><b>${B.quality(g, m)}.</b> ${mine ? 'He’s your manager.' : w.t}</p>${said}</div>
${m.c ? `<div class="card"><h3 style="margin-bottom:.6rem">This season</h3>${gaugeOf(g, m, mine)}</div>` : ''}
<div class="card"><dl class="facts">${f_('Style', STYLE[m.st].n)}${f_('Formation', FORM[m.f].n)}${f_('Wants', STYLE[m.st].t.map(i => TRAIT[i]).join(', '))}${f_('Suits', `${n} of your best 16`)}${f_('Young players', young(m))}${f_('Temper', m.d > 0.65 ? 'Demanding' : m.d < 0.35 ? 'Easy-going' : 'Reasonable')}${mine ? '' : f_(m.c ? 'Buying him out' : 'Signing-on fee', w.k ? (fee ? money(fee) : 'None') : 'Not for sale')}</dl></div>
<div class="card"><h3>Record</h3>${record(g, m)}</div>${act}`;
}

// ---- a player's seasons ----
export function seasons(g, p) {
  const l = R.career(g, p); if (!l.length) return '';
  const mark = l.some(x => x.me && x.avg), n = l.reduce((s, x) => s + x.n, 0), gl = l.reduce((s, x) => s + x.g, 0);
  return `<div class="card"><h3>History</h3>${table(['Season', 'Games', 'Goals', ...(mark ? ['Assists', 'Average'] : [])], l.map(x => `<tr>${cellar(x.y, short(g, x.club), x.loan ? 'on loan' : x.live ? 'so far' : '')}${x.loan ? `<td>–</td><td>–</td>${mark ? '<td>–</td><td>–</td>' : ''}` : `<td>${x.n}</td><td>${x.g}</td>${mark ? (x.me ? `<td>${x.a}</td><td>${x.avg.toFixed(1)}</td>` : '<td>–</td><td>–</td>') : ''}`}</tr>`))}${l.length > 1 ? `<p class="small soft" style="margin-top:.6rem">In all: ${plural(n, 'game')}, ${plural(gl, 'goal')}.</p>` : ''}</div>`;
}
export const pastFile = (g, x) => (x.pos ? seasons(g, x) : `<div class="card"><h3>Record</h3>${record(g, x)}</div>`);
export const pastTitle = x => `${x.pos ? POSN[x.pos] : 'Manager'}. ${x.pos ? 'No longer playing here' : 'No longer managing'}`;

// ---- your career so far ----
const years = x => (x.from === x.to ? label(x.from) : `${x.from} to ${x.to + 1}`);
const ORDER = [['n', 'Most games'], ['g', 'Most goals'], ['a', 'Most assists'], ['avg', 'Best average']];
export function season(g, h) {
  const did = `${ord(h.pos)}${h.title ? ', champions' : h.up ? ', promoted' : h.down ? ', relegated' : ''}${h.cup ? ', FA Cup' : ''}`, bit = (t, x, v) => (x ? `<li>${t}: ${who(x[0], x[1])}, ${v(x[2])}</li>` : '');
  const l = bit('Manager', h.boss, above) + bit('Best player', h.best, v => `averaging ${v.toFixed(1)}`) + bit('Top scorer', h.top, v => plural(v, 'goal'));
  return `<div class="year"><div class="line"><span>${label(h.y)}<br><span class="small soft">${esc(g.C[h.club].s)}, ${DIV[h.tier]}</span></span><b>${did}<br><span class="small ${h.ok ? 'good' : 'bad'}">${h.sack ? 'Sacked' : h.ok ? 'Target met' : 'Target missed'}</span></b></div>${l ? `<ul class="why small">${l}</ul>` : ''}</div>`;
}
export function drawHistory(g, v) {
  const bs = R.bosses(g), all = R.alumni(g).filter(x => x.n && (v.by !== 'avg' || x.n >= 10)).sort((a, b) => b[v.by] - a[v.by] || b.n - a.n), show = all.slice(0, v.n);
  return `<section><h2>Your seasons</h2><div class="card">${g.hist.length ? g.hist.slice().reverse().map(h => season(g, h)).join('') : '<p class="soft">Your first season is still going. It’ll be written up here when it ends.</p>'}</div></section>
<section><h2>Your managers</h2><div class="card">${bs.length ? table(['Manager', 'Games', 'Points a game', 'Against usual'], bs.map(x => `<tr><th scope="row">${who(x.id, x.name)}<br><span class="small">${x.here ? 'In charge now' : `${years(x)}${x.clubs.length ? `, ${x.clubs.map(c => esc(short(g, c))).join(' and ')}` : ''}`}</span></th><td>${x.n}</td><td>${x.n ? (x.pts / x.n).toFixed(2) : '–'}</td><td>${versus(x.n, x.d)}</td></tr>`)) : '<p class="soft">Nobody yet.</p>'}<p class="small soft" style="margin-top:.6rem">The last column is points won, above or below what a squad that good usually gets.</p></div></section>
<section><h2>Your players</h2><p class="small soft" style="margin:-.3rem 0 .6rem">Everyone who has played for you${v.by === 'avg' ? ' at least ten times' : ''}, including the ones who’ve left.</p>${seg('Order by', 'pby', ORDER, v.by)}
${show.length ? `<ul class="list" style="margin-top:.4rem">${show.map(x => `<li><button class="row slim" ${on('who', x.id)}><span class="pos ${x.here ? 'in' : ''}">${x.pos}</span><span><b>${esc(x.name)}</b><span class="sub">${years(x)}, ${x.clubs.map(c => esc(short(g, c))).join(' and ')}<br>${plural(x.n, 'game')}, ${plural(x.g, 'goal')}, ${plural(x.a, 'assist')}</span></span><span class="end mark"><b>${v.by === 'avg' ? x.avg.toFixed(1) : x[v.by]}</b></span></button></li>`).join('')}</ul>${all.length > v.n ? `<button class="btn alt" style="margin-top:.7rem" ${on('pmore')}>Show more</button>` : ''}<p class="small soft" style="margin-top:.6rem">A filled position means he’s still with you.</p>` : `<p class="card empty" style="margin-top:.4rem">${v.by === 'avg' && R.alumni(g).length ? 'Nobody has played ten games yet.' : 'Nobody has played yet.'}</p>`}</section>`;
}
