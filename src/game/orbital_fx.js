/** Efectos sólo visuales, en coordenadas de la pista 400×210. Sin daño, azar del juego, ni escrituras de inventario. */
import { SpriteEVA } from "./eva_model.js";
import { fragment, fragmentOrigin, drawAlien, ESCORT_SCALE } from "./interceptor_art.js";
import { seekerArt } from "./alcaudon_art.js";
const { poly: P, line: L, pixel: R, oval: O } = SpriteEVA;
const cu = "#ef9a6e",
  cream = "#fff2ce",
  hot = "#ffd39e",
  mint = "#b8f0d9",
  teal = "#6dbbba",
  violet = "#b58ba4";
const bound = (v) => Math.max(0, Math.min(1, v));
export function bolt(c, b, t, history) {
  if (b.k === "m") {
    const a = Math.atan2(b.vy, b.vx),
      ux = Math.cos(a),
      uy = Math.sin(a);
    if (history?.length > 1) {
      for (let i = 1; i < history.length; i++) {
        const p = history[i - 1],
          q = history[i];
        L(c, p.x, p.y, q.x, q.y, i < history.length * 0.4 ? "#4b525a" : "#96786e");
      }
    } else
      for (let j = 0; j < 4; j++)
        R(c, b.x - ux * (8 + j * 3), b.y - uy * (8 + j * 3) + (j % 2), 1, 1, j < 2 ? cu : "#756d69");
    // En la simulación, x/y es la punta al salir del carril. El sello conserva su tamaño y pivota con la velocidad.
    seekerArt(c, b, t);
    return;
  }
  c.save();
  c.translate(Math.round(b.x), Math.round(b.y));
  c.rotate(Math.atan2(b.vy, b.vx));
  if (b.k === "l") {
    P(
      c,
      [
        [-10, 0],
        [-5, -1],
        [-2, -2],
        [3, -1],
        [5, 0],
        [1, 2],
        [-5, 1],
      ],
      "#42868b",
    );
    P(
      c,
      [
        [-7, 0],
        [-2, -1],
        [3, -1],
        [4, 0],
        [1, 1],
        [-3, 1],
      ],
      teal,
    );
    L(c, -4, 0, 3, 0, cream);
    R(c, 2, -1, 2, 1, mint);
    R(c, -12, 0, 2, 1, "#56918e");
  } else {
    // Rombo hueco, no otro láser recoloreado: la amenaza se lee también por su contorno.
    P(
      c,
      [
        [6, 0],
        [1, -4],
        [-5, -3],
        [-2, 0],
        [-5, 3],
        [1, 3],
      ],
      "#8e4b62",
    );
    L(c, 1, -3, 5, 0, "#f7ab84");
    L(c, 5, 0, 1, 2, "#f38979");
    L(c, -3, -2, -1, 0, "#eb8c8a");
    R(c, 1, 0, 2, 1, "#ffdb9e");
    R(c, -6, 0, 2, 1, "#c27980");
  }
  c.restore();
}
export function littleHit(c, x, y, u, k = 1) {
  if (u < 0 || u >= 1) return;
  const n = 2 + u * 6;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(k, k);
  for (let j = 0; j < 5; j++) {
    const a = 1.5 + j * 1.21;
    L(c, Math.cos(a) * n * 0.5, Math.sin(a) * n * 0.5, Math.cos(a) * n, Math.sin(a) * n, u < 0.4 ? cream : cu);
  }
  if (u < 0.32) R(c, -1, -1, 3, 2, cream);
  c.restore();
}
const traj = [
  [-22, -15, -0.8],
  [14, -29, 1.8],
  [33, -17, 2.6],
  [28, 18, -1.7],
  [-3, 25, 2.1],
  [-29, 6, -2.2],
  [29, 1, 1.3],
];
function arc(c, x, y, rx, tilt, color, broken) {
  const n = 32;
  for (let i = 0; i < n; i++) {
    if (broken && (i + 3) % 7 < 2) continue;
    const a = (i * 2 * Math.PI) / n,
      b = ((i + 1) * 2 * Math.PI) / n;
    const ax = Math.cos(a) * rx,
      ay = Math.sin(a) * rx * 0.36,
      bx = Math.cos(b) * rx,
      by = Math.sin(b) * rx * 0.36;
    L(c, x + ax, y + ay + ax * tilt, x + bx, y + by + bx * tilt, color);
  }
}
export const REACTOR_LIFE = 0.85;
export function reactor(c, x, y, age, k = 1, seed = 0, bodyScale = ESCORT_SCALE * k) {
  const u = bound(age / REACTOR_LIFE);
  if (u >= 1 || age < 0) return;
  if (u < 0.16) drawAlien(c, x, y, bodyScale, { time: age, charge: 1, hit: 1 });
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const ray = (x1, y1, x2, y2, ink) =>
    L(c, x1 * k, y1 * k, x2 * k, y2 * k, ink, Math.max(1, Math.round(k * 0.38)));
  const core = Math.max(0, 1 - u / 0.59),
    ring = bound((u - 0.105) / 0.78),
    skew = -0.21,
    bs = bodyScale / k;
  // Las piezas se separan de su emplazamiento en el casco. Sus bordes y estrías son recortes del original.
  if (u > 0.105) {
    const f = bound((u - 0.105) / 0.895),
      v = f * (1.43 - 0.55 * f);
    for (let i = 0; i < traj.length; i++) {
      const j = i,
        [vx, vy, rot] = traj[(i + seed) % traj.length],
        [sx, sy] = fragmentOrigin(j),
        ox = sx * bs + vx * v,
        oy = sy * bs + vy * v;
      c.globalAlpha = Math.min(1, (1 - u) * 3.8);
      fragment(c, j, ox * k, oy * k, bodyScale * (1 - 0.23 * f), rot * f);
      if (f < 0.57 && i % 2 === 0) ray(ox, oy, ox - vx * 0.07, oy - vy * 0.07, f < 0.25 ? hot : cu);
    }
    c.globalAlpha = 1;
  }
  if (u > 0.09 && u < 0.9) {
    let r = 3 + (1 - (1 - ring) ** 2) * 28;
    arc(c, 0, 0, r * k, skew, ring < 0.44 ? hot : ring < 0.72 ? "#d894a0" : "#846e86", ring > 0.4);
    if (u < 0.39) arc(c, 0, 0, (r - 1.2) * k, skew, cream, true);
  }
  if (core > 0) {
    const a = Math.min(1, u / 0.12),
      r = (3 + 7 * Math.sin(Math.min(1, u / 0.54) * Math.PI)) * Math.min(1, core * 2) * a;
    for (let pass = 0; pass < 3; pass++) {
      const len = r * [1, 0.69, 0.38][pass],
        pts = [];
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6 + 0.13 * pass,
          factor = i % 2 === 0 ? (i % 4 === 0 ? 1.6 : 1.1) : 0.55;
        pts.push([Math.cos(ang) * len * factor * k, Math.sin(ang) * len * factor * 0.85 * k]);
      }
      P(c, pts, ["#bc6e86", cu, hot][pass]);
    }
    O(c, 0, 0, Math.max(1, r * k * 0.34), Math.max(1, r * k * 0.26), cream);
    if (u < 0.19) {
      ray(-r * 1.5, 0, r * 1.5, -1, cream);
      ray(-1, -r, 1, r, hot);
    }
  }
  if (u > 0.13) {
    const f = bound((u - 0.13) / 0.87);
    for (let i = 0; i < 19; i++) {
      const a = i * 2.39996 + seed * 0.28,
        d = 3 + (11 + ((i * 13) % 31)) * f,
        xx = Math.cos(a) * d,
        yy = Math.sin(a) * d * 0.79;
      if (f > 0.37 + (i % 5) * 0.13) continue;
      ray(
        xx,
        yy,
        xx - Math.cos(a) * (1 + (i % 4 === 0 ? 2 : 0)),
        yy - Math.sin(a),
        f < 0.23 ? cream : i % 3 === 0 ? violet : cu,
      );
    }
  }
  c.restore();
}
