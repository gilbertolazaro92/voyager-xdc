/** LR-01 no es un material. Una fila es a la vez la llave y el único ejemplar
 * de la caja (incluida su carga). No hay copias dentro del progreso por planeta. */
import { ITEMS, SLOT_COUNT, STACK } from "./inventory.js";
const rooms = ["lab", "dome", "collar", "loom", "spool", "lock", "bunk"];
const idOk = (n) => Number.isSafeInteger(n) && n > 0 && n < Number.MAX_SAFE_INTEGER;
const string = (v, n) => typeof v === "string" && v.length > 0 && v.length <= n;
const point = (p) => p && [p.x, p.y].every((n) => Number.isFinite(n) && Math.abs(n) < 1e7);
const copySlots = (a) => a.map((v) => (v ? { id: v.id, n: v.n, ...(v.fav ? { fav: true } : {}) } : null));
function validRow(q) {
  return (
    q &&
    idOk(q.id) &&
    string(q.star, 12) &&
    string(q.body, 40) &&
    string(q.world, 100) &&
    (q.room === "" ? q.site === "" : rooms.includes(q.room) && string(q.site, 120)) &&
    point(q.fall) &&
    Number.isFinite(q.fall.depth) &&
    ["deck", "cave", "surface", "air", "lava", "water"].includes(q.fall.kind) &&
    (q.anchor === null || point(q.anchor)) &&
    Array.isArray(q.load) &&
    q.load.length === SLOT_COUNT &&
    q.load.some(Boolean) &&
    q.load.every(
      (v) =>
        v === null ||
        (v &&
          Object.hasOwn(ITEMS, v.id) &&
          Number.isInteger(v.n) &&
          v.n >= 1 &&
          v.n <= STACK &&
          (v.fav == null || v.fav === true)),
    )
  );
}
export function validReturns(r) {
  if (!r || r.v !== 1 || !idOk(r.serial) || !Array.isArray(r.rows) || !r.rows.length) return false;
  let prev = 0;
  for (const q of r.rows) {
    if (!validRow(q) || q.id <= prev || q.id > r.serial) return false;
    prev = q.id;
  }
  return r.selected === null || r.rows.some((q) => q.id === r.selected);
}
function clone(q) {
  return {
    id: q.id,
    star: q.star,
    body: q.body,
    world: q.world,
    room: q.room,
    site: q.site,
    fall: { x: q.fall.x, y: q.fall.y, depth: q.fall.depth, kind: q.fall.kind },
    anchor: q.anchor ? { x: q.anchor.x, y: q.anchor.y } : null,
    load: copySlots(q.load),
  };
}
export function readReturns(raw) {
  return validReturns(raw)
    ? { v: 1, serial: raw.serial, selected: raw.selected, rows: raw.rows.map(clone) }
    : { v: 1, serial: 0, selected: null, rows: [] };
}
export function returnFields(s) {
  const r = s.returns;
  return r?.rows.length
    ? { returns: { v: 1, serial: r.serial, selected: r.selected, rows: r.rows.map(clone) } }
    : {};
}
export function sealLoad(s, where) {
  const bag = s.inventario,
    r = s.returns;
  if (!bag.slots.some(Boolean)) return null;
  // Construir primero. La mochila y la fila cambian en el mismo paso de simulación.
  const row = { ...where, id: r.serial + 1, load: copySlots(bag.slots) };
  r.rows.push(row);
  r.serial = r.selected = row.id;
  bag.slots.fill(null);
  return row;
}
/** Ensayo sin efectos. Incluso los huecos que faltarían se calculan con pilas
 * reales de 64, no con el número de materiales ni el total bruto de unidades. */
export function returnPlan(bag, q) {
  if (!bag.slots.some(Boolean)) return { slots: copySlots(q.load), missing: 0 };
  const slots = copySlots(bag.slots);
  for (const a of q.load) {
    if (!a) continue;
    let n = a.n;
    // Mismo criterio que la unión manual: la marca de favorita nunca se pierde.
    for (const same of [true, false])
      for (const b of slots) {
        if (!n || !b || b.id !== a.id || (!!b.fav === !!a.fav) !== same) continue;
        const put = Math.min(n, STACK - b.n);
        if (!put) continue;
        b.n += put;
        n -= put;
        if (a.fav) b.fav = true;
      }
    if (n) {
      const at = slots.indexOf(null);
      slots[at < 0 ? slots.length : at] = { id: a.id, n, ...(a.fav ? { fav: true } : {}) };
    }
  }
  return { slots, missing: Math.max(0, slots.length - bag.slots.length) };
}
export function unsealLoad(s, q, plan) {
  const r = s.returns,
    ix = r.rows.indexOf(q);
  if (ix < 0 || plan.missing) return false;
  s.inventario.slots = plan.slots;
  r.rows.splice(ix, 1);
  if (r.selected === q.id) r.selected = r.rows.at(-1)?.id ?? null;
  return true;
}
