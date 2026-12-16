/** 1.5.3 · Puerto de facciones.
 *
 * Guarda los eventos de `faction_log.js` en el almacenamiento del adjunto y los
 * manda por el mismo mensajero del sobre de sistema (`voyager.expedition` con
 * `op:"faction"`), igual que la amistad de 1.5.1: misma cola, mismo tope de
 * tamaño, mismo presupuesto de envío y mismo reintento.
 *
 * Dos cosas que este puerto comprueba y el módulo puro no puede:
 * 1. **Amistad de verdad** antes de invitar: el capitán sólo invita a quien ya
 *    es amigo suyo en el libro de relaciones. Sin eso, se podría arrastrar a un
 *    desconocido con un evento fabricado.
 * 2. **La librea**: mientras perteneces a una facción fundada, tu librea de
 *    piloto pasa a ser la de la facción; al salir vuelve la tuya, que nunca se
 *    borra porque no se guarda: se recalcula de la identidad.
 *
 * La moción de 2/3 vive aquí (1.5.4). La enemistad de facción también viaja por
 * este carril, pero la resuelve `foe_log.js` (1.5.5).
 */
import {
  FACTION_WIRE,
  factionEvent,
  MAX_MEMBERS,
  factionOf,
  factionView,
  factionId,
  factionActions,
  factionLabel,
  factionNews,
  rollFlag,
  cleanText,
  MIN_MEMBERS,
  factionMotion,
  factionMotions,
  factionBases,
  motionReason,
  MOTION_COOL_MS,
} from "./faction_log.js";
import { liveryOf } from "./pilot_livery.js";

const KEY = "voyager.factions.v1/";
const LIMIT = 400;

export class FactionPort {
  constructor(c) {
    this.c = c;
    this.book = null;
    this.outbox = [];
    this.issue = "";
    this.resendAt = 0;
    this.liveryCache = null;
  }
  /** Ata (o reata) el libro al almacén: el puerto nace antes de tener identidad. */
  sync() {
    const by = this.c.by,
      store = this.c.store;
    if (!by) return this.book;
    if (this.book && this.book.by === by && this.book.store === store) return this.book;
    const keep = this.book?.by === by ? this.book.events.slice() : [];
    const book = { by, store, events: [], names: new Map() };
    try {
      const raw = store?.getItem(KEY + encodeURIComponent(by));
      const list = raw ? JSON.parse(raw) : [];
      for (const e of Array.isArray(list) ? list : []) {
        const v = factionEvent(e);
        if (v && !book.events.some((u) => this.same(u, v))) book.events.push(v);
      }
    } catch {
      this.issue = "store";
    }
    for (const e of keep) if (!book.events.some((u) => this.same(u, e))) book.events.push(e);
    book.events.sort((a, b) => a.clock - b.clock);
    this.book = book;
    this.liveryCache = null;
    return book;
  }
  same(a, b) {
    return (
      a.by === b.by &&
      a.act === b.act &&
      a.clock === b.clock &&
      (a.to || "") === (b.to || "") &&
      (a.ask || 0) === (b.ask || 0)
    );
  }
  save() {
    const b = this.sync();
    if (!b?.store) return false;
    try {
      // Sin tope de miembros, el registro se recorta por antigüedad al guardar:
      // lo que se pierde es historia vieja, no el estado resuelto.
      b.store.setItem(
        KEY + encodeURIComponent(b.by),
        JSON.stringify(b.events.slice(-LIMIT)),
      );
      this.issue = "";
      return true;
    } catch {
      this.issue = "store";
      return false;
    }
  }
  clock() {
    const b = this.sync();
    const t = Math.round((this.c.g?.play?.time || 0) * 1000);
    let top = 0;
    for (const e of b?.events || []) top = Math.max(top, e.clock);
    return Math.max(top + 1, t, 1);
  }
  now() {
    const t = this.c.g?.play?.time;
    return Number.isFinite(t) ? Math.round(t * 1000) : 0;
  }
  put(e) {
    const b = this.sync(),
      v = factionEvent(e);
    if (!b || !v) return false;
    if (b.events.some((u) => this.same(u, v))) return false;
    b.events.push(v);
    b.events.sort((a, b2) => a.clock - b2.clock);
    if (v.name) b.names.set(v.by, v.name);
    this.liveryCache = null;
    this.save();
    return true;
  }
  /** La facción de este piloto ahora mismo. */
  state() {
    const b = this.sync();
    if (!b) return null;
    return factionView(b.events, b.by, this.now(), this.exiles()).st;
  }
  /** Expulsiones que decidió un conflicto interno (1.5.5). Las resuelve el libro
   * de enemistades; aquí sólo se piden para plegarlas como una expulsión más. */
  exiles() {
    try {
      const st = factionView(this.sync().events, this.c.by, this.now()).st;
      return this.c.foes?.exilesFor?.(st) || [];
    } catch {
      return [];
    }
  }
  /**
   * Estado + la ficha de la facción de la que está desterrado. El destierro no
   * quita el nombre: para decir «te han echado de Costa Norte» hay que saberlo.
   */
  view() {
    const b = this.sync();
    if (!b) return { st: factionOf([], ""), exileFaction: null };
    return factionView(b.events, b.by, this.now(), this.exiles());
  }
  label() {
    return factionLabel(this.state(), this.c.g?.i18n);
  }
  /** Nombre que consta de un piloto (para anuncios y listas). */
  name(by) {
    if (!by) return "";
    if (by === this.c.by) return this.c.name || by.slice(0, 8);
    return this.c.friends?.book?.name?.(by) || by.slice(0, 8);
  }
  /** Facción en la que está **otro** piloto, para el arrastre de enemistad (1.5.5). */
  stateOf(by) {
    const b = this.sync();
    if (!b || !by) return null;
    return factionOf(b.events, by, this.now());
  }
  actions() {
    const st = this.state(),
      friends = this.c.friends?.friendMap?.()?.size || 0;
    return factionActions(st, friends, this.c.g?.i18n);
  }
  /** Amigos que aún no están dentro: la lista de candidatos del capitán. */
  candidates() {
    const st = this.state(),
      friends = this.c.friends?.friendMap?.();
    if (!st?.me?.captain || !friends) return [];
    const inside = new Set(st.members.map((m) => m.by));
    const invited = new Set(); // las invitaciones vivas se marcan en la vista
    const out = [];
    for (const [by, name] of friends) {
      if (inside.has(by)) continue;
      out.push({ by, name, invited: invited.has(by) });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  }
  /**
   * Librea que debe llevar este piloto: la de la facción mientras pertenece a
   * una fundada; si no, la suya, que se recalcula y nunca se guarda.
   */
  livery() {
    const st = this.state();
    if (!st?.me || !st.formed) return null;
    const key = st.fid + "|" + st.hue + "|" + st.mark;
    if (this.liveryCache?.key === key) return this.liveryCache.livery;
    const livery = liveryOf(st.hue, st.mark, st.fid);
    this.liveryCache = { key, livery };
    // La fundación se pinta con su bandera, no con cada color por separado.
    return livery;
  }
  /** `livery()` dice cuál toca; esto dice cuál toca **ahora** y la fija en el
   * jugador. Se llama al entrar, al salir y al cargar cuerpo: sin pertenencia no
   * se lleva librea de facción aunque el libro conserve la facción. */
  applyLivery() {
    // Sin librea de facción (no perteneces, o no está fundada) la caché no vale:
    // hay que volver a la personal, no seguir enseñando la bandera de antes.
    if (!this.livery()) this.liveryCache = null;
    const next = this.livery();
    const g = this.c.g,
      s = g?.play;
    if (s?.player) s.player.livery = next;
    if (s?.ship) s.ship.livery = next;
    return next;
  }
  /** Cómo se ve este piloto dentro de mi facción, si comparte la mía. */
  /**
   * ¿Puede el capitán invitar a `by`? Devuelve "" o el código del motivo, para
   * que la interfaz pueda desactivar el botón **con su motivo** en vez de dejar
   * pulsar algo que se va a rechazar.
   */
  canInvite(by) {
    const st = this.state(),
      b = this.sync();
    if (!st?.me?.captain) return "faction-captain";
    if (st.count >= MAX_MEMBERS) return "faction-full";
    if (!by || by === b?.by) return "faction-target";
    if (!this.c.friends?.of(by)?.friend) return "faction-friend";
    if (st.members.some((m) => m.by === by)) return "faction-inside";
    const away = factionOf(b.events, by, this.now());
    if (away.why === "exiled" && away.exileFid === st.fid) return "faction-exiled";
    return "";
  }
  /** Reloj de la moción en curso: el del primer voto que la abre. */
  motionClock() {
    const st = this.state(),
      m = st?.motion;
    if (m?.status === "open" && m.opened) return m.opened;
    // Sin moción viva, la nueva se abre ahora: su reloj es el del próximo acto.
    return this.clock();
  }
  /**
   * ¿Puede este piloto votar así? Devuelve `""` o el motivo. Un voto viejo —de
   * otra moción, o de una moción ya cerrada— no vale, y no se descubre después.
   */
  voteReason(cand = "", mot = 0) {
    const st = this.state(),
      b = this.sync(),
      now = this.now();
    if (!st?.me?.member) return "faction-member";
    if (cand && cand !== b.by && !st.members.some((m) => m.by === cand))
      return "faction-target";
    const m = st.motion || { status: "none" };
    if (m.status === "won") return "faction-motion-closed";
    if (mot && m.key && String(mot) !== m.key && m.status === "open")
      return "faction-motion-stale";
    if (m.status === "expired") {
      const no = motionReason(null, st.members, b.by, now, m, this.c.g?.i18n);
      if (no) return "faction-motion-cool";
    }
    return "";
  }
  /** Abre una moción proponiéndose, que es el caso normal. */
  openMotion(cand = "") {
    const b = this.sync(),
      st = this.state();
    if (!st?.me?.member) return "faction-member";
    const no = motionReason(st.motion, st.members, b.by, this.now(), st.motion, this.c.g?.i18n);
    if (no) return "faction-motion";
    return this.act("vote", { mot: this.motionClock(), cand: cand || b.by });
  }
  /**
   * Territorio: las bases **fundadas por los miembros**, leídas del mapa que ya
   * existe. No hay estado nuevo: si un miembro sale, sus bases dejan de contar
   * solas, y si vuelve, vuelven.
   */
  bases() {
    const st = this.state();
    if (!st?.me) return [];
    const book = this.c.fleet?.book || this.c.g?.crew?.fleet?.book;
    if (!book) return [];
    const out = [],
      seen = new Map();
    for (const r of book.rows?.values?.() || []) {
      if (r.op !== "claim" || !r.star || !r.body) continue;
      seen.set(r.star + "/" + r.body, true);
    }
    for (const k of seen.keys()) {
      const [star, body] = k.split("/"),
        v = book.site(star, body);
      if (v?.mode !== "founded" || !v.owner?.by) continue;
      out.push({ star, body, owner: v.owner.by, label: v.label || "" });
    }
    return factionBases(out, st.members);
  }
  /** ¿Esta base (estrella + cuerpo) es de mi facción? */
  holds(star, body) {
    return this.bases().some((b) => b.star === star && b.body === body);
  }
  factionLine(by) {
    const b = this.sync(),
      en = this.c.g?.i18n?.language === "en";
    if (!b || !by) return "";
    const mine = factionOf(b.events, b.by, this.now());
    if (!mine?.me) return "";
    const m = mine.members.find((x) => x.by === by);
    if (m) {
      const who = m.by === mine.captain ? (en ? "captain" : "capitán") : en ? "member" : "miembro";
      return (m.rank ? m.rank + " · " : "") + who;
    }
    // Fuera de la facción: si lo desterraron de la mía, se dice. El destierro no
    // es un hueco vacío, es un hecho con nombre y fecha.
    const theirs = factionView(b.events, by, this.now());
    if (theirs.st.why === "exiled" && theirs.exileFaction?.fid === mine.fid)
      return en ? "Exiled from " + mine.name : "Desterrado de " + mine.name;
    if (theirs.st.why === "invited" && theirs.st.fid === mine.fid)
      return en ? "Invited" : "Invitado";
    return en ? "Not in your faction" : "No está en tu facción";
  }

  /** Lo que se pinta delante del nombre: «[Rango]». */
  /** Semilla con la que se pintó la librea de facción (la identidad de la
   * facción). Sin ella el otro reconstruiría el mismo color y patrón pero con
   * otro tono: la bandera tiene que verse igual en todas las pantallas. */
  liverySeed() {
    const st = this.state();
    return st?.me && st.formed ? st.fid : "";
  }
  rankOf(by) {
    const st = this.state();
    if (!st?.members?.length) return "";
    const m = st.members.find((x) => x.by === by) || (by === st.captain ? { rank: "" } : null);
    return m?.rank || "";
  }
  /**
   * Ejecuta una acción del menú. Devuelve "" o el motivo del rechazo, que es lo
   * que se dice en pantalla. Nada se ejecuta si el estado no lo permite.
   */
  act(act, arg = "", note = "") {
    const b = this.sync(),
      st = this.state();
    if (!b || !st) return "private-unavailable";
    if (act === "found") {
      if (st.why !== "none" && st.why !== "returned") return "faction-state";
      const friends = this.c.friends?.friendMap?.() || new Map();
      if (friends.size < MIN_MEMBERS - 1) return "faction-friends";
      const name = cleanText(arg?.name ?? arg, 18);
      const flag = arg?.hue != null ? { hue: arg.hue, mark: arg.mark } : rollFlag();
      // El identificador lleva el reloj de la fundación: dos fundaciones del
      // mismo piloto nunca se confunden, y se puede calcular antes de validar.
      const clock = this.clock();
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid: factionId(b.by, clock),
        act: "found",
        clock,
        name,
        hue: flag.hue,
        mark: flag.mark,
        seed: this.c.active?.id,
      });
      if (!e) return "faction-name";
      if (!this.put(e)) return "faction-state";
      // La fundación viaja **con** los invitados: quien sólo recibe una
      // invitación necesita la fundación en el mismo libro para resolverla, y
      // así no depende de que el orden de llegada sea el bueno.
      this.pendingFound = e;
      this.deliver(e, { by: this.c.name, fid: e.name });
      return "";
    }
    const fid = st.fid;
    if (act === "invite") {
      // Un solo sitio decide: la invitación se acepta aquí y en la interfaz por
      // el mismo camino, así que no hay dos listas de requisitos que se separen.
      const no = this.canInvite(String(arg || ""));
      if (no) return no;
      const by = String(arg || "");
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid,
        act: "invite",
        limited: true,
        to: by,
        clock: this.clock(),
        name: this.c.name,
      });
      if (!e || !this.put(e)) return "faction-state";
      this.deliver(e, { by: this.c.name, to: this.c.friends.book.name(by), fid: st.name });
      return "";
    }
    if (act === "acceptFaction" || act === "declineFaction") {
      const inv = st.invite;
      if (!inv) return "faction-state";
      if (act === "acceptFaction" && st.count >= MAX_MEMBERS) return "faction-full";
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid: inv.fid,
        act: act === "acceptFaction" ? "join" : "no",
        ...(act === "acceptFaction" ? { limited: true } : {}),
        to: inv.by,
        ask: inv.clock,
        clock: this.clock(),
        name: this.c.name,
      });
      if (!e || !this.put(e)) return "faction-state";
      this.afterJoin();
      // Si el que me invitó aún no tiene la fundación en su libro (le llegó mal
      // o la perdió), se la devuelvo: es su propio evento, pero sin ella no
      // podría resolver que estoy dentro.
      const found = this.sync().events.find((x) => x.act === "found" && x.fid === inv.fid);
      if (found) this.pendingFound = found;
      // Y devuelve la invitación: el capitán puede haber perdido la suya, y sin
      // ella su libro no sabe a qué estoy diciendo que sí.
      const mine = this.sync().events.find(
        (x) => x.act === "invite" && x.fid === inv.fid && x.to === b.by,
      );
      this.pendingInvite = mine || null;
      this.deliver(e, { by: this.c.name, fid: inv.name });
      return "";
    }
    if (act === "leave") {
      if (!st.me) return "faction-state";
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid,
        act: "leave",
        clock: this.clock(),
        name: this.c.name,
      });
      if (!e || !this.put(e)) return "faction-state";
      this.afterJoin();
      this.deliver(e, { by: this.c.name, fid: st.name });
      return "";
    }
    if (act === "rank") {
      if (!st.me) return "faction-state";
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid,
        act: "rank",
        clock: this.clock(),
        rank: arg,
      });
      if (!e || !this.put(e)) return "faction-state";
      this.deliver(e, { by: this.c.name, to: e.rank, fid: st.name });
      return "";
    }
    if (act === "vote") {
      if (!st.me?.member) return "faction-member";
      // Abrir la moción es votar en ella: el reloj de apertura es el del primer
      // voto, así que no hay un acto aparte que pueda perderse por el camino.
      const mot = Number(arg?.mot) || this.motionClock(),
        cand = arg?.cand === undefined ? b.by : String(arg.cand || "");
      const no = this.voteReason(cand, mot);
      if (no) return no;
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid,
        act: "vote",
        mot,
        cand: cand || null,
        clock: this.clock(),
      });
      if (!e || !this.put(e)) return "faction-state";
      this.deliver(e, { by: this.c.name, fid: st.name });
      return "";
    }
    if (act === "expel") {
      if (!st.me?.captain) return "faction-captain";
      const by = String(arg || "");
      if (!by || by === b.by) return "faction-self";
      if (!st.members.some((m) => m.by === by)) return "faction-inside";
      // Una entrega a medias no se rompe expulsando a quien la tiene abierta.
      const o = this.c.hand?.state?.()?.offer;
      if (o && (o.from === by || o.to === by)) return "faction-pending";
      const e = factionEvent({
        type: FACTION_WIRE,
        v: 1,
        by: b.by,
        fid,
        act: "expel",
        to: by,
        clock: this.clock(),
        note,
      });
      if (!e || !this.put(e)) return "faction-state";
      this.deliver(e, { by: this.c.name, to: this.c.friends.book.name(by), fid: st.name });
      return "";
    }
    return "faction-act";
  }
  /** Aplica al jugador la librea que corresponda en cuanto cambia la pertenencia. */
  afterJoin() {
    this.liveryCache = null;
    this.applyLivery();
    this.c.radio?.reliver?.();
  }
  /** Sobre de sistema con el evento, y el anuncio del grupo. */
  deliver(e, names, announce = true) {
    const packet = { type: "voyager.expedition", v: 1, op: "faction", ev: e };
    // 1.5.3 · La fundación acompaña a las invitaciones y a las altas: sin ella
    // el receptor tendría el hecho y no la facción, y una invitación suelta no
    // es nada. Va sólo la mía, y sólo mientras siga siendo la misma.
    if (e.act !== "found" && this.pendingFound && e.fid === this.pendingFound.fid)
      packet.found = this.pendingFound;
    if (this.pendingInvite && e.fid === this.pendingInvite.fid)
      packet.invite = this.pendingInvite;
    if (!this.c.postSystem?.(packet)) {
      this.outbox.push(packet);
      this.issue = "queued";
    } else this.issue = "";
    // Un reenvío no vuelve a anunciar: el grupo ya lo dijo la primera vez, y
    // repetirlo cada medio minuto sería ruido, no información.
    if (!announce) return;
    try {
      const text = factionNews(e, names, this.c.g?.i18n);
      if (text) this.c.chat?.say?.(text);
    } catch {
      this.issue = "post";
    }
  }
  unwrap(p) {
    if (p?.type === FACTION_WIRE) return p;
    if (p?.type === "voyager.expedition" && p.v === 1 && p.op === "faction") {
      // La fundación que viaja de acompañante se guarda primero: es el contexto
      // sin el cual el evento no se puede resolver.
      const f = factionEvent(p.found);
      if (f && f.act === "found") this.put(f);
      const inv = factionEvent(p.invite);
      if (inv && inv.act === "invite") this.put(inv);
      return p.ev;
    }
    return null;
  }
  receive(p) {
    const raw = this.unwrap(p);
    if (!raw) return p?.type === FACTION_WIRE || p?.op === "faction";
    const e = factionEvent(raw);
    if (!e) return true;
    // Un evento de facción sólo interesa si es mío o me nombra: el libro no se
    // llena de facciones ajenas.
    if (e.by !== this.c.by && e.to !== this.c.by && raw.fid !== this.state()?.fid)
      return true;
    // Un sí o un no llevan el reloj de la invitación: se aceptan aunque no haya
    // fundación que los explique, porque el reloj es la prueba de a qué responden.
    if (this.put(e)) {
      this.afterJoin();
      this.c.factionDesk?.refresh();
      this.c.alerts?.wake?.();
    }
    return true;
  }
  pump(now) {
    if (!this.outbox?.length) return false;
    if (now < (this.nextAt || 0)) return false;
    const packet = this.outbox[0];
    this.nextAt = now + 10000;
    try {
      if (!this.c.postSystem?.(packet)) return false;
    } catch {
      return false;
    }
    this.outbox.shift();
    this.issue = "";
    return true;
  }
  /** Reenvío: lo propio que aún no consta se repite de vez en cuando. */
  resend() {
    const b = this.sync();
    if (!b?.events.length) return false;
    const mine = b.events.filter((e) => e.by === b.by);
    if (!mine.length) return false;
    const e = mine[this.resendAt % mine.length];
    this.resendAt = (this.resendAt || 0) + 1;
    this.deliver(e, { by: this.c.name }, false);
    return true;
  }
}
