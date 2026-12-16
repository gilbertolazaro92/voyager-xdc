/** RI-01 pertenece a la expedición. El taller entrega una pieza; sólo la instalación cambia la nave. */
import { storedPart } from "./gear_storage.js";
import { Inventory } from "./inventory.js";
import { SHIP_LAB } from "./yard_plan.js";
export const CORE_IO = 30;
export const CORE_CR = 20;
// RI-01 no es el combustible de maniobra. El cruce es una transacción de jump_drive.js.
export const CORE_CAPACITY = 100;
export const BAND_CHARGE = 20;
// Alias de los contratos de reserva de la edición 0.45.
export const FUTURE_JUMP_COST = BAND_CHARGE;
function units(v) {
  return Number.isSafeInteger(v) ? Math.min(CORE_CAPACITY, Math.max(0, v)) : 0;
}
export function reactorRecord(raw) {
  const installed = raw?.installed === true;
  return {
    v: 2,
    installed,
    charge: installed && raw?.v === 2 ? units(raw.charge) : 0,
  };
}
// La escala, el número de saltos y los dos avisos provienen de la misma lectura.
export function reserveReading(reactor) {
  const charge = reactor?.installed ? units(reactor.charge) : 0;
  const jumps = Math.floor(charge / FUTURE_JUMP_COST);
  return {
    charge,
    jumps,
    warning: !reactor?.installed
      ? ""
      : jumps === 0
        ? "riInsufficient"
        : jumps === 1
          ? "riLast"
          : "",
    segments: Array.from({ length: CORE_CAPACITY / FUTURE_JUMP_COST }, (_, i) =>
      Math.min(FUTURE_JUMP_COST, Math.max(0, charge - i * FUTURE_JUMP_COST)),
    ),
  };
}
export function inCabin(s) {
  return (
    !!s.ship?.aboard &&
    !s.inside &&
    !s.viaje &&
    !["opening", "closing", "boarding", "disembark"].includes(s.ship.phase)
  );
}
export function spendable(inv, id) {
  return inv.slots.reduce((n, q) => n + (q?.id === id && !q.fav ? q.n : 0), 0);
}
// La cesta se resuelve en una copia: la última esquirla puede liberar el único hueco para la pieza.
export function removeFree(inv, id, n) {
  const stacks = inv.slots
    .map((q, i) => [q, i])
    .filter(([q]) => q?.id === id && !q.fav)
    .sort((a, b) => a[0].n - b[0].n);
  let left = n;
  for (const [q, i] of stacks) {
    const k = Math.min(q.n, left);
    if (!k) break;
    if (!inv.removeAt(i, id, k)) break;
    left -= k;
  }
  return n - left;
}
export function coreQuote(s) {
  if (
    s.reactor.installed ||
    s.inventario.has("reactorCore") ||
    s.bodega.has("reactorCore") || storedPart(s,"reactorCore")
  )
    return { why: "coreOwned" };
  if (
    spendable(s.inventario, "iolite") < CORE_IO ||
    s.workshop.credits < CORE_CR
  )
    return { why: "corePrice" };
  const next = new Inventory(s.inventario.toJSON());
  if (
    removeFree(next, "iolite", CORE_IO) !== CORE_IO ||
    next.add("reactorCore", 1) !== 1
  )
    return { why: "coreFull" };
  return { why: "", stock: next.toJSON() };
}
export function buyCore(s) {
  const y = s.yard;
  if (
    s.supplyModal?.kind !== "shipyard" || s.supplyModal.page === "shrike" ||
    !y?.walk ||
    y.node !== SHIP_LAB.room ||
    y.near()?.to !== SHIP_LAB.target
  )
    return "coreAtLab";
  const q = coreQuote(s);
  if (q.why) return q.why;
  s.inventario.load(q.stock);
  s.workshop.credits -= CORE_CR;
  return "";
}
export function installReason(s, i) {
  const q = s.inventario.slots[i];
  if (!inCabin(s)) return "coreCabin";
  if (s.reactor.installed) return "coreOwned";
  if (q?.id !== "reactorCore") return "corePick";
  return q.fav ? "coreUnmark" : "";
}
export function installCore(s, i) {
  const why = installReason(s, i);
  if (why) return why;
  if (!s.inventario.removeAt(i, "reactorCore", 1)) return "corePick";
  s.reactor.installed = true;
  s.reactor.charge = 0;
  return "";
}

/** Cotización pura de una recarga explícita desde la ficha. Nunca barre bodega ni favoritos. */
export function chargeQuote(s) {
  const { charge } = reserveReading(s.reactor),
    free = spendable(s.inventario, "termoxita");
  const why = !s.reactor?.installed
    ? "riNotFitted"
    : !inCabin(s)
      ? "riAboard"
      : charge >= CORE_CAPACITY
        ? "riFull"
        : free === 0
          ? s.inventario.has("termoxita")
            ? "riMarked"
            : "riNoOre"
          : "";
  return { why, free, n: why ? 0 : Math.min(CORE_CAPACITY - charge, free) };
}
export function rechargeCore(s) {
  if (s.supplyModal?.kind !== "systems" || s.supplyModal.page === "shrike") return { n: 0, why: "riAtCard" };
  const offer = chargeQuote(s);
  if (offer.why) return { n: 0, why: offer.why };
  const next = new Inventory(s.inventario.toJSON());
  if (removeFree(next, "termoxita", offer.n) !== offer.n)
    return { n: 0, why: "riNoOre" };
  s.inventario.load(next.toJSON());
  s.reactor.charge += offer.n;
  return { n: offer.n, remaining: s.inventario.count("termoxita"), why: "" };
}
