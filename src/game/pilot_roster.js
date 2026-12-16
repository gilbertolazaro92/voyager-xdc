/** Lista de pilotos activos para la pausa.
 *
 * Regla de oro: esto NO es un registro de actividad ni un historial. Sólo se
 * mira la radio de presencia viva (FlightRadio + LiveWatch), que olvida a un
 * piloto a los pocos segundos de dejar de oírlo. Ni el rumbo, ni una colonia
 * con nombre, ni el último mensaje del historial prueban que alguien esté aquí
 * ahora mismo: por eso nunca se consultan.
 *
 * 1.6.5 · Este módulo tampoco decide permisos, pero ya no hay solicitud que
 * negociar: la lista es la **puerta única** del mensaje privado. «Escribir» abre
 * el hilo de esa pareja a través de PrivatePort (bloqueo, cierre e historial), y
 * el primer mensaje ya llega sin aceptación ni código.
 */
import { actorOK } from "./expedition_log.js";
import { peerTag } from "./private_journal.js";

/** Estados de presencia que la lista puede nombrar, de más a menos reciente. */
export const PRESENCE = {
  HERE: "here", // señal de posición dentro de la ventana de dibujo
  AWAY: "away", // dijo «bye» sin salir: sigue en el adjunto
  LOST: "lost", // dejó de oírse hace más de un minuto
  LEFT: "left", // cerró sesión a propósito
};

/** Un piloto desaparecido hace más de esto ya no cuenta como activo. */
const LIMIT = 60000;
/** Pasado este silencio la lista lo olvida: no se convierte en un historial. */
const SESSION = 300000;

const nfc = (s) =>
  (typeof s === "string" ? s : "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 36);

const rank = (s) =>
  s === PRESENCE.HERE ? 4 : s === PRESENCE.AWAY ? 3 : s === PRESENCE.LOST ? 2 : 1;

/**
 * Reúne lo que la radio sabe ahora. No toca el disco, no pide red y no
 * inventa a nadie: un piloto sin poses ni avisos simplemente no aparece.
 * @returns {{here:Array, away:Array, quiet:Array, total:number}}
 */
export function roster(crew, now = null) {
  const out = { here: [], away: [], quiet: [], total: 0 };
  const radio = crew?.radio;
  if (!crew?.active || !radio?.watch) return out;
  // La radio cuenta con su propio reloj de sesión, no con la hora del teléfono:
  // dos aparatos con horas distintas no pueden decidir quién está aquí.
  if (now === null) now = typeof radio.now === "function" ? radio.now() : Date.now();
  const seen = new Map();
  const push = (by, name, state, extra = {}) => {
    if (!actorOK(by) || by === crew.by) return;
    const old = seen.get(by);
    // El mismo piloto sólo aparece una vez; gana el estado más reciente.
    if (old && rank(old.state) <= rank(state)) {
      Object.assign(old, { state, ...extra });
      return;
    }
    if (old) return;
    seen.set(by, { by, name: nfc(name) || "EVA", state, ...extra });
  };
  // 1. La radio de presencia manda: es lo único que prueba «ahora».
  for (const p of radio.watch.pilots.values()) {
    if (!p.observed) continue;
    const fresh = now - p.at < LIMIT;
    // LiveWatch habla de «up/away/lost/left»; la lista usa sus propias palabras.
    const state = !fresh
      ? PRESENCE.LOST
      : p.state === "up"
        ? PRESENCE.HERE
        : p.state === "away"
          ? PRESENCE.AWAY
          : PRESENCE.LOST;
    push(p.by, p.name, state, {
      talk: !!p.talk && p.state === "up",
      at: p.at,
    });
  }
  // 2. Las poses en vuelo traen nombre y posición; nunca contradicen al reloj.
  for (const [by, p] of radio.peers || []) {
    if (now - p.at >= LIMIT) continue;
    const old = seen.get(by);
    const where = {
      star: p.star,
      body: p.body,
      kind: p.kind,
      node: p.node,
      transit: p.kind === "hidden",
    };
    // La fila ya existe por el aviso de presencia: sólo se le añade dónde está.
    if (old) {
      Object.assign(old, where, old.at ? {} : { at: p.at });
      continue;
    }
    push(by, p.name, PRESENCE.HERE, { at: p.at, ...where });
  }
  for (const v of seen.values()) {
    // Sin una señal reciente no hay fila: la lista nunca se vuelve un registro.
    if (now - (v.at || 0) >= SESSION) continue;
    if (v.state === PRESENCE.HERE) out.here.push(v);
    else if (v.state === PRESENCE.AWAY) out.away.push(v);
    else out.quiet.push(v);
  }
  const byName = (a, b) =>
    a.name.localeCompare(b.name, "es", { sensitivity: "base" });
  out.here.sort(byName);
  out.away.sort(byName);
  out.quiet.sort(byName);
  // El total cuenta filas mostradas, no contactos oídos en algún momento.
  out.total = out.here.length + out.away.length + out.quiet.length;
  return out;
}

/**
 * Estado del mensaje privado de un piloto concreto, con las palabras de la lista.
 *
 * 1.6.5 · Sin claves, sin códigos y sin solicitudes: o hay hilo o no lo hay, y
 * lo único que cambia con el uso son los mensajes sin leer. No autoriza nada;
 * sólo describe lo que PrivatePort ya decidió. `key` es del hilo si existe y
 * `by` la dirección con la que se estrena uno nuevo desde la lista.
 */
export function personalState(box, by) {
  if (!box || box.state !== "ready") return { kind: "opening", by };
  const blocked = box.blocked.has(by);
  const cards = [...box.cards.values()].filter((p) => p.by === by && p.type);
  let best = null,
    unread = 0;
  for (const card of cards) {
    const key = peerTag(card),
      v = box.view(key);
    unread += v.unread || 0;
    // Se queda con el hilo que tiene algo abierto y, si no, con el último usado.
    const rank = (v.open.length ? 2e9 : 0) + (v.history.at(-1)?.e.n || 0);
    if (!best || rank > best.rank) best = { key, card, rank };
  }
  const base = {
    by,
    key: best?.key || "",
    card: best?.card || null,
    sid: best ? box.view(best.key).current?.sid || "" : "",
    unread,
    blocked,
  };
  if (blocked) return { ...base, kind: "blocked" };
  return { ...base, kind: best ? "open" : "none" };
}

/** Etiqueta corta del estado, en los dos idiomas del juego. */
export function personalLabel(info, en) {
  const k = info?.kind;
  const t = (es, en2) => (en ? en2 : es);
  if (k === "opening") return t("Abriendo el buzón…", "Opening the inbox…");
  if (k === "blocked") return t("Bloqueado", "Blocked");
  if (k === "open") return t("Hilo abierto", "Thread open");
  return t("Sin hilo", "No thread yet");
}

/** Con un piloto bloqueado no se ofrece escribir; con el resto, siempre. */
export function canMessage(info) {
  return !!info && info.kind !== "opening" && info.kind !== "blocked";
}

/** Presencia en palabras, sin insinuar que alguien mira la pantalla. */
export function presenceLabel(state, en) {
  const t = (es, en2) => (en ? en2 : es);
  if (state === PRESENCE.HERE) return t("Señal reciente", "Recent signal");
  if (state === PRESENCE.AWAY) return t("En pausa", "Paused");
  if (state === PRESENCE.LOST) return t("Sin señal", "No signal");
  if (state === PRESENCE.LEFT) return t("Sesión cerrada", "Session closed");
  return "";
}
