/** Relevo entre aparatos de la misma cuenta en el mismo adjunto.
 *
 * Reglas que se sostienen aunque el mensajero falle:
 *   1. Un solo piloto. Ningún aparato toma el control por su cuenta.
 *   2. El aparato que pilota confirma que deja de hacerlo (`ack`) antes de que
 *      el otro pueda continuar. Sin esa confirmación no hay segundo control y
 *      no se descarta el progreso local de nadie.
 *   3. El progreso viaja con la confirmación, no antes: si el mensajero no
 *      admite el tamaño, el relevo se cancela y se ofrece la vía manual
 *      (exportar/importar), sin sumar dos avances.
 *   4. El mundo de la expedición es común; Personal es de cada aparato y no se
 *      transfiere.
 *
 * Los mensajes de este módulo no llevan texto de nadie ni el historial.
 */
export const HANDOFF_WIRE = "voyager.handoff.v1";
const ROOT = "voyager.handoff.a1/";
const tok = (s) => typeof s === "string" && /^[0-9a-f]{24}$/.test(s);
const MAX = 128000;

const clean = (p) => {
  if (!p || p.type !== HANDOFF_WIRE || p.v !== 1 || !tok(p.id)) return null;
  if (!Number.isInteger(p.seed) || typeof p.room !== "string") return null;
  return p;
};

export class Handoff {
  constructor(crew) {
    this.c = crew;
    this.state = "idle"; // idle | waiting | confirmed | yielded | blocked
    this.token = "";
    this.peer = "";
    this.since = 0;
    this.note = ""; // local, para la interfaz
    this.record = null; // sólo en el aparato que recibe
    this.seen = new Set();
    this.desk = null;
  }
  get on() {
    return !!this.c.active;
  }
  key(kind = "state") {
    return ROOT + this.c.active.id + "/" + encodeURIComponent(this.c.by) + "/" + kind;
  }
  load() {
    try {
      const box = JSON.parse(this.c.store?.getItem(this.key()) || "null");
      if (box?.state === "yielded" && tok(box.token)) {
        this.state = "yielded";
        this.token = box.token;
        this.since = Number(box.since) || 0;
      }
    } catch {}
  }
  save() {
    try {
      this.c.store?.setItem(
        this.key(),
        JSON.stringify({ state: this.state, token: this.token, since: this.since }),
      );
    } catch {}
    // El registro del progreso se guarda aparte, y se borra al consumirlo.
    try {
      if (this.record) this.c.store?.setItem(this.key("record"), JSON.stringify(this.record));
      else this.c.store?.removeItem(this.key("record"));
    } catch {}
  }
  /** Estado para la interfaz: distingue guardado local de recepción confirmada. */
  snapshot() {
    return {
      state: this.state,
      note: this.note,
      since: this.since,
      ready: !!this.record,
    };
  }
  /** Este aparato pide continuar. Todavía no toca la partida. */
  ask() {
    const c = this.c;
    if (!c.active || !c.host?.sendUpdate) return false;
    if (this.state === "waiting" || this.state === "confirmed") return false;
    this.token = handoffToken();
    this.state = "waiting";
    this.since = Date.now();
    this.note = "waiting";
    this.save();
    void this.post({ op: "claim", id: this.token });
    this.desk?.refresh();
    return true;
  }
  async post(extra) {
    const c = this.c,
      p = { type: HANDOFF_WIRE, v: 1, room: c.active.id, seed: c.active.seed, by: c.by, ...extra };
    const bytes = new TextEncoder().encode(JSON.stringify({ payload: p })).length;
    if (bytes > (c.host.sendUpdateMaxSize || MAX)) {
      this.state = "blocked";
      this.note = "size";
      this.save();
      this.desk?.refresh();
      return false;
    }
    try {
      await c.host.sendUpdate({ payload: p }, "");
      return true;
    } catch {
      this.note = "send";
      this.desk?.refresh();
      return false;
    }
  }
  receive(p) {
    const m = clean(p);
    if (!m) return false;
    const c = this.c;
    // Un aviso de relevo sin expedición abierta no puede tumbar el bucle.
    if (!c.active) return true;
    if (m.room !== c.active.id || m.seed !== c.active.seed) return true;
    // Sólo la misma cuenta puede relevarse: otro piloto no mueve el mando.
    if (m.by !== c.by) return true;
    if (m.op === "claim") {
      // El aparato que está pilotando decide; el aviso es sólo un aviso.
      if (!this.on || m.id === this.token) return true;
      if (this.seen.has("claim:" + m.id)) return true;
      this.seen.add("claim:" + m.id);
      this.peer = m.id;
      this.state = this.state === "waiting" ? "waiting" : "asked";
      this.note = "claim";
      this.desk?.refresh();
      return true;
    }
    if (m.op === "ack" || m.op === "deny") {
      if (m.id !== this.token || this.state !== "waiting") return true;
      if (m.op === "deny") {
        this.state = "idle";
        this.note = m.why === "size" ? "size" : "deny";
        this.save();
        this.desk?.refresh();
        return true;
      }
      // Confirmación: el otro aparato ya dejó de pilotar y manda su progreso.
      if (!m.record) {
        this.state = "blocked";
        this.note = "size";
        this.save();
        this.desk?.refresh();
        return true;
      }
      this.record = m.record;
      this.state = "confirmed";
      this.note = "confirmed";
      this.since = Date.now();
      this.save();
      this.desk?.refresh();
      return true;
    }
    if (m.op === "done") {
      // El aparato que pidió ya tiene el mando: se olvida la petición.
      if (m.id === this.peer) {
        this.peer = "";
        this.note = this.state === "asked" ? "done" : this.note;
        this.desk?.refresh();
      }
      return true;
    }
    return true;
  }
  /** El aparato que pilota acepta: guarda, confirma y deja de pilotar. */
  async yieldTo() {
    const c = this.c;
    if (!this.peer || !c.active) return false;
    const id = this.peer;
    this.peer = "";
    const record = c.g.play?.captureState?.() || null;
    // El sello liga el progreso a la expedición; no es un archivo de partida.
    const seal = record
      ? {
          seed: record.seed,
          cuerpo: record.cuerpo,
          version: record.version,
          actorSchema: record.actorSchema,
          ...c.travel(c.g.play),
        }
      : null;
    let body = record;
    // Si no cabe en el mensajero, se rechaza el relevo en vez de mandar un
    // avance a medias que luego se sumaría al local del otro aparato.
    const fits =
      record &&
      new TextEncoder().encode(JSON.stringify({ payload: { type: HANDOFF_WIRE, v: 1, id, op: "ack", record } }))
        .length < (c.host.sendUpdateMaxSize || MAX);
    this.state = "yielded";
    this.token = id;
    this.since = Date.now();
    this.save();
    if (!fits)
      await this.post({ op: "deny", id, why: "size", seal });
    else {
      c.seal(true);
      await this.post({ op: "ack", id, record, seal });
      this.note = "yielded";
      this.desk?.refresh();
    }
    // Dejar de pilotar es la única forma de garantizar un solo control.
    c.g.leaveExpedition();
    return true;
  }
  /** El aparato que pidió, ya confirmado, aplica el progreso recibido. */
  take() {
    const c = this.c;
    if (this.state !== "confirmed" || !this.record || !c.active) return false;
    const rec = this.record,
      g = c.g;
    this.record = null;
    this.state = "idle";
    this.note = "";
    this.save();
    g.play.pendingSave = rec;
    g.engine.setScene("play");
    c.ground.close();
    c.fleet.reset();
    c.console.close();
    return true;
  }
  cancel() {
    if (this.state !== "waiting" && this.state !== "blocked") return;
    this.state = "idle";
    this.note = "";
    this.save();
    this.desk?.refresh();
  }
  /** Un aviso caducado no puede dejar el panel esperando para siempre. */
  tick() {
    if (this.state !== "waiting") return;
    if (Date.now() - this.since < 4 * 60000) return;
    this.state = "idle";
    this.note = "timeout";
    this.save();
    this.desk?.refresh();
  }
}

export function handoffToken() {
  const a = new Uint32Array(6);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(a);
  else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 4294967296);
  return Array.from(a, (n) => n.toString(16).padStart(8, "0")).join("").slice(0, 24);
}
