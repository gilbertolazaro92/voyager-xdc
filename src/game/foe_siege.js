/** 1.5.5 · Cofres enemigos: 3 s de fuerza bruta con la Screw-It-All.
 *
 * Reglas, sin red y sin servidor:
 * - Sólo se fuerza un cofre de ruinas que caiga **dentro del radio de una base
 *   fundada cuyo dueño sea enemigo**. Un cofre en suelo neutral, o de un neutral,
 *   no se abre: no hay nada que forzar.
 * - **No es instantáneo**: 3 s de juego con la herramienta, y se puede
 *   interrumpir (soltar la tecla, cambiar de sala, moverse, pausa).
 * - **El armario personal de una base ajena no existe en tu máquina**: su
 *   contenido sólo se carga en el cliente de su dueño, así que forzarlo sería
 *   prometer un botín que no está. Por eso el objetivo son los cofres de ruinas,
 *   que se derivan de la semilla del sistema y los ve todo el mundo igual.
 * - El dueño recibe el aviso **en su juego** al volver, con hora y autor si
 *   consta. Nada de notificaciones del mensajero.
 */

/** Tiempo de fuerza bruta, en segundos de juego. */
export const FORCE_SECONDS = 3;

/** Radio de la base, en tiles: un cofre más lejos no es «de la base». */
export const BASE_RADIUS_TILES = 40;

/** Distancia mínima para poder usar la herramienta sobre el cofre. */
export const REACH_TILES = 1.6;

const dist = (a, b) => Math.abs(a - b);

/**
 * ¿Es este cofre forzable? Devuelve `""` si sí, o el motivo por el que no.
 *
 * `ruin` es `{x, doorX, kind}` del emplazamiento; `boxes` la lista de cofres que
 * tiene; `bases` las bases enemigas `{star, body, owner, label, x, y}` del mismo
 * cuerpo; `planet` el planeta para envolver la distancia en el cilindro.
 */
export function forceReason(s) {
  const p = s.planet,
    ruin = s.ruin;
  if (s.paused || s.invOpen || s.mapaAbierto || s.viaje || s.yard || s.inside)
    return "force-busy";
  if (!s.ship?.free) return "force-ship";
  if (!ruin) return "force-site";
  if (!s.bases?.length) return "force-enemy";
  if (!Number.isFinite(s.planetX) || !p) return "force-place";
  // La mano tiene que estar sobre el cofre. La distancia se mide en el cilindro:
  // una base al otro lado del cierre cuenta igual que una al lado.
  const raw = dist(s.planetX, ruin.x),
    dx = p.width ? Math.min(raw, p.width - raw) : raw;
  if (dx > REACH_TILES * 16) return "force-far";
  if (!s.bases.some((b) => nearBase(b, ruin, p))) return "force-enemy";
  return "";
}

/** ¿El emplazamiento cae dentro del radio de esta base? */
export function nearBase(base, ruin, planet) {
  if (!Number.isFinite(base.x)) return false;
  const w = planet?.width || 0,
    raw = dist(base.x, ruin.x),
    dx = w ? Math.min(raw, w - raw) : raw;
  return dx <= BASE_RADIUS_TILES * 16;
}

/** Estado inicial del asedio. */
export function startForce(key) {
  return { key, t: 0, done: false };
}

/**
 * Avanza el asedio. Devuelve `{t, done}` y no toca el inventario: abrir el cofre
 * es cosa de `vestige_chest.openBox`, con las reglas de siempre (una pila cada
 * vez, lo que no quepa se queda dentro).
 */
export function stepForce(f, dt, holding) {
  if (!f || f.done) return f;
  if (!holding) return null; // soltar la tecla interrumpe y no deja rastro
  f.t = (f.t || 0) + Math.max(0, Math.min(dt, 0.25));
  // El reloj de los fotogramas no es exacto: 180 pasos de 1/60 no suman 3 justos.
  // Se compara con holgura para que la fuerza bruta termine cuando debe.
  if (f.t >= FORCE_SECONDS - 1e-6) {
    f.t = FORCE_SECONDS;
    f.done = true;
  }
  return f;
}

/** Progreso de 0 a 1, para la barra. */
export const forceProgress = (f) =>
  f ? Math.max(0, Math.min(1, (f.done ? FORCE_SECONDS : f.t || 0) / FORCE_SECONDS)) : 0;

/** Motivo legible. */
export function forceMessage(code, i18n) {
  const en = i18n?.language === "en",
    row = {
      "force-busy": [
        "Ahora no: cierra lo que tengas abierto.",
        "Not now: close what you have open.",
      ],
      "force-ship": [
        "La nave tiene que estar en el suelo y libre.",
        "The ship must be landed and free.",
      ],
      "force-site": [
        "Aquí no hay ningún cofre que forzar.",
        "There is no chest to force here.",
      ],
      "force-enemy": [
        "Este cofre no es de una base enemiga: no se abre.",
        "This chest is not from an enemy base: it stays shut.",
      ],
      "force-place": ["No se sabe dónde estás.", "Your position is unknown."],
      "force-far": [
        "Acércate al cofre: hábil con la mano encima.",
        "Get closer: the tool has to be on the chest.",
      ],
      "force-tool": [
        "Hace falta la Screw-It-All en la mano.",
        "You need the Screw-It-All in hand.",
      ],
      "force-done": ["El cofre ha cedido.", "The chest gave way."],
    }[code];
  if (!row) return "";
  return en ? row[1] : row[0];
}
