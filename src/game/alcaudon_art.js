/** Perfil A elegido: Alondra afilada. Dibujante compartido por despliegue, M-02 y ruta; sin estado de partida. */
import { SpriteEVA } from "./eva_model.js";
import { NaveAlondra } from "./alondra_model.js";
import { makeCanvas } from "./assets.js";
import { cached, put, line } from "./orbital_ink.js";
const { poly: P, line: L, pixel: R, oval: O } = SpriteEVA;
const C = {
  ink: "#202735",
  deep: "#2c3949",
  dark: "#405363",
  steel: "#637985",
  mid: "#8e9e9f",
  shade: "#b1b8ad",
  ivory: "#dcdac5",
  sun: "#f9ecd0",
  white: "#fff9e0",
  copper: "#cb7047",
  burn: "#914f40",
  flame: "#f5a467",
  amber: "#ffd592",
  mint: "#a7e9d5",
  aqua: "#60c5c6",
  glass: "#294b60",
};
const clamp = (v) => Math.min(1, Math.max(0, v)),
  phase = (x, a, b) => {
    let q = clamp((x - a) / (b - a));
    return q * q * (3 - 2 * q);
  };
function rivet(c, x, y) {
  R(c, x, y, 2, 2, C.steel);
  R(c, x, y, 1, 1, C.sun);
}
function scores(c, bars) {
  for (const [x, y, w] of bars) {
    L(c, x, y, x + w, y - 1, C.steel);
    L(c, x, y - 1, x + Math.max(1, w - 2), y - 2, C.sun);
  }
}
function platePart(key, paint) {
  return cached(key, 310, 182, 153, 89, paint);
}
function wing(c, far) {
  // El ala cercana proyecta sombra sobre el encastre. Las losetas tienen cantos y nervaduras, no ruido a pantalla completa.
  c.save();
  c.scale(far ? 0.88 : 1, far ? -1 : 1);
  P(
    c,
    [
      [27, 0],
      [10, 12],
      [-34, 41],
      [-110, 64],
      [-127, 64],
      [-105, 44],
      [-64, 18],
      [-39, 3],
      [-24, -2],
    ],
    C.ink,
  );
  P(
    c,
    [
      [24, 1],
      [7, 11],
      [-37, 38],
      [-111, 60],
      [-121, 61],
      [-100, 42],
      [-60, 17],
      [-38, 4],
    ],
    far ? C.steel : C.shade,
  );
  P(
    c,
    [
      [-119, 58],
      [-97, 40],
      [-54, 15],
      [-33, 6],
      [-18, 5],
      [-47, 24],
      [-92, 47],
    ],
    far ? C.mid : C.ivory,
  );
  P(
    c,
    [
      [-92, 48],
      [-48, 26],
      [-20, 6],
      [12, 3],
      [-28, 30],
      [-64, 43],
      [-104, 54],
    ],
    far ? C.shade : C.ivory,
  );
  P(
    c,
    [
      [-113, 57],
      [-81, 41],
      [-66, 37],
      [-97, 53],
      [-117, 60],
    ],
    far ? C.burn : C.copper,
  );
  P(
    c,
    [
      [-109, 58],
      [-87, 48],
      [-77, 44],
      [-84, 50],
      [-111, 59],
    ],
    far ? C.copper : C.flame,
  );
  P(
    c,
    [
      [-119, 60],
      [-100, 54],
      [-67, 45],
      [-34, 31],
      [7, 9],
      [-38, 39],
      [-113, 61],
    ],
    far ? C.dark : C.steel,
  );
  line(
    c,
    [
      [-119, 58],
      [-96, 40],
      [-58, 18],
      [-36, 6],
      [-18, 4],
    ],
    far ? C.mid : C.sun,
  );
  line(
    c,
    [
      [-115, 61],
      [-69, 47],
      [-38, 35],
      [-16, 22],
    ],
    C.dark,
  );
  line(
    c,
    [
      [-94, 41],
      [-86, 42],
      [-84, 48],
    ],
    C.steel,
  );
  line(
    c,
    [
      [-71, 27],
      [-60, 28],
      [-54, 34],
    ],
    C.steel,
  );
  line(
    c,
    [
      [-43, 14],
      [-39, 19],
      [-28, 20],
    ],
    C.mid,
  );
  line(
    c,
    [
      [-67, 35],
      [-57, 31],
      [-36, 17],
    ],
    far ? C.shade : C.sun,
  );
  for (let j = 0; j < 5; j++) {
    L(c, -65 + j * 3, 39 - j * 2, -61 + j * 3, 38 - j * 2, C.steel);
  }
  for (const [x, y] of [
    [-111, 55],
    [-91, 44],
    [-71, 33],
    [-57, 27],
    [-40, 17],
    [-28, 12],
    [-11, 8],
  ])
    rivet(c, x, y);
  if (!far) {
    R(c, -118, 59, 3, 1, C.aqua);
    R(c, -118, 59, 1, 1, C.white);
    scores(c, [
      [-75, 39, 5],
      [-48, 26, 4],
      [-32, 18, 3],
    ]);
  }
  c.restore();
}
function beak(c) {
  P(
    c,
    [
      [43, 2],
      [65, -3],
      [82, -7],
      [102, -1],
      [125, 7],
      [141, 11],
      [135, 15],
      [101, 20],
      [56, 22],
      [27, 16],
    ],
    C.ink,
  );
  P(
    c,
    [
      [44, 5],
      [70, 0],
      [83, -5],
      [104, 2],
      [132, 10],
      [140, 11],
      [104, 14],
      [59, 17],
      [33, 14],
    ],
    C.ivory,
  );
  P(
    c,
    [
      [43, 4],
      [66, 0],
      [83, -6],
      [107, 2],
      [138, 10],
      [125, 9],
      [85, -3],
      [64, 3],
    ],
    C.sun,
  );
  P(
    c,
    [
      [43, 14],
      [74, 11],
      [93, 6],
      [115, 10],
      [101, 13],
      [65, 18],
      [38, 17],
    ],
    C.shade,
  );
  P(
    c,
    [
      [49, 18],
      [100, 13],
      [128, 12],
      [137, 12],
      [100, 18],
      [57, 21],
    ],
    C.steel,
  );
  line(
    c,
    [
      [63, 4],
      [78, 4],
      [82, 1],
      [93, 2],
    ],
    C.mid,
  );
  line(
    c,
    [
      [101, 5],
      [102, 9],
      [95, 12],
    ],
    C.mid,
  );
  line(
    c,
    [
      [92, 16],
      [114, 13],
      [124, 13],
    ],
    C.dark,
  );
  R(c, 113, 11, 7, 1, C.copper);
  R(c, 127, 11, 6, 1, C.white);
  for (let i = 0; i < 5; i++) {
    L(c, 49 + i * 3, 9 - (i % 2), 51 + i * 3, 8 - (i % 2), C.steel);
  }
  for (const [x, y] of [
    [67, 7],
    [84, 0],
    [96, 5],
    [109, 9],
  ])
    rivet(c, x, y);
}
function socket(c) {
  P(
    c,
    [
      [-60, 0],
      [-38, -6],
      [-21, -8],
      [14, -3],
      [29, 2],
      [26, 9],
      [8, 15],
      [-27, 19],
      [-51, 17],
      [-64, 11],
    ],
    C.ink,
  );
  P(
    c,
    [
      [-60, 2],
      [-32, -4],
      [-22, -6],
      [14, -1],
      [24, 3],
      [7, 10],
      [-31, 15],
      [-50, 12],
    ],
    C.ivory,
  );
  P(
    c,
    [
      [-59, 8],
      [-32, 11],
      [20, 3],
      [24, 5],
      [3, 13],
      [-29, 17],
      [-52, 14],
    ],
    C.shade,
  );
  P(
    c,
    [
      [-46, 3],
      [-20, -4],
      [-11, -3],
      [-36, 7],
    ],
    C.copper,
  );
  P(
    c,
    [
      [-38, 3],
      [-21, -3],
      [-15, -3],
      [-34, 5],
    ],
    C.flame,
  );
  O(c, -27, 8, 8, 5, C.ink);
  O(c, -27, 7, 6, 4, C.mid);
  O(c, -27, 7, 3, 2, C.dark);
  R(c, -30, 5, 4, 1, C.sun);
  for (let i = 0; i < 3; i++) {
    L(c, -6 + i * 4, 4, -3 + i * 4, 3, C.dark);
    R(c, -5 + i * 4, 4, 1, 1, C.sun);
  }
  line(
    c,
    [
      [-54, 6],
      [-48, 9],
      [-40, 10],
    ],
    C.mid,
  );
  R(c, -13, 10, 5, 1, C.steel);
  R(c, 7, 3, 4, 1, C.sun);
  for (const [x, y] of [
    [-48, 7],
    [-35, 0],
    [-10, -3],
    [19, 4],
  ])
    rivet(c, x, y);
  for (const x of [-52, -43, 12]) rivet(c, x, x < 0 ? 10 : 3);
}
function gun(c, idx) {
  // Tambor dorsal: apoyo móvil, nervaduras y anillos indexados.
  P(
    c,
    [
      [-63, -16],
      [-62, -25],
      [-54, -33],
      [-35, -36],
      [-24, -33],
      [-17, -28],
      [-19, -18],
      [-39, -13],
    ],
    C.ink,
  );
  P(
    c,
    [
      [-60, -24],
      [-52, -31],
      [-34, -34],
      [-26, -30],
      [-32, -26],
      [-58, -21],
    ],
    C.ivory,
  );
  P(
    c,
    [
      [-57, -19],
      [-37, -24],
      [-24, -24],
      [-21, -21],
      [-36, -17],
      [-54, -16],
    ],
    C.steel,
  );
  for (let i = 0; i < 4; i++) L(c, -54 + i * 5, -26, -51 + i * 5, -27, C.dark);
  O(c, -20, -28, 9, 8, C.ink);
  O(c, -20, -28, 7, 6, C.steel);
  O(c, -21, -29, 4, 4, C.mid);
  R(c, -23, -31, 3, 2, C.sun);
  P(
    c,
    [
      [-19, -36],
      [-9, -37],
      [1, -34],
      [7, -31],
      [67, -30],
      [81, -29],
      [81, -21],
      [64, -21],
      [2, -23],
      [-11, -20],
      [-19, -22],
    ],
    C.ink,
  );
  for (let i = 0; i < 4; i++) {
    const ang = (idx / 8 + i / 4) * Math.PI * 2;
    const off = Math.round(Math.sin(ang) * 3);
    L(c, -4, -29 + off, 78, -25 + off, Math.cos(ang) > 0 ? C.mid : C.dark, 1);
    if (Math.cos(ang) > 0.2) L(c, 17, -29 + off, 65, -26 + off, C.sun);
  }
  for (const [x, y] of [
    [8, -29],
    [48, -27],
    [70, -26],
  ]) {
    R(c, x, y - 4, 5, 9, C.ink);
    R(c, x, y - 4, 4, 2, C.mid);
    R(c, x + 1, y - 1, 2, 3, C.steel);
    R(c, x + 1, y + 3, 3, 1, C.burn);
  }
  for (let i = 0; i < 6; i++) {
    let off = (i * 3 + idx) % 16;
    R(c, -15 + off, -33, 1, 9, off < 9 ? C.shade : C.steel);
  }
  R(c, -14, -35, 9, 2, C.copper);
  R(c, 78, -28, 3, 5, C.deep);
  R(c, 79, -26, 2, 2, C.mint);
}
function rail(c) {
  P(
    c,
    [
      [-46, 24],
      [-34, 23],
      [-29, 29],
      [1, 28],
      [6, 21],
      [18, 21],
      [17, 29],
      [36, 29],
      [40, 33],
      [31, 35],
      [-45, 36],
      [-52, 32],
    ],
    C.ink,
  );
  L(c, -44, 26, -35, 31, C.steel, 2);
  L(c, 9, 23, 5, 30, C.shade, 2);
  L(c, -44, 31, 34, 30, C.shade, 2);
  L(c, -43, 33, 35, 32, C.mid);
  for (const x of [-34, 11]) {
    R(c, x, 32, 6, 5, C.dark);
    R(c, x, 32, 5, 2, C.copper);
    R(c, x + 1, 33, 2, 1, C.amber);
  }
}
function rocketBody(c) {
  P(
    c,
    [
      [-27, -3],
      [-23, -7],
      [-12, -4],
      [8, -4],
      [22, -2],
      [29, 0],
      [26, 2],
      [10, 4],
      [-14, 4],
      [-24, 8],
      [-23, 3],
      [-28, 2],
    ],
    C.ink,
  );
  P(
    c,
    [
      [-23, -2],
      [-21, -5],
      [-12, -3],
      [8, -3],
      [21, -1],
      [27, 0],
      [14, 1],
      [-24, 2],
    ],
    C.ivory,
  );
  P(
    c,
    [
      [-20, 2],
      [18, 1],
      [23, 1],
      [9, 3],
      [-14, 3],
      [-21, 6],
    ],
    C.steel,
  );
  R(c, 8, -3, 4, 6, C.copper);
  R(c, 8, -3, 3, 1, C.amber);
  R(c, -18, -2, 2, 5, C.steel);
  L(c, -12, -3, 6, -3, C.sun);
  R(c, 22, -1, 3, 1, C.mint);
  R(c, -25, -1, 3, 3, C.aqua);
}
const missileStamp = () => cached("rocket", 62, 20, 30, 9, rocketBody);
export function drawMissile(c, x, y, k, angle = 0, fire = 0, t = 0) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(angle);
  c.scale(k, k);
  c.imageSmoothingEnabled = false;
  if (fire) {
    let n = 14 + Math.round((0.5 + 0.5 * Math.sin(t * 38)) * 9);
    P(
      c,
      [
        [-24, -2],
        [-32, -3],
        [-26 - n, 0],
        [-34, 3],
        [-24, 2],
      ],
      C.copper,
    );
    P(
      c,
      [
        [-24, -1],
        [-34, -1],
        [-36 - n * 0.35, 0],
        [-32, 1],
        [-24, 1],
      ],
      C.amber,
    );
    R(c, -30, -1, 6, 2, C.white);
  }
  put(c, missileStamp());
  c.restore();
}
export const FIGHTER_SCALE = 0.195;
export function afiladaPose(progress, spin, reload, rounds) {
  const p = clamp(progress),
    s = clamp(reload),
    wing = phase(p, 0.06, 0.59),
    top = phase(p, 0.35, 0.75),
    rail = phase(p, 0.54, 0.91);
  return { wing, top, rail, spin, loaded: rounds > 0 && rail > 0.01 && s > 0.16, slide: phase(s, 0.16, 0.94) };
}
// El cuerpo del buscador conserva el sello y la escala del carril. x/y del modelo corresponden a la punta.
export function seekerArt(c, b, t) {
  const a = Math.atan2(b.vy, b.vx),
    r = 28 * FIGHTER_SCALE;
  drawMissile(c, b.x - r * Math.cos(a), b.y - r * Math.sin(a), FIGHTER_SCALE, a, 1, t);
}
let shipBuffer = null;
function paintAfilada(b, pose, t, flash, livery) {
  const { wing: g, top: d, rail: v, spin } = pose;
  b.save();
  b.translate(177, 89);
  b.imageSmoothingEnabled = false;
  if (g > 0.01) {
    b.save();
    b.translate(-23, -5);
    b.scale(0.38 + 0.62 * g, 0.06 + 0.94 * g);
    put(
      b,
      platePart("far", (c) => wing(c, true)),
    );
    b.restore();
  }
  // Conserva exactamente la cabina tripulada, la pintura, las placas y las toberas del VT-02.
  b.save();
  b.scale(1 + 0.025 * g, 1 - 0.39 * g);
  NaveAlondra.draw(b, -3, 52 + 9 * g, {
    livery,
    time: t,
    gear: 0,
    engine: 0.18 + 0.09 * g,
    pilot: 1,
    altitude: 75,
    lights: 1,
  });
  b.restore();
  if (g > 0.01) {
    b.save();
    b.translate(57, 4);
    b.scale(0.18 + 0.82 * g, 0.28 + 0.72 * g);
    put(b, platePart("beak", beak), -57, -4);
    b.restore();
    b.save();
    b.translate(-4, 5);
    b.scale(0.38 + 0.62 * g, 0.06 + 0.94 * g);
    put(
      b,
      platePart("near", (c) => wing(c, false)),
    );
    b.restore();
    put(b, platePart("root", socket));
    // Pluma de impulso lateral, sin alterar el origen de colisión ni pintar una segunda nave.
    const n = Math.round((12 + 7 * Math.sin(t * 14)) * g);
    P(
      b,
      [
        [-97, 0],
        [-110, -1],
        [-128 - n, 3],
        [-106, 5],
        [-95, 5],
      ],
      "#446572",
    );
    P(
      b,
      [
        [-99, 1],
        [-109, 1],
        [-117 - n, 3],
        [-103, 4],
      ],
      "#83c5c2",
    );
    R(b, -109, 2, 9, 1, C.white);
    P(
      b,
      [
        [-100, -3],
        [-86, -7],
        [-63, -4],
        [-66, 4],
        [-96, 8],
        [-104, 6],
      ],
      C.ink,
    );
    P(
      b,
      [
        [-99, -1],
        [-85, -5],
        [-67, -3],
        [-71, 0],
        [-100, 4],
      ],
      C.mid,
    );
    for (let j = 0; j < 4; j++) L(b, -95 + j * 4, -1, -94 + j * 4, 3, C.dark);
    R(b, -102, 2, 3, 3, C.aqua);
  }
  if (d > 0.01) {
    b.save();
    b.translate(-39, -13);
    b.scale(0.28 + 0.72 * d, 0.09 + 0.91 * d);
    let j = ((Math.floor((spin * 8) / (2 * Math.PI)) % 8) + 8) % 8;
    put(
      b,
      platePart("drum" + j, (c) => gun(c, j)),
      39,
      13,
    );
    b.restore();
  }
  if (v > 0.01) {
    b.save();
    b.translate(-12, 22);
    b.scale(0.56 + 0.44 * v, 0.07 + 0.93 * v);
    put(b, platePart("rail", rail), 12, -22);
    if (pose.loaded) {
      const a = pose.slide;
      drawMissile(b, 18 - (1 - a) * 32, 16 + (1 - a) * 9, 1, 0);
    }
    b.restore();
  }
  if (flash > 0 && d > 0.98) {
    const l = 4 + 12 * clamp(flash);
    P(
      b,
      [
        [80, -28],
        [87, -28],
        [83 + l, -25],
        [88, -23],
        [80, -24],
      ],
      C.aqua,
    );
    P(
      b,
      [
        [80, -26],
        [84 + l * 0.6, -25],
        [80, -24],
      ],
      C.white,
    );
  }
  b.restore();
}
export function drawAfilada(c, x, y, k, pose, t = 0, flash = 0, livery = null) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(k)) return;
  if (!shipBuffer) shipBuffer = makeCanvas(344, 190);
  const b = shipBuffer.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.clearRect(0, 0, 344, 190);
  b.imageSmoothingEnabled = false;
  paintAfilada(b, pose, t, flash, livery);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(shipBuffer, Math.round(x - 177 * k), Math.round(y - 89 * k), 344 * k, 190 * k);
  c.restore();
}
// Pase directo para WebViews donde el buffer compuesto del Alcaudón no aparece al cambiar a vuelo.
export function drawAfiladaDirect(c, x, y, k, pose, t = 0, flash = 0, livery = null) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(k)) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(x - 177 * k), Math.round(y - 89 * k));
  c.scale(k, k);
  // El buffer estándar recorta todas las piezas a 344×190. Mantener ese clip
  // en el pase directo evita que patas/chorros fuera del atlas desplacen visualmente el casco.
  c.beginPath();
  c.rect(0, 0, 344, 190);
  c.clip();
  paintAfilada(c, pose, t, flash, livery);
  c.restore();
}

