/** Estación de escucha NÁCAR. Un esqueleto de antenas cerámicas; no usa el casco ni los comercios del astillero. */
import { block as R, cut, plate, screw } from "./panel_ink.js";
import { metalPoly as P, beam as L } from "./yard_hull.js";
import { drawText, textWidth } from "./assets.js";
import { NaveAlondra } from "./alondra_model.js";
import { clamp } from "./util.js";
import { WRECK_ROOMS, MOOR_TIME } from "./orbital_wreck.js";
import { roomFrame } from "./watch_room.js";
import { deckLight } from "./headlamp_art.js";
import { drawWatch, drawDeckEVA } from "./watch_art.js";
import { chestArt } from "./vestige_art.js";
const night = "#111923",
  shade = "#1d2837",
  deep = "#2e3444",
  slate = "#484a5a",
  iris = "#777189",
  pearl = "#c2b9af",
  rim = "#e5d7b8",
  gold = "#dfa767",
  hot = "#ffe1a1",
  cu = "#9b6a50",
  teal = "#598a8b",
  mint = "#ace3cd",
  glass = "#173745";
const line = (c, a, col, k = 1) => {
  for (let j = 1; j < a.length; j++) L(c, ...a[j - 1], ...a[j], col, k);
};
function oct(c, x, y, rx, ry, col) {
  P(
    c,
    [
      [x - rx, y - ry * 0.46],
      [x - rx * 0.56, y - ry],
      [x + rx * 0.54, y - ry],
      [x + rx, y - ry * 0.46],
      [x + rx, y + ry * 0.46],
      [x + rx * 0.54, y + ry],
      [x - rx * 0.56, y + ry],
      [x - rx, y + ry * 0.46],
    ],
    col,
  );
}
function stars(c, w, h) {
  R(c, 0, 0, w, h, "#101c29");
  for (let i = 1; i <= 65; i++) {
    const x = (i * 139 + ((i * i * 11) % 47)) % Math.ceil(w),
      y = (i * 31 + i * i * 19) % Math.ceil(h);
    R(c, x, y, i % 14 ? 1 : 2, 1, i % 4 ? "#546b76" : "#c6c3a4");
  }
}
function truss(c, x, y, n, flip = 1) {
  R(c, x, y, n, 2, pearl);
  R(c, x, y + 10, n, 3, slate);
  for (let k = 0; k < n - 9; k += 10)
    L(c, x + k, y + (flip === 1 ? 1 : 10), x + k + 10, y + (flip === 1 ? 10 : 1), iris, 2);
}
function arrayWing(c, x, y, damaged) {
  c.save();
  c.translate(x, y);
  P(
    c,
    [
      [0, 0],
      [13, -25],
      [49, -25],
      [38, 0],
    ],
    night,
  );
  P(
    c,
    [
      [2, -2],
      [14, -23],
      [46, -23],
      [36, -2],
    ],
    "#355161",
  );
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 5; i++) {
      if (damaged && j === 0 && i >= 3) continue;
      const xx = 7 + i * 6 + j * 5,
        yy = -10 - j * 11;
      P(
        c,
        [
          [xx, yy],
          [xx + 4, yy - 9],
          [xx + 9, yy - 9],
          [xx + 5, yy],
        ],
        (j + i) % 3 ? "#507182" : "#72889a",
      );
      L(c, xx + 2, yy - 3, xx + 6, yy - 3, "#83919a");
    }
  if (damaged) {
    P(
      c,
      [
        [31, -26],
        [50, -26],
        [47, -16],
        [42, -16],
        [41, -11],
        [36, -13],
        [37, -19],
        [31, -19],
      ],
      "#172430",
    );
    line(
      c,
      [
        [31, -25],
        [31, -19],
        [37, -19],
        [36, -13],
        [41, -11],
      ],
      cu,
    );
  }
  line(
    c,
    [
      [0, 0],
      [38, 0],
      [46, -20],
    ],
    pearl,
  );
  c.restore();
}
function dish(c, x, y, broken) {
  c.save();
  c.translate(x, y);
  L(c, 0, 0, 3, -14, slate, 5);
  L(c, 2, 0, 5, -13, pearl, 2);
  P(
    c,
    [
      [-19, -29],
      [-8, -25],
      [4, -23],
      [18, -23],
      [29, -28],
      [19, -15],
      [11, -12],
      [1, -13],
      [-10, -19],
    ],
    night,
  );
  P(
    c,
    [
      [-17, -27],
      [-6, -23],
      [9, -21],
      [23, -25],
      [17, -18],
      [8, -14],
      [0, -15],
      [-8, -20],
    ],
    broken ? slate : iris,
  );
  line(
    c,
    [
      [-18, -28],
      [-8, -24],
      [4, -22],
      [16, -22],
      [27, -26],
    ],
    pearl,
    2,
  );
  L(c, -6, -23, 6, -15, rim);
  L(c, 16, -23, 9, -16, slate);
  if (!broken) {
    line(
      c,
      [
        [-15, -27],
        [0, -41],
        [20, -24],
      ],
      cu,
    );
    R(c, -2, -43, 5, 4, gold);
  } else {
    R(c, 5, -22, 8, 5, night);
    L(c, 10, -19, 15, -13, cu);
    L(c, -13, -25, -7, -32, pearl);
  }
  c.restore();
}
function inkHull(c) {
  c.save();
  truss(c, -76, -1, 151);
  arrayWing(c, -69, -1, true);
  arrayWing(c, 33, -2, false);
  L(c, 36, 11, 49, 32, iris, 4);
  L(c, 46, 31, 63, 32, pearl, 2);
  line(
    c,
    [
      [54, 31],
      [63, 41],
      [84, 41],
      [79, 35],
      [69, 33],
    ],
    cu,
    2,
  );
  cut(c, -41, -11, 75, 30, night, 6);
  cut(c, -39, -10, 70, 25, slate, 5);
  P(
    c,
    [
      [-38, -5],
      [-31, -12],
      [19, -12],
      [30, -5],
      [26, 0],
      [-37, 0],
    ],
    pearl,
  );
  for (let n = 0; n < 4; n++) {
    const xx = -33 + n * 13;
    R(c, xx, -8, 2, 20, iris);
    R(c, xx + 2, -7, 1, 15, rim);
    R(c, xx + 4, 4, 7, 3, glass);
  }
  // Chapa cerámica discontinua, flejes del barril, disipadores y dos ventanas cegadas.
  for (const [xx, yy] of [
    [-29, -4],
    [-22, -7],
    [-15, -5],
    [-8, -8],
    [-1, -6],
  ]) {
    R(c, xx, yy, 6, 1, rim);
    R(c, xx, yy + 1, 2, 1, cu);
  }
  for (const xx of [-32, -20, -7]) {
    L(c, xx, 6, xx + 4, 11, night, 2);
    R(c, xx + 3, 10, 4, 3, iris);
    R(c, xx + 5, 11, 3, 1, pearl);
  }
  cut(c, -49, 0, 14, 14, night, 3);
  R(c, -46, 1, 9, 6, slate);
  R(c, -45, 2, 6, 2, gold);
  R(c, -45, 9, 6, 2, iris);
  cut(c, -22, 10, 38, 12, deep, 3);
  R(c, -18, 13, 25, 2, teal);
  oct(c, 19, 2, 20, 20, night);
  oct(c, 19, 1, 18, 18, iris);
  oct(c, 19, 1, 14, 14, pearl);
  oct(c, 19, 1, 10, 10, deep);
  oct(c, 19, 1, 7, 7, glass);
  for (const [u, v] of [
    [8, -10],
    [30, -8],
    [9, 11],
    [30, 10],
  ])
    R(c, u, v, 2, 2, rim);
  R(c, 16, -1, 6, 2, teal);
  for (const [xx, yy] of [
    [5, -12],
    [14, -17],
    [29, -13],
    [33, -5],
    [32, 9],
    [21, 15],
    [7, 12],
    [5, 7],
  ]) {
    R(c, xx, yy, 3, 1, rim);
    R(c, xx + 1, yy + 1, 1, 2, cu);
  }
  line(
    c,
    [
      [11, 0],
      [13, -4],
      [17, -6],
      [21, -6],
    ],
    teal,
  );
  R(c, 26, 0, 2, 6, night);
  R(c, 13, 9, 7, 1, iris);
  // Un radiador cuelga por tres hilos, la antena secundaria sólo conserva media guía.
  for (const [ax, ay] of [
    [-57, 16],
    [-53, 18],
    [-50, 20],
  ]) {
    line(
      c,
      [
        [ax, 7],
        [ax + 1, 13],
        [ax + 4, ay],
        [ax + 7, ay + 5],
      ],
      cu,
    );
  }
  truss(c, -66, 22, 25, -1);
  cut(c, -62, 23, 16, 7, deep, 2);
  for (let i = 0; i < 5; i++) R(c, -60 + i * 3, 23, 1, 5, teal);
  dish(c, -13, -10, false);
  dish(c, 53, -1, true);
  truss(c, -96, 0, 20);
  cut(c, -101, -5, 8, 23, shade, 2);
  R(c, -101, -3, 2, 18, pearl);
  R(c, -97, 1, 2, 4, teal);
  R(c, 32, -12, 3, 2, cu);
  R(c, -5, 17, 4, 1, teal);
  line(
    c,
    [
      [-58, 11],
      [-62, 18],
      [-68, 20],
      [-67, 25],
      [-73, 28],
    ],
    cu,
  );
  c.restore();
}
// Máster de pixel entero con ruta directa si el visor no permite un lienzo auxiliar.
function sheet(W, H, ox, oy, paint) {
  try {
    const el = document.createElement("canvas");
    el.width = W;
    el.height = H;
    const ctx = el.getContext("2d");
    if (ctx) {
      ctx.translate(ox, oy);
      paint(ctx);
      return el;
    }
  } catch {}
  return null;
}
let plateHull;
const cards = new Map();
export function wreckHull(c, x, y, scale, time, lights = true) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  c.imageSmoothingEnabled = false;
  if (plateHull === undefined) plateHull = sheet(202, 109, 107, 61, inkHull);
  if (plateHull) {
    try {
      c.drawImage(plateHull, -107, -61);
    } catch {
      plateHull = null;
      inkHull(c);
    }
  } else inkHull(c);
  if (lights) {
    R(c, -97, 1, 2, 4, mint);
    const t = time % 3.4;
    if (t < 0.19 || (t > 0.38 && t < 0.6)) {
      R(c, 32, -13, 3, 3, hot);
      R(c, 31, -12, 5, 1, gold);
    }
  }
  c.restore();
}
export function flybyWreck(c, w, h, s) {
  wreckHull(
    c,
    w * 0.76,
    h * 0.33 + Math.sin(s.time * 0.35) * 2,
    Math.max(0.35, Math.min(0.72, w / 730)),
    s.time,
  );
}
function mooringArt(c, w, h, s) {
  const a = s.inside,
    m = a.moor,
    t = clamp(m.t / MOOR_TIME, 0, 1),
    k = m.dir === 1 ? t : 1 - t,
    e = k * k * (3 - 2 * k);
  stars(c, w, h);
  const sc = clamp(Math.min(w / 280, h / 120), 0.6, 2.1),
    cx = w * 0.63,
    cy = h * 0.55;
  wreckHull(c, cx, cy, sc, s.time);
  const nx = cx + (-131 - 60 * (1 - e)) * sc,
    ny = cy + (16 + 17 * (1 - e)) * sc;
  NaveAlondra.draw(c, nx, ny, {
    livery:s.ship?.livery,
    time: s.time,
    scale: 0.265 * sc,
    gear: 0,
    engine: 0.1 + 0.22 * (1 - e),
    pilot: 1,
  });
  if (k > 0.73) {
    const ex = cx - 101 * sc;
    for (let i = 0; i < 3; i++) R(c, ex - (4 + i * 4) * sc, cy + (4 + (i % 2)) * sc, 2 * sc, sc, mint);
  }
}
function door(c, x, word) {
  oct(c, x, -24, 17, 25, night);
  oct(c, x, -24, 15, 23, pearl);
  oct(c, x, -24, 12, 21, slate);
  R(c, x - 9, -42, 18, 37, shade);
  R(c, x, -41, 1, 35, iris);
  R(c, x - 6, -33, 12, 6, glass);
  R(c, x - 5, -32, 6, 2, mint);
  R(c, x + 6, -18, 3, 3, gold);
  R(c, x - 15, -51, 30, 2, iris);
  drawText(c, word, x, -62, pearl, 1, "center");
  for (const dx of [-13, 11]) R(c, x + dx, -6, 3, 3, cu);
}
function porthole(c, x, y, w, t, s) {
  cut(c, x, y, w, 36, night, 7);
  cut(c, x + 2, y + 2, w - 4, 32, iris, 6);
  cut(c, x + 4, y + 4, w - 8, 28, "#122939", 5);
  for (let i = 0; i < 12; i++)
    R(c, x + 9 + ((i * 19) % (w - 18)), y + 7 + ((i * i * 7) % 19), 1, 1, i % 4 ? iris : pearl);
  P(
    c,
    [
      [x + 9, y + 28],
      [x + 21, y + 21],
      [x + 39, y + 16],
      [x + 59, y + 15],
      [x + w - 8, y + 18],
      [x + w - 8, y + 28],
    ],
    s.cuerpo.tint || teal,
  );
  line(
    c,
    [
      [x + 9, y + 28],
      [x + 21, y + 21],
      [x + 39, y + 16],
      [x + 59, y + 15],
      [x + w - 8, y + 18],
    ],
    mint,
  );
  R(c, x + 4, y + 30, w - 8, 2, slate);
  R(c, x + w - 25, y + 4, 3, 26, deep);
}
function spool(c, x, y, r, t, lit) {
  oct(c, x, y, r, r, night);
  oct(c, x, y, r - 2, r - 2, iris);
  oct(c, x, y, r - 4, r - 4, pearl);
  oct(c, x, y, r - 6, r - 6, deep);
  for (let i = 0; i < 3; i++) {
    const a = t + i * 2.0944,
      xx = x + Math.cos(a) * (r - 5),
      yy = y + Math.sin(a) * (r - 5);
    L(c, x, y, xx, yy, iris, 2);
    R(c, xx - 1, yy, 2, 2, rim);
  }
  R(c, x - 2, y - 2, 5, 5, lit ? gold : slate);
}
function stationWall(c, w, a, s) {
  const room = a.room;
  P(
    c,
    [
      [-6, -88],
      [10, -108],
      [w - 10, -108],
      [w + 6, -88],
      [w + 6, 10],
      [-6, 10],
    ],
    night,
  );
  P(
    c,
    [
      [0, -86],
      [13, -101],
      [w - 15, -101],
      [w, -85],
      [w, -3],
      [0, -3],
    ],
    room === "loom" ? "#3c424d" : room === "spool" ? "#504655" : "#3b4e58",
  );
  for (let x = 0; x < w; x += 46) {
    line(
      c,
      [
        [x, -7],
        [x + 5, -19],
        [x + 5, -83],
        [x + 15, -96],
      ],
      deep,
      3,
    );
    L(c, x + 8, -23, x + 8, -79, iris);
    R(c, x + 10, -92, 26, 3, slate);
    for (const yy of [-84, -56, -18]) R(c, x + 11, yy, 2, 2, pearl);
  }
  line(
    c,
    [
      [8, -82],
      [18, -94],
      [w - 19, -94],
      [w - 8, -82],
    ],
    iris,
    2,
  );
  for (let x = 24; x < w - 20; x += 67) {
    R(c, x, -98, 34, 4, shade);
    R(c, x + 2, -97, 23, 2, x < 100 || room === "collar" ? rim : iris);
  }
  for (const x of [53, w - 65]) {
    L(c, x, -88, x + 11, -85, cu, 2);
    L(c, x + 11, -85, x + 16, -75, cu, 2);
    R(c, x + 16, -76, 3, 6, slate);
  }
  for (let x = 21, i = 0; x < w - 15; x += 31, i++) {
    R(c, x, -90, 7 + (i % 2) * 3, 2, iris);
    R(c, x + 2, -89, 3, 1, cu);
    for (const [dx, dy] of [
      [0, -67],
      [6, -35],
      [12, -18],
    ]) {
      R(c, x + dx, dy, 2, 1, slate);
      R(c, x + dx + 2, dy + 1, 3, 1, deep);
    }
  }
  line(
    c,
    [
      [61, -87],
      [77, -81],
      [89, -82],
      [95, -86],
      [124, -86],
      [138, -79],
      [153, -79],
    ],
    night,
    2,
  );
  for (let x = 65; x < 151; x += 16) R(c, x, -88, 2, 5, cu);
  if (room === "collar") {
    porthole(c, 72, -80, 131, s.time, s);
    cut(c, 83, -37, 66, 29, deep, 3);
    drawText(c, "R / 09", 91, -31, pearl);
    R(c, 90, -18, 47, 2, teal);
    for (let i = 0; i < 4; i++) {
      const x = 162 + i * 10;
      cut(c, x, -35, 8, 26, night, 2);
      R(c, x + 2, -32, 4, 16, i < 2 ? gold : iris);
    }
    drawText(c, "01", 217, -83, rim);
    door(c, 34, "VT");
    door(c, WRECK_ROOMS.collar.items[1][1], "02");
  } else if (room === "loom") {
    for (let i = 0; i < 4; i++) {
      const x = 74 + i * 52;
      cut(c, x, -77, 45, 61, deep, 3);
      R(c, x + 4, -74, 36, 2, iris);
      spool(c, x + 21, -48, 15, i * 0.7, false);
      R(c, x + 6, -28, 30, 3, cu);
      for (let j = 0; j < 5; j++) R(c, x + 7 + j * 6, -22, 3, 2, slate);
      R(c, x + 5, -70, 8, 3, cu);
      R(c, x + 16, -70, 14, 2, iris);
      R(c, x + 6, -38, 2, 9, teal);
      R(c, x + 39, -53, 2, 12, iris);
    }
    line(
      c,
      [
        [72, -62],
        [94, -25],
        [130, -25],
        [150, -14],
        [178, -17],
        [190, -31],
        [222, -28],
        [251, -38],
      ],
      night,
      3,
    );
    line(
      c,
      [
        [75, -62],
        [96, -25],
        [130, -24],
        [151, -14],
        [177, -16],
        [192, -30],
        [222, -27],
        [252, -38],
      ],
      cu,
    );
    drawText(c, "RX / 02", 76, -88, pearl);
    door(c, 34, "01");
    door(c, WRECK_ROOMS.loom.items[1][1], "03");
  } else {
    cut(c, 74, -83, 133, 58, night, 4);
    cut(c, 77, -80, 127, 51, slate, 3);
    spool(c, 108, -59, 16, s.time * 0.28, true);
    spool(c, 170, -59, 16, -s.time * 0.28, true);
    line(
      c,
      [
        [95, -51],
        [106, -37],
        [149, -35],
        [179, -46],
      ],
      gold,
      2,
    );
    R(c, 137, -76, 3, 22, deep);
    cut(c, 126, -27, 58, 26, night, 4);
    R(c, 129, -24, 52, 14, deep);
    R(c, 134, -21, 20, 8, glass);
    R(c, 136, -19, 12, 2, s.wreck.logged ? mint : gold);
    for (let i = 0; i < 4; i++) R(c, 160 + i * 4, -20, 2, 4, i % 2 ? cu : pearl);
    drawText(c, "REC / 03", 112, -93, pearl);
    porthole(c, 222, -84, 88, s.time, s);
    door(c, 34, "02");
    chestArt(c, WRECK_ROOMS.spool.items[2][1], -2, "dome", !s.wreck.box.bag.total());
  }
  R(c, 0, 0, w, 3, pearl);
  R(c, 0, 3, w, 11, deep);
  R(c, 0, 13, w, 2, night);
  for (let x = 2; x < w - 6; x += 12) {
    R(c, x, 4, 8, 2, iris);
    R(c, x + 2, 10, 4, 1, slate);
  }
}
export function wreckInterior(c, w, h, s) {
  const a = s.inside;
  if (a.moor) {
    mooringArt(c, w, h, s);
    return;
  }
  const W = WRECK_ROOMS[a.room].width,
    f = roomFrame(s, w, h, W);
  stars(c, w, h);
  c.save();
  c.scale(f.sc, f.sc);
  c.translate(-f.origin, f.floor);
  c.imageSmoothingEnabled = false;
  const key = [a.room, s.cuerpo.tint, s.wreck.logged, +!!s.wreck.box.bag.total()].join(":");
  if (!cards.has(key)) {
    if (cards.size >= 8) cards.delete(cards.keys().next().value);
    cards.set(
      key,
      sheet(W + 16, 135, 8, 113, (ctx) => stationWall(ctx, W, a, s)),
    );
  }
  const img = cards.get(key);
  if (img) {
    try {
      c.drawImage(img, -8, -113);
    } catch {
      cards.set(key, null);
      stationWall(c, W, a, s);
    }
  } else stationWall(c, W, a, s);
  if (a.room === "spool") {
    const t = (a.watch?.t || 0) * 0.8;
    for (const [xx, v] of [
      [108, 1],
      [170, -1],
    ]) {
      const x = xx + Math.cos(t * v) * 8,
        y = -59 + Math.sin(t * v) * 8;
      R(c, x, y, 2, 2, rim);
    }
    R(c, 136, -19, 8 + Math.round(3 * Math.sin(t * 3)), 2, s.wreck.logged ? mint : gold);
  }
  deckLight(c,s,W,WRECK_ROOMS[a.room].items);
  drawWatch(c, s, W);
  s.game.crew?.radio?.indoors(c,s);
  drawDeckEVA(c, s);
  c.restore();
}
function wrapped(c, msg, x, y, max, col) {
  let line = "";
  for (const word of msg.split(/\s+/)) {
    if (line && textWidth(line + " " + word) > max) {
      drawText(c, line, x, y, col);
      line = word;
      y += 11;
    } else line += (line ? " " : "") + word;
  }
  if (line) drawText(c, line, x, y, col);
  return y + 11;
}
export function wreckPanel(c, w, h, s, button) {
  const d = s.supplyModal,
    l = s.game.i18n,
    t = (k) => l.t(k),
    v = s.wreck;
  if (!v) return;
  const tape = d.kind === "tape",
    W = Math.min(350, w - 12),
    H = Math.min(h - 8, 172),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    yy = y + H - 27;
  plate(c, { x, y, w: W, h: H }, "#1b2934", "#899199");
  R(c, x + 4, y + 4, W - 8, 17, "#344553");
  R(c, x + 5, y + 4, 3, 17, gold);
  drawText(c, t(tape ? "wTape" : "wReceiver"), x + 13, y + 9, rim);
  drawText(c, v.serial, x + W - 11, y + 9, gold, 1, "right");
  if (!tape) {
    const artW = Math.round(W * 0.42);
    cut(c, x + 8, y + 26, artW, H - 62, night, 3);
    for (let i = 9; i < artW - 2; i += 9) R(c, x + 8 + i, y + 27, 1, H - 65, "#20313f");
    for (let i = 8; i < H - 66; i += 9) R(c, x + 9, y + 26 + i, artW - 2, 1, "#20313f");
    wreckHull(c, x + 8 + artW * 0.57, y + 26 + (H - 62) * 0.58, artW / 218, s.time, false);
    drawText(c, "RX : 09", x + 14, y + 32, mint);
    const tx = x + artW + 17,
      m = W - artW - 26;
    drawText(c, t("wStation"), tx, y + 30, rim);
    drawText(c, s.cuerpo.name, tx, y + 45, mint);
    R(c, tx, y + 58, m, 1, iris);
    let end = wrapped(c, t("wIntake"), tx, y + 66, m, pearl);
    if (end + 14 < yy) drawText(c, t(v.logged ? "wCopied" : "wSilent"), tx, end + 6, gold);
    const options = [["back", "wSkip"], ["dock", "wDock"], ...(v.logged ? [["replay", "wReplay"]] : [])],
      bw = Math.floor((W - 12) / options.length);
    options.forEach(([k, n], i) => button(c, d.rects, k, x + 7 + i * bw, yy, bw - 3, 20, t(n), i === d.focus));
  } else {
    cut(c, x + 8, y + 26, W - 16, 23, deep, 2);
    for (let j = 0; j < Math.floor((W - 38) / 4); j++) {
      const amp = 2 + ((j * 23 + (j % 7) * (v.tape + 2)) % 9);
      R(c, x + 17 + j * 4, y + 37 - (amp >> 1), 2, amp, j % 6 ? teal : gold);
    }
    drawText(c, t("wLast") + " / " + ["03:17", "04:52", "01:08"][v.tape], x + 13, y + 55, gold);
    wrapped(c, t("wTape" + v.tape), x + 13, y + 70, W - 26, rim);
    button(c, d.rects, "back", x + 7, yy, W - 14, 20, t("wCopyOk"), true);
  }
}
