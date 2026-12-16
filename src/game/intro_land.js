/** Cuatro decorados en perspectiva, no cuatro partidas. Horizontes, especies,
 * R-1, EVA, N-01 y antena usan los mismos dibujantes que el mundo. Se anima
 * por tiempo absoluto para poder pausar y reanudar en un compás cualquiera. */
import { Panorama } from "./land_horizon.js";
import { P, L, O, R, rnd } from "./land_ink.js";
import { plantShape } from "./land_flora.js";
import { velaria } from "./prairie_art.js";
import { wheelArt } from "./wheel_art.js";
import { SpriteEVA } from "./eva_model.js";
import { fieldHabArt } from "./supply_art.js";
import { station } from "./selene_art.js";
import { drawBody } from "./celestial.js";
import { makeCanvas } from "./assets.js";
import { clamp, wrap } from "./util.js";
import { BEACON_BEAT } from "./intro_score.js";
const H = 224,
  { round, sin, cos, abs } = Math;
export function ease(a, b, x) {
  let t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
const grades = [
  [
    "meadow",
    "#293b56",
    "#b88889",
    "#f4c99c",
    "#667e73",
    "#596f60",
    "#455e52",
    "#89996d",
    "#beb284",
    "#334b43",
    "#d3b391",
  ],
  [
    "mesa",
    "#352e46",
    "#aa6664",
    "#efa475",
    "#ae705a",
    "#945a4c",
    "#693f41",
    "#c98764",
    "#e9aa77",
    "#51353d",
    "#d19475",
  ],
  [
    "taiga",
    "#1d3852",
    "#789ca5",
    "#d7d7c8",
    "#b9ccca",
    "#98b1b6",
    "#749099",
    "#d4e2d9",
    "#ebede0",
    "#526c7c",
    "#a4bdc6",
  ],
  [
    "regolith",
    "#0c162a",
    "#25324c",
    "#515471",
    "#827c83",
    "#686572",
    "#464859",
    "#b2a2a0",
    "#d0beb0",
    "#343b50",
    "#8b91a7",
  ],
];
const starts = [0, 12, 16, 20];
const host = { kind: "planeta", seed: 178249, tint: "#b99983", rings: true, ringTilt: -0.29 };
function skyPlate(w, id) {
  const a = makeCanvas(w, H),
    c = a.getContext("2d"),
    g = grades[id],
    grad = c.createLinearGradient(0, 0, 0, 161);
  grad.addColorStop(0, g[1]);
  grad.addColorStop(0.55, g[2]);
  grad.addColorStop(1, g[3]);
  c.fillStyle = grad;
  c.fillRect(0, 0, w, H);
  const r = rnd(7980 + id);
  if (id === 3) {
    // nube lejana, irregular, con estrellas puntuales y polvo violeta
    for (let i = 0; i < w * 7; i++) {
      const x = r() * w,
        y = 116 - x * 0.2 + sin(x * 0.014) * 9 + (r() + r() + r() - 1.5) * 34;
      c.globalAlpha = 0.08 + r() * 0.11;
      R(c, x, y, 1 + (r() > 0.92), 1, "#baa4bf");
    }
  }
  for (let i = 0; i < w * (id === 3 ? 0.65 : 0.16); i++) {
    const x = r() * w,
      y = r() * (id === 3 ? 147 : 78),
      z = r();
    c.globalAlpha = (id === 3 ? 0.45 : 0.18) + z * 0.48;
    R(c, x, y, z > 0.97 ? 2 : 1, 1, z > 0.67 ? "#fff1d1" : "#b5d1d9");
    if (z > 0.985) {
      R(c, x + 1, y - 1, 1, 3, "#ece7d4");
      R(c, x - 1, y, 4, 1, "#ece7d4");
    }
  }
  c.globalAlpha = 1;
  return a;
}
function ground(x, id) {
  return round(170 + 9 * sin(x * 0.009 + id * 1.3) + 4 * sin(x * 0.024 + id) + 1.5 * sin(x * 0.071));
}
function terrain(w, id) {
  const a = makeCanvas(w + 180, H),
    c = a.getContext("2d"),
    g = grades[id],
    r = rnd(11831 + id * 523),
    W = a.width;
  for (let x = 0; x < W; x++) {
    let y = ground(x, id);
    R(c, x, y, 1, H - y, g[4]);
    for (let j = 1; j <= 4; j++) {
      const z = y + 5 + j * 8 + 4 * sin(x * 0.015 + j * 1.8) + 2 * sin(x * 0.047 + j);
      R(c, x, z, 1, H - z, [g[5], g[4], g[5], g[6]][j - 1]);
    }
    R(c, x, y, 1, 1, id === 3 ? g[7] : id === 2 ? g[8] : g[7]);
  }
  for (let i = 0; i < W * 2; i++) {
    const x = r() * W,
      depth = r() ** 1.7,
      yt = ground(x, id) + depth * 65;
    if (yt >= H) continue;
    const f = r();
    c.globalAlpha = 0.22 + 0.44 * depth;
    R(c, x, yt, 1 + r() * depth * (id === 2 ? 12 : 7), 1, f < 0.52 ? g[8] : g[9]);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < W / (id === 0 ? 6 : 11); i++) {
    const x = r() * W,
      depth = r(),
      y = ground(x, id) + depth ** 1.4 * 68,
      sz = 0.45 + depth * 1.8;
    if (id === 0) {
      for (let j = 0; j < 4; j++) {
        const z = 3 + r() * 3;
        L(c, x + j * 1.5, y, x + j * 2 - 2 + r() * 2, y - z * sz, g[j % 2 ? 7 : 6]);
      }
      if (i % 7 === 0) R(c, x + 1, y - 3 * sz, 2, 1, g[8]);
    } else if (id === 3) {
      let rx = 2 + sz * r() * 5,
        ry = Math.max(1, rx * 0.23);
      O(c, x, y, rx + 1, ry + 1, g[7]);
      O(c, x - 1, y - 1, rx, ry, g[5]);
      L(c, x - rx + 1, y - 1, x - 1, y - ry, g[6]);
    } else if (id === 1 || r() > 0.5) {
      let k = 1 + sz * r() * 2.4;
      P(
        c,
        [
          [x - k * 2, y],
          [x - k * 0.8, y - k],
          [x + k * 0.5, y - k * 1.3],
          [x + k * 1.8, y - 0.6],
          [x + k, y + 1],
        ],
        g[6],
      );
      L(c, x - k, y - k + 1, x + k * 0.5, y - k, g[7]);
    }
  }
  return a;
}
function cloudStrip(c, w, id, t) {
  const r = rnd(192 + id * 71),
    g = grades[id];
  for (let i = 0; i < 12; i++) {
    const x = wrap(r() * (w + 140) - t * (1 + r() * 2), w + 140) - 70,
      y = 22 + r() * 76,
      len = 12 + r() * 66;
    c.globalAlpha = 0.15 + r() * 0.14;
    O(c, x, y, len, 1.4 + r() * 1.7, g[8]);
    O(c, x + len * 0.29, y - 3, len * 0.51, 1.3, g[8]);
  }
  c.globalAlpha = 1;
}
function light(c, x, y, r, opacity, col) {
  c.save();
  for (let i = 3; i > 0; i--) {
    c.globalAlpha = opacity * (4 - i) * 0.13;
    O(c, x, y, (r * i) / 3, (r * i) / 3, col);
  }
  c.restore();
}
function rootShadow(c, x, y, r) {
  c.save();
  c.globalAlpha = 0.27;
  O(c, x + 1, y + 1, r, Math.max(1, r * 0.11), "#18262c");
  c.restore();
}
function reeds(c, w, t, d) {
  const r = rnd(8085);
  for (let j = 0; j < Math.ceil(w / 7) + 18; j++) {
    let x = wrap(r() * (w + 65) - d * 1.6, w + 65) - 24,
      y = H + 3 + r() * 9,
      len = 9 + r() * 37,
      side = (r() - 0.45) * 0.56,
      wind = sin(t * 0.75 + j * 0.27) * 2,
      dx = side * len + wind;
    const ink = j % 4 ? "#324b43" : "#55644a";
    L(c, x, y, x + dx * 0.4, y - len * 0.49, ink, 2);
    L(c, x + dx * 0.4, y - len * 0.49, x + dx, y - len, ink, 1);
    if (j % 4 === 0) {
      L(c, x + dx, y - len, x + dx * 1.1 + 1, y - len - 4, "#775e47", 2);
      R(c, x + dx + 1, y - len - 4, 1, 2, "#b99864");
    }
    if (j % 3 === 0)
      P(
        c,
        [
          [x, y],
          [x - 2, y - 6],
          [x - 9 + wind, y - len * 0.55],
          [x - 4, y - len * 0.4],
        ],
        ink,
      );
  }
}
export class FilmLand {
  constructor() {
    this.plates = new Map();
    this.pano = new Panorama({ width: 4096, seed: 71205 }, false);
    this.oak = { kind: "roble", variante: 0.53, fase: 2, alto: 57 };
    this.relay = null;
    this.w = 0;
  }
  resize(nativeW, nativeH) {
    const w = Math.max(110, Math.min(1200, round((H * nativeW) / nativeH)));
    if (this.w !== w) {
      this.w = w;
      this.plates.clear();
      this.buffer = makeCanvas(w, H);
    }
  }
  plate(id) {
    if (!this.plates.has(id)) {
      const g = grades[id],
        bands = [];
      for (let k = 0; k < 3; k++) {
        const orig = this.pano.band(g[0], k),
          img = makeCanvas(orig.img.width, orig.img.height),
          c = img.getContext("2d");
        c.drawImage(orig.img, 0, 0);
        c.globalCompositeOperation = "source-atop";
        c.globalAlpha = id === 3 ? 0.45 : id === 1 ? 0.35 : id === 0 ? 0.26 : 0.14;
        c.fillStyle = id === 3 ? "#2f334f" : id === 1 ? "#a74c42" : id === 0 ? "#a78078" : "#92b6bf";
        c.fillRect(0, 0, img.width, img.height);
        bands.push({ img, col: orig.bottom });
      }
      this.plates.set(id, { sky: skyPlate(this.w, id), ground: terrain(this.w, id), bands });
    }
    return this.plates.get(id);
  }
  frame(id, t) {
    const w = this.w,
      c = this.buffer.getContext("2d"),
      p = this.plate(id),
      g = grades[id],
      u = t - starts[id],
      d = round(11 + Math.max(0, u) * (id === 0 ? 4.2 : 2.1));
    c.globalAlpha = 1;
    c.drawImage(p.sky, 0, 0);
    if (id === 3) {
      drawBody(c, host, w * 0.78 + 6 * sin(u * 0.06), 52 - u * 0.45, 26);
    } else {
      const x = w * (id === 0 ? 0.71 : id === 1 ? 0.85 : 0.65) - d * 0.08,
        y = id === 0 ? 98 - ease(0, 11, t) * 28 : id === 1 ? 65 : 63,
        r = id === 1 ? 13 : id === 0 ? 11 : 7;
      light(c, x, y, r * 2.9, id === 2 ? 0.45 : 0.78, id === 2 ? "#e4eee3" : "#ffd79a");
      O(c, x, y, r, r, id === 1 ? "#ffce8f" : id === 2 ? "#e9e9ca" : "#ffe3a5");
      O(c, x, y - 1, r - 2, r - 2, id === 2 ? "#f8f1d8" : "#ffefbb");
      cloudStrip(c, w, id, t);
    }
    // Las tres bandas se mueven a distinta velocidad. El campo cercano se desliza por delante.
    for (let k = 0; k < 3; k++) {
      const b = p.bands[k],
        img = b.img,
        y = [36, 36, 37][k] + (id === 3 ? 11 : 0),
        shift = round(49 + id * 69 + d * [0.17, 0.34, 0.62][k]) % img.width;
      for (let x = -shift; x < w; x += img.width) c.drawImage(img, x, y);
      R(c, 0, y + img.height, w, Math.max(0, H - y - img.height), b.col);
    }
    c.drawImage(p.ground, -d, 0);
    const at = (x) => ground(x + d, id);
    if (id === 0) {
      const oak = plantShape(this.oak, "PRAIRIE"),
        x = round(w * 0.85 - d * 0.3),
        y = at(x);
      c.drawImage((Math.sin(t * 0.89) > 0.65 && oak.m.wind) || oak.m.img, x - oak.x0, y - oak.y0, oak.W, oak.H);
      for (let j = 0; j < 2; j++) {
        const rise = ease(8 + j * 0.24, 10.5 + j * 0.25, t),
          v = Math.max(0, t - 8);
        let bx = x - 22 + j * 26 + rise * (12 + j * 5) + v * (j ? 5 : -4),
          by = y - oak.y0 + 12 + j * 5 - rise * (33 + j * 6) + sin(v * 1.5 + j) * rise * 4;
        velaria(
          c,
          { fold: 1 - rise, clock: t, phase: j, dir: j ? 1 : -1, mode: rise > 0.08 ? "planeo" : "posada" },
          round(bx),
          round(by),
        );
      }
      // Bancos de bruma entre planos; al llegar al yermo se mezclan con el polvo, no con un fotograma blanco.
      const mist = 0.35 + 0.65 * ease(8.5, 11.8, t),
        mr = rnd(351);
      for (let j = 0; j < 14; j++) {
        const mx = wrap(mr() * (w + 120) - t * 2.6, w + 120) - 60,
          my = 138 + mr() * 39;
        for (let k = 2; k >= 0; k--) {
          c.globalAlpha = mist * (0.025 + 0.012 * (2 - k));
          O(c, mx, my, 31 + (j % 5) * 8 + k * 7, 2 + k * 1.4, "#e8d9bb");
        }
      }
      c.globalAlpha = 1;
      const haze = 1 - ease(0, 4, t);
      c.globalAlpha = 0.32 * haze;
      R(c, 0, 0, w, H, "#19233b");
      c.globalAlpha = 1;
      reeds(c, w, t, d);
    } else if (id === 1) {
      const x = round(w * 0.79 - u * 1.4),
        y = at(x) - 16,
        ex = round(w * 0.58 + u * 1.5),
        ey = at(ex),
        ang = Math.atan2(ey - 24 - (y - 10), ex - x),
        a = -1.02 + Math.atan2(sin(ang + 1.02), cos(ang + 1.02)) * ease(0, 2.35, u);
      rootShadow(c, x, y + 16, 14);
      rootShadow(c, ex, ey, 8);
      SpriteEVA.draw(c, ex, ey, { time: t, phase: u * 4, walk: 0.22, tool: 0.55, direction: 1, scale: 0.58 });
      wheelArt(
        c,
        x,
        y,
        { facing: -1, state: u > 1.8 ? "aviso" : "patrulla", spin: u * 0.9, blink: 0 },
        cos(a),
        sin(a),
      );
      if (u > 1.8) {
        const fade = ease(1.8, 2.3, u);
        c.save();
        c.globalAlpha = 0.7 * fade;
        for (let f = 0.12; f < 0.9; f += 0.095)
          R(c, x + (ex - x) * f, y - 10 + (ey - 26 - y + 10) * f, 2, 1, "#ffb788");
        c.restore();
      }
      const r = rnd(318);
      c.save();
      for (let k = 0; k < 33; k++) {
        const x = wrap(r() * w + u * (6 + r() * 9), w),
          y = 124 + r() * 82 + sin(u + k) * 2;
        c.globalAlpha = 0.15 + 0.19 * r();
        R(c, x, y, 2 + r() * 12, 1, "#edbf91");
      }
      c.restore();
    } else if (id === 2) {
      const x = round(w * 0.78 - d * 0.28),
        y = at(x) - 8,
        ex = x - 65,
        ey = at(ex),
        f = ease(0.15, 3.2, u);
      rootShadow(c, x, y + 7, 51);
      rootShadow(c, ex, ey, 7);
      fieldHabArt(
        c,
        {
          hab: { x, y, door: at(x - 56), feet: [-41, -25, 25, 42].map((k) => at(x + k)), t: f, name: "" },
          planet: { width: 4096 },
          time: t,
        },
        0,
        0,
        w,
        H,
      );
      const pose = {
          time: t,
          phase: t * 0.6,
          tool: 1 - f * 0.4,
          walk: 0,
          crouch: 0.63 * (1 - f),
          direction: 1,
          scale: 0.59,
        },
        hand = SpriteEVA.grip(ex, ey, pose);
      SpriteEVA.draw(c, ex, ey, pose);
      R(c, hand.x, hand.y - 3, 6, 4, "#354955");
      R(c, hand.x + 1, hand.y - 3, 4, 1, f > 0.92 ? "#b7e6c7" : "#edaa74");
      if (f > 0.95) {
        light(c, x - 41, y - 37, 5, ease(2.7, 3.4, u), "#ffc67c");
        R(c, x - 44, y - 37, 6, 1, "#ffcf83");
      }
      const r = rnd(731);
      for (let j = 0; j < 67; j++) {
        const speed = 8 + r() * 13,
          x = wrap(r() * w + u * speed * 0.34 + sin(j + u * 0.37) * 2, w),
          y = wrap(r() * H + u * speed, H);
        c.globalAlpha = 0.25 + 0.46 * r();
        R(c, x, y, j % 7 === 0 ? 2 : 1, 1, "#fff5de");
      }
      c.globalAlpha = 1;
    } else {
      const x = round(w * 0.63 - d * 0.22),
        base = at(x + 40),
        s = 0.86,
        cx = x + 4,
        cy = base - 49,
        lit = ease(BEACON_BEAT, BEACON_BEAT + 0.36, t);
      if (!this.relay) this.relay = station();
      for (const k of [6, 18, 44, 79, 96]) {
        const xx = x + round(k * s);
        R(c, xx - 1, base - 10, 3, Math.max(3, at(xx) - base + 11), "#545364");
      }
      c.drawImage(this.relay, x, base - round(47 * s), round(128 * s), round(48 * s));
      L(c, cx + 4, cy + 14, cx, cy, "#aaa4aa", 2);
      R(c, cx - 2, cy - 1, 4, 3, lit > 0.3 ? "#c9f5d6" : "#565968");
      if (lit) {
        light(c, cx, cy, 9, 0.9 * lit, "#b0f4cf");
        const rad = wrap(t - BEACON_BEAT, 2.8) / 2.8;
        for (const side of [-1, 1]) {
          c.save();
          c.globalAlpha = lit * (1 - rad) * 0.75;
          for (let j = -7; j <= 7; j++) {
            const a = j * 0.075;
            R(c, cx + side * (5 + rad * 27) * cos(a), cy + (5 + rad * 27) * sin(a), 1, 1, "#b3e8d6");
          }
          c.restore();
        }
        R(c, x + 46, base - 14, 8, 2, "#f4bb7c");
      }
    }
    return this.buffer;
  }
  draw(c, w, h, t) {
    this.resize(w, h);
    let id = t < 12 ? 0 : t < 16 ? 1 : t < 20 ? 2 : 3;
    // Une dos cuadros ya opacos: la transparencia no se multiplica por cada roca, ave o estrella.
    const trans = id > 0 ? ease(starts[id], starts[id] + 1, t) : 1;
    if (trans < 1) c.drawImage(this.frame(id - 1, t), 0, 0, w, h);
    c.save();
    c.globalAlpha = trans;
    c.drawImage(this.frame(id, t), 0, 0, w, h);
    c.restore();
  }
}
