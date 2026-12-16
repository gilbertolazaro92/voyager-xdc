import {
  shareLoot,
  readReceipt,
  dryFlight,
  boardTime,
} from "./boarding_ledger.js";
import { bookRecord } from "./cabinet.js";
/** Diario local del AC-01. La tirada y su liquidación pertenecen al trayecto, no al render ni al destino. */
import { makeRng, clamp } from "./util.js";
import { alcaudonRecord } from "./alcaudon_model.js";
import { enemyMetals } from "./metal_loot.js";
import { newSortie, changePhase, TRACK, BOSS_MOUNTS } from "./flight_model.js";
import { blockadePlan, nextPhase, markPhase, canLand, BLOCK_SALT } from "./blockade.js";

const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
const natural = (b) => b?.kind === "planeta" || b?.kind === "luna";
const validPort = (s, id) =>
  typeof id === "string" &&
  Object.hasOwn(s.atlas.byId, id) &&
  s.atlas.byId[id].port;
export function readFlightLog(s, save) {
  const v = save?.flightLog?.v === 1 ? save.flightLog : null;
  // Antes de .4 no se registraba el orden de las visitas. Primero una visita comprobable; Sol como base de socorro.
  const old = [
    save?.entry?.from,
    s.starId,
    ...Object.keys(s.distant).reverse(),
  ].find(
    (id) =>
      validPort(s, id) &&
      (id === s.starId ? save?.progreso : s.distant[id])?.S0,
  );
  return {
    v: 1,
    serial: count(v?.serial),
    lastPort: validPort(s, v?.lastPort) ? v.lastPort : old || "G00",
    pending: count(v?.pending), // Chatarra pendiente desde 0.52.4; nunca se convierte en metal.
    pendingIron: count(v?.pendingIron),
    pendingCopper: count(v?.pendingCopper),
  };
}
export function eligibleLeg(s, to) {
  return (
    !!s.alcaudon?.installed &&
    natural(s.cuerpo) &&
    natural(to) &&
    to !== s.cuerpo &&
    to.id !== s.cuerpo.id &&
    s.sistema.porId[to.id] === to &&
    s.sistema.porId[s.cuerpo.id] === s.cuerpo
  );
}
// Un valor uniforme de 32 bits por número de trayecto y par ordenado. La misma ranura anterior no permite volver a tirar la misma ruta.
export function legNoise(seed, serial, from, to) {
  let k = (seed ^ Math.imul(serial, 0x85ebca6b)) >>> 0;
  for (const c of from + ">" + to)
    k = Math.imul(k ^ c.charCodeAt(0), 16777619) >>> 0;
  return makeRng(k ^ 0x91c34a6f)();
}
function frame(f) {
  if (!f || f.sim) return null;
  const {
    phase,
    age,
    clock,
    x,
    y,
    weapon,
    handoff,
    laserCD,
    rail,
    spin,
    flash,
    spawn,
    issued,
    down,
    lock,
    result,
  } = f;
  return {
    phase,
    age,
    clock,
    x,
    y,
    weapon,
    handoff,
    laserCD,
    rail,
    spin,
    flash,
    spawn,
    issued,
    down,
    ...(phase === "boarding" ? { board: readReceipt(f.board) } : {}),
    metalKills: f.metalKills,
    ...(f.siege ? { siege: { ...f.siege }, foe: f.foe, goal: f.goal } : {}),
    ...(f.boss ? { boss: true, stationX: f.stationX, stationY: f.stationY, stationApproach: f.stationApproach } : {}),
    lock,
    result,
    foes: f.foes.map((e) => ({ ...e })),
    bolts: f.bolts.map((b) => ({ ...b })),
    sparks: f.sparks.map((p) => ({ ...p })),
  };
}
export function flightFields(s) {
  const v = s.viaje;
  return {
    flightLog: { ...s.flightLog },
    ...(v?.ticket ? { leg: { ...v.ticket, t: v.t, air: frame(s.air) } } : {}),
  };
}
// Base de órbita inmutable durante el combate. No se regenera terreno ni miniatura al disparar.
export function checkpoint(s) {
  const state = s.legBase || s.captureState();
  const rec = {
    ...state,
    // El trayecto parte de una copia inmutable del origen, pero las fases de fortaleza
    // se ganan durante el vuelo y deben sobrevivir también a un cierre en ese instante.
    progreso: s.todoElProgreso?.() || state.progreso,
    wiki: bookRecord(s),
    ...flightFields(s),
    routeCheckpoint: 1,
    elapsed: s.time,
    hora: s.hora,
    alcaudon: alcaudonRecord(s.alcaudon),
    rigSeen: !!s.rigSeen,
    inventory: s.inventario.toJSON(),
    cargo: s.bodega.toJSON(),
  };
  if (!s.viaje?.ticket) delete rec.leg;
  return s.game.crew?.active ? s.game.crew.seal(true) : s.game.saves.crossing(rec);
}
export function issueTicket(s, dest) {
  if (!eligibleLeg(s, dest)) return true;
  const log = s.flightLog,
    serial = log.serial + 1;
  const signal = legNoise(s.sistema.seed, serial, s.cuerpo.id, dest.id),
    siege = siegeOf(s, dest);
  s.legBase = s.captureState();
  log.serial = serial;
  s.viaje.ticket = {
    v: 1,
    star: s.starId,
    from: s.cuerpo.id,
    to: dest.id,
    serial,
    // 1.6.2 · La fortaleza con defensas pendientes siempre presenta asalto; el azar de
    // contacto sigue mandando en los mundos normales.
    contact: signal < 0.25 || !!siege?.phase,
    formation: Math.floor(signal * 4096) % 3,
    // 1.6.2 · Fase del bloqueo que se libra en este trayecto, si el destino es fortaleza.
    // Se guarda la fase, no el enemigo ni la cuenta: se releen del cuerpo al reanudar.
    ...(siege?.phase ? { siege: { body: dest.id, key: siege.phase.key } } : {}),
    settled: "",
  };
  if (checkpoint(s)) return true;
  log.serial--;
  s.legBase = null;
  s.viaje = null;
  s.hud.toast(
    s.game.i18n.language === "en"
      ? "Not underway: local save unavailable"
      : "Sin salida: no se pudo guardar",
    "#ffba85",
    4,
  );
  return false;
}
/** Cuenta de enemigos del asalto: la fase del bloqueo o, si no es fortaleza, la de siempre. */
const goalOf = (f) => Math.max(1, Math.min(TRACK.goal * 4, f.goal || TRACK.goal));

/** 1.6.2 · Asedio en curso sobre un cuerpo fortaleza, o `null` si la órbita es normal. */
export function siegeOf(s, body = s.viaje?.destino) {
  const plan = blockadePlan(s.sistema, body);
  if (!plan) return null;
  const phase = nextPhase(s.progreso, plan);
  return { plan, phase, body };
}

export function makeContact(s) {
  const f = newSortie();
  f.sim = false;
  f.stock = s.alcaudon;
  f.formation = s.viaje.ticket.formation;
  // La fase del ticket es la autoridad al encadenar o restaurar un checkpoint.
  // No volver a inferirla sólo del progreso: si ambos divergen, la inferencia podía
    // hacer que un asalto marcado como satélites/cañones reapareciera como naves.
  const ticketSiege = s.viaje.ticket.siege,
    body = ticketSiege ? s.sistema.porId[ticketSiege.body] : s.viaje.destino,
    plan = blockadePlan(s.sistema, body),
    phase = ticketSiege && plan?.body === ticketSiege.body
      ? plan.phases.find((p) => p.key === ticketSiege.key) || nextPhase(s.progreso, plan)
      : siegeOf(s, body)?.phase;
  if (phase && plan) {
    f.siege = { body: plan.body, key: phase.key, foe: phase.foe };
    f.foe = phase.foe;
    f.goal = phase.count;
    // Reconciliar un ticket antiguo/malformado para que el combate y el progreso
    // que se liquide al final no puedan discrepar.
    s.viaje.ticket.siege = { body: plan.body, key: phase.key };
    if (phase.key === "guns") {
      f.boss = true;
      f.stationX = 410;
      f.stationY = 52;
      f.stationApproach = 0;
      f.mounts = BOSS_MOUNTS;
    }
  }
  changePhase(f, "alert");
  s.air = f;
  return f;
}
const bounded = (n, lo, hi, def = lo) =>
  Number.isFinite(n) ? clamp(n, lo, hi) : def;
const numKeys = (obj, keys) =>
  !!obj && keys.every((k) => Number.isFinite(obj[k]));
function readFrame(s, rec) {
  const f = makeContact(s);
  if (
    !rec ||
    !["alert", "morph", "fly", "hold", "result", "boarding", "stationLanding"].includes(rec.phase)
  )
    return;
  f.phase = rec.phase === "fly" ? "hold" : rec.phase; // Cargar no deja al piloto bajo fuego antes de reanudar.
  f.weapon = ["laser", "missiles"].includes(rec.weapon) ? rec.weapon : "laser";
  f.handoff = bounded(rec.handoff, 0, 0.7, 0);
  if (f.phase === "boarding") f.board = readReceipt(rec.board);
  f.age = bounded(rec.age, 0, 1e8);
  f.clock = bounded(rec.clock, 0, 1e8);
  f.x = bounded(rec.x, 31, 158, 81);
  f.y = bounded(rec.y, 39, 182, 108);
  for (const [k, hi] of [
    ["laserCD", 0.18],
    ["rail", TRACK.reload],
    ["spin", 6.284],
    ["flash", 0.32],
    ["spawn", 2],
  ])
    f[k] = bounded(rec[k], 0, hi);
  // El asedio se lee antes de contar: la cuenta del asalto no es la del contacto suelto.
  const ticketSiege = s.viaje?.ticket?.siege;
  if (ticketSiege && typeof ticketSiege.body === "string" && ["ships", "sats", "guns"].includes(ticketSiege.key)) {
    const plan = blockadePlan(s.sistema, s.sistema.porId[ticketSiege.body]),
      phase = plan?.phases.find((p) => p.key === ticketSiege.key);
    if (phase) {
      f.siege = { body: ticketSiege.body, key: phase.key, foe: phase.foe };
      f.foe = phase.foe;
      f.goal = phase.count;
    }
  } else if (rec.siege && typeof rec.siege.body === "string" && ["ships", "sats", "guns"].includes(rec.siege.key)) {
    // Compatibilidad con guardados antiguos sin fase en el ticket.
    const live = siegeOf(s);
    if (live?.phase) {
      f.siege = { body: live.plan.body, key: live.phase.key, foe: live.phase.foe };
      f.foe = live.phase.foe;
      f.goal = live.phase.count;
    }
  }
  if (f.siege?.key === "guns") f.boss = true;
  if (f.boss) {
    f.stationX = bounded(rec.stationX, 150, 410, 410);
    f.stationY = bounded(rec.stationY, 35, 75, 52);
    f.stationApproach = bounded(rec.stationApproach, 0, 1, 0);
    f.mounts = BOSS_MOUNTS;
  }
  f.issued = Math.min(goalOf(f), count(rec.issued));
  f.down = Math.min(f.issued, count(rec.down));
  f.metalKills = Math.min(f.down, count(rec.metalKills)); // Bajas anteriores a 0.52.5 ya resueltas.
  f.foes = (Array.isArray(rec.foes) ? rec.foes : [])
    .slice(0, goalOf(f))
    .filter(
      (e) =>
        numKeys(e, ["id", "x", "y", "home", "age", "shot", "life", "flash"]) &&
        Number.isInteger(e.id) &&
        e.id >= 0 &&
        e.id < f.issued &&
        e.life > 0 &&
        e.life <= 6,
    )
    .map((e) => {
      if (f.boss && e.foe === "canon") {
        const mount = BOSS_MOUNTS[e.id % BOSS_MOUNTS.length];
        return { ...e, foe: "canon", mounted: true, mountX: mount.x, mountY: mount.y,
          x: f.stationX + mount.x + 4, y: f.stationY + mount.y - 15 };
      }
      return { ...e, ...(f.siege ? { foe: f.foe } : {}) };
    });
  f.bolts = (Array.isArray(rec.bolts) ? rec.bolts : [])
    .slice(0, 64)
    .filter(
      (b) =>
        ["l", "m", "e"].includes(b?.k) && numKeys(b, ["x", "y", "vx", "vy"]),
    )
    .map((b) => ({ ...b }));
  f.sparks = (Array.isArray(rec.sparks) ? rec.sparks : [])
    .slice(0, 8)
    .filter((p) => numKeys(p, ["x", "y", "t"]))
    .map((p) => ({ ...p }));
  f.lock = Number.isInteger(rec.lock) ? rec.lock : null;
  f.result = s.alcaudon.hull <= 0 ? "lost" : f.down >= goalOf(f) ? "won" : "";
  if (f.phase === "result" && !f.result) f.phase = "hold";
  if (f.result && !["alert", "stationLanding"].includes(f.phase)) f.phase = "result";
  f.blocked = true;
  f.focus = 0;
  f.rects = [];
}
export function restoreLeg(s, save) {
  const r = save?.leg,
    dst = s.sistema.porId[r?.to];
  if (
    r?.v !== 1 ||
    r.star !== s.starId ||
    r.from !== s.cuerpo.id ||
    r.serial !== s.flightLog.serial ||
    !eligibleLeg(s, dst) ||
    !s.ship.aboard ||
    typeof r.contact !== "boolean"
  )
    return false;
  const ticket = {
    v: 1,
    star: r.star,
    from: r.from,
    to: r.to,
    serial: r.serial,
    contact: r.contact,
    ...(r.landFortress === true ? { landFortress: true } : {}),
    formation: Math.min(2, count(r.formation)),
    ...(r.siege && typeof r.siege.body === "string" && ["ships", "sats", "guns"].includes(r.siege.key)
      ? { siege: { body: r.siege.body, key: r.siege.key } }
      : {}),
    settled:
      r.contact && ["won", "retired", "lost", "boarded"].includes(r.settled)
        ? r.settled
        : "",
  };
  s.legBase = s.captureState();
  s.viaje = {
    destino: dst,
    t: bounded(r.t, 0, 1.7),
    dur: 1.7,
    nombre: dst.name,
    tint: dst.tint,
    ticket,
  };
  if (ticket.contact && r.air && (!ticket.settled || r.air.phase === "stationLanding")) readFrame(s, r.air);
  return true;
}
const SALVAGE = [
  ["scrap", "pending"],
  ["iron", "pendingIron"],
  ["copper", "pendingCopper"],
];
export function heldSalvage(log) {
  return log ? log.pending + log.pendingIron + log.pendingCopper : 0;
}
export function unloadSalvage(s) {
  const log = s.flightLog;
  if (!heldSalvage(log)) return;
  for (const [id, key] of SALVAGE) {
    if (!log[key]) continue;
    log[key] -= s.inventario.add(id, log[key], true);
    if (log[key]) log[key] -= s.bodega.add(id, log[key], true);
  }
}
// Premio e itinerario resuelto entran en la MISMA escritura. Si falla, seguimos en el panel sin haber entregado nada.
export function settleLeg(s, outcome, continueSiege = false) {
  const v = s.viaje,
    f = s.air,
    k = v?.ticket;
  if (!k?.contact || k.settled || !f || f.sim) return false;
  if (
    outcome === "boarded"
      ? f.phase !== "boarding" || !f.board || f.age < boardTime(s)
      : outcome === "retired"
        ? !["hold", "alert"].includes(f.phase) ||
          (!f.stock.laser && !f.stock.missiles && f.stock.hull > 0)
        : !["won", "lost"].includes(outcome) ||
          f.phase !== "result" ||
          f.result !== outcome
  )
    return false;
  // Una fase fortaleza sólo se liquida contra el mismo objetivo grabado en el ticket.
  // Evita que un estado restaurado de otra oleada marque la fase equivocada.
  if (f.siege && (!k.siege || k.siege.body !== f.siege.body || k.siege.key !== f.siege.key)) return false;
  const plan = f.siege && blockadePlan(s.sistema, s.sistema.porId[f.siege.body]),
    progressAfterWin = f.siege && outcome === "won" && plan
      ? markPhase(s.progreso, plan, f.siege.key)
      : s.progreso,
    nextSiege = continueSiege && f.siege && outcome === "won" && plan
      ? nextPhase(progressAfterWin, plan)
      : null;
  const inv = s.inventario.toJSON(),
    hold = s.bodega.toJSON(),
    previousLog = { ...s.flightLog },
    regBefore = s.progreso,
    siegeBefore = k.siege ? { ...k.siege } : null,
    landBefore = k.landFortress,
    before = v.t;
  if (outcome === "won") {
    s.flightLog.pending += 3;
    const parts = enemyMetals(f.metalKills);
    s.flightLog.pendingIron += parts.iron;
    s.flightLog.pendingCopper += parts.copper;
    unloadSalvage(s);
  }
  // 1.6.2 · La fase cerrada se registra por cuerpo. Al elegir seguir, el mismo trayecto
  // presenta inmediatamente el siguiente asalto; sólo la última fase lleva a la órbita.
  if (f.siege && outcome === "won") s.progreso = progressAfterWin;
  if (nextSiege) {
    k.settled = "";
    k.siege = { body: f.siege.body, key: nextSiege.key };
    v.t = Math.max(0.57, v.t);
    s.air = makeContact(s);
  } else {
    k.settled = outcome;
    v.t = Math.max(0.57, v.t);
    s.air = null;
  }
  // Sólo la opción explícita «Aterrizar en estación» autoriza entrar a F0.
  // Retirarse después de ganar los cañones deja el viaje en órbita.
  if (
    outcome === "won" &&
    f.siege?.key === "guns" &&
    k.landFortress === true &&
    k.siege?.body === f.siege.body
  ) k.landFortress = true;
  else delete k.landFortress;
  if (checkpoint(s)) return true;
  s.air = f;
  k.settled = "";
  if (siegeBefore) k.siege = siegeBefore;
  else delete k.siege;
  if (landBefore === undefined) delete k.landFortress;
  else k.landFortress = landBefore;
  s.progreso = regBefore;
  v.t = before;
  s.inventario.load(inv);
  s.bodega.load(hold);
  Object.assign(s.flightLog, previousLog);
  f.saveError = true;
  return false;
}
/** La escritura incluye recibo y ambas pilas. Si falla, se revierten juntas y el reintento no sortea nada. */
export function beginBoarding(s) {
  const f = s.air,
    k = s.viaje?.ticket;
  if (
    !f ||
    f.sim ||
    !k?.contact ||
    k.settled ||
    !["alert", "fly", "hold"].includes(f.phase) ||
    f.stock.hull <= 0 ||
    f.down >= goalOf(f) ||
    !dryFlight(f) ||
    f.board
  )
    return false;
  const inv = s.inventario,
    hold = s.bodega,
    old = [inv.toJSON(), hold.toJSON()],
    a = shareLoot(inv),
    b = shareLoot(hold),
    phase = f.phase,
    age = f.age;
  inv.load(a.next);
  hold.load(b.next);
  f.board = { pack: a.take, hold: b.take };
  changePhase(f, "boarding");
  if (checkpoint(s)) {
    f.saveError = f.boardRetry = false;
    if(boardTime(s)>1)s.game.audio.play('boardApproach',.66,.46);else s.game.audio.play('boardClamp',.49);
    return true;
  }
  inv.load(old[0]);
  hold.load(old[1]);
  delete f.board;
  f.phase = phase;
  f.age = age;
  f.saveError = f.boardRetry = true;
  f.rects = [];
  return false;
}
export function warpLabel(s) {
  const v = s.viaje,
    k = v?.ticket;
  if (!k) return v;
  if (k.settled === "retired" || k.settled === "boarded")
    return {
      ...v,
      destino: s.cuerpo,
      nombre: s.cuerpo.name,
      tint: s.cuerpo.tint,
    };
  if (k.settled === "lost") {
    const port = v.towView || (v.towView = s.towYard());
    return {
      ...v,
      destino: port,
      nombre: port.name + " / D0",
      tint: port.tint,
    };
  }
  return v;
}
