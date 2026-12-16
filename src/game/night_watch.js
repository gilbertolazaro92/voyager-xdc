/** Reglas de luz exterior. El reloj y la geometría son los del mundo visitado; ningún recurso se gasta. */
import { TILE } from "./world.js";
import { cicloDia } from "./render.js";
export const LOW_LIGHT_DAYLIGHT = 0.65;
export const lowLuminosity = (s) => Number.isFinite(s?.view?.daylight) && s.view.daylight <= LOW_LIGHT_DAYLIGHT;
export function lowLightVisit(s) {
  return !!(s?.planet && s?.ship && lowLuminosity(s) && !s.ship.mooredWreck && !s.inside && !s.yard && !s.air && !s.viaje && !s.returning);
}
import { MODEL_SCALE } from "./actor_terrain.js";
import { clamp, wrapDelta } from "./util.js";

export const FLOOD_RANGE = 5 * TILE;
export const nightSurface = (hour) => Number.isFinite(hour) && cicloDia(hour).luz < 0.45;
const motionQuery = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const maneuver = new Set([
  "outside",
  "approach",
  "boarding",
  "closing",
  "ready",
  "ignition",
  "lift",
  "braking",
  "descent",
  "flare",
  "touchdown",
  "landed",
  "opening",
  "disembark",
]);
function surfaceShip(s) {
  return !!(
    s.planet &&
    s.ship &&
    !s.ship.inOrbit &&
    !s.ship.mooredWreck &&
    !s.inside?.orbital &&
    !s.yard &&
    !s.air &&
    !s.viaje
  );
}
export function outsideHull(s) {
  return !s.inside && surfaceShip(s);
}
export function workLightTarget(s) {
  const a = s.ship;
  if (lowLightVisit(s)) return a.altitude >= 0;
  return (
    surfaceShip(s) &&
    nightSurface(s.hora) &&
    a.altitude >= 0 &&
    a.altitude <= FLOOD_RANGE &&
    (maneuver.has(a.phase) || (a.phase === "flight" && a.padDeparture === true))
  );
}
// Sólo animación local. Cargar de noche enseña la postura ya alcanzada; no reproduce un servo fantasma.
export function rigPosition(s) {
  if (outsideHull(s)) return s.nightRig?.ship === s.ship ? s.nightRig.travel : +workLightTarget(s);
  return lowLightVisit(s) ? +workLightTarget(s) : 0;
}
export function stepWorkLights(s, dt, live) {
  if (!surfaceShip(s)) {
    s.nightRig = null;
    return;
  }
  const want = workLightTarget(s),
    ship = s.ship;
  let q = s.nightRig;
  if (!q || q.ship !== ship) {
    s.nightRig = { ship, travel: +want, want, quiet: !live };
    return;
  }
  if (s.inside) {
    q.travel = +want;
    q.want = want;
    q.quiet = true;
    return;
  } // La nave queda en el planeta, no se oye dentro de la sala.
  if (!live) {
    q.quiet = true;
    return;
  }
  if (q.want !== want) {
    q.want = want;
    const dx = ship.free ? wrapDelta(s.player.x, ship.x, s.planet.width) : 0;
    const dist = ship.free ? Math.hypot(dx, s.player.y - ship.y) : 0;
    if (!q.quiet && dist < 330)
      s.game.audio.play(want ? "lampDeploy" : "lampFold", 0.49 * (1 - dist / 330), clamp(dx / 200, -0.8, 0.8));
  }
  q.quiet = false;
  const motion = s.game.graphics?.options?.portalMotion;
  const reduce = motion === "reduce" || !!motionQuery?.matches;
  q.travel = reduce ? +want : clamp(q.travel + (want ? 1 : -1) * Math.max(0, dt) * 2.6, 0, 1);
}
// Mismo pivote del modelo VT-02, cuerpo comprimido sobre el tren e inclinación en la maniobra.
export function lampMount(ship, dir, travel) {
  const f = clamp(travel, 0, 1),
    u = f * f * (3 - 2 * f),
    ca = Math.cos(ship.tilt || 0),
    sa = Math.sin(ship.tilt || 0);
  const body =
    Math.round((ship.compression || 0) * 4) +
    (ship.engine > 0.74 ? Math.round(0.57 * Math.sin(ship.clock * 29)) : 0);
  const ax = dir > 0 ? 99 : -99,
    ay = dir > 0 ? -41 : -49;
  function pt(x, y) {
    y += body + 53;
    return { x: ship.x + (x * ca - y * sa) * MODEL_SCALE, y: ship.y + (-53 + x * sa + y * ca) * MODEL_SCALE };
  }
  return {
    dir,
    pin: pt(ax, ay),
    joint: pt(ax + dir * (2 + 5 * u), ay + 1 + 3 * u),
    eye: pt(ax + dir * (3 + 10 * u), ay + 1 + 8 * u),
  };
}
