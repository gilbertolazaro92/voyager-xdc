/** Cinturones de horizonte a píxel entero. Cada fondo cierra sobre sí mismo: al cruzar
 * la coordenada cero no hay salto de dibujo ni de fase del parallax. */
import { P, L, O, R, sheet, hash, rnd } from "./land_ink.js";
import { wrap, clamp } from "./util.js";
const { floor, round, min, max, sin, PI } = Math,
  TAU = 2 * PI,
  A = 108,
  H = 160;
// Lejanía, vertiente, labio iluminado; luego el plano medio y el próximo.
const palettes = {
  meadow: ["#9cbcc8", "#89acbd", "#aac5cb", "#84a2a7", "#759394", "#8ca89d", "#799589", "#627f74", "#97a385"],
  woods: ["#92b1b6", "#819fa8", "#a7bfc1", "#718f8a", "#64827e", "#8ba491", "#607c68", "#526d5d", "#839374"],
  dunes: ["#d5b78d", "#bfa081", "#e4cba3", "#c5a27c", "#b28c69", "#d6b48a", "#ae8965", "#93745b", "#cdab78"],
  mesa: ["#c69d88", "#b18779", "#d4b09a", "#ac826d", "#936d61", "#bd9478", "#957255", "#795c4d", "#b08e68"],
  taiga: ["#b2c7d4", "#94aebf", "#d1dcd9", "#8ca7b1", "#78969c", "#b2c1bc", "#778e89", "#677f7e", "#9daea0"],
  glacier: [
    "#b7cbd9",
    "#9aafc3",
    "#d4e1e4",
    "#99b2c1",
    "#839cad",
    "#bdced4",
    "#829ba9",
    "#6a8595",
    "#aec1c6",
  ],
  regolith: [
    "#b2a9aa",
    "#9a939d",
    "#c4bdba",
    "#a0979b",
    "#867d88",
    "#b7ada8",
    "#898186",
    "#6e6976",
    "#aaa09c",
  ],
  regHot: ["#c4a18b", "#ac8b82", "#cfb7a0", "#a78979", "#917368", "#b49a86", "#937a68", "#79625a", "#b0997c"],
  regIce: ["#acbac9", "#95a5b5", "#c6d2d9", "#97a5b0", "#828d9b", "#adbbc6", "#7f8c99", "#687583", "#a3b1b9"],
};
export function vistaFamily(biome, moon, type) {
  if (moon) return type === "scorched" ? "regHot" : type === "frozen" ? "regIce" : "regolith";
  return (
    {
      PRAIRIE: "meadow",
      TEMPLATE: "woods",
      DESERT: "dunes",
      TUNDRA: "taiga",
      HOT_WASTE: "mesa",
      ICE_WASTE: "glacier",
      REGOLITH: "regolith",
      BARREN: "regolith",
      VOLCANIC: "mesa",
      CRYSTAL: "glacier",
    }[biome] || "meadow"
  );
}
function continuous(x, w, n, s) {
  let a = (x * n) / w,
    i = floor(a),
    t = a - i;
  t = t * t * (3 - 2 * t);
  return hash(wrap(i, n), 0, s) * (1 - t) + hash(wrap(i + 1, n), 0, s) * t;
}
function paintStrip(w, f, l, seed) {
  const img = sheet(w, H),
    c = img.getContext("2d"),
    colors = palettes[f],
    base = colors[l * 3],
    shade = colors[l * 3 + 1],
    lit = colors[l * 3 + 2],
    s = (seed + 251 * l) | 0;
  const lunar = f.startsWith("reg"),
    cold = f === "taiga" || f === "glacier",
    green = f === "woods" || f === "meadow",
    dune = f === "dunes",
    mesa = f === "mesa";
  const n = (x, freq, tag) => continuous(x, w, max(2, round(w / freq)), s + tag),
    yBase = [A - 26, A - 19, A - 8][l];
  const profile = (x) =>
    yBase - [12, 13, 9][l] * n(x, 94, 19) - [5, 8, 4][l] * n(x, 42, 59) - [2, 2, 1][l] * n(x, 12, 291);
  function fill(fn, col) {
    c.fillStyle = col;
    for (let x = 0; x < w; x++) {
      let y = round(fn(x));
      c.fillRect(x, y, 1, H - y);
    }
  }
  function scatter(span, tag, draw) {
    const count = max(2, round(w / span)),
      cw = w / count;
    for (let j = -2; j <= count + 1; j++) {
      const r = rnd((Math.imul(wrap(j, count), 85669) ^ Math.imul(s + tag, 52711)) | 0);
      let x = (j + 0.2 + 0.6 * r()) * cw;
      draw(x, r, cw);
    }
  }
  fill(profile, base);
  if ((green && l === 0) || cold || mesa || lunar) {
    scatter(mesa ? (l ? 73 : 120) : lunar ? 100 : green ? 130 : 105, l * 109 + 47, (x, r, cell) => {
      const foot = profile(x) + 5,
        span = cell * (0.57 + r() * 0.42),
        high =
          (lunar ? [13, 9, 5] : mesa ? [43, 25, 9] : cold ? [50, 26, 10] : [54, 19, 7])[l] *
          (0.46 + 0.55 * r()),
        Y = foot - high;
      if (mesa) {
        const sl = x - span * (0.41 + 0.18 * r()),
          sr = x + span * (0.12 + 0.28 * r()),
          level = Y + 1 + round(r() * 2);
        const pts = [
          [x - span, foot + 2],
          [sl - span * 0.12, foot - high * 0.34],
          [sl - span * 0.06, foot - high * 0.36],
          [sl, Y + 3],
          [sl + 2, Y],
          [sr, Y],
          [sr + 1, level + 4],
          [sr + span * 0.14, level + 7],
          [sr + span * 0.18, foot - high * 0.28],
          [x + span, foot + 4],
        ];
        P(c, pts, base);
        P(
          c,
          [
            [sr - span * 0.23, Y + 1],
            [sr, Y],
            [sr + 1, level + 4],
            ...pts.slice(7),
            [x + span * 0.31, foot + 4],
          ],
          shade,
        );
        L(c, sl + 2, Y, sr - 2, Y, lit);
        for (let j = 0; j < 3; j++) {
          let yy = Y + 4 + j * 3;
          if (yy > foot) break;
          L(c, sl, yy, sl + span * (0.16 + 0.25 * r()), yy, lit);
        }
      } else if (lunar) {
        // Circo hundido delante de la cresta: su labio no es una pared jugable.
        let v = x - span * 0.08;
        P(
          c,
          [
            [x - span, foot],
            [x - span * 0.68, foot - high * 0.42],
            [x - span * 0.4, Y + 1],
            [x - span * 0.24, Y],
            [v, foot - high * 0.34],
            [x + span * 0.25, foot - high * 0.22],
            [x + span * 0.48, Y + 2],
            [x + span * 0.63, Y + 3],
            [x + span, foot + 2],
          ],
          base,
        );
        P(
          c,
          [
            [x - span * 0.24, Y],
            [v, foot - high * 0.34],
            [x + span * 0.25, foot - high * 0.22],
            [x + span * 0.46, Y + 4],
            [x + span * 0.26, foot],
            [x - span * 0.17, foot - 1],
          ],
          shade,
        );
        L(c, x - span * 0.48, Y + 3, x - span * 0.27, Y, lit);
      } else {
        const peak = x + (r() - 0.5) * span * 0.24,
          Y1 = Y + r() * 3,
          ledge = peak + span * (0.17 + 0.1 * r());
        P(
          c,
          [
            [x - span, foot + 2],
            [x - span * 0.71, foot - high * 0.24],
            [x - span * 0.49, foot - high * 0.32],
            [peak - span * 0.19, Y + high * 0.17],
            [peak, Y],
            [peak + 3, Y1],
            [ledge, Y + high * 0.32],
            [ledge + span * 0.1, Y + high * 0.35],
            [x + span, foot + 2],
          ],
          base,
        );
        P(
          c,
          [
            [peak, Y],
            [peak + 3, Y1],
            [ledge, Y + high * 0.32],
            [ledge + span * 0.1, Y + high * 0.35],
            [x + span, foot + 2],
            [x + span * 0.4, foot],
            [peak + span * 0.12, foot - high * 0.53],
            [peak + span * 0.16, Y + high * 0.32],
          ],
          shade,
        );
        P(
          c,
          [
            [peak - 1, Y],
            [peak - span * 0.18, Y + high * 0.16],
            [peak - span * 0.49, foot - high * 0.34],
            [peak - span * 0.29, foot - high * 0.49],
            [peak - span * 0.16, Y + high * 0.24],
          ],
          lit,
        );
        if (green || cold) {
          // Terrazas a sotavento: planos cortos sin perfilar toda la cumbre.
          for (let k = 0; k < 3; k++) {
            const u = 0.15 + 0.12 * k + r() * 0.08,
              xx = peak + span * u,
              yy = Y + high * (u + 0.17 + r() * 0.07),
              z = span * (0.08 + 0.1 * r());
            P(
              c,
              [
                [xx, yy],
                [xx + z * 0.35, yy + 1],
                [xx + z, yy + z * 0.38],
                [xx + z * 0.39, yy + z * 0.26],
              ],
              cold ? base : "#93b4bf",
            );
          }
        }
        if (cold) {
          P(
            c,
            [
              [peak, Y],
              [ledge, Y + high * 0.32],
              [peak + span * 0.11, Y + high * 0.25],
              [peak + span * 0.03, Y + high * 0.42],
              [peak - span * 0.05, Y + high * 0.16],
              [peak - span * 0.14, Y + high * 0.28],
              [peak - span * 0.2, Y + high * 0.25],
            ],
            lit,
          );
        }
      }
    });
  }
  if (dune || (mesa && l === 2)) {
    const crest = (x) => profile(x) - [15, 12, 8][l] * n(x, 130, 351) - 7 * n(x, 57, 761);
    fill(crest, lit);
    fill((x) => crest(x) + 1 + 9 * n(x, 73, 305), base);
    scatter(65, 51, (x, r, cell) => {
      const y = crest(x) + 3,
        dx = cell * (0.35 + 0.34 * r());
      P(
        c,
        [
          [x, y],
          [x + dx * 0.35, y - 1],
          [x + dx, y + 2],
          [x + dx * 0.52, y + 2],
          [x + dx * 0.28, y + 1],
        ],
        shade,
      );
    });
  }
  if (l > 0 && (green || f === "taiga")) {
    const dense = f === "woods",
      taiga = f === "taiga",
      soil = (x) => profile(x) + 2;
    scatter(dense ? 4.5 : 5.9, 81, (x, r, cell) => {
      const mass = n(x, 67, 211);
      if (mass < (dense ? 0.16 : 0.4) || r() > (dense ? 0.97 : 0.78)) return;
      const y = soil(x),
        hi = (2 + r() * (dense ? 9 : 6)) * (0.42 + mass),
        rad = hi * (0.55 + 0.3 * r());
      if (taiga) {
        P(
          c,
          [
            [x - rad * 0.75, y],
            [x - rad * 0.4, y - hi * 0.35],
            [x - rad * 0.58, y - hi * 0.34],
            [x, y - hi * 1.85],
            [x + rad * 0.49, y - hi * 0.52],
            [x + rad * 0.32, y - hi * 0.54],
            [x + rad * 0.7, y],
          ],
          shade,
        );
      } else {
        R(c, x, y - hi, 1, hi + 1, shade);
        for (let j = 0; j < 3; j++)
          O(
            c,
            x + (j - 1) * rad * 0.65,
            y - hi * (0.72 + r() * 0.46),
            max(1, rad * 0.69),
            max(1, hi * 0.6),
            shade,
          );
        if (l === 2 && r() > 0.65) R(c, x - rad, y - hi * 1.55, 2, 1, base);
      }
    });
    if (l === 2) {
      const meadow = (x) => soil(x) + 4 + 8 * n(x, 52, 303);
      fill(meadow, lit);
      fill((x) => meadow(x) + 8 + 6 * n(x, 78, 145), base);
    }
  }
  if (l === 2) {
    scatter(lunar ? 34 : cold ? 29 : 19, 93, (x, r, cell) => {
      const y = profile(x) + 5 + r() * 24,
        dx = cell * (0.2 + 0.6 * r());
      if (lunar) {
        const ry = max(1, dx * 0.12);
        O(c, x, y, dx * 0.7, ry + 1, lit);
        O(c, x, y - 1, dx * 0.71, ry, shade);
        R(c, x - dx * 0.49, y - ry, dx * 0.39, 1, base);
      } else if (cold) {
        P(
          c,
          [
            [x, y],
            [x + dx * 0.4, y - 3],
            [x + dx, y - 4],
            [x + dx * 0.63, y],
            [x + 2, y + 1],
          ],
          lit,
        );
        L(c, x + dx * 0.3, y + 1, x + dx * 0.7, y - 1, shade);
      } else {
        P(
          c,
          [
            [x, y],
            [x + dx * 0.4, y - 1 - r() * 2],
            [x + dx, y - 1],
            [x + dx * 0.4, y + 1],
          ],
          r() > 0.5 ? lit : shade,
        );
      }
    });
    fill((x) => profile(x) + 30 + n(x, 64, 196) * 9, shade);
  }
  return { img, bottom: l === 2 ? shade : base };
}
export class Panorama {
  constructor(p, moon) {
    this.p = p;
    this.moon = moon;
    this.cache = new Map();
    this.layersBuilt = 0;
    this.buffers = [];
    this.bufferContexts = [];
  }
  band(f, l) {
    const key = f + ":" + l;
    let b = this.cache.get(key);
    if (b) return b;
    const ideal = this.p.width * [0.16, 0.31, 0.47][l],
      cycles = max(1, round(ideal / 720)),
      w = max(146, round(ideal / cycles));
    b = { ...paintStrip(w, f, l, this.p.seed), cycles };
    this.cache.set(key, b);
    this.layersBuilt++;
    if (this.cache.size > 15) this.cache.delete(this.cache.keys().next().value);
    return b;
  }
  buffer(i, w, h) {
    let a=this.buffers[i];
    if(!a){a=this.buffers[i]=sheet(w,h);this.bufferContexts[i]=a.getContext("2d");}
    if(a.width!==w||a.height!==h){a.width=w;a.height=h;}
    const c=this.bufferContexts[i];
    c.clearRect(0,0,w,h);
    return c;
  }
  family(c, f, x, horizon, w, h, layers) {
    const y = round(horizon - A);
    for (let l = 3 - layers; l < 3; l++) {
      const b = this.band(f, l),
        a = b.img,
        dx = round((wrap(x, this.p.width) / this.p.width) * b.cycles * a.width) % a.width;
      for (let i = -dx; i < w; i += a.width) c.drawImage(a, i, y);
      if (y + H < h) {
        c.fillStyle = b.bottom;
        c.fillRect(0, y + H, w, h - y - H);
      }
    }
  }
  draw(c, x, horizon, alt, m, w, h, layers = 3) {
    const fade = clamp(1 - alt / 1400, 0, 1);
    if (fade <= 0.002 || !layers) return;
    const id = (b) => vistaFamily(b, this.moon, this.p.type),
      a = id(m?.a || m),
      b = id(m?.b || m),
      t = a === b ? 0 : clamp(m?.t || 0, 0, 1),
      hor = clamp(horizon ?? h * 0.62, -30, h + 16);
    if (!t && fade === 1) {
      this.family(c, a, x, hor, w, h, layers);
      return;
    }
    const mix = this.buffer(0, w, h);
    this.family(mix, a, x, hor, w, h, layers);
    if (t > 0) {
      let sec = this.buffer(1, w, h);
      this.family(sec, b, x, hor, w, h, layers);
      mix.save();
      mix.globalCompositeOperation = "destination-in";
      mix.fillStyle = "rgba(0,0,0," + (1 - t) + ")";
      mix.fillRect(0, 0, w, h);
      mix.globalCompositeOperation = "lighter";
      mix.globalAlpha = t;
      mix.drawImage(sec.canvas, 0, 0);
      mix.restore();
    }
    c.save();
    c.globalAlpha *= fade;
    c.drawImage(mix.canvas, 0, 0);
    c.restore();
  }
}
