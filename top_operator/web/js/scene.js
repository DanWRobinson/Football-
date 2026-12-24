// The view from the office: the pitch through the office window, in the club's colours and the season's light.
const SKY = [                                                        // [top, bottom, far roofs, light on the grass, night?]
  ['#5aa9e6', '#cfe9f7', '#7f97a8', 1, 0], ['#4f9fdd', '#fbe3b5', '#8b8f9c', 1, 0], ['#3d6fb0', '#f7a86b', '#6f6480', 0.92, 0],
  ['#53739a', '#e8b890', '#5f6275', 0.85, 0], ['#24304f', '#8a6a86', '#35344d', 0.62, 1], ['#0e1a33', '#33466b', '#1b2338', 0.55, 1],
  ['#101c38', '#46557c', '#1f2840', 0.58, 1], ['#6c97bd', '#dfe6e4', '#76848f', 0.9, 0], ['#4aa3e0', '#ffe9c2', '#8193a0', 1.04, 0]];
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
export const ink = bg => (contrast(bg, '#ffffff') >= 4.2 ? '#ffffff' : '#14151a');
export const main = c => (lum(c[0]) > 0.82 ? c[1] : c[0]);           // white shirts: lead with the trim
export function readable(col, bg, want = 4.6) { const to = lum(bg) > 0.3 ? '#000000' : '#ffffff'; for (let t = 0; t <= 1; t += 0.06) { const m = mix(col, to, t); if (contrast(m, bg) >= want) return m; } return to; }
const shade = (h, k) => (k >= 1 ? mix(h, '#ffffff', (k - 1) * 2) : mix(h, '#071022', 1 - k));

let uid = 0;
export function shirt(c, size = 28) {                                // a club's shirt stands in for its crest
  const [a, b, p] = c, id = 's' + ++uid, body = 'M9 4 4 7 1.5 13l4.5 2 1-2v15h18V13l1 2 4.5-2L28 7l-5-3c-1.500 2.200-4 3.200-7 3.200S10.500 6.200 9 4z';
  const pat = p === 's' ? [11, 17, 23].map(x => `<path d="M${x - 1.5} 0h3v30h-3z"/>`).join('') : p === 'h' ? [9, 15, 21, 27].map(y => `<path d="M0 ${y}h32v3H0z"/>`).join('')
    : p === 'v' ? '<path d="M16 0h16v30H16z"/>' : p === 'q' ? '<path d="M16 0h16v17H16zM0 17h16v13H0z"/>' : p === 'l' ? '<path d="M0 0h7v30H0zM25 0h7v30h-7z"/>' : '<path d="M9 2h14v3.500c-3 3.500-11 3.500-14 0z"/>';
  return `<svg class="shirt" width="${size}" height="${size}" viewBox="0 0 32 30" aria-hidden="true"><clipPath id="${id}"><path d="${body}"/></clipPath><g clip-path="url(#${id})"><path fill="${a}" d="M0 0h32v30H0z"/><g fill="${b}">${pat}</g><path d="M20 0h12v30H20z" fill="#000" opacity=".1"/></g><path d="${body}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1"/></svg>`;
}
export function scene({ c = ['#1f5f8b', '#ffffff'], name = 'TOP OPERATOR', stage = 2, fans = 60 } = {}) {
  const [top, low, far, light, night] = SKY[stage] || SKY[0], a = shade(c[0], light), b = shade(c[1], light), id = 'v' + ++uid;
  const g1 = shade('#3f9b4a', light), g2 = shade('#358a41', light), line = night ? '#e8f4ea' : '#f4fbf2', steel = shade('#59636e', light), dark = shade('#2a3038', light);
  const seats = [], rows = 7, full = Math.max(0.08, Math.min(1, fans / 85));
  let s = 7;                                                          // a fixed crowd, so it doesn't flicker between screens
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const skin = ['#f1c9a5', '#8d5a3b', '#d9a07a', '#5b3a29', '#f5d7bd'];
  for (let y = 0; y < rows; y++) for (let x = 0; x < 74; x++) if (r() < full) seats.push(`<rect x="${(66 + x * 6.300 + (y % 2) * 3).toFixed(1)}" y="${101 + y * 5.600}" width="3.600" height="4.400" rx="1.500" fill="${r() < 0.42 ? a : r() < 0.4 ? b : shade(skin[Math.floor(r() * 5)], light)}"/>`);
  const stripes = Array.from({ length: 10 }, (_, i) => { const x0 = 60 + i * 48, x1 = -170 + i * 94; return `<path fill="${i % 2 ? g1 : g2}" d="M${x0} 150h48L${x1 + 94} 262H${x1}z"/>`; }).join('');
  const pylon = (x, k) => `<g><path d="M${x} 98V40M${x + 5} 98V40M${x} 88l5-8-5-8 5-8-5-8 5-8" stroke="${dark}" stroke-width="1.400" fill="none"/><rect x="${x - 10}" y="28" width="25" height="13" rx="1.500" fill="${dark}"/>${[0, 1, 2, 3].map(i => `<circle cx="${x - 6 + i * 5.600}" cy="34.500" r="2" fill="${night ? '#fffbe0' : '#c9d3da'}"/>`).join('')}${night ? `<path d="M${x - 10} 41h25l${k * 70 + 50} 120h-150z" fill="url(#${id}b)"/>` : ''}</g>`;
  const snow = stage === 5 ? Array.from({ length: 46 }, () => `<circle cx="${(r() * 600).toFixed(0)}" cy="${(r() * 220).toFixed(0)}" r="${(0.8 + r() * 1.1).toFixed(1)}"/>`).join('') : '';
  const roofs = 'M0 98V80l18-9 16 9v-6l22-10 20 10v5l24-8 14 6V62l7-14 7 14v14l30-9 26 10 22-9 24 9 28-10 26 11 30-12 28 12 26-9 22 9 34-12 26 12 30-10 24 10v-6l18-8 20 8v8l30-9v29z';
  return `<svg class="scene" viewBox="0 0 600 250" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${name}: the view from the director’s office"><defs>
<linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".55" stop-color="${low}"/></linearGradient>
<linearGradient id="${id}b" x2="0" y2="1"><stop stop-color="#fffbe0" stop-opacity=".34"/><stop offset="1" stop-color="#fffbe0" stop-opacity="0"/></linearGradient>
<linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#04120a" stop-opacity=".28"/><stop offset=".5" stop-color="#04120a" stop-opacity="0"/></linearGradient></defs>
<path fill="url(#${id}s)" d="M0 0h600v250H0z"/>
${night ? '<circle cx="455" cy="26" r="9" fill="#f3f0dc"/><circle cx="459" cy="23" r="8" fill="' + mix(top, low, 0.2) + '"/>' : `<circle cx="${stage === 3 || stage === 2 ? 470 : 150}" cy="${stage === 3 || stage === 2 ? 62 : 30}" r="13" fill="#fff6d8"/>`}
${night ? '' : '<g fill="#fff" opacity=".75"><path d="M330 34c6-10 22-9 26 0 9-4 18 2 16 9h-56c-3-6 6-12 14-9z"/><path d="M80 52c4-7 15-6 18 0 6-3 13 1 12 6H69c-2-4 4-8 11-6z"/></g>'}
<path fill="${far}" d="${roofs}"/>${pylon(38, 1)}${pylon(556, -1)}
<path fill="${steel}" d="M46 72h508l14 18H32z"/><path fill="${shade('#e9edf0', light)}" d="M46 72h508l-6-7H52z"/>
<path fill="${main([a, b])}" d="M150 73h300v17H150z"/><text x="300" y="87.300" text-anchor="middle" font-family="var(--head)" font-size="16.500" font-weight="800" letter-spacing=".6" fill="${ink(main([a, b]))}">${name.toUpperCase()}</text>
<path fill="${shade(mix(lum(c[0]) > lum(c[1]) ? c[1] : c[0], '#10141a', 0.35), light)}" d="M42 90h516l22 55H20z"/>${seats.join('')}
<path fill="${dark}" d="M90 90h3v52h-3zM507 90h3v52h-3zM229 90h3v52h-3zM368 90h3v52h-3z" opacity=".55"/>
<path fill="${shade('#f2f4f5', light)}" d="M18 141h564v9H18z"/><path fill="${a}" d="M60 141h70v9H60zM250 141h100v9H250zM470 141h70v9h-70z"/>
<path fill="${g2}" d="M0 150h600v100H0z"/>${stripes}
<g fill="none" stroke="${line}" stroke-width="1.700" opacity=".9"><path d="M88 158h424l112 92M88 158l-112 92M300 158v92"/><ellipse cx="300" cy="201" rx="60" ry="20"/><path d="M65 177h62l-44 50H4M535 177h-62l44 50h79"/></g><ellipse cx="300" cy="201" rx="2.600" ry="1.300" fill="${line}"/>
<path fill="url(#${id}g)" d="M0 150h600v100H0z"/><g fill="#fff" opacity=".85">${snow}</g></svg>`;
}
