/** 1.6.2 · Bloqueo orbital de una fortaleza.
 *
 * Tres asaltos separados —naves, satélites, cañones—, en ese orden y uno por fase.
 * El plan se deriva del peligro y la extensión del planeta, con una variación
 * pequeña por semilla del cuerpo, y no toca ni el relieve ni el reparto de fortalezas.
 * Puro y determinista: ni azar por paso ni estado escondido en el dibujo.
 */
import { makeRng } from "./util.js";

/** Sal propia: no comparte tirada con fortaleza, peligro, botín ni patrullas. */
export const BLOCK_SALT = 0x2c9be51d;

/** Las tres fases, siempre en este orden. `clear` es la clave que se guarda. */
export const PHASES = Object.freeze([
  { key: "ships", foe: "nave", es: "Naves", en: "Ships" },
  { key: "sats", foe: "satelite", es: "Satélites", en: "Satellites" },
  { key: "guns", foe: "canon", es: "Cañones", en: "Guns" },
]);

/** Columnas a partir de las cuales un mundo se considera extenso (512 es el ancho de serie). */
export const WIDE_TILES = 512;

const isFortress = (body) => !!(body && body.fortress);

function wide(body) {
  return Number.isFinite(body?.widthTiles) && body.widthTiles > WIDE_TILES;
}

function danger(body) {
  const d = Math.trunc(Number(body?.danger));
  return Number.isFinite(d) ? Math.max(0, Math.min(2, d)) : 0;
}

/** Topes de la tabla de diseño: ni un mundo extremo pasa de aquí. */
export const CAPS = Object.freeze({ ships: 5, sats: 4, guns: 3 });

/** Una sola tirada por cuerpo: o no hay extra, o una fase suma exactamente uno.
 *  Así la semilla mueve como mucho un enemigo del total, nunca el tamaño del asalto. */
function extraPhase(seed, body, base) {
  const r = makeRng(((seed >>> 0) ^ (body?.seed >>> 0) ^ BLOCK_SALT) >>> 0);
  if (r() < 0.5) return null;
  const room = PHASES.map((p) => p.key).filter((k) => base[k] < CAPS[k]);
  if (!room.length) return null;
  return room[Math.min(room.length - 1, Math.floor(r() * room.length))];
}

/** Cuenta de enemigos por fase. Nunca por debajo de los mínimos de la tabla ni por encima del tope. */
export function phaseCounts(body, seed = 0) {
  const d = danger(body),
    w = wide(body),
    b = body || {};
  // El jefe final tiene tres puntos de montaje en la estación; la oleada de cañones es fija.
  const base = { ships: 2 + d + (w ? 1 : 0), sats: 2 + (d >= 2 ? 1 : 0), guns: 3 };
  const extra = extraPhase(seed, b, base);
  if (extra) base[extra] += 1;
  return base;
}

/** Plan de la órbita, o `null` si el cuerpo no es fortaleza. */
export function blockadePlan(sistema, body) {
  if (!isFortress(body)) return null;
  const n = phaseCounts(body, sistema?.seed ?? 0);
  return {
    v: 1,
    body: body.id,
    phases: PHASES.map((p) => ({ key: p.key, foe: p.foe, count: n[p.key] })),
    total: PHASES.reduce((a, p) => a + n[p.key], 0),
  };
}

/** Fases ya cerradas de este cuerpo, en orden y sin repetidos. Tolera partidas sin registro. */
export function clearedPhases(record, bodyId) {
  const list = record?.[bodyId]?.cleared;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const k of list)
    if (PHASES.some((p) => p.key === k) && !seen.has(k)) seen.add(k);
  return PHASES.filter((p) => seen.has(p.key)).map((p) => p.key);
}

/** La fase que toca ahora, o `null` si la órbita ya está limpia. */
export function nextPhase(record, plan) {
  if (!plan) return null;
  const done = clearedPhases(record, plan.body);
  return plan.phases.find((p) => !done.includes(p.key)) || null;
}

/** Marca una fase como cerrada. Devuelve el registro nuevo; no muta el de entrada. */
export function markPhase(record, plan, key) {
  if (!plan || !PHASES.some((p) => p.key === key)) return record || {};
  const next = { ...(record || {}) },
    prev = next[plan.body] && typeof next[plan.body] === "object" ? next[plan.body] : {};
  const done = clearedPhases(record, plan.body);
  if (done.includes(key)) return next;
  // Se guarda en orden de fase, no en orden de llegada: la ficha lo lee tal cual.
  const merged = PHASES.map((p) => p.key).filter((k) => k === key || done.includes(k));
  next[plan.body] = { ...prev, cleared: merged };
  return next;
}

/** Sólo se puede bajar con las tres fases cerradas. */
export function canLand(record, plan) {
  if (!plan) return true;
  return clearedPhases(record, plan.body).length === PHASES.length;
}

/** Renglón de la ficha: lo que falta se dice en castellano llano, sin revelar cantidades. */
export function blockadeLine(record, plan, en = false) {
  if (!plan) return "";
  const done = clearedPhases(record, plan.body);
  if (done.length === PHASES.length)
    return en ? "Orbit clear: you can land." : "Órbita limpia: puedes aterrizar.";
  const pend = plan.phases.filter((p) => !done.includes(p.key));
  const names = pend.map((p) => {
    const spec = PHASES.find((q) => q.key === p.key);
    return en ? spec.en.toLowerCase() : spec.es.toLowerCase();
  });
  // Los tres nombres de fase son plurales, así que el remate no concuerda en singular.
  const head = en ? "Defences: " : "Defensas: ";
  const tail = en ? " pending." : " pendientes.";
  return head + names.join(", ") + tail;
}
