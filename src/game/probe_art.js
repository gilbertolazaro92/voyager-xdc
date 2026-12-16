/** Sonda óptica de prospección: tres siluetas de la lámina de expedición. */
import { P, L, O, R, sheet } from "./land_ink.js";
import { ENAMEL as C } from "./equipment_ink.js";
import { wrapDelta } from "./util.js";
const probes = new Map();
export function probeSprite(state = "patrulla") {
  if (probes.has(state)) return probes.get(state);
  const a = sheet(43, 35),
    c = a.getContext("2d"),
    dead = state === "inactiva",
    alert = state === "aviso";
  const p = (k, ...q) => P(c, q, k),
    l = (k, x, y, xx, yy, w = 1) => L(c, x, y, xx, yy, k, w),
    r = (k, x, y, w = 1, h = 1) => R(c, x, y, w, h, k);
  // Paleta caliza desgastada y visera oscura; la aleta larga está detrás del cuerpo.
  const up = dead ? 8 : alert ? -1 : 2;
  p(
    C.ink,
    [20, 13],
    [25, 8],
    [30, 4 + up],
    [34, 1 + up],
    [36, 1 + up],
    [35, 6 + up],
    [31, 11 + up],
    [27, 17],
    [21, 19],
  );
  p(C.mid, [23, 13], [27, 9], [31, 5 + up], [34, 3 + up], [33, 7 + up], [28, 13 + up], [26, 15]);
  p(C.sand, [26, 10], [32, 4 + up], [35, 2 + up], [34, 4 + up], [28, 12]);
  l(C.orange, 30, 6 + up, 32, 5 + up);
  r(C.ink, 31, 9 + up);
  // Estructura inferior de instrumento de prospección (dos patines desiguales).
  p(C.ink, [11, 22], [16, 21], [16, 25], [13, 29], [9, 29], [9, 27]);
  p(C.steel, [12, 23], [15, 23], [12, 27], [10, 28]);
  r(C.shade, 9, 28, 3);
  p(C.ink, [22, 21], [26, 21], [26, 25], [30, 27], [30, 29], [25, 28], [22, 25]);
  l(C.mid, 24, 23, 26, 26);
  r(C.shade, 27, 27, 2);
  // Aleta delantera mellada. Desplegarla anuncia el pulso también en escala de grises.
  const q = dead ? 4 : alert ? -5 : 0;
  p(
    C.ink,
    [15, 17],
    [11, 18 + q],
    [7, 19 + q],
    [2, 17 + q],
    [1, 15 + q],
    [5, 15 + q],
    [6, 13 + q],
    [12, 13 + q],
    [15, 14],
  );
  p(C.mid, [13, 16], [8, 17 + q], [3, 16 + q], [7, 15 + q], [11, 14 + q]);
  r(C.ivory, 5, 15 + q, 3);
  r(C.rust, 8, 14 + q, 2);
  // Panza instrumentada, no un disco simétrico. El ojo queda bajo una ceja en voladizo.
  p(
    C.ink,
    [8, 16],
    [10, 12],
    [16, 9],
    [22, 9],
    [29, 12],
    [32, 16],
    [31, 20],
    [27, 23],
    [22, 25],
    [14, 25],
    [10, 22],
  );
  p(C.steel, [9, 16], [12, 13], [21, 11], [28, 13], [31, 16], [29, 20], [23, 23], [16, 24], [11, 21]);
  p(C.mid, [18, 18], [29, 15], [30, 17], [27, 21], [22, 23], [17, 23]);
  p(C.dark, [10, 16], [16, 13], [21, 14], [21, 18], [18, 22], [13, 23], [10, 20]);
  O(c, 14, 18, 4, 3.5, C.ink);
  O(c, 14, 18, 2.5, 2, dead ? C.steel : C.optic);
  if (!dead) {
    if (alert) {
      O(c, 14, 18, 2, 2, C.signal);
      r(C.sun, 13, 17, 2);
      r(C.optic, 15, 19);
    } else {
      r(C.violet, 12, 17, 2);
      r(C.signal, 13, 17);
      r(C.mid, 15, 19);
    }
  }
  // Planos gruesos crema/oliva: una baliza que lleva años a la intemperie.
  p(
    C.ink,
    [7, 15],
    [10, 12],
    [15, 9],
    [21, 8],
    [27, 10],
    [31, 13],
    [31, 15],
    [25, 17],
    [20, 16],
    [17, 14],
    [12, 15],
    [9, 17],
    [7, 17],
  );
  p(
    dead ? C.shade : C.ivory,
    [9, 14],
    [14, 11],
    [20, 9],
    [25, 10],
    [29, 13],
    [25, 15],
    [21, 14],
    [17, 12.8],
    [13, 13.5],
    [9, 15.5],
  );
  l(C.sun, 13, 11, 19, 9);
  p(C.orange, [21, 9.5], [23, 10], [25, 14], [23, 14.5]);
  r(C.rust, 25, 12, 2);
  r(C.steel, 19, 11, 2);
  r(C.shade, 11, 14, 2);
  p(C.dark, [24, 18], [29, 16], [28, 19], [24, 21]);
  l(C.shade, 25, 18, 27, 17);
  r(C.ivory, 22, 20);
  r(C.dark, 17, 23, 3);
  if (alert) {
    r(C.signal, 21, 21, 3);
    r(C.violet, 22, 22, 2);
  } else if (!dead) {
    r(C.optic, 21, 22, 2);
  }
  if (dead) {
    l(C.ink, 11, 18, 16, 18);
    r(C.rust, 10, 20, 2);
  }
  probes.set(state, a);
  return a;
}

export function drawPost(c, post, camX, camY, w, h) {
  if (!post) return;
  const p = post.p,
    bx = Math.round(wrapDelta(camX, post.base, p.width)),
    by = Math.round(p.surfaceAt(post.base) - camY);
  const x = Math.round(wrapDelta(camX, post.x, p.width)),
    py = Math.round(post.y - camY),
    dead = post.sleeping || post.state === "inactiva";
  if (
    (bx < -32 || bx > w + 32 || by < -50 || by > h + 90) &&
    (x < -32 || x > w + 32 || py < -32 || py > h + 32)
  )
    return;
  if (!dead) {
    c.save();
    c.globalAlpha = 0.25;
    O(c, x, Math.round(p.surfaceAt(post.x) - camY) - 1, 11, 1.5, C.dark);
    c.restore();
  }
  P(
    c,
    [
      [bx - 8, by],
      [bx - 6, by - 3],
      [bx - 2, by - 4],
      [bx + 2, by - 4],
      [bx + 6, by - 2],
      [bx + 8, by],
    ],
    C.steel,
  );
  R(c, bx - 3, by - 12, 5, 10, C.ink);
  R(c, bx - 2, by - 11, 2, 8, C.mid);
  R(c, bx - 4, by - 14, 8, 4, C.dark);
  R(c, bx - 3, by - 13, 5, 1, C.sand);
  R(c, bx + 1, by - 12, 2, 1, C.violet);
  R(c, bx - 6, by - 2, 12, 1, C.shade);
  if (dead) {
    c.drawImage(probeSprite("inactiva"), bx - 18, by - 42);
    return;
  }
  c.save();
  c.translate(x, py);
  c.scale(-post.facing, 1);
  c.drawImage(probeSprite(post.state === "aviso" ? "aviso" : "patrulla"), -18, -17);
  c.restore();
  if (post.state === "aviso") {
    R(c, x - 3, py - 25, 7, 9, C.ink);
    R(c, x, py - 24, 1, 4, C.signal);
    R(c, x, py - 19, 1, 1, C.sun);
  }
  if (post.blink > 0) {
    R(c, x - 6, py - 19, 12, 2, C.ink);
    R(c, x - 6, py - 19, Math.ceil(12 * post.hp / post.maxHP), 1, C.sun);
  }
}
