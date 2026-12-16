/** Herbario en píxel entero: las mismas hojas y el mismo anclaje determinan el dibujo y el acierto. */
import { P, L, R, O, path, noise, rnd, sheet } from "./land_ink.js";
import { clamp } from "./util.js";
const { floor, round, min, max, abs } = Math;
const rgb = (s) => {
  const v = parseInt(s.slice(1), 16);
  return [v >>> 16, (v >> 8) & 255, v & 255];
};
const treeCache = new Map();
const LEAVES = [
  "#293d39",
  "#344b3f",
  "#445a42",
  "#566b46",
  "#697c49",
  "#80914e",
  "#99a45a",
  "#aeb269",
  "#c2be80",
].map(rgb);
function roble(t, forest) {
  const k = t.variante || 0.5,
    variant = clamp(floor(k * 4), 0, 3),
    key = [variant, forest].join("/");
  if (treeCache.has(key)) return treeCache.get(key);
  const a = sheet(124, 83),
    c = a.getContext("2d"),
    ox = 60,
    oy = 80,
    S = 913 + variant * 191 + Number(forest) * 37;
  const point = (x, z) => [ox + x, oy - z];
  // Esqueleto con bifurcaciones. Se ven las ramas por las ventanas de la copa.
  const wood = ["#343b36", "#4b493a", "#655640", "#81684b", "#9e7e53", "#b59364"];
  function bough(data, far = false) {
    const pts = data.map(([x, z, v]) => [ox + x, oy - z, v]);
    const ns = pts.map((v, i) => {
      const b = pts[max(0, i - 1)],
        e = pts[min(pts.length - 1, i + 1)],
        dx = e[0] - b[0],
        dy = e[1] - b[1],
        d = Math.hypot(dx, dy) || 1;
      return [dy / d, -dx / d];
    });
    const at = (i, k) => [pts[i][0] + ns[i][0] * pts[i][2] * k, pts[i][1] + ns[i][1] * pts[i][2] * k];
    function strip(x1, x2, col) {
      P(c, [...pts.map((_, i) => at(i, x1)), ...pts.map((_, i) => at(i, x2)).reverse()], col);
    }
    strip(-0.56, 0.56, wood[far ? 1 : 0]);
    strip(-0.29, 0.41, wood[far ? 2 : 3]);
    strip(0.18, 0.38, wood[far ? 3 : 4]);
    if (!far && pts[0][2] >= 7)
      for (let i = 0; i < pts.length - 2; i += 2) L(c, ...at(i, 0.36), ...at(i + 1, 0.36), wood[5]);
  }
  const back = [
    [
      [1, 22, 5],
      [-1, 37, 4],
      [-13, 46, 3],
      [-16, 55, 1],
    ],
    [
      [5, 27, 4],
      [12, 38, 3],
      [23, 48, 2],
      [26, 55, 1],
    ],
    [
      [-12, 28, 4],
      [-19, 37, 2],
      [-30, 46, 1],
    ],
    [
      [8, 31, 4],
      [4, 44, 3],
      [9, 55, 2],
      [16, 60, 1],
    ],
    [
      [10, 26, 3],
      [16, 28, 2],
      [20, 38, 1],
    ],
  ];
  back.forEach((d) => bough(d, true));
  // Raíces de tabla y torsión del tronco. El lado al sol queda en ocre, no en blanco.
  const major = [
    [
      [1, 0, 12],
      [2, 8, 9],
      [0, 18, 8],
      [-3, 24, 8],
      [-1, 31, 5],
      [1, 37, 3],
    ],
    [
      [-2, 21, 7],
      [-8, 28, 6],
      [-17, 32, 5],
      [-22, 35, 3],
      [-27, 44, 2],
      [-34, 48, 1],
    ],
    [
      [-17, 31, 3],
      [-24, 30, 3],
      [-33, 35, 2],
      [-43, 38, 1],
    ],
    [
      [0, 17, 7],
      [5, 23, 6],
      [11, 27, 5],
      [17, 36, 4],
      [26, 40, 3],
      [30, 49, 1],
    ],
    [
      [12, 29, 4],
      [21, 31, 3],
      [27, 35, 3],
      [36, 35, 2],
      [42, 41, 1],
    ],
    [
      [-4, 25, 5],
      [-4, 33, 3],
      [-9, 38, 2],
      [-14, 43, 1],
    ],
    [
      [-1, 27, 5],
      [5, 38, 4],
      [4, 45, 3],
      [-1, 51, 2],
      [2, 59, 1],
    ],
  ];
  major.forEach((d) => bough(d));
  const rp = (pts, col) =>
    P(
      c,
      pts.map(([x, z]) => point(x, z)),
      col,
    );
  rp(
    [
      [-12, 1],
      [-6, 3],
      [-3, 10],
      [2, 14],
      [5, 7],
      [8, 3],
      [12, 1],
      [16, 0],
      [5, 0],
      [2, 2],
      [-2, 0],
      [-14, 0],
    ],
    wood[1],
  );
  rp(
    [
      [-11, 1],
      [-6, 3],
      [-3, 10],
      [-2, 6],
      [-3, 2],
    ],
    wood[4],
  );
  rp(
    [
      [1, 2],
      [4, 6],
      [3, 14],
      [5, 11],
      [6, 5],
      [10, 1],
      [7, 1],
    ],
    wood[3],
  );
  for (const [pts, co] of [
    [
      [
        [0, 3],
        [-1, 9],
        [0, 14],
        [-2, 17],
      ],
      wood[2],
    ],
    [
      [
        [-3, 18],
        [-5, 21],
        [-6, 24],
      ],
      wood[5],
    ],
    [
      [
        [5, 6],
        [4, 10],
        [4, 14],
      ],
      wood[1],
    ],
    [
      [
        [5, 22],
        [7, 24],
        [9, 24],
      ],
      wood[1],
    ],
  ])
    path(
      c,
      pts.map(([x, z]) => point(x, z)),
      co,
    );
  // Ramas finas por delante de la madera vieja, por detrás del follaje.
  for (const r of [
    [
      [-24, 32],
      [-28, 39],
      [-29, 44],
    ],
    [
      [-32, 35],
      [-37, 39],
      [-39, 44],
    ],
    [
      [6, 39],
      [11, 46],
      [12, 54],
    ],
    [
      [27, 35],
      [32, 40],
      [34, 47],
    ],
    [
      [16, 35],
      [15, 39],
      [18, 46],
    ],
  ])
    path(
      c,
      r.map(([x, z]) => point(x, z)),
      wood[2],
    );
  // Racimos grandes, no hojas dispersas: superficies de luz conectadas y huecos entre brazos.
  let groups = [
    [-39, 42, 14, 7, -0.5],
    [-31, 49, 16, 9, -0.2],
    [-19, 53, 18, 12, -0.35],
    [-7, 58, 16, 12, 0.14],
    [9, 61, 15, 11, 0.08],
    [22, 54, 18, 10, -0.17],
    [33, 45, 17, 10, -0.36],
    [42, 39, 10, 6, -0.6],
    [-43, 37, 9, 6, -0.6],
    [-28, 39, 13, 7, -0.38],
    [-17, 47, 14, 8, 0.08],
    [0, 53, 14, 9, 0.16],
    [17, 47, 12, 8, -0.23],
    [30, 42, 12, 7, -0.08],
    [-31, 47, 13, 7, 0.12],
    [-3, 59, 16, 9, 0.3],
  ];
  const r = rnd(S),
    draw = sheet(124, 83),
    dc = draw.getContext("2d"),
    raw = dc.createImageData(124, 83),
    dt = raw.data;
  for (let aidx = 0; aidx < groups.length; aidx++) {
    let [gx, gz, rx, ry, lit] = groups[aidx];
    gx += (r() - 0.5) * 4;
    gz += (r() - 0.5) * 3;
    const centerX = ox + gx,
      centerY = oy - gz,
      seed = S + aidx * 47;
    for (let yy = max(0, floor(centerY - ry - 6)); yy <= min(82, centerY + ry + 5); yy++)
      for (let xx = max(0, floor(centerX - rx - 6)); xx <= min(123, centerX + rx + 5); xx++) {
        const dx = (xx - centerX) / rx,
          dy = (yy - centerY) / ry,
          coarse = noise(xx / 6.4, yy / 4.9, seed),
          fine = noise(xx / 2.8, yy / 2.0, seed + 52),
          wiggle = 0.46 * (coarse - 0.48) + 0.24 * (fine - 0.5),
          dd = (dx + 0.1 * dy) ** 2 + dy * dy;
        if (dd > 1 + wiggle * 2.3) continue;
        const nz = Math.sqrt(max(0, 1 - dd)),
          g2 = noise((xx + yy * 0.3) / 5.4, yy / 4.3, seed + 22),
          g3 = noise(xx / 3.3, (yy - xx * 0.22) / 2.6, S + 155),
          nw = noise(xx / 13.4, yy / 8.1, seed + 33);
        let light =
          -0.31 * dx -
          0.42 * dy +
          0.31 * nz +
          0.22 * (nw - 0.55) +
          0.44 * (g2 - 0.48) +
          0.26 * (g3 - 0.55) +
          lit * 0.47;
        // Las masas de hojas se parten por pequeñas sombras superpuestas. Nada de un borde negro circular.
        if (g2 < 0.29 && g3 < 0.55) light -= 0.13;
        let q = clamp(floor(2.85 + light * 4.8), 0, 7);
        if (dd > 0.84 && dy > 0.2 && coarse < 0.68) q = max(0, q - 1);
        if (g3 > 0.81 && g2 > 0.62 && light > 0.54) q = min(8, q + 1);
        const col = LEAVES[q],
          i = (yy * 124 + xx) * 4;
        dt[i] = col[0];
        dt[i + 1] = col[1];
        dt[i + 2] = col[2];
        dt[i + 3] = 255;
      }
  }
  // Pinceladas de hojas sólo en el borde de masas que ya dan al sol; el envés queda tranquilo.
  for (let h = 0; h < 115; h++) {
    const x = floor(r() * 110) + 5,
      y = floor(r() * 43) + 5,
      i = (y * 124 + x) * 4;
    if (dt[i + 3] !== 255 || dt[i] < 111 || dt[i] > 173 || dt[i + 124 * 2 * 4 + 3] !== 255) continue;
    const wide = r() > 0.36 ? 2 : 3,
      co = LEAVES[dt[i] > 140 ? 7 : 6];
    for (let t = 0; t < wide; t++) {
      const ii = i + t * 4 - (t === wide - 1 && wide === 3 ? 124 * 4 : 0);
      if (dt[ii + 3] === 255) {
        dt[ii] = co[0];
        dt[ii + 1] = co[1];
        dt[ii + 2] = co[2];
      }
    }
  }
  dc.putImageData(raw, 0, 0);
  // Minúsculas ventanas al cielo y extremos de hojas rotos sin contornear cada mancha.
  for (let j = 0; j < 72; j++) {
    const x = floor(r() * 112) + 4,
      y = floor(r() * 45) + 4,
      at = (u, v) => dt[(v * 124 + u) * 4 + 3] === 255;
    if (!at(x, y)) continue;
    if (!at(x, y + 2) && r() > 0.48) {
      dc.clearRect(x, y, 2, 2);
      if (r() > 0.62) dc.clearRect(x - 1, y, 2, 1);
    } else if (!at(x + 2, y) && r() > 0.52) R(dc, x + 1, y + 1, 1, 1, "#596c48");
  }
  c.drawImage(draw, 0, 0);
  treeCache.set(key, a);
  return a;
}
const library = new Map(),
  pine = ["#293f3c", "#364e44", "#4e6955", "#6c8064", "#89967b"],
  bark = ["#423e36", "#69523c", "#987753", "#b39165"],
  cactus = ["#344f45", "#50674e", "#71875d", "#95a470", "#bab780"];
function leaf(c, x, y, dx, dy, th, shadow, light) {
  const len = Math.hypot(dx, dy) || 1,
    nx = (-dy / len) * th,
    ny = (dx / len) * th,
    tip = [x + dx, y + dy],
    l = [x + dx * 0.46 + nx, y + dy * 0.46 + ny],
    r = [x + dx * 0.55 - nx, y + dy * 0.55 - ny];
  P(c, [[x, y], l, tip, r], shadow);
  P(c, [[x, y], l, tip, [x + dx * 0.48, y + dy * 0.48]], light);
}
function conifer(c, w, h, r, young) {
  const x = w >> 1,
    foot = h - 2,
    top = 3,
    lean = (r() - 0.5) * 5,
    tr = (y) => x + (lean * (foot - y)) / (foot - top);
  P(
    c,
    [
      [x - 4, foot],
      [x - 2, foot - 11],
      [x - 1, top + 6],
      [x + lean, top],
      [x + 2, foot - 10],
      [x + 5, foot],
    ],
    bark[0],
  );
  L(c, x - 1, foot - 1, x, foot - 17, bark[2]);
  const count = young ? 5 : 9;
  for (let j = 0; j < count; j++) {
    const f = j / (count - 1),
      y = round(foot - 11 - f * (h - 18)),
      reach = w * 0.48 * (1 - 0.86 * f),
      o = tr(y),
      v = 1 - f;
    for (const dir of [-1, 1]) {
      let len = reach * (0.76 + 0.24 * r()),
        dy = (4 + 8 * v) * (0.7 + r() * 0.4),
        end = o + dir * len,
        pts = [
          [o - dir * 2, y - 5],
          [o + dir * len * 0.28, y - 3],
          [o + dir * len * 0.57, y + dy * 0.36],
          [end - dir * 2, y + dy * 0.57],
          [end, y + dy * 0.43],
          [end - dir * 1, y + dy * 0.82],
          [end - dir * 4, y + dy],
          [o + dir * len * 0.47, y + dy * 0.76],
          [o + dir * len * 0.35, y + dy],
          [o + dir * 2, y + 3],
          [o, y + 5],
        ];
      P(c, pts, pine[0]);
      P(
        c,
        pts.slice(0, 5).concat([
          [end - dir * 4, y + dy * 0.73],
          [o + dir * len * 0.57, y + dy * 0.54],
          [o + dir * len * 0.46, y + dy * 0.67],
          [o, y + 1],
        ]),
        dir < 0 ? pine[3] : pine[2],
      );
      // Bolsillos de nieve orientados hacia arriba: con agujas descubiertas entre ellos.
      if (j % 3 !== 1 || dir < 0) {
        let sx = o + dir * len * (0.15 + r() * 0.14),
          stride = len * (0.27 + r() * 0.24),
          ey = y + dy * 0.34;
        P(
          c,
          [
            [sx, y - 3],
            [sx + dir * stride * 0.38, y - 3.5],
            [sx + dir * stride * 0.75, ey - 1],
            [sx + dir * stride, ey],
            [sx + dir * stride * 0.68, ey + 1.5],
            [sx, y - 1],
          ],
          "#b7c8c4",
        );
        L(c, sx, y - 3, sx + dir * stride * 0.43, y - 2, "#e1e6da");
      }
      if (len > 6) R(c, end - dir * 2, y + dy, 2, 1, pine[1]);
    }
  }
  L(c, tr(top), top, tr(top) + 1, top + 6, pine[2]);
  R(c, tr(top) - 1, top + 2, 2, 2, "#d5dbcf");
}
function succulent(c, w, h, r, young) {
  const x = w >> 1,
    y = h - 2,
    bw = young ? 4 : 6,
    body = (xx, base, top, rad) => {
      P(
        c,
        [
          [xx - rad + 1, base],
          [xx - rad, top + 3],
          [xx - rad + 2, top],
          [xx + 1, top - 2],
          [xx + rad - 1, top + 1],
          [xx + rad, top + 4],
          [xx + rad - 1, base],
        ],
        cactus[0],
      );
      P(
        c,
        [
          [xx - rad + 1, base],
          [xx - rad + 1, top + 4],
          [xx - 1, top],
          [xx + 2, top + 1],
          [xx + rad - 2, top + 5],
          [xx + rad - 2, base],
        ],
        cactus[2],
      );
      L(c, xx - rad + 2, base - 2, xx - rad + 2, top + 4, cactus[3]);
      if (rad > 4) L(c, xx + 2, base - 2, xx + 2, top + 3, cactus[1]);
      for (let z = top + 5; z < base - 2; z += 5 + floor(r() * 4))
        R(c, xx - rad + 1 + floor(r() * rad), z, 1 + r() * 0.5, 1, cactus[4]);
    };
  const a = young ? 1 : 2;
  for (let i = 0; i < a; i++) {
    let dir = i ? 1 : -1,
      xx = x + dir * (w * 0.29 + r() * 2),
      base = y - h * (0.28 + i * 0.1),
      top = base - h * (0.19 + 0.13 * r());
    P(
      c,
      [
        [x, base],
        [xx - dir * 2, base - 2],
        [xx - dir * 3, base - 5],
        [xx + dir * 3, base - 5],
        [xx + dir * 3, base],
        [xx, base + 3],
        [x, base + 6],
      ],
      cactus[1],
    );
    body(xx, base - 1, top, young ? 2 : 4);
  }
  body(x, y, 3 + r() * 2, bw);
  if (!young && r() > 0.66) {
    O(c, x - 2, 4, 3, 2, "#a76555");
    R(c, x - 2, 2, 2, 1, "#deb88a");
  }
}
function sapling(c, t, v) {
  let q = rnd(11903 + v * 43),
    x = 18,
    y = 38;
  const points = [
    [x, y],
    [x - 1, y - 10],
    [x + 2, y - 21],
    [x + 1, y - 30],
  ];
  path(c, points, bark[1], 2);
  path(c, points.slice(1), bark[3]);
  for (let i = 0; i < 6; i++) {
    let s = i % 2 === 0 ? -1 : 1,
      yy = y - 6 - i * 4,
      dx = (11 + q() * 3) * (1 - i * 0.1) * s;
    L(c, x, yy, x + dx * 0.65, yy - 4, bark[2]);
    leaf(c, x + dx * 0.45, yy - 2, dx * 0.8, -4 - q() * 4, 2.6, pine[2], i % 3 ? "#8d9a54" : "#a2ac65");
    if (i % 2) leaf(c, x + dx * 0.54, yy - 3, dx * 0.28, -7, 2, pine[2], "#829555");
  }
}
function tiny(c, kind, v) {
  const x = 8,
    y = 13;
  if (kind === "cactus") {
    O(c, x, y - 4, 3, 4, cactus[1]);
    O(c, x - 1, y - 5, 2, 3, cactus[3]);
    O(c, x + 3, y - 7, 2, 2, cactus[2]);
    R(c, x - 1, y - 7, 1, 1, cactus[4]);
  } else if (kind === "abeto") {
    L(c, x, y, x, y - 10, bark[1]);
    for (let i = 0; i < 3; i++) {
      let k = 3 - i,
        j = y - 3 - i * 3;
      L(c, x, j, x - k, j + 2, pine[2]);
      L(c, x, j, x + k, j + 2, pine[3]);
    }
    R(c, x, y - 10, 1, 1, "#a0ac8b");
  } else {
    L(c, x, y, x - 1, y - 7, bark[2]);
    leaf(c, x - 1, y - 6, -5, -3, 1.8, "#597047", "#99aa65");
    leaf(c, x - 1, y - 6, 5, -5, 2, "#5c754c", "#a5b26d");
  }
}
function maskFor(img) {
  try {
    const data = img
      .getContext("2d", { willReadFrequently: true })
      .getImageData(0, 0, img.width, img.height).data;
    if (data.length !== img.width * img.height * 4) return null;
    const out = new Uint8Array(img.width * img.height);
    for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] > 48;
    return out;
  } catch {
    return null;
  }
}
function spec(t, forest) {
  const stage = t.fase ?? 2,
    v = clamp(floor((t.variante || 0) * 4), 0, 3),
    k = t.kind,
    key = `${k}/${stage}/${v}/${+forest}`;
  let slot = library.get(key);
  if (slot) return slot;
  let img, ax, ay;
  if (!stage) {
    img = sheet(17, 15);
    ax = 8;
    ay = 13;
    tiny(img.getContext("2d"), k, v);
  } else if (k === "roble" && stage === 2) {
    img = roble(t, forest);
    ax = 60;
    ay = 80;
    if (v === 0 || v === 3) {
      const a = sheet(img.width, img.height),
        c = a.getContext("2d");
      for (let i = 0; i < a.height; i++)
        c.drawImage(
          img,
          0,
          i,
          a.width,
          1,
          round((v === 0 ? 1 : -1) * 5 * ((a.height - i) / a.height) ** 2),
          i,
          a.width,
          1,
        );
      img = a;
    }
  } else {
    const young = stage === 1,
      w = k === "abeto" ? (young ? 28 : 57) : k === "cactus" ? (young ? 22 : 37) : 37,
      h = k === "abeto" ? (young ? 41 : 92) : k === "cactus" ? (young ? 25 : 62) : 40;
    img = sheet(w, h);
    ax = w >> 1;
    ay = h - 2;
    const c = img.getContext("2d"),
      r = rnd(17623 + v * 739);
    if (k === "abeto") conifer(c, w, h, r, young);
    else if (k === "cactus") succulent(c, w, h, r, young);
    else sapling(c, t, v);
  }
  // Dos mechones cambian un píxel con viento; ni se rota el tronco ni se mueve su máscara de selección.
  const a = maskFor(img);
  let breeze = null;
  if (k !== "cactus" && stage !== 0) {
    breeze = sheet(img.width, img.height);
    let c = breeze.getContext("2d");
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = "source-atop";
    let ts = [
      [0.28, 0.37],
      [0.68, 0.3],
    ];
    for (let [u, y] of ts) {
      let xx = floor(u * img.width),
        yy = floor(y * img.height),
        sw = min(8, img.width - xx - 1);
      c.drawImage(img, xx, yy, sw, 4, xx + 1, yy, sw, 4);
    }
    c.globalCompositeOperation = "source-over";
  }
  slot = { img, wind: breeze, alpha: a, ax, ay };
  library.set(key, slot);
  return slot;
}
export function plantShape(t, biome) {
  const forest = t.kind === "roble" && biome === "TEMPLATE",
    m = spec(t, forest),
    stage = t.fase ?? 2;
  const scale = clamp(t.alto / (t.kind === "abeto" ? 80 : t.kind === "roble" ? 64 : 48), 0.79, 1.23);
  let W, H;
  if (stage !== 2) {
    H = round(m.img.height * (stage === 0 ? 0.82 : 0.94) * scale);
    W = round((m.img.width * H) / m.img.height);
  } else if (t.kind === "roble") {
    H = round(clamp(t.alto * (forest ? 1.55 : 1.26), 53, 115));
    W = round(H * (forest ? 1.49 : 1.63));
  } else {
    H = round(t.alto * (t.kind === "abeto" ? 1.16 : 1.04));
    W = round((m.img.width / m.img.height) * H);
  }
  return { m, W, H, x0: round((W * m.ax) / m.img.width), y0: round((H * m.ay) / m.img.height) };
}
export function botanicalHit(shape, dx, dy) {
  const { m, W, H, x0, y0 } = shape,
    u = floor(((dx + x0) * m.img.width) / W),
    v = floor(((dy + y0) * m.img.height) / H);
  if (u < 0 || v < 0 || u >= m.img.width || v >= m.img.height) return false;
  return m.alpha ? !!m.alpha[v * m.img.width + u] : abs(dx) <= max(2, W * 0.05) && dy < 1 && dy > -H * 0.76;
}
function roots(c, p, t, x, y) {
  const count = t.fase === 0 ? 1 : t.fase === 1 ? 2 : 5,
    size = t.fase === 0 ? 0.23 : t.fase === 1 ? 0.5 : 1;
  const pattern = [
    [
      [0, 0],
      [-3, 6],
      [-7, 10],
      [-12, 12],
      [-16, 18],
      [-22, 20],
    ],
    [
      [1, 1],
      [3, 8],
      [9, 10],
      [11, 14],
      [16, 14],
      [23, 19],
    ],
    [
      [-6, 9],
      [-7, 16],
      [-5, 19],
      [-8, 23],
    ],
    [
      [9, 11],
      [7, 16],
      [11, 23],
      [11, 29],
    ],
    [
      [1, 4],
      [0, 14],
      [-2, 20],
      [0, 26],
    ],
  ];
  for (let k = 0; k < count; k++) {
    let pts = pattern[k];
    for (let j = 1; j < pts.length; j++) {
      let [a, b] = pts[j - 1],
        [d, e] = pts[j],
        n = max(abs(d - a), abs(e - b));
      for (let i = 0; i <= n; i++) {
        let u = round((a + ((d - a) * i) / n) * size),
          v = round((b + ((e - b) * i) / n) * size),
          id = p.tileAtPx(t.x + u, t.y + v);
        if (id === 1 || id === 2 || id === 4) {
          R(c, x + u, y + v, 1, 1, k % 2 ? "#6b5744" : "#554c3d");
          if (j < 3 && k < 2 && p.tileAtPx(t.x + u, t.y + v - 1) === id)
            R(c, x + u, y + v - 1, 1, 1, "#9e825d");
        }
      }
    }
  }
}
export function canopy(c, p, t, x, y, time, wind, rootsOn) {
  const sh = plantShape(t, p.biomeAt(t.x)),
    m = sh.m;
  if (rootsOn) roots(c, p, t, x, y);
  const sway = abs(wind) > 7 && floor(time * 2 + t.variante * 9) % 4 === 1;
  c.imageSmoothingEnabled = false;
  c.drawImage((sway && m.wind) || m.img, x - sh.x0, y - sh.y0, sh.W, sh.H);
}
export function herb(c, t, x, y) {
  let q = rnd(round(t.x * 7 + t.variante * 119));
  if (t.kind === "hierba") {
    let h = 5 + q() * 3;
    for (let i = 0; i < 10; i++) {
      let a = (i - 4.5) / 4.5,
        d = (0.55 + 0.45 * q()) * h * (1 - 0.26 * abs(a)),
        b = x + a * 2.9,
        tip = b + a * (2.3 + q() * 2);
      P(
        c,
        [
          [b - 1, y],
          [b, y - 2],
          [tip, y - d],
          [b + 1, y - 3],
          [b + 1, y],
        ],
        i % 4 === 2 ? "#a8ac62" : i % 2 ? "#728049" : "#566947",
      );
    }
    if (t.variante > 0.5) {
      L(c, x + 1, y - 2, x + 4, y - h - 2, "#9c9759");
      R(c, x + 4, y - h - 3, 2, 1, "#bdac73");
    }
    return true;
  }
  if (t.kind === "matorral") {
    for (let i = -2; i <= 2; i++) {
      const dx = i * 3,
        dy = 3 + q() * 5;
      L(c, x, y, x + dx, y - dy, "#666548");
      leaf(c, x + dx * 0.6, y - dy * 0.6, dx * 0.7 - 1, -3, 1.5, "#69784c", "#a0a06a");
    }
    return true;
  }
  if (t.kind === "liquen") {
    for (let j = 0; j < 8; j++) {
      let u = x - 5 + q() * 9,
        v = y - 1 - q() * 2;
      O(c, u, v, 2 + q() * 2, 1.5, "#65776a");
      R(c, u - 1, v - 1, 2, 1, j % 2 ? "#a7b396" : "#8d9d84");
    }
    return true;
  }
  return false;
}
// Las plantas bajas comparten máscara y dibujo, no un rectángulo invisible alrededor de una espiga.
const herbs = new WeakMap();
export function herbShape(t) {
  if (!["hierba", "liquen", "matorral"].includes(t.kind)) return null;
  let shape = herbs.get(t);
  if (shape) return shape;
  const img = sheet(23, 17),
    ax = 11,
    ay = 15;
  herb(img.getContext("2d"), t, ax, ay);
  const m = { img, ax, ay, alpha: maskFor(img) };
  shape = { m, W: 23, H: 17, x0: ax, y0: ay };
  herbs.set(t, shape);
  return shape;
}
