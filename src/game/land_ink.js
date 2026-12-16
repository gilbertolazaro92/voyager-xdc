/** Primitivas de tinta compartidas por los paisajes; EVA es sólo un proveedor de píxel entero. */
import { SpriteEVA } from "./eva_model.js";
export const P = SpriteEVA.poly;
export const L = SpriteEVA.line;
export const O = SpriteEVA.oval;
export const R = SpriteEVA.pixel;
export function sheet(w, h) {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  return a;
}
const floor = Math.floor,
  lerp = (a, b, t) => a + (b - a) * t,
  sm = (f) => f * f * (3 - 2 * f);
export function hash(x, y, n = 0) {
  let q = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(n | 0, 0x9e3779b9);
  q = Math.imul(q ^ (q >>> 15), 0x85ebca6b);
  q = Math.imul(q ^ (q >>> 13), 0xc2b2ae35);
  return ((q ^ (q >>> 16)) >>> 0) / 4294967296;
}
export function rnd(n) {
  let x = n | 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
export function noise(x, y, n) {
  const i = floor(x),
    j = floor(y),
    u = sm(x - i),
    v = sm(y - j);
  return lerp(
    lerp(hash(i, j, n), hash(i + 1, j, n), u),
    lerp(hash(i, j + 1, n), hash(i + 1, j + 1, n), u),
    v,
  );
}
export const path = (c, a, col, w = 1) => {
  for (let i = 1; i < a.length; i++) L(c, ...a[i - 1], ...a[i], col, w);
};
