/** Faro de casco: sólo consulta la geometría. No modifica tiles, guardianes, inventario ni recursos. */
import { nightSurface, lowLuminosity } from './night_watch.js';
import { TILE } from "./world.js";
import { wrap } from "./util.js";

export function lampArea(s) {
  if (s.yard || s.viaje || s.air || s.returning) return "";
  const a = s.inside;
  if (a) return !a.moor && (a.site || a.orbital) ? a.room : "";
  const p = s.planet,
    e = s.player;
  if (!s.ship?.free || !p?.crustY || !e) return "";
  // El suelo actual baja al picar un pozo vertical; su silueta original no. Tampoco es una cueva una ladera a oscuras.
  const chest = e.y - e.h * 0.55,
    col = wrap(Math.floor(e.x / TILE), p.widthTiles);
  if (p.tileAtPx(e.x, chest)) return "";
  if (chest >= p.crustY[col] + 2) return "cave";
  if (s.ship.inOrbit) return "";
  if (nightSurface(s.hora)) return "surfaceNight";
  return lowLuminosity(s) ? "lowLightSurface" : "";
}
export function lampStep(s, c, freeB) {
  if (
    !lampArea(s) ||
    !s.game.worldVisible ||
    s.paused ||
    s.invOpen ||
    s.mapaAbierto ||
    s.supplyModal ||
    s.game.settings?.active
  )
    return false;
  const direct = c.lampPressed();
  if (!direct && !(c.lampAction() && (typeof freeB === "function" ? freeB() : freeB))) return false;
  s.lampOn = !s.lampOn;
  s.game.audio.tone(s.lampOn ? 650 : 405, 0.035, "triangle", 0.11, "ui", "ui", "uiTick");
  s.hud.toast(s.game.i18n.t(s.lampOn ? "lampOn" : "lampOff"), s.lampOn ? "#f3c986" : "#acbbb5", 1.35);
  return true;
}

// Recorrido exacto por celdas; sobre un vértice también se comprueban los dos vecinos laterales.
export function wallRange(p, x, y, dx, dy, limit) {
  if (!p) return limit;
  let i = Math.floor(x / TILE),
    j = Math.floor(y / TILE);
  if (p.tileAt(i, j)) return 0;
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    stepX = sx ? TILE / Math.abs(dx) : Infinity,
    stepY = sy ? TILE / Math.abs(dy) : Infinity;
  let a = sx ? ((i + (sx > 0 ? 1 : 0)) * TILE - x) / dx : Infinity,
    b = sy ? ((j + (sy > 0 ? 1 : 0)) * TILE - y) / dy : Infinity;
  while (Math.min(a, b) < limit) {
    const t = Math.min(a, b);
    if (Math.abs(a - b) < 1e-8) {
      if (p.tileAt(i + sx, j) || p.tileAt(i, j + sy)) return Math.max(0, t);
      i += sx;
      j += sy;
      a += stepX;
      b += stepY;
    } else if (a < b) {
      i += sx;
      a += stepX;
    } else {
      j += sy;
      b += stepY;
    }
    if (p.tileAt(i, j)) return Math.max(0, t);
  }
  return limit;
}
export const LIGHT = { reach: 154, tilt: 0.11, spread: 0.54 };
export function penumbra(d, angle) {
  const u = d / LIGHT.reach,
    v = Math.abs(angle - LIGHT.tilt) / LIGHT.spread;
  if (u >= 1 || v >= 1) return 0;
  const a = 1 - v * v,
    f = 1 - u * u;
  return a * a * (0.58 + 0.42 * a) * (f * f * (0.8 + 0.2 * f));
}
export function catchesLight(p, o, dir, x, y) {
  const dx = x - o.x,
    dy = y - o.y,
    d = Math.hypot(dx, dy);
  const k = penumbra(d, Math.atan2(dy, dir * dx));
  return d >= 2 && k > 0 && wallRange(p, o.x, o.y, dx / d, dy / d, d) >= d - 0.005 ? k : 0;
}
