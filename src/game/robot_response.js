/** Impacto confirmado, nunca proximidad ni fauna. Coordenadas físicas del encuentro. */
import { wrap, wrapDelta, clamp } from "./util.js";
import { TILE } from "./world.js";
export function wakeRobot(a) {
  a.hunt = 5;
}
function clear(p, x, y, rx, ry) {
  for (const dx of [-rx, 0, rx])
    for (const dy of [-ry, 0, ry - 0.02])
      if (
        p.tileAt(
          Math.floor(wrap(x + dx, p.width) / TILE),
          Math.floor((y + dy) / TILE),
        )
      )
        return false;
  return true;
}
export function huntStep(a, e, dt, refuge) {
  if (!(a.hunt > 0) || !e) return false;
  a.hunt = Math.max(0, a.hunt - dt);
  const p = a.p,
    dx = wrapDelta(a.x, e.x, p.width),
    dir = Math.sign(dx),
    wheel = a.kind === "wheel",
    rx = a.rx || 12,
    ry = a.ry || 8;
  a.facing = dir || a.facing;
  const delta =
      dir * Math.min(Math.max(0, Math.abs(dx) - 24), dt * (wheel ? 49 : 66)),
    x = wrap(a.x + delta, p.width),
    grounded =
      !wheel ||
      p.tileAt(Math.floor(x / TILE), Math.floor((a.y + ry + 0.8) / TILE));
  if (!refuge?.(x, a.y) && grounded && clear(p, x, a.y, rx, ry)) {
    a.x = x;
    if (wheel) a.spin += delta / 8;
  }
  if (!wheel) {
    const y = a.y + clamp(e.y - (e.h || 32) * 0.54 - a.y, -34 * dt, 34 * dt);
    if (!refuge?.(a.x, y) && clear(p, a.x, y, rx, ry)) a.y = y;
  } else if (!grounded) {
    const y = a.y + Math.min(70 * dt, 3);
    if (clear(p, a.x, y, rx, ry)) a.y = y;
  }
  return true;
}
export const BURST_TIME = 0.43;
export function burstInk(c, x, y, t) {
  if (!(t >= 0 && t < BURST_TIME)) return;
  const u = t / BURST_TIME,
    rr = (dx, dy, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(Math.round(x + dx), Math.round(y + dy), w, h);
    };
  for (let j = 0; j < 9; j++) {
    const a = j * 2.39996,
      r = 3 + u * (13 + (j % 4) * 3),
      dx = Math.cos(a) * r,
      dy = Math.sin(a) * r + u * u * 8;
    rr(dx - 1, dy - 1, 3, 2, u < 0.45 ? "#ffb657" : "#ab795e");
    if (u < 0.6) rr(dx, dy, 1, 1, "#fff2c0");
  }
  if (u < 0.55) {
    const n = Math.max(1, Math.round(6 * (1 - u / 0.55)));
    rr(-n, -2, n * 2 + 1, 5, "#ff8351");
    rr(-2, -n, 5, n * 2 + 1, "#ffe198");
  }
}
