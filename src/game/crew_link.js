import { pilotLivery } from "./pilot_livery.js";
/** Controlador del adjunto. Local: el punto de regreso. Mensajero: el origen y los acuerdos. */
import {
  ExpeditionLog,
  EXP_WIRE,
  radioNonce,
  actorOK,
  callName,
  seedOK,
} from "./expedition_log.js";
import { occupied } from "./actor_terrain.js";
import { TILE } from "./world.js";
import { makeGalaxy, chartedSystem } from "./galaxy.js";
import { CommsRail } from "./comms_rail.js";
import { ChatPort } from "./chat_log.js";
import { PrivatePort } from "./private_port.js";
import { FriendPort } from "./friend_port.js";
import { HandPort } from "./hand_port.js";
import { FactionPort } from "./faction_port.js";
import { FoePort } from "./foe_port.js";
import { FactionDesk } from "./faction_desk.js";
import { ChannelsDesk } from "./channels_desk.js";
import { ActiveDesk } from "./active_desk.js";
import { Handoff } from "./handoff.js";
import { HandoffDesk } from "./handoff_desk.js";
import { FleetPort } from "./fleet_port.js";
import { FleetConsole } from "./fleet_console.js";
import { FlightRadio } from "./flight_radio.js";
import { DigPort } from "./dig_port.js";
import { makeYard } from "./yard_plan.js";
const ROOT = "voyager.expedition.a1/";
export class CrewLink {
  constructor(g, storage, host) {
    this.g = g;
    this.store = storage;
    this.host = host;
    this.log = new ExpeditionLog();
    this.by = host?.selfAddr;
    this.name = callName(host?.selfName);
    this.available = !!(
      actorOK(this.by) &&
      typeof host?.setUpdateListener === "function" &&
      typeof host?.sendUpdate === "function"
    );
    this.ground = new DigPort(this);
    this.fleet = new FleetPort(this);
    this.console = new FleetConsole(this);
    this.chat = new ChatPort(this);
    this.personal = new PrivatePort(this);
    this.friends = new FriendPort(this);
    this.hands = new HandPort(this);
    this.factions = new FactionPort(this);
    // 1.5.5 · La enemistad se crea después de las facciones: para arrastrar a la
    // facción del enemigo necesita poder leer ambas listas de miembros.
    this.foes = new FoePort(this);
    this.factionDesk = new FactionDesk(this);
    this.chatDesk = new ChannelsDesk(this);
    this.activeDesk = new ActiveDesk(this);
    this.handoff = new Handoff(this);
    this.handoffDesk = new HandoffDesk(this);
    this.handoff.desk = this.handoffDesk;
    this.alerts = new CommsRail(this);
    this.laneIndex = 0;
    this.warm = false;
    this.failed = false;
    this.active = null;
    this.livery = null;
    this.radio = null;
    this.issue = "";
    this.nextPost = 0;
    this.timer = null;
    this.storageIssue = !storage;
    this.pending = null;
    if (this.available)
      try {
        const p = JSON.parse(storage?.getItem(this.outKey) || "null");
        if (p?.by === this.by && ["offer", "ballot"].includes(p.op))
          this.pending = p;
      } catch {}
  }
  get outKey() {
    return ROOT + "out/" + encodeURIComponent(this.by || "");
  }
  get pilotKey() {
    return ROOT + "pilot/" + this.active.id + "/" + encodeURIComponent(this.by);
  }
  ready(ok) {
    this.cached = false;
    try {
      const box = JSON.parse(
        this.store?.getItem(ROOT + "history/" + encodeURIComponent(this.by)) ||
          "null",
      );
      if (this.available && box?.rows) {
        this.log.ingest({ type: EXP_WIRE, v: 1, op: "sheet", rows: box.rows });
        if (this.log.view().mode === "ready") this.cached = true;
      }
    } catch {}
    this.warm = ok;
    if(ok && this.active)this.alerts.wake();
    this.failed = !ok && !this.cached;
    if (ok) this.settlePending(this.log.view());
    this.refresh();
  }
  refresh() {
    this.g.crewPanel?.refresh();
  }
  remember(p) {
    this.pending = p;
    try {
      p
        ? this.store?.setItem(this.outKey, JSON.stringify(p))
        : this.store?.removeItem(this.outKey);
    } catch {}
  }
  // El historial no sustituye una propuesta propia por la primera AJENA que llegue.
  // Nunca se promueve a ganador lo que aún sólo se conoce en la bandeja de salida.
  waiting(v = this.log.view()) {
    const h = this.pending;
    if (!h || v.mode === "unsupported") return false;
    if (h.op === "offer") return v.mode !== "empty";
    return h.op === "ballot" && (v.round !== h.round || v.mode !== "dispute");
  }
  settlePending(v) {
    const h = this.pending;
    if (!h) return false;
    const delivered =
      h.op === "offer"
        ? this.log.offers.has(h.id)
        : this.log.choice(h.round, this.by)?.rev >= h.rev;
    // Una nueva propuesta fuera de la ronda sí invalida ese voto. Que falte un registro
    // al recargar no prueba una ronda nueva: no rebajar el acuerdo al subconjunto recibido.
    const replaced =
      h.op === "ballot" &&
      v.offers.some((o) => !h.round.split(".").includes(o.id));
    if (!delivered && !replaced) return false;
    this.remember(null);
    this.issue = "";
    return true;
  }
  resend() {
    const h = this.pending;
    if (
      !h ||
      !this.available ||
      !this.warm ||
      this.log.view().mode === "unsupported"
    )
      return false;
    return this.post(h);
  }
  receive(p) {
    if (this.handoff.receive(p)) return true;
    if (this.friends.receive(p)) return true;
    if (this.hands.receive(p)) return true;
    if (this.factions.receive(p)) return true;
    if (this.foes.receive(p)) return true;
    if (this.personal.receive(p) || this.chat.receive(p)) return true;
    if (this.ground.receive(p)) {
      if (this.active && !this.loading) this.nextSave = 0;
      return true;
    }
    if (this.fleet.receive(p)) return true;
    if (p?.type !== EXP_WIRE) return false;
    const changed = this.log.ingest(p),
      v = this.log.view();
    const cleared = this.settlePending(v);
    if (changed && (this.active || this.cached)) this.cacheOrigin();
    if (changed && this.active && v.winner?.id !== this.active.id) {
      this.g.goToTitle();
      this.g.title.index = 1;
      this.g.crewPanel?.open();
    }
    if (changed || cleared) this.refresh();
    return true;
  }
  offer(seed) {
    if (
      !this.available ||
      !this.warm ||
      this.log.view().mode !== "empty" ||
      (this.pending && this.pending.op !== "offer") ||
      !seedOK(seed)
    )
      return false;
    const p =
      this.pending?.op === "offer"
        ? this.pending
        : {
            op: "offer",
            gen: 1,
            id: radioNonce(),
            by: this.by,
            name: this.name,
            seed,
          };
    this.remember(p);
    return this.post(p);
  }
  vote(pick) {
    const v = this.log.view();
    if (
      !this.available ||
      !this.warm ||
      v.mode !== "dispute" ||
      this.waiting(v) ||
      !v.authors.includes(this.by) ||
      !this.log.offers.has(pick)
    )
      return false;
    const b = this.log.choice(v.round, this.by),
      p =
        this.pending?.op === "ballot" &&
        this.pending.round === v.round &&
        this.pending.pick === pick
          ? this.pending
          : {
              op: "ballot",
              by: this.by,
              round: v.round,
              pick,
              rev:
                1 +
                Math.max(
                  b?.rev || 0,
                  this.pending?.round === v.round ? this.pending.rev : 0,
                ),
            };
    this.remember(p);
    return this.post(p);
  }
  canRelay(v = this.log.view()) {
    return (
      this.available &&
      this.warm &&
      v.offers.length > 0 &&
      ["ready", "dispute", "incomplete"].includes(v.mode) &&
      !this.waiting(v)
    );
  }
  repeat() {
    if (!this.canRelay()) return false;
    return this.post(this.log.sheet());
  }
  post(p) {
    const payload = { type: EXP_WIRE, v: 1, ...p };
    if (!this.available || !this.warm) return false;
    if (
      new TextEncoder().encode(JSON.stringify({ payload })).length >
      (this.host.sendUpdateMaxSize || 128000) - 200
    ) {
      this.issue = "size";
      this.refresh();
      return false;
    }
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const send = () => {
      this.timer = null;
      const v = this.log.view();
      if (
        v.mode === "unsupported" ||
        (p.op !== "sheet" && this.pending !== p) ||
        (p.op === "sheet" && !this.canRelay(v))
      ) {
        this.refresh();
        return;
      }
      this.nextPost =
        Date.now() +
        (Number.isFinite(this.host.sendUpdateInterval)
          ? Math.max(0, this.host.sendUpdateInterval)
          : 10000);
      this.issue = p.op === "sheet" ? "sent" : "await";
      this.refresh();
      try {
        Promise.resolve(this.host.sendUpdate({ payload }, "")).catch(() => {
          this.issue = "send";
          this.refresh();
        });
      } catch {
        this.issue = "send";
        this.refresh();
      }
    };
    const delay = Math.max(0, this.nextPost - Date.now());
    if (delay) {
      this.issue = "queued";
      this.timer = setTimeout(send, delay);
      this.refresh();
    } else send();
    return true;
  }
  /** 1.5.1 · Envío de un sobre de sistema (amistad) con el mismo presupuesto y
   * el mismo tope de tamaño que `post`, pero sin exigir que sea la propuesta
   * pendiente: ese filtro es de la negociación del adjunto, no del mensajero. */
  postSystem(p) {
    const payload = { type: EXP_WIRE, v: 1, ...p };
    if (!this.available || !this.warm) return false;
    if (
      new TextEncoder().encode(JSON.stringify({ payload })).length >
      (this.host.sendUpdateMaxSize || 128000) - 200
    ) {
      this.issue = "size";
      return false;
    }
    const fire = () => {
      this.systemTimer = null;
      const wait = Number.isFinite(this.host.sendUpdateInterval)
        ? Math.max(0, this.host.sendUpdateInterval)
        : 10000;
      this.systemAt = Date.now() + wait;
      this.nextPost = Math.max(this.nextPost, this.systemAt);
      try {
        Promise.resolve(this.host.sendUpdate({ payload }, "")).catch(() => {
          this.issue = "send";
        });
      } catch {
        this.issue = "send";
      }
      return true;
    };
    const delay = Math.max(0, (this.systemAt || 0) - Date.now(), this.nextPost - Date.now());
    this.systemAt = Date.now() + delay;
    if (delay) {
      if (this.systemTimer !== null) clearTimeout(this.systemTimer);
      this.systemTimer = setTimeout(fire, delay);
      this.issue = "queued";
      return true;
    }
    return fire();
  }
  cacheOrigin() {
    try {
      if (
        this.log.view().mode === "ready" ||
        this.log.view().mode === "dispute"
      ) {
        this.store?.setItem(
          ROOT + "history/" + encodeURIComponent(this.by),
          JSON.stringify(this.log.sheet()),
        );
        this.cached = true;
      } else {
        this.store?.removeItem(ROOT + "history/" + encodeURIComponent(this.by));
        this.cached = false;
      }
    } catch {}
  }
  enter() {
    const v = this.log.view(),
      g = this.g;
    if (
      this.active ||
      !this.available ||
      (!this.warm && !this.cached) ||
      v.mode !== "ready" ||
      this.waiting(v) ||
      g.engine.scene !== g.title
    )
      return false;
    const o = v.winner,
      d = makeYard(o.seed);
    this.active = o;
    this.hiddenSupport = null;
    this.issue = "";
    this.storageIssue = !this.store;
    let rec;
    this.loading = true;
    try {
      rec = this.ground.select(o);
      if (rec) {
        const star = makeGalaxy(o.seed).byId[rec.galaxy?.system],
          sys = star && chartedSystem(star, "normal", rec.progreso || {}, rec);
        if (
          ![
            g.version,
            "1.0.0",
            "1.0.0-alpha.6",
            "1.0.0-alpha.5",
            "1.0.0-alpha.4",
            "1.0.0-alpha.3",
            "1.0.0-alpha.2",
            "1.0.0-alpha.1",
          ].includes(rec.version) ||
          rec.seed !== o.seed ||
          !sys?.porId[rec.cuerpo] ||
          (rec.yard &&
            (sys.yard?.id !== rec.cuerpo || sys.yard.seed !== rec.yard.seed))
        )
          throw Error("ficha personal");
      }
      this.fleet.select(o, rec?.crewData?.fleet);
      this.chat.select(o);
      this.personal.select(o);
    } catch {
      this.active = null;
      this.loading = false;
      this.ground.close();
      this.fleet.reset();
      this.issue = "record";
      this.refresh();
      return false;
    }
    this.livery = pilotLivery(o.id, this.by);
    // 1.5.3 · Si pertenece a una facción fundada, la librea es la de la facción.
    this.factionLivery = null;
    const returning = !!rec;
    let offset = 0;
    for (const c of this.by)
      offset = (Math.imul(offset, 33) + c.charCodeAt(0)) >>> 0;
    rec = rec || {
      version: g.version,
      createdWith: g.version,
      actorSchema: 2,
      planetType: "normal",
      seed: o.seed,
      cuerpo: "S0",
      player: {},
      ship: {},
      yard: {
        schema: d.schema,
        seed: d.seed,
        stage: "walk",
        node: "D0",
        x: d.shipX + 33 + (offset % 38),
        seen: ["D0"],
      },
    };
    this.solo = g.state;
    g.state = { seed: o.seed, planetType: "normal", visited: [] };
    g.crewPanel.close();
    g.cancelHeld();
    g.input.endStep();
    g.controls.sampler.requireRelease(g.controls.pad());
    g.mouse.down = g.mouse.clicked = false;
    g.audio.unlock();
    g.play.pendingSave = rec;
    g.engine.setScene("play");
    const s = g.play;
    this.loading = false;
    this.alerts.select(o);
    this.fleet.changed = true;
    this.fleet.sync(s);
    s.hud.toasts.length = 0;
    this.nextSave = 0;
    this.lastPlace = "";
    this.lastStepX = null;
    this.wasMoving = false;
    this.radio = new FlightRadio(
      this.host,
      this.by,
      this.name,
      o.id,
      s,
      (type, name, by) => this.chatDesk.notice(type, name, by),
    );
    this.cacheOrigin();
    this.handoff.load();
    this.seal(true);
    const en = g.i18n.language === "en";
    s.hud.toast(
      returning
        ? (en ? "Resumed: " : "De vuelta: ") +
            (s.viaje?.nombre || s.yard?.node || s.cuerpo.name)
        : en
          ? "First muster · Dock D0"
          : "Primer encuentro · Muelle D0",
      "#a4dfc7",
      2.4,
    );
    return true;
  }
  /** 1.5.3 · Librea que debe llevar el piloto: la de su facción si pertenece a
   * una fundada; si no, la suya. La personal no se guarda: se recalcula. */
  liveryNow() {
    // Sin pertenencia a una facción fundada, la personal.
    return this.factions?.livery?.() || this.livery || null;
  }
  /**
   * Lo que hay que anunciar en la radio para que los demás pinten tu librea
   * igual: color, patrón y semilla. La personal no se anuncia — cada cual la
   * deriva de la identidad y el adjunto, así que basta con no decir nada.
   */
  liveryPose() {
    const f = this.factions?.livery?.();
    if (!f) return null;
    return { hue: f.hue, mark: f.mark, seed: this.factions.liverySeed() };
  }
  support(s) {
    const p = s.player,
      P = s.planet;
    if (!P || s.yard || s.inside || !s.ship.free || !p.onGround) return null;
    const y = Math.floor((p.y + 0.012) / TILE),
      ids = [];
    for (
      let x = Math.floor((p.x - p.w / 2 + 0.00001) / TILE);
      x <= Math.floor((p.x + p.w / 2 - 0.00001) / TILE);
      x++
    )
      if (P.tileAt(x, y))
        ids.push(
          y * P.widthTiles +
            (((x % P.widthTiles) + P.widthTiles) % P.widthTiles),
        );
    return ids.length
      ? { star: s.starId, body: s.cuerpo.id, x: p.x, y: p.y, ids }
      : null;
  }
  checkFall(s, a) {
    const p = s.player,
      P = s.planet;
    if (
      !a ||
      !P ||
      s.inside ||
      !s.ship.free ||
      a.star !== s.starId ||
      a.body !== s.cuerpo.id ||
      Math.abs(a.x - p.x) > 0.05 ||
      Math.abs(a.y - p.y) > 0.05 ||
      !Array.isArray(a.ids)
    )
      return;
    if (
      a.ids.some((i) => P.rotos.has(i)) &&
      !occupied(P, p.x, p.y + 0.02, p.w, p.h)
    ) {
      p.onGround = false;
      p.crewFall = true;
      p.fallStartY = p.y;
    }
  }
  resumeScene(s, rec) {
    const a = rec?.crewData;
    if (!a) return;
    const r = a.travel;
    if (r && !s.viaje && r.from === s.starId && Number.isFinite(r.t)) {
      const star = r.kind === "star" && s.atlas.byId[r.to],
        sys = star && chartedSystem(star, "normal", s.distant[star.id]),
        dst = sys
          ? sys.porId[sys.inicio]
          : r.kind === "local"
            ? s.sistema.porId[r.to]
            : null;
      if (dst) {
        const dur = star ? 1.85 : 1.7;
        s.viaje = {
          ...(star
            ? {
                interstellar: true,
                crewStar: star.id,
                from: r.from,
                paid: r.paid,
              }
            : {}),
          destino: dst,
          t: Math.min(dur, Math.max(0, r.t)),
          dur,
          nombre: star ? star.name : dst.name,
          tint: star ? sys.star.tint : dst.tint,
        };
        s.game.touch.setActive(false);
      }
    }
    if (s.planet && s.ship.free && !s.inside) {
      s.player.crewFall = a.fall === true && !s.player.onGround;
      this.checkFall(s, a.support);
    }
  }
  travel(s) {
    const v = s.viaje;
    if (!v || v.ticket) return null;
    return {
      kind: v.crewStar ? "star" : "local",
      from: s.starId,
      to: v.crewStar || v.destino.id,
      t: v.t,
      ...(v.crewStar ? { paid: v.paid } : {}),
    };
  }
  /** 1.5.0 · La nota de coordenadas viaja con la ficha, como la posición de la
   * caída: si cierras el juego en tierra, la tarjeta no se pierde. */
  placeFields(rec) {
    if (!rec) return rec;
    const p = this.g.play?.placePend;
    if (p) rec.placePend = p;
    else delete rec.placePend;
    return rec;
  }
  writeRecord(rec, travel, same = false) {
    const s = this.g.play,
      b = this.ground.book;
    if (!this.active || !b || !this.fleet.book) return false;
    this.placeFields(rec);
    rec.crewData = {
      v: 1,
      travel,
      fleet: this.fleet.snapshot(s),
      support: same ? this.hiddenSupport || this.support(s) : null,
      fall: same && !!s.player.crewFall && !s.inside && s.ship.free,
    };
    try {
      b.save(this.store, rec);
      this.storageIssue = false;
      this.ground.persisted = true;
      return true;
    } catch {
      this.storageIssue = true;
      this.ground.persisted = false;
      return false;
    }
  }
  seal(force = false) {
    const s = this.g.play;
    if (!this.active || this.loading || !s?.cuerpo || !this.ground.book)
      return false;
    const t = performance.now(),
      place = [
        s.starId,
        s.cuerpo.id,
        s.yard?.node,
        s.yard?.stage || s.ship?.phase,
        s.inside?.room,
        s.viaje ? "travel" : "stay",
      ].join("/");
    if (!force && place === this.lastPlace && t < this.nextSave) return true;
    this.lastPlace = place;
    this.nextSave = t + (s.viaje ? 150 : 1050);
    const rec = s.captureState();
    if (!force && s.yard?.walk && !this.storageIssue) {
      const filter = JSON.stringify({
        ...rec,
        hora: 0,
        elapsed: 0,
        yard: { ...rec.yard, timer: 0, clock: 0 },
      });
      if (
        this.lastShape === filter &&
        !this.ground.book.pendingCount &&
        !this.fleet.book.pending.size
      )
        return true;
      this.lastShape = filter;
    } else this.lastShape = null;
    return this.writeRecord(rec, this.travel(s), true);
  }
  step() {
    const g = this.g,
      s = g.play;
    if (!this.active || this.loading || g.engine.scene !== s || !g.worldVisible)
      return;
    this.fleet.sync(s);
    this.radio?.tickScene(s);
    this.console?.tick(s);
    this.chatDesk.tick();
    this.activeDesk.tick();
    this.handoff.tick();
    this.alerts.tick();
    const moved = !!s.yard?.walk && s.player.x !== this.lastStepX;
    this.seal(!moved && this.wasMoving);
    this.lastStepX = s.player.x;
    this.wasMoving = moved;
    // El presupuesto de envío es único para todos los carriles y no depende de la radio.
    const now = Date.now();
    if (now >= this.nextPost) {
      const before = this.nextPost;
      const lanes = [this.fleet, this.ground, this.chat, this.personal, this.friends, this.hands, this.factions, this.foes];
      for (let i = 0; i < lanes.length; i++) {
        const ix = (this.laneIndex + i) % lanes.length,
          lane = lanes[ix];
        if (lane.busy) continue;
        void lane.pump(now);
        if (this.nextPost !== before || lane.busy) {
          this.laneIndex = (ix + 1) % lanes.length;
          break;
        }
      }
    }
    // 1.5.1 · Lo propio que aún no consta se repite de vez en cuando, por el
    // mismo presupuesto de envío que los demás carriles (no lo salta).
    if (now >= (this.friendAt || 0)) {
      this.friendAt = now + 30000;
      this.friends.resend();
      this.factions?.resend?.();
      this.foes?.resend?.();
    }
    if (!this.warm) this.g.webxdc.retry?.();
  }
  visibility(visible) {
    if (!this.active) return;
    const s = this.g.play;
    if (visible) {
      this.checkFall(s, this.hiddenSupport);
      this.hiddenSupport = null;
      this.alerts.wake();
      this.radio?.open();
    } else {
      if (!this.hiddenSupport) this.hiddenSupport = this.support(s);
      this.seal(true);
      this.radio?.close(true, "away");
      this.chatDesk.clearNotes();
      this.alerts.suspend();
    }
  }
  leave() {
    if (!this.active) return;
    this.fleet.sync(this.g.play);
    this.seal(true);
    this.chatDesk.reset();
    this.activeDesk.close();
    this.handoffDesk.close();
    this.alerts.leave();
    this.radio?.close(true, "exit");
    this.radio = null;
    this.chat.close();
    this.personal.close();
    this.console.close();
    this.active = null;
    this.livery = null;
    this.ground.close();
    this.fleet.reset();
    this.g.state = this.solo;
    this.solo = null;
    this.lastPlace = null;
    this.hiddenSupport = null;
  }
}
