/** Buzón de los mensajes privados entre dos pilotos.
 *
 * 1.6.5 · **Sin criptografía.** El hilo viaja en claro por el mismo puente que el
 * grupo, y el juego lo dice en el propio hilo. Lo que se conserva es lo que hace
 * falta para que dos pilotos no se molesten: el bloqueo, el cierre del hilo, el
 * historial de cada pareja y el aviso al HUD. Lo que se ha retirado es el sobre
 * cifrado, la identidad por clave pública, el código de verificación y la
 * solicitud bilateral: escribir ya no pide permiso a nadie.
 *
 * Sin claves no hay dispositivo que distinguir: la identidad del interlocutor es
 * su dirección de instalación (`by`), la misma que usan la amistad y las facciones.
 */
export const PRIVATE_LINE = "voyager.private-line.v1";
import { CARD, cardState } from "./place_card.js";
import {
  PRIVATE_CARD,
  publicCard,
  threadView,
  privateEvent,
  peerTag,
  openMailStore,
} from "./private_journal.js";

const cut = (p, q) => p?.room === q?.room && p?.seed === q?.seed;
/** Allowlist de entrada: un mensaje en claro con lo justo, nada de sobres ajenos.
 *
 * `to` es imprescindible: sin sobre que sólo abra su pareja, el destinatario
 * tiene que ir escrito, o cualquier piloto del adjunto aceptaría mensajes que no
 * son suyos. Va en claro, así que no es secreto: es la dirección del buzón.
 */
export const lineFormat = (p, o) =>
  !!p &&
  p.type === PRIVATE_LINE &&
  p.v === 1 &&
  cut(p, o) &&
  Object.keys(p).sort().join(",") === "body,by,id,room,seed,to,type,v" &&
  typeof p.to === "string" &&
  p.to.length > 0 &&
  p.to.length <= 384 &&
  !/[\x00-\x1f\x7f]/.test(p.to) &&
  typeof p.id === "string" &&
  /^[0-9a-f]{32}$/.test(p.id) &&
  typeof p.by === "string" &&
  p.by.length > 0 &&
  p.by.length <= 384 &&
  !/[\x00-\x1f\x7f]/.test(p.by) &&
  !!p.body &&
  typeof p.body === "object";
const sameLine = (a, b) =>
  a?.id === b?.id &&
  a?.by === b?.by &&
  a?.to === b?.to &&
  cut(a, b) &&
  a?.type === b?.type;
const stop = (why = "private-state") => {
  throw Error(why);
};
const clearText = (s) =>
  (typeof s === "string" ? s : "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim();
/** Identificador de mensaje: 32 hex, como el resto del juego. */
export const lineId = () => {
  const b = new Uint8Array(16);
  globalThis.crypto?.getRandomValues?.(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
};
class Mailbox {
  constructor(port, o) {
    this.port = port;
    this.c = port.c;
    this.o = { room: o.id, seed: o.seed };
    this.cards = new Map();
    this.records = new Map();
    this.blocked = new Set();
    this.cache = new Map();
    this.ignored = new Set();
    this.pending = new Map();
    this.retry = [];
    this.clock = 0;
    this.rev = 0;
    this.chain = Promise.resolve();
    this.state = "loading";
    this.issue = "";
    this.due = 0;
    this.cursor = 0;
    this.busy = false;
    this.db = null;
    this.reading = new Set();
    this.hudDirty = new Set();
  }
  serial(f) {
    const a = this.chain.then(f);
    this.chain = a.catch(() => {});
    return a;
  }
  touch() {
    this.rev++;
    this.cache.clear();
  }
  view(key) {
    if (!this.cache.has(key)) {
      const c = this.cards.get(key),
        rs = [...this.records.values()].filter((r) => r.tag === key);
      this.cache.set(key, threadView(rs, !!c && this.blocked.has(c.by)));
    }
    return this.cache.get(key);
  }
  count() {
    let n = 0;
    for (const [k, p] of this.cards) {
      if (p.by === this.c.by) continue;
      const v = this.view(k);
      n += v.unread;
    }
    return n;
  }
  // Nada de texto, nombres o lecturas implícitas. El HUD nunca inspecciona el bus cifrado.
  hudHints() {
    if(this.hudRev===this.rev)return this.hudCache;
    const a=[];
    const add=(r,kind)=>{if(r)a.push({key:r.key,kind,ack:!!r.value.hud || this.hudDirty.has(r.key)})};
    // 1.6.5 · Sin solicitudes ni códigos: al HUD sólo llega el mensaje sin leer.
    if(this.state==='ready')for(const [k,p] of this.cards){
      if(p.by===this.c.by)continue;const v=this.view(k);
      for(const r of v.history)if(!r.own&&!r.seen)add(r,'p');
    }
    this.hudRev=this.rev;return this.hudCache=a;
  }
  ackHud(keys) {for(const k of keys)this.hudDirty.add(k);this.touch();this.flushHud();}
  flushHud() {
    if(this.hudBusy || this.state!=='ready' || !this.hudDirty.size || Date.now()<this.hudRetry)return;
    this.hudBusy=true;
    void this.serial(async()=>{try{
      const keys=[...this.hudDirty];const changes=keys.map(k=>this.records.get(k)).filter(r=>r&&!r.value.hud).map(r=>[r,{hud:true}]);
      await this.flags(changes);for(const k of keys)this.hudDirty.delete(k);
    }catch{this.issue='store';this.hudRetry=Date.now()+5000;this.touch();}finally{this.hudBusy=false;}});
  }
  async init() {
    try {
      // 1.6.5 · La identidad es la instalación: ni par de claves ni almacén cifrado.
      this.self = { by: this.c.by, room: this.o.room, seed: this.o.seed };
      this.scope = JSON.stringify([this.o.room, this.o.seed, this.c.by]);
      this.db = await openMailStore();
      this.ad = publicCard({
        type: PRIVATE_CARD,
        v: 1,
        room: this.o.room,
        seed: this.o.seed,
        by: this.c.by,
        name: this.c.name,
      });
      if (!this.ad) stop("private-storage");
      for (const [k, v] of await this.db.load(this.scope)) {
        if (k.startsWith("d:")) {
          const card = publicCard(v);
          if (card && cut(card, this.o)) this.cards.set(peerTag(card), card);
          continue;
        }
        // El asiento guardado lleva el evento tal cual: ya no hay sobre que abrir.
        const d = v?.d;
        if (d) this.apply(k, v, d);
      }
      const my = this.cards.get(peerTag(this.self));
      this.adDue = !my || my.name !== this.ad.name;
      this.state = "ready";
    } catch (e) {
      this.state = "off";
      this.issue = "store";
    }
    this.touch();
  }
  apply(k, v, d) {
    if (d.kind === "policy") {
      if (d.block) this.blocked.add(d.by);
      else this.blocked.delete(d.by);
      return;
    }
    const tag = peerTag(d.peer);
    if (!this.cards.has(tag)) this.cards.set(tag, { ...d.peer, name: "EVA" });
    const r = { ...d, key: k, value: v, seen: !!v.seen, out: !!v.p, tag };
    this.records.set(k, r);
    if (v.p) this.pending.set(v.p.id, r); // 1.6.5 · Sólo queda un pendiente de envío propio; una cabecera anómala no puede agotar los turnos de los demás contactos.
    if (d.own) this.clock = Math.max(this.clock, d.e.n);
    else if (d.e.op === "say" || d.e.op === "place")
      this.clock = Math.max(this.clock, Math.min(d.e.n, this.clock + 65536));
  }
  async commit(entries) {
    if (!entries.length) return;
    const values = entries.map((z) => [
      z.k,
      { d: z.d, p: z.p || null, seen: !!z.seen },
    ]);
    // Si el almacén falla, no se aplica nada: lo que no está guardado no se
    // da por enviado, y el borrador sigue en su sitio.
    await this.db.save(this.scope, values);
    for (let i = 0; i < values.length; i++)
      this.apply(values[i][0], values[i][1], entries[i].d);
    this.touch();
  }
  async flags(changes) {
    if (!changes.length) return;
    const vs = changes.map(([r, flag]) => [r.key, { ...r.value, ...flag }]);
    await this.db.save(this.scope, vs);
    for (let i = 0; i < vs.length; i++) {
      const [r] = changes[i],
        v = vs[i][1];
      if (r.value.p && !v.p) this.pending.delete(r.value.p.id);
      r.value = v;
      r.out = !!v.p;
      r.seen = !!v.seen;
    }
    this.touch();
  }
  /** Tarjeta de un piloto con el que todavía no había hilo. Sin claves: la
   * identidad es su dirección de instalación. Se guarda cuando el carril puede. */
  ensure(by, name) {
    if (this.state !== "ready" || !by || by === this.c.by) return null;
    const card = publicCard({
      type: PRIVATE_CARD,
      v: 1,
      room: this.o.room,
      seed: this.o.seed,
      by,
      name,
    });
    if (!card) return null;
    const k = peerTag(card);
    if (!this.cards.has(k)) {
      this.cards.set(k, card);
      this.touch();
      void this.serial(async () => {
        try {
          await this.db.save(this.scope, [["d:" + k, card]]);
        } catch {
          this.issue = "store";
          this.touch();
        }
      });
    }
    return { key: k, card };
  }
  async register(p) {
    const card = publicCard(p);
    if (!card || !cut(card, this.o)) return;
    const k = peerTag(card);
    if (this.cards.get(k)?.name !== card.name || !this.cards.get(k)?.type) {
      await this.db.save(this.scope, [["d:" + k, card]]);
      this.cards.set(k, card);
      this.touch();
    }
    if (card.by === this.self.by && card.name === this.ad.name) {
      this.adDue = false;
      this.touch();
    }
  }
  async take(p) {
    if (this.state !== "ready" || !cut(this.o, p)) return;
    if (p.type === PRIVATE_CARD) {
      await this.register(p);
      return;
    }
    if (!lineFormat(p, this.o)) return;
    // Sólo el destinatario abre el mensaje: el texto va en claro, pero no se
    // entrega a quien no es su pareja. El eco propio sí se mira, y sólo para
    // confirmar que lo que estaba pendiente ya salió.
    const own = p.by === this.c.by;
    if (!own && p.to !== this.c.by) return;
    const my = this.pending.get(p.id);
    if (my && sameLine(my.value.p, p)) {
      await this.flags([[my, { p: null }]]);
      return;
    }
    if (own) return;
    const ticket = p.id + ":" + p.by;
    if (this.ignored.has(ticket)) return;
    const who = this.cards.get(peerTag({ by: p.by }));
    // Sólo se atiende a quien ya se ha presentado en este adjunto.
    if (who) {
      const e = privateEvent(p.body),
        k = "i:" + p.id + ":" + p.by;
      if (e && !this.records.has(k)) {
        const tag = peerTag(who),
          s = this.view(tag).sessions.get(e.sid),
          blocked = this.blocked.has(who.by);
        if (blocked) {
          if (e.op !== "end" && !s?.ended)
            await this.commit([this.localCut(who, e.sid)]);
        } else if (e.op === "end" || !s?.ended) {
          await this.commit([
            {
              k,
              d: { kind: "event", peer: { by: who.by, name: who.name }, own: false, e },
              // 1.6.6 · La solicitud sin responder queda sin leer: es el aviso.
              seen: e.op !== "say" && e.op !== "place" && e.op !== "friend",
            },
          ]);
          // 1.6.6 · El libro de amistades se entera por aquí: la propuesta viene
          // escrita en el hilo, no en un aviso aparte. Repetirla no duplica nada.
          if (e.op === "friend")
            this.c.friends?.receive({
              type: "voyager.friend.v1",
              v: 1,
              by: who.by,
              to: this.c.by,
              act: e.act,
              clock: e.clock,
              ...(e.ask ? { ask: e.ask } : {}),
              name: who.name,
            });
        }
      }
    }
    this.ignored.add(ticket);
    if (this.ignored.size > 96)
      this.ignored.delete(this.ignored.values().next().value);
  }
  rx(p) {
    return this.serial(async () => {
      try {
        await this.take(p);
      } catch {
        if (!this.retry.includes(p)) this.retry.push(p);
        this.issue = "store";
        this.touch();
      }
    });
  }
  next() {
    if (this.clock >= 2 ** 48 - 2) stop();
    return ++this.clock;
  }
  /** Sesión donde escribir: la abierta si la hay, o una nueva que se estrena. */
  nextSid(s) {
    return s?.sid || lineId();
  }
  localCut(w, sid) {
    return {
      k: "x:" + w.by + ":" + sid,
      d: {
        kind: "event",
        peer: { by: w.by, name: w.name },
        own: true,
        e: { op: "cut", sid, n: this.next() },
      },
      seen: true,
    };
  }
  async outgoing(w, e) {
    const p = {
      type: PRIVATE_LINE,
      v: 1,
      room: this.o.room,
      seed: this.o.seed,
      id: lineId(),
      by: this.c.by,
      to: w.by,
      body: e,
    };
    return {
      k: "o:" + p.id,
      d: { kind: "event", peer: { by: w.by, name: w.name }, own: true, e },
      seen: true,
      p,
    };
  }
  async do(op, key, sid, arg) {
    if (this.state !== "ready" || this.port.box !== this)
      stop("private-unavailable");
    const w = this.cards.get(key);
    if (!w || w.by === this.c.by) stop();
    const v = this.view(key),
      s = v.current,
      blocked = this.blocked.has(w.by),
      parts = [];
    const mk = (what, id = sid, extra = {}) =>
      this.outgoing(w, { op: what, sid: id, n: this.next(), ...extra });
    if (op === "block" || op === "unblock") {
      if ((op === "block") === blocked) stop();
      parts.push({
        k: "p:" + w.by,
        d: { kind: "policy", by: w.by, block: !blocked },
        seen: true,
      });
      if (!blocked)
        for (const [t, p] of this.cards)
          if (p.by === w.by) {
            for (const x of this.view(t).open)
              parts.push(
                await this.outgoing(p, {
                  op: "end",
                  sid: x.sid,
                  n: this.next(),
                }),
              );
          }
    } else if (blocked && op !== "end") stop();
    else if (op === "end") {
      for (const x of v.open) parts.push(await mk("end", x.sid));
    } else if (op === "place") {
      // 1.5.0 · Una tarjeta cada 20 s por pareja.
      const card = arg;
      if (!card || cardState(card, this.now()).state !== "fresh") stop();
      const last = [...v.history].reverse().find((r) => r.e.op === "place");
      if (last && this.now() - (last.e.at || 0) < CARD.gap && last.own)
        stop("private-state");
      parts.push(
        await mk("place", sid || this.nextSid(s), {
          star: card.star,
          body: card.body,
          x: card.x,
          y: card.y,
          at: card.at,
          ...(card.text ? { text: String(card.text).slice(0, CARD.text) } : {}),
        }),
      );
    } else if (op === "say") {
      const text = clearText(arg);
      if (!text) stop("private-empty");
      parts.push(await mk("say", sid || this.nextSid(s), { text }));
    } else if (op === "friend") {
      // 1.6.6 · La amistad viaja como mensaje del hilo, con su acción y su reloj.
      const f = arg || {};
      if (!["ask", "yes", "no", "cancel"].includes(f.act)) stop();
      if (!Number.isSafeInteger(f.clock) || f.clock < 1) stop();
      parts.push(
        await mk("friend", sid || this.nextSid(s), {
          act: f.act,
          clock: f.clock,
          ...(f.ask ? { ask: f.ask } : {}),
        }),
      );
    } else stop();
    await this.commit(parts);
    this.due = 0;
  }
  act(op, key, sid, arg) {
    return this.serial(async () => {
      try {
        await this.do(op, key, sid, arg);
        return "";
      } catch (e) {
        return [
          "private-size",
          "private-state",
          "private-empty",
          "private-unavailable",
        ].includes(e.message)
          ? e.message
          : "private-storage";
      }
    });
  }
  /** Reloj de la partida si existe; el local sólo para las reglas de envío. */
  now() {
    const t = this.c.g?.play?.time;
    return Number.isFinite(t) ? Math.round(t * 1000) : Date.now();
  }
  read(key) {
    if (
      this.state !== "ready" ||
      this.reading.has(key) ||
      !this.view(key).unread ||
      this.readRetry > Date.now()
    )
      return;
    this.reading.add(key);
    void this.serial(async () => {
      try {
        const u = this.c.chatDesk;
        if (
          !this.c.g.worldVisible ||
          !u?.active ||
          u.mode !== "thread" ||
          u.person?.key !== key
        )
          return;
        const rows = this.view(key).history.filter((r) => !r.own && !r.seen);
        await this.flags(rows.map((r) => [r, { seen: true }]));
      } catch {
        this.issue = "store";
        this.readRetry = Date.now() + 5000;
        this.touch();
      } finally {
        this.reading.delete(key);
      }
    });
  }
  async pump(now) {
    const c = this.c;
    if (this.state !== "ready") return false;
    if (this.retry.length && !(this.retryAt > now)) {
      this.retryAt = now + 5000;
      const items = this.retry.splice(0);
      void this.serial(async () => {
        try {
          for (let i = 0; i < items.length; i++) {
            try {
              await this.take(items[i]);
            } catch (e) {
              this.retry.push(...items.slice(i));
              throw e;
            }
          }
          this.issue = "";
        } catch {
          this.issue = "store";
        }
        this.touch();
      });
    }
    if (
      this.busy ||
      !c.warm ||
      c.timer !== null ||
      now < Math.max(c.nextPost, this.due)
    )
      return false;
    const usable = [...(this.adDue ? [this.ad] : [])];
    for (const r of this.pending.values()) {
      if (
        lineFormat(r.value.p, this.o) &&
        (r.e.op === "end" ||
          (!this.blocked.has(r.peer.by) &&
            !this.view(r.tag).sessions.get(r.e.sid)?.ended))
      )
        usable.push(r.value.p);
    }
    if (!usable.length) return false;
    const packet = usable[this.cursor++ % usable.length],
      rate = Number.isFinite(c.host.sendUpdateInterval)
        ? Math.max(0, c.host.sendUpdateInterval)
        : 10000;
    this.busy = true;
    this.due = now + Math.max(rate, 2000);
    c.nextPost = now + rate;
    try {
      await c.host.sendUpdate({ payload: packet }, "");
    } catch {
      this.due = now + Math.max(rate, 5000);
    } finally {
      this.busy = false;
    }
    return true;
  }
}
export class PrivatePort {
  constructor(c) {
    this.c = c;
    this.before = new Map();
    this.box = null;
  }
  /** Alta local de una pareja para poder escribirle ya. */
  ensure(by, name) {
    return this.box?.ensure(by, name) || null;
  }
  receive(p) {
    if (p?.type !== PRIVATE_CARD && p?.type !== PRIVATE_LINE) return false;
    if (
      !this.c.available ||
      typeof p.room !== "string" ||
      !/^[a-f0-9]{24}$/.test(p.room) ||
      !Number.isInteger(p.seed) ||
      p.seed < 0 ||
      p.seed > 0xffffffff
    )
      return true;
    if (p.type === PRIVATE_CARD ? !publicCard(p) : !lineFormat(p, p)) return true;
    if (this.box && cut(this.box.o, p)) void this.box.rx(p);
    else {
      const k = p.room + "/" + p.seed;
      if (!this.before.has(k)) this.before.set(k, []);
      this.before.get(k).push(p);
    }
    return true;
  }
  select(o) {
    this.close();
    const b = (this.box = new Mailbox(this, o));
    void b.serial(() => b.init());
    const k = o.id + "/" + o.seed;
    for (const p of this.before.get(k) || []) void b.rx(p);
    this.before.delete(k);
    void b.serial(()=>{b.hydrated=true;b.touch()});
  }
  close() {
    const b = this.box;
    this.box = null;
    if (b) void b.serial(() => b.db?.close());
  }
  get busy() {
    return !!this.box?.busy;
  }
  pump(now) {
    return this.box?.pump(now);
  }
}
