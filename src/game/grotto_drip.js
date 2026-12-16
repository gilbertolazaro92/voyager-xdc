/** La gota es un gesto, no una fuente de WaterFlow. El impacto consulta el primer líquido
 * o sólido REAL bajo el anclaje. Dibujo, brillo y foley comparten fase, incluso al drenar. */
import { TILE, BEDROCK, ICE, SANDSTONE } from "./world.js";
import { wrapDelta } from "./util.js";
import { lampArea, wallRange } from "./headlamp.js";
import { nearSound } from "./sound_events.js";
const T = TILE,
  rock = (t) => t > 0 && t < BEDROCK;
export function formationAlive(p, q) {
  const roof = rock(p.tileAt(q.x, q.a - 1)) && !p.tileAt(q.x, q.a),
    floor = rock(p.tileAt(q.x, q.b)) && !p.tileAt(q.x, q.b - 1);
  switch (q.k) {
    case "drip":
    case "roots":
    case "tooth":
      return roof;
    case "fold":
      return roof && rock(p.tileAt(q.x + q.d, q.a + q.step - 1)) && !p.tileAt(q.x + q.d, q.a + q.step);
    case "pillar":
      return roof && floor;
    case "bubbles":
      return floor && p.tileAt(q.x, q.b) === ICE;
    case "fossil":
      return floor && p.tileAt(q.x, q.b) === SANDSTONE;
    case "tube":
      return floor && rock(p.tileAt(q.x + 1, q.b)) && !p.tileAt(q.x + 1, q.b - 1);
    default:
      return floor;
  }
}
export const tipLength = (q) => Math.min(26, (q.b - q.a) * 6, 13 + (q.v % 13));
export const beadX = (q) => 7 + (q.v % 3);
const period = (q) => [96, 120, 144, 180][q.v % 4]; // Todos dividen 1440; no hay ráfaga al cerrar el ciclo.
export const dripPhase = (q, t) => (t + q.v * 7) % period(q);
export function dripFrame(p, q, t) {
  if (!formationAlive(p, q)) return null;
  const tile = q.x,
    start = q.a * T + tipLength(q),
    x = tile * T + beadX(q),
    stop = Math.min(p.heightTiles - 1, q.b + 16),
    w = p.widthTiles;
  let y = start,
    wet = 0;
  for (let j = Math.floor(start / T); j <= stop; j++) {
    const k = j * w + tile,
      n = p.water?.at(k) || 0;
    if (p.tileAt(tile, j)) {
      y = j * T;
      break;
    }
    if (n) {
      wet = n;
      y = (j + 1) * T - n;
      break;
    }
    y = (j + 1) * T;
  }
  if (y <= start + 2 || y > stop * T) return null;
  const fall = Math.max(8, Math.min(62, Math.round(3 * Math.sqrt(y - start)))),
    phase = dripPhase(q, t),
    left = period(q) - phase;
  const drop = left <= fall ? start + (y - start) * (1 - left / fall) ** 2 : null;
  return {
    x,
    start,
    y,
    wet,
    drop,
    bead: left > fall && left < fall + 30,
    ring: wet && phase < 24 ? phase + 1 : 0,
  };
}
export function hearDrips(s) {
  const p = s.planet,
    g = p?.grotto;
  if (!g?.beds.length || lampArea(s) !== "cave") return;
  for (const q of g.forms) {
    if (
      q.k !== "drip" ||
      dripPhase(q, g.t) !== 0 ||
      Math.abs(wrapDelta(s.player.x, (q.x + 0.5) * T, p.width)) >= 236
    )
      continue;
    const f = dripFrame(p, q, g.t);
    if (f)
      nearSound(
        s,
        f.wet ? "cavePlink" : "caveTap",
        f.x,
        f.y,
        f.wet ? 0.9 : 0.65,
        236,
        0.91 + (q.v % 13) * 0.014,
      );
  }
}

// Alcance visual más corto que el acústico. Se prueba contra el AIRE actual, no contra
// la silueta de la cámara: una veta o un tapón intactos no se vuelven transparentes.
export function grottoEyes(s) {
  if ((!s.planet?.grotto && !s.planet?.relief) || lampArea(s) !== "cave") return null;
  const e = s.player;
  const p = s.planet,
    eye = { x: e.x, y: e.y - e.h * 0.67, lamp: s.lampOn, dir: e.facing, beds: [] };
  // Una vez a la vista, la sección continua de una cubeta se lee entera. Recortarla
  // celda a celda dibujaría muros verticales falsos en mitad del agua tras un labio.
  for (const q of p.grotto?.beds || []) {
    for (let j = 0; j < q.n; j++)
      if (seesStone(p, eye, (q.x + j + 0.5) * T, q.y * T + 2)) {
        eye.beds.push(q);
        break;
      }
  }
  return eye;
}
export function seesStone(p, eye, x, y) {
  if (!eye) return false;
  const dx = wrapDelta(eye.x, x, p.width),
    dy = y - eye.y,
    r = Math.hypot(dx, dy);
  return r < (eye.lamp ? 211 : 142) && (r < 1 || wallRange(p, eye.x, eye.y, dx / r, dy / r, r) >= r - 0.01);
}
