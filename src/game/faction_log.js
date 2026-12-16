/** 1.5.3 · Facciones entre pilotos: una sola verdad, sin servidor.
 *
 * Reglas que este módulo hace cumplir, y nada más:
 * - **Se funda con amigos.** Para fundar hacen falta al menos dos amigos ya
 *   hechos (1.5.1): no se arrastra a un desconocido a una facción. La facción
 *   nace **en formación** y pasa a **fundada** cuando el fundador y dos más han
 *   aceptado; hasta entonces no da librea ni territorio.
 * - **Capitán único.** Sólo el capitán invita y expulsa. Cambiar de capitán es
 *   la moción de 2/3, que llega en 1.5.4; aquí no hay forma de cambiarlo.
 * - **Nadie entra sin aceptar.** Una invitación no es pertenencia: hace falta
 *   el `join` del invitado, y caduca a los 3 días de juego.
 * - **Toda salida se escribe.** Salir, ser expulsado y todo lo demás queda como
 *   evento con quién y cuándo; el estado se deduce al leer, no se guarda aparte.
 * - **La expulsión cuesta**: no se puede volver a esa facción durante 3 días de
 *   juego. Se dice al expulsar, no se descubre después.
 * - **Siete miembros como máximo**, contando al capitán. Las facciones que ya
 *   superaban el límite se conservan; no admiten nuevas altas hasta volver a
 *   tener espacio.
 *
 * Nada de apodos como firma: la identidad es la de instalación (`by`). Este
 * módulo no toca claves ni cifra nada.
 */

export const FACTION_WIRE = "voyager.faction.v1";

/** Una invitación sin responder caduca a los 3 días de juego. */
export const INVITE_MS = 3 * 24 * 60 * 60 * 1000;
/** Tras ser expulsado no se puede volver a esa facción en 3 días de juego. */
export const EXILE_MS = 3 * 24 * 60 * 60 * 1000;
/** Miembros mínimos para que una facción quede fundada: fundador y dos más. */
export const MIN_MEMBERS = 3;
/** Máximo de integrantes totales, incluido el capitán. */
export const MAX_MEMBERS = 7;
/** Rangos: etiqueta visible, sin permisos. */
export const RANK_MIN = 2;
export const RANK_MAX = 12;
/** Nombres de facción. */
export const NAME_MIN = 3;
export const NAME_MAX = 18;
/** Libreas disponibles: las mismas 16 × 6 del piloto (`pilot_livery.js`). */
export const HUES = 16;
export const MARKS = 6;

const idOK = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const clockOK = (v) => Number.isSafeInteger(v) && v > 0 && v < 2 ** 48;
const hex24 = (v) => typeof v === "string" && /^[a-f0-9]{24}$/.test(v);

/** Recorta un texto para mostrarlo, sin inventarlo ni dejar pasar direccionales. */
export const cleanText = (s, max = NAME_MAX) =>
  (typeof s === "string" ? s : "")
    .normalize("NFC")
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Nombre de facción válido, o `""`. */
export function factionName(s) {
  const v = cleanText(s, NAME_MAX);
  return v.length >= NAME_MIN ? v : "";
}

/** Rango válido, o `""`. 2–12 caracteres, sin controles. */
export function factionRank(s) {
  const v = cleanText(s, RANK_MAX);
  return v.length >= RANK_MIN ? v : "";
}

/**
 * Valida y normaliza un evento de facción. Devuelve `null` si no es admisible.
 * Actos: `found` · `invite` · `join` · `no` · `cancel` · `expel` · `leave` · `rank`.
 */
export function factionEvent(e) {
  if (
    !e ||
    e.type !== FACTION_WIRE ||
    e.v !== 1 ||
    !idOK(e.by) ||
    !idOK(e.fid) ||
    !clockOK(e.clock) ||
    ![
      "found",
      "invite",
      "join",
      "no",
      "cancel",
      "expel",
      "leave",
      "rank",
      "vote",
      "feud",
    ].includes(e.act)
  )
    return null;
  const out = { type: FACTION_WIRE, v: 1, by: e.by, fid: e.fid, act: e.act, clock: e.clock };
  if (e.act === "found") {
    const name = factionName(e.name);
    if (!name || !Number.isInteger(e.hue) || e.hue < 0 || e.hue >= HUES) return null;
    if (!Number.isInteger(e.mark) || e.mark < 0 || e.mark >= MARKS) return null;
    out.name = name;
    out.hue = e.hue;
    out.mark = e.mark;
  }
  // `join` no lleva destinatario: el que se une es `by`, y lo que necesita es el
  // reloj de la invitación (`ask`).
  if (["invite", "no", "cancel", "expel"].includes(e.act)) {
    if (!idOK(e.to) || e.to === e.by) return null;
    out.to = e.to;
  }
  // `join`, `no` y `cancel` responden a una invitación concreta: sin su reloj no
  // se sabe a qué dicen que sí, y un sí suelto no vale.
  if (["join", "no", "cancel"].includes(e.act)) {
    if (!clockOK(e.ask)) return null;
    out.ask = e.ask;
  }
  if (e.act === "join" || e.act === "rank") {
    const rank = factionRank(e.rank);
    if (rank) out.rank = rank;
  }
  // El primer invite/join de un cliente nuevo activa el límite en ese punto
  // del historial. Lo anterior se reproduce intacto (también facciones >7); a
  // partir de ahí, cualquier alta cuenta, incluso si llega de un cliente viejo.
  if (["invite", "join"].includes(e.act) && e.limited === true) out.limited = true;
  // Un voto lleva a qué moción responde (`mot`, su reloj de apertura) y a quién
  // propone (`cand`); sin candidato es una abstención dicha, no un voto perdido.
  if (e.act === "vote") {
    if (!clockOK(e.mot)) return null;
    out.mot = e.mot;
    // Se puede votar por uno mismo: abrir la moción es proponerse, y prohibirlo
    // obligaría a buscar un valedor para algo que el grupo decide igual.
    if (e.cand != null) {
      if (!idOK(e.cand)) return null;
      out.cand = e.cand;
    } else out.cand = null;
    // La moción de enemistad viaja como voto de la misma familia, con `feud`
    // apuntando al reloj de su `feud`. Así el capitán y la enemistad no se pisan.
    if (e.feud != null) {
      if (!clockOK(e.feud)) return null;
      out.feud = e.feud;
    }
  }
  // 1.5.5 · Abrir una enemistad de facción (`feud`): contra otra facción o
  // contra un piloto suelto. El que abre la moción se cuenta el primero.
  if (e.act === "feud") {
    if (!idOK(e.to) || e.to === e.by) return null;
    out.to = e.to;
  }
  if (e.act === "expel") {
    const note = cleanText(e.note, 40);
    if (note) out.note = note;
  }
  const name = cleanText(e.name, 36);
  if (name && e.act !== "found") out.name = name;
  // Semilla de la librea: la firma el que funda, para que no cambie al reenviar.
  if (e.act === "found" && hex24(e.seed)) out.seed = e.seed;
  return out;
}

/** Identidad de una facción: la del fundador y el reloj de la fundación. */
export const factionId = (by, clock) => "f" + by + "-" + clock;

/** Clave de orden estable: un evento por emisor, acto y reloj. */
const sameEvent = (a, b) =>
  a.by === b.by &&
  a.act === b.act &&
  a.clock === b.clock &&
  (a.to || "") === (b.to || "") &&
  (a.ask || 0) === (b.ask || 0);

/** Estado vacío: no perteneces a nada. */
export const NO_FACTION = Object.freeze({
  fid: "",
  name: "",
  hue: -1,
  mark: -1,
  captain: "",
  members: [],
  count: 0,
  formed: false,
  me: null,
  invite: null,
  exile: 0,
  why: "none",
});

/**
 * Resuelve la facción de este piloto a partir de los eventos que conoce.
 *
 * `me` es la identidad propia; `now` el reloj de juego en milésimas (0 = sin
 * reloj: nada caduca). Devuelve un estado con la lista de miembros ordenada, el
 * capitán, la invitación viva (si hay) y la fecha hasta la que está desterrado.
 */
export function factionOf(events, me, now = 0) {
  return factionView(events, me, now).st;
}

/**
 * La facción de **otro** piloto: `{fid, members[]}` o `null`.
 *
 * 1.5.5 lo necesita para arrastrar la enemistad a la facción del enemigo; no
 * añade estado nuevo, resuelve lo mismo con otras siglas.
 */
export function factionTeam(events, who, now = 0) {
  if (!idOK(who)) return null;
  const st = factionView(events, who, now).st;
  return st?.me ? { fid: st.fid, members: st.members.map((m) => m.by) } : null;
}

/**
 * La facción de este piloto, con **todas** las mociones de enemistad resueltas
 * (1.5.5). Devuelve `null` si no está dentro.
 */
export function factionFeuds(events, me, now = 0) {
  const st = factionOf(events, me, now);
  if (!st?.me) return null;
  const rows = (Array.isArray(events) ? events : [])
    .map((e) => factionEvent(e))
    .filter((e) => e && e.fid === st.fid && e.act === "feud")
    .sort((a, b) => a.clock - b.clock);
  return { st, rows };
}

/**
 * Lo mismo que `factionOf`, pero además devuelve la ficha de la facción de la
 * que uno está desterrado. Un desterrado no tiene facción (`st`), pero la
 * pantalla y el hilo privado necesitan su nombre para decir de qué lo han
 * echado; sin esto sólo se sabría la fecha.
 */
export function factionView(events, me, now = 0, exiles = []) {
  const all = [];
  for (const e of Array.isArray(events) ? events : []) {
    const v = factionEvent(e);
    if (v && !all.some((u) => sameEvent(u, v))) all.push(v);
  }
  const bare = { ...NO_FACTION };
  if (!all.length || !idOK(me)) return { st: bare, exileFaction: null };
  all.sort((a, b) => a.clock - b.clock || (a.by < b.by ? -1 : 1));

  // 1. Fundaciones: una facción por identidad, con la primera que se vio.
  const factions = new Map();
  for (const e of all) {
    if (e.act !== "found" || factions.has(e.fid)) continue;
    // Una fundación ajena sólo interesa si hay algo que te ate a ella: una
    // invitación, una entrada o una expulsión tuya. Así el libro no se llena de
    // facciones de desconocidos.
    const tied =
      e.by === me ||
      all.some((o) => o.fid === e.fid && o.by === me) ||
      all.some((o) => o.fid === e.fid && o.to === me);
    if (!tied) continue;
    factions.set(e.fid, {
      fid: e.fid,
      name: e.name,
      hue: e.hue,
      mark: e.mark,
      captain: e.by,
      at: e.clock,
      members: new Map([[e.by, { by: e.by, rank: "", at: e.clock }]]),
      invites: new Map(),
      exiles: new Map(),
      votes: [],
      limitAt: 0,
    });
  }
  if (!factions.size) return { st: bare, exileFaction: null };

  // 2. Un solo pase: altas, bajas, invitaciones, rangos y mociones, en orden de
  // reloj. El capitán **no** es un dato fijo: se recalcula con los votos que ya
  // constan, así una moción ganada cambia quién invita y quién expulsa desde ese
  // mismo punto del historial y no antes.
  const capOf = (f) => captainOf(f, [...f.members.values()], now);
  for (const e of all) {
    const f = factions.get(e.fid);
    if (!f) continue;
    const captain = capOf(f).captain;
    if (["invite", "join"].includes(e.act) && e.limited && !f.limitAt)
      f.limitAt = e.clock;
    switch (e.act) {
      case "invite":
        // Sólo el capitán invita, y a alguien que ya es amigo suyo: la amistad
        // se comprueba fuera, en el puerto, con el libro de relaciones.
        if (e.by !== captain) break;
        if (f.members.has(e.to) || (f.limitAt && f.members.size >= MAX_MEMBERS)) break;
        f.invites.set(e.to, { to: e.to, by: e.by, clock: e.clock });
        break;
      case "cancel":
        if (e.by !== captain) break;
        if (f.invites.get(e.to)?.clock === e.ask) f.invites.delete(e.to);
        break;
      case "join": {
        const inv = f.invites.get(e.by);
        if (!inv || inv.clock !== e.ask || inv.by !== captain) break;
        // Un desterrado no vuelve mientras dure el destierro. El límite se
        // activa con el primer invite/join nuevo; lo histórico queda intacto.
        const until = f.exiles.get(e.by) || 0;
        if ((now && until > now) || (f.limitAt && f.members.size >= MAX_MEMBERS)) break;
        f.members.set(e.by, { by: e.by, rank: e.rank || "", at: e.clock, name: e.name });
        f.invites.delete(e.by);
        break;
      }
      case "no":
        if (f.invites.get(e.by)?.clock === e.ask) f.invites.delete(e.by);
        break;
      case "rank": {
        const m = f.members.get(e.by);
        if (!m) break;
        m.rank = e.rank || "";
        break;
      }
      case "expel": {
        if (e.by !== captain) break;
        if (!f.members.has(e.to)) break;
        f.members.delete(e.to);
        f.invites.delete(e.to);
        // El destierro empieza cuando consta la expulsión.
        f.exiles.set(e.to, e.clock + EXILE_MS);
        break;
      }
      case "leave":
        f.members.delete(e.by);
        break;
      case "vote": {
        // Dos cosas distintas que comparten acto: la moción del capitán y la de
        // enemistad (1.5.5). Se separan por el campo que manda en cada una.
        const row = { by: e.by, cand: e.cand || "", mot: e.mot, clock: e.clock };
        if (e.feud !== undefined) row.feud = e.feud;
        f.votes.push(row);
        break;
      }
      case "feud":
        // Abrir una enemistad de facción: hace falta una moción de 2/3.
        f.feuds ??= [];
        f.feuds.push({ by: e.by, to: e.to, clock: e.clock });
        break;
      default:
        break;
    }
  }

  // 2 bis. 1.5.5 · Expulsiones decididas por un conflicto interno (`exiles` viene
  // del libro de enemistades, que es quien resuelve esas votaciones). Se aplican
  // aquí como se aplicaría la expulsión del capitán: el miembro sale y queda
  // desterrado hasta la fecha dicha. Sin libro de enemistades no hay ninguna.
  if (Array.isArray(exiles) && exiles.length)
    for (const x of exiles) {
      const f = factions.get(x.fid);
      if (!f || !x.by) continue;
      if (!f.members.delete(x.by)) continue;
      f.invites.delete(x.by);
      f.exiles.set(x.by, Math.max(f.exiles.get(x.by) || 0, x.until || 0));
    }

  // 3. ¿A cuál pertenezco? La más reciente en la que estoy dentro.
  let mine = null;
  for (const f of factions.values()) if (f.members.has(me)) mine = f;
  if (mine) {
    const members = [...mine.members.values()].sort((a, b) => a.at - b.at);
    const meRow = mine.members.get(me),
      cap = capOf(mine);
    return { st: {
      fid: mine.fid,
      name: mine.name,
      hue: mine.hue,
      mark: mine.mark,
      captain: cap.captain,
      captainSince: cap.since,
      motion: factionMotion(mine.votes, members, now),
      members,
      count: members.length,
      formed: members.length >= MIN_MEMBERS,
      me: {
        member: true,
        captain: cap.captain === me,
        rank: meRow.rank || "",
        at: meRow.at,
      },
      invite: null,
      exile: 0,
      why: "member",
    }, exileFaction: null };
  }

  // 4. Fuera: ¿me están invitando a alguna? La más reciente y aún viva. Si
  // estoy desterrado de esa facción, su invitación no se me muestra: no podría
  // aceptarla, y enseñarla sería prometer algo que el juego no va a cumplir.
  let best = null;
  for (const f of factions.values()) {
    const inv = f.invites.get(me);
    if (!inv) continue;
    if (now && now - inv.clock >= INVITE_MS) continue;
    if (now && (f.exiles.get(me) || 0) > now) continue;
    if (!best || inv.clock > best.inv.clock) best = { f, inv };
  }
  // 5. Fuera y desterrado: se dice, con su fecha.
  let exile = 0,
    exileFid = "";
  for (const f of factions.values()) {
    const until = f.exiles.get(me) || 0;
    if (until > exile) {
      exile = until;
      exileFid = f.fid;
    }
  }
  if (best) {
    const f = best.f,
      bcap = capOf(f);
    return { st: {
      fid: f.fid,
      name: f.name,
      hue: f.hue,
      mark: f.mark,
      captain: bcap.captain,
      captainSince: bcap.since,
      motion: null,
      members: [...f.members.values()].sort((a, b) => a.at - b.at),
      count: f.members.size,
      formed: f.members.size >= MIN_MEMBERS,
      me: null,
      invite: { fid: f.fid, by: bcap.captain, clock: best.inv.clock, name: f.name },
      exile: 0,
      why: "invited",
    }, exileFaction: null };
  }
  const gone = exileFid ? factions.get(exileFid) : null,
    exileFaction = gone
      ? { fid: gone.fid, name: gone.name, hue: gone.hue, mark: gone.mark }
      : null;
  if (exile && (!now || exile > now))
    return { st: { ...NO_FACTION, exile, why: "exiled", exileFid }, exileFaction };
  if (exile) return { st: { ...NO_FACTION, why: "returned" }, exileFaction: null };
  return { st: bare, exileFaction: null };
}

/** Etiqueta corta para la ficha del piloto y el menú. */
export function factionLabel(st, i18n) {
  const en = i18n?.language === "en";
  if (!st || st.why === "none") return en ? "No faction" : "Sin facción";
  if (st.why === "member")
    return (en ? "Faction: " : "Facción: ") + st.name + (st.formed ? "" : en ? " (forming)" : " (en formación)");
  if (st.why === "invited") return (en ? "Invitation: " : "Invitación: ") + st.name;
  if (st.why === "exiled") return en ? "Exiled" : "Desterrado";
  if (st.why === "returned") return en ? "Exile over" : "Destierro cumplido";
  return en ? "No faction" : "Sin facción";
}

/**
 * El motivo de un rechazo, en palabras. `act` devuelve un código para que las
 * pruebas y la lógica lo comparen; en pantalla nunca se ve el código.
 */
export function factionReason(code, i18n) {
  const en = i18n?.language === "en";
  const table = {
    "faction-friends": [
      "Faltan amigos: hacen falta dos amistades ya hechas, no dos invitaciones.",
      "Not enough friends: it takes two friendships already made, not two invitations.",
    ],
    "faction-name": [
      "Ese nombre no vale: entre 3 y 18 letras o números, sin placas ni anuncios.",
      "That name will not do: 3 to 18 letters or digits, no plates or ads.",
    ],
    "faction-captain": [
      "Sólo el capitán invita y expulsa.",
      "Only the captain invites and expels.",
    ],
    "faction-friend": [
      "Sólo se invita a un amigo.",
      "You can only invite a friend.",
    ],
    "faction-inside": ["Ya está dentro.", "They are already in."],
    "faction-full": ["La facción ya tiene 7 miembros; no puede aceptar más.", "The faction already has 7 members; it cannot accept more."],
    "faction-exiled": [
      "Está desterrado de esta facción: el destierro dura 3 días de juego.",
      "They are exiled from this faction: it lasts 3 game days.",
    ],
    "faction-target": ["Ese destino no vale.", "That target will not do."],
    "faction-member": [
      "No eres miembro de esta facción.",
      "You are not a member of this faction.",
    ],
    "faction-motion": [
      "Ahora no se puede abrir una moción: mira el estado de la última.",
      "A motion cannot be opened now: check how the last one ended.",
    ],
    "faction-motion-closed": [
      "Esa moción ya se decidió.",
      "That motion is already decided.",
    ],
    "faction-motion-stale": [
      "Ese voto es de otra moción: vuelve a votar en la que está abierta.",
      "That vote belongs to another motion: vote again in the open one.",
    ],
    "faction-motion-cool": [
      "La última moción caducó: no hay otra en 7 días de juego.",
      "The last motion expired: no new one for 7 game days.",
    ],
    "faction-state": [
      "La facción ha cambiado: vuelve a mirar antes de repetirlo.",
      "The faction has changed: look again before repeating that.",
    ],
    "faction-self": [
      "El capitán no puede expulsarse a sí mismo.",
      "The captain cannot expel themselves.",
    ],
    "faction-pending": [
      "Tiene una entrega en mano sin cerrar: ciérrala antes de expulsar.",
      "They have an open handover: close it before expelling.",
    ],
  };
  const row = table[code];
  if (row) return en ? row[1] : row[0];
  return en ? "That cannot be done now." : "Eso no se puede hacer ahora.";
}

/**
 * Qué puede hacer este piloto ahora. El menú se pinta desde aquí: ni acciones
 * imposibles ni acciones sin efecto. `friends` es cuántos amigos tiene.
 */
export function factionActions(st, friends = 0, i18n) {
  const en = i18n?.language === "en",
    s = st || NO_FACTION;
  if (s.why === "member") {
    const out = [
      {
        act: "leave",
        label: en ? "Leave the faction" : "Salir de la facción",
        hint: en ? "Your bases leave the territory. Nobody becomes an enemy." : "Tus bases salen del territorio. Nadie se vuelve enemigo.",
      },
      {
        act: "rank",
        label: en ? "Change rank" : "Cambiar el rango",
        hint: en ? "A label, no permissions." : "Una etiqueta, sin permisos.",
      },
    ];
    if (s.me?.captain && s.count < MAX_MEMBERS) {
      out.unshift({
        act: "invite",
        label: en ? "Invite a friend" : "Invitar a un amigo",
        hint: en ? "Only the captain invites. The invitee has to accept." : "Sólo invita el capitán. El invitado tiene que aceptar.",
      });
      out.push({
        act: "expel",
        label: en ? "Expel a member" : "Expulsar a un miembro",
        hint: en ? "Everyone sees it in the log. They cannot come back for 3 game days." : "Todos lo ven en el registro. No puede volver en 3 días de juego.",
      });
    }
    // 1.5.4 · La moción la abre cualquier miembro, también contra el capitán.
    // No está en el menú cuando ya hay una abierta: se vota en la que hay.
    if (s.motion?.status !== "open")
      out.push({
        act: "motion",
        label: en ? "Motion of no confidence" : "Moción de confianza",
        hint: en
          ? "Two thirds of the members choose a new captain. Seven game days to decide."
          : "Dos tercios de los miembros eligen otro capitán. Siete días de juego para decidirlo.",
      });
    return out;
  }
  if (s.why === "invited")
    return [
      {
        act: "acceptFaction",
        label: en ? "Accept and join" : "Aceptar y entrar",
        hint: en ? "Your livery becomes the faction's." : "Tu librea pasa a ser la de la facción.",
      },
      {
        act: "declineFaction",
        label: en ? "Decline" : "Rechazar",
        hint: en ? "Nothing happens." : "No pasa nada.",
      },
    ];
  if (s.why === "exiled")
    return [
      {
        act: "none",
        label: en ? "Exile still running" : "Destierro en curso",
        hint: en ? "You cannot be invited to that faction yet." : "Todavía no pueden invitarte a esa facción.",
      },
    ];
  if (friends < MIN_MEMBERS - 1)
    return [
      {
        act: "none",
        label: en ? "Not enough friends" : "Faltan amigos",
        hint: en
          ? `A faction needs ${MIN_MEMBERS}: you and two friends with a pact already made.`
          : `Una facción necesita ${MIN_MEMBERS}: tú y dos amigos con el pacto ya hecho.`,
      },
    ];
  return [
    {
      act: "found",
      label: en ? "Found a faction" : "Fundar una facción",
      hint: en
        ? "Name it and invite two friends. It is founded when you and two others have accepted."
        : "Ponle nombre e invita a dos amigos. Queda fundada cuando hayáis aceptado tres.",
    },
  ];
}

/** Nombre y bandera al azar: nadie monopoliza «el rojo con rombo». */
export function rollFlag(rand = Math.random) {
  const pick = (n) => Math.min(n - 1, Math.max(0, Math.floor(rand() * n)));
  return { hue: pick(HUES), mark: pick(MARKS) };
}

/** Texto del anuncio de grupo: el hecho, sin texto libre de nadie. */
export function factionNews(e, names, i18n) {
  const en = i18n?.language === "en",
    who = cleanText(names?.by, 36) || (en ? "A pilot" : "Un piloto"),
    peer = cleanText(names?.to, 36) || (en ? "a pilot" : "un piloto"),
    fac = cleanText(names?.fid, 18) || "";
  const f = factionName(fac) || (en ? "a faction" : "una facción");
  if (e.act === "found") return en ? `${who} founded the faction ${f}.` : `${who} ha fundado la facción ${f}.`;
  if (e.act === "invite") return en ? `${who} invited ${peer} to ${f}.` : `${who} ha invitado a ${peer} a ${f}.`;
  if (e.act === "join") return en ? `${who} joined ${f}.` : `${who} se ha unido a ${f}.`;
  if (e.act === "no") return en ? `${who} declined the invitation to ${f}.` : `${who} ha rechazado la invitación a ${f}.`;
  if (e.act === "cancel") return en ? `${who} withdrew the invitation to ${peer}.` : `${who} ha retirado la invitación a ${peer}.`;
  if (e.act === "expel") return en ? `${who} expelled ${peer} from ${f}.` : `${who} ha expulsado a ${peer} de ${f}.`;
  if (e.act === "leave") return en ? `${who} left ${f}.` : `${who} ha salido de ${f}.`;
  if (e.act === "rank") return en ? `${who} is now ${peer} in ${f}.` : `${who} es ahora ${peer} en ${f}.`;
  return "";
}

/* ------------------------------------------------------------------ *
 * 1.5.4 · Moción y territorio
 * ------------------------------------------------------------------ */

/** Una moción que no reúne 2/3 en 7 días de juego caduca. */
export const MOTION_MS = 7 * 24 * 60 * 60 * 1000;
/** Tras caducar, la facción no puede abrir otra moción hasta pasados 7 días. */
export const MOTION_COOL_MS = 7 * 24 * 60 * 60 * 1000;

/** Valida un voto de moción: `{cand}` o `{}` (abstención explícita). */
export function factionVote(v) {
  if (!v || typeof v !== "object") return null;
  if (v.cand === undefined || v.cand === null) return {};
  return idOK(v.cand) ? { cand: v.cand } : null;
}

/**
 * La moción de la que cuelga un voto, o `""`.
 *
 * Cada voto lleva el reloj de la moción (`mot`) a la que responde: sin él no se
 * sabe a qué dice que sí, y un sí suelto no vale — la misma regla que en las
 * invitaciones. Un voto viejo nunca cuenta para una moción nueva.
 */
export const motionKey = (e) => (clockOK(e?.mot) ? String(e.mot) : "");

/**
 * Resuelve **todas** las mociones de una facción, en orden de apertura.
 *
 * Reglas, y nada más:
 * - Sólo cuenta el voto **más reciente de cada miembro** dentro de la misma
 *   moción: cambiar de candidato no suma dos veces.
 * - Sólo votan los **miembros actuales**: quien se fue o fue expulsado no vota,
 *   ni siquiera con un voto anterior.
 * - Gana quien reúne **2/3** de los miembros actuales (`ceil(2n/3)`), contando
 *   abstenciones en el total: abstenerse es no apoyar.
 * - Una moción abierta **antes** de que se cerrara la anterior no cuenta: el
 *   reloj de apertura manda, y así nadie adelanta una moción futura.
 * - Si pasan 7 días sin ganador, caduca, y la facción no puede abrir otra hasta
 *   7 días después. Con reloj 0 (sin partida en marcha) nada caduca.
 */
export function factionMotions(votes, members, now = 0) {
  const count = members.length,
    need = count ? Math.ceil((count * 2) / 3) : 0;
  // El voto más reciente de cada miembro, por moción.
  const byKey = new Map();
  for (const v of votes || []) {
    const k = motionKey(v);
    if (!k || !members.some((m) => m.by === v.by)) continue;
    if (!byKey.has(k)) byKey.set(k, new Map());
    const mine = byKey.get(k),
      old = mine.get(v.by);
    if (!old || v.clock > old.clock) mine.set(v.by, v);
  }
  const keys = [...byKey.keys()].sort((a, b) => Number(a) - Number(b));
  const out = [];
  let closed = 0;
  for (const k of keys) {
    const opened = Number(k);
    if (opened < closed) continue;
    const cast = [...byKey.get(k).values()].sort((a, b) => a.clock - b.clock),
      tally = new Map();
    // Cuenta el voto **vigente** de cada miembro: cambiar de candidato no suma
    // dos veces, y cambiar a tiempo puede deshacer un resultado que aún no se
    // había cerrado. Cuando el recuento vigente llega a 2/3, la moción está
    // decidida: se cierra en el instante en que se alcanzó, no al final.
    for (const v of cast) {
      if (!v.cand) continue;
      tally.set(v.cand, (tally.get(v.cand) || 0) + 1);
    }
    const rows = [...tally.entries()]
      .map(([cand, n]) => ({ cand, n }))
      .sort((a, b) => b.n - a.n || (a.cand < b.cand ? -1 : 1));
    let winner = rows.find((r) => r.n >= need)?.cand || "",
      at = 0;
    if (winner) {
      let n = 0;
      for (const v of cast)
        if (v.cand === winner && ++n >= need) {
          at = v.clock;
          break;
        }
    }
    const expired = !winner && !!(now && opened && now - opened >= MOTION_MS);
    if (!at && expired) at = opened + MOTION_MS;
    if (at) closed = at;
    out.push({
      key: k,
      opened,
      votes: cast,
      need,
      count,
      tally: rows,
      status: winner ? "won" : expired ? "expired" : "open",
      winner,
      closed: at,
      expires: opened + MOTION_MS,
    });
  }
  return out;
}

/** La moción que importa ahora: la última, o una vacía si no hay ninguna. */
export function factionMotion(votes, members, now = 0) {
  const all = factionMotions(votes, members, now),
    last = all[all.length - 1];
  return (
    last || {
      key: "",
      opened: 0,
      votes: [],
      need: members.length ? Math.ceil((members.length * 2) / 3) : 0,
      count: members.length,
      tally: [],
      status: "none",
      winner: "",
      closed: 0,
      expires: 0,
    }
  );
}

/**
 * El capitán que resulta de la historia: fundación y mociones ganadas, en orden.
 * Devuelve `{captain, since}`. Una moción caducada no cambia nada.
 */
function captainOf(f, members, now) {
  let captain = f.captain,
    since = f.at;
  for (const m of factionMotions(f.votes, members, now))
    if (m.status === "won" && members.some((x) => x.by === m.winner)) {
      captain = m.winner;
      since = Math.max(since, m.closed);
    }
  return { captain, since };
}

/**
 * ¿Puede abrirse una moción ahora? Devuelve `""` o el motivo.
 * `last` es el último cierre de moción conocido (`{status, closed}`).
 */
export function motionReason(motion, members, me, now = 0, last = null, i18n) {
  const en = i18n?.language === "en";
  if (!members.some((m) => m.by === me))
    return en ? "You are not a member." : "No eres miembro.";
  if (!members.length || members.length < 2)
    return en
      ? "A motion needs at least two members."
      : "Una moción necesita al menos dos miembros.";
  if (motion?.status === "open")
    return en
      ? "There is already an open motion: vote or wait."
      : "Ya hay una moción abierta: vota o espera.";
  if (last?.status === "expired" && now && last.closed && now - last.closed < MOTION_COOL_MS)
    return en
      ? "The last motion expired: no new one for 7 game days."
      : "La última moción caducó: no hay otra en 7 días de juego.";
  return "";
}

/**
 * Territorio: la unión de las bases **fundadas por los miembros**, según lo que
 * el mapa ya sabe. `bases` es una lista de `{star, body, owner, label}`; se
 * devuelven las que pertenecen a miembros actuales. Una base en disputa no es de
 * nadie todavía y por tanto no cuenta.
 */
export function factionBases(bases, members) {
  const who = new Set((members || []).map((m) => m.by));
  return (bases || [])
    .filter((b) => b && who.has(b.owner))
    .map((b) => ({ star: b.star, body: b.body, owner: b.owner, label: b.label || "" }))
    .sort(
      (a, b) =>
        (a.star < b.star ? -1 : a.star > b.star ? 1 : 0) ||
        (a.body < b.body ? -1 : a.body > b.body ? 1 : 0) ||
        (a.owner < b.owner ? -1 : 1),
    );
}
