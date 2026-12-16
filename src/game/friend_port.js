/** 1.5.1 · Puerto de amistad. 1.6.6 · La solicitud llega **al hilo privado**.
 *
 * Tres caminos, los tres necesarios:
 * 1. **Mensaje en el hilo** (1.6.6): la propuesta se escribe en la conversación
 *    con esa persona —la misma puerta única de la 1.6.5—, así que llega como
 *    mensaje sin leer y enciende el aviso del HUD. Dentro del mensaje están los
 *    dos botones, «Aceptar» y «Rechazar», para quien la recibe.
 * 2. **Sobre privado** (`voyager.expedition`/`friend`) para entregar el hecho al
 *    interesado, firmado con la identidad de instalación (no con el apodo).
 *    Reutiliza el mensajero del libro de amistades: no abre un canal nuevo.
 * 3. **Copia en el grupo**, como mensaje normal de Canales, para que un tercero
 *    pueda atestiguarlo. El grupo no es un servidor: la copia se pierde si nadie
 *    la recibe, y por eso el libro reenvía lo propio hasta que consta.
 *
 * Un evento aceptado hoy no se puede «desaceptar»: la amistad persiste aunque se
 * cierre el hilo o cambie el aparato. Lo que caduca es la propuesta sin
 * responder. La enemistad no vive aquí: llega con 1.5.4.
 */
import {
  FRIEND_WIRE,
  relationEvent,
  relationActions,
  relationLabel,
} from "./relation_log.js";
import { FriendBook, relationMessage } from "./friend_book.js";
import { friendText } from "./relation_log.js";

export class FriendPort {
  constructor(c) {
    this.c = c;
    // El libro se ata al almacén de la instalación en cuanto hay identidad: el
    // puerto se crea antes de que el anfitrión la dé, pero no se usa antes.
    this.book = new FriendBook(c.by);
    this.sent = new Map();
    this.outbox = [];
    this.issue = "";

  }
  /** Ata (o reata) el libro al almacén. Idempotente: se llama en cada uso. */
  sync() {
    const by = this.c.by,
      store = this.c.store;
    // También cuenta el almacén: el enlace se crea antes de tener identidad y de
    // tener almacén, y los dos llegan después. Se reata si cambia cualquiera.
    if (!by) return this.book;
    if (this.book.by === by && this.book.store === store) return this.book;
    const next = new FriendBook(by).attach(store);
    // Lo que ya estaba en memoria y aún no constaba en disco no se pierde.
    for (const e of this.book.by === by ? this.book.rows.values() : [])
      next.put(e, e.name);
    this.book = next;
    return next;
  }
  /** Reloj lógico del libro: cada evento estrictamente mayor que el anterior. */
  /**
   * Reloj lógico del libro. Cuenta también la enemistad y la facción: los tres
   * libros cuentan la misma historia, y una propuesta de amistad hecha **después**
   * de una declaración de enemistad tiene que llevar un reloj mayor que el corte,
   * o el corte la descartaría para siempre.
   */
  clock() {
    const t = Math.round((this.c.g?.play?.time || 0) * 1000);
    let top = 0;
    this.sync();
    for (const e of this.sync().rows.values()) top = Math.max(top, e.clock);
    for (const e of this.c.foes?.sync?.()?.events || []) top = Math.max(top, e.clock || 0);
    for (const e of this.c.factions?.sync?.()?.events || []) top = Math.max(top, e.clock || 0);
    return Math.max(top + 1, t, 1);
  }
  /** Reloj de juego en milésimas, que es el que manda para la caducidad. */
  now() {
    const t = this.c.g?.play?.time;
    return Number.isFinite(t) ? Math.round(t * 1000) : 0;
  }
  /** El corte lo pone el libro de enemistades (1.5.5): declarar rompe la amistad. */
  cut(other) {
    const f = this.c.foes;
    return f ? f.cut(other) : 0;
  }
  of(other) {
    return this.sync().of(other, this.now(), (me, peer) => this.cut(peer));
  }
  /** Amigos de verdad hoy: ni enemigos declarados ni arrastrados por facción.
   * `friendMap` es el nombre que ya usaban las demás pantallas. */
  friendList() {
    const book = this.sync();
    return book.friends((me, peer) => this.cut(peer));
  }
  friendMap() {
    return this.friendList();
  }
  /**
   * 1.6.6 · La solicitud, como mensaje del hilo privado.
   *
   * `write()` la deja en la conversación con esa persona —el hilo es la puerta
   * única desde la 1.6.5—, así que llega como mensaje sin leer y enciende el
   * aviso del HUD. `text()` pone las palabras: nunca hay texto libre del jugador.
   */
  write(other, name, e) {
    const box = this.c.personal?.box;
    if (!box || box.state !== "ready") return false;
    this.sync();
    const made = this.c.personal?.ensure?.(other, name);
    const key = made?.key || this.c.chatDesk?.person?.key || "";
    if (!key) return false;
    void box.act("friend", key, "", { act: e.act, clock: e.clock, ...(e.ask ? { ask: e.ask } : {}) });
    return true;
  }
  /** Texto del mensaje, en el idioma del que lee. */
  text(own, act) {
    return friendText(own, act, this.c.g?.i18n);
  }
  label(other) {
    return relationLabel(this.of(other), this.c.g?.i18n);
  }
  actions(other) {
    return relationActions(this.of(other), this.c.g?.i18n, {
      foe: !!this.c.foes?.of(other)?.foe,
    });
  }
  /** El evento viaja en un sobre del mismo mensajero del adjunto
   * (`voyager.expedition` con `op:"friend"`): misma cola, mismo tope de tamaño y
   * mismo reintento que todo lo demás. También se acepta el evento suelto, para
   * las pruebas y para un sobre ya abierto. */
  unwrap(p) {
    if (p?.type === FRIEND_WIRE) return p;
    if (p?.type === "voyager.expedition" && p.v === 1 && p.op === "friend")
      return p.ev;
    return null;
  }
  receive(p) {
    const raw = this.unwrap(p);
    if (!raw) return p?.type === FRIEND_WIRE || p?.op === "friend";
    const e = relationEvent(raw);
    if (!e) return true;
    if (this.sync().put(e, e.name)) {
      this.issue = "";
      this.c.chatDesk?.refresh();
      this.c.alerts?.wake?.();
    }
    return true;
  }
  /**
   * Ejecuta una acción del menú. `other` es la identidad del otro piloto y `ask`
   * el reloj de la propuesta a la que se responde.
   */
  act(act, other, ask = 0, name = "") {
    // 1.5.5 · Declarar enemistad no es un evento de amistad: lo lleva el libro
    // de enemistades. Aquí sólo se enruta para que el menú tenga un solo camino.
    if (act === "declareFoe") {
      const f = this.c.foes;
      if (!f) return "private-unavailable";
      const why = f.declare(other, name);
      if (!why) this.c.chatDesk?.refresh?.();
      return why ? why.replace("foe-", "private-") : "";
    }
    const map = {
      askFriend: "ask",
      acceptFriend: "yes",
      declineFriend: "no",
      cancelFriend: "cancel",
    };
    const a = map[act];
    if (!a || typeof other !== "string" || !other || other === this.c.by)
      return "private-state";
    const rel = this.of(other);
    // Sin el estado que corresponde, la acción no se ejecuta: pulsar dos veces
    // no crea dos amistades ni acepta lo que ya está aceptado.
    if (act === "askFriend" && (rel.friend || rel.offer)) return "private-state";
    if (act === "acceptFriend" && rel.offer !== "in") return "private-state";
    if (act === "declineFriend" && rel.offer !== "in") return "private-state";
    if (act === "cancelFriend" && rel.offer !== "out") return "private-state";
    if (!this.sync().by) return "private-unavailable";
    const e = relationEvent({
      type: FRIEND_WIRE,
      v: 1,
      by: this.c.by,
      to: other,
      act: a,
      clock: this.clock(),
      ...(a === "ask" ? {} : { ask: ask || rel.at }),
      name: this.c.name,
    });
    if (!e) return "private-state";
    const book = this.sync();
    if (!book.put(e, e.name)) return "private-storage";
    // 1.6.6 · Y se escribe en el hilo: es el mensaje que llega, con sus botones.
    this.write(other, name || book.name(other), e);
    this.sent.set(e.clock, e);
    this.deliver(e);
    this.c.chatDesk?.refresh();
    return "";
  }
  /** Los dos caminos decididos: el sobre del adjunto (para que el interesado lo
   * tenga sin abrir nada) y la copia de texto en el grupo (para que un tercero
   * pueda atestiguarlo). El texto no lleva campos que el juego interprete. */
  deliver(e) {
    const packet = { type: "voyager.expedition", v: 1, op: "friend", ev: e };
    // Sin mensajero todavía no se pierde: queda en la cola y `pump` lo reintenta.
    if (!this.c.postSystem(packet)) {
      this.outbox.push(packet);
      this.issue = "queued";
    } else {
      this.issue = "";
    }
    this.announce(e);
  }
  /** Un carril más para el presupuesto de envío: si algo quedó sin salir (sin
   * identidad todavía, o el mensajero ocupado), se reintenta aquí. */
  pump(now) {
    if (!this.outbox?.length) return false;
    // El envío es ansioso: lo que no salió hace un instante se reintenta en
    // cuanto el presupuesto de otro carril deja hueco.
    if (now < (this.nextAt || 0)) return false;
    const packet = this.outbox.shift();
    this.nextAt = now + 10000;
    try {
      if (!this.c.postSystem(packet)) {
        this.outbox.unshift(packet);
        return false;
      }
    } catch {
      this.outbox.unshift(packet);
      return false;
    }
    this.issue = "";
    return true;
  }
  announce(e) {
    try {
      const text = relationMessage(e, this.sync(), this.c.g?.i18n);
      this.c.chat?.say?.(text);
    } catch {
      this.issue = "post";
    }
  }
  /**
   * Reenvía lo propio en la siguiente ocasión. No hay acuse: un evento se
   * repite si sigue sin constar en ningún otro sitio, y el receptor descarta
   * los repetidos por reloj.
   */
  resend() {
    const mine = this.sync().unsent();
    if (!mine.length) return false;
    const e = mine[this.resendAt % mine.length] || mine[0];
    this.resendAt = (this.resendAt || 0) + 1;
    this.deliver(e);
    return true;
  }
}
