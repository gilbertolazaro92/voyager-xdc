/** Adaptador del receptor duradero ya existente. El vuelo elegirá/franqueará la
 * superficie; este módulo no abre otra sala, mueve a EVA ni autoriza un despegue. */
import { DIG_WIRE, ExpeditionDigs } from "./expedition_digs.js";
export class DigPort {
  constructor(crew) {
    this.c = crew;
    this.logs = new Map();
    this.book = null;
    this.persisted = false;
    this.waitUntil = 0;
    this.cursor = 0;
    this.busy = false;
    this.gap = 1500;
    this.issue = "";
  }
  log(id, seed) {
    const k = id + ":" + seed;
    if (!this.logs.has(k))
      this.logs.set(k, new ExpeditionDigs(id, seed, this.c.by));
    return this.logs.get(k);
  }
  receive(p) {
    if (p?.type !== DIG_WIRE) return false;
    if (
      !this.c.available ||
      p.gen !== 1 ||
      typeof p.room !== "string" ||
      !/^[0-9a-f]{24}$/.test(p.room) ||
      !Number.isInteger(p.seed) ||
      p.seed < 0 ||
      p.seed > 0xffffffff
    )
      return true;
    const b = this.log(p.room, p.seed),
      n = b.pendingCount;
    if (b.receive(p) && b === this.book && n > b.pendingCount) {
      this.gap = 1500;
      this.issue = "";
      // Si se cierra antes de la siguiente escritura, la repetición del lote es inocua.
    }
    return true;
  }
  // El llamante ya ha confirmado origen e identidad, no la primera ficha que vio la radio.
  select(o) {
    this.close();
    if (
      !this.c.available ||
      (!this.c.warm && !this.c.cached) ||
      !o ||
      o.id !== this.c.active?.id ||
      this.c.log.view().winner?.id !== o.id
    )
      throw Error("origen no confirmado");
    const next = this.log(o.id, o.seed),
      rec = this.c.store ? next.restore(this.c.store) : null;
    this.book = next;
    this.persisted = true;
    return rec;
  }
  close() {
    this.book?.unbind();
    this.book = null;
    this.persisted = false;
    this.cursor = 0;
    this.waitUntil = 0;
    this.gap = 1500;
    this.issue = "";
    this.busy = false;
  }
  mount(s) {
    return this.book?.bind(s) || 0;
  }
  save(s) {
    return this.c.seal(true);
  }
  mine(s, q, p, normal) {
    if (!this.c.active) return normal(q, p);
    if (!this.book || this.book.room !== this.c.active.id || !s?.planet || !q)
      return false;
    // Es una operación local síncrona: no puede entrar un eco entre el golpe y setItem.
    const before = s.captureState(),
      fall = p.crewFall;
    if (!this.book.strike(s, q, p, normal)) return false;
    if (this.save(s)) return true;
    // El disco rechazó premio + cola. Volver a la misma superficie antes del golpe
    // también revierte madera, inventario, columnas, hielo y efectos secundarios.
    this.book.forgetFailedStrike(s, q.tx, q.ty);
    this.c.loading = true;
    try {
      s.pendingSave = before;
      s.game.engine.setScene("play");
      s.player.crewFall = !!fall;
    } finally {
      this.c.loading = false;
    }
    s.hud.toast(
      s.game.i18n.language === "en"
        ? "Dig not saved · no material spent"
        : "No se guardó la excavación · terreno intacto",
      "#efb182",
      3,
    );
    return false;
  }
  // El juego llama desde su bucle; ni un setInterval persistente por piloto ni un sendUpdate por golpe.
  async pump(now = Date.now()) {
    const c = this.c,
      b = this.book;
    if (
      !b ||
      c.active?.id !== b.room ||
      !c.warm ||
      c.timer !== null ||
      !this.persisted ||
      this.busy ||
      !b.pendingCount ||
      now < Math.max(this.waitUntil, c.nextPost || 0)
    )
      return false;
    const h = c.host,
      limit = h.sendUpdateMaxSize || 128000,
      rate = Number.isFinite(h.sendUpdateInterval)
        ? Math.max(0, h.sendUpdateInterval)
        : 10000;
    const bytes = (o) =>
      new TextEncoder().encode(JSON.stringify({ payload: o })).length;
    let packets = [];
    for (let n = 256; n >= 1; n = Math.floor(n / 2)) {
      const candidates = [...b.batches("pending", n)];
      if (candidates.every((p) => bytes(p) < limit)) {
        packets = candidates;
        break;
      }
      if (n === 1) break;
    }
    if (!packets.length) {
      this.issue = "size";
      this.waitUntil = now + Math.max(10000, rate);
      return false;
    }
    const packet = packets[this.cursor++ % packets.length];
    c.nextPost = now + rate;
    this.waitUntil = now + Math.max(this.gap, rate);
    this.busy = true;
    try {
      await h.sendUpdate({ payload: packet }, "");
      if (this.book === b) this.issue = "";
      return true;
    } catch {
      if (this.book === b) {
        this.issue = "send";
        this.gap = Math.min(60000, this.gap * 2);
        this.waitUntil = now + Math.max(this.gap, rate);
      }
      return false;
    } finally {
      if (this.book === b) this.busy = false;
    }
  }
}
