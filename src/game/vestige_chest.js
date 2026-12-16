/** Cofres físicos por puesto/cuerpo. La única operación económica parte del cofre al alcance de EVA. */
import { Inventory, STACK } from "./inventory.js";
import { VESTIGES } from "./vestige_sites.js";
import { newWatch } from "./watch_room.js";
import { wreckBox } from "./orbital_wreck.js";
import { makeRng } from "./util.js";
import { markInside, fortBoxRemaining, saveFortBoxRemaining } from "./fort_inside.js";
export const LOCKER_SIZE = 8;
const PERSONAL_X = 186;
export const PERSONAL = ["locker", PERSONAL_X];
export function fillVestiges(list, seed) {
  for (const q of list) {
    const v = VESTIGES[q.kind],
      saved = q.stored;
    q.guard = newWatch(q.kind, saved?.guardHP, saved?.guardDrop,saved?.guardPose,saved?.answer);
    q.chests = v.items
      .filter(([key]) => key.startsWith("box"))
      .map(([key], ix) => {
        const bag = new Inventory(null, LOCKER_SIZE),
          r = makeRng(seed ^ v.salt ^ Math.imul(q.tx + 1, 0x9e3779b1) ^ Math.imul(ix + 1, 0x45d9f3b));
        let cr = 0;
        if (v.mode === "surface") cr = 1 + Math.floor(r() * 3);
        else {
          bag.add("scrap", 1 + Math.floor(r() * 4));
          const table = ix === 0 ? ["iron", "copper"] : ["copper", "iron", "crystal"];
          bag.add(table[Math.floor(r() * table.length)], 1 + Math.floor(r() * 3));
        }
        if (saved) {
          const rec = saved.boxes?.[ix];
          if (v.mode === "surface") cr = Number.isInteger(rec?.cr) ? Math.min(cr, Math.max(0, rec.cr)) : 0;
          else {
            const remain = new Inventory(rec?.bag, LOCKER_SIZE);
            for (let i = 0; i < bag.size; i++) {
              const a = bag.slots[i];
              if (!a) continue;
              const n = Math.min(a.n, remain.count(a.id));
              if (!n) bag.slots[i] = null;
              else a.n = n;
            }
          }
        }
        return { key, cr, bag };
      });
    delete q.stored;
  }
  return list;
}
export function saveVestiges(s) {
  return {
    v: 1,
    seed: s.sistema.seed,
    body: s.cuerpo.id,
    sites: (s.ruins || []).map((q) => ({
      kind: q.kind,
      tx: q.tx,
      ty: q.ty,
      guardHP: q.guard.hp,...(q.guard.answer?{answer:q.guard.answer}:{}),...(q.guard.pose?{guardPose:{...q.guard.pose}}:{}),
      ...(q.guard.drop?{guardDrop:{...q.guard.drop}}:{}),
      boxes: q.chests.map((b) =>
        VESTIGES[q.kind].mode === "surface" ? { cr: b.cr } : { bag: b.bag.toJSON() },
      ),
    })),
  };
}
/* 1.6.3 · Cofre de fortaleza: no es un `Inventory` de ocho huecos, sino una lista de
 * piezas de botín propio (munición del Alcaudón y una pieza rara). Se entrega en mano,
 * pila a pila, y lo que no cabe se queda dentro, igual que en un cofre de ruinas. */
function fortLive(s) {
  const f = s.fortBoxLive;
  return f && f.left?.length ? f : null;
}
export function boxAt(s, key) {
  const q = oldBoxAt(s, key);
  if (q) return q;
  const f = fortLive(s);
  return f && f.key === key ? f : null;
}
function takeFort(s, qty) {
  const d = s.supplyModal,
    f = fortLive(s);
  if (!d || d.kind !== "chest" || !f || f.done) return 0;
  const q = f.left[d.index];
  if (!q || !Number.isSafeInteger(qty) || qty < 1) return 0;
  // La munición del Alcaudón no es material de saco: va a su recámara, y si no hay
  // Alcaudón instalado o no cabe, se queda dentro del cofre. Nunca se pierde.
  let n;
  if (q.ac) {
    const cap = q.id === "laser" ? 90 : 12,
      a = s.alcaudon,
      room = a?.installed ? Math.max(0, cap - a[q.id]) : 0;
    n = Math.min(room, q.n, qty);
    if (n) a[q.id] += n;
  } else n = s.inventario.add(q.id, Math.min(q.n, qty), true);
  if (!n) return 0;
  q.n -= n;
  if (q.n <= 0) f.left.splice(d.index, 1);
  // Persist each partial take, not just the fully emptied chest. Reopening or
  // saving the game must keep precisely the items that remain in the chest.
  s.progreso = saveFortBoxRemaining(s.progreso, s.cuerpo.id, f.ix, f.left);
  if (s.yard?.body?.id === s.cuerpo.id) s.yard.progresoRecord = s.progreso[s.cuerpo.id];
  if (!f.left.length) {
    f.done = true;
    s.progreso = markInside(s.progreso, s.cuerpo.id, { box: f.ix });
    if (s.yard?.body?.id === s.cuerpo.id) s.yard.progresoRecord = s.progreso[s.cuerpo.id];
    // Retirar la última pila debe cerrar la consola. `fortLive` deja de exponer
    // cofres vacíos y, si el modal quedara abierto, stepChest ya no tendría vista
    // que procesar: la partida parecería bloqueada.
    s.supplyModal = null;
    s.fortBoxLive = null;
    s.game?.touch?.setActive?.(!s.paused && !s.invOpen);
    s.sia?.interrupt?.();
    s.consoleHeld = true;
    return n;
  }
  d.index = Math.max(0, Math.min(d.index, f.left.length - 1));
  return n;
}
export function currentRuin(s) {
  return s.inside?.site
    ? (s.ruins || []).find((q) => q.id === s.inside.site && q.kind === s.inside.room)
    : null;
}
function oldBoxAt(s, key) {
  const a = s.inside;
  if (!a || s.paused || s.invOpen || s.yard) return null;
  if (a.orbital) return wreckBox(s,key);
  if (!s.ship?.free) return null;
  // 1.5.5 · Cofre de una base enemiga: los de ruinas se abren aunque la nave no
  // esté libre, porque el cofre se ha forzado desde la puerta y lo que queda es
  // repartir lo que cabe. El armario personal nunca pasa por aquí.
  if (s.supplyModal?.enemy && !a.site) {
    const q = currentRuin(s),
      loc = q && VESTIGES[q.kind].items.find(([id]) => id === key);
    return loc && Math.abs(loc[1] - a.x) <= 25
      ? q.chests.find((b) => b.key === key) || null
      : null;
  }
  if (key === "locker")
    return !a.site && a.room === "bunk" && s.hab && (!s.game?.crew?.active||s.game.crew.fleet.ownerAccess(s)) && Math.abs(a.x - PERSONAL_X) <= 25
      ? { bag: s.locker, personal: true, key }
      : null;
  const q = currentRuin(s),
    loc = q && VESTIGES[q.kind].items.find(([id]) => id === key);
  return loc && Math.abs(loc[1] - a.x) <= 25 ? q.chests.find((b) => b.key === key) || null : null;
}
export function openBox(s, key) {
  const f = fortLive(s);
  if (f && f.key === key) {
    s.supplyModal = { kind: "chest", key, side: "box", fort: true, index: 0, rects: [], receipt: null };
    return true;
  }
  const b = boxAt(s, key);
  if (!b) return false;
  s.supplyModal = {
    kind: "chest",
    key,
    side: "box",
    index: Math.max(0, b.bag.slots.findIndex(Boolean)),
    rects: [],
    receipt: null,
  };
  return true;
}
function live(s) {
  const d = s.supplyModal;
  return d?.kind === "chest" ? boxAt(s, d.key) : null;
}
export function chestView(s) {
  const f = s.supplyModal?.fort ? fortLive(s) : null;
  if (f) {
    const d = s.supplyModal,
      inv = s.inventario;
    return {
      slots: f.left,
      cash: false,
      put: false,
      personal: false,
      fort: true,
      inv,
      other: null,
      b: f,
    };
  }
  const d = s.supplyModal,
    b = live(s);
  if (!b) return null;
  const put = d.side === "bag";
  if (put && !b.personal) return null;
  const cash = !b.personal && !b.orbital && VESTIGES[s.inside.room]?.mode === "surface",
    inv = put ? s.inventario : b.bag;
  const slots = cash ? [b.cr ? { id: "cr", n: b.cr } : null] : inv.slots;
  return { slots, cash, put, personal: !!b.personal, inv, other: put ? b.bag : s.inventario, b };
}
export function moveBox(s, qty) {
  if (s.supplyModal?.fort) {
    return takeFort(s, qty);
  }
  const d = s.supplyModal,
    v = chestView(s);
  if (!v || !Number.isSafeInteger(d.index) || !Number.isSafeInteger(qty) || qty < 1) return 0;
  const q = v.slots[d.index];
  if (!q || q.fav) return 0;
  if (v.cash) {
    const n = Math.min(q.n, qty);
    if (!Number.isSafeInteger(s.workshop.credits + n)) return 0;
    s.workshop.credits += n;
    v.b.cr -= n;
    return n;
  }
  return v.inv.transferAt(d.index, v.other, Math.min(qty, STACK));
}
