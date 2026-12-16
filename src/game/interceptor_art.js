/** Escolta orbital: caparazón de láminas y sensor frontal. No se usa en la superficie. */
import { SpriteEVA } from "./eva_model.js";
import { makeCanvas } from "./assets.js";
import { cached, put, line } from "./orbital_ink.js";
const { poly: P, line: L, pixel: R, oval: O } = SpriteEVA,
  clamp = (v) => Math.max(0, Math.min(1, v));
export const ESCORT_SCALE = 0.186;
const E = {
  ink: "#1a1d31",
  deep: "#2a293f",
  edge: "#4b4358",
  shade: "#646075",
  slate: "#7d7a8a",
  shell: "#a6afa7",
  silver: "#c4c9b8",
  pearl: "#e5dfc9",
  red: "#bf5e63",
  rose: "#f38e85",
  hot: "#ffce97",
  white: "#fff2ce",
  jade: "#739e97",
};
// Matrices nacaradas: tres pares de láminas montadas alrededor de un vacío, no alas de un avión terrestre.
function shell(c, points, colors) {
  const [a, b, d, e, f] = points;
  const cx = Math.round((a[0] + b[0] + d[0] + e[0] + f[0]) / 5),
    cy = Math.round((a[1] + b[1] + d[1] + e[1] + f[1]) / 5);
  P(c, points, E.ink);
  const inner = points.map(([x, y]) => [Math.round(cx + (x - cx) * 0.925), Math.round(cy + (y - cy) * 0.9)]);
  P(c, inner, colors[1]);
  P(c, [inner[0], inner[1], inner[2], [cx + 1, cy], inner[4]], colors[0]);
  P(c, [inner[2], inner[3], inner[4], [cx + 1, cy]], colors[2]);
  line(c, [inner[0], inner[1], inner[2]], colors[3]);
  L(c, inner[0][0] + 1, inner[0][1] + 1, cx, cy, colors[2]);
  for (let j = 0; j < 5; j++) {
    const st = 0.3 + j * 0.11;
    const xx = Math.round(inner[1][0] * (1 - st) + inner[2][0] * st),
      yy = Math.round(inner[1][1] * (1 - st) + inner[2][1] * st);
    L(c, xx, yy + 2, xx - 2, yy + 5, j % 3 ? colors[1] : colors[2]);
  }
}
function alienPlate(c) {
  const a = [E.shell, E.slate, E.shade, E.pearl],
    b = [E.slate, E.shade, E.edge, E.silver],
    v = [E.shade, E.edge, E.deep, E.slate];
  // Las puntas se abren en dirección opuesta al morro. Hay aire visible entre la quilla y las pinzas.
  shell(
    c,
    [
      [2, -6],
      [23, -32],
      [70, -47],
      [46, -20],
      [16, 1],
    ],
    v,
  );
  shell(
    c,
    [
      [3, 5],
      [28, 24],
      [64, 44],
      [43, 42],
      [9, 26],
    ],
    v,
  );
  shell(
    c,
    [
      [-32, -2],
      [-14, -19],
      [33, -30],
      [18, -11],
      [-6, 1],
    ],
    b,
  );
  shell(
    c,
    [
      [-36, 4],
      [-9, 5],
      [35, 27],
      [20, 28],
      [-18, 16],
    ],
    b,
  );
  P(
    c,
    [
      [-77, 1],
      [-54, -7],
      [-27, -8],
      [-11, -11],
      [12, -9],
      [32, -2],
      [48, 4],
      [31, 12],
      [3, 15],
      [-29, 12],
      [-49, 9],
    ],
    E.ink,
  );
  P(
    c,
    [
      [-73, 1],
      [-52, -5],
      [-27, -6],
      [-9, -9],
      [14, -6],
      [29, -1],
      [46, 4],
      [21, 8],
      [-23, 7],
      [-51, 5],
    ],
    E.edge,
  );
  P(
    c,
    [
      [-65, 2],
      [-44, 0],
      [-24, -4],
      [12, -4],
      [25, 1],
      [8, 8],
      [-31, 8],
    ],
    E.deep,
  );
  shell(
    c,
    [
      [-59, -4],
      [-30, -23],
      [15, -39],
      [-4, -22],
      [-29, -10],
    ],
    a,
  );
  shell(
    c,
    [
      [-23, -14],
      [-2, -34],
      [51, -49],
      [31, -28],
      [7, -16],
    ],
    b,
  );
  shell(
    c,
    [
      [5, -20],
      [30, -38],
      [83, -50],
      [51, -30],
      [28, -20],
    ],
    a,
  );
  shell(
    c,
    [
      [-53, 7],
      [-30, 6],
      [-9, 16],
      [17, 36],
      [-18, 23],
    ],
    a,
  );
  shell(
    c,
    [
      [-17, 14],
      [5, 8],
      [35, 23],
      [55, 41],
      [16, 29],
    ],
    b,
  );
  shell(
    c,
    [
      [8, 12],
      [32, 4],
      [58, 16],
      [79, 34],
      [39, 25],
    ],
    a,
  );
  shell(
    c,
    [
      [17, -4],
      [39, -17],
      [71, -19],
      [47, -5],
      [28, 2],
    ],
    v,
  );
  shell(
    c,
    [
      [26, 4],
      [46, -4],
      [82, 0],
      [62, 7],
      [40, 9],
    ],
    b,
  );
  line(
    c,
    [
      [-62, 0],
      [-46, -5],
      [-34, -6],
    ],
    E.rose,
  );
  line(
    c,
    [
      [-48, 8],
      [-31, 10],
      [-22, 12],
    ],
    E.red,
  );
  line(
    c,
    [
      [1, -25],
      [16, -32],
      [32, -35],
    ],
    E.jade,
  );
  line(
    c,
    [
      [24, -27],
      [49, -36],
      [66, -39],
    ],
    E.rose,
  );
  line(
    c,
    [
      [15, 19],
      [29, 21],
      [42, 29],
    ],
    E.jade,
  );
  for (let j = 0; j < 3; j++) {
    L(c, 3 + j * 5, -28 - j, 5 + j * 5, -31 - j, E.silver);
    R(c, 32 + j * 4, 14 + j, 2, 1, E.pearl);
  }
  // Cámara acorazada entre las escamas; el iris frontal no es un parabrisas.
  P(
    c,
    [
      [-15, -7],
      [-4, -14],
      [7, -12],
      [14, -6],
      [25, -2],
      [29, 2],
      [18, 7],
      [0, 8],
      [-14, 5],
      [-22, 3],
    ],
    E.ink,
  );
  P(
    c,
    [
      [-14, -7],
      [-3, -11],
      [5, -10],
      [12, -5],
      [21, -2],
      [14, -1],
      [-3, -2],
      [-14, 0],
    ],
    E.shade,
  );
  P(
    c,
    [
      [-9, 4],
      [-1, 1],
      [17, 1],
      [24, 3],
      [15, 6],
      [1, 7],
    ],
    E.edge,
  );
  for (let i = 0; i < 5; i++) {
    const x = -9 + i * 4,
      y = -3 + (i % 2);
    line(
      c,
      [
        [x, y + 2],
        [x + 2, y - 3],
        [x + 4, y - 4],
      ],
      i % 2 ? E.slate : E.shell,
    );
    L(c, x + 1, y + 3, x + 3, y + 1, E.deep);
    R(c, x + 2, y - 3, 1, 1, E.silver);
  }
  for (const [x, y, n] of [
    [-22, -17, 9],
    [3, -27, 10],
    [44, -34, 14],
    [46, 22, 11],
    [-22, 12, 7],
    [41, -7, 8],
  ]) {
    line(
      c,
      [
        [x, y],
        [x + 5, y - 1],
        [x + n, y - 4],
      ],
      E.shade,
    );
    line(
      c,
      [
        [x + 1, y - 1],
        [x + 4, y - 2],
        [x + n - 2, y - 4],
      ],
      E.silver,
    );
    for (let j = 0; j < 3; j++) R(c, x + j * 3, y + 1 - j, 1, 1, E.ink);
  }
  for (const [x, y, j] of [
    [-11, -12, 1],
    [12, -22, 1],
    [34, -27, 1],
    [-15, 12, -1],
    [10, 18, -1],
    [41, 22, -1],
  ]) {
    O(c, x, y, 3, 2, E.ink);
    L(c, x - 2, y, x + 1, y - j, E.jade);
    R(c, x - 1, y - j, 1, 1, E.silver);
  }
  R(c, 11, 6, 4, 1, E.red);
  R(c, 20, 3, 3, 1, E.jade);
}
const alienStamp = () => cached("carapace", 170, 110, 82, 54, alienPlate);
function iris(c, t, charge, hit) {
  const w = Math.round(12 + 4 * charge),
    blink = (Math.sin(t * 2) + 1) * 0.5;
  P(
    c,
    [
      [-53, 1],
      [-39, -7],
      [-18, -8],
      [-8, -3],
      [-14, 5],
      [-34, 10],
      [-47, 6],
    ],
    E.ink,
  );
  P(
    c,
    [
      [-49, 1],
      [-38, -5],
      [-21, -6],
      [-14, -3],
      [-18, 3],
      [-35, 7],
      [-44, 4],
    ],
    E.shade,
  );
  P(
    c,
    [
      [-46, 1],
      [-38, -3],
      [-24, -5],
      [-18, -2],
      [-21, 3],
      [-34, 5],
      [-43, 4],
    ],
    E.deep,
  );
  O(c, -33, 0, w, 3 + (charge > 0.5), hit ? E.white : E.red);
  O(c, -34, 0, w - 4, 2, charge > 0.55 ? E.hot : E.rose);
  R(c, -37, -2, 2, 5, charge > 0.1 || blink > 0.65 ? E.white : E.hot);
  R(c, -36, -3, 1, 1, E.white);
  for (let i = 0; i < 4; i++) R(c, -19 + i * 4, -1 - (i % 2), 2, 1, i < charge * 4 ? E.hot : E.slate);
}
let alienBuf;
export function drawAlien(c, x, y, k, o = {}) {
  if (!alienBuf) alienBuf = makeCanvas(190, 120);
  const ac = alienBuf.getContext("2d"),
    t = o.time || 0,
    charge = clamp(o.charge || 0);
  ac.setTransform(1, 0, 0, 1, 0, 0);
  ac.clearRect(0, 0, 190, 120);
  ac.save();
  ac.translate(86, 58);
  let n = Math.round(5 + 4 * Math.sin(t * 9));
  for (const [xx, yy] of [
    [51, -3],
    [51, 8],
  ]) {
    P(
      ac,
      [
        [xx, yy - 2],
        [xx + 13, yy - 1],
        [xx + 22 + n, yy],
        [xx + 13, yy + 1],
        [xx, yy + 1],
      ],
      "#6c697b",
    );
    L(ac, xx + 4, yy, xx + 17 + n, yy, E.jade);
  }
  put(ac, alienStamp());
  // Un ribete de patrulla distingue los contactos reales de los ecos de entrenamiento.
  if (Number.isInteger(o.mark)) {
    const color = [E.rose, E.silver, E.jade][o.mark % 3];
    L(ac, 32, -30, 45, -34, color, 2);
    R(ac, 41, -33, 3, 1, E.pearl);
  }
  iris(ac, t, charge, o.hit > 0);
  if (o.hit > 0) {
    line(
      ac,
      [
        [-52, -6],
        [-29, -22],
        [-5, -28],
      ],
      E.white,
      2,
    );
    line(
      ac,
      [
        [13, 23],
        [38, 34],
        [50, 38],
      ],
      E.hot,
    );
  }
  ac.restore();
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(alienBuf, Math.round(x - 86 * k), Math.round(y - 58 * k), 190 * k, 120 * k);
  // Las muescas ópticas convergen hacia el iris. A 400×210 cada trazo conserva al menos un píxel.
  if (charge > 0.2) {
    const spread = 4 + 14 * (1 - charge),
      width = Math.max(1, Math.round(1.4 * k)),
      col = charge > 0.73 ? E.hot : E.rose;
    for (const dy of [-1, 1])
      L(c, x - (62 + spread) * k, y + dy * (spread + 6) * k, x - 59 * k, y + dy * spread * k, col, width);
  }
  c.restore();
}
// Un fragmento conserva la estría y el canto originales: es un recorte del mismo casco, no un cuadrado genérico.
const chips = [
  [-34, -16, 32, 14],
  [-3, -25, 36, 17],
  [42, -34, 46, 17],
  [38, 19, 38, 16],
  [-4, 18, 27, 14],
  [-51, 3, 27, 11],
  [48, 1, 32, 12],
];
export function fragmentOrigin(i) {
  return chips[i % chips.length].slice(0, 2);
}
export function fragment(c, id, x, y, k, angle) {
  const j = id % chips.length,
    [sx, sy, w, h] = chips[j];
  const im = cached("frag" + j, w, h, w >> 1, h >> 1, (ctx) => {
    const base = alienStamp();
    ctx.drawImage(base.cv, base.ox + sx - (w >> 1), base.oy + sy - (h >> 1), w, h, -(w >> 1), -(h >> 1), w, h);
    const mask = makeCanvas(w, h),
      mc = mask.getContext("2d");
    mc.translate(w >> 1, h >> 1);
    P(
      mc,
      [
        [-w / 2, -1],
        [-w / 3, -h / 2],
        [w / 2, -h / 2 + 1],
        [w / 2 - 2, h / 3],
        [0, h / 2],
        [-w / 3, h / 2 - 1],
      ],
      "#fff",
    );
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask, -(w >> 1), -(h >> 1));
    ctx.globalCompositeOperation = "source-over";
  });
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(angle);
  c.scale(k, k);
  put(c, im);
  c.restore();
}
