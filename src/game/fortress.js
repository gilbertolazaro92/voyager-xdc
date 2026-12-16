/** 1.6.1 · Clasificación de fortalezas planetarias.
 *
 * Un cuerpo es fortaleza o no lo es, y eso no se decide al mirarlo: sale de su
 * semilla, como el relieve y las patrullas. El sorteo usa un PRNG propio y
 * **después** de todos los históricos, así que ningún planeta, luna, órbita ni
 * patrulla anterior cambia de sitio por añadir esta capa.
 *
 * Reglas cerradas con el autor:
 *  - El mundo inicial **nunca** es fortaleza.
 *  - Cada sistema tiene **al menos una**: se garantiza una en cada sistema.
 *  - En los sistemas de cuatro planetas o más puede salir **una segunda**, con
 *    una tirada extra del mismo PRNG.
 *  - En esta entrega la fortaleza **avisa pero deja aterrizar**: el sello de la
 *    órbita llega con los asaltos (1.6.2).
 */
import { makeRng } from "./util.js";

/** Sal de la capa. Distinta de las de relieve, clima, patrullas y vestigios. */
export const FORTRESS_SALT = 0x5be1f0a7;
/** Desde este número de planetas el sistema puede tener una segunda fortaleza. */
export const SECOND_FROM = 4;
/** Probabilidad de la segunda, sólo en sistemas grandes. */
export const SECOND_CHANCE = 0.45;

const planets = (bodies) => (Array.isArray(bodies) ? bodies.filter((b) => b?.kind === "planeta") : []);

/** Ids ordenados como los creó el sistema (P0, P1…), no por hash. */
function ranked(list) {
  return [...list].sort((a, b) => {
    const na = Number(String(a.id).replace(/^P/, "")),
      nb = Number(String(b.id).replace(/^P/, ""));
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0;
  });
}

/**
 * Marca `b.fortress` (booleano) en todos los planetas del sistema.
 * Idempotente: con la misma semilla, el mismo reparto.
 * @param {object[]} bodies cuerpos del sistema, con al menos un planeta
 * @param {string} inicio id del planeta donde empieza la partida
 * @param {number} seed semilla del sistema
 * @returns {string[]} ids de los planetas fortaleza, en orden de creación
 */
export function assignFortress(bodies, inicio, seed) {
  const list = planets(bodies);
  for (const b of list) b.fortress = false;
  if (!list.length) return [];
  const candidates = ranked(list.filter((b) => b.id !== inicio));
  // Un sistema de un solo planeta que además es el inicial no puede tener fortaleza sin
  // contradecir «el mundo inicial nunca». Se devuelve vacío y el Atlas lo dice.
  if (!candidates.length) return [];
  const r = makeRng(((Number.isFinite(seed) ? seed >>> 0 : 0) ^ FORTRESS_SALT) >>> 0);
  const first = candidates[Math.floor(r() * candidates.length) % candidates.length];
  const chosen = [first];
  // La segunda sólo en sistemas grandes y sólo si quedan planetas que no sean el inicial.
  if (list.length >= SECOND_FROM && candidates.length > 1 && r() < SECOND_CHANCE) {
    const rest = candidates.filter((b) => b !== first);
    const second = rest[Math.floor(r() * rest.length) % rest.length];
    if (second) chosen.push(second);
  }
  for (const b of chosen) b.fortress = true;
  return ranked(chosen).map((b) => b.id);
}

/** Lista de fortalezas de un sistema ya marcado. Lectura pura, sin azar. */
export function fortresses(bodies) {
  return ranked(planets(bodies).filter((b) => b.fortress));
}

/** ¿Es fortaleza este cuerpo? Acepta el objeto o el id dentro del sistema. */
export function isFortress(sys, body) {
  const b = typeof body === "string" ? sys?.porId?.[body] : body;
  return !!(b && b.kind === "planeta" && b.fortress);
}
