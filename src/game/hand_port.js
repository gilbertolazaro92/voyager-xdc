/** 1.5.2 · Puerto de entregas en mano.
 *
 * Viaja por el mismo mensajero del adjunto (`voyager.expedition` con
 * `op:"hand"`), una oferta y una respuesta. Nada de texto libre: objeto,
 * cantidad y nonce.
 *
 * Quien **recibe** decide si le alcanza la distancia, mirando la última pose de
 * radio del dador. Quien **da** no descuenta nada hasta que la respuesta dice
 * que ha llegado; si la entrega no se cierra, la oferta caduca y el objeto sigue
 * donde estaba.
 */
import {
  REACH,
  OFFER_MS,
  handOffer,
  handAnswer,
  handState,
  handReason,
  reachOf,
  applyHand,
} from "./hand_trade.js";

const KEY = "voyager.trades.v1/";
const LIMIT = 60;

export class HandPort {
  constructor(c) {
    this.c = c;
    this.book = null;
    this.outbox = [];
    this.issue = "";
    this.applied = new Set();
  }
  sync() {
    const by = this.c.by,
      store = this.c.store;
    if (!by) return this.book;
    if (this.book && this.book.by === by && this.book.store === store) return this.book;
    const keep = this.book?.by === by ? this.book : null;
    this.book = { by, store, offers: [], answers: [], gone: [], offer: new Map() };
    try {
      const raw = store?.getItem(KEY + encodeURIComponent(by));
      const d = raw ? JSON.parse(raw) : null;
      if (d && Array.isArray(d.offers) && Array.isArray(d.answers)) {
        this.book.offers = d.offers.map(handOffer).filter(Boolean).slice(-LIMIT);
        this.book.answers = d.answers.map(handAnswer).filter(Boolean).slice(-LIMIT);
      }
      if (d && Array.isArray(d.gone))
        this.book.gone = d.gone
          .filter((x) => typeof x === "string")
          .slice(-LIMIT);
    } catch {
      this.issue = "store";
    }
    // Lo que estaba en memoria y aún no se había guardado no se pierde.
    if (keep) {
      for (const o of keep.offers) this.put(o);
      for (const a of keep.answers) this.answer(a);
      for (const n of keep.gone) if (!this.book.gone.includes(n)) this.book.gone.push(n);
    }
    return this.book;
  }
  save() {
    const b = this.sync();
    if (!b?.store) return false;
    try {
      b.store.setItem(
        KEY + encodeURIComponent(b.by),
        JSON.stringify({
          offers: b.offers.slice(-LIMIT),
          answers: b.answers.slice(-LIMIT),
          gone: b.gone.slice(-LIMIT),
        }),
      );
      this.issue = "";
      return true;
    } catch {
      this.issue = "store";
      return false;
    }
  }
  put(o, recv = false) {
    const b = this.sync(),
      v = handOffer(o);
    if (!b || !v || !(v.from === b.by || v.to === b.by)) return false;
    if (b.offers.some((x) => x.nonce === v.nonce)) return false;
    // Una oferta retirada no resucita si el otro lado la reemite.
    if (b.gone.includes(v.nonce)) return false;
    b.offers.push(v);
    this.save();
    if (recv) this.notice(v);
    return true;
  }
  answer(a) {
    const b = this.sync(),
      v = handAnswer(a);
    if (!b || !v || !(v.from === b.by || v.to === b.by)) return false;
    if (b.answers.some((x) => x.nonce === v.nonce && x.act === v.act)) return false;
    b.answers.push(v);
    this.save();
    return true;
  }
  /** Lo que me toca ahora, y lo que ya puedo aplicar (una sola vez). */
  state() {
    const b = this.sync();
    if (!b) return { offer: null, accepted: [] };
    const live = b.offers.filter((o) => !b.gone.includes(o.nonce));
    const st = handState(live, b.answers, b.by, this.now());
    // Ya aplicado no vuelve a estar «por aplicar»: lo repetido no duplica.
    return {
      offer: st.offer,
      accepted: st.accepted.filter((o) => !this.applied.has(o.nonce)),
    };
  }
  now() {
    const t = this.c.g?.play?.time;
    return Number.isFinite(t) ? Math.round(t * 1000) : 0;
  }
  clock() {
    const b = this.sync();
    let top = 0;
    for (const o of b?.offers || []) top = Math.max(top, o.clock);
    for (const a of b?.answers || []) top = Math.max(top, a.clock);
    return Math.max(top + 1, Math.round((this.c.g?.play?.time || 0) * 1000), 1);
  }
  /** Pose propia en bloques, la misma que se publica en la radio. */
  pose() {
    const s = this.c.g?.play;
    if (!s?.planet || s.inside || !s.player) return null;
    return { star: s.starId, body: s.cuerpo.id, x: s.player.x, y: s.player.y };
  }
  /** Última pose conocida del otro. Sin pose no hay entrega: no se inventa. */
  /** La radio de presencia publica una pose por piloto y cuerpo. Se usa la que
   * tiene `x`/`y` en píxeles; la del muelle no lleva cuerpo y no sirve. */
  poseOf(by) {
    try {
      const p = this.c.radio?.peers?.get?.(by) || null;
      return p && p.star && p.body && Number.isFinite(p.x) ? p : null;
    } catch {
      return null;
    }
  }
  /** Aliados al alcance ahora mismo, de más cerca a más lejos. */
  targets() {
    const mine = this.pose(),
      friends = this.c.friends?.friendMap?.() || new Map(),
      out = [];
    for (const [by, name] of friends) {
      const dist = reachOf(mine, this.poseOf(by));
      if (handReason(dist) === "") out.push({ by, name, distance: dist });
    }
    return out.sort((a, b) => a.distance - b.distance);
  }
  /** ¿Puedo entregar a este piloto ahora? Devuelve "" o el motivo. */
  why(by) {
    const me = this.sync();
    if (!me) return "unavailable";
    if (!this.c.friends?.of(by)?.friend) return "friend";
    const mine = this.pose();
    if (!mine) return "place";
    return handReason(reachOf(mine, this.poseOf(by)));
  }
  /** Oferta de entrega. `slot` es el hueco de la mochila del EVA. */
  offer(by, kind, arg, count) {
    const s = this.c.g?.play,
      b = this.sync();
    if (!s || !b) return "private-unavailable";
    const why = this.why(by);
    if (why) return "trade-" + why;
    let fields;
    if (kind === "credits") {
      const n = Math.floor(Number(arg));
      if (!Number.isSafeInteger(n) || n < 1) return "trade-amount";
      if ((s.workshop?.credits || 0) < n) return "trade-funds";
      fields = { kind: "credits", n: Math.min(n, 9999) };
    } else {
      const a = s.inventario?.slots[Number(arg)];
      if (!a) return "trade-empty";
      if (a.fav) return "trade-favorite";
      // 1.6.6 · De una pila se puede dar **parte**: el panel pregunta cuántas
      // unidades salen y aquí se recorta a lo que hay de verdad en el hueco.
      const n = Math.floor(Number(count));
      if (!Number.isSafeInteger(n) || n < 1) return "trade-amount";
      if (n > a.n) return "trade-amount";
      fields = { kind: "item", item: a.id, n };
    }
    // Se apunta lo que se ofrece para descontarlo sólo cuando llegue el «sí».
    const o = handOffer({
      from: b.by,
      to: by,
      clock: this.clock(),
      nonce: this.nonce(),
      ...fields,
    });
    if (!o || !this.put(o)) return "trade-state";
    this.book.offer.set(o.nonce, { ...o, slot: kind === "item" ? Number(arg) : -1 });
    this.deliver({ op: "hand", offer: o });
    return "";
  }
  /** Respuesta a una oferta recibida. `take` sólo si cabe y si llega. */
  respond(act) {
    const b = this.sync(),
      s = this.c.g?.play;
    if (!b || !s) return "private-unavailable";
    const st = this.state();
    const o = st.offer && !st.offer.mine ? st.offer : null;
    if (!o || !["take", "pass"].includes(act)) return "trade-state";
    if (b.gone.includes(o.nonce)) return "trade-gone";
    if (act === "take") {
      const why = this.why(o.from);
      if (why) return "trade-" + why;
      if (o.kind === "item" && s.inventario.room(o.item, true) < o.n)
        return "trade-full";
    }
    const a = handAnswer({
      from: b.by,
      to: o.from,
      nonce: o.nonce,
      act,
      clock: this.clock(),
    });
    if (!a || !this.answer(a)) return "trade-state";
    this.deliver({ op: "hand", answer: a });
    // Quien recibe aplica al aceptar: es su propio contenedor y su propia pose.
    if (act === "take") this.take(o);
    return "";
  }
  /** Aplica lo que llega, una sola vez por nonce. */
  take(o) {
    const s = this.c.g?.play;
    if (!s || !o || this.applied.has(o.nonce)) return 0;
    if (o.from === this.sync()?.by) return 0;
    const got = applyHand(o, s.inventario);
    if (o.kind === "item" && !got.item) return 0;
    // `applyHand` sólo decide cuánto cabe; meterlo es cosa del contenedor.
    if (o.kind === "item") s.inventario.add(o.item, got.item);
    this.applied.add(o.nonce);
    if (o.kind === "credits")
      s.workshop.credits = Math.min(1e9, (s.workshop.credits || 0) + got.credits);
    this.c.g.audio?.play?.(o.kind === "credits" ? "receive" : "receive");
    this.flash(o, got);
    return o.kind === "credits" ? got.credits : got.item;
  }
  /**
   * 1.5.2 · Decisión de diseño: si el dador se aleja, la oferta se retira. Lo
   * decide **el dador** con su propia pose: la del receptor es una copia por
   * radio y puede ir con retraso, así que no se usa para cancelar la entrega de
   * otro. Quien recibe no borra nada: al aceptar vuelve a medir, y si ya no
   * llega se le dice que no (`trade-far`). Retirar no olvida: se apunta el
   * nonce, así el otro lado no la resucita al reemitirla.
   */
  expire() {
    const b = this.sync(),
      s = this.c.g?.play;
    if (!b || !s) return 0;
    let n = 0;
    for (const o of b.offers) {
      if (b.gone.includes(o.nonce)) continue;
      if (b.answers.some((a) => a.nonce === o.nonce)) continue;
      if (o.from !== b.by) continue;
      // Sólo se retira por distancia probada: sin pose del otro («place») no se
      // sabe nada, y una radio que aún no ha hablado no cancela una entrega.
      if (this.why(o.to) !== "far") continue;
      b.gone.push(o.nonce);
      this.applied.add("gone:" + o.nonce);
      this.book.offer.delete(o.nonce);
      // Se avisa con la misma respuesta que un «dejar pasar»: la oferta deja de
      // existir en los dos lados, sin inventar un tercer acto.
      const a = handAnswer({
        from: b.by,
        to: o.to,
        nonce: o.nonce,
        act: "pass",
        clock: this.clock(),
      });
      if (a && this.answer(a)) this.deliver({ op: "hand", answer: a });
      n++;
    }
    if (n) {
      b.gone = b.gone.slice(-LIMIT);
      this.save();
      this.c.chatDesk?.refresh();
    }
    return n;
  }
  /** El dador descuenta cuando consta que la entrega se aceptó. */
  settle() {
    const s = this.c.g?.play,
      b = this.sync();
    if (!s || !b) return;
    for (const o of b.offers) {
      if (o.from !== b.by || this.applied.has("out:" + o.nonce)) continue;
      const a = b.answers.find((x) => x.nonce === o.nonce);
      if (!a || a.act !== "take") continue;
      this.applied.add("out:" + o.nonce);
      // Sin el «sí» en mano no se descuenta nada: si se perdió, no se inventa.
      const rec = b.offer.get(o.nonce);
      if (o.kind === "credits") {
        s.workshop.credits = Math.max(0, (s.workshop.credits || 0) - o.n);
      } else {
        this.drop(o, rec?.slot);
      }
    }
    b.offer.clear();
  }
  drop(o, slot) {
    const s = this.c.g?.play,
      inv = s.inventario;
    if (Number.isSafeInteger(slot) && inv.slots[slot]?.id === o.item) {
      const a = inv.slots[slot];
      a.n -= Math.min(o.n, a.n);
      if (a.n <= 0) inv.slots[slot] = null;
      return;
    }
    inv.remove(o.item, Math.min(o.n, inv.count(o.item)));
  }
  flash(o, got) {
    const s = this.c.g?.play,
      en = this.c.g?.i18n?.language === "en";
    if (!s?.hud?.toast) return;
    const n = o.kind === "credits" ? got.credits : got.item,
      what =
        o.kind === "credits" ? (en ? "credits" : "créditos") : o.item;
    s.hud.toast(
      (en ? "Received: " : "Recibido: ") + n + " " + what,
      "#a4dfc7",
      2.6,
    );
  }
  notice(o) {
    const s = this.c.g?.play,
      en = this.c.g?.i18n?.language === "en";
    if (!s?.hud?.toast) return;
    const who = this.c.friends?.book?.name?.(o.from) || o.from.slice(0, 8);
    s.hud.toast(
      (en ? "Offer from " : "Oferta de ") +
        who +
        " · " +
        (o.kind === "credits" ? o.n + (en ? " cr" : " CR") : o.n + " × " + o.item),
      "#f4c28c",
      3.2,
    );
  }
  nonce() {
    const x = globalThis.crypto?.getRandomValues?.(new Uint8Array(9));
    if (x)
      return Array.from(x, (b) => b.toString(16).padStart(2, "0")).join("");
    return (
      Math.floor(Math.random() * 2 ** 48).toString(16).padStart(12, "0") +
      Date.now().toString(16).slice(-6)
    );
  }
  deliver(packet) {
    const full = { type: "voyager.expedition", v: 1, ...packet };
    if (!this.c.postSystem?.(full)) {
      this.outbox.push(full);
      this.issue = "queued";
    } else this.issue = "";
  }
  pump(now) {
    this.expire();
    this.settle();
    if (!this.outbox.length) return false;
    if (now < (this.nextAt || 0)) return false;
    const packet = this.outbox[0];
    this.nextAt = now + 10000;
    if (!this.c.postSystem?.(packet)) return false;
    this.outbox.shift();
    return true;
  }
  receive(p) {
    if (p?.type !== "voyager.expedition" || p.v !== 1 || p.op !== "hand") return false;
    if (p.offer && this.put(p.offer, true)) this.c.chatDesk?.refresh();
    if (p.answer && this.answer(p.answer)) {
      this.c.chatDesk?.refresh();
      this.settle();
    }
    return true;
  }
}
