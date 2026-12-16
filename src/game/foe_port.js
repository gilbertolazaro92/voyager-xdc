/** 1.5.5 · Puerto de enemistad.
 *
 * Dos caminos, y cada cosa va por el suyo:
 * 1. **Piloto contra piloto**: `voyager.foe.v1` en su propio sobre, sobre el
 *    mensajero de siempre (`voyager.expedition`, `op:"foe"`). Unilateral: el que
 *    declara no necesita el sí del otro.
 * 2. **Facción**: la enemistad de una facción es un acto `feud` dentro de la
 *    familia de eventos de facción (`voyager.faction.v1`), con su moción de dos
 *    tercios y su `vote`/`feud`. Así el envío, el reintento, el acuse y el tope
 *    de tamaño son los que ya estaban probados, y el capitán y la enemistad no
 *    se pisan porque van en campos distintos.
 *
 * Y lo que el módulo puro no puede saber:
 * - **La amistad se rompe al declarar**: el libro de relaciones pregunta aquí el
 *    reloj del corte (`cut`).
 * - **Las bases enemigas**: una base es forzable si su dueño es enemigo, sea por
 *    declaración directa o por arrastre de facción.
 * - **El aviso al dueño**: el robo deja constancia firmada y el dueño la ve al
 *    volver a su juego. Nada de notificaciones del mensajero.
 */
import {
  FOE_WIRE,
  foeEvent,
  foeTimeline,
  foeOf,
  foesOf,
  foeMotion,
  feudMotion,
  feudMotions,
  feudFoes,
  feudsOf,
  conflictsOf,
  feudCandidate,
  foeLabel,
} from "./foe_log.js";
import { FACTION_WIRE, factionEvent, factionTeam, factionView } from "./faction_log.js";

const KEY = "voyager.foes.v1/";
const LIMIT = 240;

export class FoePort {
  constructor(c) {
    this.c = c;
    this.book = null;
    this.outbox = [];
    this.issue = "";
    this.resendAt = 0;
  }
  /** Ata (o reata) el libro al almacén: el puerto nace antes de tener identidad. */
  sync() {
    const by = this.c.by,
      store = this.c.store;
    if (!by) return this.book;
    if (this.book && this.book.by === by && this.book.store === store) return this.book;
    const keep = this.book?.by === by ? this.book.events.slice() : [];
    const book = { by, store, events: [], names: new Map(), news: [] };
    try {
      const raw = store?.getItem(KEY + encodeURIComponent(by));
      const box = raw ? JSON.parse(raw) : null;
      for (const e of Array.isArray(box?.events) ? box.events : []) {
        const v = foeEvent(e);
        if (v) book.events.push(v);
      }
      for (const n of Array.isArray(box?.news) ? box.news : [])
        if (n && typeof n.star === "string" && Number.isSafeInteger(n.clock))
          book.news.push(n);
    } catch {
      this.issue = "store";
    }
    for (const e of keep)
      if (!book.events.some((u) => this.same(u, e))) book.events.push(e);
    book.events.sort((a, b) => a.clock - b.clock);
    this.book = book;
    return book;
  }
  same(a, b) {
    return (
      a.by === b.by &&
      a.act === b.act &&
      a.clock === b.clock &&
      (a.to || "") === (b.to || "") &&
      (a.fid || "") === (b.fid || "") &&
      (a.ask || 0) === (b.ask || 0) &&
      (a.mot || 0) === (b.mot || 0) &&
      (a.cand || "") === (b.cand || "")
    );
  }
  save() {
    const b = this.sync();
    if (!b?.store) return false;
    try {
      b.store.setItem(
        KEY + encodeURIComponent(b.by),
        JSON.stringify({ events: b.events.slice(-LIMIT), news: b.news.slice(-40) }),
      );
      this.issue = "";
      return true;
    } catch {
      this.issue = "store";
      return false;
    }
  }
  /**
   * Reloj lógico del libro: cada evento estrictamente mayor que el anterior.
   *
   * Cuenta también lo que este piloto ha firmado en amistad y en facción: si la
   * declaración de enemistad tuviera un reloj menor que la amistad, el corte no
   * rompería nada. Los tres libros comparten una sola línea de tiempo porque los
   * tres cuentan la misma historia.
   */
  clock() {
    const b = this.sync();
    const t = Math.round((this.c.g?.play?.time || 0) * 1000);
    let top = 0;
    for (const e of b?.events || []) top = Math.max(top, e.clock);
    for (const e of this.c.friends?.sync?.()?.rows?.values?.() || [])
      top = Math.max(top, e.clock || 0);
    for (const e of this.c.factions?.sync?.()?.events || [])
      top = Math.max(top, e.clock || 0);
    return Math.max(top + 1, t, 1);
  }
  now() {
    const t = this.c.g?.play?.time;
    return Number.isFinite(t) ? Math.round(t * 1000) : 0;
  }
  name(by) {
    if (!by) return "";
    if (by === this.c.by) return this.c.name || by.slice(0, 8);
    return (
      this.sync()?.names.get(by) ||
      this.c.friends?.book?.name?.(by) ||
      this.c.factions?.name?.(by) ||
      by.slice(0, 8)
    );
  }
  /** Facción de un piloto, tal como la ve este cliente. */
  teamOf(by) {
    const fp = this.c.factions;
    if (!fp) return null;
    try {
      if (by === this.c.by) {
        const st = fp.state();
        return st?.me ? { fid: st.fid, members: st.members.map((m) => m.by) } : null;
      }
      const events = fp.sync?.()?.events || [];
      return factionTeam(events, by, this.now());
    } catch {
      return null;
    }
  }
  /** Enemistad directa o por facción, con otro piloto. */
  of(other) {
    const base = foesOf(this.sync()?.events || [], this.c.by, other, this.now(), (who) =>
      this.teamOf(who),
    );
    return base.foe ? base : this.enemyOf(other) || base;
  }
  /**
   * Reloj de corte para la amistad.
   *
   * Es la **última declaración**, haya paz después o no: una enemistad rota la
   * amistad para siempre, y volver al neutral no la resucita. Para ser amigos
   * otra vez hay que proponerlo de nuevo, y ese sí llevará un reloj posterior al
   * corte. Sin esto, aceptar la paz devolvería la amistad de antes sin decirlo.
   */
  cut(other) {
    let at = 0;
    for (const e of this.sync()?.events || []) {
      if (e.fid || e.act !== "declare") continue;
      if ((e.by === this.c.by && e.to === other) || (e.by === other && e.to === this.c.by))
        at = Math.max(at, e.clock);
    }
    return at;
  }
  label(other) {
    return foeLabel(this.of(other), this.c.g?.i18n);
  }
  enemies() {
    const out = new Map();
    for (const e of this.sync()?.events || []) {
      if (e.fid) continue;
      for (const who of [e.by, e.to]) {
        if (!who || who === this.c.by || out.has(who)) continue;
        if (this.of(who).foe) out.set(who, this.name(who));
      }
    }
    return out;
  }

  /* ---------------- Piloto contra piloto ---------------- */
  /** Declaro enemistad: unilateral y de efecto mutuo. */
  declare(other, name = "") {
    if (!other || other === this.c.by) return "foe-self";
    if (!this.c.by) return "foe-private";
    if (this.of(other).foe) return "foe-target";
    const e = foeEvent({
      type: FOE_WIRE,
      v: 1,
      by: this.c.by,
      to: other,
      act: "declare",
      clock: this.clock(),
      name: this.c.name || name,
    });
    if (!e) return "foe-state";
    if (!this.put(e)) return "foe-storage";
    this.send(e);
    return "";
  }
  offerPeace(other) {
    const rel = this.of(other);
    if (!rel.foe) return "foe-peace";
    if (rel.why === "peace-out" || rel.why === "peace-in") return "foe-pending";
    return this.peace(other, "propose");
  }
  answerPeace(other, yes) {
    const rel = this.of(other);
    if (!rel.foe || rel.why !== "peace-in") return "foe-state";
    return this.peace(other, yes ? "accept" : "refuse", rel.at);
  }
  peace(other, act, ask = 0) {
    if (!this.c.by) return "foe-private";
    const e = foeEvent({
      type: FOE_WIRE,
      v: 1,
      by: this.c.by,
      to: other,
      act,
      clock: this.clock(),
      ask: ask || this.of(other).at || 1,
      name: this.c.name,
    });
    if (!e) return "foe-state";
    if (!this.put(e)) return "foe-storage";
    this.send(e);
    return "";
  }
  put(e) {
    const b = this.sync(),
      v = foeEvent(e);
    if (!b || !v) return false;
    if (b.events.some((u) => this.same(u, v))) return false;
    b.events.push(v);
    b.events.sort((a, b2) => a.clock - b2.clock);
    if (v.name) b.names.set(v.by, v.name);
    this.save();
    return true;
  }
  send(e) {
    const packet = { type: "voyager.expedition", v: 1, op: "foe", ev: e };
    if (!this.c.postSystem(packet)) {
      this.outbox.push(packet);
      this.issue = "queued";
    } else this.issue = "";
    this.announce(e);
  }
  announce(e) {
    try {
      const text = newsFrom(e, (x) => this.name(x), this.c.g?.i18n);
      if (text) this.c.chat?.say?.(text);
    } catch {
      this.issue = "post";
    }
  }
  async pump(now = Date.now()) {
    if (!this.outbox?.length) return false;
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
  /** Reenvía lo propio sin acuse; el receptor descarta repetidos por reloj. */
  /** El robo va firmado por el mismo carril, sin anuncio en el grupo: el aviso
   * es para el dueño, no para el vecindario. */
  sendRob(rob) {
    const packet = { type: "voyager.expedition", v: 1, op: "foe", ev: { ...rob, v: 1 } };
    if (!this.c.postSystem?.(packet)) {
      this.outbox.push(packet);
      this.issue = "queued";
      return false;
    }
    this.issue = "";
    return true;
  }
  resend() {
    const b = this.sync();
    if (!b) return false;
    const mine = b.events.filter((e) => e.by === b.by && !e.fid);
    if (!mine.length) return false;
    const e = mine[this.resendAt % mine.length] || mine[0];
    this.resendAt = (this.resendAt || 0) + 1;
    this.send(e);
    return true;
  }

  /* ---------------- Facción: moción de enemistad ---------------- */
  factionSt() {
    const v = this.c.factions?.view?.();
    return v?.st?.me ? v.st : null;
  }
  factionRows() {
    return (this.c.factions?.sync?.()?.events || [])
      .map((e) => factionEvent(e))
      .filter(Boolean);
  }
  /** Moción de enemistad vigente de mi facción. */
  motion() {
    const st = this.factionSt();
    if (!st) return null;
    return feudMotion(this.factionRows(), st.members, this.now());
  }
  /** Abre la moción y vota a favor: quien la abre la apoya, y así se ve. */
  openMotion(target) {
    const st = this.factionSt();
    if (!st) return "foe-state";
    const why = feudCandidate(target, st.members);
    if (why) return why;
    const m = this.motion();
    if (m && m.status === "open") return "foe-motion";
    const fp = this.c.factions;
    const e = factionEvent({
      type: FACTION_WIRE,
      v: 1,
      by: this.c.by,
      fid: st.fid,
      act: "feud",
      to: target,
      clock: fp.clock(),
      name: this.c.name,
    });
    if (!e || !fp.put(e)) return "foe-storage";
    fp.deliver?.(e, { by: this.c.name, to: this.name(target), fid: st.name });
    // El primero en votar es quien abre: la moción nace con un voto, no con cero.
    return this.voteMotion(target, e.clock);
  }
  /** Vota la moción abierta: a favor del objetivo o en contra (`null`). */
  voteMotion(cand, mot = 0) {
    const st = this.factionSt();
    if (!st) return "foe-state";
    const m = mot
      ? feudMotions(this.factionRows(), st.members, this.now()).find((x) => x.mot === mot) || null
      : this.motion();
    if (!m || m.status !== "open") return "foe-motion";
    const fp = this.c.factions;
    const e = factionEvent({
      type: FACTION_WIRE,
      v: 1,
      by: this.c.by,
      fid: st.fid,
      act: "vote",
      clock: fp.clock(),
      mot: m.mot,
      feud: m.mot,
      cand: cand === null ? null : cand || m.to,
      name: this.c.name,
    });
    if (!e || !fp.put(e)) return "foe-storage";
    fp.deliver?.(e, { by: this.c.name, to: this.name(m.to), fid: st.name });
    return "";
  }
  /**
   * El arrastre de facción al plegar la enemistad: si mi facción declaró contra
   * este piloto, o contra la facción en la que está, somos enemigos sin evento
   * nuevo. Es la parte que el puerto añade a `foesOf`.
   */
  factionHit(other) {
    const mine = this.factionSt();
    if (!mine) return null;
    const foes = this.factionFoes();
    if (!foes.length) return null;
    const theirs = this.teamOf(other);
    const hit =
      foes.find((f) => f.to === other) ||
      (theirs?.fid ? foes.find((f) => f.to === theirs.fid) : null);
    return hit ? { foe: true, at: hit.at, by: "", why: "faction" } : null;
  }
  /** ¿Es enemigo de verdad? Directo, por mi facción, o porque su facción lo es. */
  enemyOf(other) {
    const f = this.factionHit(other);
    if (f) return f;
    // Y al revés: la facción del otro declaró contra mí o contra la mía.
    const theirs = this.teamOf(other);
    if (theirs?.fid) {
      const fp = this.c.factions;
      const rows = this.factionRows();
      const foes = feudFoes(rows, theirs.fid, theirs.members, this.now());
      const mine = this.factionSt();
      const hit =
        foes.find((x) => x.to === this.c.by) ||
        (mine?.fid ? foes.find((x) => x.to === mine.fid) : null);
      if (hit) return { foe: true, at: hit.at, by: "", why: "faction" };
    }
    return null;
  }
  /** Enemistades de mi facción ya ganadas. */
  factionFoes() {
    const st = this.factionSt();
    if (!st) return [];
    return feudFoes(this.factionRows(), st.fid, st.members, this.now());
  }
  /** Conflictos internos: parejas de miembros que se han declarado enemistad. */
  conflicts() {
    const st = this.factionSt();
    if (!st) return [];
    return conflictsOf(this.sync()?.events || [], st.members);
  }
  /** Las cuatro votaciones de cada conflicto, con su recuento. */
  feuds() {
    const st = this.factionSt();
    if (!st) return [];
    return feudsOf(this.conflicts(), this.factionRows(), st.members, this.now());
  }
  /** Expulsiones que deciden los conflictos internos ya ganados, para que el
   * libro de facciones las pliegue como una expulsión más (1.5.5). */
  exilesFor(st) {
    if (!st?.me) return [];
    // Sin volver a pedir el estado de facción: quien llama ya lo trae, y pedirlo
    // otra vez sería una llamada que se llama a sí misma.
    const now = this.now(),
      rows = this.factionRows(),
      conf = conflictsOf(this.sync()?.events || [], st.members);
    return feudsOf(conf, rows, st.members, now)
      .filter((f) => f.kind && f.kind !== "keep" && f.exiles.length)
      .filter((f) => !now || f.exileUntil > now)
      .flatMap((f) => f.exiles.map((by) => ({ fid: st.fid, by, until: f.exileUntil })));
  }
  voteFeud(at, kind) {
    const st = this.factionSt();
    if (!st) return "foe-state";
    const open = this.feuds().find((f) => f.at === at);
    if (!open || open.status !== "open") return "foe-motion";
    const fp = this.c.factions;
    const e = factionEvent({
      type: FACTION_WIRE,
      v: 1,
      by: this.c.by,
      fid: st.fid,
      act: "vote",
      clock: fp.clock(),
      mot: at,
      feud: at,
      cand: kind,
      name: this.c.name,
    });
    if (!e || !fp.put(e)) return "foe-storage";
    fp.deliver?.(e, { by: this.c.name, to: st.name, fid: st.name });
    return "";
  }

  /* ---------------- Bases y cofres ---------------- */
  /** Todas las bases fundadas que el mapa ya conoce. */
  allBases() {
    const book = this.c.fleet?.book || this.c.g?.crew?.fleet?.book;
    if (!book) return [];
    const seen = new Map();
    for (const r of book.rows?.values?.() || [])
      if (r.op === "claim" && r.star && r.body) seen.set(r.star + "/" + r.body, true);
    const out = [];
    for (const k of seen.keys()) {
      const [star, body] = k.split("/"),
        v = book.site(star, body);
      if (v?.mode !== "founded" || !v.owner?.by) continue;
      out.push({
        star,
        body,
        owner: v.owner.by,
        label: v.label || "",
        x: Number(v.owner.hab?.x),
        y: Number(v.owner.hab?.y),
      });
    }
    return out;
  }
  /** Bases fundadas cuyo dueño es enemigo: son las que se pueden forzar. */
  enemyBases() {
    return this.allBases().filter((b) => b.owner !== this.c.by && this.of(b.owner).foe);
  }
  isEnemy(by) {
    return !!by && by !== this.c.by && this.of(by).foe;
  }

  /* ---------------- Aviso al dueño ---------------- */
  robbery(e) {
    const b = this.sync();
    if (!b) return false;
    const n = {
      star: String(e.star || "").slice(0, 24),
      body: String(e.body || "").slice(0, 24),
      label: String(e.label || "").slice(0, 24),
      key: String(e.key || "").slice(0, 12),
      by: String(e.by || "").slice(0, 64),
      name: String(e.name || "").slice(0, 36),
      owner: String(e.owner || "").slice(0, 64),
      clock: Number.isSafeInteger(e.clock) ? e.clock : 0,
    };
    if (!n.star || !n.body) return false;
    if (b.news.some((x) => x.clock === n.clock && x.by === n.by && x.key === n.key))
      return false;
    b.news.push(n);
    this.save();
    if (n.owner === this.c.by || !n.owner)
      this.toast(
        this.c.g?.i18n?.language === "en"
          ? "Chest forced at " + (n.label || n.body)
          : "Cofre forzado en " + (n.label || n.body),
      );
    return true;
  }
  news() {
    return (this.sync()?.news || []).slice().sort((a, b) => b.clock - a.clock);
  }
  toast(text) {
    try {
      this.c.g?.play?.hud?.toast?.(text, "#ffc383", 4);
    } catch {}
  }
  /** Lo que el dueño ve al volver: sólo lo suyo, y con hora y autor si constan. */
  robberyNews() {
    return this.news().filter((n) => !n.owner || n.owner === this.c.by);
  }

  /* ---------------- Mensajero ---------------- */
  unwrap(p) {
    if (p?.type === FOE_WIRE) return p;
    if (p?.type === "voyager.expedition" && p.v === 1 && p.op === "foe") return p.ev;
    return null;
  }
  receive(p) {
    const raw = this.unwrap(p);
    if (!raw) return p?.type === FOE_WIRE || p?.op === "foe";
    if (raw.act === "rob") {
      this.robbery(raw);
      return true;
    }
    const e = foeEvent(raw);
    if (!e) return true;
    if (this.put(e)) {
      this.issue = "";
      this.c.chatDesk?.refresh?.();
      this.c.factionDesk?.refresh?.();
    }
    return true;
  }
}

/** Texto del anuncio del grupo, con los nombres que constan. */
export function newsFrom(e, name, i18n) {
  const en = i18n?.language === "en",
    who = name(e.by) || (en ? "A pilot" : "Un piloto"),
    peer = name(e.to) || (en ? "the other pilot" : "el otro piloto");
  if (e.act === "declare")
    return en
      ? `${who} declares ${peer} an enemy. It counts both ways and reaches their faction.`
      : `${who} declara enemigo a ${peer}. Vale en los dos sentidos y alcanza a su facción.`;
  if (e.act === "propose")
    return en
      ? `${who} offers peace to ${peer}. It needs ${peer}'s yes.`
      : `${who} propone la paz a ${peer}. Hace falta el sí de ${peer}.`;
  if (e.act === "accept")
    return en
      ? `${who} and ${peer} are neutral again.`
      : `${who} y ${peer} vuelven a ser neutrales.`;
  if (e.act === "refuse")
    return en
      ? `${who} refused peace. They stay enemies.`
      : `${who} ha rechazado la paz. Siguen siendo enemigos.`;
  return "";
}
