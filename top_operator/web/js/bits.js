// Small pieces of HTML used by more than one screen.
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const on = (a, v = '') => `data-a="${a}" data-v="${esc(v)}"`;
export const signed = d => { const n = Math.round(d); return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'; };
export const above = d => { const n = Math.round(d); return n ? `${Math.abs(n)} point${Math.abs(n) === 1 ? '' : 's'} ${n > 0 ? 'above' : 'below'} expected` : 'as expected'; };
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const seg = (label, a, l, now) => `<div class="seg" role="group" aria-label="${label}">${l.map(([k, n]) => `<button ${on(a, k)} aria-pressed="${String(k) === String(now)}">${n}</button>`).join('')}</div>`;
export const views = (a, l, now) => `<div class="two views" role="group" aria-label="Show">${l.map(([k, n]) => `<button ${on(a, k)} aria-pressed="${k === now}">${n}</button>`).join('')}</div>`;
