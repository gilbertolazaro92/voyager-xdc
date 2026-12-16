/** Sólo consultas: ninguna búsqueda coloca bloques, abre túneles o seca líquidos. */
import { TILE } from "./world.js";
import { occupied } from "./actor_terrain.js";
import { ROOMS, HATCH } from "./habitat.js";
import { LOG_X } from "./ice_beacon.js";
import { clamp, wrap, wrapDelta } from "./util.js";
const T = TILE,
  eps = 0.0001;
export const deckId = (a) => a?.orbital || a?.site || (a ? "N-01" : "");
export function sameDeck(q, a) {
  return q.room === (a?.room || "") && q.site === deckId(a);
}
export function returnDepth(p, x, y) {
  return Math.max(0, Math.round((y - p.crustY[wrap(Math.floor(x / T), p.widthTiles)]) / T));
}
function deckAnchor(a) {
  const spec = ROOMS[a.room],
    can = (x) => spec.items.every(([, at]) => Math.abs(at - x) > 29) && (!a.site || Math.abs(x - LOG_X) > 23);
  const x = clamp(Math.round(a.x), 14, spec.width - 14);
  for (let d = 0; d < spec.width; d++)
    for (const at of d ? [x - d, x + d] : [x])
      if (at >= 14 && at <= spec.width - 14 && can(at)) return { x: at, y: 0 };
  return null;
}
function dry(p, x, y, h) {
  if (!p.lava?.cells.size && !p.water?.cells.size) return true;
  const w = p.widthTiles,
    top = Math.max(0, Math.floor((y - h) / T)),
    end = Math.min(p.heightTiles - 1, Math.floor(y / T));
  for (let j = top; j <= end; j++)
    for (let i = Math.floor((x - 8 + eps) / T); i <= Math.floor((x + 8 - eps) / T); i++) {
      const k = j * w + wrap(i, w),
        heat = p.lava?.at(k) || 0,
        wet = p.water?.at(k) || 0;
      if ((heat && y >= (j + 1) * T - heat - eps) || (wet && y > (j + 1) * T - wet + eps)) return false;
    }
  return true;
}
function iceAt(p, col) {
  const s = p.sheet,
    k = s?.cols.get(wrap(col, p.widthTiles))?.lid;
  return k >= 0 ? s.topY(k) : Infinity;
}
export function safeAnchor(s, x, y, arrival = false) {
  const p = s.planet,
    h = s.player.h;
  if (!Number.isFinite(x + y) || y <= 0 || y > p.heightTiles * T) return false;
  const row = Math.round(y / T),
    l = Math.floor((x - 8 + eps) / T),
    r = Math.floor((x + 8 - eps) / T);
  for (let i = l; i <= r; i++)
    if (!(Math.abs(y - row * T) < 0.001 && p.tileAt(i, row)) && Math.abs(iceAt(p, i) - y) > 0.001) return false;
  if (occupied(p, x, y, 16, h) || !dry(p, x, y, h)) return false;
  const near = (xx, yy, radius) => Math.abs(wrapDelta(x, xx, p.width)) < radius && Math.abs(y - yy) < 38;
  if (!arrival && s.ship && near(s.ship.doorFoot, s.ship.doorFootY, 29)) return false;
  if (s.hab && near(s.hab.x + HATCH, s.hab.door, 30)) return false;
  if (s.ruins?.some((v) => near(v.doorX, v.door, 31))) return false;
  if (s.site && near(s.site.terminalX, p.surfaceAt(s.site.terminalX), 27)) return false;
  return true;
}
/** El borde abierto de esta cuenca. Sólo se consideran apoyos alcanzables desde
 * el cielo, nunca una cavidad separada al otro lado de una pared. Es también
 * el respaldo si una brecha se vuelve a helar y no queda suelo seco debajo. */
export function skyShore(s, from, arrival = false) {
  const p = s.planet,
    w = p.widthTiles,
    c = wrap(Math.floor(from.x / T), w);
  let best = null,
    score = Infinity;
  for (let d = 0; d <= Math.ceil(w / 2); d++) {
    if ((Math.max(0, d - 1) * T) ** 2 > score) break;
    for (const i of d ? [c - d, c + d] : [c]) {
      const col = wrap(i, w),
        x = (col + 0.5) * T,
        y = Math.min(p.surfaceAt(x), iceAt(p, col));
      const k = wrapDelta(from.x, x, p.width) ** 2 + (from.y - y) ** 2;
      if (k >= score || !safeAnchor(s, x, y, arrival)) continue;
      score = k;
      best = { x, y };
    }
  }
  return best;
}
/** Búsqueda por pasos de traje en aire comunicado, con costura cilíndrica. Se
 * explora una corona completa antes de desempatar por distancia geométrica.
 * Desde una caída en líquido se permite salir de él, nunca apoyar la caja ahí. */
export function fieldAnchor(s, from, fall = from) {
  const p = s.planet,
    w = p.widthTiles,
    h = p.heightTiles,
    cy = clamp(Math.round(from.y / T), 1, h),
    cx = wrap(Math.floor(from.x / T), w);
  const ice = iceAt(p, cx);
  if (Math.abs(ice - from.y) < 0.04 && safeAnchor(s, from.x, ice)) return { x: wrap(from.x, p.width), y: ice };
  const origY = Math.round(from.y / T) * T;
  if (Math.abs(origY - from.y) < 0.04 && safeAnchor(s, from.x, origY))
    return { x: wrap(from.x, p.width), y: origY };
  let seen = new Uint8Array(w * (h + 1)),
    queue = new Int32Array(seen.length),
    head = 0,
    tail = 0;
  const px = (x) => (x + 0.5) * T,
    add = (x, y) => {
      if (y < 1 || y > h) return;
      x = wrap(x, w);
      const k = y * w + x;
      if (seen[k]) return;
      seen[k] = 1;
      if (!occupied(p, px(x), y * T, 16, s.player.h)) queue[tail++] = k;
    };
  // El punto físico puede estar entre dos filas o sobre una placa fraccionaria.
  // No sembrar al otro lado de una pared o losa de un bloque.
  add(cx, cy);
  if (!tail) add(cx, clamp(Math.floor(from.y / T), 1, h));
  if (!tail) add(cx, clamp(Math.ceil(from.y / T), 1, h));
  if (!tail && from.y < 16) add(cx, 1);
  const cave = (fall.depth ?? returnDepth(p, fall.x, fall.y)) >= 2;
  let alternate = null;
  while (head < tail) {
    let end = tail,
      best = null,
      bd = Infinity,
      other = null,
      od = Infinity;
    while (head < end) {
      const k = queue[head++],
        x = k % w,
        y = Math.floor(k / w),
        xx = px(x),
        lid = iceAt(p, x),
        yy = lid >= y * T && lid < (y + 1) * T ? lid : y * T;
      if (safeAnchor(s, xx, yy)) {
        const d = wrapDelta(from.x, xx, p.width) ** 2 + (from.y - yy) ** 2;
        if (returnDepth(p, xx, yy) >= 2 === cave) {
          if (d < bd) {
            bd = d;
            best = { x: xx, y: yy };
          }
        } else if (d < od) {
          od = d;
          other = { x: xx, y: yy };
        }
      }
      add(x, y + 1);
      add(x - 1, y);
      add(x + 1, y);
      add(x, y - 1);
    }
    if (best) return best;
    if (!alternate && other) alternate = other;
  }
  // Una lengua de lava puede cubrir todo el suelo de la cueva: su propia boca
  // comunicada prima sobre una repisa cercana en una cavidad sellada distinta.
  return alternate || skyShore(s, from);
}
export function fallSite(s) {
  const a = s.inside,
    p = s.player,
    x = a ? a.x : p.x,
    y = a ? 0 : p.y,
    depth = a ? 0 : returnDepth(s.planet, x, y);
  const fall = {
    x,
    y,
    depth,
    kind: a
      ? "deck"
      : p.inLava
        ? "lava"
        : p.medium?.deep
          ? "water"
          : depth >= 2
            ? "cave"
            : !p.onGround
              ? "air"
              : "surface",
  };
  return {
    star: s.starId,
    body: s.cuerpo.id,
    world: s.cuerpo.name,
    room: a?.room || "",
    site: deckId(a),
    fall,
    anchor: a ? deckAnchor(a) : fieldAnchor(s, fall),
  };
}
