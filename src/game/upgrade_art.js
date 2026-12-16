/** Piezas del catálogo físico. Las estampas reducidas se muestrean a píxel entero
 * del mismo dibujo que el banco; no hay emojis, imágenes de red ni azar de juego. */
import { makeCanvas } from "./assets.js";
import { block } from "./panel_ink.js";
import { P, L } from "./land_ink.js";
import { BRANCHES } from "./eva_upgrades.js";
// Siluetas mecánicas sobre cuadrícula: corazón de reserva, celda de campo, bota, tobera y depósito.
function suitPart(c, id, x, y) {
  const ink = "#13242c",
    paper = "#ecdfbf",
    mint = "#a4e1c9",
    copper = "#e7955d",
    light = "#f9bd82",
    dull = "#98aaa4";
  const r = (a, b, w, h, col) => block(c, x + a, y + b, w, h, col),
    l = (a, b, aa, bb, col, w = 1) => L(c, x + a, y + b, x + aa, y + bb, col, w),
    p = (a, col) =>
      P(
        c,
        a.map(([a, b]) => [x + a, y + b]),
        col,
      );
  if (id === "health") {
    p(
      [
        [-13, -7],
        [-8, -12],
        [-3, -12],
        [0, -8],
        [4, -12],
        [10, -12],
        [14, -7],
        [13, -2],
        [1, 11],
        [-1, 11],
        [-13, -2],
      ],
      ink,
    );
    p(
      [
        [-11, -6],
        [-7, -10],
        [-4, -10],
        [0, -5],
        [5, -10],
        [9, -10],
        [12, -6],
        [10, -2],
        [0, 8],
        [-10, -2],
      ],
      "#d87c66",
    );
    l(-8, -5, -5, -8, paper, 2);
    l(-9, 0, -3, 0, paper);
    l(-3, 0, -1, -3, paper);
    l(-1, -3, 2, 3, paper);
    l(2, 3, 5, -1, paper);
    l(5, -1, 9, -1, paper);
  } else if (id === "shield") {
    const a = [
      [-12, -11],
      [12, -11],
      [11, 0],
      [7, 6],
      [0, 12],
      [-7, 6],
      [-11, 0],
    ];
    p(a, ink);
    p(
      [
        [-10, -9],
        [10, -9],
        [9, 0],
        [5, 5],
        [0, 9],
        [-5, 5],
        [-9, 0],
      ],
      mint,
    );
    p(
      [
        [0, -8],
        [8, -8],
        [7, 0],
        [4, 4],
        [0, 7],
      ],
      "#60999a",
    );
    l(-8, -6, 7, -6, paper, 2);
    l(-5, -1, -1, 3, ink);
    l(-1, 3, 5, -3, ink);
  } else if (id === "walk") {
    p(
      [
        [-8, -12],
        [3, -12],
        [4, -2],
        [9, 1],
        [14, 3],
        [14, 9],
        [-12, 9],
        [-12, 2],
        [-9, -2],
      ],
      ink,
    );
    p(
      [
        [-7, -10],
        [2, -10],
        [2, -2],
        [6, 1],
        [11, 3],
        [12, 6],
        [-10, 6],
        [-9, 1],
        [-6, -2],
      ],
      paper,
    );
    r(-8, -7, 9, 2, copper);
    r(-8, -4, 8, 2, copper);
    r(-10, 5, 22, 2, "#788887");
    for (let j = -10; j < 12; j += 5) r(j, 8, 3, 2, ink);
  } else if (id === "flight") {
    p(
      [
        [-9, -11],
        [8, -11],
        [11, -6],
        [7, 5],
        [9, 8],
        [-10, 8],
        [-8, 5],
        [-11, -6],
      ],
      ink,
    );
    p(
      [
        [-7, -9],
        [6, -9],
        [8, -5],
        [4, 3],
        [-5, 3],
        [-8, -5],
      ],
      paper,
    );
    r(-8, -5, 16, 3, "#899698");
    r(-6, 1, 12, 2, copper);
    r(-8, 5, 15, 2, dull);
    p(
      [
        [-5, 8],
        [-2, 14],
        [0, 10],
        [2, 13],
        [5, 8],
      ],
      light,
    );
  } else if (id === "tank") {
    r(-7, -13, 14, 3, ink);
    r(-8, -10, 16, 2, dull);
    p(
      [
        [-8, -8],
        [-5, -11],
        [5, -11],
        [9, -8],
        [9, 8],
        [5, 12],
        [-5, 12],
        [-9, 8],
      ],
      ink,
    );
    p(
      [
        [-6, -7],
        [-4, -9],
        [4, -9],
        [7, -7],
        [7, 7],
        [4, 9],
        [-4, 9],
        [-6, 7],
      ],
      mint,
    );
    r(-6, -4, 13, 3, "#718c8c");
    r(-6, 4, 13, 3, "#718c8c");
    r(-3, -7, 2, 13, paper);
  } else if (id === "charger") {
    // Cargador de la herramienta: peine de celdas detrás y aleta de refrigeración delante.
    r(-13, -9, 26, 18, ink);
    r(-11, -7, 22, 14, "#2c4450");
    for (let k = 0; k < 4; k++) r(-9 + k * 6, -5, 4, 9, "#8fa4a0");
    r(-13, 1, 26, 3, copper);
    r(-13, 7, 18, 3, "#788887");
    r(5, 5, 9, 5, "#111e27");
    r(6, 6, 7, 3, mint);
    r(-9, -11, 18, 2, paper);
    r(-2, 9, 4, 4, "#935a42");
  }
}
export function reactorCoil(c, x, y, scale, lit) {
  const ink = "#14242e",
    edge = "#52696a",
    cu = "#b3754e",
    amber = "#f4b67c",
    card = "#e5dbc4",
    mint = "#a3e3cc",
    muted = "#a3b5b3";
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  P(
    c,
    [
      [-25, -4],
      [-20, -9],
      [16, -9],
      [23, -5],
      [23, 4],
      [17, 9],
      [-19, 9],
      [-25, 4],
    ],
    ink,
  );
  block(c, -23, -3, 46, 7, edge);
  block(c, -18, -7, 34, 14, "#804d3f");
  block(c, -16, -6, 32, 3, "#f5c88a");
  for (let i = -16; i < 14; i += 6) {
    P(
      c,
      [
        [i, -8],
        [i + 3, -8],
        [i + 6, -4],
        [i + 6, 5],
        [i + 2, 8],
        [i - 1, 8],
        [i + 2, 4],
        [i + 2, -4],
      ],
      cu,
    );
    L(c, i, -7, i + 3, -4, amber);
    block(c, i + 3, -3, 1, 7, "#df9a62");
  }
  for (const q of [-23, 16]) {
    block(c, q, -6, 6, 12, "#3c5661");
    block(c, q + 1, -6, 3, 2, card);
    block(c, q + 1, 3, 4, 2, muted);
    block(c, q + 1, -1, 3, 3, lit ? mint : "#7d8d84");
  }
  block(c, -27, -2, 4, 5, muted);
  block(c, 22, -2, 5, 4, cu);
  c.restore();
}
// Módulo de acople en un bastidor biselado. Las dos aletas apiladas tienen un distintivo ámbar en el borde de ataque.
export function foldedModule(c, x, y, k, live) {
  const ink = "#12242c",
    steel = "#667d7e",
    pale = "#eee6d2",
    mint = "#a8dec9",
    amber = "#f6b675";
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(k, k);
  P(
    c,
    [
      [-30, 4],
      [-22, -4],
      [-1, -7],
      [9, -12],
      [21, -12],
      [17, -5],
      [27, -3],
      [32, 1],
      [19, 6],
      [-5, 9],
      [-22, 10],
    ],
    "#101e27",
  );
  P(
    c,
    [
      [-26, 4],
      [-19, -3],
      [-1, -4],
      [13, -11],
      [22, -11],
      [12, -1],
      [-9, 5],
    ],
    "#90a9a8",
  );
  P(
    c,
    [
      [-20, 3],
      [-11, -5],
      [-1, -5],
      [-6, 0],
      [13, -5],
      [25, -5],
      [18, 0],
      [-7, 8],
      [-23, 8],
    ],
    "#586d79",
  );
  P(
    c,
    [
      [-13, 2],
      [12, -5],
      [30, -2],
      [22, 2],
      [-5, 9],
      [-20, 8],
    ],
    "#d2c8a9",
  );
  P(
    c,
    [
      [-15, 6],
      [11, -2],
      [22, -2],
      [10, 2],
      [-9, 9],
      [-19, 8],
    ],
    "#935a42",
  );
  L(c, -12, 6, 13, -2, amber);
  block(c, -25, 3, 7, 6, steel);
  block(c, -24, 4, 2, 3, ink);
  block(c, -21, 4, 2, 3, ink);
  block(c, 2, -8, 11, 3, "#34414c");
  block(c, 9, -9, 12, 2, pale);
  block(c, -5, 1, 3, 2, live ? mint : "#c08456");
  for (const xx of [-12, 2, 12]) block(c, xx, 10 - Math.round((xx + 12) / 5), 4, 2, ink);
  c.restore();
}
// Motivos de inventario en una rejilla de seis píxeles: copo, aleta radiadora y trebol blindado.
const glyphs = {
  cold: ["..#..", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "..#.."],
  heat: ["..#..", ".#.#.", ".#.#.", "#.#.#", "#####", ".###.", "..#.."],
  rad: ["#...#", "##.##", ".###.", "..#..", ".....", ".###.", "#####"],
};
// Cartuchos con el troquel original de B-01. El color ayuda, la forma basta.
const channelInk = { cold: "#a4dce8", heat: "#ffac79", rad: "#eed798" };
function liner(c, id) {
  const r = (x, y, w, h, col) => block(c, x, y, w, h, col);
  r(3, 2, 14, 20, "#111e27");
  r(5, 0, 10, 3, "#788887");
  r(4, 3, 12, 16, "#697e81");
  r(5, 4, 10, 14, "#263a45");
  glyphs[id].forEach((row, j) =>
    [...row].forEach((v, i) => {
      if (v === "#") r(5 + i * 2, 4 + j * 2, 2, 2, channelInk[id]);
    }),
  );
  r(5, 19, 10, 2, "#b5b9a9");
  r(6, 21, 2, 2, "#b78159");
  r(12, 21, 2, 2, "#b78159");
}
const cache = new Map();
/** Una silueta por referencia; sin pieza genérica para referencias desconocidas. */
export function upgradeStamp(id, live = false) {
  const ship = id === "core" || id === "shrike",
    env = Object.hasOwn(glyphs, id);
  if (!ship && !env && !BRANCHES.includes(id)) return null;
  const key = id + (ship && live ? "+" : "");
  if (cache.has(key)) return cache.get(key);
  const [w, h] = id === "core" ? [58, 24] : id === "shrike" ? [66, 28] : env ? [20, 24] : [32, 32];
  const a = makeCanvas(w, h),
    c = a.getContext("2d");
  if (id === "core") reactorCoil(c, w / 2, h / 2, 1, live);
  else if (id === "shrike") foldedModule(c, w / 2, h / 2, 1, live);
  else if (env) liner(c, id);
  else {
    suitPart(c, id === "mine" ? "charger" : id, w / 2, h / 2);
    // Sello pequeño sobre la silueta de cargador reutilizada: identifica la broca sin crear otra pieza.
    if (id === "mine") {
      const p = c.getImageData(0, 0, w, h);
      const i = ((h / 2 | 0) * w + (w / 2 | 0)) * 4;
      p.data[i] = 231; p.data[i + 1] = 149; p.data[i + 2] = 93; p.data[i + 3] = 255;
      c.putImageData(p, 0, 0);
    }
  }
  cache.set(key, a);
  return a;
}
export function drawUpgrade(c, id, x, y, w, h, live = false) {
  const a = upgradeStamp(id, live);
  if (!a || w < 1 || h < 1) return;
  const z = Math.min(w / a.width, h / a.height),
    dw = Math.max(1, Math.floor(a.width * z)),
    dh = Math.max(1, Math.floor(a.height * z));
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(a, Math.round(x + (w - dw) / 2), Math.round(y + (h - dh) / 2), dw, dh);
  c.restore();
}
