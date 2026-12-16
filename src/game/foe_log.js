/** 1.5.5 · Enemistad declarada entre pilotos y entre facciones.
 *
 * Reglas que este módulo hace cumplir, sin red y sin servidor:
 * - **Declarar es unilateral y surte efecto en los dos** (`declare`). No hace
 *   falta que el otro conteste para que la enemistad exista: si hiciera falta su
 *   sí, la víctima de un robo podría negarse a ser enemiga y el robo no tendría
 *   consecuencia ninguna.
 * - **Volver exige a los dos** (`propose` + `accept`, la misma pareja de actos
 *   que la amistad). `refuse` cierra la propuesta sin cambiar nada.
 * - **Declarar enemistad rompe la amistad en el mismo acto**: no se puede ser
 *   amigo y enemigo a la vez. El módulo de relaciones lo deduce de aquí con
 *   `declaredAt`, no de un evento aparte (ver `friend_book.js`).
 * - **Alcanza a la facción**: si el enemigo está en una facción fundada, sus
 *   compañeros son enemigos también, sin evento nuevo. Se deduce, no se escribe.
 * - **La facción también declara**, con una moción de dos tercios (`foeMotion`).
 *   Mientras la moción está abierta se puede votar; al ganar, el enemigo y su
 *   facción (si la tiene) quedan enemigos de la nuestra.
 *
 * Ni PvP ni derrota viven aquí: esta entrega sólo abre cofres.
 */

import { EXILE_MS } from "./faction_log.js";

export const FOE_WIRE = "voyager.foe.v1";

/** Moción de enemistad de una facción: 7 días de juego para votar. */
export const FOE_MOTION_MS = 7 * 24 * 60 * 60 * 1000;

const idOK = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const fidOK = (v) => typeof v === "string" && /^f[A-Za-z0-9_-]{1,80}$/.test(v);
const clockOK = (v) => Number.isSafeInteger(v) && v > 0 && v < 2 ** 48;

/** Sin enemistad: el estado por defecto, y no se declara. */
export const NO_FOE = Object.freeze({ foe: false, at: 0, by: "", why: "neutral" });

/**
 * Valida y normaliza un evento de enemistad. Devuelve `null` si no es admisible.
 *
 * `act`:
 * - `declare` — declaro enemistad (unilateral, efecto mutuo).
 * - `propose` — propongo volver al neutral (`to`, `ask` = 0).
 * - `accept` — acepto la propuesta de paz (`to`, `ask` = reloj de la propuesta).
 * - `refuse` — rechazo la propuesta (`to`, `ask`).
 *
 * En la facción (`fid` presente) sólo hay `declare` y `vote`: la facción no
 * propone paz, la deshace quien declaró o, si no, se queda como está.
 */
export function foeEvent(e) {
  if (!e || e.type !== FOE_WIRE || e.v !== 1 || !idOK(e.by) || !clockOK(e.clock))
    return null;
  const acts = ["declare", "propose", "accept", "refuse", "vote"];
  if (!acts.includes(e.act)) return null;
  const out = { type: FOE_WIRE, v: 1, by: e.by, act: e.act, clock: e.clock };

  if (e.fid !== undefined && e.fid !== null) {
    // Camino de facción: quién declara a qué otra facción o piloto, y los votos.
    if (!fidOK(e.fid)) return null;
    if (!idOK(e.to)) return null;
    if (e.by === e.to) return null;
    out.fid = e.fid;
    out.to = e.to;
    if (e.act === "vote") {
      // Un voto lleva el reloj de la moción a la que responde (`mot`) y, si es
      // contra alguien, a quién señala (`cand`); abstenerse es `cand` nulo.
      if (!clockOK(e.mot)) return null;
      out.mot = e.mot;
      out.cand = e.cand === null || e.cand === undefined ? null : e.cand;
      if (out.cand !== null && !idOK(out.cand)) return null;
    } else if (e.act !== "declare") return null;
  } else {
    // Camino de piloto: siempre con un destinatario, nunca consigo mismo.
    if (!idOK(e.to) || e.to === e.by) return null;
    out.to = e.to;
    if (e.act === "declare") {
      // nada más
    } else {
      if (!clockOK(e.ask)) return null;
      out.ask = e.ask;
    }
  }
  const name = cleanName(e.name);
  if (name) out.name = name;
  return out;
}

/** Recorta un nombre para mostrarlo, sin inventarlo. */
export function cleanName(s) {
  return (typeof s === "string" ? s : "")
    .normalize("NFC")
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim()
    .slice(0, 36);
}

/** Clave canónica de pareja: el orden no importa. */
export const pairKey = (a, b) => (a < b ? a + "|" + b : b + "|" + a);

const same = (a, b) =>
  a.by === b.by &&
  a.act === b.act &&
  a.clock === b.clock &&
  (a.to || "") === (b.to || "") &&
  (a.fid || "") === (b.fid || "") &&
  (a.ask || 0) === (b.ask || 0) &&
  (a.mot || 0) === (b.mot || 0) &&
  (a.cand || "") === (b.cand || "");

/** Deduplica y ordena por reloj; el orden de llegada no cambia nada. */
export function foeTimeline(events) {
  const out = [];
  for (const e of Array.isArray(events) ? events : []) {
    const v = foeEvent(e);
    if (v && !out.some((u) => same(u, v))) out.push(v);
  }
  out.sort(
    (a, b) =>
      a.clock - b.clock ||
      (a.by < b.by ? -1 : a.by > b.by ? 1 : 0) ||
      (a.act < b.act ? -1 : 1),
  );
  return out;
}

/**
 * Estado de enemistad de un piloto con otro, a partir de los eventos que conoce.
 *
 * Devuelve `{foe, at, by, why}` con `why ∈ neutral|foe|peace-out|peace-in`.
 * `at` es el reloj de la declaración vigente (o de la propuesta de paz viva).
 */
export function foeOf(events, me, other, now = 0) {
  if (!idOK(me) || !idOK(other) || me === other) return { ...NO_FOE };
  const list = foeTimeline(events).filter(
    (e) =>
      !e.fid &&
      ((e.by === me && e.to === other) || (e.by === other && e.to === me)),
  );
  if (!list.length) return { ...NO_FOE };
  const declares = list.filter((e) => e.act === "declare");
  if (!declares.length) return { ...NO_FOE };
  // La última declaración manda; se deshace con una paz aceptada posterior.
  const decl = declares[declares.length - 1];
  const peace = list.find(
    (e) =>
      e.act === "accept" &&
      e.clock >= decl.clock &&
      e.ask > 0 &&
      // La paz la propone cualquiera de los dos y la acepta el otro: el sí
      // siempre es de quien no propuso.
      list.some(
        (p) =>
          p.act === "propose" && p.clock === e.ask && p.by === e.to && p.to === e.by,
      ),
  );
  if (peace) return { foe: false, at: peace.clock, by: decl.by, why: "neutral" };
  // ¿Hay una propuesta de paz viva? Se ve distinta desde cada lado.
  const asks = list
    .filter((e) => e.act === "propose" && e.clock >= decl.clock)
    .sort((a, b) => b.clock - a.clock);
  for (const p of asks) {
    const answered = list.some(
      (e) => e.ask === p.clock && e.by !== p.by && (e.act === "accept" || e.act === "refuse"),
    );
    if (answered) continue;
    return {
      foe: true,
      at: p.clock,
      by: decl.by,
      why: p.by === me ? "peace-out" : "peace-in",
    };
  }
  return { foe: true, at: decl.clock, by: decl.by, why: "foe" };
}

/**
 * ¿Son estos dos pilotos enemigos, contando facciones?
 *
 * `factionOfPlayer(by)` devuelve `{fid, members[]}` de la facción en la que está
 * hoy esa identidad, o `null`. La enemistad alcanza a la facción: si un miembro
 * de la mía es enemigo declarado de un miembro de la tuya, lo somos todos. Sin
 * este plegado, robar la base de un compañero del enemigo saldría gratis.
 */
export function foesOf(events, me, other, now, factionOfPlayer) {
  const direct = foeOf(events, me, other, now);
  if (direct.foe) return direct;
  // El arrastre de facción lo completa el puerto, que es quien resuelve las
  // mociones de enemistad de `faction_log.js` (`factionFoes()`); aquí sólo se
  // mira lo que este libro sabe, para no inventar una segunda verdad.
  const mine = factionOfPlayer ? factionOfPlayer(me) : null,
    theirs = factionOfPlayer ? factionOfPlayer(other) : null;
  if (mine?.fid && theirs?.fid && mine.fid !== theirs.fid) {
    for (const a of mine.members || [])
      for (const b of theirs.members || []) {
        const d = foeOf(events, a, b, now);
        if (d.foe) return { ...d, why: "faction" };
      }
  }
  return { ...NO_FOE };
}

/**
 * La moción de enemistad de una facción: quién la abrió, a quién señala, cuánto
 * falta y si ya ganó. Se resuelve por reloj, como la del capitán: en el instante
 * en que un candidato reúne 2/3 de los miembros actuales, queda decidido.
 */
export function foeMotion(events, fid, members, now = 0) {
  const list = foeTimeline(events).filter((e) => e.fid === fid);
  const decls = list.filter((e) => e.act === "declare");
  if (!decls.length) return null;
  const d = decls[decls.length - 1];
  return motionOf(d, list, members, now);
}

function motionOf(d, list, members, now) {
  const who = new Set((members || []).map((m) => (typeof m === "string" ? m : m?.by)).filter(Boolean));
  const need = Math.max(1, Math.ceil((who.size * 2) / 3));
  const votes = list.filter((v) => v.act === "vote" && v.mot === d.clock && who.has(v.by));
  const tally = new Map();
  for (const v of votes) {
    if (!v.cand) continue;
    const cur = tally.get(v.cand) || { cand: v.cand, voters: new Set() };
    cur.voters.add(v.by);
    tally.set(v.cand, cur);
  }
  let winner = "",
    closed = 0;
  for (const c of tally.values()) {
    if (c.voters.size < need) continue;
    // Momento exacto en que se alcanzó: el voto que llegó al umbral.
    const times = votes
      .filter((v) => v.cand === c.cand)
      .map((v) => v.clock)
      .sort((a, b) => a - b);
    const at = times[need - 1] || d.clock;
    if (!winner || at < closed) {
      winner = c.cand;
      closed = at;
    }
  }
  const expires = d.clock + FOE_MOTION_MS;
  const expired = !winner && now > 0 && now >= expires;
  const count = who.size;
  return {
    mot: d.clock,
    by: d.by,
    to: d.to,
    opened: d.clock,
    expires,
    votes: votes.length,
    need,
    count,
    tally: [...tally.values()].map((c) => ({
      cand: c.cand,
      n: c.voters.size,
      voters: [...c.voters],
    })),
    winner,
    closed,
    status: winner ? "won" : expired ? "expired" : "open",
  };
}

/** Motivo por el que no se puede declarar (cadena vacía = se puede). */
export function foeReason(ev, me, st, i18n) {
  const en = i18n?.language === "en";
  const why = typeof ev === "string" ? ev : "";
  const table = {
    "foe-self": ["No puedes declararte enemigo de ti mismo.", "You cannot declare yourself an enemy."],
    "foe-target": ["Con ese piloto no hace falta: ya sois enemigos.", "No need with that pilot: you are already enemies."],
    "foe-state": ["No hay nada que declarar con ese piloto ahora mismo.", "There is nothing to declare with that pilot right now."],
    "foe-faction": ["Tu facción ya lo tiene por enemigo.", "Your faction already counts them as an enemy."],
    "foe-motion": ["Ya hay una moción de enemistad abierta.", "A hostility motion is already open."],
    "foe-member": ["Es miembro de tu facción: para echarlo, la expulsión del capitán.", "They are in your faction: to remove them, the captain expels."],
    "foe-private": ["Falta la identidad de instalación: sin ella no hay declaración.", "The install identity is missing: without it there is no declaration."],
    "foe-storage": ["No se pudo guardar la declaración en este aparato.", "The declaration could not be saved on this device."],
    "foe-peace": ["Sólo se propone la paz al que es enemigo.", "Peace can only be offered to an enemy."],
    "foe-pending": ["Hay una propuesta de paz esperando respuesta.", "A peace offer is already waiting."],
  };
  const row = table[why];
  if (!row) return "";
  return en ? row[1] : row[0];
}

/** Etiqueta corta para la ficha y el hilo. */
export function foeLabel(rel, i18n) {
  const en = i18n?.language === "en",
    r = rel || NO_FOE;
  if (r.why === "peace-in") return en ? "Asks for peace" : "Pide la paz";
  if (r.why === "peace-out") return en ? "Peace offered" : "Paz propuesta";
  if (r.foe) return en ? "Enemies" : "Enemigos";
  return "";
}

/* ------------------------------------------------------------------ *
 * 1.5.5 · Enemistad de facción y conflictos internos
 *
 * La facción no declara por boca de uno: abre una **moción de enemistad**
 * (`FEUD_WIRE`, acto `feud`) y hacen falta **dos tercios** de los miembros
 * actuales, igual que para cambiar de capitán. Gana quien reúne el umbral, y se
 * cierra en el instante en que lo alcanza: no se puede deshacer a posteriori.
 *
 * Un conflicto interno (dos miembros que se declaran enemistad) **no se resuelve
 * solo**: la facción vota cuatro cosas por separado, cada una con dos tercios:
 * echar a A, echar a B, echar a los dos, o no echar a nadie. Lo que gane primero
 * es lo que pasa; la expulsión usa el destierro de siempre.
 * ------------------------------------------------------------------ */

/**
 * Mociones de enemistad de una facción, resueltas en orden de apertura.
 * `rows` son los eventos `feud`/`vote` de esa facción (de `faction_log`).
 */
export function feudMotions(rows, members, now = 0) {
  const who = new Set((members || []).map((m) => (typeof m === "string" ? m : m?.by)).filter(Boolean));
  const count = who.size,
    need = count ? Math.ceil((count * 2) / 3) : 0;
  const opens = (rows || [])
    .filter((e) => e?.act === "feud" && who.has(e.by))
    .sort((a, b) => a.clock - b.clock);
  const out = [];
  let closed = 0;
  for (const d of opens) {
    if (d.clock < closed) continue;
    // El voto vigente de cada miembro en esta moción: cambiar de idea no suma dos.
    const cur = new Map();
    for (const v of rows || []) {
      if (v.act !== "vote" || v.feud !== d.clock || !who.has(v.by)) continue;
      const old = cur.get(v.by);
      if (!old || v.clock > old.clock) cur.set(v.by, v);
    }
    const cast = [...cur.values()].sort((a, b) => a.clock - b.clock),
      tally = new Map();
    for (const v of cast) {
      if (!v.cand) continue;
      tally.set(v.cand, (tally.get(v.cand) || 0) + 1);
    }
    const rowsT = [...tally.entries()]
      .map(([cand, n]) => ({ cand, n }))
      .sort((a, b) => b.n - a.n || (a.cand < b.cand ? -1 : 1));
    let winner = rowsT.find((r) => r.n >= need)?.cand || "",
      at = 0;
    if (winner) {
      let n = 0;
      for (const v of cast)
        if (v.cand === winner && ++n >= need) {
          at = v.clock;
          break;
        }
    }
    const expired = !winner && !!(now && d.clock && now - d.clock >= FOE_MOTION_MS);
    if (!at && expired) at = d.clock + FOE_MOTION_MS;
    if (at) closed = at;
    out.push({
      mot: d.clock,
      by: d.by,
      to: d.to,
      opened: d.clock,
      votes: cast.length,
      need,
      count,
      tally: rowsT,
      winner,
      closed: at,
      status: winner ? "won" : expired ? "expired" : "open",
      expires: d.clock + FOE_MOTION_MS,
    });
  }
  return out;
}

/** La moción de enemistad que importa ahora: la última. */
export function feudMotion(rows, members, now = 0) {
  const all = feudMotions(rows, members, now);
  return all[all.length - 1] || null;
}

/** Declaraciones de enemistad de facción ya ganadas: `[{fid, to, at}]`. */
export function feudFoes(rows, fid, members, now = 0) {
  return feudMotions(rows, members, now)
    .filter((m) => m.status === "won")
    .map((m) => ({ fid, to: m.winner, at: m.closed }));
}

/* --- Conflictos internos: cuatro votaciones de dos tercios --- */

export const FEUD_KINDS = Object.freeze(["expel-a", "expel-b", "expel-both", "keep"]);

/**
 * Resuelve los conflictos internos de una facción.
 *
 * `conflicts` es `[{a, b, at}]` (dos miembros que se han declarado enemistad).
 * Por cada conflicto se abren cuatro votaciones con `mot` = reloj del conflicto;
 * gana la primera que alcanza 2/3 de los miembros actuales. Ninguna gana: no
 * pasa nada y los dos siguen dentro, que es lo que el grupo ha decidido.
 *
 * Devuelve `[{a, b, at, tally, need, count, status, kind, closed, exiles}]` con
 * `exiles` = identidades que salen de la facción y hasta cuándo están desterradas.
 */
export function feudsOf(conflicts, rows, members, now = 0) {
  const who = new Set((members || []).map((m) => (typeof m === "string" ? m : m?.by)).filter(Boolean));
  const count = who.size,
    need = count ? Math.ceil((count * 2) / 3) : 0;
  const out = [];
  for (const c of conflicts || []) {
    if (!c?.a || !c?.b || c.a === c.b) continue;
    const votes = (rows || []).filter(
      (v) => v?.act === "vote" && v.feud === c.at && who.has(v.by),
    );
    const cur = new Map();
    for (const v of votes) {
      const old = cur.get(v.by);
      if (!old || v.clock > old.clock) cur.set(v.by, v);
    }
    const cast = [...cur.values()].sort((a, b) => a.clock - b.clock),
      tally = new Map();
    for (const v of cast) {
      if (!v.cand || !FEUD_KINDS.includes(v.cand)) continue;
      tally.set(v.cand, (tally.get(v.cand) || 0) + 1);
    }
    const rowsT = [...tally.entries()]
      .map(([kind, n]) => ({ kind, n }))
      .sort((a, b) => b.n - a.n || (a.kind < b.kind ? -1 : 1));
    let kind = "",
      closed = 0;
    for (const v of cast) {
      if (!v.cand || !FEUD_KINDS.includes(v.cand)) continue;
      const n = cast.filter((z) => z.cand === v.cand && z.clock <= v.clock).length;
      if (n >= need) {
        kind = v.cand;
        closed = v.clock;
        break;
      }
    }
    const expired = !kind && !!(now && c.at && now - c.at >= FOE_MOTION_MS);
    const exiles = [];
    if (kind === "expel-a") exiles.push(c.a);
    if (kind === "expel-b") exiles.push(c.b);
    if (kind === "expel-both") exiles.push(c.a, c.b);
    out.push({
      a: c.a,
      b: c.b,
      at: c.at,
      need,
      count,
      tally: rowsT,
      status: kind ? "won" : expired ? "expired" : "open",
      kind,
      closed: closed || (expired ? c.at + FOE_MOTION_MS : 0),
      exiles,
      exileUntil: kind ? (closed || c.at + FOE_MOTION_MS) + EXILE_MS : 0,
    });
  }
  return out;
}

/** Los conflictos internos que constan: parejas de miembros que son enemigos. */
export function conflictsOf(events, members) {
  const who = new Set((members || []).map((m) => m.by));
  const decls = foeTimeline(events).filter((e) => !e.fid && e.act === "declare");
  const out = [];
  for (const d of decls) {
    if (!who.has(d.by) || !who.has(d.to)) continue;
    if (out.some((c) => (c.a === d.by && c.b === d.to) || (c.a === d.to && c.b === d.by)))
      continue;
    out.push({ a: d.by, b: d.to, at: d.clock });
  }
  return out;
}

/**
 * ¿Puede un miembro ser candidato de la moción de enemistad? El módulo puro no
 * mira redes: dice si es de la casa (no) o de fuera (sí).
 */
export function feudCandidate(target, members) {
  if (!target) return "foe-self";
  return (members || []).some((m) => (typeof m === "string" ? m : m.by) === target)
    ? "foe-member"
    : "";
}

/**
 * Texto del anuncio del grupo: el hecho y los dos nombres. Un tercero puede
 * atestiguarlo, que es lo único que un grupo sin servidor puede ofrecer.
 */
export function foeNews(e, otherName, i18n) {
  const en = i18n?.language === "en",
    who = cleanName(e.name) || (en ? "A pilot" : "Un piloto"),
    peer = cleanName(otherName) || (en ? "the other pilot" : "el otro piloto");
  if (e.fid && e.act === "declare")
    return en
      ? `${who}'s faction opens a hostility motion against ${peer}. It needs two thirds.`
      : `${who} abre en su facción una moción de enemistad contra ${peer}. Hacen falta dos tercios.`;
  if (e.act === "declare")
    return en
      ? `${who} declares ${peer} an enemy. It counts both ways and their faction shares it.`
      : `${who} declara enemigo a ${peer}. Vale en los dos sentidos y alcanza a su facción.`;
  if (e.act === "propose")
    return en
      ? `${who} offers peace to ${peer}. It needs ${peer}'s yes.`
      : `${who} propone la paz a ${peer}. Hace falta el sí de ${peer}.`;
  if (e.act === "accept")
    return en
      ? `${who} and ${peer} are neutral again.`
      : `${who} y ${peer} vuelven a ser neutrales.`;
  if (e.act === "refuse")
    return en
      ? `${who} refused peace. They stay enemies.`
      : `${who} ha rechazado la paz. Siguen siendo enemigos.`;
  return "";
}
