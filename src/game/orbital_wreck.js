/** La estación Nácar es un lugar de una órbita, no un planeta, otro astillero ni un nuevo ID en la carta. */
import { makeRng, clamp } from "./util.js";
import { Inventory } from "./inventory.js";
import { newWatch } from "./watch_room.js";
export const WRECK_ROOMS = {
  collar: {
    width: 290,
    code: "01",
    tag: "wCollar",
    items: [
      ["undock", 34],
      ["loom", 254],
    ],
  },
  loom: {
    width: 368,
    code: "02",
    tag: "wLoom",
    items: [
      ["collar", 34],
      ["spool", 331],
    ],
  },
  spool: {
    width: 340,
    code: "03",
    tag: "wSpool",
    items: [
      ["loom", 34],
      ["record", 155],
      ["box0", 279],
    ],
  },
};
export const MOOR_TIME = 1.6;
export function wreckHost(sys, starId) {
  const r = makeRng(sys.seed ^ 0x6e61634c),
    chance = r();
  if (starId !== "G00" && chance >= 0.38) return null;
  const kind = r() < 0.5 ? "luna" : "planeta",
    naturals = sys.bodies.filter((q) => q.kind === "luna" || q.kind === "planeta");
  let list = naturals.filter((b) => b.kind === kind);
  if (!list.length) list = naturals;
  return list[Math.floor(r() * list.length)]?.id || null;
}
function identity(sys, body, starId) {
  const r = makeRng(body.seed ^ sys.seed ^ Math.imul(body.widthTiles, 7919) ^ 0xb9b934e7);
  return { id: `${starId}:${sys.seed}:${body.id}:R09`, serial: "R-" + (100 + Math.floor(r() * 900)), r };
}
export function knownSignal(s, b) {
  if (!b || b.kind === "estacion") return null;
  const rec = b.id === s.cuerpo?.id ? s.wreck : s.progreso?.[b.id]?.wreck;
  if (!rec?.heard || b.id !== wreckHost(s.sistema, s.starId)) return null;
  const { id, serial } = identity(s.sistema, b, s.starId);
  return rec.id === id ? { serial, logged: !!rec.logged } : null;
}
export function makeWreck(sys, body, starId, raw) {
  if (!body || body.id !== wreckHost(sys, starId)) return null;
  const { id, r, serial } = identity(sys, body, starId),
    tape = Math.floor(r() * 3);
  const rec = raw?.v === 1 && raw.id === id ? raw : null,
    bag = new Inventory(null, 8);
  bag.add("scrap", 3 + Math.floor(r() * 4));
  bag.add(r() < 0.5 ? "iron" : "copper", 2 + Math.floor(r() * 4));
  bag.add(r() < 0.55 ? "crystal" : "iolite", 1 + Math.floor(r() * 2));
  if (rec) {
    const rem = new Inventory(rec.bag, 8);
    for (let i = 0; i < bag.size; i++)
      if (bag.slots[i]) {
        const q = bag.slots[i];
        q.n = Math.min(q.n, rem.count(q.id));
        if (!q.n) bag.slots[i] = null;
      }
  }
  return {
    id,
    serial,
    tape,
    heard: !!rec?.heard,
    logged: !!rec?.logged,
    box: { key: "box0", bag, orbital: true },
    guards: { loom: newWatch("loom", rec?.hp?.loom,rec?.drops?.loom,rec?.poses?.loom,rec?.answers?.loom), spool: newWatch("spool", rec?.hp?.spool,rec?.drops?.spool,rec?.poses?.spool,rec?.answers?.spool) },
  };
}
export function wreckRecord(w) {
  return w?.heard
    ? {
        v: 1,
        id: w.id,
        heard: true,
        logged: w.logged,
        bag: w.box.bag.toJSON(),
        answers:Object.fromEntries(Object.entries(w.guards).filter(([,g])=>g.answer).map(([k,g])=>[k,g.answer])),
        poses:Object.fromEntries(Object.entries(w.guards).filter(([,g])=>g.pose).map(([k,g])=>[k,{...g.pose}])),
        hp: { loom: w.guards.loom.hp, spool: w.guards.spool.hp },
        ...(w.guards.loom.drop||w.guards.spool.drop ? {drops:Object.fromEntries(Object.entries(w.guards).filter(([,g])=>g.drop).map(([room,g])=>[room,{...g.drop}]))}:{}),
      }
    : null;
}
export function radioRange(s) {
  return !!(
    s.wreck &&
    !s.yard &&
    !s.inside &&
    s.ship?.canNavigate &&
    !s.paused &&
    !s.invOpen &&
    !s.viaje &&
    !s.mapaAbierto
  );
}
export function hearWreck(s) {
  if (!radioRange(s) || s.wreck.heard) return false;
  s.wreck.heard = true;
  s.game.audio.play("siteFound", 0.66);
  return true;
}
export function tuneWreck(s) {
  if (!radioRange(s) || s.supplyModal) return false;
  hearWreck(s);
  s.supplyModal = { kind: "receiver", focus: 1, rects: [] };
  s.game.audio.play("panel", 0.7);
  s.game.touch.setActive(false);
  return true;
}
function cabin(w, room, x, dir) {
  return { orbital: w.id, room, x, dir, phase: 0, walk: 0, flash: 0.27, keys: [] };
}
function interrupt(s) {
  s.sia.interrupt();
  s.sia.padAim = null;
  s.hud.toolRect = null;
  s.drillRun = s.minando = s.rayo = null;
  s.consoleHeld = true;
  s.game.touch.siaRect = null;
  s.game.touch.yardKeys = s.game.touch.yardButtons = null;
  s.game.touch.fireTouch = false;
}
export function dockWreck(s) {
  if (!radioRange(s) || s.supplyModal?.kind !== "receiver" || !s.wreck.heard) return false;
  s.supplyModal = null;
  interrupt(s);
  s.field?.clear();
  s.inside = cabin(s.wreck, "collar", 40, 1);
  s.inside.moor = { dir: 1, t: 0 };
  s.ship.mooredWreck = true;
  s.game.touch.setActive(true);
  s.game.audio.play("gearDown", 0.65);
  return true;
}
export function boardRecord(s) {
  const a = s.inside;
  return a?.orbital
    ? { id: a.orbital, room: a.room, x: a.x, dir: a.dir, ...(a.moor ? { moor: { ...a.moor } } : {}) }
    : null;
}
export function restoreBoard(s, raw) {
  const w = s.wreck;
  if (
    !w?.heard ||
    w.id !== raw?.id ||
    !s.ship.canNavigate ||
    !Object.hasOwn(WRECK_ROOMS, raw.room) ||
    !Number.isFinite(raw.x)
  )
    return false;
  const a = (s.inside = cabin(
    w,
    raw.room,
    clamp(raw.x, 14, WRECK_ROOMS[raw.room].width - 14),
    raw.dir === -1 ? -1 : 1,
  ));
  s.ship.mooredWreck = true;
  if (raw.room === "collar" && [1, -1].includes(raw.moor?.dir) && Number.isFinite(raw.moor.t))
    a.moor = { dir: raw.moor.dir, t: clamp(raw.moor.t, 0, MOOR_TIME) };
  interrupt(s);
  return true;
}
export function moorStep(s, dt) {
  const a = s.inside,
    m = a?.moor;
  if (!m) return false;
  m.t += dt;
  if (m.t + 0.000001 < MOOR_TIME) return true;
  if (m.dir === 1) {
    delete a.moor;
    a.flash = 0.25;
    s.game.audio.play("dock", 0.75);
  } else {
    s.inside = null;
    s.ship.mooredWreck = false;
    s.ship.vx = s.ship.vy = 0;
    s.ship.targetY = s.ship.y;
    s.game.audio.play("gearUp", 0.7);
  }
  interrupt(s);
  return true;
}
export function wreckBox(s, key) {
  const w = s.wreck,
    a = s.inside;
  return w &&
    a?.orbital === w.id &&
    s.ship.mooredWreck &&
    a.room === "spool" &&
    !a.moor &&
    key === "box0" &&
    Math.abs(a.x - WRECK_ROOMS.spool.items[2][1]) <= 25
    ? w.box
    : null;
}
export function useWreckDoor(s, key) {
  const a = s.inside,
    w = s.wreck;
  if (!w || a?.orbital !== w.id || a.moor || !s.ship.mooredWreck) return false;
  const r = WRECK_ROOMS[a.room],
    at = r?.items.find(([id, x]) => id === key && Math.abs(x - a.x) <= 25);
  if (!at) return false;
  if (key === "undock") {
    a.moor = { dir: -1, t: 0 };
    s.game.audio.play("hatchSeal", 0.67);
  } else if (key === "record") {
    w.logged = true;
    s.supplyModal = { kind: "tape", rects: [], from: "deck" };
  } else if (Object.hasOwn(WRECK_ROOMS, key)) {
    const to = WRECK_ROOMS[key],
      back = to.items.find(([id]) => id === a.room);
    if (!back) return false;
    s.inside = cabin(w, key, back[1], back[1] < to.width / 2 ? 1 : -1);
  } else return false;
  interrupt(s);
  return true;
}
export function rescueBoard(s) {
  if (s.inside?.orbital !== s.wreck?.id || !s.wreck) return false;
  s.inside = cabin(s.wreck, "collar", 40, 1);
  s.player.health = s.player.maxHealth;
  s.player.shield = s.player.maxShield;
  s.player.jetFuel = s.player.maxJet;
  s.player.shieldRechargeDelay = 0;
  interrupt(s);
  return true;
}
