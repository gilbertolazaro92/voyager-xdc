/** Ciclo de EVA. No conoce ranuras, almacenamiento, remolque ni órdenes de viaje. */
import { sealLoad, returnPlan, unsealLoad } from "./return_ledger.js";
import { sameDeck, fallSite, safeAnchor, fieldAnchor, skyShore, returnDepth } from "./return_anchor.js";
import { rescueBoard } from "./orbital_wreck.js";
import { TILE } from "./world.js";
import { wrap, wrapDelta, clamp } from "./util.js";
export const LOST_TIME = 1.3;
export const SYNC_TIME = 0.8;
export const BOX_TIME = 0.62;
export function reducedRescue(s) {
  const pref = s.game.graphics?.options?.portalMotion;
  return pref === "reduce" || !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
}
export function localReturns(s) {
  const r = s.returns;
  if (!r?.rows.length) return [];
  const idx = s.returnIndex;
  if (idx && idx.star === s.starId && idx.body === s.cuerpo.id && idx.owner === r && idx.n === r.rows.length)
    return idx.rows;
  const rows = r.rows.filter((q) => q.star === s.starId && q.body === s.cuerpo.id);
  s.returnIndex = { star: s.starId, body: s.cuerpo.id, owner: r, n: r.rows.length, rows };
  return rows;
}
function resetInput(s) {
  const g = s.game;
  g.cancelHeld();
  g.mouse.down = g.mouse.clicked = false;
  g.controls.sampler.requireRelease(g.controls.pad());
  s.sia.interrupt();
  s.clearDrill();
  s.swing = 0;
}
export function loseSignal(s) {
  if (s.returning || s.yard || s.air || s.player.health > 0 || (!s.inside && s.ship.aboard)) return false;
  const row = s.inventario.usados() ? sealLoad(s, fallSite(s)) : null;
  s.returnIndex = null;
  s.returning = { t: 0, phase: "lost", reduced: reducedRescue(s), key: row?.id || null };
  s.field?.clear();
  s.flyers.length = 0;
  s.ear.leave();
  resetInput(s);
  s.game.touch.setActive(false);
  s.game.audio.play("radioCut", 0.68);
  return true;
}
function reconnect(s) {
  const p = s.player,
    sh = s.ship,
    g = s.game;
  if (!rescueBoard(s)) {
    s.inside = null;
    sh.enter("outside");
    sh.pilot = 0;
    sh.hatch = sh.ramp = 1;
    // Se respeta la posición y el combustible de Alondra. Si la pasarela quedó
    // junto a un vertido o un pozo, usar la orilla seca contigua para las botas.
    let xx = wrap(sh.doorFoot - 12, s.planet.width);
    const yy = p.groundAt(xx),
      level = clamp(sh.doorFootY, sh.floorY - 64, sh.floorY + 48);
    if (Math.abs(yy - level) > 40 || !safeAnchor(s, xx, yy, true))
      xx = skyShore(s, { x: sh.doorFoot, y: level }, true)?.x ?? xx;
    p.putOnSurface(xx);
    const r = g.renderer.worldSizeAt(s.escalaMundo());
    s.cam.x = wrap(p.x - r.w / 2, s.planet.width);
    s.cam.y = p.y - 20 - r.h / 2;
    s.horizonY = null;
    s.skyAlt = 0;
  }
  p.health = p.maxHealth;
  p.shield = p.maxShield;
  p.jetFuel = p.maxJet;
  p.shieldRechargeDelay = 0;
  p.vx = p.vy = p.air = p.fly = p.crouch = p.walk = p.impact = p.power = p.prep = p.land = p.buffer = 0;
  p.jetLatch = false;
  p.fallDamageEvent = null;
  p.scorch = null;
  p.inLava = false;
  p.medium = {};
  g.touch.yardKeys = g.touch.yardButtons = g.touch.siaRect = null;
  g.touch.fireTouch = false;
}
export function stepDisconnect(s, dt) {
  const v = s.returning;
  if (!v || !s.game.worldVisible) return;
  v.t += dt;
  if (v.phase === "lost" && v.t + 1e-9 >= LOST_TIME) {
    reconnect(s);
    v.phase = "sync";
    v.t = Math.max(0, v.t - LOST_TIME);
    s.game.audio.play("linkPair", 0.72);
  }
  if (v.phase === "sync" && v.t + 1e-9 >= SYNC_TIME) {
    s.returning = null;
    resetInput(s);
    s.player.returnGrace = 3;
    s.game.touch.setActive(true);
    const l = s.game.i18n;
    s.hud.toast(l.t(v.key ? "lrNew" : "lrSafe"), "#9ce2d2", 3.2);
  }
}
export function maintainReturns(s, dt) {
  if (s.returnEchoes.length) s.returnEchoes = s.returnEchoes.filter((e) => (e.t += dt) < BOX_TIME);
  if (s.yard || s.inside || !s.planet || !s.returns.rows.length) return;
  for (const q of localReturns(s)) {
    if (q.room) continue;
    const a = q.anchor;
    if (a && safeAnchor(s, a.x, a.y)) continue;
    // Caso degenerado: zona inundada por completo, sin orilla comunicada. La
    // llave no caduca ni se pierde la carga. Reintentar al variar el caudal.
    if (!a && (s.returnRetry?.get(q) || 0) > s.time) continue;
    q.anchor = fieldAnchor(s, a || q.fall, q.fall);
    if (!q.anchor) {
      (s.returnRetry ||= new WeakMap()).set(q, s.time + 0.6);
    }
  }
}
function reachable(s, q) {
  const a = s.inside,
    b = q.anchor;
  if (!b || !sameDeck(q, a) || s.yard || s.air || a?.moor || (!a && !s.ship.free)) return false;
  if (a) return Math.abs(a.x - b.x) <= 24;
  const p = s.player,
    dx = wrapDelta(p.x, b.x, s.planet.width),
    dy = b.y - p.y;
  if (Math.abs(dx) > 28 || Math.abs(dy) > 27 || Math.hypot(dx, dy) > 33 || !safeAnchor(s, b.x, b.y))
    return false;
  // Ni siquiera a un bloque: no abrir desde la otra cara de una pared.
  for (let i = 1; i <= 8; i++) if (s.planet.tileAtPx(p.x + (dx * i) / 8, p.y - 10 + (dy * i) / 8)) return false;
  return true;
}
export function nearReturns(s) {
  return localReturns(s).filter((q) => reachable(s, q));
}
export function openKeyring(s) {
  if (!s.returns?.rows.length || s.pack.bank !== "eva") return false;
  s.invOpen = false;
  s.invUi = null;
  s.pack.pending = null;
  s.packPointer.reset();
  s.supplyModal = {
    kind: "returnKeys",
    id: s.returns.selected ?? s.returns.rows.at(-1).id,
    focus: "guide",
    rects: [],
  };
  s.game.touch.setActive(false);
  s.sia.interrupt();
  s.game.audio.play("panel", 0.55);
  return true;
}
function collect(s, q) {
  if (!q || !nearReturns(s).includes(q)) return "far";
  const plan = returnPlan(s.inventario, q);
  if (plan.missing) return plan.missing;
  if (!unsealLoad(s, q, plan)) return "far";
  // El eco es sólo dibujo: no tiene carga, llave ni interacción y jamás se guarda.
  s.returnEchoes.push({
    star: q.star,
    body: q.body,
    room: q.room,
    site: q.site,
    anchor: { ...q.anchor },
    t: 0,
    reduced: reducedRescue(s),
  });
  s.returnIndex = null;
  s.game.audio.play("returnLatch", 0.66);
  s.hud.toast(s.game.i18n.t("lrTaken"), "#a4e1c9", 2.6);
  return 0;
}
export function useReturn(s) {
  const rows = nearReturns(s);
  if (!rows.length) return false;
  const q = rows.find((q) => q.id === s.returns.selected) || rows.at(-1);
  const missing = rows.length === 1 ? collect(s, q) : 0;
  if (rows.length === 1 && !missing) return true;
  s.supplyModal = { kind: "returnBox", id: q.id, focus: "collect", notice: missing, rects: [] };
  s.sia.interrupt();
  s.clearDrill();
  s.game.touch.setActive(false);
  s.game.audio.play(missing ? "deny" : "panel", 0.58);
  return true;
}
export function signalRows(s, d) {
  return (d.kind === "returnBox" ? nearReturns(s) : s.returns.rows).slice().reverse();
}
export function stepKeyPanel(s, d, hit, nav, confirm) {
  const rows = signalRows(s, d);
  if (!rows.length) return "close";
  let ix = rows.findIndex((q) => q.id === d.id);
  if (ix < 0) ix = 0;
  const box = d.kind === "returnBox",
    actions = box ? ["collect", "back"] : ["guide", "off", "back"];
  if (nav === "left" || nav === "right" || hit === "prev" || hit === "next") {
    ix = (ix + (nav === "left" || hit === "prev" ? -1 : 1) + rows.length) % rows.length;
    d.id = rows[ix].id;
    d.notice = 0;
    return;
  }
  if (nav === "up" || nav === "down") {
    d.focus = actions[(actions.indexOf(d.focus) + (nav === "up" ? -1 : 1) + actions.length) % actions.length];
    return;
  }
  const op = hit || (confirm ? d.focus : null),
    q = rows[ix];
  if (op === "back") return "close";
  if (!box && (op === "guide" || op === "off")) {
    s.returns.selected = op === "guide" ? q.id : null;
    s.game.audio.play("detent", 0.53);
    return;
  }
  if (box && op === "collect") {
    const miss = collect(s, q);
    if (miss === 0 || miss === "far") return "close";
    d.notice = miss;
    s.game.audio.play("deny", 0.5);
  }
}
export const signalTag = (q) => "LR / " + String(q.id).padStart(2, "0");
export function roomLabel(s, q) {
  const l = s.game.i18n;
  return (
    ({ lab: "L-07", dome: "D-12", lock: "N-01", bunk: "N-01" }[q.room] || "Nácar") +
    " / " +
    l.t(
      {
        lab: "vArchive",
        dome: "vVault",
        collar: "wCollar",
        loom: "wLoom",
        spool: "wSpool",
        lock: "habLock",
        bunk: "habBunk",
      }[q.room],
    )
  );
}
export function visorReturn(s) {
  if (!s.returns?.selected || s.yard) return "";
  const q = localReturns(s).find((v) => v.id === s.returns.selected);
  if (!q) return "";
  const l = s.game.i18n,
    t = (k) => l.t(k),
    a = s.inside,
    p = s.player,
    b = q.anchor,
    prefix = "LR-" + String(q.id).padStart(2, "0") + " / ";
  const route = (dx, dy) => {
    const n = Math.round(Math.hypot(dx, dy) / TILE),
      dir = Math.abs(dx) < 8 ? "" : dx < 0 ? t("lrW") : t("lrE");
    return (dir ? dir + " " : "") + n + " " + t("lrUnits");
  };
  if (!b) return prefix + t("lrSearch");
  if (q.room) {
    if (sameDeck(q, a)) return prefix + roomLabel(s, q) + " / " + route(b.x - a.x, 0);
    const door = !a && s.ruins?.find((r) => r.id === q.site);
    if (door)
      return (
        prefix +
        (q.room === "lab" ? "L-07" : "D-12") +
        " / " +
        t("lrEntry") +
        " " +
        route(wrapDelta(p.x, door.doorX, s.planet.width), door.door - p.y) +
        " / " +
        t("lrDeep") +
        " " +
        returnDepth(s.planet, door.doorX, door.door)
      );
    return prefix + roomLabel(s, q);
  }
  if (a) return prefix + t("lrOutside") + " / " + t("lrDeep") + " " + returnDepth(s.planet, b.x, b.y);
  const actor = s.ship.aboard ? s.ship : p,
    dx = wrapDelta(actor.x, b.x, s.planet.width),
    dy = b.y - actor.y;
  return (
    prefix +
    route(dx, dy) +
    " / " +
    t("lrDeep") +
    " " +
    returnDepth(s.planet, b.x, b.y) +
    (Math.abs(dy) >= TILE ? " " + t(dy > 0 ? "lrBelow" : "lrAbove") : "")
  );
}
