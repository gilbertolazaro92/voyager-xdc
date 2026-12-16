import { bookRecord } from "./cabinet.js";
import { jumpCourse } from "./course_log.js";
import { returnFields } from "./return_ledger.js";
/** Un cruce es una sola escritura local de la llegada completa. Ni reservas para la vuelta ni peajes por inspección. */
import { surfaceStamp } from "./surface_extent.js";
import { fare, chartedSystem } from "./galaxy.js";
import { reactorRecord, inCabin } from "./reactor_model.js";
import { alcaudonRecord } from "./alcaudon_model.js";
import { newWorkshop } from "./supply_logic.js";
export const OPEN_STARS = 32;
export function jumpQuote(s, star) {
  const home = s.atlas.byId[s.starId],
    cost = fare(home, star),
    reserve = reactorRecord(s.reactor),
    left = cost === null ? null : reserve.charge - cost;
  const why = !star
    ? "range"
    : star.id === home.id
      ? "here"
      : star.i >= OPEN_STARS
        ? "closed"
        : cost === null
          ? "range"
          : !s.ship.canNavigate || !inCabin(s)
            ? "orbit"
            : !reserve.installed
              ? "core"
              : left < 0
                ? "short"
                : "";
  return { cost, charge: reserve.charge, left, why };
}
function arrivalRecord(s, star, q) {
  const old = s.distant[star.id] || {},
    spec = chartedSystem(star, s.game.state.planetType, old),
    dest = spec.porId[spec.inicio],
    away = { ...s.distant, [s.starId]: s.todoElProgreso() };
  delete away[star.id];
  const p = s.player;
  return {
    version: s.game.version,
    createdWith: s.createdWith,
    ...returnFields(s),
    millCount: s.millCount,
    wiki: bookRecord(s),
    course: jumpCourse(s.course, s.starId, star.id),
    actorSchema: 2,
    seed: s.game.state.seed,
    planetType: s.game.state.planetType,
    galaxy: {
      v: 1,
      system: star.id,
      away,
      mark: s.navMark === star.id ? null : s.navMark || null,
    },
    cuerpo: dest.id,
    planetName: dest.name,
    orbitReached: true,
    elapsed: s.time,
    hora: Number.isFinite(old[dest.id]?.hora) ? old[dest.id].hora : 10,
    entry: {
      v: 1,
      from: s.starId,
      surface: surfaceStamp(dest),
      ...(!Object.hasOwn(old, dest.id)
        ? { firstSurface: true, iceSurvey: 1, fieldBook: 1 }
        : {}),
      ...(p.returnGrace ? { returnGrace: p.returnGrace } : {}),
      health: p.health,
      shield: p.shield,
      shieldRechargeDelay: p.shieldRechargeDelay,
      jetFuel: p.jetFuel,
      fuel: s.ship.fuel,
    },
    equipo: s.sia.save(),
    workshop: newWorkshop(s.workshop),
    alcaudon: alcaudonRecord(s.alcaudon),
    rigSeen: !!s.rigSeen,
    flightLog: s.flightLog ? { ...s.flightLog } : undefined,
    reactor: { ...reactorRecord(s.reactor), charge: q.left },
    inventory: s.inventario.toJSON(),
    cargo: s.bodega.toJSON(),
    progreso: old,
  };
}
export function engageDrive(s, id) {
  const v = s.galView;
  if (
    !s.mapaAbierto ||
    s.viaje ||
    !v?.detail ||
    v.detail.id !== id ||
    v.detail.age < 0.32
  )
    return false;
  const star = s.atlas.byId[id],
    q = jumpQuote(s, star);
  if (q.why) return false;
  if (s.game.crew?.active) {
    const sys = chartedSystem(
        star,
        s.game.state.planetType,
        s.distant[star.id],
      ),
      dst = sys.porId[sys.inicio];
    s.reactor.charge = q.left;
    s.viaje = {
      interstellar: true,
      crewStar: id,
      from: s.starId,
      paid: q.cost,
      destino: dst,
      t: 0,
      dur: 1.85,
      nombre: star.name,
      tint: sys.star.tint,
    };
    if (!s.game.crew.seal(true)) {
      s.viaje = null;
      s.reactor.charge = q.charge;
      v.detail.error = "storage";
      return false;
    }
    s.mapaAbierto = false;
    s.galView = null;
    s.game.touch.setActive(false);
    s.game.audio.tone(180, 0.32, "sine", 0.18, "ui", "ship", "jumpCharge");
    s.game.audio.bed("warp", "warpTravel", 0.36, 0.78, 0, "ui");
    return true;
  }
  const rec = arrivalRecord(s, star, q);
  if (!s.game.saves.crossing(rec)) {
    v.detail.error = "storage";
    return false;
  }
  // Ya existe el estado de llegada, incluido el débito. Ni siquiera un cierre en el primer fotograma necesita repetir el cobro.
  const newEdge = rec.course.space.length > (s.course?.space?.length || 0);
  s.game.startGame(rec);
  s.viaje = {
    interstellar: true,
    newEdge,
    destino: s.cuerpo,
    t: 0,
    dur: 1.85,
    nombre: star.name,
    tint: s.sistema.star.tint,
  };
  s.game.touch.setActive(false);
  s.game.audio.tone(540, 0.46, "triangle", 0.14, "ui", "ship", "jumpLaunch");
  s.game.audio.bed("warp", "warpTravel", 0.36, 0.78, 0, "ui");
  return true;
}

/** Multijugador: la fibra guarda el ORIGEN y una reserva ya pagada. Cambiar a la
 * ficha de llegada (sin fibra) es una escritura atómica antes de montar otro sistema. */
export function finishCrewJump(s) {
  const l = s.game.crew,
    v = s.viaje,
    star = s.atlas.byId[v.crewStar];
  if (!l?.active || !star || v.from !== s.starId) return false;
  if (v.retryAt && performance.now() < v.retryAt) return false;
  const rec = arrivalRecord(s, star, { left: s.reactor.charge }),
    fresh = rec.course.space.length > s.course.space.length;
  if (!l.writeRecord(rec, null)) {
    v.retryAt = performance.now() + 1000;
    return false;
  }
  s.pendingSave = rec;
  s.game.audio.release("warp");
  s.game.audio.play("warpArrive", 0.78);
  s.game.engine.setScene("play");
  s.abrirMapa();
  s.game.touch.setActive(false);
  if (fresh) s.game.audio.play("chartStamp", 0.4);
  l.seal(true);
  return true;
}
