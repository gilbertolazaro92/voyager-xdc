import { logCard } from "./ice_beacon_art.js";
/** Cuaderno de campo de Vestigios. Una silueta de campaña rectangular con esmalte celadón;
 * una cúpula en ámbar con dos nervios truncados. Sin imágenes remotas ni textura obligatoria. */
import { block as R, cut } from "./panel_ink.js";
import { metalPoly as P, beam as L, hazard } from "./yard_hull.js";
import { drawText } from "./assets.js";
import { SpriteEVA } from "./eva_model.js";
import { VESTIGES, PADS } from "./vestige_sites.js";
import { roomFrame } from "./watch_room.js";
import { deckLight } from "./headlamp_art.js";
import { drawWatch, drawDeckEVA } from "./watch_art.js";
import { currentRuin, PERSONAL } from "./vestige_chest.js";
import { clamp, wrapDelta, makeRng } from "./util.js";
const ink = "#14272c",
  deep = "#20363c",
  iron = "#465957",
  steel = "#718780",
  edge = "#9ca99a",
  iv = "#dfd3ad",
  light = "#f2e4bc",
  teal = "#527e78",
  mint = "#a8d6bd",
  glass = "#274a54",
  rust = "#925638",
  cu = "#c6804a",
  amber = "#f4bc73",
  rock = "#403e41";
function path(c, pts, col, w = 1) {
  for (let i = 1; i < pts.length; i++) L(c, ...pts[i - 1], ...pts[i], col, w);
}
function housing(c, x, y, w, h, col, trim = iv) {
  cut(c, x, y, w, h, ink, 3);
  cut(c, x + 1, y + 1, w - 2, h - 2, col, 2);
  R(c, x + 4, y + 1, w - 8, 1, trim);
  R(c, x + 3, y + h - 3, w - 6, 2, iron);
}
function rivet(c, x, y) {
  R(c, x, y, 2, 2, ink);
  R(c, x, y, 1, 1, iv);
}
function pane(c, x, y, w, h) {
  housing(c, x, y, w, h, deep, edge);
  R(c, x + 3, y + 3, w - 6, h - 6, glass);
  R(c, x + 4, y + 4, w - 8, 2, "#547c80");
  L(c, x + 4, y + h - 5, x + 9, y + 5, "#72938d");
  R(c, x + 5, y + h - 4, w - 10, 1, teal);
}
function flask(c, x, y, col) {
  R(c, x + 4, y, 5, 1, col);
  R(c, x + 5, y + 1, 1, 4, col);
  R(c, x + 7, y + 1, 1, 4, col);
  path(
    c,
    [
      [x + 5, y + 4],
      [x + 2, y + 9],
      [x + 10, y + 9],
      [x + 7, y + 4],
    ],
    col,
  );
  R(c, x + 4, y + 7, 5, 1, col);
}
function labExterior(c, q) {
  for (let i = 0; i < 4; i++) {
    const z = PADS[i],
      f = q.feet[i] - q.y;
    L(c, z + (z < 0 ? 7 : -7), -6, z, f - 4, ink, 4);
    L(c, z + (z < 0 ? 8 : -6), -6, z + 1, f - 4, steel, 2);
    R(c, z - 2, f - 7, 5, 4, rust);
    R(c, z - 5, f - 3, 10, 3, iron);
    R(c, z - 4, f - 3, 8, 1, iv);
  }
  // Radiador achatado y antena rota: la parte ausente deja dos conductores de cobre.
  R(c, 20, -48, 5, 9, iron);
  L(c, 20, -46, 12, -56, edge, 2);
  P(
    c,
    [
      [5, -62],
      [10, -55],
      [15, -54],
      [24, -57],
      [29, -63],
      [24, -60],
      [16, -59],
    ],
    teal,
  );
  path(
    c,
    [
      [5, -62],
      [10, -56],
      [15, -54],
      [24, -57],
      [29, -63],
    ],
    iv,
  );
  L(c, 16, -57, 23, -68, iron, 2);
  L(c, 22, -68, 26, -67, cu);
  R(c, 35, -51, 3, 9, rust);
  L(c, 36, -50, 41, -55, edge);
  R(c, -23, -46, 24, 6, iron);
  for (let j = -20; j < 1; j += 4) R(c, j, -48, 2, 6, steel);
  housing(c, -44, -42, 92, 43, "#b2b39a", light);
  P(
    c,
    [
      [-43, -36],
      [-33, -40],
      [44, -40],
      [46, -34],
      [42, -31],
      [-43, -31],
    ],
    "#c5c6aa",
  );
  R(c, -40, -28, 85, 10, teal);
  R(c, -40, -19, 84, 2, "#375e5d");
  housing(c, -40, -30, 21, 28, iron, edge);
  R(c, -36, -26, 12, 22, deep);
  R(c, -35, -24, 10, 7, glass);
  R(c, -34, -24, 8, 2, mint);
  R(c, -32, -13, 2, 5, cu);
  for (const off of [-11, 7]) pane(c, off, -31, 16, 14);
  flask(c, 29, -29, light);
  R(c, -15, -11, 46, 2, "#88958a");
  for (const [x, h] of [
    [-17, 6],
    [3, 3],
    [25, 8],
    [38, 5],
  ]) {
    rivet(c, x, -37);
    R(c, x + 1, -35, 2, h, rust);
    R(c, x + 2, -34 + h, 1, 3, "#ad8763");
  }
  // Fleje de la cámara, cajón de muestras y tres piezas de chapa desprendida.
  housing(c, -10, -14, 25, 8, steel, edge);
  for (let k = 0; k < 5; k++) R(c, -6 + 4 * k, -12, 2, 3, iron);
  path(
    c,
    [
      [-16, -24],
      [-14, -22],
      [-15, -20],
      [-12, -18],
      [-13, -15],
    ],
    deep,
  );
  path(
    c,
    [
      [17, -30],
      [20, -27],
      [19, -25],
      [22, -23],
    ],
    iv,
  );
  R(c, 33, -12, 8, 3, iron);
  R(c, 34, -11, 4, 1, mint);
  for (const [u, v] of [
    [-10, -36],
    [1, -32],
    [22, -9],
    [39, -14],
  ]) {
    R(c, u, v, 4, 1, "#827f6a");
    R(c, u + 2, v + 1, 3, 1, "#cfb78f");
  }
  housing(c, -12, 0, 30, 6, deep, iron);
  R(c, -7, 3, 6, 2, steel);
  R(c, 8, 3, 6, 2, steel);
  housing(c, -43, -5, 89, 7, iron, edge);
  R(c, -52, -4, 23, 3, iv);
  const f = q.door - q.y;
  L(c, -43, -1, -51, f - 1, steel, 2);
  L(c, -37, -1, -45, f - 1, iron, 2);
  for (let k = 3; k < f; k += 4) {
    const z = -43 - Math.round((8 * k) / Math.max(1, f));
    R(c, z, k, 9, 1, iv);
  }
}
function domeExterior(c) {
  // Se ve el fondo de la cueva por la brecha; no pintar una semiesfera completa y luego taparla.
  const l = [
      [-38, -6],
      [-36, -23],
      [-27, -39],
      [-13, -49],
      [-5, -53],
      [0, -51],
    ],
    r = [
      [12, -46],
      [21, -43],
      [31, -33],
      [37, -20],
      [39, -6],
    ];
  P(
    c,
    [
      [-35, -7],
      [-33, -22],
      [-25, -37],
      [-14, -45],
      [-10, -44],
      [-14, -32],
      [-10, -31],
      [-17, -24],
      [-15, -15],
      [-20, -6],
    ],
    "#36545a",
  );
  P(
    c,
    [
      [17, -41],
      [25, -36],
      [34, -23],
      [36, -8],
      [25, -8],
      [24, -19],
      [18, -22],
      [21, -28],
      [16, -32],
    ],
    "#496468",
  );
  for (const a of [l, r]) {
    path(c, a, ink, 5);
    path(c, a, cu, 3);
    path(c, a, iv);
  }
  path(
    c,
    [
      [-32, -23],
      [-20, -32],
      [-10, -35],
    ],
    steel,
    2,
  );
  path(
    c,
    [
      [19, -34],
      [30, -29],
      [35, -24],
    ],
    iv,
  );
  path(
    c,
    [
      [-24, -6],
      [-21, -26],
      [-13, -43],
      [-7, -49],
    ],
    iron,
    3,
  );
  path(
    c,
    [
      [28, -7],
      [25, -24],
      [17, -39],
    ],
    cu,
    2,
  );
  path(
    c,
    [
      [-5, -51],
      [-3, -44],
      [-6, -36],
      [-2, -29],
    ],
    cu,
  );
  path(
    c,
    [
      [12, -45],
      [9, -39],
      [13, -36],
    ],
    amber,
  );
  housing(c, -39, -8, 79, 8, iron, edge);
  hazard(c, 25, -5, 9, 2);
  housing(c, -24, -21, 17, 20, "#574b40", cu);
  R(c, -21, -18, 11, 17, ink);
  R(c, -20, -16, 3, 2, amber);
  P(
    c,
    [
      [2, -9],
      [7, -18],
      [11, -17],
      [8, -10],
    ],
    "#709398",
  );
  path(
    c,
    [
      [25, -32],
      [28, -29],
      [27, -25],
      [30, -22],
    ],
    "#b3bcab",
  );
  for (const [x, y] of [
    [-32, -27],
    [-17, -44],
    [28, -34],
    [33, -22],
  ])
    rivet(c, x, y);
  for (const x of [-32, -5, 11, 31]) rivet(c, x, -5);
  P(
    c,
    [
      [5, -2],
      [10, -10],
      [15, -12],
      [20, -4],
      [25, -2],
    ],
    "#726759",
  );
  L(c, 10, -10, 14, -12, edge);
}
function beacon(c, q, p, xx, cy, w, h) {
  const cx = xx + wrapDelta(q.x, q.clueX, p.width),
    x0 = xx + wrapDelta(q.x, q.doorX, p.width),
    y = q.clueY - cy,
    z = q.shaftY - cy;
  if (y > -55 && Math.min(y, z) < h + 40) {
    housing(c, cx - 8, y - 7, 15, 7, iron, edge);
    path(
      c,
      [
        [cx - 1, y - 6],
        [cx - 7, y - 20],
        [cx - 12, y - 26],
      ],
      cu,
      3,
    );
    L(c, cx - 12, y - 26, cx - 18, y - 24, iv, 2);
    path(
      c,
      [
        [cx - 17, y - 31],
        [cx - 13, y - 25],
        [cx - 10, y - 20],
        [cx - 7, y - 23],
      ],
      edge,
    );
    R(c, cx - 10, y - 15, 6, 3, amber);
    const mid = (cx + x0) >> 1;
    path(
      c,
      [
        [cx - 4, y - 7],
        [mid + 4, Math.min(y, z) - 7],
        [mid, Math.min(y, z) - 4],
        [x0 + 5, z - 5],
        [x0, z - 3],
      ],
      ink,
      2,
    );
    R(c, x0 - 2, z - 4, 5, 2, amber);
  }
  // El cable sólo se ve en aire real: no atraviesa la roca como un marcador de radio.
  for (
    let j = Math.max(Math.floor(q.shaftY / 16), Math.floor(cy / 16));
    j < Math.min(q.ty - 3, Math.ceil((cy + h) / 16));
    j++
  )
    if (!p.tileAt(q.tx - 1, j)) {
      const y = j * 16 - cy;
      L(c, x0 + 3, y + 1, x0 + 1, y + 12, cu);
      R(c, x0 + 1, y + 10, 3, 2, amber);
    }
}
export function ruinsOutside(c, s, cx, cy, w, h) {
  const p = s.planet;
  for (const q of s.ruins || []) {
    const x = Math.round(wrapDelta(cx, q.x, p.width)),
      y = Math.round(q.y - cy);
    if (x < -80 || x > w + 80) continue;
    const lab = VESTIGES[q.kind].mode === "surface";
    if (!lab) beacon(c, q, p, x, cy, w, h);
    if (y < -50 || y > h + 75) continue;
    c.save();
    c.translate(x, y);
    if (lab) labExterior(c, q);
    else domeExterior(c);
    c.restore();
  }
}
export function chestArt(c, x, y, type, empty = false) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const a = type === "lab" ? teal : type === "dome" ? rust : "#8e7455",
    b = type === "lab" ? mint : type === "dome" ? amber : iv;
  R(c, -19, -2, 40, 3, ink);
  housing(c, -18, -19, 37, 18, a, b);
  R(c, -16, -11, 33, 2, ink);
  R(c, -15, -8, 29, 4, "#364849");
  R(c, -13, -6, 8, 1, edge);
  for (const off of [-12, 9]) {
    R(c, off, -18, 4, 15, iron);
    R(c, off, -18, 3, 6, b);
    R(c, off - 1, -12, 5, 3, ink);
    R(c, off, -11, 3, 1, iv);
  }
  housing(c, -6, -10, 12, 6, deep, edge);
  R(c, -3, -8, 5, 1, empty ? steel : amber);
  if (empty) {
    P(
      c,
      [
        [-18, -18],
        [-14, -27],
        [13, -27],
        [18, -18],
      ],
      iron,
    );
    path(
      c,
      [
        [-18, -18],
        [-14, -27],
        [13, -27],
        [18, -18],
      ],
      b,
    );
    R(c, -14, -20, 29, 3, ink);
  } else {
    R(c, -6, -21, 13, 2, ink);
    R(c, -4, -22, 8, 1, b);
  }
  c.restore();
}
function rubble(c, x, y, sz) {
  P(
    c,
    [
      [x - sz, y],
      [x - sz * 0.6, y - sz * 0.4],
      [x + 2, y - sz * 0.65],
      [x + sz * 0.45, y - sz * 0.43],
      [x + sz, y],
    ],
    "#574f4a",
  );
  P(
    c,
    [
      [x - sz * 0.6, y - sz * 0.4],
      [x + 2, y - sz * 0.65],
      [x + sz * 0.45, y - sz * 0.43],
      [x + 1, y - sz * 0.3],
    ],
    "#89715c",
  );
}
function hatch(c, x, lab) {
  const a = lab ? teal : rust;
  housing(c, x - 17, -59, 34, 59, iron, iv);
  housing(c, x - 14, -55, 28, 53, deep, edge);
  R(c, x - 11, -50, 22, 46, a);
  R(c, x, -46, 1, 42, ink);
  pane(c, x - 9, -44, 18, 12);
  R(c, x + 6, -24, 3, 5, amber);
  hazard(c, x - 12, -4, 24, 3);
  drawText(c, "EXT", x, -71, iv, 1, "center");
}
function labWall(c, W) {
  cut(c, -3, -109, W + 6, 130, ink, 7);
  housing(c, 0, -106, W, 123, "#617571", edge);
  for (let i = 4; i < W - 10; i += 40) {
    R(c, i, -97, 3, 91, iron);
    R(c, i + 3, -96, 1, 81, "#8fa098");
    for (const j of [-91, -22]) rivet(c, i + 6, j);
  }
  R(c, 6, -80, W - 12, 8, "#456764");
  R(c, 8, -73, W - 17, 1, "#a1b3a1");
  housing(c, 8, -105, W - 16, 11, deep, steel);
  for (const j of [22, 114, 226]) {
    R(c, j, -101, 42, 4, edge);
    R(c, j + 1, -100, 38, 2, j === 114 ? iron : "#d8d5ac");
  }
  // Banco de espectrometría y tubos de muestras, distintos de la esclusa.
  housing(c, 68, -80, 91, 34, iron, iv);
  pane(c, 72, -77, 42, 27);
  path(
    c,
    [
      [77, -59],
      [82, -60],
      [85, -65],
      [89, -58],
      [93, -64],
      [100, -65],
      [105, -68],
    ],
    mint,
  );
  flask(c, 126, -71, iv);
  R(c, 66, -28, 103, 4, iv);
  R(c, 67, -24, 101, 3, iron);
  R(c, 68, -22, 4, 22, deep);
  R(c, 160, -22, 4, 22, deep);
  for (let j = 0; j < 4; j++) {
    const x = 76 + j * 8;
    R(c, x, -41, 4, 12, glass);
    R(c, x, -41, 4, 2, iv);
    R(c, x + 1, -35, 2, 5, j % 2 ? mint : cu);
  }
  R(c, 73, -30, 40, 2, ink);
  path(
    c,
    [
      [120, -30],
      [125, -39],
      [121, -43],
      [124, -46],
    ],
    edge,
    3,
  );
  R(c, 117, -31, 14, 2, ink);
  housing(c, 174, -86, 47, 69, "#546563", edge);
  for (let n = 0; n < 4; n++) {
    const y = -79 + n * 15;
    R(c, 179, y, 37, 11, n === 2 ? ink : "#708078");
    R(c, 188, y + 2, 16, 2, iv);
    if (n === 2) {
      P(
        c,
        [
          [178, y + 10],
          [216, y + 10],
          [210, y + 15],
          [173, y + 15],
        ],
        "#897965",
      );
      R(c, 175, y + 14, 34, 2, iron);
    }
  }
  housing(c, 233, -78, 87, 32, "#344e51", steel);
  drawText(c, "LAB / L-07", 243, -70, light);
  R(c, 244, -57, 51, 2, teal);
  for (let i = 0; i < 5; i++) {
    const x = 252 + i * 10;
    path(
      c,
      [
        [x, -45],
        [x, -32],
        [x - 3, -25],
      ],
      i % 2 ? iron : edge,
    );
  }
  path(
    c,
    [
      [147, -95],
      [147, -85],
      [164, -76],
      [173, -82],
      [181, -87],
    ],
    ink,
    2,
  );
  path(
    c,
    [
      [125, -97],
      [125, -89],
      [128, -83],
    ],
    cu,
  );
  for (const [x, y] of [
    [58, -90],
    [163, -60],
    [222, -87],
    [296, -45],
  ]) {
    R(c, x, y, 3, 8, "#876c55");
    R(c, x + 1, y + 6, 1, 5, rust);
  }
}
function domeWall(c, W) {
  const pts = [
    [0, -4],
    [5, -34],
    [19, -65],
    [48, -87],
    [86, -108],
    [130, -119],
    [174, -122],
    [215, -119],
    [267, -103],
    [304, -75],
    [319, -42],
    [W, -3],
  ];
  P(c, pts, "#394348");
  const rng = makeRng(0x51c016);
  for (let i = 0; i < 34; i++) {
    const x = 22 + rng() * (W - 37),
      y = -15 - rng() * 68,
      k = 8 + rng() * 15;
    if ((x < 43 && y < -44) || (x > 290 && y < -57)) continue;
    P(
      c,
      [
        [x - k, y + 3],
        [x, y - k * 0.53],
        [x + k * 0.5, y - k * 0.3],
        [x + 4, y + 1],
      ],
      i % 3 ? "#414c4e" : "#4b5351",
    );
  }
  const ribs = [
    [
      [5, -6],
      [13, -35],
      [31, -61],
      [57, -81],
      [96, -99],
      [133, -108],
    ],
    [
      [60, -2],
      [66, -36],
      [80, -65],
      [111, -93],
      [140, -106],
    ],
    [
      [226, -100],
      [248, -83],
      [267, -49],
      [274, -2],
    ],
    [
      [203, -112],
      [226, -96],
      [240, -69],
      [245, -40],
    ],
  ];
  // Restos de vidriera; el tajo central deja leer un estrato diagonal detrás de la estructura.
  P(
    c,
    [
      [67, -40],
      [80, -64],
      [110, -87],
      [128, -90],
      [114, -75],
      [118, -69],
      [102, -57],
      [106, -48],
    ],
    "#48656a",
  );
  P(
    c,
    [
      [248, -77],
      [266, -55],
      [273, -35],
      [297, -31],
      [292, -54],
      [276, -71],
    ],
    "#475e62",
  );
  path(
    c,
    [
      [108, -74],
      [100, -65],
      [108, -63],
      [101, -55],
    ],
    "#8da099",
  );
  path(
    c,
    [
      [250, -70],
      [260, -62],
      [257, -57],
      [266, -50],
    ],
    edge,
  );
  for (const pts of ribs) {
    path(c, pts, ink, 5);
    path(c, pts, "#9b7857", 3);
    path(c, pts, "#c1a07b");
  }
  path(c, pts.slice(0, 6), iron, 5);
  path(c, pts.slice(0, 6), cu, 2);
  path(c, pts.slice(7), iron, 5);
  path(c, pts.slice(7), cu, 2);
  path(
    c,
    [
      [128, -116],
      [140, -106],
      [134, -96],
      [140, -93],
    ],
    cu,
    3,
  );
  path(
    c,
    [
      [215, -117],
      [200, -107],
      [207, -98],
      [198, -92],
    ],
    edge,
    2,
  );
  for (const [x, len] of [
    [141, 35],
    [205, 24],
    [214, 42],
  ]) {
    const y = -105;
    path(
      c,
      [
        [x, y],
        [x - 2, y + 10],
        [x + 1, y + len - 4],
        [x - 3, y + len],
      ],
      ink,
      2,
    );
    R(c, x - 3, y + len, 2, 3, cu);
  }
  R(c, 71, -32, 45, 3, iron);
  path(
    c,
    [
      [79, -30],
      [76, -8],
      [83, -3],
    ],
    cu,
    2,
  );
  housing(c, 84, -48, 16, 15, deep, edge);
  R(c, 87, -44, 9, 3, teal);
  for (const [x, sz] of [
    [73, 19],
    [104, 12],
    [177, 23],
    [197, 15],
    [221, 7],
    [296, 19],
    [306, 15],
  ])
    rubble(c, x, 0, sz);
  // El derrumbe entra por la rotura central. Vetas mates, aristas iluminadas y aisladores de la catenaria.
  P(
    c,
    [
      [146, -117],
      [156, -121],
      [175, -120],
      [196, -115],
      [183, -107],
      [179, -93],
      [172, -85],
      [167, -95],
      [163, -97],
      [159, -106],
    ],
    "#484649",
  );
  P(
    c,
    [
      [156, -119],
      [172, -119],
      [180, -116],
      [172, -111],
      [167, -98],
      [160, -106],
    ],
    "#615957",
  );
  path(
    c,
    [
      [160, -113],
      [168, -108],
      [164, -103],
    ],
    "#91816a",
  );
  path(
    c,
    [
      [176, -119],
      [187, -115],
      [180, -108],
    ],
    "#796e60",
  );
  for (const [x, y] of [
    [26, -57],
    [52, -80],
    [80, -63],
    [113, -94],
    [242, -84],
    [265, -51],
    [295, -77],
  ]) {
    R(c, x - 2, y - 2, 5, 5, iron);
    rivet(c, x, y);
  }
  for (const x of [94, 103, 111]) {
    R(c, x, -23, 4, 18, deep);
    R(c, x, -24, 5, 3, cu);
    R(c, x + 1, -17, 3, 2, steel);
  }
  housing(c, 149, -56, 43, 17, "#554940", cu);
  drawText(c, "D-12", 159, -51, iv);
}
function deck(c, W, lab) {
  const col = lab ? teal : rust;
  R(c, -1, -2, W + 2, 3, iv);
  R(c, 0, 1, W, 14, deep);
  R(c, 0, 4, W, 3, col);
  for (let x = 3; x < W - 11; x += 15) {
    R(c, x, 2, 10, 1, steel);
    L(c, x, 7, x + 6, 12, iron, 2);
  }
  R(c, 0, 15, W, 2, iron);
}
// La pared estática cuesta un solo blit por fotograma. Si el visor deniega esta superficie, mismo dibujo directo.
const walls = new Map();
function wall(c, q, W) {
  const lab = VESTIGES[q.kind].mode === "surface",
    paint = (ctx) => {
      if (lab) labWall(ctx, W);
      else domeWall(ctx, W);
      deck(ctx, W, lab);
      hatch(ctx, VESTIGES[q.kind].items[0][1], lab);
    };
  if (!walls.has(q.kind)) {
    let img = null;
    try {
      const a = document.createElement("canvas");
      a.width = W + 12;
      a.height = 150;
      const ctx = a.getContext("2d");
      if (ctx) {
        ctx.translate(6, 127);
        paint(ctx);
        img = a;
      }
    } catch {}
    walls.set(q.kind, img);
  }
  const im = walls.get(q.kind);
  if (im) {
    try {
      c.drawImage(im, -6, -127);
      return;
    } catch {
      walls.set(q.kind, null);
    }
  }
  paint(c);
}
export function ruinRoomArt(c, w, h, s) {
  const a = s.inside,
    q = currentRuin(s);
  if (!q) return;
  const v = VESTIGES[q.kind],
    W = v.width,
    lab = v.mode === "surface",
    {sc,origin,floor:fy} = roomFrame(s,w,h,W);
  R(c, 0, 0, w, h, lab ? "#13242b" : "#1b222a");
  c.save();
  c.scale(sc, sc);
  c.translate(-Math.round(origin), Math.round(fy));
  // El entorno continúa detrás del casco en pantallas muy anchas.
  for (let k = -3; k <= 3; k++) {
    const x = W / 2 + k * 75;
    path(
      c,
      [
        [x - 30, 25],
        [x - 15, 19],
        [x + 18, 19],
        [x + 26, 15],
      ],
      lab ? "#243237" : "#353337",
      2,
    );
  }
  wall(c, q, W);
  logCard(c,s);
  for (const b of q.chests) {
    const loc = v.items.find(([k]) => k === b.key)[1];
    chestArt(c, loc, -2, q.kind, !(b.cr || b.bag.total()));
  }
  deckLight(c,s,W,v.items);
  drawWatch(c,s,W);
  s.game.crew?.radio?.indoors(c,s);
  drawDeckEVA(c,s);
  c.restore();
}
export function personalArt(c, s) {
  chestArt(c, PERSONAL[1], 0, "personal", false);
}
