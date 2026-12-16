/** Estampas de piezas a resolución lógica. Se pintan una vez; sólo se compone la pose. */
import { makeCanvas } from "./assets.js";
import { SpriteEVA } from "./eva_model.js";
const L = SpriteEVA.line,
  memo = new Map();
export function cached(key, w, h, ox, oy, paint) {
  if (!memo.has(key)) {
    let cv = makeCanvas(w, h),
      c = cv.getContext("2d");
    c.translate(ox, oy);
    paint(c);
    memo.set(key, { cv, ox, oy });
  }
  return memo.get(key);
}
export function put(c, im, x = 0, y = 0) {
  c.drawImage(im.cv, Math.round(x) - im.ox, Math.round(y) - im.oy);
}
export function line(c, pts, col, n = 1) {
  for (let i = 1; i < pts.length; i++) L(c, ...pts[i - 1], ...pts[i], col, n);
}
