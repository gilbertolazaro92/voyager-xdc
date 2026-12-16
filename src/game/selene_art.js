/** Instalaciones originales del Hangar. Conversión a objetos del mundo de Voyager. */
import { SpriteEVA } from "./eva_model.js";
import { makeCanvas, drawText } from "./assets.js";
import { wrapDelta, clamp } from "./util.js";
import { TILE } from "./world.js";
const { poly: P, line: L, oval: E, pixel: R } = SpriteEVA;
const MODULES = [
  [0, 10, [4], 35],
  [10, 36, [17, 40], 36],
  [46, 34, [51, 73], 41],
  [80, 48, [88, 104], 37],
];
export function station() {
  const im = makeCanvas(128, 48),
    c = im.getContext("2d"),
    s1 = "#515568",
    s2 = "#73748a",
    hi = "#b5aaba",
    mid = "#8e8a9b",
    ink = "#41495e",
    lit = "#8c8e95";
  // Las bases de apoyo se dibujan sobre el terreno real.
  // Conducto y esclusa baja.
  R(c, 7, 34, 67, 5, s1);
  R(c, 6, 34, 65, 1, hi);
  for (let i = 11; i < 68; i += 6) R(c, i, 34, 1, 6, ink);
  R(c, 20, 34, 3, 7, ink);
  R(c, 43, 34, 2, 7, ink);
  P(
    c,
    [
      [10, 30],
      [12, 24],
      [17, 20],
      [23, 17],
      [33, 17],
      [40, 20],
      [45, 25],
      [48, 31],
      [48, 36],
      [10, 36],
    ],
    s1,
  );
  P(
    c,
    [
      [11, 29],
      [13, 24],
      [18, 20],
      [24, 18],
      [32, 18],
      [39, 21],
      [42, 24],
      [44, 29],
    ],
    mid,
  );
  P(
    c,
    [
      [13, 27],
      [16, 23],
      [20, 20],
      [25, 18],
      [29, 18],
      [23, 21],
      [20, 26],
    ],
    hi,
  );
  R(c, 10, 29, 38, 2, ink);
  R(c, 12, 32, 33, 2, s2);
  L(c, 26, 19, 19, 28, s1);
  L(c, 32, 19, 36, 28, s1);
  R(c, 24, 25, 7, 2, ink);
  R(c, 25, 25, 4, 1, "#a7c1c2");
  // Hábitat presurizado con costillas exteriores y panel de identificación.
  P(
    c,
    [
      [46, 19],
      [51, 15],
      [73, 15],
      [79, 20],
      [80, 34],
      [76, 37],
      [47, 37],
    ],
    ink,
  );
  P(
    c,
    [
      [47, 21],
      [52, 17],
      [71, 17],
      [75, 20],
      [76, 34],
      [48, 34],
    ],
    mid,
  );
  R(c, 50, 18, 21, 2, hi);
  R(c, 48, 21, 27, 7, s2);
  R(c, 49, 29, 26, 4, hi);
  for (const x of [49, 57, 68, 74]) {
    R(c, x, 19, 2, 16, s1);
    R(c, x, 19, 1, 15, mid);
  }
  R(c, 59, 23, 7, 4, ink);
  R(c, 60, 24, 4, 1, lit);
  R(c, 50, 36, 3, 5, ink);
  R(c, 73, 36, 3, 5, ink);
  R(c, 50, 13, 12, 3, s2);
  R(c, 53, 10, 2, 4, hi);
  R(c, 53, 9, 3, 1, lit);
  // Ventanas, peldaños y un mástil de radio sobre la esclusa.
  R(c, 24, 23, 8, 4, s1);
  R(c, 25, 23, 6, 2, "#89999d");
  R(c, 27, 23, 1, 3, "#767b8a");
  R(c, 13, 33, 7, 1, "#bb927f");
  R(c, 35, 32, 5, 1, "#b8a59c");
  R(c, 47, 20, 1, 13, "#c8b9b5");
  R(c, 73, 26, 5, 2, "#bb927f");
  R(c, 61, 24, 1, 2, "#8f969b");
  R(c, 55, 7, 1, 8, ink);
  R(c, 53, 8, 7, 1, mid);
  R(c, 55, 5, 2, 2, lit);
  R(c, 62, 13, 5, 1, ink);
  for (let i = 0; i < 4; i++) R(c, 72, 28 + i * 2, 3, 1, s1);
  // Paneles solares: una retícula de células y dos soportes.
  L(c, 90, 29, 88, 38, s1, 2);
  L(c, 105, 27, 104, 37, s1, 2);
  P(
    c,
    [
      [80, 23],
      [109, 20],
      [116, 27],
      [88, 31],
    ],
    ink,
  );
  P(
    c,
    [
      [81, 24],
      [108, 21],
      [113, 26],
      [88, 29],
    ],
    "#636f8b",
  );
  for (let i = 0; i < 6; i++)
    L(c, 83 + i * 5, 23 - Math.round(i * 0.5), 88 + i * 5, 29 - Math.round(i * 0.55), s1);
  L(c, 82, 23, 108, 20, "#b2a8b2");
  L(c, 84, 26, 111, 23, "#8c93a8");
  // Mástil parabólico y cable de bajada.
  L(c, 4, 17, 4, 36, s1, 2);
  L(c, 4, 25, 0, 35, s1);
  P(
    c,
    [
      [0, 9],
      [3, 10],
      [11, 16],
      [8, 18],
      [4, 17],
      [1, 14],
    ],
    hi,
  );
  L(c, 2, 10, 9, 15, s1);
  L(c, 5, 13, 8, 8, s2);
  R(c, 8, 7, 2, 2, lit);
  return im;
}
function drawFlag(c, x, y, t) {
  x = Math.round(x);
  y = Math.round(y);
  E(c, x + 5, y + 1, 11, 1, "#5b596e");
  R(c, x - 1, y - 26, 2, 26, "#434b5e");
  R(c, x - 1, y - 26, 1, 25, "#c2b1a4");
  P(
    c,
    [
      [x + 1, y - 25],
      [x + 13, y - 25],
      [x + 13, y - 18],
      [x + 8, y - 19],
      [x + 1, y - 18],
    ],
    "#be785d",
  );
  P(
    c,
    [
      [x + 1, y - 25],
      [x + 10, y - 25],
      [x + 8, y - 23],
      [x + 1, y - 22],
    ],
    "#e6a478",
  );
  R(c, x + 3, y - 23, 3, 2, "#f8d2a2");
  R(c, x + 1, y - 26, 13, 1, "#d9af8c");
  R(c, x - 2, y - 27, 3, 2, "#bfa280");
  R(c, x - 3, y - 1, 6, 2, "#57576b");
}

function pad(c, x, y, online) {
  if (x < -145 || x > c.canvas.width + 145) return;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  P(
    c,
    [
      [-123, -5],
      [-109, -10],
      [104, -10],
      [126, -6],
      [132, 5],
      [116, 11],
      [-110, 11],
      [-130, 6],
    ],
    "#515369",
  );
  P(
    c,
    [
      [-124, -5],
      [-107, -9],
      [103, -9],
      [125, -5],
      [128, 3],
      [115, 8],
      [-109, 8],
      [-127, 4],
    ],
    "#878496",
  );
  P(
    c,
    [
      [-115, -4],
      [-101, -7],
      [100, -7],
      [117, -4],
      [119, 2],
      [109, 5],
      [-105, 5],
      [-118, 2],
    ],
    "#747486",
  );
  L(c, -108, 8, 114, 8, "#ada3ae");
  for (const sign of [-1, 1]) {
    L(c, sign * 109, -4, sign * 116, 0, "#c29478", 2);
    L(c, sign * 116, 0, sign * 108, 4, "#c29478");
    for (let i = 0; i < 3; i++) L(c, sign * (93 + i * 4), 4, sign * (96 + i * 4), 2, "#d9af84");
    R(c, sign * 119 - 2, 3, 4, 1, online ? "#9df3d5" : "#686a76");
  }
  for (let i = -2; i <= 2; i++) L(c, i * 39, 5, i * 39 + 3, -6, "#63677b");
  L(c, -74, 2, 65, 2, "#a09aab");
  c.restore();
}

let HAB = null;
const PADS = [];
function padSheet(on) {
  const i = Number(on);
  if (!PADS[i]) {
    const img = makeCanvas(270, 30);
    pad(img.getContext("2d"), 135, 14, on);
    PADS[i] = img;
  }
  return PADS[i];
}
function glow(c, x, y, color, strength) {
  c.save();
  c.fillStyle = color;
  for (const [r, a] of [
    [9, 0.08],
    [6, 0.14],
    [3, 0.34],
  ]) {
    c.globalAlpha = a * strength;
    c.fillRect(x - r, y - 1, 2 * r + 1, 3);
    c.fillRect(x - 1, y - r, 3, 2 * r + 1);
  }
  c.globalAlpha = 0.94;
  c.fillRect(x - 1, y - 1, 3, 2);
  c.restore();
}
/** Imagen opaca sólo donde hay metal. La plataforma sigue la superficie columna a columna. */
export function drawOutpost(c, o, camX, camY, w, h, t, night) {
  const p = o.p,
    X = (wx) => Math.round(wrapDelta(camX, wx, p.width)),
    Y = (wx) => Math.round(p.surfaceAt(wx) - camY);
  const cx = X(o.x),
    wx = o.habX,
    hx = X(wx),
    sy = Y(o.x);
  if ((cx < -140 || cx > w + 275) && (hx < -200 || hx > w + 200)) return;
  if (sy > h + 280 || sy < -280) return;
  const on = o.online,
    bright = night ? 1 : 0.55;
  c.save();
  // El hábitat no flota sobre una depresión: cimentación telescópica hasta la roca local.
  const H = 1.25;
  if (!HAB) HAB = station();
  // Cuatro piezas del modelo original en cimentaciones independientes: en una ladera
  // real el plato, la esclusa, la cabina y los paneles no quedan suspendidos de un solo poste.
  const modules = MODULES,
    tops = [];
  for (const [start, width, legs, footY] of modules) {
    const base = Math.min(...legs.map((i) => Y(wx + i * H))) - 1,
      hy = base - 51;
    tops.push(hy);
    const dx = hx + Math.round(start * H),
      dw = Math.round((start + width) * H) - Math.round(start * H);
    for (const i of legs) {
      const x = hx + Math.round(i * H),
        y = Y(wx + i * H),
        top = hy + Math.round(footY * H) - 2;
      c.fillStyle = "#414959";
      c.fillRect(x - 1, top, 4, Math.max(4, y - top + 2));
      c.fillStyle = "#a59a8e";
      c.fillRect(x, top + 1, 1, Math.max(3, y - top));
      c.fillStyle = "#484c59";
      c.fillRect(x - 2, y - 2, 8, 3);
    }
    c.drawImage(HAB, start, 0, width, 48, dx, hy, dw, 60);
  }
  for (let n = 1; n < modules.length; n++) {
    const x = hx + Math.round(modules[n][0] * H),
      a = tops[n - 1] + 45,
      b = tops[n] + 45;
    L(c, x - 4, a, x, a + 2, "#535964", 2);
    L(c, x, a + 2, x, b, "#535964", 2);
    L(c, x, b, x + 3, b, "#7f8286", 2);
  }
  const hy = tops[2];
  c.fillStyle = "#273341";
  c.fillRect(hx + 37, hy + 31, 56, 10);
  drawText(c, "SELENE 01", hx + 38, hy + 33, "#e3caa1");
  const antennaX = hx + 8,
    antennaY = tops[0] + 7;
  L(c, antennaX, antennaY + 5, antennaX - 3, antennaY - 8, "#596072", 2);
  R(c, antennaX - 4, antennaY - 9, 3, 3, on ? "#b9f4d6" : "#5c6670");
  if (on) {
    c.fillStyle = "#ffd598";
    c.fillRect(hx + 31, tops[1] + 29, 6, 2);
    c.fillRect(hx + 73, hy + 28, 7, 2);
    const ax = antennaX - 3,
      ay = antennaY - 9,
      pulse = (t % 2.8) / 2.8;
    if (pulse < 0.72) {
      const rad = Math.round(6 + 29 * pulse);
      c.save();
      c.globalAlpha = (1 - pulse / 0.72) * 0.75 * bright;
      for (const sign of [-1, 1])
        for (let k = 0; k <= rad; k++) {
          const angle = -0.7 + (k / rad) * 1.4;
          R(c, ax + sign * rad * Math.cos(angle), ay + rad * Math.sin(angle), 1, 1, "#a8ffdf");
        }
      c.restore();
    }
    glow(c, ax, ay, "#a8ffdf", bright);
  }
  // La plataforma del Hangar se divide en tramos apoyados. Nada aplana ni tapa pozos.
  const floor = padSheet(on),
    half = 88,
    left = o.x - half;
  for (let col = Math.floor(left / TILE); col <= Math.floor((o.x + half - 1) / TILE); col++) {
    const start = Math.max(left, col * TILE),
      end = Math.min(o.x + half, (col + 1) * TILE),
      sx = ((start - left) * 270) / (half * 2);
    const y = Y((col + 0.5) * TILE),
      prev = Y((col - 0.5) * TILE);
    if (start > left && y !== prev) {
      // Tapajuntas y nervaduras del canto dejan legible el desnivel: no son una nueva colisión.
      const down = y > prev,
        wall = X(start) + (down ? -4 : 0),
        a = Math.min(y, prev),
        depth = Math.abs(y - prev);
      R(c, wall, a, 4, depth, "#404856");
      R(c, wall + 1, a, 1, depth, "#828087");
      for (let dy = 4; dy < depth; dy += 7) R(c, wall + 1, a + dy, 2, 1, on ? "#9dbaa8" : "#a39180");
    }
    c.drawImage(floor, sx, 0, ((end - start) * 270) / (half * 2), 30, X(start), y - 6, end - start, 13);
  }
  for (const d of [-83, -51, 51, 83]) {
    const x = X(o.x + d),
      y = Y(o.x + d);
    R(c, x - 2, y - 4, 5, 3, "#343c4b");
    R(c, x - 1, y - 4, 3, 1, on ? "#b6ffe0" : "#707584");
    if (on) glow(c, x, y - 5, "#94fbd3", bright);
  }
  drawFlag(c, X(o.x + 99), Y(o.x + 99), t);
  // Consola al pie del hábitat y fuera de la proyección principal de la nave.
  const kx = X(o.terminalX),
    ky = Y(o.terminalX);
  P(
    c,
    [
      [kx - 10, ky - 2],
      [kx - 7, ky - 5],
      [kx + 7, ky - 5],
      [kx + 11, ky - 2],
      [kx + 11, ky],
      [kx - 10, ky],
    ],
    "#444852",
  );
  R(c, kx - 3, ky - 19, 6, 16, "#5a6067");
  R(c, kx - 2, ky - 17, 2, 13, "#a99a88");
  P(
    c,
    [
      [kx - 11, ky - 27],
      [kx + 8, ky - 27],
      [kx + 11, ky - 23],
      [kx + 8, ky - 17],
      [kx - 9, ky - 17],
      [kx - 12, ky - 20],
    ],
    "#323c4b",
  );
  R(c, kx - 9, ky - 25, 15, 5, on ? "#315856" : "#253542");
  R(c, kx - 7, ky - 23, on ? 9 : 3, 1, on ? "#b3ffdf" : "#be936d");
  if (on) glow(c, kx + 6, ky - 21, "#a9fbd7", bright);
  // El afloramiento es un tile real. Si se mina desaparecen también sus facetas en superficie.
  if (o.hasVein()) {
    const vx = X((o.ore.tx + 0.5) * TILE),
      vy = Math.round(o.ore.ty * TILE - camY);
    P(
      c,
      [
        [vx - 5, vy],
        [vx - 6, vy - 4],
        [vx - 3, vy - 9],
        [vx, vy - 5],
        [vx + 1, vy],
      ],
      "#997acb",
    );
    P(
      c,
      [
        [vx - 2, vy],
        [vx + 1, vy - 9],
        [vx + 4, vy - 12],
        [vx + 6, vy - 6],
        [vx + 3, vy],
      ],
      "#bd9af3",
    );
    L(c, vx + 4, vy - 10, vx + 2, vy - 3, "#eee2ff");
    R(c, vx - 4, vy - 6, 1, 2, "#e8d7ff");
  }
  c.restore();
}

/** Emisión después del tinte nocturno. Los núcleos y el baño de luz permanecen visibles
 * cuando vuelve la nave; no ilumina la interfaz ni pasa por delante del traje o del casco. */
export function drawSiteLight(c, o, camX, camY, w, h, t, dark, ship, eva) {
  if (!o?.online || dark < 0.08 || ship.spaceBlend > 0.02) return;
  const p = o.p,
    px = (x) => Math.round(wrapDelta(camX, x, p.width)),
    py = (x) => Math.round(p.surfaceAt(x) - camY);
  if (Math.abs(wrapDelta(camX + w / 2, o.x, p.width)) > w / 2 + 340 || py(o.x) > h + 280 || py(o.x) < -280)
    return;
  const occluded = (wx, y) => {
    const wy = y + camY;
    return (
      (Math.abs(wrapDelta(ship.x, wx, p.width)) < ship.w * 0.47 && wy > ship.y - ship.h && wy < ship.y - 7) ||
      (ship.visibleEVA && Math.abs(wrapDelta(eva.x, wx, p.width)) < 10 && wy > eva.y - eva.h && wy < eva.y)
    );
  };
  const power = clamp(dark * 2.2, 0, 1),
    k = 0.85 + 0.15 * Math.sin(t * 2.2);
  c.save();
  for (const d of [-83, -51, 51, 83]) {
    const wx = o.x + d,
      x = px(wx),
      y = py(wx) - 5;
    if (occluded(wx, y)) continue;
    for (const [rx, ry, a] of [
      [15, 4, 0.12],
      [10, 3, 0.16],
      [6, 2, 0.24],
    ]) {
      c.globalAlpha = a * power;
      E(c, x, y + 4, rx, ry, "#9bf7d9");
    }
    c.globalAlpha = 0.86 * power;
    R(c, x - 2, y, 5, 1, "#d8ffe9");
    R(c, x - 1, y - 1, 3, 1, "#83f3c9");
  }
  const wx = o.habX,
    ax = px(wx) + 5,
    ay = py(wx + 4 * 1.25) - 54;
  if (!occluded(wx + 5, ay)) {
    for (const [rx, ry, a] of [
      [20, 15, 0.05],
      [13, 10, 0.09],
      [8, 6, 0.22],
      [4, 3, 0.46],
    ]) {
      c.globalAlpha = a * power * k;
      E(c, ax, ay, rx, ry, "#92ffe2");
    }
    c.globalAlpha = k * power;
    R(c, ax - 3, ay, 7, 1, "#baffdf");
    R(c, ax, ay - 2, 2, 5, "#f0fff5");
  }
  for (const [legs, xx, yy] of [
    [MODULES[1][2], 31, 29],
    [MODULES[2][2], 73, 28],
  ]) {
    const y = Math.min(...legs.map((i) => py(wx + i * 1.25))) - 52 + yy,
      x = px(wx) + xx;
    if (occluded(wx + xx, y)) continue;
    c.globalAlpha = 0.13 * power;
    E(c, x + 2, y, 8, 4, "#ffe7a6");
    c.globalAlpha = 0.94 * power;
    R(c, x, y, 6, 2, "#ffdb9a");
    R(c, x + 3, y, 1, 2, "#736b5e");
  }
  c.restore();
}
