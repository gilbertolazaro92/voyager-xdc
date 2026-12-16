/** Radar de pilotos sobre las dos cartas.
 *
 * Qué se dibuja: la señal de ubicación reciente que ya viaja en la radio de
 * presencia (poses con estrella y cuerpo). No se guarda, no se escribe en el
 * historial y no se inventa una trayectoria: durante un salto el piloto no
 * tiene cuerpo, y el mapa lo dice así en vez de dibujar una línea.
 *
 * Qué NO se dibuja: nada que venga del rumbo guardado, de una colonia con
 * nombre o del último mensaje. Esos datos son duraderos y no prueban que
 * alguien esté ahí.
 *
 * El bloqueo de Personal no se aplica aquí (decisión cerrada con el jugador:
 * la radio se difunde a todo el grupo y filtrar por bloqueo revelaría una
 * relación privada, además de ocultar una posición ya difundida).
 */

/** Misma ventana que el resto de la presencia viva. */
export const PIN_TTL = 60000;

const nfc = (s) =>
  (typeof s === "string" ? s : "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 36);

/**
 * Señales que la radio tiene ahora mismo, una por piloto.
 * @returns {Array<{by,name,star,body,kind,node,at}>}
 */
export function pins(crew, now = null) {
  const radio = crew?.radio;
  if (!crew?.active || !radio?.peers) return [];
  if (now === null) now = typeof radio.now === "function" ? radio.now() : Date.now();
  const best = new Map();
  for (const [by, p] of radio.peers) {
    if (by === crew.by || !p?.star) continue;
    if (now - p.at >= PIN_TTL) continue;
    const old = best.get(by);
    if (old && old.at >= p.at) continue;
    best.set(by, {
      by,
      name: nfc(p.name) || "EVA",
      star: p.star,
      body: p.body,
      kind: p.kind === "eva" ? "eva" : p.kind === "ship" ? "ship" : "hidden",
      node: p.node || "",
      at: p.at,
      // Sin cuerpo propio durante el salto: se puede decir la estrella, no el cuerpo.
      transit: p.kind === "hidden",
    });
  }
  return [...best.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
  );
}

/** Señales de una estrella concreta, para la carta del sistema. */
export function systemPins(crew, starId) {
  return pins(crew).filter((p) => p.star === starId);
}

/** Señales agrupadas por estrella, para el atlas galáctico. */
export function starPins(crew) {
  const map = new Map();
  for (const p of pins(crew)) {
    const row = map.get(p.star) || { star: p.star, names: [], transit: 0 };
    row.names.push(p.name);
    if (p.transit) row.transit++;
    map.set(p.star, row);
  }
  return map;
}

/**
 * ¿Se puede centrar el sistema en esta señal? Sólo si el piloto está en el
 * sistema que se está mirando y su cuerpo pertenece a él y se puede visitar.
 */
export function focusBody(scene, pin) {
  if (!pin || pin.transit) return null;
  if (pin.star !== scene.starId) return null;
  const sys = scene.sistema;
  if (!sys) return null;
  const lista = sys.bodies || [];
  return (
    lista.find((x) => x.id === pin.body) ||
    (sys.yard && sys.yard.id === pin.body ? sys.yard : null) ||
    null
  );
}

/**
 * Piloto más cercano al punto tocado, dentro de un radio de dedo. Sirve para
 * que un toque en el pin abra su ficha en vez de viajar al cuerpo.
 */
export function pinAt(signals, x, y, ax, ay, radius = 11) {
  let best = null,
    d = radius;
  for (const p of signals) {
    if (p.transit) continue;
    const q = { x: ax(p), y: ay(p) };
    const v = Math.hypot(x - q.x, y - q.y);
    if (v <= d) {
      d = v;
      best = p;
    }
  }
  return best;
}

/** Texto de la etiqueta: nombre y, si procede, aviso de tránsito. */
export function pinLabel(p, en) {
  if (p.transit) return p.name + (en ? " · in transit" : " · en tránsito");
  return p.name;
}

/** Distancia corta para la ficha del cuerpo: cuerpos de diferencia, no una cifra falsa. */
export function nearBody(scene, pin) {
  const b = focusBody(scene, pin);
  if (!b) return "";
  const lista = scene.sistema?.bodies || [];
  const a = lista.findIndex((x) => x.id === scene.cuerpo?.id),
    i = lista.findIndex((x) => x.id === b.id);
  if (a < 0 || i < 0 || a === i) return "";
  return String(Math.abs(a - i));
}
