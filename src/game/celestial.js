/** Atlas esférico procedural: misma ficha, misma miniatura en cielo, mapa y tránsito.
 * Adaptación del planeta de luna.js (Perilunio): anillos delante/detrás, bandas, luz y tramado.
 * La caché es sólo de presentación y tiene tamaño acotado; sin imágenes descargadas. */
import { makeRng, clamp, mezclaHex } from "./util.js";
import { makeCanvas } from "./assets.js";

// PRNG separado. Agregar una apariencia no debe cambiar órbitas, tamaños ni terreno antiguos.
export function describeSystem(bodies) {
  const planets = bodies.filter((b) => b.kind === "planeta");
  for (const b of planets) {
    const rng = makeRng(b.seed ^ 0x157f46a9);
    const accent = ["#8bd6c8", "#c09ae2", "#e5af7d", "#86baee", "#ef997e", "#a6bc90"][Math.floor(rng() * 6)];
    b.tint = mezclaHex(b.tint, accent, 0.38);
    b.rings = rng() < 0.34;
    b.ringTilt = (rng() < 0.5 ? -1 : 1) * (0.15 + rng() * 0.26);
  }
  const hosts = planets.filter((b) => b.moons.length);
  if (hosts.length && !hosts.some((b) => b.rings)) hosts[hosts.length - 1].rings = true;
  if (hosts.length > 1 && hosts.every((b) => b.rings)) hosts[0].rings = false;
}
const CACHE = new Map(),
  R = 33,
  HALF = 70,
  SIZE = 2 * HALF + 1;
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function rgb(h) {
  const v = parseInt(h.slice(1), 16);
  return [v >>> 16, (v >>> 8) & 255, v & 255];
}
function swatch(base, light, warm = 0) {
  return (
    "#" +
    base
      .map((v, i) =>
        Math.round(
          clamp(
            v * light + (light > 1 ? 35 * (light - 1) : 0) + (i === 0 ? warm : i === 2 ? -warm : 0),
            0,
            255,
          ),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
function build(b) {
  const img = makeCanvas(SIZE, SIZE),
    c = img.getContext("2d");
  const rng = makeRng(b.seed ^ 0x89173),
    phase = rng() * 6.28,
    tilt = b.ringTilt || -0.23,
    co = Math.cos(tilt),
    si = Math.sin(tilt);
  const base = rgb(b.tint),
    bands = Array.from({ length: 16 }, () => rng() * 0.26 - 0.12);
  const ringA = rgb(mezclaHex(b.tint, "#e4c999", 0.63));
  const palette = Array.from({ length: 46 }, (_, i) => swatch(base, 0.29 + i * 0.028));
  const ringPalette = Array.from({ length: 30 }, (_, i) => swatch(ringA, 0.49 + i * 0.028, 3));
  for (let yy = (-R * 1.15) | 0; yy <= R * 1.15; yy++) {
    let color = null,
      x0 = 0;
    // Rellenos por tramos: sólo se hace una vez por identidad y no requiere lectura del canvas.
    for (let xx = -HALF; xx <= HALF + 1; xx++) {
      const nx = xx / R,
        ny = yy / R,
        sp = nx * nx + ny * ny;
      const u = nx * co + ny * si,
        v = -nx * si + ny * co;
      const q = Math.sqrt(u * u + (v * v) / 0.051),
        d = B[(xx & 3) + 4 * (yy & 3)] / 16 - 0.5;
      let col = null;
      const ring = b.rings && q > 1.23 && q < 1.97 && !(q > 1.52 && q < 1.62) && !(q > 1.85 && q < 1.88);
      if (sp <= 1) {
        const nz = Math.sqrt(1 - sp),
          lat = ny + 0.145 * nx + 0.09 * Math.sin(nx * 3.5 + phase) * nz;
        const band = Math.floor(15 + lat * 10.1 + 0.24 * Math.sin(lat * 16 + phase + nx * 5));
        const pattern =
          b.kind === "luna"
            ? 0.06 * Math.sin(phase + nx * 14) * Math.cos(ny * 11)
            : bands[((band % 16) + 16) % 16];
        let light = 0.48 + 0.73 * clamp(-0.54 * nx - 0.56 * ny + 0.65 * nz, 0, 1) + pattern;
        if (sp > 0.9 && nz - 0.7 * nx - 0.6 * ny > 0.56) light += 0.13;
        if (
          b.rings &&
          v > 0 &&
          Math.hypot(u, (v - 0.1) / 0.225) > 1.26 &&
          Math.hypot(u, (v - 0.1) / 0.225) < 1.85
        )
          light -= 0.21;
        col = palette[clamp(Math.round((light - 0.29) / 0.028 + d * 0.88), 0, 45)];
      }
      if (ring && (sp > 1 || v >= 0)) {
        let k = q < 1.39 ? 20 : q < 1.5 ? 13 : q < 1.75 ? 23 : q < 1.86 ? 16 : 11;
        if (v < 0) k -= 4;
        if (u > 0.6 && u < 1.38 && Math.abs(v) < 0.11) k -= 5;
        col = ringPalette[clamp(Math.round(k + d * 2), 0, 29)];
      }
      if (xx === HALF + 1) col = null;
      if (col !== color) {
        if (color) {
          c.fillStyle = color;
          c.fillRect(HALF + x0, HALF + yy, xx - x0, 1);
        }
        color = col;
        x0 = xx;
      }
    }
  }
  return img;
}
export function discFor(body) {
  if (!body) return null;
  const key = [body.kind, body.seed, body.tint, body.rings ? 1 : 0, body.ringTilt || 0].join(":");
  if (!CACHE.has(key)) {
    if (CACHE.size >= 24) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(key, build(body));
  }
  return CACHE.get(key);
}
export function drawBody(ctx, b, x, y, r) {
  if (!b || r < 1) return;
  const size = Math.max(3, Math.round((r * SIZE) / R));
  ctx.drawImage(discFor(b), Math.round(x - size / 2), Math.round(y - size / 2), size, size);
}
