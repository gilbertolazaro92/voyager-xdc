/** Proyección del Atlas y contabilidad privada del N-01. Ninguna lectura de red
 * añade un kit por sí sola: el reembolso necesita el recibo personal de la reserva. */
import { FleetLog, FLEET_WIRE } from "./fleet_log.js";
import { radioNonce, seedOK } from "./expedition_log.js";
import { restoreHab, exitHab } from "./habitat.js";
import { Inventory } from "./inventory.js";
import { LOCKER_SIZE } from "./vestige_chest.js";
export class FleetPort {
  constructor(c) {
    this.c = c;
    this.logs = new Map();
    this.reset();
  }
  reset() {
    this.book = null;
    this.receipts = {};
    this.lockers = {};
    this.refunds = [];
    this.mark = null;
    this.wait = 0;
    this.cursor = 0;
    this.busy = false;
    this.changed = true;
  }
  log(id, seed) {
    const k = id + ":" + seed;
    if (!this.logs.has(k)) this.logs.set(k, new FleetLog(id, seed));
    return this.logs.get(k);
  }
  select(o, state) {
    this.reset();
    this.book = this.log(o.id, o.seed);
    this.book.restore(state?.log, this.c.by);
    this.receipts = state?.receipts || {};
    this.lockers = state?.lockers || {};
    this.refunds = state?.refunds || [];
    this.mark = state?.mark || null;
  }
  snapshot(s) {
    if (s?.planet && s.hab?.claim && s.hab.owner === this.c.by)
      this.lockers[s.hab.claim] = s.locker.toJSON();
    return {
      log: this.book.snapshot(),
      receipts: this.receipts,
      lockers: this.lockers,
      refunds: this.refunds,
      mark: this.mark,
    };
  }
  receive(p) {
    if (p?.type !== FLEET_WIRE) return false;
    if (
      !this.c.available ||
      typeof p.room !== "string" ||
      !/^[0-9a-f]{24}$/.test(p.room) ||
      !seedOK(p.seed)
    )
      return true;
    const b = this.log(p.room, p.seed);
    if (b.ingest(p) && b === this.book) {
      this.changed = true;
      if (!this.c.loading) {
        this.sync(this.c.g.play);
        this.c.seal(true);
        this.c.console?.refresh();
      }
    }
    return true;
  }
  row(op, data) {
    return {
      type: FLEET_WIRE,
      v: 1,
      room: this.book.room,
      seed: this.book.seed,
      id: radioNonce(),
      by: this.c.by,
      name: this.c.name,
      rev: 1 + (this.book.last(op, this.c.by)?.rev || 0),
      op,
      ...data,
    };
  }
  local(row, after = () => {}, undo = () => {}) {
    const b = this.book;
    if (!b || !b.ingest(row, false)) return false;
    after();
    this.changed = true;
    if (!this.c.seal(true)) {
      b.rows.delete(row.id);
      b.pending.delete(row.id);
      b.cache.clear();
      undo();
      return false;
    }
    this.sync(this.c.g.play);
    this.c.console?.refresh();
    return true;
  }
  site(s, body = s.cuerpo.id) {
    return this.book?.site(s.starId, body);
  }
  ownerAccess(s) {
    return (
      !this.c.active ||
      (!!s.hab?.claim &&
        s.hab.owner === this.c.by &&
        this.site(s)?.owner?.id === s.hab.claim)
    );
  }
  create(s, i, h) {
    const v = this.site(s);
    if (!v || v.mode !== "free" || !["planeta", "luna"].includes(s.cuerpo.kind))
      return false;
    const inv = s.inventario,
      before = inv.toJSON(),
      item = inv.slots[i];
    if (item?.id !== "habkit" || item.fav || !inv.removeAt(i, "habkit", 1))
      return false;
    const row = this.row("claim", {
      star: s.starId,
      body: s.cuerpo.id,
      hab: h,
    });
    const ok = this.local(
      row,
      () => {
        this.receipts[row.id] = { star: row.star, body: row.body };
      },
      () => {
        inv.load(before);
        delete this.receipts[row.id];
      },
    );
    if (ok && s.hab) s.hab.t = 0;
    return ok;
  }
  rename(s, text) {
    if (!this.ownerAccess(s)) return false;
    return this.local(
      this.row("plate", {
        star: s.starId,
        body: s.cuerpo.id,
        claim: s.hab.claim,
        text,
      }),
    );
  }
  vote(star, body, pick) {
    const v = this.book.site(star, body);
    if (!this.book.canVote(v, this.c.by) || !v.round.includes(pick))
      return false;
    return this.local(
      this.row("vote", { star, body, pick, round: v.round, turn: v.turn }),
    );
  }
  route(star, body) {
    return this.local(this.row("route", { star, body }));
  }
  pin(s, where) {
    this.mark = where ? { star: where.star, body: where.body } : null;
    this.c.seal(true);
    this.c.console?.refresh();
  }
  mount(s) {
    if (!this.book || !s.planet) return;
    const v = this.site(s),
      old = s.hab,
      a = v.owner;
    if (old?.claim && old.claim === a?.id) {
      old.name = v.label;
      return;
    }
    if (old?.claim && old.owner === this.c.by)
      this.lockers[old.claim] = s.locker.toJSON();
    if (old && !old.site && s.inside && !s.inside.site && !s.inside.orbital) {
      exitHab(s);
      s.supplyModal = null;
    }
    s.hab = s.planet.habitation = null;
    s.locker = new Inventory(null, LOCKER_SIZE);
    if (!a) return;
    const h = restoreHab(s, { ...a.hab, name: v.label });
    if (!h) return;
    h.claim = a.id;
    h.owner = a.by;
    s.hab = s.planet.habitation = h;
    if (a.by === this.c.by && this.lockers[a.id])
      s.locker.load(this.lockers[a.id]);
  }
  sync(s) {
    if (!this.book || !s?.cuerpo || this.c.loading) return;
    if (this.changed) {
      this.changed = false;
      const sites = new Map();
      for (const p of this.book.rows.values())
        if (p.op === "vote") sites.set(p.star + "/" + p.body, p);
      let extra = false;
      for (const q of sites.values()) {
        const v = this.book.site(q.star, q.body);
        if (v.mode === "incomplete") continue;
        for (const r of v.sessions.values()) {
          // Cambió el grupo. Si NUNCA emití una papeleta para la ronda antigua,
          // atestiguo que esa ronda no puede cerrarse. Si ya voté, espero su
          // resultado. Ni la ampliación ni esta constancia designan a un ganador.
          if (
            r.status !== "open" ||
            !r.ballots.length ||
            r.round.join(".") === v.round.join(".") ||
            !r.round.some((id) => this.book.rows.get(id)?.by === this.c.by) ||
            r.ballots.some((z) => z.by === this.c.by)
          )
            continue;
          const a = this.row("vote", {
            star: q.star,
            body: q.body,
            round: r.round,
            turn: r.turn,
            pick: null,
          });
          this.book.ingest(a, false);
          extra = true;
        }
      }
      if (extra) this.c.seal(true);
      this.mount(s);
      for (const [id, r] of Object.entries(this.receipts))
        if (this.book.site(r.star, r.body).lost.has(id)) {
          this.refunds.push({ id: "habkit", n: 1 });
          const bag = new Inventory(this.lockers[id], LOCKER_SIZE);
          for (const item of bag.slots)
            if (item) this.refunds.push({ ...item });
          delete this.lockers[id];
          delete this.receipts[id];
        }
    }
    if (this.refunds.length) {
      const remaining = [];
      for (const item of this.refunds) {
        let n = 0;
        if (!item.fav) n = s.inventario.add(item.id, item.n, true);
        else {
          const i = s.inventario.slots.indexOf(null);
          if (i >= 0) {
            s.inventario.slots[i] = { ...item };
            s.inventario.stockChanged?.();
            n = item.n;
          }
        }
        if (n < item.n) remaining.push({ ...item, n: item.n - n });
      }
      this.refunds = remaining;
    }
  }
  async pump(now = Date.now()) {
    const c = this.c,
      b = this.book;
    if (
      !b?.pending.size ||
      !c.warm ||
      !c.ground.persisted ||
      this.busy ||
      c.timer !== null ||
      now < Math.max(c.nextPost, this.wait)
    )
      return false;
    const p = b.rows.get([...b.pending][this.cursor++ % b.pending.size]),
      h = c.host,
      rate = Number.isFinite(h.sendUpdateInterval)
        ? Math.max(0, h.sendUpdateInterval)
        : 10000;
    this.wait = now + Math.max(1800, rate);
    c.nextPost = now + rate;
    if (
      new TextEncoder().encode(JSON.stringify({ payload: p })).length >=
      (h.sendUpdateMaxSize || 128000)
    )
      return false;
    this.busy = true;
    try {
      await h.sendUpdate({ payload: p }, "");
      return true;
    } catch {
      if (this.book === b) this.wait = now + Math.max(4000, rate);
      return false;
    } finally {
      if (this.book === b) this.busy = false;
    }
  }
}
