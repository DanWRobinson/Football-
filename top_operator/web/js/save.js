// One saved career on this device. Players are packed as rows, which keeps the save well inside what browsers allow.
import { VERSION } from './world.js';
export const KEY = 'top-operator:save';
const BEFORE = 'upstairs:save';                                     // the game's first name: careers begun then still open
export function pack(g) {
  const ps = Object.values(g.P), keys = [...ps.reduce((s, p) => { for (const k in p) s.add(k); return s; }, new Set())];
  return JSON.stringify({ ...g, P: { keys, rows: ps.map(p => keys.map(k => { const v = p[k]; return v === undefined ? null : typeof v === 'number' ? +v.toFixed(3) : v; })) } });
}
export function unpack(text) {
  const g = JSON.parse(text);
  if (g.v !== VERSION) throw new Error('old');
  const { keys, rows } = g.P;
  g.P = {};
  for (const r of rows) { const p = {}; keys.forEach((k, i) => { if (r[i] !== null) p[k] = r[i]; }); g.P[p.i] = p; }
  if (!g.me || !g.C[g.me.club] || !Array.isArray(g.cards)) throw new Error('broken');
  return g;
}
let memory = null;                                                   // if the browser refuses storage, play on without it
export function store(g) { const t = pack(g); try { localStorage.setItem(KEY, t); return true; } catch { memory = t; return false; } }
export function setAside(t) {                                         // keep a copy of a save that won't open, out of the way
  try { localStorage.setItem('top-operator:unreadable', t || localStorage.getItem(KEY)); localStorage.removeItem(KEY); } catch { /* nothing more to do */ }
}
export function load() {
  let t = null;
  try {
    t = localStorage.getItem(KEY);
    if (!t && (t = localStorage.getItem(BEFORE))) { localStorage.removeItem(BEFORE); localStorage.setItem(KEY, t); }
  } catch { t = t || memory; }
  if (!t) return { g: null };
  try { return { g: unpack(t) }; } catch (e) {
    setAside(t);
    return { g: null, note: e.message === 'old' ? 'Your saved game is from an older version of Top Operator and can’t be opened. You’ll need to start again.' : 'Your saved game couldn’t be read, so you’ll need to start again.' };
  }
}
export function wipe() { memory = null; try { localStorage.removeItem(KEY); } catch { /* already gone */ } }
