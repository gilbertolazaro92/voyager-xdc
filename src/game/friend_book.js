/** 1.5.1 · Libro local de amistades.
 *
 * Guarda los eventos de `relation_log.js` que este piloto ha visto, en el
 * almacenamiento del adjunto, y los deduce al leerlos: el estado nunca se
 * guarda como verdad aparte, se recalcula con `relationOf`.
 *
 * Un evento se puede perder (el grupo no es un servidor). Por eso el libro
 * guarda también lo que este piloto **firmó** y lo reenvía en cada mensaje del
 * grupo hasta que consta: la amistad se recupera sola en la siguiente ocasión.
 */
import {
  FRIEND_WIRE,
  relationEvent,
  relationOf,
  relationNews,
  NEUTRAL,
} from "./relation_log.js";
import { callName } from "./expedition_log.js";

const KEY = "voyager.relations.v1/";
const LIMIT = 240;

export class FriendBook {
  constructor(by) {
    this.by = by;
    this.rows = new Map();
    this.store = null;
    this.rev = 0;
    this.issue = "";
  }
  static key(by) {
    return KEY + encodeURIComponent(by);
  }
  attach(store) {
    this.store = store;
    this.rows.clear();
    if (!store) return this;
    try {
      const raw = store.getItem(FriendBook.key(this.by));
      const list = raw ? JSON.parse(raw) : [];
      for (const e of Array.isArray(list) ? list : []) {
        const v = relationEvent(e);
        if (v) this.rows.set(this.id(v), v);
      }
    } catch {
      this.issue = "store";
    }
    return this;
  }
  id(e) {
    return [e.by, e.to, e.act, e.clock, e.ask || 0].join("/");
  }
  save() {
    if (!this.store) return false;
    try {
      const list = [...this.rows.values()].slice(-LIMIT);
      this.store.setItem(FriendBook.key(this.by), JSON.stringify(list));
      this.issue = "";
      return true;
    } catch {
      this.issue = "store";
      return false;
    }
  }
  /** Añade un evento ajeno. Devuelve `true` sólo si aporta algo nuevo. */
  put(e, name = "") {
    const v = relationEvent({ ...e, type: FRIEND_WIRE, v: 1, name: name || e.name });
    if (!v || (v.by !== this.by && v.to !== this.by)) return false;
    const k = this.id(v);
    if (this.rows.has(k)) return false;
    // Tope: los eventos más viejos se van primero; el estado ya resuelto no
    // depende de ellos salvo para las propuestas caducadas, que no vuelven.
    if (this.rows.size >= LIMIT) {
      const old = [...this.rows.entries()].sort((a, b) => a[1].clock - b[1].clock)[0];
      if (old && old[1].clock < v.clock) this.rows.delete(old[0]);
    }
    this.rows.set(k, v);
    this.rev++;
    this.save();
    return true;
  }
  /**
   * Estado propio con otro piloto, al reloj de juego dado.
   *
   * `cut(me, other)` devuelve el reloj de la última enemistad declarada (0 si no
   * hay): desde ahí, la amistad anterior no cuenta. Lo pone el puerto, que es
   * quien ve el libro de enemistades; este libro no lo guarda.
   */
  of(other, now = 0, cut = null) {
    const list = [...this.rows.values()].filter(
      (e) => (e.by === this.by && e.to === other) || (e.by === other && e.to === this.by),
    );
    return relationOf(list, this.by, now, cut ? (me) => cut(me, other) : null);
  }
  /** Todos los que hoy son amigos, con su nombre si consta. La enemistad
   * declarada los saca de aquí en el acto (`cut`). */
  friends(cut = null) {
    const out = new Map();
    for (const e of this.rows.values())
      for (const other of [e.by, e.to]) {
        if (other === this.by || out.has(other)) continue;
        if (this.of(other, 0, cut).friend) out.set(other, this.name(other));
      }
    return out;
  }
  /** Nombre con el que se presentó ese piloto. Nunca se inventa uno: el `name`
   * del evento es siempre el del emisor, así que sólo cuenta lo que él firmó. */
  name(other) {
    for (const e of this.rows.values())
      if (e.by === other && e.name) return e.name;
    return other.slice(0, 8);
  }
  /** ¿Hay algún evento mío que aún no haya vuelto del grupo? */
  unsent() {
    return [...this.rows.values()].filter((e) => e.by === this.by);
  }
  view() {
    return { rev: this.rev, count: this.rows.size, issue: this.issue };
  }
}

/** Texto del anuncio, con el nombre del otro piloto si consta. */
export function relationMessage(e, book, i18n) {
  // El actor es `e.by`; el «otro» es el que no firmó este evento.
  const peer = e.by === book.by ? e.to : book.by;
  return relationNews(e, book.name(peer), i18n);
}
