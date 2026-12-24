// What players are worth and earn. Money is in £k; wages are £k a week.
import { clamp } from './rng.js';

export const TIER = [0, 76, 65.5, 57.5, 51.5, 46];                 // average club level by division
export const POSN = { GK: 'Goalkeeper', CB: 'Centre-back', FB: 'Full-back', MF: 'Midfielder', WG: 'Winger', ST: 'Striker' };
export const POS = Object.keys(POSN);
export const TRAIT = ['Technical', 'Quick', 'Strong', 'Tireless', 'Composed'];
// Each trait suits exactly two styles, so changing manager changes who fits.
export const STYLE = [
  { n: 'Possession', t: [0, 4] }, { n: 'High press', t: [3, 1] }, { n: 'Counter-attack', t: [1, 0] },
  { n: 'Direct', t: [2, 3] }, { n: 'Low block', t: [4, 2] }];
export const FORM = [
  { n: '4-3-3', s: { GK: 1, CB: 2, FB: 2, MF: 3, WG: 2, ST: 1 } }, { n: '4-4-2', s: { GK: 1, CB: 2, FB: 2, MF: 2, WG: 2, ST: 2 } },
  { n: '3-5-2', s: { GK: 1, CB: 3, FB: 2, MF: 3, WG: 0, ST: 2 } }, { n: '4-4-2 diamond', s: { GK: 1, CB: 2, FB: 2, MF: 4, WG: 0, ST: 2 } },
  { n: '3-4-3', s: { GK: 1, CB: 3, FB: 2, MF: 2, WG: 2, ST: 1 } }, { n: '4-2-3-1', s: { GK: 1, CB: 2, FB: 2, MF: 3, WG: 2, ST: 1 } },
  { n: '4-1-4-1', s: { GK: 1, CB: 2, FB: 2, MF: 3, WG: 2, ST: 1 } }, { n: '3-4-2-1', s: { GK: 1, CB: 3, FB: 2, MF: 3, WG: 1, ST: 1 } },
  { n: '5-3-2', s: { GK: 1, CB: 3, FB: 2, MF: 3, WG: 0, ST: 2 } }];      // saves store the index, so only add to the end

const POSF = { GK: 0.75, CB: 0.95, FB: 0.85, MF: 1, WG: 1.1, ST: 1.15 };
const soft = (x, from, k) => (x > from ? from + (x - from) * k : x);
const upside = age => (age <= 18 ? 0.6 : age === 19 ? 0.55 : age === 20 ? 0.5 : age === 21 ? 0.45 : age === 22 ? 0.35 : age === 23 ? 0.25 : age === 24 ? 0.12 : 0);
const headroom = age => (age <= 17 ? 13 : ({ 18: 11, 19: 9.5, 20: 8, 21: 6.5, 22: 5, 23: 3.5, 24: 2, 25: 1 }[age] || 0));
function ageMult(age, gk) {
  const x = age - (gk ? 3 : 0);
  return x <= 28 ? 1 : x === 29 ? 0.8 : x === 30 ? 0.6 : x === 31 ? 0.42 : x === 32 ? 0.3 : x === 33 ? 0.18 : 0.1;
}
export function valueAt(a, p, age, pos) {
  const e = soft(a + upside(age) * Math.max(0, p - a), 78, 0.6);
  return 10 ** (1.6 + 0.093 * (e - 46)) * (POSF[pos] || 1) * ageMult(age, pos === 'GK');
}
const CON = [0.3, 0.45, 0.8, 1];
export const value = p => valueAt(p.a, p.p, p.age, p.pos) * CON[clamp(p.y, 0, 3)];
// Turn a real market value into a starting ability (and a typical ceiling for that age).
export function fromValue(v, age, pos) {
  const x = Math.log10(Math.max(v, 8) / (POSF[pos] * ageMult(age, pos === 'GK') ** 0.55));   // gently: real values already flatter veterans
  let e = 46 + (x - 1.6) / 0.093;
  if (e > 78) e = 78 + (e - 78) / 0.6;
  return { a: e - upside(age) * headroom(age), room: headroom(age) };
}
export function wageFor(a, age = 26) {
  const w = 10 ** (-0.15 + 0.0675 * (soft(a, 80, 0.5) - 46));
  return w * (age < 20 ? 0.4 : age < 22 ? 0.65 : age < 24 ? 0.85 : 1);
}
export const nice = x => {                                          // round to a believable figure
  if (x <= 0) return 0;
  const s = 10 ** Math.floor(Math.log10(x)) / (x < 1000 ? 10 : 20);
  return Math.max(Math.round(Math.round(x / s) * s * 100) / 100, 0.1);
};
export function money(k) {
  const n = Math.abs(k), sg = k < 0 ? '−' : '';
  if (n >= 99950) return `${sg}£${Math.round(n / 1000)}m`;
  if (n >= 1000) return `${sg}£${(n / 1000).toFixed(1).replace(/\.0$/, '')}m`;
  if (n >= 10) return `${sg}£${Math.round(n)}k`;
  if (n >= 1) return `${sg}£${n.toFixed(1).replace(/\.0$/, '')}k`;
  return n < 0.0005 ? '£0' : `${sg}£${Math.round(n * 1000)}`;
}
export const wage = w => `${money(w)}/wk`;
export const surname = n => {
  const x = n.split(' ');
  const i = x.findIndex((w, j) => j > 0 && /^(van|de|da|do|dos|el|al|le|la|di|von|ter|den)$/i.test(w));
  return x.length === 1 ? n : i > 0 ? x.slice(i).join(' ') : x[x.length - 1];
};
export const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
