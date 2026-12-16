/* Proyección de un piloto en el hilo privado.
 *
 * 1.6.5 · Sin criptografía. La identidad del interlocutor es su dirección de
 * instalación (`by`), no un par de claves: el hilo va **en claro** y el juego lo
 * dice. Se conservan el cierre del hilo y el bloqueo, que son reglas de
 * cortesía y no de cifrado, y se retira la verificación por código.
 */
export const PRIVATE_CARD = "voyager.private-pilot.v1";
const rid = (s) => typeof s === "string" && /^[0-9a-f]{32}$/.test(s);
export const peerTag = (p) => JSON.stringify([p.by]);
export function publicCard(p) {
  if (
    !p ||
    Object.keys(p).sort().join(",") !== "by,name,room,seed,type,v" ||
    p.type !== PRIVATE_CARD ||
    p.v !== 1 ||
    typeof p.room !== "string" ||
    !/^[0-9a-f]{24}$/.test(p.room) ||
    !Number.isInteger(p.seed) ||
    p.seed < 0 ||
    p.seed > 0xffffffff ||
    typeof p.by !== "string" ||
    !p.by.length ||
    p.by.length > 384 ||
    /[\x00-\x1f\x7f]/.test(p.by) ||
    typeof p.name !== "string" ||
    p.name.length > 160
  )
    return null;
  return {
    type: PRIVATE_CARD,
    v: 1,
    room: p.room,
    seed: p.seed,
    by: p.by,
    name:
      p.name
        .normalize("NFC")
        .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "")
        .trim()
        .slice(0, 36) || "EVA",
  };
}
/** Mismas reglas que `place_card.js`, sin importar: el diario no debe arrastrar
 * el modelo del juego. Estrella y cuerpo cortos y seguros, punto finito, hora. */
const idOK = (v) => typeof v === "string" && /^[A-Za-z0-9]{1,12}$/.test(v);
const cardOK = (v) =>
  idOK(v.star) &&
  idOK(v.body) &&
  Number.isFinite(v.x) &&
  Number.isFinite(v.y) &&
  Math.abs(v.x) < 1e7 &&
  Math.abs(v.y) < 1e7 &&
  Number.isSafeInteger(v.at) &&
  v.at >= 0 &&
  v.at < 2 ** 48 &&
  (v.text === undefined || (typeof v.text === "string" && v.text.length <= 60));

export function privateEvent(e) {
  if (
    !e ||
    !rid(e.sid) ||
    !Number.isSafeInteger(e.n) ||
    e.n < 1 ||
    e.n >= 2 ** 48
  )
    return null;
  // 1.6.5 · Sin criptografía no hay pruebas que casar: los mensajes llevan sólo
  // su texto (o su punto) y la sesión a la que pertenecen.
  const keys = {
    end: [],
    say: ["text"],
    // 1.5.0 · Coordenadas: estrella, cuerpo, punto y hora del envío.
    place: ["star", "body", "x", "y", "at"],
    // 1.6.6 · La solicitud de amistad es un mensaje más del hilo: lleva su
    // acción y el reloj del libro de amistades, y opcionalmente la propuesta a
    // la que responde. Sin texto libre: las palabras las pone el juego.
    friend: ["act", "clock"],
  };
  if (!Object.hasOwn(keys, e.op)) return null;
  // `ask` sólo acompaña a una respuesta, no a la propuesta.
  const extra =
    e.op === "friend" && Object.hasOwn(e, "ask") ? ["act", "clock", "ask"] : keys[e.op];
  if (
    Object.keys(e).sort().join(",") !==
    ["op", "sid", "n", ...extra].sort().join(",")
  )
    return null;
  if (e.op === "friend") {
    if (!["ask", "yes", "no", "cancel"].includes(e.act)) return null;
    if (!Number.isSafeInteger(e.clock) || e.clock < 1 || e.clock >= 2 ** 48)
      return null;
    if (
      Object.hasOwn(e, "ask") &&
      (!Number.isSafeInteger(e.ask) || e.ask < 1 || e.ask >= 2 ** 48)
    )
      return null;
    if (e.act === "ask" && Object.hasOwn(e, "ask")) return null;
  }
  if (
    e.op === "say" &&
    (typeof e.text !== "string" || e.text.length > 128000 || !e.text.trim())
  )
    return null;
  if (e.op === "place" && !cardOK(e)) return null;
  return e;
}
/** Hilo de una pareja, en claro.
 *
 * 1.6.5 · Escribir no pide permiso: el hilo se abre al primer mensaje y sigue
 * abierto hasta que alguien lo cierra (`end`) o bloquea al otro. El historial es
 * de la pareja, no de la sesión: cerrar y volver a escribir no borra nada.
 */
export function threadView(rows, blocked = false) {
  const sessions = new Map(),
    history = [];
  let unread = 0;
  for (const r of rows) {
    const e = r.e;
    // 1.6.6 · La solicitud de amistad es historial y cuenta como no leída: es
    // un mensaje, y por eso enciende el aviso del HUD como cualquier otro.
    if (e.op === "say" || e.op === "place" || e.op === "friend") {
      history.push(r);
      if (!r.own && !r.seen) unread++;
      continue;
    }
    if (!sessions.has(e.sid))
      sessions.set(e.sid, { sid: e.sid, rows: [], ended: false, last: 0 });
    // cierre y corte: la sesión deja de admitir mensajes nuevos
    const s = sessions.get(e.sid);
    s.rows.push(r);
    s.last = Math.max(s.last, e.n);
    if (e.op === "end" || e.op === "cut") s.ended = true;
  }
  // Cada mensaje pertenece a una sesión: la última abierta es donde se escribe.
  for (const r of history) {
    const sid = r.e.sid;
    if (!sessions.has(sid))
      sessions.set(sid, { sid, rows: [], ended: false, last: r.e.n });
    const s = sessions.get(sid);
    s.last = Math.max(s.last, r.e.n);
  }
  const open = blocked
    ? []
    : [...sessions.values()]
        .filter((s) => !s.ended)
        .sort((a, b) => b.last - a.last);
  for (const s of sessions.values()) s.accepted = !s.ended && !blocked;
  history.sort(
    (a, b) =>
      a.e.n - b.e.n || (a.key.split(":")[1] < b.key.split(":")[1] ? -1 : 1),
  );
  return {
    sessions,
    open,
    current: open[0] || null,
    history,
    unread,
    request: false,
  };
}
// Un registro por evento; se confirman lote y cambios de estado en una sola transacción IndexedDB.
export async function openMailStore() {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open("voyager-personal-mail-v1", 1);
    let done = false;
    r.onupgradeneeded = () => r.result.createObjectStore("rows");
    r.onblocked = () => {
      done = true;
      rej(Error("private-storage"));
    };
    r.onerror = () => rej(Error("private-storage"));
    r.onsuccess = () => {
      if (done) {
        r.result.close();
        return;
      }
      const d = r.result;
      d.onversionchange = () => d.close();
      res(d);
    };
  });
  return {
    close: () => db.close(),
    load: (scope) =>
      new Promise((res, rej) => {
        const a = [],
          t = db.transaction("rows"),
          r = t
            .objectStore("rows")
            .openCursor(IDBKeyRange.bound([scope], [scope, []]));
        r.onsuccess = () => {
          const q = r.result;
          if (q) {
            a.push([q.key[1], q.value]);
            q.continue();
          }
        };
        t.oncomplete = () => res(a);
        t.onabort = () => rej(Error("private-storage"));
      }),
    save: (scope, values) =>
      new Promise((res, rej) => {
        const t = db.transaction("rows", "readwrite"),
          s = t.objectStore("rows");
        try {
          for (const [k, v] of values) s.put(v, [scope, k]);
        } catch (e) {
          t.abort();
          rej(e);
        }
        t.oncomplete = () => res();
        t.onabort = () => rej(Error("private-storage"));
      }),
  };
}
