// Two small charts: your league place after every game, and a player's form through the season.
const W = 340, H = 168, L = 30, R = 44, T = 12, B = 24;

// run: league place after each game, starting after game r0. marks: [[game number, date]] along the bottom.
export function placeChart({ run, r0, games, clubs, target, marks, ord }) {
  const x = n => L + (W - L - R) * n / games, y = p => T + (H - T - B) * (p - 1) / (clubs - 1), pt = run.map((p, i) => [x(r0 + i + 1), y(p)]), end = pt.at(-1), last = run.at(-1);
  const ty = y(target) - 5, near = Math.abs(y(target) - end[1]) < 16 && end[0] > W - R - 70;
  return `<svg class="place" viewBox="0 0 ${W} ${H}" role="img" aria-label="League place after each game. Best ${ord(Math.min(...run))}, worst ${ord(Math.max(...run))}, now ${ord(last)}. The target is ${ord(target)}." data-run="${run.join(',')}" data-r0="${r0}" data-games="${games}" data-clubs="${clubs}">
<g class="grid">${marks.map(([n]) => `<path d="M${x(n).toFixed(1)} ${T}V${H - B}"/>`).join('')}<path d="M${L} ${y(1)}H${W - R}M${L} ${y(clubs)}H${W - R}"/></g>
<g class="ax">${marks.map(([n, d]) => `<text x="${x(n).toFixed(1)}" y="${H - 7}" text-anchor="middle">${d}</text>`).join('')}<text x="${L - 6}" y="${y(1) + 4}" text-anchor="end">1st</text><text x="${L - 6}" y="${y(clubs) + 4}" text-anchor="end">${ord(clubs)}</text>
<text x="${near ? L + 6 : W - R}" y="${(ty < T + 8 ? y(target) + 14 : ty).toFixed(1)}" text-anchor="${near ? 'start' : 'end'}">Target: ${ord(target)}</text></g>
<path class="aim" d="M${L} ${y(target).toFixed(1)}H${W - R}"/>
<path class="trail" d="M${pt.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}"/>
<path class="cross" d="M0 ${T}V${H - B}" hidden/><circle class="end" cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="4.500"/><circle class="end at" r="4.500" hidden/>
<text class="now" x="${(end[0] + 9).toFixed(1)}" y="${(end[1] + 5).toFixed(1)}">${ord(last)}</text></svg>`;
}
// Which game a finger or pointer is over, and the league place after it.
export function placeAt(svg, clientX) {
  const run = svg.dataset.run.split(',').map(Number), r0 = +svg.dataset.r0, games = +svg.dataset.games, clubs = +svg.dataset.clubs, box = svg.getBoundingClientRect();
  const n = Math.round(((clientX - box.left) / box.width * W - L) / (W - L - R) * games), i = Math.max(0, Math.min(run.length - 1, n - r0 - 1));
  return { i, game: r0 + i + 1, place: run[i], cx: L + (W - L - R) * (r0 + i + 1) / games, cy: T + (H - T - B) * (run[i] - 1) / (clubs - 1) };
}
// One bar for each stretch of the season he played in; the latest stands out. fm: [[stage, games, average]].
export function formBars(fm, stages, label) {
  const by = new Map(fm.map(x => [x[0], x[2]])), h = v => Math.max(3, Math.min(20, (v - 5) / 2.8 * 20)), w = 6, last = stages.at(-1);
  return `<svg class="form" width="${stages.length * (w + 2)}" height="21" viewBox="0 0 ${stages.length * (w + 2)} 21" role="img" aria-label="${label}">${stages.map((k, i) => { const v = by.get(k), z = v === undefined ? 1.5 : h(v); return `<rect class="${v === undefined ? 'no' : k === last ? 'on' : ''}" x="${i * (w + 2)}" y="${(21 - z).toFixed(1)}" width="${w}" height="${z.toFixed(1)}" rx="1.500"/>`; }).join('')}</svg>`;
}
// Points above or below what's usual: a bar that grows right from the middle when it's good, and left when it isn't.
export function overBar(d, most = 15) {
  const w = Math.max(2, Math.min(50, Math.abs(d) / most * 50)), up = d >= 0;
  return `<span class="over" aria-hidden="true"><i class="${Math.round(d) === 0 ? '' : up ? 'up' : 'dn'}" style="${up ? 'left' : 'right'}:50%;width:${w.toFixed(1)}%"></i></span>`;
}
