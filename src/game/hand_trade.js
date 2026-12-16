/** 1.5.2 · Entrega en mano entre aliados (≤ 5 bloques).
 *
 * No hay «enviar objeto a distancia»: hay **entrega en mano**, y el que la
 * recibe comprueba la distancia con su propia pose, no con lo que diga el dador.
 * Si el dador pudiera afirmarla, se podría «entregar» desde otra estrella.
 *
 * Reglas:
 * - Sólo entre **amigos** (1.5.1) o **misma facción** (1.5.3, cuando exista).
 * - **≤ 5 bloques**, medidos en el cliente que recibe, con la última pose de
 *   radio del dador: misma estrella, mismo cuerpo, distancia en bloques.
 * - Una cesión es **un evento** (dador, receptor, objeto, cantidad, nonce). Se
 *   aplica una vez: un evento repetido no duplica nada.
 * - **Todo o nada**: si al receptor no le cabe, no se acepta a medias y el
 *   objeto sigue en el dador.
 */
import { TILE } from "./world.js";
import { STACK } from "./inventory.js";

/** Alcance de la entrega en mano, en bloques. */
export const REACH = 5;
/** Una oferta sin respuesta caduca a los 2 minutos de juego. */
export const OFFER_MS = 120000;
/** Créditos por entrega: un número, con el mismo control de cercanía. */
export const MAX_CREDITS = 9999;

const idOK = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const clockOK = (v) => Number.isSafeInteger(v) && v > 0 && v < 2 ** 48;
const itemOK = (v) => typeof v === "string" && /^[A-Za-z][A-Za-z0-9]{0,23}$/.test(v);

/** Distancia en bloques entre dos poses, o `null` si no están en el mismo sitio. */
export function reachOf(mine, theirs) {
  if (!mine || !theirs) return null;
  if (mine.star !== theirs.star || mine.body !== theirs.body) return null;
  if (!Number.isFinite(mine.x) || !Number.isFinite(mine.y)) return null;
  if (!Number.isFinite(theirs.x) || !Number.isFinite(theirs.y)) return null;
  return Math.hypot(mine.x - theirs.x, mine.y - theirs.y) / TILE;
}

/** ¿Se puede entregar? Devuelve "" o el motivo, que es lo que se dice. */
export function handReason(dist) {
  if (dist === null || dist === undefined) return "place";
  return dist <= REACH + 1e-9 ? "" : "far";
}

/**
 * Valida una oferta de entrega. `kind` es `item` (objeto) o `credits`.
 * `nonce` es único por oferta y es lo que impide aplicarla dos veces.
 */
export function handOffer(o) {
  if (
    !o ||
    !idOK(o.from) ||
    !idOK(o.to) ||
    o.from === o.to ||
    !["item", "credits"].includes(o.kind) ||
    !clockOK(o.clock) ||
    !idOK(o.nonce)
  )
    return null;
  const out = {
    v: 1,
    from: o.from,
    to: o.to,
    kind: o.kind,
    clock: o.clock,
    nonce: o.nonce,
  };
  if (o.kind === "item") {
    if (!itemOK(o.item) || !Number.isSafeInteger(o.n) || o.n < 1 || o.n > STACK)
      return null;
    out.item = o.item;
    out.n = o.n;
  } else {
    if (!Number.isSafeInteger(o.n) || o.n < 1 || o.n > MAX_CREDITS) return null;
    out.n = o.n;
  }
  return out;
}

/** Valida el cierre de una oferta: aceptada o no, y por quién. */
export function handAnswer(a) {
  if (
    !a ||
    !idOK(a.from) ||
    !idOK(a.to) ||
    !idOK(a.nonce) ||
    !["take", "pass"].includes(a.act) ||
    !clockOK(a.clock)
  )
    return null;
  return { v: 1, from: a.from, to: a.to, nonce: a.nonce, act: a.act, clock: a.clock };
}

/**
 * Estado de las entregas de una pareja. `me` es la identidad propia.
 * Devuelve `{offer, accepted}`:
 * - `offer`: la oferta viva que me toca (recibida y sin cerrar) o la mía en
 *   espera, con `mine` para saberlo.
 * - `accepted`: lo que **yo** recibí y ya está confirmado (para aplicar una vez).
 */
export function handState(offers, answers, me, now = 0) {
  // Un nonce, una oferta: el mismo evento repetido no cuenta dos veces.
  const seen = new Set();
  const list = [];
  for (const o of Array.isArray(offers) ? offers : []) {
    const v = handOffer(o);
    if (v && !seen.has(v.nonce)) {
      seen.add(v.nonce);
      list.push(v);
    }
  }
  const done = new Map();
  for (const a of Array.isArray(answers) ? answers : []) {
    const v = handAnswer(a);
    if (v) done.set(v.nonce, v);
  }
  const settled = (o) => {
    const a = done.get(o.nonce);
    return !!a && a.act === "take";
  };
  const live = list
    .filter((o) => !done.has(o.nonce))
    .sort((a, b) => b.clock - a.clock);
  const incoming = live.filter((o) => o.to === me);
  const outgoing = live.filter((o) => o.from === me);
  const fresh = (o) => !now || now - o.clock < OFFER_MS;
  const take = incoming.find(fresh) || null;
  const wait = outgoing.find(fresh) || null;
  return {
    offer: take ? { ...take, mine: false } : wait ? { ...wait, mine: true } : null,
    accepted: list.filter((o) => settled(o) && o.to === me),
  };
}

/**
 * Aplica una entrega aceptada a los contenedores. Devuelve
 * `{item, n, credits}` con lo que **realmente** entró (0 si no cupo nada).
 * No decide la cercanía: eso lo hace quien llama con `handReason`.
 */
export function applyHand(offer, bag, wallet) {
  if (!offer) return { item: 0, credits: 0 };
  if (offer.kind === "credits")
    return { item: 0, credits: Math.min(offer.n, MAX_CREDITS) };
  return { item: Math.min(offer.n, bag.room(offer.item, true)), credits: 0 };
}

/** Texto de la oferta para el hilo: dice qué y cuánto, no cuánto llevas. */
export function handLabel(offer, i18n, items) {
  const en = i18n?.language === "en",
    name =
      offer?.kind === "credits"
        ? en
          ? "credits"
          : "créditos"
        : items?.[offer?.item]?.[i18n?.language === "en" ? "en" : "es"] ||
          offer?.item ||
          "?";
  const n = offer?.n || 0;
  return offer?.kind === "credits"
    ? `${n} ${name}`
    : `${n} × ${name}`;
}

/**
 * ¿A quién puedo entregar? Amigos con pose reciente y cerca. La lista no
 * revela a quién no se ve: sólo los que están al alcance ahora.
 */
export function handTargets(pose, poses, friends) {
  const out = [];
  for (const [by, name] of friends || new Map()) {
    if (!idOK(by) || by === pose?.by) continue;
    const dist = reachOf(pose, (poses || new Map()).get(by));
    if (handReason(dist) === "") out.push({ by, name, distance: dist });
  }
  return out.sort((a, b) => a.distance - b.distance);
}
