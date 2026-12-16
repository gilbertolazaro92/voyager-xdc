/** 1.5.0 · Tarjetas de coordenadas para el hilo privado.
 *
 * Una tarjeta NO es una posición viva ni una prueba de presencia: es un sitio
 * con hora, que el receptor decide visitar. Se envía dentro del sobre privado
 * que ya existe (`private_port.js`), con el mismo cifrado y la misma pareja
 * verificada. Nada de esto se escribe en el grupo ni en el registro de colonias.
 *
 * Lo que sí es: un punto de la superficie, con su estrella y su cuerpo, fechado.
 * Lo que no es: un radar, un viaje gratis ni un permiso. El coste lo calcula
 * `jumpQuote`/`fare` en el aparato que decide viajar, con sus propias reservas.
 */

/** Reglas de envío. Un bloqueado no manda ni recibe tarjetas. */
export const CARD = {
  /** Una tarjeta cada 20 s por pareja: sin esto, el hilo es un localizador. */
  gap: 20000,
  /** Pasado este tiempo el botón «Ir» se apaga; el texto y la hora se quedan. */
  fresh: 30 * 60000,
  text: 60,
};

/** Reservado: motivo de error cuando el cuerpo ya no existe. */
export const tooFar = { why: "body" };

const clean = (s) =>
  (typeof s === "string" ? s : "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const id = (s) =>
  typeof s === "string" && /^[A-Za-z0-9]{1,12}$/.test(s) ? s : "";

const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);

/**
 * Tarjeta que se puede enviar desde este instante de la partida.
 * Devuelve `null` si el piloto no está en un cuerpo (en órbita, en el muelle,
 * dentro de un puesto o en pleno salto): no hay punto que ofrecer.
 * @returns {{star:string, body:string, x:number, y:number, at:number}|null}
 */
export function placeCard(s) {
  const p = s?.player,
    c = s?.cuerpo;
  // `s.yard` existe también cuando el jugador está de pie en el muelle; por eso
  // el cuerpo tiene que ser de superficie, no basta con mirar `yard`.
  if (!p || !c || !s.planet || s.inside || s.viaje || s.air) return null;
  if (c.kind === "estacion") return null;
  if (!p.onGround || !s.ship?.free) return null;
  if (typeof s.starId !== "string" || typeof c.id !== "string") return null;
  const x = num(p.x, 0, 1e7),
    y = num(p.y, 0, 1e7);
  if (x === null || y === null) return null;
  return {
    star: id(s.starId) || s.starId,
    body: id(c.id) || c.id,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    at: Number.isFinite(s.time) ? Math.round(s.time * 1000) : 0,
  };
}

/** Tarjeta tal como viaja dentro del sobre: op `place`, claves fijas. */
export function placeEvent(card, note = "") {
  if (!card || !validCard(card)) return null;
  const t = clean(note).slice(0, CARD.text);
  return {
    star: card.star,
    body: card.body,
    x: card.x,
    y: card.y,
    at: card.at,
    ...(t ? { text: t } : {}),
  };
}

export function validCard(v) {
  return (
    !!v &&
    id(v.star) !== "" &&
    id(v.body) !== "" &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Math.abs(v.x) < 1e7 &&
    Math.abs(v.y) < 1e7 &&
    Number.isSafeInteger(v.at) &&
    v.at >= 0 &&
    v.at < 2 ** 48 &&
    (v.text === undefined || (typeof v.text === "string" && v.text.length <= CARD.text))
  );
}

/**
 * ¿Se puede pulsar «Ir»? Depende del receptor, no del emisor.
 * @param {object} card tarjeta recibida
 * @param {number} now reloj del juego en ms
 * @returns {{state:'fresh'|'stale', why:''}} `why` vacío = se puede viajar
 */
export function cardState(card, now) {
  if (!validCard(card)) return { state: "stale", why: "bad" };
  if (!(now - card.at <= CARD.fresh)) return { state: "stale", why: "old" };
  return { state: "fresh", why: "" };
}

/**
 * Traza el rumbo hacia una tarjeta. No mueve la nave: dice qué pasaría.
 * `quote` es el de `jumpQuote` para otra estrella, o el coste local ya calculado.
 * @returns {{ok:boolean, why:string, cost:number|null, legs:number}}
 *   `why`: 'orbit' si no está en órbita · 'here' si ya está en ese cuerpo ·
 *          'range'/'short'/'core'/'closed'/'unknown' tal como los devuelve el viaje
 */
export function planCard(s, card, quote = null) {
  if (!validCard(card)) return { ok: false, why: "unknown", cost: null, legs: 0 };
  // Ni dentro de un puesto, ni en pleno salto, ni sin nave: fuera de ahí, lo que
  // decide es estar en órbita. `ship.free` no vale aquí: despegado también cuenta.
  if (!s || s.inside || s.viaje || s.air || !s.ship)
    return { ok: false, why: "orbit", cost: null, legs: 0 };
  // «En órbita» es literal: aparcada en la superficie (`outside`) no cuenta,
  // aunque la nave esté entera y con combustible.
  if (!s.ship.canNavigate) return { ok: false, why: "orbit", cost: null, legs: 0 };

  const local = card.star === s.starId;
  if (local) {
    if (card.body === s.cuerpo?.id) return { ok: false, why: "here", cost: 0, legs: 0 };
    const body = s.sistema?.porId?.[card.body];
    // Un cuerpo de otro sistema con la misma estrella no debería existir; si
    // aparece, se trata como desconocido en vez de inventar un rumbo.
    if (!body) return { ok: false, why: "unknown", cost: null, legs: 0 };
    return { ok: true, why: "", cost: 0, legs: 1 };
  }
  if (!quote || quote.why)
    return {
      ok: false,
      why: quote?.why || "range",
      cost: quote?.cost ?? null,
      legs: 2,
    };
  return { ok: true, why: "", cost: quote.cost, legs: 2 };
}

/** Motivo legible del fallo, en el idioma del juego. */
export function planWhy(why, i18n) {
  const en = i18n?.language === "en",
    T = (a, b) => (en ? b : a);
  switch (why) {
    case "orbit":
      return T(
        "Sube a la órbita para trazar el rumbo.",
        "Climb to orbit to plot the course.",
      );
    case "here":
      return T("Ya estás en ese cuerpo.", "You are already at that body.");
    case "old":
      return T(
        "La tarjeta ha caducado. Pide otras coordenadas.",
        "This card has expired. Ask for new coordinates.",
      );
    case "body":
      return T("Ese cuerpo ya no está.", "That body is gone.");
    case "short":
      return T("Carga insuficiente.", "Insufficient charge.");
    case "core":
      return T("Instala el RI-01 en Alondra.", "Install the RI-01 aboard Alondra.");
    case "closed":
      return T("Ese sistema no está abierto.", "That system is not open.");
    case "range":
      return T("Fuera del radio. Busca una escala.", "Out of range. Choose a stopover.");
    default:
      return T("No hay rumbo a ese sitio.", "There is no course to that place.");
  }
}

/** Etiqueta de la tarjeta en la lista del hilo. */
export function cardLabel(card, i18n, now) {
  const en = i18n?.language === "en",
    T = (a, b) => (en ? b : a);
  if (!validCard(card)) return T("Coordenadas ilegibles", "Unreadable coordinates");
  const st = cardState(card, now);
  const age = Math.max(0, Math.round((now - card.at) / 60000));
  const when =
    st.state === "stale"
      ? T("caducada", "expired")
      : age < 1
        ? T("hace menos de 1 min", "less than 1 min ago")
        : T("hace " + age + " min", age + " min ago");
  return `${card.star} · ${card.body} · ${when}`;
}

/** Destino local resuelto, para reutilizar el viaje que ya existe. */
export function cardDest(s, card) {
  if (!validCard(card) || card.star !== s?.starId) return null;
  return s.sistema?.porId?.[card.body] || null;
}

/** Normaliza una tarjeta guardada en la ficha. Nada de confiar en lo que venga. */
export function pendCard(card) {
  if (!validCard(card)) return null;
  const t = clean(card.text).slice(0, CARD.text);
  return {
    star: card.star,
    body: card.body,
    x: card.x,
    y: card.y,
    at: card.at,
    ...(t ? { text: t } : {}),
  };
}

/** Lo mismo, al leer una partida guardada. */
export const readPlace = pendCard;

