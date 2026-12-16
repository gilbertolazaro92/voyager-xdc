/** Conversación por adjunto y origen. Los relojes son lógicos, no horas del teléfono.
 * La nota local de cada ID guarda atómicamente el mensaje, su lectura y su bandeja. */
import { actorOK, callName, radioNonce, seedOK } from "./expedition_log.js";
export const CHAT_WIRE = "voyager.group-chat.v1";
const token = (x) => typeof x === "string" && /^[0-9a-f]{24}$/.test(x);
const clean = (s) =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim();
const bytes = (p) =>
  new TextEncoder().encode(JSON.stringify({ payload: p })).length;
export function chatMessage(p) {
  if (
    !p ||
    p.type !== CHAT_WIRE ||
    p.v !== 1 ||
    !token(p.room) ||
    !seedOK(p.seed) ||
    !token(p.id) ||
    !actorOK(p.by) ||
    typeof p.name !== "string" ||
    p.name.length > 160 ||
    typeof p.text !== "string" ||
    p.text.length > 128000 ||
    !Number.isSafeInteger(p.clock) ||
    p.clock <= 0 ||
    p.clock >= 2 ** 48
  )
    return null;
  const text = clean(p.text);
  if (!text) return null;
  const m = {
    type: CHAT_WIRE,
    v: 1,
    room: p.room,
    seed: p.seed,
    id: p.id,
    by: p.by,
    name: callName(p.name),
    clock: p.clock,
    text,
  };
  return bytes(m) < 128000 ? m : null;
}
const same = (a, b) =>
  a.by === b.by &&
  a.name === b.name &&
  a.clock === b.clock &&
  a.text === b.text;
export class ChatBook {
  constructor(room, seed, by) {
    Object.assign(this, { room, seed, by });
    this.rows = new Map();
    this.pending = new Set();
    this.dirty = new Set();
    this.unseen = new Set();
    this.clock = 0;
    this.rev = 0;
    this.store = null;
    this.prefix =
      "voyager.radio3/" +
      room +
      "/" +
      seed +
      "/" +
      encodeURIComponent(by) +
      "/";
  }
  put(e) {
    try {
      this.store.setItem(this.prefix + e.m.id, JSON.stringify(e));
      this.dirty.delete(e.m.id);
      return true;
    } catch {
      return false;
    }
  }
  attach(store) {
    this.store = store;
    this.loadIssue = false;
    try {
      // Primero releer el disco; un eco que llegó antes de Entrar ya está confirmado en memoria.
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (!k?.startsWith(this.prefix)) continue;
        try {
          const e = JSON.parse(store.getItem(k)),
            m = chatMessage(e?.m);
          if (
            !m ||
            k !== this.prefix + m.id ||
            m.room !== this.room ||
            m.seed !== this.seed ||
            (e.out && m.by !== this.by)
          )
            throw Error();
          const old = this.rows.get(m.id);
          if (old && !same(old.m, m)) throw Error();
          const merged = {
            m,
            seen: m.by === this.by || !!e.seen || !!old?.seen,
            out: !!e.out && (!old || old.out),
            hud: !!e.hud || !!old?.hud,
          };
          this.insert(merged);
          if (merged.out !== e.out || merged.seen !== e.seen || (merged.hud && !e.hud))
            this.dirty.add(m.id);
          else this.dirty.delete(m.id);
        } catch {
          this.loadIssue = true;
        }
      }
    } catch {
      this.loadIssue = true;
    }
  }
  insert(e) {
    this.rows.set(e.m.id, e);
    if (e.out) this.pending.add(e.m.id);
    else this.pending.delete(e.m.id);
    if (!e.seen) this.unseen.add(e.m.id);
    else this.unseen.delete(e.m.id);
    this.clock = Math.max(this.clock, e.m.clock);
    this.rev++;
  }
  receive(m, reading = false) {
    if (m.room !== this.room || m.seed !== this.seed) return false;
    const old = this.rows.get(m.id);
    if (old && !same(old.m, m)) return false;
    const seen = !!old?.seen || m.by === this.by || reading;
    if (old && !old.out && old.seen === seen) return false;
    const e = { m, out: false, seen, hud: !!old?.hud };
    this.insert(e);
    if (!this.store || !this.put(e)) this.dirty.add(m.id);
    return true;
  }
  compose(name, text, limit) {
    if (typeof text !== "string" || !clean(text)) return "empty";
    const m = chatMessage({
      type: CHAT_WIRE,
      v: 1,
      room: this.room,
      seed: this.seed,
      id: radioNonce(),
      by: this.by,
      name,
      clock: this.clock + 1,
      text,
    });
    if (!m || bytes(m) >= limit) return "size";
    const e = { m, out: true, seen: true };
    if (!this.put(e)) return "store";
    this.insert(e);
    return "";
  }
  // Acusar un aviso NO marca el mensaje leído. Se conserva al llegar un eco o al reabrir.
  ackHud(ids) {
    let n=0;
    for(const id of ids){const old=this.rows.get(id);if(!old||old.hud)continue;
      const e={...old,hud:true};this.rows.set(id,e);
      if(!this.store||!this.put(e))this.dirty.add(id);n++;
    }
    if(n)this.rev++;
  }
  read() {
    for (const id of [...this.unseen]) {
      const e = { ...this.rows.get(id), seen: true };
      this.insert(e);
      if (!this.put(e)) this.dirty.add(id);
    }
  }
  list() {
    return [...this.rows.values()].sort(
      (a, b) => a.m.clock - b.m.clock || (a.m.id < b.m.id ? -1 : 1),
    );
  }
  flush() {
    let n = 0;
    for (const id of this.dirty) {
      if (!this.put(this.rows.get(id))) break;
      if (++n === 32) break;
    }
  }
}
export class ChatPort {
  constructor(c) {
    this.c = c;
    this.books = new Map();
    this.close();
  }
  close() {
    if (this.book) {
      this.book.flush();
      this.book.store = null;
    }
    this.book = null;
    this.busy = false;
    this.wait = this.cacheAt = this.cursor = 0;
    this.issue = "";
  }
  get(room, seed) {
    const k = room + "/" + seed;
    if (!this.books.has(k))
      this.books.set(k, new ChatBook(room, seed, this.c.by));
    return this.books.get(k);
  }
  select(o) {
    this.close();
    this.book = this.get(o.id, o.seed);
    this.book.attach(this.c.store);
    this.book.flush();
  }
  receive(p) {
    if (p?.type !== CHAT_WIRE) return false;
    if (!this.c.available) return true;
    const m = chatMessage(p);
    if (!m) return true;
    const b = this.get(m.room, m.seed),
      active = this.book === b;
    if (
      b.receive(
        m,
        active && !!this.c.chatDesk?.publicTalk && this.c.g.worldVisible,
      ) &&
      active
    ) {
      if (!b.pending.size) this.issue = "";
      this.c.chatDesk?.refresh();
    }
    return true;
  }
  /** 1.5.1 · Texto de sistema en el grupo (un anuncio de relación). Pasa por el
   * mismo `compose` que un mensaje escrito: mismo tope, mismo registro, mismo
   * reintento. No se marca como propio de nadie más: `by` es esta instalación. */
  say(text) {
    const c = this.c;
    if (!this.book || !c.active || !c.warm) return "unavailable";
    const err = this.book.compose(
      c.name,
      typeof text === "string" ? text.slice(0, 280) : "",
      c.host.sendUpdateMaxSize || 128000,
    );
    if (!err) c.chatDesk?.refresh();
    return err;
  }
  send(text) {
    const c = this.c;
    if (!this.book || !c.active) return "unavailable";
    const err = this.book.compose(
      c.name,
      text,
      c.host.sendUpdateMaxSize || 128000,
    );
    if (!err) c.chatDesk?.refresh();
    return err;
  }
  async pump(now = Date.now()) {
    const b = this.book,
      c = this.c;
    if (!b) return false;
    if (now >= this.cacheAt && b.dirty.size) {
      this.cacheAt = now + 2000;
      b.flush();
    }
    if (
      !b.pending.size ||
      this.busy ||
      !c.warm ||
      c.timer !== null ||
      now < Math.max(c.nextPost, this.wait)
    )
      return false;
    const m = b.rows.get([...b.pending][this.cursor++ % b.pending.size]).m,
      h = c.host,
      rate = Number.isFinite(h.sendUpdateInterval)
        ? Math.max(0, h.sendUpdateInterval)
        : 10000;
    this.busy = true;
    this.wait = now + Math.max(rate, 2000);
    c.nextPost = now + rate;
    try {
      await h.sendUpdate({ payload: m }, "");
      if (this.book === b) this.issue = "";
      return true;
    } catch {
      if (this.book === b) {
        this.wait = now + Math.max(rate, 5000);
        this.issue = "retry";
      }
      return false;
    } finally {
      if (this.book === b) this.busy = false;
    }
  }
}
