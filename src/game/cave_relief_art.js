/** Relieves comunes: un mismo píxel lógico que las puntas de calcita de 0.54.5.
 * Cada estampa cabe en una o dos celdas de AIRE; detrás de las botas, nunca sobre la mena. */
import { TILE } from "./world.js";
import { wrap, wrapDelta } from "./util.js";
import { P, L, R, sheet, path } from "./land_ink.js";
import { reliefAlive } from "./cave_relief.js";
import { seesStone } from "./grotto_drip.js";
import { catchesLight } from "./headlamp.js";
const T = TILE,
  atlas = new Map();
// Sombra, cara oscura, frente, canto, luz. No hay emisión, animación especular ni halo de mineral.
const inks = {
  blades: ["#303b3d", "#4b5958", "#697774", "#95a299", "#b8bca3"],
  teeth: ["#343b3d", "#4e5654", "#70776c", "#999e88", "#b9b99c"],
  rime: ["#263b51", "#3d576d", "#6a8a9c", "#9bbcc8", "#d1ded9"],
  basalt: ["#282a33", "#42444b", "#606063", "#878179", "#a39a8a"],
  sandfold: ["#453932", "#665243", "#8f7157", "#b19570", "#c5a982"],
  schist: ["#34323e", "#514e5d", "#716d7b", "#97909a", "#ada4a7"],
};
function blades(c, a, v, wide) {
  // Lajas gruesas que se abren desde una base común; no gemas triangulares sueltas.
  const d = v % 3;
  P(
    c,
    [
      [1, 15],
      [1, 12],
      [4, 10],
      [2, 5 + d],
      [4, 4 + d],
      [9, 10],
      [8, 3],
      [10, 1 + d],
      [13, 9],
      [15, 7],
      [15, 14],
      [11, 16],
    ],
    a[1],
  );
  P(
    c,
    [
      [2, 5 + d],
      [4, 5 + d],
      [9, 12],
      [8, 15],
      [5, 11],
    ],
    a[3],
  );
  L(c, 4, 6 + d, 8, 12, a[2]);
  P(
    c,
    [
      [8, 4],
      [10, 2 + d],
      [12, 8],
      [11, 13],
      [10, 14],
    ],
    a[2],
  );
  L(c, 9, 4 + d, 10, 8 + d, a[4]);
  P(
    c,
    [
      [9, 16],
      [11, 10],
      [15, 7],
      [15, 11],
      [12, 15],
    ],
    a[3],
  );
  L(c, 11, 14, 14, 9, a[2]);
  P(
    c,
    [
      [0, 15],
      [2, 13],
      [6, 12],
      [10, 14],
      [14, 13],
      [16, 15],
      [13, 16],
    ],
    a[1],
  );
  L(c, 3, 13, 7, 13, a[2]);
  if (wide) {
    P(
      c,
      [
        [14, 16],
        [17, 13],
        [18, 9],
        [21, 7],
        [21, 11],
        [24, 9],
        [26, 10],
        [23, 14],
        [29, 14],
        [31, 16],
      ],
      a[1],
    );
    L(c, 17, 14, 20, 9, a[3]);
    L(c, 22, 12, 25, 10, a[2]);
    R(c, 27, 14, 3, 1, a[2]);
  }
}
function teeth(c, a, v, wide) {
  const n = wide ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const x = i * 5 + (i > 2 ? 1 : 0),
      ht = [8, 13, 9, 5, 10][(i + (v % 3)) % 5],
      tip = x + 2 + ((v + i) % 3);
    P(
      c,
      [
        [x, 16],
        [x + 1, 12],
        [tip - 1, 17 - ht],
        [tip, 16 - ht],
        [tip + 2, 12],
        [x + 6, 16],
      ],
      a[1],
    );
    P(
      c,
      [
        [tip, 17 - ht],
        [tip + 1, 20 - ht],
        [tip, 13],
        [x + 2, 15],
      ],
      a[2],
    );
    R(c, tip, 17 - ht, 1, Math.min(4, ht - 3), a[3]);
  }
  path(
    c,
    [
      [0, 15],
      [4, 13],
      [9, 14],
      [13, 12],
      [16, 14],
    ],
    a[2],
  );
  if (wide)
    path(
      c,
      [
        [15, 14],
        [21, 13],
        [25, 14],
        [29, 14],
        [31, 15],
      ],
      a[2],
    );
}
// Una segunda silueta glacial: lengua de hielo con bandas de presión y grieta ramificada.
function lens(c, a, v, wide) {
  const n = wide ? 32 : 16,
    crown = 5 + (v % 4);
  for (let x = 0; x < n; x++) {
    const t = Math.abs(x - crown) / (x < crown ? crown : n - crown),
      y = Math.round(5 + 9 * t * t + (x > crown + 3 ? 2 : 0));
    R(c, x, y, 1, 16 - y, a[1]);
    R(c, x, y, 1, 1 + (x > 2 && x < crown + 2), a[3]);
    if (y < 13) R(c, x, y + 2, 1, Math.min(15 - y - 1, 3), a[2]);
    if (y < 10) R(c, x, y + 7, 1, 1, a[2]);
  }
  path(
    c,
    [
      [crown + 2, 6],
      [crown, 9],
      [crown + 2, 11],
      [crown - 1, 14],
    ],
    a[0],
  );
  L(c, crown + 1, 10, crown + 4, 9, a[0]);
  L(c, crown - 3, 7, crown - 1, 6, a[4]);
}
function rime(c, a, v, wide) {
  if (v & 2) {
    lens(c, a, v, wide);
    return;
  }
  // Un péndulo opaco y dos helechos dendríticos que comparten una costra de hielo.
  const z = v % 3;
  P(
    c,
    [
      [0, 16],
      [1, 13],
      [5, 11],
      [7, 12],
      [9, 10],
      [12, 11],
      [16, 14],
      [16, 16],
    ],
    a[1],
  );
  P(
    c,
    [
      [4, 15],
      [6, 11],
      [6, 7 + z],
      [9, 2 + z],
      [10, 8],
      [9, 12],
      [7, 15],
    ],
    a[2],
  );
  L(c, 7, 9, 9, 3 + z, a[4]);
  path(
    c,
    [
      [8, 15],
      [10, 12],
      [11, 8],
      [14, 4],
    ],
    a[3],
  );
  L(c, 11, 9, 14, 8, a[3]);
  L(c, 12, 7, 12, 4, a[3]);
  R(c, 14, 4, 1, 1, a[4]);
  path(
    c,
    [
      [4, 14],
      [4, 10],
      [2, 8],
      [2, 5 + z],
    ],
    a[3],
  );
  L(c, 4, 11, 1, 10, a[2]);
  R(c, 4, 8, 1, 2, a[4]);
  L(c, 1, 14, 4, 13, a[2]);
  L(c, 10, 12, 14, 14, a[2]);
  if (wide) {
    path(
      c,
      [
        [14, 15],
        [18, 12],
        [22, 12],
        [29, 15],
      ],
      a[1],
      2,
    );
    path(
      c,
      [
        [18, 14],
        [20, 9],
        [21, 5],
      ],
      a[3],
    );
    L(c, 20, 10, 24, 7, a[3]);
    L(c, 20, 10, 18, 7, a[2]);
    R(c, 24, 7, 1, 1, a[4]);
    path(
      c,
      [
        [24, 14],
        [27, 10],
        [30, 9],
      ],
      a[2],
    );
  }
}
// Prismas de una colada partida: coronas poligonales mates y diaclasas verticales.
function organ(c, a, v, wide) {
  const n = wide ? 6 : 3;
  for (let j = 0; j < n; j++) {
    const x = j * 5,
      y = [8, 3, 6, 10, 7, 12][(j + (v & 1)) % 6];
    P(
      c,
      [
        [x, y + 2],
        [x + 2, y],
        [x + 4, y],
        [x + 5, y + 2],
        [x + 5, 15],
        [x + 3, 16],
        [x, 15],
      ],
      a[1],
    );
    P(
      c,
      [
        [x, y + 2],
        [x + 2, y + 3],
        [x + 2, 15],
        [x + 1, 16],
        [x, 15],
      ],
      a[2],
    );
    P(
      c,
      [
        [x, y + 2],
        [x + 2, y],
        [x + 4, y],
        [x + 5, y + 2],
        [x + 3, y + 3],
      ],
      a[3],
    );
    R(c, x + 3, y + 3, 1, Math.max(2, 11 - y), a[0]);
  }
}
function basalt(c, a, v, wide) {
  if (v & 2) {
    organ(c, a, v, wide);
    return;
  }
  const z = v % 3;
  // Sección de una colada fría. Dos costras rotas alrededor de una sombra; no es una puerta.
  P(
    c,
    [
      [0, 16],
      [1, 10],
      [4, 5 + z],
      [8, 3 + z],
      [13, 5 + z],
      [15, 8],
      [16, 16],
    ],
    a[1],
  );
  P(
    c,
    [
      [0, 15],
      [3, 10],
      [5, 7 + z],
      [8, 5 + z],
      [12, 6 + z],
      [15, 10],
      [15, 12],
      [11, 9],
      [7, 8 + z],
      [4, 12],
      [3, 15],
    ],
    a[2],
  );
  P(
    c,
    [
      [4, 16],
      [5, 11],
      [8, 8 + z],
      [11, 9 + z],
      [14, 13],
      [13, 16],
    ],
    a[0],
  );
  path(
    c,
    [
      [2, 9],
      [5, 6 + z],
      [8, 4 + z],
    ],
    a[3],
  );
  L(c, 10, 5 + z, 12, 6 + z, a[2]);
  path(
    c,
    [
      [5, 14],
      [7, 11],
      [10, 11],
      [12, 14],
    ],
    a[1],
  );
  R(c, 0, 15, 4, 1, a[2]);
  R(c, 12, 15, 4, 1, a[2]);
  if (wide) {
    P(
      c,
      [
        [15, 16],
        [16, 10],
        [19, 7],
        [22, 8],
        [24, 12],
        [27, 13],
        [31, 15],
        [31, 16],
      ],
      a[1],
    );
    path(
      c,
      [
        [16, 12],
        [19, 9],
        [21, 9],
        [24, 13],
      ],
      a[2],
    );
    R(c, 17, 13, 4, 2, a[0]);
    L(c, 25, 14, 29, 15, a[2]);
  }
}
function folded(c, a, v, wide, sand) {
  // Capas paralelas, pliegue corto en el esquisto y ondulación más suave en la arenisca.
  const N = wide ? 32 : 16,
    base = [],
    d = v % 3,
    peak = 5 + (v % 5);
  for (let x = 0; x < N; x++) {
    const t = x / 15;
    base[x] = Math.round(
      (sand ? 9 : 10) -
        (sand ? 5 : 7) * Math.exp(-(((x - peak) / (sand ? 4.2 : 2.3)) ** 2)) +
        0.17 * x +
        1.8 * Math.sin(t * 4.6 + d),
    );
    const y = Math.min(15, base[x]);
    R(c, x, y, 1, 16 - y, a[1]);
    for (let j = 0; j < 3; j++) {
      const yy = y + j * 3 + (j && x > peak + 1 ? 1 : 0);
      if (yy < 15) R(c, x, yy, 1, j === 0 ? 2 : 1, j === 1 ? a[3] : a[2]);
    }
  }
  L(c, peak, Math.max(2, base[peak] + 1), peak + 1, base[peak + 1] + 1, a[4]);
  if (!sand)
    path(
      c,
      [
        [peak + 4, base[peak + 4] + 1],
        [peak + 3, 12],
        [peak + 5, 15],
      ],
      a[0],
    );
}
function mural(c, a, v, wide, k) {
  // Pared posterior de bóvedas altas o nichos rodeados exclusivamente de mineral.
  // Las capas se afinan sin cerrar el contorno para no parecer objetos suspendidos.
  const n = wide ? 32 : 16,
    h = (x) => 7 - Math.round(2.1 * Math.sin(x / 5 + v * 0.6)) - Math.floor(x * 0.12);
  for (let x = 0; x < n; x++) {
    const y = h(x),
      t = Math.min(1, x / 4, (n - 1 - x) / 5);
    if (t > 0) R(c, x, y, 1, Math.max(1, Math.floor(t * 6)), a[1]);
    if (x >= 2 && x < n - 2) R(c, x, y, 1, 1, a[2]);
    if (x > 4 && x < n - 4) R(c, x, y + 3, 1, 1, a[2]);
  }
  if (k === "rime") {
    path(
      c,
      [
        [5, 12],
        [7, 10],
        [8, 7],
        [11, 4],
      ],
      a[3],
    );
    L(c, 8, 8, 12, 7, a[2]);
    R(c, 10, 4, 1, 1, a[3]);
  } else {
    L(c, 5, h(5) + 1, 8, h(8), a[3]);
    path(
      c,
      [
        [9, h(9) + 1],
        [8, h(8) + 4],
        [11, h(11) + 7],
      ],
      a[0],
    );
  }
}
function tileSheet(q) {
  const key = [q.k, q.f, q.v, +q.pair].join("/");
  let tile = atlas.get(key);
  if (tile) return tile;
  const side = q.f === 2 || q.f === 3,
    n = q.pair ? 2 * T : T,
    a = inks[q.k];
  tile = sheet(side ? T : n, side ? n : T);
  const c = tile.getContext("2d");
  if (q.f === 1) {
    c.translate(0, T);
    c.scale(1, -1);
  }
  if (q.f === 2) {
    c.translate(T, 0);
    c.rotate(Math.PI / 2);
  }
  if (q.f === 3) {
    c.rotate(Math.PI / 2);
    c.scale(1, -1);
  }
  if (q.v >= 4) {
    c.translate(n, 0);
    c.scale(-1, 1);
  }
  if (q.f === 4) mural(c, a, q.v, q.pair, q.k);
  else if (q.k === "schist" || q.k === "sandfold") folded(c, a, q.v, q.pair, q.k === "sandfold");
  else ({ rime, basalt, teeth, blades })[q.k](c, a, q.v, q.pair);
  atlas.set(key, tile);
  return tile;
}
export function drawRelief(c, p, cx, cy, w, h, eye) {
  if (!eye || !p.relief) return 0;
  const cols = p.relief.cols,
    r = eye.lamp ? 211 : 142,
    centre = cx + w / 2,
    ex = centre + wrapDelta(centre, eye.x, p.width),
    first = Math.floor(Math.max(cx, ex - r) / T) - 1,
    last = Math.floor(Math.min(cx + w, ex + r) / T),
    top = Math.max(cy, eye.y - r) - 2 * T,
    bot = Math.min(cy + h, eye.y + r);
  let count = 0;
  c.save();
  for (let i = first; i <= last; i++)
    for (const q of cols[wrap(i, p.widthTiles)]) {
      if (q.y * T < top || q.y * T > bot || !reliefAlive(p, q)) continue;
      const side = q.f === 2 || q.f === 3;
      for (let j = 0; j <= (q.pair ? 1 : 0); j++) {
        if (j && !reliefAlive(p, q, j)) continue;
        const sx = side ? 0 : j * T,
          sy = side ? j * T : 0,
          x = i * T + sx,
          y = q.y * T + sy,
          tx = x + (q.f === 2 ? 4 : q.f === 3 ? 12 : 8),
          ty = y + (q.f === 0 ? 12 : q.f === 1 ? 4 : 8);
        if (x + T <= cx || x >= cx + w || y + T <= cy || y >= cy + h || !seesStone(p, eye, tx, ty)) continue;
        const light = eye.lamp ? catchesLight(p, eye, eye.dir, eye.x + wrapDelta(eye.x, tx, p.width), ty) : 0;
        c.globalAlpha = Math.min(1, (q.f === 4 ? 0.7 : 0.9) + light * 0.35);
        c.drawImage(tileSheet(q), sx, sy, T, T, Math.round(x - cx), Math.round(y - cy), T, T);
        count++;
      }
    }
  c.restore();
  return count;
}
