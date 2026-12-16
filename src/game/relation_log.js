/** 1.5.1 · Relaciones entre pilotos: amistad bilateral y neutral por defecto.
 *
 * Reglas que este módulo hace cumplir, sin red y sin servidor:
 * - **Neutral es el estado por defecto** y no se declara: sin eventos no hay
 *   relación, y «rechazar» no deja rastro de tercera categoría.
 * - **Amistad bilateral**: uno propone y el otro acepta. Sin la aceptación del
 *   otro no hay amistad.
 * - **La amistad, una vez hecha, persiste**: no se cae porque se cierre el hilo
 *   privado ni porque el otro cambie de aparato. Lo que caduca es la **solicitud
 *   sin responder** (`OFFER_MS`), no la amistad.
 * - **Declarar enemistad rompe la amistad** (1.5.5): no se puede ser amigo y
 *   enemigo a la vez. La enemistad no se guarda aquí; este módulo sólo recibe el
 *   reloj del corte (`cut(me, other)`) y deja de ver la amistad anterior.
 *
 * Nada de apodos ni firmas: la identidad es la de instalación (`by`). El módulo
 * no toca claves: sólo ordena y valida eventos.
 */

export const FRIEND_WIRE = "voyager.friend.v1";

/**
 * 1.6.6 · La solicitud viaja **como mensaje** del hilo privado.
 *
 * Desde 1.6.5 el hilo es la puerta única del mensaje privado, así que la
 * propuesta de amistad deja de ser un aviso aparte: se escribe en la
 * conversación con esa persona, con los dos botones dentro —«Aceptar» y
 * «Rechazar»—, y el mensaje sin leer ya enciende el aviso del HUD como
 * cualquier otro. El hecho sigue siendo el mismo evento de `voyager.friend.v1`
 * de la 1.5.1: lo que cambia es dónde se lee y cómo se responde.
 */
export const FRIEND_WIRE_ALIAS = "friend";

/** Propuesta sin responder: 7 días de juego. */
export const OFFER_MS = 7 * 24 * 60 * 60 * 1000;

const idOK = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const clockOK = (v) => Number.isSafeInteger(v) && v > 0 && v < 2 ** 48;

/** Estado de una pareja cuando no hay ningún evento válido. */
export const NEUTRAL = Object.freeze({
  friend: false,
  offer: "",
  at: 0,
  why: "neutral",
});

/** Recorta un nombre para mostrarlo, sin inventarlo. */
export const cleanName = (s) =>
  (typeof s === "string" ? s : "")
    .normalize("NFC")
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim()
    .slice(0, 36);

/**
 * Valida y normaliza un evento de amistad. Devuelve `null` si no es admisible.
 * `act`: `ask` (propongo) · `yes` (acepto) · `no` (rechazo) · `cancel` (retiro
 * mi propuesta). `ask` es el reloj de la propuesta a la que responde.
 */
export function relationEvent(e) {
  if (
    !e ||
    e.type !== FRIEND_WIRE ||
    e.v !== 1 ||
    !idOK(e.by) ||
    !idOK(e.to) ||
    e.by === e.to ||
    !["ask", "yes", "no", "cancel"].includes(e.act) ||
    !clockOK(e.clock)
  )
    return null;
  if (e.act !== "ask" && !clockOK(e.ask)) return null;
  const out = {
    type: FRIEND_WIRE,
    v: 1,
    by: e.by,
    to: e.to,
    act: e.act,
    clock: e.clock,
  };
  if (e.act !== "ask") out.ask = e.ask;
  const name = cleanName(e.name);
  if (name) out.name = name;
  return out;
}

/** Clave canónica de pareja: el orden no importa. */
export const pairKey = (a, b) => (a < b ? a + "|" + b : b + "|" + a);

/** ¿Son estos dos eventos el mismo hecho, contado dos veces? */
const same = (a, b) =>
  a.by === b.by &&
  a.to === b.to &&
  a.act === b.act &&
  a.clock === b.clock &&
  (a.ask || 0) === (b.ask || 0);

/**
 * Resuelve la relación de una pareja a partir de los eventos de los dos lados.
 *
 * `me` es la identidad propia; `now` el reloj de juego en milésimas (0 = sin
 * reloj: nada caduca). Devuelve `{friend, offer, at, why}` con
 * `offer ∈ ""|"out"|"in"` y `why ∈ neutral|friend|offer-out|offer-in|expired`.
 */
export function relationOf(events, me, now = 0, cut = null) {
  const list = [];
  for (const e of Array.isArray(events) ? events : []) {
    const v = relationEvent(e);
    if (v && (v.by === me || v.to === me)) list.push(v);
  }
  if (!list.length) return { ...NEUTRAL };
  // Un evento por emisor y hecho: si llega repetido o con reloj viejo, se queda
  // el primero; el orden de llegada no crea amistades.
  const uniq = [];
  for (const e of list) if (!uniq.some((u) => same(u, e))) uniq.push(e);
  const asks = uniq.filter((e) => e.act === "ask");
  if (!asks.length) return { ...NEUTRAL };
  // 1.5.5 · Una enemistad declarada después de la amistad la rompe: la amistad
  // anterior al corte no cuenta, y tampoco una propuesta que ya no está viva.
  const since = typeof cut === "function" ? Number(cut(me)) || 0 : 0;
  // Propuestas de las dos direcciones; una por reloj de propuesta.
  const answers = (ask) =>
    uniq.filter(
      (e) =>
        e.act !== "ask" &&
        e.ask === ask.clock &&
        e.by !== ask.by &&
        e.to === ask.by &&
        e.clock >= ask.clock,
    );
  let friend = false,
    at = 0;
  for (const ask of asks) {
    const yes = answers(ask).find((e) => e.act === "yes");
    if (yes && (!since || yes.clock > since)) {
      friend = true;
      at = Math.max(at, yes.clock, ask.clock);
      break;
    }
  }
  if (friend) return { friend: true, offer: "", at, why: "friend" };
  // Ninguna propuesta aceptada: ¿hay alguna viva esperando respuesta?
  const open = asks
    .filter((ask) => {
      const a = answers(ask),
        cancelled = a.some((e) => e.act === "no");
      const dropped = uniq.some(
        (e) =>
          e.act === "cancel" &&
          e.by === ask.by &&
          e.to === ask.to &&
          e.clock >= ask.clock,
      );
      return !cancelled && !dropped;
    })
    .sort((a, b) => b.clock - a.clock);
  if (!open.length) return { ...NEUTRAL };
  const last = open.filter((e) => !since || e.clock > since).sort((a, b) => b.clock - a.clock)[0];
  if (!last) return { ...NEUTRAL };
  const fresh = !now || now - last.clock < OFFER_MS;
  if (!fresh) return { friend: false, offer: "", at: last.clock, why: "expired" };
  const mine = last.by === me;
  return {
    friend: false,
    offer: mine ? "out" : "in",
    at: last.clock,
    why: mine ? "offer-out" : "offer-in",
  };
}

/**
 * 1.6.6 · Texto de la tarjeta de solicitud dentro del hilo. Sin datos del
 * remitente salvo el nombre que ya consta en la conversación, y sin texto libre:
 * el jugador no puede escribir una propuesta con otras palabras.
 */
export function requestText(rel, i18n) {
  const en = i18n?.language === "en",
    r = rel || NEUTRAL;
  if (r.offer === "in")
    return en
      ? "Friendship request. It needs your yes: until then you are both neutral."
      : "Solicitud de amistad. Hace falta tu sí: hasta entonces seguís en neutral.";
  if (r.offer === "out")
    return en
      ? "You proposed friendship. Waiting for their yes; you remain neutral until then."
      : "Has propuesto amistad. Esperando su sí; hasta entonces seguís en neutral.";
  if (r.why === "expired")
    return en
      ? "The friendship request expired without an answer. You both stay neutral."
      : "La solicitud de amistad caducó sin respuesta. Seguís en neutral.";
  if (r.friend)
    return en ? "You are friends." : "Sois amigos.";
  return "";
}

/**
 * 1.6.6 · Texto del mensaje de amistad tal como se lee en el hilo, según quién
 * lo escribió y qué acción lleva. Sin texto libre del jugador en ningún caso.
 */
export function friendText(own, act, i18n) {
  const en = i18n?.language === "en";
  if (act === "ask")
    return own
      ? en
        ? "You asked to be friends. Waiting for their yes; until then you are both neutral."
        : "Has propuesto amistad. Esperando su sí; hasta entonces seguís en neutral."
      : en
        ? "Friendship request. It needs your yes: until then you are both neutral."
        : "Solicitud de amistad. Hace falta tu sí: hasta entonces seguís en neutral.";
  if (act === "yes")
    return en ? "Friendship accepted. You are friends." : "Amistad aceptada. Sois amigos.";
  if (act === "no")
    return en
      ? "Request declined. You both stay neutral."
      : "Solicitud rechazada. Seguís en neutral.";
  return en
    ? "Request withdrawn. You both stay neutral."
    : "Solicitud retirada. Seguís en neutral.";
}

/** Etiqueta corta y honesta para la ficha del piloto y el menú del hilo. */
export function relationLabel(rel, i18n) {
  const en = i18n?.language === "en",
    r = rel || NEUTRAL;
  if (r.friend) return en ? "Friends" : "Amigos";
  if (r.offer === "in") return en ? "Wants to be friends" : "Pide amistad";
  if (r.offer === "out") return en ? "Friend request sent" : "Amistad pedida";
  if (r.why === "expired") return en ? "Request expired" : "Solicitud caducada";
  return en ? "Neutral" : "Neutral";
}

/**
 * Qué se puede hacer, según el estado. Los botones del menú se pintan desde
 * aquí: ni acciones imposibles ni acciones sin efecto. La amistad hecha no
 * ofrece retirarla en solitario: se rompe al declarar enemistad (1.5.4).
 */
export function relationActions(rel, i18n, opts = null) {
  const en = i18n?.language === "en",
    r = rel || NEUTRAL;
  // 1.5.5 · Con un enemigo no hay nada que ofrecer aquí: ni amistad (no se puede
  // ser amigo y enemigo) ni declarar (ya lo son). La paz la ofrece el libro de
  // enemistades, en su propio carril. Es la regla de siempre: ni acciones
  // imposibles ni acciones sin efecto.
  // 1.5.5 · Declarar la enemistad está al alcance tanto de un amigo como de un
  // neutral: es unilateral. Si ya hay una propuesta de paz viva, lo que toca es
  // responderla, no declarar otra cosa.
  if (opts?.foe) return [];
  const foe = [
    {
      act: "declareFoe",
      label: en ? "Declare enemy" : "Declarar enemigo",
      hint: en
        ? "Unilateral and mutual: it breaks friendship and reaches their faction."
        : "Unilateral y de efecto mutuo: rompe la amistad y alcanza a su facción.",
    },
  ];
  if (r.friend) return foe;
  if (r.offer === "in")
    return [
      {
        act: "acceptFriend",
        label: en ? "Accept friendship" : "Aceptar la amistad",
        hint: en ? "Bilateral: it needs your yes." : "Bilateral: hace falta tu sí.",
      },
      {
        act: "declineFriend",
        label: en ? "Decline" : "Rechazar",
        hint: en ? "You stay neutral." : "Os quedáis en neutral.",
      },
      ...foe,
    ];
  if (r.offer === "out")
    return [
      {
        act: "cancelFriend",
        label: en ? "Cancel request" : "Cancelar la solicitud",
        hint: en ? "It has not been answered yet." : "Todavía no ha respondido.",
      },
      ...foe,
    ];
  return [
    {
      act: "askFriend",
      label: en ? "Offer friendship" : "Proponer amistad",
      hint: en
        ? "The other pilot has to accept. Until then you are both neutral."
        : "El otro piloto tiene que aceptar. Hasta entonces seguís en neutral.",
    },
    ...foe,
  ];
}

/**
 * Texto del anuncio para el grupo: el hecho y los dos nombres, nada más. Se
 * publica como mensaje normal del grupo, así que un tercero puede atestiguarlo.
 */
export function relationNews(e, otherName, i18n) {
  const en = i18n?.language === "en",
    who = cleanName(e.name) || (en ? "A pilot" : "Un piloto"),
    peer = cleanName(otherName) || (en ? "the other pilot" : "el otro piloto");
  if (e.act === "ask")
    return en
      ? `${who} proposes friendship to ${peer}. It needs ${peer}'s yes.`
      : `${who} propone amistad a ${peer}. Hace falta el sí de ${peer}.`;
  if (e.act === "yes")
    return en
      ? `${who} and ${peer} are now friends.`
      : `${who} y ${peer} ahora son amigos.`;
  if (e.act === "cancel")
    return en
      ? `${who} withdrew the friendship request. Both stay neutral.`
      : `${who} ha retirado la propuesta de amistad. Los dos siguen en neutral.`;
  return en
    ? `${who} declined the friendship request. Both stay neutral.`
    : `${who} ha rechazado la amistad. Los dos siguen en neutral.`;
}
