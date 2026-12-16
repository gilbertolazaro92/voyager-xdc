/** Cuaderno de gruta. Siluetas a escala del bloque, en el plano posterior al traje.
 * Una estampa pequeña por anclaje visible; nunca un lienzo del tamaño de la mina. */
import { TILE, STONE } from "./world.js";
import { wrapDelta } from "./util.js";
import { P, L, R, O, sheet } from "./land_ink.js";
import { formationAlive, tipLength, beadX, dripFrame, seesStone } from "./grotto_drip.js";
import { catchesLight } from "./headlamp.js";
const T = TILE,
  cache = new WeakMap(),
  brown = ["#31363b", "#48504f", "#636b64", "#899083", "#a4a591"];
const floorKinds = ["spire", "staff", "tube", "bubbles", "fossil"];
function box(q) {
  const floor = floorKinds.includes(q.k),
    slope = q.k === "fold",
    Y = floor ? q.b * T : q.a * T;
  const top = floor ? -35 : slope ? -16 : 0,
    left = slope && q.d < 0 ? -16 : 0;
  return {
    x: q.x * T + left,
    y: Y + top,
    w: slope || q.k === "tube" ? 32 : T,
    h: q.k === "pillar" ? (q.b - q.a) * T : floor ? 51 : slope ? 75 : 34,
    left,
    top,
  };
}
function tooth(c, q) {
  const h = tipLength(q),
    x = beadX(q),
    [shadow, base, mid, edge, shine] = brown;
  P(
    c,
    [
      [0, 0],
      [16, 0],
      [14, 4],
      [12, 6],
      [x + 2, h - 4],
      [x, h],
      [x - 2, h - 3],
      [4, 7],
      [1, 5],
    ],
    base,
  );
  P(
    c,
    [
      [1, 0],
      [7, 1],
      [x, h - 1],
      [x - 2, h - 3],
      [4, 8],
      [1, 5],
    ],
    shadow,
  );
  P(
    c,
    [
      [6, 0],
      [13, 0],
      [11, 6],
      [x, h - 2],
      [x - 1, 10],
    ],
    mid,
  );
  L(c, 11, 1, x + 1, Math.floor(h * 0.58), edge);
  R(c, x, h - 4, 1, 3, shine);
  L(c, 1, 2, 5, 4, mid);
  R(c, 14, 0, 2, 4, mid);
  R(c, 14, 4, 1, 3, edge);
}
function spire(c, q) {
  const h = 15 + (q.v % 16),
    [shadow, base, mid, edge] = brown;
  P(
    c,
    [
      [0, 0],
      [1, -4],
      [4, -7],
      [6, -h + 6],
      [9, -h],
      [11, -h + 9],
      [13, -6],
      [16, -3],
      [16, 0],
    ],
    base,
  );
  P(
    c,
    [
      [1, 0],
      [5, -7],
      [8, -h + 3],
      [9, -h],
      [9, -6],
      [8, -2],
    ],
    mid,
  );
  P(
    c,
    [
      [10, 0],
      [11, -h + 10],
      [12, -7],
      [16, -3],
      [16, 0],
    ],
    shadow,
  );
  L(c, 9, -h + 2, 7, -Math.floor(h / 2), edge);
  R(c, 2, -2, 5, 1, edge);
}
function curtain(c, q) {
  // Bajo los dos peldaños del techo. El alto de cada pliegue forma una sola orla en diagonal.
  for (const side of [0, 1]) {
    const off = side * q.d * 16,
      base = side * q.step * 16;
    for (let i = 0; i < 16; i++) {
      const u = q.d === 1 ? i : 15 - i,
        t = side * 16 + u,
        flute = (t + (q.v % 4)) % 8;
      const len = Math.round(
        24 - q.step * (u / 15) * 7 + 5 * Math.sin(t * 0.19 + q.v) + [0, 2, 4, 5, 6, 4, 2, 0][flute],
      );
      const col = ["#393e42", "#474d4d", "#5b605b", "#76796b", "#898b78", "#74796f", "#575e5b", "#454c4b"][
        flute
      ];
      R(c, off + i, base, 1, len, col);
      R(c, off + i, base + len - 2, 1, 2, flute >= 2 && flute <= 5 ? "#a09f86" : "#656c61");
      if (flute === 4) R(c, off + i, base + 5, 1, Math.max(4, len - 15), "#949783");
    }
  }
}
function pillar(c, q) {
  const h = (q.b - q.a) * T;
  for (let y = 0; y < h; y++) {
    const t = y / h,
      bend = Math.sin(2.9 * t + q.v) * 1.4,
      r = Math.round(2.4 + 5.8 * (Math.exp(-11 * t) + Math.exp(-10 * (1 - t)))),
      x = Math.round(8 + bend);
    const l = Math.max(0, x - r),
      b = Math.min(16, x + r + 1);
    R(c, l, y, b - l, 1, "#40484a");
    R(c, l + 1, y, Math.max(1, r - 1), 1, "#60665f");
    R(c, Math.min(14, x - 1), y, Math.max(1, r >> 1), 1, "#878a77");
    if (y % 23 < 7) R(c, x, y, 1, 1, "#9a9981");
    if ((y + 4) % 23 < 2 && y > 11 && y < h - 8) R(c, l, y, b - l - 1, 1, "#515751");
  }
}
function roots(c, q) {
  const d = 15 - (q.depth - 4) * 2,
    n = q.v % 3;
  for (const [x, y, k] of [
    [2, d + 4, 1],
    [8, d + 11, -1],
    [13, d + 1, 1],
  ]) {
    L(c, x, 0, x - k, 6, "#514e41");
    L(c, x - k, 6, x + 2 * k, y - 4, "#6e624d");
    L(c, x + 2 * k, y - 4, x + k, y, "#796b51");
    L(c, x, 7, x - 2 * k, 10, "#6c614e");
    R(c, x - 2 * k, 10, 1, 3, "#514e45");
  }
  // Escamas puntuales, sin halo, sin teñir el muro ni emitir luz de sala.
  for (const [x, y] of [
    [2, 1],
    [5, 3],
    [10, 2],
    [12, 4],
    [14, 1],
    [4, 6],
  ]) {
    R(c, x, y + n, 2, 2, "#425b50");
    R(c, x, y + n, 1, 1, q.depth < 7 ? "#82967d" : "#697b69");
  }
}
function ice(c, q) {
  // Sección del hielo macizo bajo los pies, no partículas que suben por el aire.
  P(
    c,
    [
      [0, 2],
      [6, 1],
      [15, 4],
      [15, 13],
      [10, 14],
      [2, 11],
    ],
    "#536f7f",
  );
  L(c, 0, 1, 13, 3, "#8198a4");
  L(c, 3, 10, 10, 13, "#657e8d");
  for (const [x, y, r] of [
    [5, 5, 2],
    [11, 8, 2],
    [6, 10, 1],
    [13, 5, 1],
  ]) {
    O(c, x, y, r + 1, r, "#324b60");
    R(c, x - r, y - 1, 1, 1, "#c1d1cf");
    R(c, x, y + r, 1, 1, "#8aa7b3");
  }
}
function basalt(c, q) {
  const n = q.v % 3;
  // Tres envolturas enfriadas; vacío negro detrás del labio, sin ascua ni emisión.
  P(
    c,
    [
      [0, 0],
      [1, -8],
      [5, -17],
      [12, -22 - n],
      [20, -23],
      [27, -18],
      [31, -10],
      [32, 0],
    ],
    "#37393d",
  );
  P(
    c,
    [
      [1, -1],
      [3, -10],
      [8, -17],
      [14, -20 - n],
      [21, -20],
      [28, -14],
      [30, -7],
      [29, -3],
      [24, -6],
      [20, -13],
      [13, -14],
      [8, -10],
      [5, -2],
    ],
    "#62635e",
  );
  P(
    c,
    [
      [4, 0],
      [6, -9],
      [12, -15],
      [19, -16],
      [24, -12],
      [28, -5],
      [29, 0],
    ],
    "#22252c",
  );
  P(
    c,
    [
      [7, -1],
      [8, -7],
      [13, -12],
      [19, -12],
      [24, -7],
      [26, 0],
      [23, -1],
      [19, -7],
      [13, -8],
      [10, -3],
    ],
    "#45494b",
  );
  P(
    c,
    [
      [10, 0],
      [12, -6],
      [16, -8],
      [20, -6],
      [23, -1],
      [20, 0],
    ],
    "#141a21",
  );
  L(c, 4, -12, 10, -18, "#83837a");
  L(c, 13, -20 - n, 19, -21, "#767970");
  L(c, 20, -21, 22, -18, "#383c41");
  L(c, 25, -15, 28, -11, "#828178");
  R(c, 0, -1, 7, 1, "#74746a");
  R(c, 25, -2, 6, 2, "#515554");
}
function fossil(c, q) {
  P(
    c,
    [
      [0, 2],
      [4, 1],
      [13, 2],
      [16, 6],
      [15, 13],
      [9, 15],
      [2, 13],
    ],
    "#766853",
  );
  L(c, 1, 13, 14, 10, "#645b4d");
  L(c, 1, 4, 13, 2, "#908169");
  const pts = [
    [14, 9],
    [13, 5],
    [10, 3],
    [6, 3],
    [3, 5],
    [2, 8],
    [4, 11],
    [7, 12],
    [10, 11],
    [11, 8],
    [10, 6],
    [8, 5],
    [6, 6],
    [5, 8],
    [7, 9],
    [8, 8],
  ];
  for (let j = 1; j < pts.length; j++) {
    L(c, pts[j - 1][0], pts[j - 1][1] + 1, pts[j][0], pts[j][1] + 1, "#4c493e");
    L(c, ...pts[j - 1], ...pts[j], "#bdac84");
  }
  for (const [x, y, i, j] of [
    [12, 5, 11, 7],
    [9, 3, 9, 5],
    [5, 4, 6, 6],
    [3, 7, 5, 8],
    [5, 11, 6, 9],
    [9, 11, 9, 9],
  ])
    L(c, x, y, i, j, "#9a896a");
}
function staff(c, q) {
  L(c, 5, -1, 8, -29, "#3b4142", 3);
  L(c, 6, -1, 9, -30, "#978e70", 2);
  L(c, 7, -2, 10, -29, "#b0a381");
  for (let i = 0; i < 7; i++) {
    const y = -4 - i * 3,
      x = 6 + Math.round(-y * 0.1);
    R(c, x - 1, y, i % 2 ? 2 : 3, 1, "#494b47");
  }
  R(c, 7, -30, 6, 3, "#596064");
  R(c, 8, -30, 4, 1, "#b1a888");
  R(c, 7, -23, 3, 2, "#976c53");
  R(c, 3, -1, 9, 1, "#64675c");
}
function stamp(q, b) {
  let s = cache.get(q);
  if (s) return s;
  s = sheet(b.w, b.h);
  const c = s.getContext("2d");
  c.translate(-b.left, -b.top);
  ({ tooth, drip: tooth, spire, pillar, fold: curtain, roots, bubbles: ice, tube: basalt, fossil, staff })[
    q.k
  ](c, q);
  cache.set(q, s);
  return s;
}
const screen = (p, cx, w, x) => Math.round(w / 2 + wrapDelta(cx + w / 2, x, p.width));
export function drawGrotto(c, p, cx, cy, w, h, eye) {
  const g = p.grotto;
  if (!g || !eye) return;
  for (const q of eye.beds) {
    const x = screen(p, cx, w, q.x * T),
      y = Math.round(q.y * T + 4 - cy);
    if (x + q.n * T < 0 || x > w || y < 0 || y > h) continue;
    // Costra en el muro posterior a la cota ORIGINAL. Nunca sigue la superficie en movimiento.
    for (let i = 0; i < q.n; i++) {
      const xx = x + i * T,
        v = (q.x + i * 13) % 7;
      R(c, xx, y - 1, 16, 2, "#636e64");
      R(c, xx, y - 2, 16, 1, "#989987");
      if (v !== 2) {
        R(c, xx + v, y - 3, Math.min(16 - v, 3 + 2 * v), 1, "#9e9f8b");
        R(c, xx + 2, y + 1, 3 + v, 1, "#697366");
      }
      if (v < 3) R(c, xx + 10, y + 2, 2, 1, "#59675d");
    }
  }
  for (const q of g.lips) {
    const x = screen(p, cx, w, q.x * T),
      y = Math.round(q.y * T - cy);
    if (
      x < -T ||
      x > w ||
      y < -T ||
      y > h ||
      p.tileAt(q.x, q.y) !== STONE ||
      !seesStone(p, eye, (q.x + 0.5) * T, q.y * T - 1)
    )
      continue;
    R(c, x, y, T, 2, "#8d9282");
    R(c, x + 2, y + 2, 10, 1, "#b1ad91");
    L(c, x + 1, y + 5, x + 6, y + 7, "#747a70");
    L(c, x + 7, y + 7, x + 14, y + 5, "#747a70");
  }
  for (const q of g.forms) {
    const b = box(q),
      x = screen(p, cx, w, b.x),
      y = Math.round(b.y - cy);
    if (x + b.w < 0 || x > w || y + b.h < 0 || y > h || !formationAlive(p, q)) continue;
    const wx = (q.x + 0.5) * T,
      fy = floorKinds.includes(q.k)
        ? q.b * T - 2
        : q.k === "pillar"
          ? Math.max(q.a * T + 1, Math.min(q.b * T - 2, eye.y))
          : q.a * T + 8;
    if (!seesStone(p, eye, wx, fy)) continue;
    const lit = eye.lamp ? catchesLight(p, eye, eye.dir, eye.x + wrapDelta(eye.x, wx, p.width), fy) : 0;
    c.save();
    c.globalAlpha = Math.min(1, (q.k === "roots" ? 0.8 : 0.72) + lit * 0.6);
    c.drawImage(stamp(q, b), x, y);
    c.restore();
  }
}
function paintDrop(c, f, x, origin, col, bright) {
  if (f.drop != null) {
    const y = Math.round(f.drop - origin);
    R(c, x, y - 3, 1, 3, bright ? "#d7e6d6" : "#899b9a");
    R(c, x - 1, y, 2, 2, col);
  } else if (f.bead) {
    R(c, x, Math.round(f.start - origin), 1, 2, col);
  }
  if (!f.ring) return;
  const y = Math.round(f.y - origin),
    r = Math.min(15 - (Math.floor(f.x) % T), 7, 1 + Math.floor(f.ring / 3)),
    len = f.ring > 16 ? 2 : 3;
  R(c, x - r, y, len, 1, col);
  R(c, x + r - len + 1, y, len, 1, col);
  if (f.wet > 1 && f.ring < 17) {
    R(c, x - r + 1, y + 1, 2, 1, col);
    R(c, x + r - 2, y + 1, 2, 1, col);
  }
  if (f.ring <= 4) R(c, x, y - 2, 1, 2, col);
}
export function grottoDrops(c, p, cx, cy, w, h, eye) {
  const g = p.grotto;
  if (!g?.beds.length || !eye) return;
  for (const q of g.forms) {
    if (q.k !== "drip") continue;
    const x = screen(p, cx, w, q.x * T + beadX(q));
    if (x < -8 || x > w + 8 || q.a * T > cy + h || cy > (q.b + 16) * T) continue;
    const f = dripFrame(p, q, g.t);
    if (f && f.y >= cy && seesStone(p, eye, f.x, f.drop ?? (f.ring ? f.y - 1 : f.start)))
      paintDrop(c, f, x, Math.round(cy), "#92b6b5", false);
  }
}
export function grottoGlints(c, p, o, dir) {
  const g = p.grotto;
  if (!g) return;
  for (const q of g.forms) {
    const x = o.x + wrapDelta(o.x, q.x * T + (q.k === "drip" ? beadX(q) : 8), p.width);
    if (dir * (x - o.x) < 0 || Math.abs(x - o.x) > 155) continue;
    if (q.k === "drip") {
      const f = dripFrame(p, q, g.t);
      if (!f) continue;
      const y = f.ring ? f.y - 1 : (f.drop ?? f.start);
      const k = catchesLight(p, o, dir, x, y);
      if (k > 0.015) {
        c.save();
        c.globalAlpha = Math.min(1, 0.24 + k);
        paintDrop(c, f, Math.round(x), 0, "#f4f5d5", true);
        c.restore();
      }
      continue;
    }
    if (!formationAlive(p, q)) continue;
    let y = floorKinds.includes(q.k) ? q.b * T - 1 : q.a * T + 10;
    if (q.k === "pillar")
      y = Math.max(q.a * T + 2, Math.min(q.b * T - 3, Math.round(o.y + (x - o.x) * dir * 0.11)));
    const k = catchesLight(p, o, dir, x, y);
    if (k < 0.035) continue;
    c.save();
    c.globalAlpha = Math.min(0.78, k + 0.08);
    R(c, x, y, 1, q.k === "fold" || q.k === "pillar" ? 5 : 2, q.k === "bubbles" ? "#ceeff1" : "#e7ddad");
    c.restore();
  }
}
