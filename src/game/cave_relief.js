/** Relieves comunes v1. Capa puramente visual, distinta del inventario hidráulico.
 * Un mapa de aire NATURAL, no de casillas exploradas. Guardamos qué edición del mapa
 * le tocó al cuerpo; nunca semillas nuevas para un túnel que abra el jugador. */
import { TILE, BEDROCK, STONE } from "./world.js";
import { hash2, wrap } from "./util.js";

export const RELIEF_REACH = 7; // Pasos ortogonales por el hueco, nunca a través de un muro.
const bottom = 0,
  top = 1,
  left = 2,
  right = 3,
  back = 4,
  closed = 255;
const mx = [0, 0, -1, 1, 0],
  my = [1, -1, 0, 0, 0];
const host = (t) => t > 0 && t < BEDROCK;
const tag = (p) => ({ v: 1, seed: p.seed, w: p.widthTiles, h: p.heightTiles });

/** Después del amarre inicial, menas y estructuras estáticas; ANTES de aplicar las roturas.
 * En una vuelta sólo se admite nuestro propio sello (no basta la versión global de la partida). */
export function reliefSource(p, own, historical) {
  const t = own?.relief;
  if (
    p.rotos.size ||
    ((historical || own) &&
      !(t?.v === 1 && t.seed === p.seed && t.w === p.widthTiles && t.h === p.heightTiles))
  )
    return null;
  const raw = p.tiles.slice(),
    w = p.widthTiles;
  // El cuarto de la cúpula D-12 y su talla NO son una galería. La reserva es local en X e Y:
  // una caverna entera varios estratos bajo una instalación sí ha de tener relieve.
  for (const q of p.ruins || [])
    if (q.kind === "dome") {
      for (let y = q.ty - 4; y < q.ty; y++)
        for (let dx = -2; dx <= 2; dx++) raw[y * w + wrap(q.tx + dx, w)] = closed;
    }
  return raw;
}

const skinOf = (b, f) =>
  b === "ICE_WASTE" || b === "TUNDRA"
    ? "rime"
    : b === "HOT_WASTE" || b === "VOLCANIC"
      ? "basalt"
      : b === "REGOLITH" || b === "BARREN"
        ? "schist"
        : b === "DESERT"
          ? "sandfold"
          : f === top
            ? "teeth"
            : "blades";

export function layRelief(p, raw, grotto) {
  if (!raw) return null;
  const w = p.widthTiles,
    h = p.heightTiles,
    cols = Array.from({ length: w }, () => []),
    mask = new Uint8Array(raw.length),
    trays = Array.from({ length: 32 }, () => []),
    reach = RELIEF_REACH;
  // La terraza especial de 0.54.5 mantiene exactamente su salida original, incluso al
  // leer una mina donde ya no exista ese bloque. No reorientamos la sala a la broca.
  for (const q of grotto?.lips || []) if (q.built) raw[q.y * w + q.x] = STONE;
  const near = (k, f) =>
    f === bottom
      ? k + w
      : f === top
        ? k - w
        : f === left
          ? k % w === 0
            ? k + w - 1
            : k - 1
          : k % w === w - 1
            ? k - w + 1
            : k + 1;
  // Primero afloramientos en el contorno (sin fijarlos a mineral), luego paños del fondo
  // en las grandes bóvedas. La prioridad irregular depende de la semilla, no del PRNG de juego.
  for (let x = 0; x < w; x++)
    for (let y = Math.floor(p.crustY[x] / TILE) + 1; y < h - 1; y++) {
      const k = y * w + x;
      if (raw[k]) continue;
      mask[k] = 1;
      const edge =
        host(raw[k + w]) || host(raw[k - w]) || host(raw[near(k, left)]) || host(raw[near(k, right)]);
      trays[(edge ? 0 : 16) + Math.min(15, Math.floor(hash2(x, y, p.seed ^ 0x67b4ae3) * 16))].push(k);
    }
  // Un recorrido local por ancla. La cola máxima cabe en un rombo; el bit temporal se
  // retira sólo en sus celdas. Ni censo por fotograma ni un lienzo por cámara.
  const wave = new Int32Array(1 + 2 * reach * (reach + 1));
  let size = 0,
    count = 0;
  function add(k) {
    if ((mask[k] & 5) === 1) {
      mask[k] |= 6;
      wave[size++] = k;
    }
  }
  function cover(k) {
    size = 0;
    add(k);
    let i = 0;
    for (let d = 0; d < reach; d++) {
      const end = size;
      if (i === end) break;
      for (; i < end; i++) {
        const u = wave[i];
        add(u - w);
        add(u + w);
        add(near(u, left));
        add(near(u, right));
      }
    }
    for (i = 0; i < size; i++) mask[wave[i]] &= ~4;
  }
  for (const tray of trays)
    for (const k of tray) {
      if (mask[k] & 2) continue;
      const x = k % w,
        y = Math.floor(k / w),
        val = Math.floor(hash2(x, y, p.seed ^ 0x4519bc7) * 65536);
      let f = back;
      // Si hay dos apoyos, alternan suelo y techo. Laterales sólo si no se puede ahí.
      for (const side of val & 1 ? [top, bottom, left, right] : [bottom, top, right, left])
        if (host(raw[near(k, side)])) {
          f = side;
          break;
        }
      const mat = f === back ? 0 : raw[near(k, f)],
        ext = f === left || f === right ? k + w : near(k, right);
      const pair = !!(mask[ext] & 1) && (f === back || raw[near(ext, f)] === mat);
      cols[x].push({ x, y, f, k: skinOf(p.biomeMap[x], f), v: (val >>> 4) & 7, mat, pair });
      count++;
      cover(k);
    }
  return { stamp: tag(p), cols, count };
}
export function reliefAlive(p, q, part = 0) {
  if (part && !q.pair) return false;
  const side = q.f === left || q.f === right,
    x = q.x + (side ? 0 : part),
    y = q.y + (side ? part : 0);
  return !p.tileAt(x, y) && (q.f === back || p.tileAt(x + mx[q.f], y + my[q.f]) === q.mat);
}
