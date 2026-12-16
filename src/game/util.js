/** Utilidades deterministas: PRNG con semilla, ruido valor y operaciones basicas. */

/** PRNG mulberry32: misma semilla, mismo resultado en cualquier dispositivo. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash entero estable para coordenadas. */
export function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fade = (t) => t * t * (3 - 2 * t);

/** Ruido valor 2D suave en [0,1]. */
export function valueNoise2(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = fade(x - xi), yf = fade(y - yi);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf;
}

/** Ruido valor 1D suave en [0,1] (para perfiles de superficie). */
export function valueNoise1(x, seed) {
  const xi = Math.floor(x), xf = fade(x - xi);
  return hash2(xi, 0, seed) * (1 - xf) + hash2(xi + 1, 0, seed) * xf;
}

/** Suma de octavas (fBm) 1D normalizada a [0,1]. */
export function fbm1(x, seed, octaves = 4, lacunarity = 2, gain = 0.5) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise1(x * freq, seed + i * 7919);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

/** Suma de octavas (fBm) 2D normalizada a [0,1]. */
export function fbm2(x, y, seed, octaves = 3, lacunarity = 2, gain = 0.5) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2(x * freq, y * freq, seed + i * 6151);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Aproxima un valor hacia un objetivo con una constante temporal (independiente del frame). */
export const approach = (current, target, rate, dt) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

/** Envuelta modulo positiva: el planeta es un cilindro, el este conecta con el oeste. */
export const wrap = (v, size) => ((v % size) + size) % size;

function hexARgb(h) {
  const v = parseInt(String(h).slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/**
 * Mezcla dos colores hexadecimales: `t` a 0 devuelve el primero y a 1 el
 * segundo. Con esto las paletas de dos biomas vecinos se funden en la
 * frontera en vez de cambiar de golpe.
 */
export function mezclaHex(a, b, t) {
  if (!(t > 0)) return a;
  if (t >= 1) return b;
  const A = hexARgb(a), B = hexARgb(b);
  return "#" + [0, 1, 2].map((i) => clamp(Math.round(A[i] + (B[i] - A[i]) * t), 0, 255)
    .toString(16).padStart(2, "0")).join("");
}

/** Distancia en x considerando la vuelta al mundo. */
export function wrapDelta(a, b, size) {
  let d = wrap(b - a, size);
  if (d > size / 2) d -= size;
  return d;
}
