/** AC-01. Un único equipo por expedición, independiente de EVA, del combustible y del RI-01. */
import { storedPart } from "./gear_storage.js";
import { Inventory } from "./inventory.js";
import { SHIP_LAB } from "./yard_plan.js";
import { spendable, removeFree, inCabin } from "./reactor_model.js";

export const AC_ITEM = "shrikeModule";
export const AC = Object.freeze({
  credits: 20,
  iron: 6,
  copper: 4,
  hull: 100,
  shield: 50,
  laser: 90,
  missiles: 12,
  firstLaser: 18,
  firstMissiles: 3,
  shieldDelay: 5,
  shieldRate: 10,
});
const bound = (n, cap, missing) => (Number.isFinite(n) ? Math.max(0, Math.min(cap, n)) : missing);
const rounds = (n, cap) => (Number.isSafeInteger(n) ? bound(n, cap, 0) : 0);
export function alcaudonRecord(raw) {
  const r = raw?.v === 1 ? raw : null,
    installed = r?.installed === true;
  // Una carga agotada también vale cero. Leer una ranura jamás concede la dotación inicial.
  return {
    v: 1,
    issued: installed || r?.issued === true,
    installed,
    hull: bound(r?.hull, AC.hull, AC.hull),
    shield: bound(r?.shield, AC.shield, AC.shield),
    delay: bound(r?.delay, AC.shieldDelay, 0),
    laser: installed ? rounds(r?.laser, AC.laser) : 0,
    missiles: installed ? rounds(r?.missiles, AC.missiles) : 0,
  };
}
export function alcaudonQuote(s) {
  const inv = s.inventario,
    cr = s.workshop.credits;
  if (s.alcaudon.installed) return { why: "acFitted" };
  if (s.alcaudon.issued || inv.has(AC_ITEM) || s.bodega.has(AC_ITEM) || storedPart(s,AC_ITEM)) return { why: "acIssued" };
  if (
    !Number.isSafeInteger(cr) ||
    cr < AC.credits ||
    spendable(inv, "iron") < AC.iron ||
    spendable(inv, "copper") < AC.copper
  )
    return { why: "acShort" };
  const trial = new Inventory(inv.toJSON());
  if (
    removeFree(trial, "iron", AC.iron) !== AC.iron ||
    removeFree(trial, "copper", AC.copper) !== AC.copper ||
    trial.add(AC_ITEM, 1, true) !== 1
  )
    return { why: "acFull" };
  return { why: "", stock: trial.toJSON() };
}
export function buyAlcaudon(s) {
  const y = s.yard,
    d = s.supplyModal;
  if (
    d?.kind !== "shipyard" ||
    d.page !== "shrike" ||
    !y?.walk ||
    y.node !== SHIP_LAB.room ||
    y.near()?.to !== SHIP_LAB.target ||
    s.inside ||
    s.paused ||
    s.invOpen ||
    s.viaje ||
    s.mapaAbierto
  )
    return "acAtBench";
  const q = alcaudonQuote(s);
  if (q.why) return q.why;
  s.inventario.load(q.stock);
  s.workshop.credits -= AC.credits;
  s.alcaudon.issued = true;
  return "";
}
export function fitAlcaudonReason(s, i) {
  if (s.alcaudon.installed) return "acFitted";
  if (!s.invOpen || s.pack.bank !== "eva" || !inCabin(s) || s.paused || s.mapaAbierto || s.supplyModal)
    return "acCabin";
  const a = s.inventario.slots[i];
  return a?.id !== AC_ITEM ? "acSelect" : a.fav ? "acUnstar" : "";
}
export function fitAlcaudon(s, i) {
  const why = fitAlcaudonReason(s, i);
  if (why) return why;
  if (!s.inventario.removeAt(i, AC_ITEM, 1)) return "acSelect";
  Object.assign(s.alcaudon, {
    issued: true,
    installed: true,
    laser: AC.firstLaser,
    missiles: AC.firstMissiles,
  });
  return "";
}
// Entrada de daño del futuro combate. Ningún viaje, guardián ni evento de EVA la llama en 0.52.0.
export function shipHit(a, n) {
  if (!a?.installed || !Number.isFinite(n) || n <= 0 || a.hull <= 0) return 0;
  const blocked = Math.min(n, a.shield),
    lost = Math.min(n - blocked, a.hull);
  a.shield -= blocked;
  a.hull -= lost;
  a.delay = AC.shieldDelay;
  return blocked + lost;
}
export function stepShipShield(a, dt) {
  if (!a?.installed || a.hull <= 0 || !Number.isFinite(dt) || dt <= 0) return;
  const waiting = Math.min(dt, a.delay);
  a.delay -= waiting;
  if (a.shield < AC.shield && dt > waiting)
    a.shield = Math.min(AC.shield, a.shield + (dt - waiting) * AC.shieldRate);
}
