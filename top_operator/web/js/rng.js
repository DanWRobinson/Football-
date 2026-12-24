// Seeded randomness. The state lives in the save (g.rs), so a reloaded game carries on identically.
export function rnd(g) {
  g.rs = (g.rs + 0x6D2B79F5) | 0;
  let t = Math.imul(g.rs ^ (g.rs >>> 15), 1 | g.rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (g, a, b) => a + Math.floor(rnd(g) * (b - a + 1));
export const pick = (g, arr) => arr[Math.floor(rnd(g) * arr.length)];
export const chance = (g, p) => rnd(g) < p;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function norm(g, mean = 0, sd = 1) {
  const u = Math.max(rnd(g), 1e-9), v = rnd(g);
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function poisson(g, lam) {
  const L = Math.exp(-lam);
  let k = 0, p = rnd(g);
  while (p > L && k < 12) { k++; p *= rnd(g); }
  return k;
}
export function weighted(g, arr, wf) {
  const ws = arr.map(wf);
  let r = rnd(g) * ws.reduce((s, x) => s + x, 0);
  for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; }
  return arr[arr.length - 1];
}
export function shuffle(g, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
