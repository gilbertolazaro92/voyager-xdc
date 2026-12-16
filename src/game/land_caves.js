/** Sección espeleológica. Sólo pinta la pared del FONDO en aire real. La boca proyecta
 * luz a través de huecos conectados; ni una faceta de esta hoja entrega recursos. */
import { P, L, rnd, hash } from "./land_ink.js";
import { wrap, clamp } from "./util.js";
const { round, min, max, floor, sin, PI } = Math,
  W = 512,
  H = 256,
  PAD = 7,
  EDGE = 4 + PAD * 2;
const makeRamp = (s) =>
  s.split(" ").map((h) => {
    const n = parseInt(h, 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  });
const slate = makeRamp("101821 151e29 1a252e 202c36 25323c 2b3841 303d46 37454c 3d4b51 445257"),
  cold = makeRamp("111925 16212e 1d2836 232f3d 293745 303d4c 364551 3b4c58 42535f 495b65"),
  warm = makeRamp("1d191e 252026 2a252b 322d31 393336 40393a 463f3e 4c4541 544c46 5a514a");
export const backPalette = (b) =>
  b === "ICE_WASTE" || b === "TUNDRA" ? cold : b === "HOT_WASTE" || b === "DESERT" ? warm : slate;
function folio(seed) {
  // La pluma del traje escribe aquí índices en vez de RGB; así la misma hoja de 128 KiB
  // sirve para las tres temperaturas. Las franjas se cosen a ambos lados en x e y.
  const bits = new Uint8Array(W * H).fill(3),
    c = {
      fillStyle: 0,
      fillRect(x, y, w, h) {
        for (let j = floor(y); j < y + h; j++)
          for (let i = floor(x); i < x + w; i++) bits[(j & (H - 1)) * W + (i & (W - 1))] = this.fillStyle;
      },
    };
  const r = rnd(seed ^ 585932),
    ph = r() * PI,
    drift = (x) => 7 * sin((x * 2 * PI) / W + ph) + 4 * sin((x * 6 * PI) / W - ph);
  // Grandes paños inclinados, tan apagados como la pizarra de atrás. No son estalactitas
  // sobre las que se pueda andar: continuamos la veta de apoyo a los dos lados del paño.
  for (let j = 0; j < 12; j++) {
    const x = r() * W,
      y = r() * H,
      w = 25 + r() * 43,
      h = 28 + r() * 74,
      dx = w * (0.28 + 0.35 * r());
    const face = [
      [x - w * 0.48, y + h],
      [x - w * 0.3, y + h * 0.81],
      [x + dx * 0.11, y + h * 0.64],
      [x + dx * 0.24, y + h * 0.47],
      [x + dx * 0.63, y + h * 0.35],
      [x + dx, y],
      [x + w * 0.77, y - h * 0.04],
      [x + w * 0.58, y + h * 0.27],
      [x + w * 0.32, y + h * 0.43],
      [x + w * 0.3, y + h * 0.58],
      [x - w * 0.13, y + h * 0.92],
    ];
    P(c, face, 2);
    P(
      c,
      [
        face[2],
        face[3],
        face[4],
        face[5],
        face[6],
        [x + dx * 0.79, y + h * 0.28],
        [x + dx * 0.51, y + h * 0.42],
      ],
      4,
    );
  }
  // Capas anchas con cortes finos y discontinuos: no hay punteado ni brillos aislados.
  for (let j = 0; j < 5; j++) {
    let y = (j * H) / 5,
      ridge = [],
      underside = [];
    for (let i = 0; i <= 16; i++) {
      const x = (i * W) / 16,
        z =
          y +
          drift(x) * 0.47 +
          (6 + 3 * hash(j, 3, seed)) * sin((x * 2 * PI) / W + 9 * hash(j, 4, seed)) +
          5 * hash(i % 16, j, seed);
      ridge.push([x, z]);
      underside.push([x, z + 8 + 6 * hash(i % 16, j + 1, seed)]);
    }
    P(c, [...ridge, ...underside.reverse()], 2);
  }
  for (let j = 0; j < 29; j++) {
    const x = r() * W,
      y = r() * H,
      w = 21 + 54 * r(),
      h = 3 + 10 * r(),
      d = 1 + r() * 6,
      dir = r() > 0.35 ? 1 : -1,
      pt = (u, v) => [x + dir * w * u, y + v * h];
    const ridge = [pt(-0.72, 0.52), pt(-0.42, 0.11), pt(-0.15, -0.03), pt(0.4, -0.55), pt(0.84, -0.56)],
      fore = pt(0.58, -0.26),
      knot = pt(0.04, 0.38);
    P(
      c,
      [...ridge, pt(0.95, -0.35), pt(0.43, 0.07), pt(0.05, 0.72), pt(-0.39, 1.01), pt(-0.83, 0.8)],
      r() > 0.44 ? 2 : 4,
    );
    P(c, [ridge[0], ridge[1], ridge[2], ridge[3], fore, knot, pt(-0.28, 0.46)], 4);
    if (w > 40) P(c, [ridge[2], ridge[3], ridge[4], pt(0.64, -0.47), pt(0.11, -0.07)], 5);
    if (j % 3 === 0) {
      const q = pt(0.64, -0.14);
      L(c, ...fore, ...q, 2);
      L(c, ...q, q[0] + dir * d, q[1] + h * 0.55, 2);
    }
  }
  return bits;
}
export class CaveStudy {
  constructor(planet, datum) {
    this.p = planet;
    this.top = datum;
    this.open = Int16Array.from(planet.heightMap);
    this.folio = null;
    this.ramps = new Map();
  }
  palette(x) {
    const m = this.p.biomeBlendAt(x, 5),
      a = backPalette(m.a),
      b = backPalette(m.b);
    if (a === b || m.t < 0.02) return a;
    const t = round(m.t * 32),
      key = m.a + "/" + m.b + "/" + t;
    if (!this.ramps.has(key))
      this.ramps.set(
        key,
        a.map((v, k) => v.map((n, i) => round(n + ((b[k][i] - n) * t) / 32))),
      );
    return this.ramps.get(key);
  }
  // Pueden restaurarse varias casillas sin refreshColumn entre ellas. La luz lee siempre los tiles.
  edit(tx, ty) {
    const p = this.p,
      old = this.open[tx];
    if (ty <= old) {
      let row = min(old, ty);
      while (row < p.heightTiles && !p.tileAt(tx, row)) row++;
      this.open[tx] = row;
    }
    return min(max(old, this.open[tx]), this.top[tx] + 7);
  }
  patch(x0, y0) {
    const p = this.p,
      light = new Int8Array(EDGE * EDGE);
    if (!this.folio) this.folio = folio(p.seed);
    for (let j = 0; j < EDGE; j++)
      for (let i = 0; i < EDGE; i++) {
        const x = wrap(x0 + i - PAD, p.widthTiles),
          y = y0 + j - PAD;
        light[j * EDGE + i] = p.tileAt(x, y)
          ? -1
          : y < this.open[x]
            ? clamp(6 - max(0, y - this.top[x]), 0, 6)
            : 0;
      }
    // Propagación de seis pasos, sin atravesar paredes finas, incluso en la costura del planeta.
    for (let level = 6; level > 1; level--)
      for (let j = 1; j < EDGE - 1; j++)
        for (let i = 1; i < EDGE - 1; i++) {
          const k = j * EDGE + i;
          if (light[k] !== level) continue;
          for (const off of [-1, 1, -EDGE, EDGE])
            if (light[k + off] >= 0 && light[k + off] < level - 1) light[k + off] = level - 1;
        }
    return light;
  }
  corners(grid, col, row) {
    let k = (row + PAD) * EDGE + col + PAD,
      v = grid[k];
    const get = (o) => (grid[k + o] < 0 ? v : grid[k + o]);
    const corner = (a, b) =>
      (v + get(a) + get(b) + (grid[k + a] < 0 || grid[k + b] < 0 ? v : get(a + b))) * 0.25;
    return [corner(-1, -EDGE), corner(1, -EDGE), corner(-1, EDGE), corner(1, EDGE)];
  }
}
