/** Paisajes 0.20: un corte geológico independiente de la rejilla de juego. Una placa
 * 64×64 contiene 4×4 casillas REALES; sólo se vuelve a pintar tras editarla o cambiar de calidad. */
import { CaveStudy } from "./land_caves.js";
import { diagnostics } from "../core/diagnostics.js";
import { P, L, R, noise, rnd, sheet } from "./land_ink.js";
import { wrap, clamp } from "./util.js";
import { AIR, GRASS, DIRT, STONE, SAND, SANDSTONE, SNOW, ICE, ASH, BEDROCK, VESPERITE } from "./world.js";
const { floor, round, min, max, abs } = Math,
  B = 64,
  N = 256,
  H = 128;
const ramp = (s) =>
  s.split(" ").map((v) => {
    let n = parseInt(v, 16);
    return [n >>> 16, (n >> 8) & 255, n & 255];
  });
const earth = ramp("43413c 55483d 66513f 795d45 886b4f 977b59 ad8c64"),
  rock = ramp("37414a 44505a 525e63 606b6e 6d7778 7c8582 90968b"),
  sand = ramp("80624d 997956 ad8d63 c0a16f cfaf7c ddc28f ebd5a4"),
  ochre = ramp("584744 6b5248 7e6050 977455 ab875f b9986b ceb285"),
  ice = ramp("415c6e 557586 6b8899 7e9eab 97b4bd b1cbd0 d4e3df"),
  snow = ramp("727e8b 8e9ba6 acb8bd c1ced0 d7dfdc e2e8e2 f1f1de"),
  ash = ramp("38383e 444448 515052 625b5a 756a66 877973 9c8880"),
  bed = ramp("242831 2c313c 373e48 414953 49545a 576063 636b69"),
  turf = ramp("3c4c3b 52633e 6c7843 86904a 9da457 aeac69 b3b77b"),
  dust = ramp("464550 57555b 69636a 797579 8a8382 9e9890 b4aca1");
const vesper = ramp("17343a 1e474c 245b60 28716f 32978e 50c5b3 9bf1d6"),
  pal = [null, earth, earth, rock, sand, ochre, rock, ice, ash, bed, rock, rock, rock, rock, rock, rock, vesper];
// Las tintas maestras se sintetizan una sola vez. El cuerpo desplaza la muestra; la
// franja de solape cose ambos extremos sin invertir sombras ni formar simetrías. El relieve real y los adornos NO se repiten por tile.
let fields = null;
function inks() {
  if (fields) return fields;
  const f = Array.from({ length: 8 }, () => new Uint8Array(N * H)),
    seed = 123666264;
  const pad = 20,
    wide = N + pad,
    raw = Array.from({ length: 8 }, () => new Uint8Array(wide * (H + pad)));
  for (let j = -pad; j < H; j++)
    for (let i = -pad; i < N; i++) {
      const x = i + 5312,
        y = j + 2432,
        n = (x, y, k) => noise(x, y, k + seed),
        k = (j + pad) * wide + i + pad,
        warp = 13 * (n(x / 85, y / 58, 4) - 0.5) + 5 * (n(x / 23, y / 36, 9) - 0.5),
        z = y + warp + 4 * n(x / 35, y / 27, 76);
      const a =
          0.49 * n(x / 51, z / 8.6, 31) +
          0.31 * n((x + z * 0.6) / 15, z / 4.6, 34) +
          0.2 * n(x / 7, z / 2.5, 38),
        band = (y + 0.06 * x + 6 * n(x / 71, y / 44, 33) + 2 * n(x / 19, y / 24, 119)) / 15.7,
        fr = band - floor(band),
        lens = n(x / 35, y / 19, 315);
      raw[0][k] = clamp(
        floor((a - 0.15) * 7.8) + (fr < 0.1 && lens > 0.46 ? -1 : fr < 0.17 && lens > 0.58 ? 1 : 0),
        0,
        6,
      );
      const zz = y + warp + 0.105 * x + 3 * n(x / 18, y / 30, 22),
        v = n(x / 85, zz / 12, 125),
        sc = n((x - zz * 0.9) / 24, zz / 5.5, 128),
        u = x * 0.027 + zz * 0.044 + 1.9 * n(x / 66, y / 49, 909),
        v2 = zz * 0.05 + 1.2 * n(x / 60, y / 40, 15),
        fu = u - floor(u),
        fv = v2 - floor(v2);
      const base = (0.47 * v + 0.38 * sc + 0.15 * n(x / 8, y / 5, 27)) * 7.3 - 0.65,
        crack = fu < 0.041 && sc > 0.46 && v > 0.34 ? -2 : fu < 0.067 && sc > 0.54 ? 1 : 0;
      raw[1][k] = clamp(
        floor(base) + crack + (fv < 0.066 && sc > 0.52 && fu > 0.25 ? -2 : fv < 0.105 && sc > 0.63 ? 1 : 0),
        0,
        6,
      );
      const crest = (z + x * 0.04 + 3.1 * n(x / 37, y / 23, 10)) / 10.3,
        t = crest - floor(crest);
      raw[2][k] = clamp(
        round(2.3 + 2.0 * lens + (t < 0.15 ? -1 : t < 0.23 ? 1 : 0) + 0.55 * (a - 0.5)),
        1,
        6,
      );
      raw[3][k] = clamp(round(1.2 + a * 4.2 + (t < 0.11 ? -1 : t < 0.2 ? 1 : 0)), 0, 6);
      raw[4][k] = clamp(
        round(
          1 +
            v * 2.3 +
            sc * 1.5 +
            (fu < 0.033 && v > 0.38 ? 2 : fu < 0.095 && v > 0.38 ? -1 : 0) +
            (fv < 0.043 && sc > 0.6 ? 1 : 0),
        ),
        0,
        6,
      );
      raw[5][k] = clamp(floor((0.73 * v + 0.27 * sc) * 4), 0, 3);
      // Dos desplazamientos con signo. Al muestrear AMBOS lados en el mismo campo se forma
      // una única junta irregular, nunca dos franjas opuestas que parezcan marcos de bloques.
      raw[6][k] =
        6 + clamp(round(11 * (n(x / 23, y / 19, 714) - 0.5) + 3 * (n(x / 9, y / 13, 816) - 0.5)), -6, 6);
      raw[7][k] =
        6 + clamp(round(10 * (n(x / 29, y / 22, 815) - 0.5) + 3 * (n(x / 10, y / 9, 691) - 0.5)), -6, 6);
    }
  for (let j = 0; j < H; j++)
    for (let i = 0; i < N; i++) {
      const x = Math.max(0, (i - N + pad + 1) / pad),
        y = Math.max(0, (j - H + pad + 1) / pad),
        k = (j + pad) * wide + i + pad;
      for (let b = 0; b < 8; b++) {
        const s = raw[b],
          top = s[k] + (x ? x * (s[k - N] - s[k]) : 0),
          bottom = y ? s[k - H * wide] + (x ? x * (s[k - H * wide - N] - s[k - H * wide]) : 0) : top;
        f[b][j * N + i] = round(top + (bottom - top) * y);
      }
    }
  return (fields = f);
}

const grains = {
  10: ["#725746", "#a26f52", "#c08c66"],
  11: ["#596069", "#858c8a", "#acaf9f"],
  12: ["#7b6846", "#ae925e", "#cfb677"],
  15: ["#853245", "#df554e", "#ffac7c"],
  14: ["#4c3464", "#9250ae", "#d99ee8"],
  13: ["#615776", "#9985a9", "#cdbacf"],
  16: ["#183b40", "#28716f", "#50c5b3"],
};
function inclusions(c, tx, ty, t, px, py, seed, detail) {
  let r = rnd((Math.imul(tx + 13, 67399) ^ Math.imul(ty + 7, 89381) ^ seed) >>> 0);
  if (grains[t]) {
    const [a, b, e] = grains[t];
    for (let k = 0; k < 3; k++) {
      const x = px + 3 + floor(r() * 9),
        y = py + 4 + floor(r() * 9),
        w = k ? 2 : 3,
        h = t === 13 || t === 15 || t === VESPERITE ? 3 : 1;
      P(
        c,
        [
          [x - w, y],
          [x - 1, y - h - 1],
          [x + w, y - 1],
          [x + w, y + 1],
          [x, y + 2],
        ],
        a,
      );
      L(c, x - w + 1, y, x, y - h, b);
      R(c, x, y - h, 2, 1, e);
    }
    return;
  }
  if (detail < 2) return;
  if ((t === DIRT || t === GRASS) && r() < 0.63) {
    let x = px + 5 + floor(r() * 6),
      y = py + 7 + floor(r() * 6),
      w = 2 + floor(r() * 3);
    P(
      c,
      [
        [x - w, y],
        [x - w + 1, y - 2],
        [x + 1, y - 3],
        [x + w, y - 1],
        [x + w - 1, y + 1],
        [x - 1, y + 1],
      ],
      "#695d4b",
    );
    P(
      c,
      [
        [x - w, y],
        [x - w + 1, y - 2],
        [x + 1, y - 3],
        [x + w - 1, y - 1],
        [x, y],
      ],
      "#95816a",
    );
    if (w > 2) R(c, x - 1, y - 2, 2, 1, "#ad9979");
  }
  if ((t === SAND || t === ASH) && r() < 0.61) {
    const x = px + 3 + floor(r() * 8),
      y = py + 2 + floor(r() * 12);
    R(c, x, y, 2, 1, t === SAND ? "#ae906c" : "#74706a");
    R(c, x + 3, y - 1, 1, 1, t === SAND ? "#dec991" : "#8a8177");
  }
}
export class Strata {
  constructor(p) {
    this.p = p;
    this.pages = new Map();
    this.builds = 0;
    this.detail = 3;
    this.top = Int16Array.from(p.heightMap);
    this.caves = new CaveStudy(p, this.top);
    this.bound = new Int16Array(p.widthTiles);
    this.minimum = min(...this.top) * 16;
    this.cols = Math.ceil(p.width / 64);
    this.rows = Math.ceil(p.height / 64);
    this.ox = p.seed & 511;
    this.oy = (p.seed >>> 10) & 255;
    for (let x = 0; x < p.widthTiles; x++) {
      let k = this.top[x];
      while (k < p.heightTiles && [GRASS, DIRT].includes(p.tileAt(x, k))) k++;
      this.bound[x] = k * 16;
    }
    p.onArtEdit = (x, y) => this.invalidate(x, y);
  }
  invalidate(tx, ty) {
    if(diagnostics.enabled)diagnostics.add("terrain.cache.invalidations");
    const cave = this.caves,
      end = cave.edit(tx, ty),
      radius = ty <= cave.top[tx] + 13 ? 7 : 1;
    // Sólo las placas cercanas al foco pueden cambiar; los túneles hondos no recalculan la superficie.
    const from = floor((ty - radius) / 4),
      to = floor((max(ty, end) + radius) / 4);
    for (let x = tx - radius; x <= tx + radius; x++)
      for (let y = from; y <= to; y++)
        this.pages.delete(y * this.cols + floor(wrap(x, this.p.widthTiles) / 4));
    if(diagnostics.enabled)diagnostics.gauge("terrain.cache.pages",this.pages.size);
  }
  page(cx, cy) {
    const k = cy * this.cols + cx;
    let pg = this.pages.get(k);
    if (pg !== undefined) {
      this.pages.delete(k);
      this.pages.set(k, pg);
      if(diagnostics.enabled){diagnostics.add("terrain.page.hit");diagnostics.gauge("terrain.cache.pages",this.pages.size);}
      return pg;
    }
    if(diagnostics.enabled){
      diagnostics.add("terrain.page.miss");
      const end=diagnostics.start("terrain.page.build");
      try{pg=this.bake(cx,cy);}finally{end();}
    }else pg=this.bake(cx,cy);
    this.pages.set(k, pg);
    if (this.pages.size > 256) this.pages.delete(this.pages.keys().next().value);
    if(diagnostics.enabled)diagnostics.gauge("terrain.cache.pages",this.pages.size);
    return pg;
  }
  draw(c, x, y, w, h, detail) {
    if (detail !== this.detail) {
      this.pages.clear();
      this.detail = detail;
      if(diagnostics.enabled){diagnostics.add("terrain.cache.detailResets");diagnostics.gauge("terrain.cache.pages",0);}
    }
    const bx = round(x),
      by = round(y),
      p = this.p,
      first = max(0, floor((max(by, this.minimum) - 2) / B)),
      last = min(this.rows - 1, floor((by + h - 1) / B));
    if (last < first) return;
    for (let i = 0; i < w; ) {
      const wx = wrap(bx + i, p.width),
        col = floor(wx / B),
        offset = wx - col * B,
        step = min(B - offset, w - i, p.width - wx);
      for (let j = first; j <= last; j++) {
        const a = this.page(col, j);
        if (a) c.drawImage(a, offset, 0, step, a.height, i, j * B - by, step, a.height);
      }
      i += step;
    }
  }
  bake(cx, cy) {
    const p = this.p,
      x0 = cx * B,
      y0 = cy * B,
      w = min(B, p.width - x0),
      h = min(B, p.height - y0),
      fx = inks(),
      det = this.detail;
    const a = sheet(w, h),
      c = a.getContext("2d"),
      im = c.createImageData(w, h),
      d = im.data;
    this.builds++;
    let painted = false,
      light = null;
    const cave = this.caves;
    const bands = new Array(w);
    for (let col = 0; col < w / 16; col++) {
      const tx = cx * 4 + col,
        surf = this.top[tx] * 16,
        bd = this.bound[tx],
        biome = p.biomeMap[tx],
        lunar = biome === "REGOLITH";
      if (surf > y0 + h + 2) continue;
      for (let row = 0; row < h / 16; row++) {
        const ty = cy * 4 + row,
          t = p.tileAt(tx, ty),
          above = p.tileAt(tx, ty - 1),
          below = p.tileAt(tx, ty + 1),
          left = p.tileAt(tx - 1, ty),
          right = p.tileAt(tx + 1, ty),
          sx = col * 16,
          sy = row * 16;
        const direct = ty < cave.open[tx],
          depTile = ty - this.top[tx];
        if (!t && (depTile < 0 || (direct && depTile === 0))) continue;
        let rays = null;
        const diag = p.tileAt(tx - 1, ty - 1);
        if (!t) {
          light ||= cave.patch(cx * 4, cy * 4);
          rays = cave.corners(light, col, row);
        }
        painted = true;
        const frozenCap = t === SNOW && (biome === "ICE_WASTE" || biome === "TUNDRA");
        const matrix = frozenCap ? ICE : t;
        const contacts =
          det > 1 && (matrix === ICE || matrix === SAND || matrix === SANDSTONE || matrix === STONE);
        const strata = contacts
          ? [
              diag,
              above,
              p.tileAt(tx + 1, ty - 1),
              left,
              t,
              right,
              p.tileAt(tx - 1, ty + 1),
              below,
              p.tileAt(tx + 1, ty + 1),
            ]
          : null;
        const tex =
          t === GRASS || t === DIRT
            ? 0
            : t === SAND
              ? 2
              : t === SANDSTONE
                ? 3
                : t === ICE
                  ? 4
                  : t === AIR
                    ? 5
                    : 1;
        for (let u = 0; u < 16; u++) {
          const X = x0 + sx + u,
            idx = (X + this.ox) & (N - 1),
            offset = this.oy + round(7 * Math.sin(((2 * Math.PI * X) / p.width) * 5)),
            near = u < 8 ? this.bound[wrap(tx - 1, p.widthTiles)] : this.bound[wrap(tx + 1, p.widthTiles)],
            mix = clamp((abs(u - 7.5) - 2) / 12, 0, 0.45),
            edge = bd + (near - bd) * mix + 4 * (noise(X / 18, 4, p.seed) - 0.5),
            cover = 3 + floor(2.7 * noise(X / 11, 18, p.seed));
          const wall = !t ? (bands[sx + u] ||= cave.palette(X)) : null;
          const z = (u + 0.5) / 16,
            topRay = rays ? rays[0] + (rays[1] - rays[0]) * z : 0,
            botRay = rays ? rays[2] + (rays[3] - rays[2]) * z : 0;
          const wallX = wrap(floor((X / p.width) * max(1, round(p.width / 512)) * 512) + this.ox, 512),
            shear = round(7 * Math.sin((2 * Math.PI * wallX) / 512));
          for (let v = 0; v < 16; v++) {
            const Y = y0 + sy + v,
              i = ((sy + v) * w + sx + u) * 4,
              key = ((Y + offset) & (H - 1)) * N + idx,
              dep = Y - surf;
            let mat = matrix,
              ink = fx[tex][key],
              palet = pal[matrix] || bed;
            if (t === AIR) {
              const panel = cave.folio[((Y + this.oy + shear) & 255) * 512 + wallX];
              const penetration = topRay + ((botRay - topRay) * (v + 0.5)) / 16;
              let tone = det === 1 ? 1 + (panel >> 1) : panel;
              // Sombra proyectada por la visera de roca y un segundo plano en el canto que mira a la luz.
              if (above) {
                const reach = 5 + fx[5][key] + round(2 * z);
                tone -= v < 2 ? 4 : v < reach ? 3 : v < reach + 4 ? 1 : 0;
              } else if (diag && u < 7 && v < 9 && u + v < 11) tone -= 2;
              if (left && u < 3 && (!above || v > 3)) tone -= u === 0 ? 2 : 1;
              if (right && u >= 14) tone--;
              if (below && v > 13) tone--;
              palet = wall;
              ink = clamp(tone + round(penetration * 0.62), 0, 9);
              if (direct && dep < 56) d[i + 3] = clamp(round(((dep - 15) * 255) / 40), 0, 255);
            } else {
              if (
                det > 1 &&
                biome !== "ICE_WASTE" &&
                biome !== "HOT_WASTE" &&
                !lunar &&
                (t === GRASS || t === DIRT || t === STONE) &&
                abs(Y - bd) < 9 &&
                abs(Y - edge) < 10
              ) {
                mat = Y < edge ? DIRT : STONE;
                ink = fx[mat === DIRT ? 0 : 1][key];
                palet = pal[mat];
              }
              if (contacts) {
                const c = floor((u + fx[6][key] - 6) / 16),
                  r = floor((v + fx[7][key] - 6) / 16);
                if (c || r) {
                  let other = strata[(r + 1) * 3 + c + 1];
                  if (other === SNOW && (biome === "ICE_WASTE" || biome === "TUNDRA")) other = ICE;
                  if (
                    other !== matrix &&
                    (other === ICE || other === SAND || other === SANDSTONE || other === STONE)
                  ) {
                    mat = other;
                    palet = pal[other];
                    ink = fx[other === ICE ? 4 : other === SAND ? 2 : other === SANDSTONE ? 3 : 1][key];
                  }
                }
              }
              if (mat === STONE && lunar) palet = dust;
              if (t === GRASS || t === DIRT) {
                if (dep < 8) ink = max(0, ink - 2);
                if (abs(Y - edge) < 1.7) ink = max(0, ink - 1);
              }
              if (!above && t === GRASS && v < cover) {
                palet = turf;
                ink = v === 0 ? 4 : v === 1 ? 3 : v === cover - 1 ? 0 : 2;
              } else if (!above && t === SNOW && v < cover + 3) {
                palet = snow;
                ink = clamp(3 + (v < 2 ? 2 : 0) + (ink > 3 ? 1 : 0) - (v >= cover ? 1 : 0), 0, 6);
              } else if (!above && v === 0) {
                ink = min(6, ink + 2);
              } // labio superior al aire, también en un corte nuevo
              // El espesor sólo existe junto a aire real, no alrededor de cada celda del muro.
              if (dep >= 16 && det > 1) {
                const rag = fx[5][key];
                if (!above && v > 0 && v <= 1 + (rag > 1 ? 1 : 0)) ink = min(6, ink + 1);
                if (!below && v >= 13 + (rag & 1)) ink = max(0, ink - 1);
                if (!left && u === 1 && rag > 1 && v < 14) ink = min(6, ink + 1);
              }
              if ((u === 15 && !right) || (v === 15 && !below)) ink = max(0, ink - 2);
              else if (u === 0 && !left) ink = min(6, ink + 1);
            }
            const co = palet[ink];
            d[i] = co[0];
            d[i + 1] = co[1];
            d[i + 2] = co[2];
            if (t || !direct || dep >= 56) d[i + 3] = 255;
          }
        }
      }
    }
    if (!painted) return null;
    c.putImageData(im, 0, 0);
    for (let y = 0; y < h / 16; y++)
      for (let x = 0; x < w / 16; x++) {
        let tx = cx * 4 + x,
          ty = cy * 4 + y,
          t = p.tileAt(tx, ty);
        if (t) inclusions(c, tx, ty, t, x * 16, y * 16, p.seed, det);
        if (t === GRASS && det > 1 && !p.tileAt(tx, ty - 1)) {
          let r = rnd((tx * 7487) ^ p.seed);
          for (let b = 0; b < 4; b++) {
            const xx = x * 16 + b * 4 + floor(r() * 2);
            R(c, xx, y * 16, 1 + floor(r() * 2), 1, r() > 0.5 ? "#b3ab66" : "#718349");
            if (r() > 0.6) L(c, xx, y * 16 + 4, xx + 1, y * 16 + 6, "#746346");
          }
        }
      }
    return a;
  }
}
/** El tamaño de una fisura nunca manda sobre el tiempo de rotura. */
export function quarryMark(c, X, Y, near, progress, tx, ty) {
  const tone = near ? "#d9ead3" : "#93a1ac";
  for (const [a, b, k, j] of [
    [0, 0, 1, 1],
    [15, 0, -1, 1],
    [0, 15, 1, -1],
    [15, 15, -1, -1],
  ]) {
    L(c, X + a, Y + b + j, X + a + k * 3, Y + b + j, "#465952");
    L(c, X + a + k, Y + b, X + a + k, Y + b + j * 3, "#465952");
    L(c, X + a, Y + b, X + a + k * 3, Y + b, tone);
    L(c, X + a, Y + b, X + a, Y + b + j * 3, tone);
  }
  if (near && progress > 0.08) {
    let flip = (tx ^ ty) & 1 ? -1 : 1,
      u = (n) => X + 7 + n * flip;
    const segs = [
      [0, 8, 2, 7],
      [2, 7, 1, 5],
      [1, 5, 4, 3],
      [0, 8, -2, 11],
      [-2, 11, -5, 12],
      [1, 7, 5, 9],
      [5, 9, 6, 11],
    ];
    for (let i = 0; i < min(7, Math.ceil(progress * 7)); i++) {
      let [a, b, d, e] = segs[i];
      L(c, u(a), Y + b, u(d), Y + e, "#354345");
      if (i === 1 || i === 3) R(c, u(d) + 1, Y + e, 1, 1, "#c4b691");
    }
  }
}

/** Colores muestreados de la tinta geológica actual; los fragmentos de rotura
 * salen de la paleta de ese mismo bloque, no de un sprite de reemplazo. */
export function tileBreakColors(tile, accent = null) {
  const colors = pal[tile] || rock;
  const hex = (rgb) => "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const out = [colors[1], colors[3], colors[5]].filter(Boolean).map(hex);
  if (accent && !out.includes(accent)) out.push(accent);
  return out;
}
