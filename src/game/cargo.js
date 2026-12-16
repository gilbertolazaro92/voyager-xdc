/** Política del enlace de carga. No depende de la cámara, del zoom ni de canBoard(). */
import { TILE } from "./world.js";
import { wrapDelta } from "./util.js";
import { STACK } from "./inventory.js";
export const RELAY_TILES = 10;
export function cargoLink(s) {
  const ship = s.ship;
  if(s.inside)return {kind:"far",distance:null,deposit:false,withdraw:false};
  if (ship.aboard && ship.phase !== "opening" && ship.phase !== "closing")
    return { kind: "cabin", distance: 0, deposit: true, withdraw: true };
  if (!ship.free) return { kind: "ramp", distance: null, deposit: false, withdraw: false };
  if(s.yard && s.yard.node!=="D0")return {kind:"far",distance:null,deposit:false,withdraw:false};
  const dx = s.yard?s.player.x-ship.doorFoot:wrapDelta(ship.doorFoot, s.player.x, s.planet.width),
    dy = s.player.y - ship.doorFootY;
  const distance = Math.hypot(dx, dy) / TILE,
    deposit = distance <= RELAY_TILES + 1e-11; // tolerancia de coma flotante, no se redondea el alcance
  return { kind: deposit ? "near" : "far", distance, deposit, withdraw: false };
}
function materials(v) {
  return new Set(v.slots.filter(Boolean).map((a) => a.id));
}
/** Misma comprobación para indicadores y ejecución, incluidos los destinos llenos o protegidos. */
export function cargoReason(s, op, i, link = cargoLink(s)) {
  if (!["send", "withdraw", "match"].includes(op)) return "unknown";
  if (op === "withdraw" && !link.withdraw) return "cabin";
  if (!link.deposit) return link.kind === "ramp" ? "ramp" : "far";
  const [src, dst] = op === "withdraw" ? [s.bodega, s.inventario] : [s.inventario, s.bodega];
  if (op === "match") {
    const ids = materials(dst);
    let found = false;
    for (const a of src.slots) {
      if (!a || a.fav || !ids.has(a.id)) continue;
      found = true;
      if (dst.room(a.id, true) > 0) return "";
    }
    return found ? "full" : "noMatch";
  }
  const a = Number.isSafeInteger(i) && src.slots[i];
  if (!a) return "empty";
  if (a.fav) return "favorite";
  return dst.room(a.id, true) > 0 ? "" : "full";
}
export function executeCargo(s, op, i, qty) {
  const why = cargoReason(s, op, i);
  if (why) return { n: 0, why };
  const [src, dst] = op === "withdraw" ? [s.bodega, s.inventario] : [s.inventario, s.bodega];
  if (op === "match") {
    // Foto del catálogo de destino ANTES de mover. Una orden nunca crea coincidencias nuevas.
    const ids = materials(dst);
    let n = 0,
      asked = 0;
    for (let j = 0; j < src.slots.length; j++) {
      const a = src.slots[j];
      if (a && !a.fav && ids.has(a.id)) {
        asked += a.n;
        n += src.transferAt(j, dst, a.n);
      }
    }
    return { n, why: "", asked };
  }
  if (!Number.isSafeInteger(qty) || qty < 1) return { n: 0, why: "amount" };
  const asked = Math.min(src.slots[i].n, qty, STACK);
  return { n: src.transferAt(i, dst, asked), why: "", asked };
}
