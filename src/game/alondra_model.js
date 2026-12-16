import { paintBand } from "./pilot_livery.js";
import { SpriteEVA } from "./eva_model.js";
/* ALONDRA VT-02 · transporte de exploración lunar. Sprite mecánico original.
 API: NaveAlondra.draw(ctx, x, suelo - altitud, pose).
 Origen: centro del tren de aterrizaje desplegado. Unidades: píxeles lógicos.
 Las placas fijas se rasterizan una sola vez. Esclusa, piloto, rampa, patas,
 motores, reflectores y gases se componen en tiempo real. Requiere astronauta.js. */
const { poly: P, line: L, pixel: R, oval: O } = SpriteEVA;
const PI = Math.PI,
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const K = {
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
const geom = Object.freeze({ hatchX: -38, sill: 24, footX: -96, tail: -111, nose: 110, roof: 108 });
const sw = 258,
  sh = 177,
  ox = 126,
  oy = 119;
const canvas = (w, h) => {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  return a;
};
let plate = null,
  frame = null;
const rect = (c, x, y, w, h, col) => R(c, x, y, w, h, col);
const path = (c, pts, col, n = 1) => {
  for (let i = 1; i < pts.length; i++) L(c, ...pts[i - 1], ...pts[i], col, n);
};
const joint = (c, x, y, r = 3) => {
  O(c, x, y, r, r, K.ink);
  O(c, x, y, r - 1, Math.max(1, r - 1), K.mid);
  R(c, x - 1, y - 1, 2, 1, K.sun);
  R(c, x, y, 1, 1, K.deep);
};
function bar(c, a, b, w, col) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy) || 1,
    nx = (-dy * w) / len,
    ny = (dx * w) / len;
  P(
    c,
    [
      [a[0] + nx, a[1] + ny],
      [b[0] + nx, b[1] + ny],
      [b[0] - nx, b[1] - ny],
      [a[0] - nx, a[1] - ny],
    ],
    col,
  );
}
function bolt(c, x, y) {
  R(c, x, y, 2, 2, K.steel);
  R(c, x, y, 1, 1, K.white);
}
const letters = {
  0: ["111", "101", "101", "101", "111"],
  2: ["111", "001", "111", "100", "111"],
  A: ["010", "101", "111", "101", "101"],
  L: ["100", "100", "100", "100", "111"],
  O: ["111", "101", "101", "101", "111"],
  N: ["1001", "1101", "1111", "1011", "1001"],
  D: ["110", "101", "101", "101", "110"],
  R: ["110", "101", "110", "101", "101"],
  V: ["101", "101", "101", "101", "010"],
  T: ["111", "010", "010", "010", "010"],
  "-": ["000", "000", "111", "000", "000"],
};
function stencil(c, str, x, y, color, size = 1) {
  for (const ch of str) {
    const rows = letters[ch];
    if (!rows) {
      x += size * 3;
      continue;
    }
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < rows[j].length; i++)
        if (rows[j][i] === "1") R(c, x + i * size, y + j * size, size, size, color);
    x += (rows[0].length + 1) * size;
  }
}
// Perfil lateral en tres cuartos: deriva de cola, bloque de servicio, cabina y proa.
function hull(c) {
  P(
    c,
    [
      [-98, -55],
      [-103, -104],
      [-101, -110],
      [-95, -110],
      [-65, -87],
      [-35, -84],
      [-41, -66],
    ],
    K.ink,
  );
  P(
    c,
    [
      [-96, -59],
      [-100, -106],
      [-96, -107],
      [-63, -82],
      [-45, -79],
      [-49, -70],
    ],
    K.copper,
  );
  P(
    c,
    [
      [-99, -105],
      [-96, -107],
      [-70, -86],
      [-77, -88],
    ],
    K.flame,
  );
  P(
    c,
    [
      [-97, -95],
      [-93, -97],
      [-76, -83],
      [-82, -82],
    ],
    K.ivory,
  );
  P(
    c,
    [
      [-95, -87],
      [-91, -89],
      [-85, -83],
      [-91, -81],
    ],
    K.shade,
  );
  P(
    c,
    [
      [-94, -78],
      [-80, -80],
      [-67, -70],
      [-92, -65],
    ],
    K.burn,
  );
  L(c, -100, -106, -96, -108, K.sun);
  R(c, -100, -107, 3, 1, K.white);
  // Aleta distante y cápsula dorsal: su iluminación queda un paso por debajo del plano frontal.
  P(
    c,
    [
      [-35, -75],
      [-17, -92],
      [-4, -103],
      [4, -103],
      [0, -89],
      [15, -82],
    ],
    K.ink,
  );
  P(
    c,
    [
      [-29, -78],
      [-4, -100],
      [1, -100],
      [-3, -86],
    ],
    K.mid,
  );
  P(
    c,
    [
      [-17, -88],
      [-3, -100],
      [1, -100],
      [-1, -96],
    ],
    K.copper,
  );
  P(
    c,
    [
      [-80, -65],
      [-76, -82],
      [-63, -88],
      [-24, -88],
      [-17, -83],
      [-21, -67],
      [-37, -61],
    ],
    K.ink,
  );
  P(
    c,
    [
      [-76, -66],
      [-73, -80],
      [-62, -84],
      [-27, -85],
      [-22, -82],
      [-28, -69],
    ],
    K.steel,
  );
  R(c, -62, -84, 32, 2, K.ivory);
  for (let j = 0; j < 7; j++) {
    L(c, -64 + j * 5, -81, -67 + j * 5, -72, K.deep, 2);
    L(c, -63 + j * 5, -80, -65 + j * 5, -74, K.mid);
  }
  // Cápsula dorsal vista por encima de la línea de presión del casco.
  P(
    c,
    [
      [-63, -84],
      [-51, -92],
      [-28, -94],
      [-20, -91],
      [-22, -87],
      [-43, -83],
    ],
    K.dark,
  );
  P(
    c,
    [
      [-60, -85],
      [-50, -90],
      [-30, -92],
      [-23, -90],
      [-43, -86],
    ],
    K.shade,
  );
  L(c, -50, -91, -30, -93, K.sun);
  for (let j = 0; j < 5; j++) L(c, -50 + j * 4, -90 - j * 0.4, -53 + j * 4, -87 - j * 0.4, K.steel);
  // Mástil y transpondedor.
  L(c, -17, -92, -15, -105, K.ink, 2);
  R(c, -17, -105, 5, 2, K.mid);
  R(c, -16, -106, 3, 1, K.sun);
  // Estructura inferior y carenado de presión.
  const outline = [
    [-87, -66],
    [-72, -79],
    [-53, -85],
    [-28, -88],
    [-11, -95],
    [10, -97],
    [29, -94],
    [48, -86],
    [71, -71],
    [90, -62],
    [105, -56],
    [112, -49],
    [111, -42],
    [103, -37],
    [83, -33],
    [64, -26],
    [23, -21],
    [-17, -19],
    [-49, -20],
    [-74, -27],
    [-90, -39],
    [-93, -51],
  ];
  P(c, outline, K.ink);
  P(
    c,
    [
      [-88, -60],
      [-71, -76],
      [-48, -82],
      [-23, -86],
      [-9, -92],
      [10, -94],
      [29, -91],
      [47, -83],
      [70, -68],
      [90, -59],
      [103, -54],
      [108, -48],
      [106, -43],
      [89, -37],
      [63, -29],
      [22, -24],
      [-19, -22],
      [-47, -23],
      [-71, -30],
      [-87, -40],
    ],
    K.mid,
  );
  P(
    c,
    [
      [-85, -58],
      [-69, -75],
      [-47, -81],
      [-20, -84],
      [-10, -90],
      [13, -93],
      [32, -88],
      [54, -76],
      [73, -65],
      [95, -57],
      [105, -51],
      [98, -45],
      [71, -41],
      [40, -35],
      [-40, -35],
      [-70, -42],
    ],
    K.ivory,
  );
  P(
    c,
    [
      [-72, -71],
      [-53, -80],
      [-23, -84],
      [-10, -90],
      [9, -92],
      [20, -90],
      [9, -88],
      [-11, -85],
      [-25, -80],
      [-58, -75],
    ],
    K.sun,
  );
  P(
    c,
    [
      [62, -66],
      [72, -65],
      [94, -57],
      [105, -51],
      [94, -53],
      [80, -57],
    ],
    K.sun,
  );
  P(
    c,
    [
      [-84, -47],
      [-62, -40],
      [-33, -34],
      [15, -33],
      [67, -39],
      [105, -49],
      [107, -45],
      [93, -39],
      [63, -29],
      [22, -24],
      [-20, -22],
      [-53, -25],
      [-74, -32],
      [-85, -39],
    ],
    K.steel,
  );
  P(
    c,
    [
      [-76, -36],
      [-52, -29],
      [-13, -28],
      [21, -29],
      [65, -34],
      [86, -38],
      [64, -30],
      [22, -25],
      [-19, -23],
      [-47, -24],
      [-71, -30],
    ],
    K.deep,
  );
  // Galón de misión que envuelve el fuselaje y rompe en la arista inferior.
  P(
    c,
    [
      [-70, -75],
      [-61, -78],
      [-71, -56],
      [-81, -48],
      [-86, -50],
    ],
    K.copper,
  );
  P(
    c,
    [
      [-56, -79],
      [-53, -80],
      [-63, -57],
      [-68, -54],
    ],
    K.flame,
  );
  P(
    c,
    [
      [7, -65],
      [14, -66],
      [2, -42],
      [-5, -41],
    ],
    K.copper,
  );
  P(
    c,
    [
      [17, -66],
      [20, -66],
      [9, -43],
      [5, -42],
    ],
    K.flame,
  );
  P(
    c,
    [
      [65, -49],
      [85, -52],
      [106, -51],
      [109, -47],
      [91, -44],
      [67, -42],
    ],
    K.copper,
  );
  L(c, 88, -51, 103, -51, K.flame);
  // Costuras, cierres y registros de mantenimiento; no se usa texto del sistema.
  path(
    c,
    [
      [-24, -79],
      [-15, -81],
      [0, -83],
      [7, -80],
    ],
    K.shade,
  );
  path(
    c,
    [
      [-16, -74],
      [4, -76],
      [8, -72],
      [3, -68],
      [-16, -67],
    ],
    K.mid,
  );
  path(
    c,
    [
      [-15, -63],
      [-16, -52],
      [-19, -49],
      [-19, -39],
      [-11, -37],
    ],
    K.mid,
  );
  path(
    c,
    [
      [2, -40],
      [6, -37],
      [20, -37],
    ],
    K.shade,
  );
  path(
    c,
    [
      [75, -64],
      [71, -59],
      [81, -56],
      [92, -57],
    ],
    K.shade,
  );
  path(
    c,
    [
      [73, -39],
      [73, -36],
      [84, -38],
    ],
    K.mid,
  );
  for (const [x, y] of [
    [-69, -67],
    [-61, -72],
    [-16, -77],
    [5, -78],
    [-16, -42],
    [9, -38],
    [63, -45],
    [91, -46],
    [101, -46],
    [-73, -39],
  ])
    bolt(c, x, y);
  // Paños de chapa solapados; los grandes planos tienen nervadura y espesor.
  P(
    c,
    [
      [-14, -86],
      [-7, -90],
      [4, -92],
      [12, -92],
      [8, -88],
      [-6, -84],
    ],
    "#c5cbbc",
  );
  path(
    c,
    [
      [-15, -85],
      [-10, -89],
      [3, -92],
    ],
    K.sun,
  );
  path(
    c,
    [
      [-11, -78],
      [-4, -81],
      [2, -82],
    ],
    "#f3e6ce",
  );
  P(
    c,
    [
      [13, -61],
      [40, -57],
      [70, -60],
      [66, -57],
      [42, -54],
      [18, -56],
    ],
    "#aaafa5",
  );
  path(
    c,
    [
      [18, -58],
      [40, -55],
      [56, -56],
    ],
    "#c4c6b7",
  );
  path(
    c,
    [
      [76, -56],
      [82, -55],
      [88, -55],
    ],
    K.mid,
  );
  L(c, 76, -54, 82, -53, K.sun);
  P(
    c,
    [
      [-18, -40],
      [-4, -40],
      [7, -43],
      [8, -38],
      [-8, -34],
      [-18, -35],
    ],
    "#a1aaa5",
  );
  for (let j = 0; j < 4; j++) {
    L(c, -14 + 4 * j, -38, -11 + 4 * j, -39, K.dark);
    R(c, -14 + 4 * j, -37, 2, 1, K.shade);
  }
  // Insignia y matrícula pintadas sobre el blindaje lateral.
  P(
    c,
    [
      [-17, -60],
      [-12, -66],
      [-8, -66],
      [-12, -61],
      [-5, -63],
      [-10, -58],
    ],
    K.deep,
  );
  stencil(c, "02", 59, -56, K.deep, 2);
  R(c, 61, -47, 8, 1, K.mid);
  P(
    c,
    [
      [-17, -55],
      [14, -55],
      [12, -47],
      [-17, -47],
    ],
    "#d4d3be",
  );
  stencil(c, "ALONDRA", -15, -54, K.dark);
  R(c, -16, -47, 22, 1, K.shade);
  R(c, 9, -47, 3, 1, K.flame);
  // Rejilla de radiador con lamas individuales en la popa.
  P(
    c,
    [
      [-105, -65],
      [-98, -74],
      [-78, -76],
      [-69, -70],
      [-70, -45],
      [-79, -37],
      [-100, -40],
      [-108, -48],
    ],
    K.ink,
  );
  P(
    c,
    [
      [-103, -62],
      [-96, -71],
      [-79, -73],
      [-73, -69],
      [-74, -48],
      [-80, -41],
      [-99, -43],
      [-104, -49],
    ],
    K.steel,
  );
  P(
    c,
    [
      [-101, -64],
      [-95, -70],
      [-80, -72],
      [-75, -69],
      [-83, -65],
    ],
    K.ivory,
  );
  P(
    c,
    [
      [-101, -60],
      [-94, -64],
      [-80, -65],
      [-80, -49],
      [-97, -47],
      [-101, -50],
    ],
    K.deep,
  );
  for (let i = 0; i < 5; i++) {
    L(c, -96, -60 + i * 2, -82, -62 + i * 2, K.mid);
    R(c, -97, -60 + i * 2, 2, 1, K.steel);
  }
  R(c, -103, -45, 14, 3, K.copper);
  R(c, -103, -45, 7, 1, K.flame);
  // Horquilla, bloques térmicos y umbilicales del módulo de cola.
  path(
    c,
    [
      [-96, -40],
      [-93, -36],
      [-83, -36],
      [-78, -41],
    ],
    K.ink,
    3,
  );
  path(
    c,
    [
      [-95, -41],
      [-92, -38],
      [-83, -38],
      [-80, -41],
    ],
    K.mid,
    1,
  );
  for (let i = 0; i < 3; i++) R(c, -97 + i * 6, -42, 3, 2, K.sun);
  // Raíz del ala corta de babor, con extradós y borde de fuga en escorzo.
  P(
    c,
    [
      [17, -50],
      [35, -51],
      [42, -47],
      [42, -40],
      [24, -31],
      [-7, -28],
      [-10, -32],
      [1, -40],
    ],
    K.dark,
  );
  P(
    c,
    [
      [17, -48],
      [33, -49],
      [39, -47],
      [27, -37],
      [-5, -31],
      [4, -40],
    ],
    K.shade,
  );
  P(
    c,
    [
      [16, -47],
      [31, -48],
      [20, -42],
      [-3, -33],
      [5, -40],
    ],
    K.sun,
  );
  P(
    c,
    [
      [12, -43],
      [18, -45],
      [9, -36],
      [3, -35],
    ],
    K.copper,
  );
  L(c, -5, -30, 21, -36, K.mid);
  // Góndola de babor: panel cocido, placa cerámica y tornillería.
  P(
    c,
    [
      [14, -42],
      [26, -46],
      [48, -46],
      [57, -42],
      [58, -31],
      [51, -24],
      [21, -22],
      [12, -27],
      [10, -35],
    ],
    K.ink,
  );
  P(
    c,
    [
      [13, -36],
      [18, -41],
      [29, -43],
      [48, -43],
      [55, -39],
      [54, -33],
      [49, -28],
      [23, -25],
      [16, -28],
    ],
    K.steel,
  );
  P(
    c,
    [
      [15, -37],
      [20, -40],
      [30, -42],
      [46, -42],
      [53, -39],
      [48, -36],
      [26, -34],
      [16, -34],
    ],
    K.ivory,
  );
  P(
    c,
    [
      [26, -40],
      [32, -42],
      [39, -42],
      [29, -34],
      [21, -34],
    ],
    K.copper,
  );
  path(
    c,
    [
      [21, -30],
      [31, -28],
      [46, -30],
      [51, -33],
    ],
    K.deep,
    2,
  );
  R(c, 43, -39, 6, 1, K.sun);
  bolt(c, 18, -33);
  bolt(c, 50, -36);
  // Lambrequines del enfriador y pintura térmica del carenado.
  for (let j = 0; j < 3; j++) {
    L(c, 34 + 4 * j, -36, 36 + 4 * j, -38, K.mid);
    L(c, 34 + 4 * j, -35, 36 + 4 * j, -37, K.dark);
  }
  R(c, 20, -30, 7, 1, K.ink);
  R(c, 21, -30, 2, 1, K.copper);
  R(c, 26, -26, 9, 1, K.mid);
  // Bloque inferior trasero.
  P(
    c,
    [
      [-85, -42],
      [-69, -46],
      [-56, -40],
      [-57, -30],
      [-63, -25],
      [-84, -27],
      [-90, -31],
    ],
    K.ink,
  );
  P(
    c,
    [
      [-85, -39],
      [-70, -42],
      [-59, -38],
      [-62, -32],
      [-70, -30],
      [-84, -31],
    ],
    K.mid,
  );
  R(c, -83, -35, 15, 3, K.copper);
  R(c, -83, -35, 9, 1, K.flame);
  // Sensores de morro y ventanas de servicio.
  P(
    c,
    [
      [93, -41],
      [105, -44],
      [106, -42],
      [95, -37],
    ],
    K.deep,
  );
  R(c, 98, -42, 5, 2, K.mint);
  R(c, 101, -42, 2, 1, K.white);
  R(c, -14, -32, 9, 3, K.ink);
  R(c, -13, -31, 3, 1, K.mint);
  R(c, -8, -31, 2, 1, K.flame);
}
// Bandas tonales suaves, a píxel entero, sobre las baldosas cerámicas fijas.
function patina(ctx) {
  const im = ctx.getImageData(0, 0, sw, sh),
    d = im.data;
  const materials = [
    [220, 218, 197],
    [177, 184, 173],
    [142, 158, 159],
    [203, 112, 71],
    [99, 121, 133],
  ];
  const lookup = new Map(materials.map((m, i) => [(m[0] << 16) + (m[1] << 8) + m[2], i]));
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let yy = 0; yy < sh; yy++)
    for (let xx = 0; xx < sw; xx++) {
      const i = (yy * sw + xx) * 4;
      if (!d[i + 3]) continue;
      const idx = lookup.get((d[i] << 16) + (d[i + 1] << 8) + d[i + 2]);
      if (idx === undefined) continue;
      const x = xx - ox,
        y = yy - oy,
        light = clamp((-y - 22) / 71);
      const band = Math.round((light - 0.48) * 6 + (bayer[(xx & 3) + 4 * (yy & 3)] / 16 - 0.5) * 0.43);
      const delta = band * (idx < 2 ? 4.4 : 3.4);
      d[i] += delta;
      d[i + 1] += delta * 0.81;
      d[i + 2] += delta * 0.35;
    }
  ctx.putImageData(im, 0, 0);
}
function ensure() {
  if (plate) return;
  plate = canvas(sw, sh);
  const ctx = plate.getContext("2d");
  ctx.save();
  ctx.translate(ox, oy);
  hull(ctx);
  ctx.restore();
  patina(ctx);
  frame = canvas(sw, sh);
}
const glass = [
  [12, -86],
  [16, -91],
  [28, -89],
  [45, -82],
  [61, -71],
  [72, -65],
  [69, -61],
  [42, -60],
  [14, -64],
  [7, -70],
  [7, -80],
];
function clipPoly(c, pts) {
  c.beginPath();
  c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
  c.closePath();
  c.clip();
}
function canopy(c, o) {
  P(
    c,
    [
      [7, -86],
      [15, -93],
      [29, -91],
      [46, -84],
      [64, -72],
      [77, -65],
      [73, -59],
      [43, -57],
      [13, -61],
      [4, -69],
      [3, -79],
    ],
    K.dark,
  );
  P(c, glass, "#244655");
  c.save();
  clipPoly(c, glass);
  P(
    c,
    [
      [6, -89],
      [37, -89],
      [71, -67],
      [66, -64],
      [31, -65],
      [11, -69],
    ],
    "#40788b",
  );
  P(
    c,
    [
      [8, -88],
      [22, -92],
      [33, -89],
      [18, -68],
      [9, -70],
    ],
    "#7baab2",
  );
  P(
    c,
    [
      [25, -89],
      [31, -87],
      [16, -67],
      [12, -68],
    ],
    "#9bc2c1",
  );
  P(
    c,
    [
      [42, -83],
      [44, -82],
      [30, -63],
      [27, -63],
    ],
    "#6398a6",
  );
  // Banqueta, respaldo, cinchas e instrumentos visibles también sin piloto.
  P(
    c,
    [
      [29, -72],
      [30, -78],
      [34, -80],
      [38, -79],
      [39, -74],
      [43, -69],
      [41, -65],
      [29, -65],
    ],
    "#2c4654",
  );
  R(c, 32, -78, 5, 2, "#74898a");
  L(c, 31, -75, 35, -67, "#b68365");
  P(
    c,
    [
      [50, -72],
      [57, -72],
      [62, -69],
      [65, -67],
      [61, -66],
      [49, -69],
    ],
    "#253d48",
  );
  L(c, 53, -71, 58, -70, "#82c3bc");
  R(c, 60, -69, 2, 1, K.flame);
  // El mismo casco EVA se ve en su asiento, detrás del cristal, no encima de él.
  if (o.pilot > 0.015) {
    c.save();
    c.globalAlpha = clamp(o.pilot);
    SpriteEVA.draw(c, 39, -44, { time: o.time, scale: 0.62, livery:o.livery });
    c.globalAlpha *= 0.24;
    R(c, 27, -89, 36, 31, "#3b7d8f");
    c.restore();
  }
  P(
    c,
    [
      [5, -66],
      [14, -69],
      [21, -67],
      [26, -68],
      [39, -65],
      [52, -67],
      [57, -65],
      [64, -66],
      [75, -63],
      [74, -58],
      [12, -59],
    ],
    "#274552",
  );
  L(c, 48, -65, 60, -66, "#80c7c6");
  R(c, 57, -66, 2, 1, K.white);
  path(
    c,
    [
      [33, -89],
      [33, -83],
      [25, -64],
    ],
    K.deep,
    3,
  );
  path(
    c,
    [
      [34, -86],
      [34, -82],
      [27, -64],
    ],
    K.mid,
    1,
  );
  path(
    c,
    [
      [11, -80],
      [17, -88],
      [24, -88],
    ],
    "#c5d8ce",
  );
  L(c, 50, -78, 65, -68, "#a3c7c7");
  c.restore();
  path(
    c,
    [
      [6, -70],
      [14, -63],
      [43, -59],
      [69, -60],
      [73, -63],
    ],
    K.shade,
  );
  L(c, 15, -92, 26, -91, K.sun);
}
const opening = [
  [-57, -71],
  [-51, -79],
  [-28, -79],
  [-21, -72],
  [-21, -30],
  [-27, -23],
  [-52, -23],
  [-59, -29],
  [-59, -64],
];
function hatch(c, o) {
  P(
    c,
    [
      [-61, -73],
      [-54, -82],
      [-27, -82],
      [-18, -74],
      [-18, -29],
      [-24, -20],
      [-54, -20],
      [-62, -28],
    ],
    K.steel,
  );
  P(c, opening, K.ink);
  c.save();
  clipPoly(c, opening);
  R(c, -57, -77, 34, 53, "#344151");
  R(c, -51, -74, 24, 49, "#293442");
  R(c, -50, -73, 20, 6, "#624f48");
  R(c, -48, -73, 17, 2, K.amber);
  R(c, -46, -73, 12, 1, K.white);
  for (let j = 0; j < 5; j++) {
    R(c, -54, -66 + j * 7, 3, 4, K.steel);
    R(c, -53, -66 + j * 7, 1, 3, K.mid);
  }
  R(c, -32, -61, 6, 13, K.deep);
  R(c, -31, -60, 4, 3, "#8dcabb");
  R(c, -31, -54, 2, 1, K.flame);
  R(c, -30, -51, 2, 1, K.mid);
  P(
    c,
    [
      [-58, -28],
      [-48, -32],
      [-23, -32],
      [-23, -23],
      [-55, -23],
    ],
    K.mid,
  );
  if (o.inDoor) {
    SpriteEVA.draw(c, geom.hatchX, -24, {
      livery:o.livery,
      scale: 0.77,
      time: o.time,
      crouch: 0.4,
      direction: o.leaving ? -1 : 1,
    });
  }
  // Fondo de la esclusa, montantes hidráulicos y línea de luz de cortesía.
  path(
    c,
    [
      [-45, -68],
      [-40, -71],
      [-34, -70],
    ],
    "#586368",
  );
  R(c, -49, -52, 9, 1, "#586065");
  R(c, -48, -50, 6, 1, "#3a4b54");
  L(c, -24, -47, -24, -34, K.mid);
  L(c, -25, -35, -28, -31, K.steel);
  // Hoja vertical, con su ventanilla y pestillo: oculta físicamente al pasajero al sellar.
  const dy = -Math.round(clamp(o.hatch) * 58);
  c.save();
  c.translate(0, dy);
  P(
    c,
    [
      [-59, -80],
      [-19, -80],
      [-19, -23],
      [-59, -23],
    ],
    K.shade,
  );
  P(
    c,
    [
      [-56, -77],
      [-25, -77],
      [-23, -71],
      [-24, -34],
      [-29, -29],
      [-53, -30],
      [-56, -35],
    ],
    K.ivory,
  );
  P(
    c,
    [
      [-51, -72],
      [-31, -72],
      [-28, -69],
      [-28, -58],
      [-32, -55],
      [-51, -55],
      [-53, -58],
      [-53, -69],
    ],
    K.deep,
  );
  P(
    c,
    [
      [-50, -70],
      [-32, -70],
      [-30, -67],
      [-31, -59],
      [-50, -58],
    ],
    "#527c85",
  );
  P(
    c,
    [
      [-49, -69],
      [-41, -69],
      [-46, -59],
      [-50, -59],
    ],
    "#9ac3bf",
  );
  P(
    c,
    [
      [-54, -55],
      [-49, -52],
      [-29, -52],
      [-25, -55],
      [-25, -51],
      [-29, -49],
      [-54, -49],
    ],
    "#bdc1b1",
  );
  path(
    c,
    [
      [-53, -44],
      [-53, -37],
      [-49, -32],
      [-39, -32],
    ],
    K.shade,
  );
  R(c, -47, -35, 4, 1, K.sun);
  R(c, -48, -39, 3, 1, K.mid);
  R(c, -50, -49, 23, 2, K.copper);
  R(c, -48, -44, 7, 2, K.steel);
  R(c, -47, -43, 5, 1, K.sun);
  R(c, -34, -38, 4, 5, K.dark);
  R(c, -33, -37, 2, 2, K.copper);
  R(c, -56, -26, 33, 3, K.deep);
  for (let i = 0; i < 4; i++) L(c, -53 + i * 8, -24, -50 + i * 8, -27, K.flame, 2);
  c.restore();
  c.restore();
  path(
    c,
    [
      [-59, -64],
      [-59, -72],
      [-52, -80],
      [-28, -80],
    ],
    K.sun,
  );
  path(
    c,
    [
      [-21, -69],
      [-21, -30],
      [-26, -24],
    ],
    K.mid,
  );
  R(c, -19, -61, 4, 12, K.ink);
  R(c, -18, -60, 2, 4, o.hatch > 0.93 || o.hatch < 0.04 ? K.mint : K.flame);
  R(c, -18, -53, 2, 2, K.mid);
}
function ramp(c, r, deck) {
  if (r < 0.015) return;
  const a = mix(-1.49, 0.396, smooth(r / 0.82)),
    b = mix(1.55, 0.396, smooth((r - 0.18) / 0.82));
  const p0 = [-38, -24],
    p1 = [p0[0] - Math.cos(a) * 30, p0[1] + Math.sin(a) * 30],
    p2 = [p1[0] - Math.cos(b) * 32, p1[1] + Math.sin(b) * 32];
  // Al desplegar, los extremos siguen la cubierta calculada en terreno real.
  const k = smooth((r - 0.58) / 0.42);
  const pts =
    deck && k > 0
      ? deck.map(([x, y], i) => {
          const t = (i / (deck.length - 1)) * 2,
            base = t <= 1 ? p0 : p1,
            tip = t <= 1 ? p1 : p2,
            u = t <= 1 ? t : t - 1;
          return [mix(mix(base[0], tip[0], u), x, k), mix(mix(base[1], tip[1], u), y, k)];
        })
      : [p0, p1, p2];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1],
      q = pts[i];
    P(c, [p, q, [q[0] - 1, q[1] + 3], [p[0] - 1, p[1] + 4]], K.ink);
    bar(c, p, q, 1.6, K.mid);
    L(c, p[0], p[1] - 1, q[0], q[1] - 1, K.sun);
    const steps = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5));
    for (let j = 1; j < steps; j++) {
      const v = j / steps;
      R(c, mix(p[0], q[0], v), mix(p[1], q[1], v), 3, 1, j % 3 === 0 ? K.flame : K.dark);
    }
  }
  p1[0] = pts[Math.floor(pts.length / 2)][0];
  p1[1] = pts[Math.floor(pts.length / 2)][1];
  joint(c, ...p1, 2);
  if (r > 0.52) {
    const ht = 9 * smooth((r - 0.52) / 0.48);
    for (const q of [p0, p1]) L(c, q[0] + 3, q[1] - 2, q[0] + 3, q[1] - ht - 1, K.steel);
    L(c, p0[0] + 3, p0[1] - ht - 1, p1[0] + 3, p1[1] - ht - 1, K.flame);
    L(c, p0[0] + 3, p0[1] - ht - 2, p1[0] + 3, p1[1] - ht - 2, K.amber);
  }
}
function bay(c, side, g, comp) {
  const x = side < 0 ? -23 : 59,
    y = (side < 0 ? -24 : -31) + comp;
  P(
    c,
    [
      [x - 13, y],
      [x - 9, y - 3],
      [x + 10, y - 3],
      [x + 14, y],
      [x + 9, y + 4],
      [x - 10, y + 4],
    ],
    K.ink,
  );
  const split = Math.round(g * 6);
  P(
    c,
    [
      [x - 12, y],
      [x - 7, y - 2],
      [x - split, y - 2],
      [x - split - 1, y + 2],
      [x - 9, y + 2],
    ],
    K.mid,
  );
  P(
    c,
    [
      [x + split, y - 2],
      [x + 10, y - 2],
      [x + 12, y],
      [x + 8, y + 2],
      [x + split, y + 2],
    ],
    K.steel,
  );
  R(c, x - 8, y - 2, 4, 1, K.sun);
  R(c, x + 6, y, 3, 1, K.flame);
}
function leg(c, side, gear, compression, far, rig, extra = 0) {
  if (gear < 0.085) return;
  const rev = side < 0 ? -1 : 1,
    g = smooth(gear),
    base = (side < 0 ? -23 : 59) + (far ? 6 : 0),
    z = far ? -4 : 0;
  const hip = [base, (side < 0 ? -23 : -29) + compression + z],
    knee = [base + rev * mix(-9, 10, g), mix(-30, -14, g) + compression * 0.55 + z + g * extra * 0.3],
    foot = [base + rev * mix(-22, 25, g), mix(-31, -1, g) + z + g * extra];
  const anchor = [base - rev * 11, -27 + compression + z],
    piston = [mix(knee[0], foot[0], 0.45), mix(knee[1], foot[1], 0.45)];
  bar(c, anchor, piston, 2.1, K.ink);
  bar(c, anchor, piston, 1, far ? K.steel : K.sun);
  bar(c, hip, knee, 3.7, K.ink);
  bar(c, hip, knee, 2.3, far ? K.steel : K.mid);
  bar(c, knee, foot, 2.8, K.dark);
  bar(c, knee, foot, 1.45, far ? K.mid : K.ivory);
  bar(c, knee, [mix(knee[0], foot[0], 0.52), mix(knee[1], foot[1], 0.52)], 2.1, far ? K.steel : K.copper);
  joint(c, ...hip, 3);
  joint(c, ...knee, 2);
  const [x, y] = foot;
  P(
    c,
    [
      [x - 9, y - 1],
      [x - 3, y - 3],
      [x + 3, y - 3],
      [x + 10, y - 1],
      [x + 9, y + 1],
      [x - 9, y + 1],
    ],
    K.ink,
  );
  L(c, x - 6, y - 1, x + 6, y - 1, far ? K.mid : K.sun);
  R(c, x - 2, y - 3, 4, 2, K.steel);
  if (rig && !far) {
    path(c, [hip, knee, foot], "#9df2d5");
    for (const [xx, yy] of [hip, knee, foot]) {
      R(c, xx - 2, yy - 2, 4, 4, "#275650");
      R(c, xx - 1, yy - 1, 2, 2, "#bfffe8");
    }
  }
}
function nozzle(c, x, y, p, t, near) {
  P(
    c,
    [
      [x - 9, y - 9],
      [x + 8, y - 9],
      [x + 7, y - 4],
      [x + 11, y + 2],
      [x + 9, y + 5],
      [x - 10, y + 5],
      [x - 12, y + 2],
      [x - 7, y - 4],
    ],
    K.ink,
  );
  P(
    c,
    [
      [x - 6, y - 7],
      [x + 5, y - 7],
      [x + 5, y - 3],
      [x + 9, y + 1],
      [x - 9, y + 1],
      [x - 5, y - 4],
    ],
    K.steel,
  );
  for (let i = 0; i < 4; i++) {
    L(c, x - 5 + i * 3, y - 4, x - 7 + i * 4, y + 1, near ? K.mid : K.dark);
  }
  R(c, x - 9, y + 2, 18, 2, p > 0.15 ? "#89959d" : K.dark);
  if (p > 0.02) {
    R(c, x - 8, y + 3, 16, 1, p > 0.35 ? K.mint : "#ce997f");
    R(c, x - 4, y + 3, 8, 1, p > 0.72 ? K.white : K.mint);
  }
  // Pétalos externos: se abren varios píxeles al incrementar el caudal.
  const d = Math.round(p * 3);
  L(c, x - 8, y - 5, x - 10 - d, y + 1, K.mid, 2);
  L(c, x + 7, y - 5, x + 8 + d, y + 1, K.dark, 2);
}
function exhaust(c, x, y, p, t, limit, vx, offset) {
  if (p < 0.035) return;
  const v = t * 27 + offset,
    f = Math.sin(v) * 0.55 + 0.45 * Math.sin(v * 1.81),
    half = 3 + p * 4.8;
  const raw = 5 + 38 * p + (3 + p * 3) * f,
    len = Math.min(Math.max(2, raw), Math.max(3, limit - y + 1)),
    dx = -vx * 0.043 + Math.sin(v * 0.49) * 1.2;
  P(
    c,
    [
      [x - half - 2, y],
      [x + half + 2, y],
      [x + half + 2, y + 4],
      [x + half * 0.65 + dx, y + len * 0.61],
      [x + dx + 1, y + len * 0.9],
      [x + dx - 2, y + len],
      [x - half * 0.63 + dx, y + len * 0.55],
      [x - half - 2, y + 5],
    ],
    "#557aa3",
  );
  P(
    c,
    [
      [x - half, y],
      [x + half, y],
      [x + half * 0.75, y + len * 0.38],
      [x + dx + 1, y + len * 0.82],
      [x + dx - 2, y + len * 0.91],
      [x - half * 0.8, y + len * 0.42],
    ],
    "#69cdd1",
  );
  P(
    c,
    [
      [x - half + 1, y],
      [x + half - 1, y],
      [x + half * 0.4, y + len * 0.38],
      [x + dx * 0.3, y + len * 0.66],
      [x - half * 0.45, y + len * 0.35],
    ],
    "#c2f6e0",
  );
  R(c, x - half + 2, y, Math.max(2, (2 * half - 4) | 0), 2, "#fff6d7");
  if (p > 0.22) {
    const scroll = (t * 3.2 + offset) % 1;
    for (let i = 0; i < 2; i++) {
      const u = (scroll * 0.46 + i * 0.43 + 0.12) % 1,
        wide = Math.max(1, half * (1 - u) * 0.67);
      const yy = y + u * len,
        xx = x + u * dx;
      P(
        c,
        [
          [xx - wide, yy],
          [xx, yy - 2],
          [xx + wide, yy],
          [xx, yy + 2.1],
        ],
        i ? "#9be2db" : "#d2f4df",
      );
    }
  }
  if (p > 0.31) {
    L(c, x - half * 0.35, y + len * 0.52, x + half * 0.3, y + len * 0.54, "#a7e8dd");
    if (raw > len + 1) {
      c.globalAlpha = 0.5 * p;
      P(
        c,
        [
          [x - 4, y + len - 4],
          [x + 4, y + len - 4],
          [x + 13, y + len],
          [x + 7, y + len + 1],
          [x - 15, y + len + 1],
        ],
        "#a6d4d4",
      );
      c.globalAlpha = 1;
    }
  }
}
function draw(c, x, y, pose = {}) {
  ensure();
  const o = Object.assign(
      {
        time: 0,
        hatch: 0,
        ramp: 0,
        gear: 1,
        compression: 0,
        engine: 0,
        pilot: 0,
        altitude: 0,
        vx: 0,
        tilt: 0,
        scale: 1,
        rig: false,
      },
      pose,
    ),
    k = frame.getContext("2d");
  k.setTransform(1, 0, 0, 1, 0, 0);
  k.clearRect(0, 0, sw, sh);
  k.save();
  k.translate(ox, oy);
  k.imageSmoothingEnabled = false;
  const comp = Math.round(o.compression * 4),
    buzz = o.engine > 0.74 ? Math.round(0.57 * Math.sin(o.time * 29)) : 0,
    bodyY = comp + buzz;
  const leftP = o.leftPower ?? o.engine,
    rightP = o.rightPower ?? o.engine;
  leg(k, -1, o.gear, bodyY, true, false, o.legL);
  leg(k, 1, o.gear, bodyY, true, false, o.legR);
  k.save();
  k.translate(0, bodyY);
  exhaust(k, -76, -17, leftP, o.time, o.altitude - bodyY, o.vx, 2.4);
  exhaust(k, 35, -15, rightP, o.time, o.altitude - bodyY, o.vx, 5.7);
  // Toberas laterales de corrección de deriva.
  const lateral = o.rcs || 0;
  if (Math.abs(lateral) > 0.06) {
    const rear = lateral > 0,
      ax = rear ? -102 : 102,
      ay = rear ? -52 : -43,
      dir = rear ? -1 : 1,
      l = 5 + 13 * Math.abs(lateral) + 2.8 * Math.sin(o.time * 30);
    P(
      k,
      [
        [ax, ay - 2],
        [ax + dir * l, ay - 1],
        [ax + dir * (l - 3), ay + 1],
        [ax, ay + 3],
      ],
      "#70b6cb",
    );
    L(k, ax, ay, ax + dir * l * 0.55, ay, "#d2f2dc", 2);
  }
  k.drawImage(plate, -ox, -oy);
  if(o.livery){
    const p=o.livery;
    // La base horneada queda virgen. Pintura sobre chapa y antes de esclusa, balizas y toberas.
    paintBand(k,p,-94,-96,15,10,-3);
    paintBand(k,p,18,-56,32,6,7);
    paintBand(k,p,2,-44,9,9,12);
  }
  canopy(k, o);
  hatch(k, o);
  nozzle(k, -76, -22, leftP, o.time, false);
  nozzle(k, 35, -20, rightP, o.time, true);
  const beacon = Math.sin(o.time * 2.75) > 0.65;
  R(k, -98, -107, 3, 2, beacon ? K.amber : K.burn);
  R(k, -101, -53, 2, 2, beacon ? K.flame : K.burn);
  R(k, 105, -47, 3, 2, beacon ? K.mint : "#6b9996");
  if (o.lights) {
    R(k, 60, -33, 6, 2, K.amber);
    R(k, 61, -33, 3, 1, K.white);
    R(k, -65, -28, 4, 1, K.amber);
  }
  for (let j = 0; j < 3; j++) {
    R(k, 20 + j * 4, -31, 3, 1, o.engine > (j + 1) * 0.22 ? K.mint : K.steel);
  }
  k.restore();
  bay(k, -1, o.gear, bodyY);
  bay(k, 1, o.gear, bodyY);
  k.restore();
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(x), Math.round(y));
  c.scale(o.scale, o.scale);
  if (o.tilt) {
    c.translate(0, -53);
    c.rotate(o.tilt);
    c.translate(0, 53);
  }
  c.drawImage(frame, -ox, -oy);
  // Fuera del búfer del fuselaje: un desnivel profundo no recorta el tren/pasarela.
  // Fuera de carrera, el patín no se deforma hasta el fondo de un barranco.
  // La carga queda en la roca alta; el anclaje estabilizador amarra el lado bajo.
  for (const [cx, extra, cable] of [
    [-48, o.legL, o.anchorL],
    [84, o.legR, o.anchorR],
  ]) {
    if (cable > 1 && o.gear > 0.95) {
      const low = extra + cable;
      R(c, cx, extra, 1, Math.ceil(cable), K.steel);
      R(c, cx - 2, extra, 5, 2, K.dark);
      R(c, cx - 4, low - 2, 9, 2, K.ink);
      R(c, cx - 2, low - 3, 5, 2, K.copper);
    }
  }
  leg(c, -1, o.gear, bodyY, false, o.rig, o.legL);
  leg(c, 1, o.gear, bodyY, false, o.rig, o.legR);
  c.translate(0, bodyY);
  ramp(c, o.ramp, o.deck);
  c.restore();
}
// Plano dorsal del Hangar. Se dibuja en una hoja dedicada, no sobre el HUD.
function plan(c, o) {
  const w = c.canvas.width,
    h = c.canvas.height;
  c.clearRect(0, 0, w, h);
  c.save();
  c.translate(Math.round(w / 2), Math.round(h / 2));
  const ink = '#86aaa5',
    edge = '#b3c9bf',
    fill = '#334446';
  const closed = (pts, shade, color) => {
    P(c, pts, shade);
    path(c, [...pts, pts[0]], color);
  };
  for (let i = -108; i <= 109; i += 5) R(c, i, 0, 2, 1, '#55756e');
  for (let j = -34; j < 35; j += 4) R(c, 0, j, 1, 2, '#485e5c');
  for (const v of [-1, 1]) {
    closed(
      [
        [-43, v * 9],
        [-57, v * 27],
        [-51, v * 31],
        [-31, v * 29],
        [2, v * 12]
      ],
      fill,
      ink
    );
    L(c, -51, v * 26, -23, v * 15, ink);
    closed(
      [
        [-53, v * 18],
        [-39, v * 22],
        [-15, v * 21],
        [-8, v * 18],
        [-18, v * 14],
        [-49, v * 14]
      ],
      '#455752',
      edge
    );
    if (o.engine > 0.05) {
      R(c, -52, v * 17, 7, 2, K.mint);
    }
    L(c, 18, v * 11, 32, v * 20, o.gear > 0.5 ? K.flame : ink);
    R(c, 30, v * 20, 6, 1, edge);
  }
  closed(
    [
      [-61, -9],
      [-49, -14],
      [-18, -13],
      [2, -15],
      [28, -13],
      [49, -7],
      [64, -2],
      [66, 1],
      [53, 6],
      [24, 13],
      [-13, 14],
      [-40, 13],
      [-61, 8]
    ],
    '#3c4c4b',
    edge
  );
  closed(
    [
      [15, -9],
      [28, -8],
      [47, -3],
      [49, 1],
      [31, 7],
      [15, 8],
      [11, 4],
      [11, -5]
    ],
    '#38555b',
    ink
  );
  L(c, 18, -8, 20, 7, ink);
  L(c, -47, -10, -49, 8, ink);
  L(c, -42, -12, -44, 10, ink);
  closed(
    [
      [-31, 2],
      [-17, 2],
      [-17, 10],
      [-32, 10]
    ],
    o.hatch > 0.5 ? '#9c7158' : fill,
    o.hatch > 0.5 ? K.flame : ink
  );
  path(
    c,
    [
      [-30, -5],
      [-5, -5],
      [0, 0],
      [-6, 5]
    ],
    ink
  );
  if(o.livery){
    paintBand(c,o.livery,-4,-11,10,5,2);
    for(const v of [-1,1])paintBand(c,o.livery,-43,v*18-2,13,4,2*v);
  }
  L(c, -59, 0, -41, 0, edge);
  for (const x of [-87, 84]) {
    L(c, x, -21, x, 21, '#617b74');
    R(c, x - 2, -21, 5, 1, ink);
    R(c, x - 2, 21, 5, 1, ink);
  }
  c.restore();
}
export const NaveAlondra = Object.freeze({ draw, plan, geom });
