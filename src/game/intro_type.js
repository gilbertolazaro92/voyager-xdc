/** Letra de los intertítulos: caja baja de 9 filas sobre la misma rejilla del juego.
 * Ancho proporcional: se conservan la coma, la tilde, el descendente de la j y las minúsculas. */
import { getAssets } from "./assets.js";
const lower = {
  a: "00 00 0e 01 0f 11 0f",
  b: "10 10 1e 11 11 11 1e",
  c: "00 00 0e 10 10 10 0e",
  d: "01 01 0f 11 11 11 0f",
  e: "00 00 0e 11 1f 10 0e",
  f: "06 08 1c 08 08 08 08",
  g: "00 00 0f 11 11 11 0f 01 0e",
  h: "10 10 1e 11 11 11 11",
  i: "04 00 0c 04 04 04 0e",
  j: "02 00 06 02 02 02 02 12 0c",
  k: "10 10 12 14 18 14 12",
  l: "0c 04 04 04 04 04 0e",
  m: "00 00 1a 15 15 15 15",
  n: "00 00 1e 11 11 11 11",
  o: "00 00 0e 11 11 11 0e",
  p: "00 00 1e 11 11 11 1e 10 10",
  q: "00 00 0f 11 11 11 0f 01 01",
  r: "00 00 16 19 10 10 10",
  s: "00 00 0f 10 0e 01 1e",
  t: "08 08 1e 08 08 08 06",
  u: "00 00 11 11 11 11 0f",
  v: "00 00 11 11 11 0a 04",
  w: "00 00 11 11 15 15 0a",
  x: "00 00 11 0a 04 0a 11",
  y: "00 00 11 11 11 11 0f 01 0e",
  z: "00 00 1f 02 04 08 1f",
  ",": "00 00 00 00 00 00 04 08",
  ":": "00 00 04 00 00 04 00",
  "!": "04 04 04 04 04 00 04",
  "/": "01 01 02 04 08 10 10",
};
const atlas = new Map();
function glyph(ch) {
  if (atlas.has(ch)) return atlas.get(ch);
  const [base, accent] = ch.normalize("NFD");
  let pixels = [];
  if (lower[base]) {
    lower[base].split(" ").forEach((s, y) => {
      const n = parseInt(s, 16);
      for (let x = 0; x < 5; x++) if (n & (16 >> x)) pixels.push([x, y]);
    });
  } else {
    const rows = getAssets().font[base] || [];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === "#") pixels.push([x, y]);
    });
  }
  if (accent === "\u0301") {
    if (base === "i") pixels = pixels.filter(([, y]) => y !== 0);
    pixels.push([2, 0], [3, -1]);
  }
  if (accent === "\u0303") pixels.push([0, 0], [1, -1], [2, -1], [3, 0], [4, -1]);
  const lo = pixels.length ? Math.min(...pixels.map((q) => q[0])) : 0,
    hi = pixels.length ? Math.max(...pixels.map((q) => q[0])) : 1;
  const g = { w: hi - lo + 1, spans: [] }; // rasterizar tramos contiguos, no píxeles sueltos, en cada fotograma
  for (let y = -2; y <= 9; y++) {
    let a = null;
    for (let x = lo; x <= hi + 1; x++) {
      const hit = pixels.some((q) => q[0] === x && q[1] === y);
      if (hit && a === null) a = x;
      if (!hit && a !== null) {
        g.spans.push([a - lo, y, x - a]);
        a = null;
      }
    }
  }
  atlas.set(ch, g);
  return g;
}
export function typeWidth(text, k) {
  return Math.max(0, [...text].reduce((n, ch) => n + glyph(ch).w + 1, 0) - 1) * k;
}
export function typeLine(c, text, x, y, k, color, shadow = true) {
  x = Math.round(x);
  y = Math.round(y);
  const draw = (dx, dy, tint) => {
    let u = x + dx;
    c.fillStyle = tint;
    for (const ch of text) {
      const g = glyph(ch);
      for (const [i, j, w] of g.spans) c.fillRect(u + k * i, y + k * j + dy, w * k, k);
      u += (g.w + 1) * k;
    }
  };
  if (shadow) draw(1, Math.max(1, Math.floor(k * 0.48)), "#14232a");
  draw(0, 0, color);
}
export function typeWrap(text, k, width) {
  const lines = [];
  let s = "";
  for (const word of text.split(" ")) {
    let q = s ? s + " " + word : word;
    if (s && typeWidth(q, k) > width) {
      lines.push(s);
      q = word;
    }
    s = q;
  }
  if (s) lines.push(s);
  return lines;
}
