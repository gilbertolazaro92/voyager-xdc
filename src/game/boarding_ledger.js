/** Mitad por TIPO y contenedor, no por pila. Un recibo contiene lo ya descontado. */
import { Inventory, ITEM_IDS } from "./inventory.js";
export function shareLoot(bank) {
  const copy = new Inventory(bank.toJSON(), bank.size),
    take = {};
  for (const id of ITEM_IDS) {
    const n = Math.floor(copy.count(id) / 2);
    if (!n) continue;
    take[id] = n;
    copy.remove(id, n);
  }
  return { next: copy.toJSON(), take };
}
export function readReceipt(raw) {
  const one = (r) =>
    Object.fromEntries(
      ITEM_IDS.filter(
        (k) => Number.isInteger(r?.[k]) && r[k] > 0 && r[k] <= 2048,
      ).map((k) => [k, r[k]]),
    );
  return { pack: one(raw?.pack), hold: one(raw?.hold) };
}
export function dryFlight(f) {
  return (
    !f.stock.laser &&
    !f.stock.missiles &&
    !f.bolts.some((b) => b.k === "l" || b.k === "m")
  );
}
export function boardTime(s) {
  const p = s.game.graphics?.options?.portalMotion;
  return p === "reduce" || (p !== "full" && s.game.portal?.systemReduced?.())
    ? 0.38
    : 2.8;
}
