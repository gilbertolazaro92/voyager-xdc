import {
  EFFECT_TTL,
  motionPaused,
  captureMotion,
  motionOK,
  activeEffects,
  hullInk,
  drawFieldPeer,
} from "./live_motion.js";
import { drawPilotTags } from "./pilot_tags.js";
import { pilotLivery, liveryOf } from "./pilot_livery.js";
/** Réplicas visuales, no actores del simulador. El receptor no toca al Player,
 * la pasarela, las pruebas de impacto ni el inventario de nadie. */
import { LiveWatch } from "./live_watch.js";
import { DeckRadio } from "./deck_radio.js";
import { actorOK, callName } from "./expedition_log.js";
import { SpriteEVA } from "./eva_model.js";
import { NaveAlondra } from "./alondra_model.js";
import { wrapDelta } from "./util.js";
const lim = (n, l, h) => Number.isFinite(n) && n >= l && n <= h;
const q = (n) => Math.round((n || 0) * 4) / 4;
const room = (s) =>
  s.inside
    ? (s.inside.orbital
        ? "wreck"
        : s.inside.site
          ? "site:" + s.inside.site
          : "hab:" + s.hab?.claim) +
      "/" +
      s.inside.room
    : s.yard
      ? s.yard.node
      : "field";
export class FlightRadio extends DeckRadio {
  constructor(h, by, name, id, s, notice = () => {}) {
    super(h, by, name, id, s.yard?.def, undefined, true);
    this.scene = s;
    this.watch = new LiveWatch(notice);
    this.open();
  }
  tickScene(s) {
    const t = this.now();
    if (!this.ch) {
      if (this.fail && t >= this.nextTry) this.open();
      if (!this.ch) return;
    }
    this.watch.tick(t);
    for (const [k, p] of this.peers)
      if (t - p.at >= 4800) {
        this.peers.delete(k);
        if (this.floors.size >= 512)
          this.floors.delete(this.floors.keys().next().value);
        this.floors.set(p.sid + "|" + k, { n: p.n, at: t });
      }
    for (const [k, v] of this.floors)
      if (t - v.at > 60000) this.floors.delete(k);
    for (const [k, v] of this.retired)
      if (t - v > 60000) this.retired.delete(k);
    const y = s.yard,
      sh = s.ship,
      a = s.inside || s.player,
      hidden = !!(s.viaje || s.air || s.inside?.moor),
      eva =
        !hidden &&
        (s.inside || y
          ? !!s.inside || ["walk", "board", "exit"].includes(y?.stage)
          : sh.visibleEVA),
      node = hidden ? "transit" : room(s),
      shipPose = sh.pose(),
      paused = motionPaused(s),
      p = {
        talk: !!s.game.crew?.chatDesk?.publicTalk,
        star: s.starId,
        body: s.cuerpo.id,
        node,
        kind: eva ? "eva" : hidden ? "hidden" : "ship",
        x: q(eva ? a.x : sh.x),
        y: q(s.inside ? 0 : eva ? a.y : y ? 0 : sh.y),
        f: a.facing === -1 || a.dir === -1 ? -1 : 1,
        w: Math.round((paused ? 0 : a.walk || 0) * 10) / 10,
        p: q((a.phase || 0) % (Math.PI * 2)),
        sx: q(sh.x),
        sy: q(y ? 0 : sh.y),
        sg: q(shipPose.gear),
        se: paused || hidden ? 0 : q(shipPose.engine),
        sp: q(shipPose.pilot),
        yard: y ? y.stage : "",
        u: y
          ? Math.round(
              (y.stage === "capture"
                ? y.progress()
                : y.stage === "release"
                  ? 1 - y.progress()
                  : y.stage === "hold"
                    ? 0
                    : 1) * 100,
            ) / 100
          : 0,
      };
    // 1.5.3 · La librea efectiva viaja con la pose: si llevas la de tu facción,
    // los demás te ven con ella, sin que nadie tenga que adivinarla.
    const own = s.game?.crew?.liveryPose?.();
    if (own) {
      p.lh = own.hue;
      p.lm = own.mark;
      p.ls = own.seed;
    }
    p.anim = captureMotion(s, p, shipPose, paused);
    const active = activeEffects(p.anim);
    const key = [
      node,
      p.star,
      p.body,
      p.kind,
      p.talk,
      p.x,
      p.y,
      p.sx,
      p.sy,
      p.f,
      p.w,
      p.yard,
      p.u,
      p.anim?.h,
      p.anim?.e,
      p.anim?.d,
      p.lh,
      p.lm,
      p.ls,
    ].join("|");
    // Una broca inmóvil o una nave en sustentación también renuevan su señal.
    // Un cese explícito no espera al próximo pulso, ni reutiliza el efecto anterior.
    const stopping = (this.effects & ~active) !== 0;
    if (
      !stopping &&
      t - this.last < (key === this.key ? (active ? 180 : 1150) : 115)
    )
      return;
    this.effects = active;
    this.last = t;
    this.key = key;
    this.send({ ...this.packet("pose"), ...p, name: this.name });
  }
  take(m, t) {
    if (m?.op === "bye") {
      if (this.watch.endedSid(m.by, m.sid) || !super.take(m, t)) return false;
      this.watch.bye(m, t);
      return true;
    }
    if (
      !m ||
      m.op !== "pose" ||
      m.room !== this.room ||
      m.v !== 1 ||
      !actorOK(m.by) ||
      m.by === this.by ||
      typeof m.sid !== "string" ||
      !/^[a-f0-9]{24}$/.test(m.sid) ||
      !Number.isSafeInteger(m.n) ||
      m.n < 1 ||
      !/^G\d{2}$/.test(m.star) ||
      !/^(?:S0|P\d{1,2}(?:L\d{1,2})?)$/.test(m.body) ||
      typeof m.node !== "string" ||
      m.node.length > 120 ||
      typeof m.name !== "string" ||
      m.name.length > 160 ||
      !["eva", "ship", "hidden"].includes(m.kind) ||
      ![
        "",
        "walk",
        "board",
        "exit",
        "capture",
        "release",
        "hold",
        "berth",
      ].includes(m.yard) ||
      !lim(m.u, 0, 1) ||
      ![m.x, m.y, m.sx, m.sy].every((n) => lim(n, -65536, 65536)) ||
      ![m.sg, m.se, m.sp].every((n) => lim(n, 0, 2)) ||
      ![-1, 1].includes(m.f) ||
      !lim(m.w, 0, 1) ||
      !lim(m.p, -7, 7) ||
      !motionOK(m.anim, m) ||
      (m.ls !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(String(m.ls))) ||
      (m.lh !== undefined &&
        (!Number.isInteger(m.lh) || m.lh < 0 || m.lh > 15 || !Number.isInteger(m.lm) || m.lm < 0 || m.lm > 5))
    )
      return false;
    const key = m.sid + "|" + m.by,
      old = this.peers.get(m.by);
    if (
      this.watch.endedSid(m.by, m.sid) ||
      this.retired.has(key) ||
      m.n <= (this.floors.get(key)?.n || 0) ||
      (old?.sid === m.sid && m.n <= old.n) ||
      (!old && this.peers.size >= 128)
    )
      return false;
    if (!this.watch.pose({ ...m, name: callName(m.name) }, t)) return false;
    if (old && old.sid !== m.sid) this.retire(old.sid + "|" + m.by, t);
    const same =
        old?.sid === m.sid &&
        old.node === m.node &&
        old.star === m.star &&
        old.body === m.body &&
        old.kind === m.kind &&
        t - old.at < 500,
      pr = same ? this.blend(old, t) : m;
    this.peers.set(m.by, {
      ...m,
      // La librea que el otro anuncia manda; si no anuncia ninguna, se deriva
      // como siempre de la identidad y el adjunto.
      livery:
        (Number.isInteger(m.lh) ? liveryOf(m.lh, m.lm, m.ls ?? m.by) : null) ||
        old?.livery ||
        pilotLivery(this.room, m.by),
      name: callName(m.name),
      at: t,
      from: pr.x,
      fromY: pr.y,
      fromSX: pr.sx,
      fromSY: pr.sy,
      fromU: same && old.yard === m.yard ? pr.u : m.u,
      walk: m.w,
      phase: m.p,
      dir: m.f,
    });
    this.retryGap = 2400;
    return true;
  }
  close(bye = true, why = "exit") {
    this.watch?.suspend();
    super.close(bye, why);
  }
  tag(p) {
    // 1.5.3 · El rango va delante del nombre, visible para quien comparte
    // facción. Es una etiqueta: no cambia nada de lo que hace ese piloto.
    const rank = this.scene.game.crew?.factions?.rankOf?.(p.by) || "";
    const who = rank ? rank + " · " + p.name : p.name;
    return (
      who +
      (p.talk === true
        ? this.scene.game.i18n.language === "en"
          ? " · chatting"
          : " · chateando"
        : "")
    );
  }
  blend(p, t) {
    const k = Math.max(0, Math.min(1, (t - p.at) / 115)),
      P = this.scene?.planet,
      W =
        P && this.scene.starId === p.star && this.scene.cuerpo.id === p.body
          ? P.width
          : 0,
      interp = (a, b, w) => a + (w ? wrapDelta(a, b, w) : b - a) * k;
    return {
      ...p,
      x: interp(p.from, p.x, p.node === "field" ? W : 0),
      y: interp(p.fromY, p.y),
      sx: interp(p.fromSX, p.sx, W),
      sy: interp(p.fromSY, p.sy),
      u: interp(p.fromU, p.u),
      fresh: t - p.at < EFFECT_TTL,
    };
  }
  here() {
    const s = this.scene,
      t = this.now();
    return [...this.peers.values()]
      .filter(
        (p) =>
          p.star === s.starId &&
          p.body === s.cuerpo.id &&
          p.kind !== "hidden" &&
          t - p.at < 4800,
      )
      .map((p) => this.blend(p, t));
  }
  visible(node) {
    return this.here().filter((p) => p.node === node && p.kind === "eva");
  }
  docked() {
    return this.here().filter((p) => p.yard && p.yard !== "hold");
  }
  exterior() {
    return this.here().filter((p) =>
      ["capture", "release", "hold"].includes(p.yard),
    );
  }
  fieldShips(c, s, cx, cy, w, h) {
    const W = s.planet.width,
      pilots = this.here();
    if (!pilots.length) return null;
    const tags = [],
      feet = [],
      hud = s.hud,
      kx = w / (hud?.w || w),
      ky = h / (hud?.h || h),
      blocks = (hud?.pilotObstacles || []).map((b) => ({
        x: b.x * kx,
        y: b.y * ky,
        w: b.w * kx,
        h: b.h * ky,
      })),
      f = {
        tags,
        feet,
        bounds: { left: 0, top: 0, right: w, bottom: h, blocks },
      };
    let sharedHull = false,
      sharedSuit = false;
    for (const p of pilots) {
      const x = wrapDelta(cx, p.sx, W),
        y = p.sy - cy;
      if (x >= -120 && x <= w + 120 && y >= -40 && y <= h + 100) {
        c.save();
        c.globalAlpha = 0.74;
        NaveAlondra.draw(c, x, y, hullInk(p, s.time, 0.8));
        c.restore();
        tags.push({
          text: "Alondra · " + this.tag(p),
          livery: p.livery,
          x,
          y: y - 91,
        });
        if (
          Math.abs(wrapDelta(s.ship.x, p.sx, W)) < 20 &&
          Math.abs(s.ship.y - p.sy) < 15
        )
          sharedHull = true;
      }
      if (p.kind === "eva" && p.node === "field") {
        const x = wrapDelta(cx, p.x, W),
          y = p.y - cy;
        if (x >= -16 && x <= w + 16 && y >= 0 && y < h + 55) {
          feet.push({ p, x, y });
          tags.push({ text: this.tag(p), livery: p.livery, x, y: y - 59 });
          if (
            s.ship.visibleEVA &&
            Math.abs(wrapDelta(s.player.x, p.x, W)) < 12 &&
            Math.abs(s.player.y - p.y) < 13
          )
            sharedSuit = true;
        }
      }
    }
    if (sharedHull)
      tags.unshift({
        text: "Alondra · " + this.name,
        livery: s.ship.livery,
        x: wrapDelta(cx, s.ship.x, W),
        y: s.ship.y - cy - 91,
      });
    if (sharedSuit)
      tags.unshift({
        text: this.name,
        livery: s.player.livery,
        x: wrapDelta(cx, s.player.x, W),
        y: s.player.y - cy - 59,
      });
    return f;
  }
  fieldSuits(c, s, f) {
    if (!f) return;
    for (const { p, x, y } of f.feet) drawFieldPeer(c, p, x, y, s);
  }
  fieldNames(c, f) {
    if (f) drawPilotTags(c, f.tags, f.bounds);
  }
  indoors(c, s) {
    const tags = [];
    for (const p of this.visible(room(s))) {
      SpriteEVA.draw(c, p.x, 0, {
        livery: p.livery,
        time: s.time,
        direction: p.dir,
        phase: p.phase,
        walk: p.walk,
        scale: 0.74,
      });
      tags.push({ text: this.tag(p), livery: p.livery, x: p.x, y: -55 });
    }
    drawPilotTags(c, tags);
  }
}
