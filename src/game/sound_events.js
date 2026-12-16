/** Escucha la simulación, nunca el dibujo. Los cambios de estado no se escriben en la ranura
 * ni se mezclan con la semilla. La mezcla y la distancia no cambian la jugabilidad. */
import {
  DIRT,
  GRASS,
  ASH,
  SAND,
  SANDSTONE,
  SNOW,
  ICE,
  CRYSTAL,
  IOLITE,
  THERMOXITE,
  VESPERITE,
  ORE_COPPER,
  ORE_IRON,
  ORE_GOLD,
} from "./world.js";
import { wrapDelta, clamp } from "./util.js";

export function bootCue(tile) {
  return tile === SNOW || tile === ICE
    ? "bootSnow"
    : tile === SAND
      ? "bootSand"
      : [DIRT, GRASS, ASH, 0].includes(tile)
        ? "bootSoil"
        : "bootRock";
}
export function mineralCue(q) {
  const t = q.tile;
  if (t === IOLITE || q.item === "iolite") return "mineIolite";
  if (t === THERMOXITE || q.item === "termoxita") return "mineThermoxite";
  if (t === VESPERITE || q.item === "vesperita") return "mineVesperite";
  if (t === CRYSTAL || q.item === "crystal") return "mineCrystal";
  if (t === ORE_COPPER) return "mineCopper";
  if (t === ORE_IRON) return "mineIron";
  if (t === ORE_GOLD) return "mineGold";
  if (t === SNOW) return "mineSnow";
  if (t === ICE) return "mineIce";
  if (t === SAND) return "mineSand";
  if (t === ASH) return "mineAsh";
  if (t === SANDSTONE) return "mineSandstone";
  if (t === GRASS || t === DIRT || q.item === "dirt") return "mineSoil";
  return "mineStone";
}
export function nearSound(s, id, x, y, level = 1, reach = 220, pitch = 1) {
  const a = s.game?.audio,
    p = s.ship?.aboard ? s.ship : s.player;
  if (!a?.usable?.("world") || !s.planet || !p) return;
  const dx = wrapDelta(p.x, x, s.planet.width),
    dy = y - (p.y - (p.h || 0) * 0.45),
    d = Math.hypot(dx, dy);
  if (d < reach) a.play(id, level * (1 - d / reach) ** 1.25, clamp(dx / (reach * 0.72), -0.88, 0.88), pitch);
}
/** Una caída de escudo tiene prioridad sobre el roce y el daño sobrante al traje. */
export function suitHitCue(sh, hp, p) {
  return sh > 0 && p.shield <= 0
    ? "shieldBreak"
    : p.health < hp
      ? "suitHit"
      : p.shield < sh
        ? "shieldHit"
        : null;
}
export class RiskChime {
  constructor() {
    this.reset();
  }
  reset() {
    this.pending = null;
    this.time = 0;
    this.stable = null;
  }
  step(reading, dt) {
    if (!reading) {
      this.reset();
      return null;
    }
    if (reading !== this.pending) {
      this.pending = reading;
      this.time = 0;
    }
    this.time += dt;
    if (this.time < 0.26 || reading === this.stable) return null;
    const old = this.stable;
    this.stable = reading;
    return reading !== "rdSafe" ? "radarRisk" : old ? "radarSafe" : null;
  }
}
