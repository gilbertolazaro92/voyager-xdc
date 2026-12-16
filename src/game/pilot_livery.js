/** Distintivo v1. Contrato permanente: origen acordado + identidad opaca del adjunto.
 * Ni el reloj, el nombre, la sesión de radio, otros pilotos ni el orden de llegada intervienen.
 * No es una credencial: no debe conceder acceso ni usarse como clave de autoría. */
import { actorOK } from "./expedition_log.js";
const hues = [
  ["Coral", "Coral", 239, 116, 108],
  ["Cobre", "Copper", 225, 135, 86],
  ["Ámbar", "Amber", 241, 170, 76],
  ["Oro", "Gold", 224, 196, 89],
  ["Lima", "Lime", 174, 204, 94],
  ["Helecho", "Fern", 122, 189, 102],
  ["Jade", "Jade", 80, 195, 142],
  ["Turquesa", "Teal", 74, 195, 180],
  ["Glaciar", "Glacier", 83, 199, 213],
  ["Celeste", "Sky", 104, 177, 227],
  ["Azul", "Blue", 110, 147, 233],
  ["Índigo", "Indigo", 142, 135, 229],
  ["Lavanda", "Lavender", 177, 143, 228],
  ["Orquídea", "Orchid", 207, 133, 208],
  ["Rosa", "Rose", 226, 137, 174],
  ["Granada", "Garnet", 220, 106, 139],
];
// Plantillas de calado (negativo de la tinta). La geometría se reconoce también en gris.
const cuts = [
  [
    "Barra",
    "Bar",
    ["....###....", "....###....", "....###....", "....###....", "....###...."],
  ],
  [
    "Gemelas",
    "Twin bars",
    ["..##...##..", "..##...##..", "..##...##..", "..##...##..", "..##...##.."],
  ],
  [
    "Chevrón",
    "Chevron",
    [".....####..", "...####....", ".####......", "...####....", ".....####.."],
  ],
  [
    "Rombo",
    "Diamond",
    ["....###....", "...#####...", "..#######..", "...#####...", "....###...."],
  ],
  [
    "Escalera",
    "Steps",
    ["......####.", "......####.", "...####....", ".###.......", ".###......."],
  ],
  [
    "Damero",
    "Checks",
    ["###...###..", "###...###..", "...###...##", "...###...##", "###...###.."],
  ],
];
const masks = cuts.map(([, , rows]) =>
  rows.map((row) =>
    Array.from(row.matchAll(/#+/g), (m) => [m.index, m.index + m[0].length]),
  ),
);
const hex = (a) => "#" + a.map((n) => n.toString(16).padStart(2, "0")).join("");
export function pilotLivery(room, by) {
  if (typeof room !== "string" || !/^[a-f0-9]{24}$/.test(room) || !actorOK(by))
    return null;
  let z = 0x811c9dc5;
  const key = "voyager.livery/1/" + room + "/" + by;
  for (let i = 0; i < key.length; i++)
    z = Math.imul(z ^ key.charCodeAt(i), 0x01000193);
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  z = (z ^ (z >>> 16)) >>> 0;
  const hue = z & 15,
    mark = (z >>> 16) % cuts.length;
  const rgb = hues[hue]
    .slice(2)
    .map((n, i) => n + 2 * ((z >>> (4 + 3 * i)) & 7) - 7);
  return Object.freeze({
    hue,
    mark,
    color: hex(rgb),
    light: hex(rgb.map((n) => ((n * 2 + 253) / 3) | 0)),
    dark: hex(rgb.map((n) => ((n * 2 + 33) / 5) | 0)),
  });
}
/**
 * 1.5.3 · Librea de facción: el mismo dibujo (color + patrón) con los mismos
 * valores, pero derivada de la facción y no del piloto. Se recalcula siempre,
 * así que la personal nunca se guarda y no hay nada que restaurar al salir.
 */
export function liveryOf(hue, mark, seed = "") {
  if (!Number.isInteger(hue) || hue < 0 || hue >= hues.length) return null;
  if (!Number.isInteger(mark) || mark < 0 || mark >= cuts.length) return null;
  let z = 0x811c9dc5;
  const key = "voyager.faction-livery/1/" + seed;
  for (let i = 0; i < key.length; i++)
    z = Math.imul(z ^ key.charCodeAt(i), 0x01000193);
  z = (z ^ (z >>> 16)) >>> 0;
  const rgb = hues[hue].slice(2).map((n, i) => n + 2 * ((z >>> (4 + 3 * i)) & 7) - 7);
  return Object.freeze({
    hue,
    mark,
    color: hex(rgb),
    light: hex(rgb.map((n) => ((n * 2 + 253) / 3) | 0)),
    dark: hex(rgb.map((n) => ((n * 2 + 33) / 5) | 0)),
  });
}

export function liveryName(p, en = false) {
  return p ? hues[p.hue][en ? 1 : 0] + " · " + cuts[p.mark][en ? 1 : 0] : "";
}
// Serigrafía por hileras enteras, sin filtros sobre el dibujo completo. skew desplaza
// sólo la fila superior para que la franja siga la placa; no requiere otro sprite en caché.
export function paintBand(c, p, x, y, w = 11, h = 5, skew = 0) {
  if (!p) return;
  // 1.5.3 · En franjas grandes (la bandera de facción) el patrón se lee mejor si
  // el negativo va en el tono oscuro del propio color y no en tinta fija.
  const big = h >= 24;
  x = Math.round(x);
  y = Math.round(y);
  const pattern = masks[p.mark];
  for (let j = 0; j < h; j++) {
    const start = x + Math.round((skew * (h - 1 - j)) / Math.max(1, h - 1));
    const row = Math.min(4, Math.floor(((j + 0.5) * 5) / h));
    c.fillStyle = j === 0 ? p.light : j === h - 1 && h > 5 ? p.dark : p.color;
    c.fillRect(start, y + j, w, 1);
    c.fillStyle = big ? p.dark : "#20303b";
    for (const [a, b] of pattern[row]) {
      const left = Math.round((w * a) / 11),
        right = Math.round((w * b) / 11);
      if (right > left) c.fillRect(start + left, y + j, right - left, 1);
    }
  }
}
