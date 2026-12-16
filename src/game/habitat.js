/** Un único contenedor fundado por mundo. El inventario no reserva ni retira nada durante el replanteo. */
import { roomNote } from './field_notes.js';
import { logBearing,LOG_X } from './ice_beacon.js';
import { WRECK_ROOMS, useWreckDoor } from "./orbital_wreck.js";
import { VESTIGES, reservedSurface } from "./vestige_sites.js";
import { currentRuin, openBox, PERSONAL } from "./vestige_chest.js";
import { clamp, wrap, wrapDelta } from "./util.js";
import { TILE, IOLITE } from "./world.js";
export const FEET = [-41, -25, 25, 42];
export const HATCH = -56;
export const STRUCTURE_TIME = 3.1;
// La zapata dibujada ocupa de x-4 a x+5, no el borde de la columna vecina.
const footLevel = (p, x) => Math.min(p.surfaceAt(x - 4), p.surfaceAt(x), p.surfaceAt(x + 5));
export function plaqueName(s) {
  return String(s ?? "")
    .normalize("NFC")
    .toUpperCase()
    .replace(/[^A-ZÁÉÍÓÚÜÑ0-9 .\-]/g, "")
    .trim()
    .replace(/ +/g, " ")
    .slice(0, 18);
}
export function footprint(s, rawX) {
  const p = s.planet,
    x = wrap(Math.round(rawX), p.width),
    heights = [];
  for (let i = -64; i <= 54; i += 4) heights.push(p.surfaceAt(x + i));
  const y = Math.min(...heights) - 7,
    feet = FEET.map((d) => footLevel(p, x + d)),
    door = s.player.groundAt(x + HATCH),
    gap = (point) => Math.abs(wrapDelta(point, x, p.width));
  let why = "";
  if (s.hab || (s.game?.crew?.active && s.game.crew.fleet.site(s)?.mode!=="free")) why = "habExists";
  else if (!s.ship.free || !s.player.onGround || Math.abs(s.player.y - s.player.groundAt(s.player.x)) > 2)
    why = "habSurface";
  else if (gap(s.ship.x) < 160) why = "habShip";
  else if (gap(s.player.x) < 64) why = "habBoots";
  else if (
    s.site &&
    (gap(s.site.x) < 177 ||
      (wrapDelta(s.site.habX, x, p.width) > -69 && wrapDelta(s.site.habX, x, p.width) < 275) ||
      gap((s.site.ore.tx + 0.5) * TILE) < 74)
  )
    why = "habSite";
  else if (reservedSurface(p,x,68)) why = "vBlocked";
  else if (s.post && gap(s.post.base) < 95) why = "habSite";
  else if (Math.max(...heights) - (y + 7) > 32 || Math.max(...feet) - y > 38 || door - y > 32)
    why = "habSlope";
  else if (
    Math.abs(p.surfaceAt(x - 76) - door) > 16 ||
    p.plants.some((a) => !a.talado && Math.abs(wrapDelta(x + HATCH, a.x, p.width)) < 17)
  )
    why = "habEntry";
  else if (FEET.some((d) => !p.tileAtPx(x + d, p.surfaceAt(x + d) + TILE + 1))) why = "habFoot";
  else if (p.trees.some((t) => !t.talado && gap(t.x) < 70)) why = "habTree";
  else if ((s.veins || []).some((q) => gap(q.x) < 66 && p.tileAt(q.tx, q.ty) === IOLITE)) why = "habVein";
  return { x, y, feet, door, why };
}
export function buildRange(s) {
  return Math.max(76, Math.min(174, s.game.renderer.worldW * 0.41));
}
export function previewX(s, delta) {
  const d = s.supplyModal;
  if (d?.kind !== "plan") return;
  d.offset = clamp(d.offset + delta, -buildRange(s), buildRange(s));
  d.plan = footprint(s, s.player.x + d.offset);
}
export function beginPlan(s, i) {
  const a = s.inventario.slots[i];
  if(s.game?.crew?.active&&s.game.crew.fleet.site(s)?.mode!=="free")return false;
  if (!a || a.id !== "habkit" || a.fav || !s.ship.free || s.yard || s.inside || s.hab || !s.player.onGround)
    return false;
  s.supplyModal = { kind: "plan", slot: i, offset: s.player.facing * Math.min(93, buildRange(s)), rects: [] };
  previewX(s, 0);
  return true;
}
export function found(s) {
  const d = s.supplyModal;
  if (d?.kind !== "plan" || s.yard || s.inside) return false;
  previewX(s, 0);
  const a = s.inventario.slots[d.slot],
    p = d.plan;
  if (p.why || !a || a.id!=="habkit" || a.fav) return false;
  const h = {
    v: 1,
    seed: s.sistema.seed,
    body: s.cuerpo.id,
    x: p.x,
    y: p.y,
    feet: [...p.feet],
    door: p.door,
    t: 0,
    name: "",
  };
  if(s.game?.crew?.active)return s.game.crew.fleet.create(s,d.slot,h);
  if(!s.inventario.removeAt(d.slot,'habkit',1))return false;
  s.hab=h;s.planet.habitation=s.hab;
  return true;
}
export function restoreHab(s, h) {
  const p = s.planet;
  if (
    !h ||
    h.v !== 1 ||
    h.seed !== s.sistema.seed ||
    h.body !== s.cuerpo.id ||
    !Number.isFinite(h.x) ||
    !Number.isFinite(h.y) ||
    h.x < 0 ||
    h.x >= p.width ||
    h.y < 0 ||
    h.y >= p.height ||
    !Array.isArray(h.feet) ||
    h.feet.length !== 4 ||
    !h.feet.every((v) => Number.isFinite(v) && Math.abs(v - h.y) <= 52) ||
    !Number.isFinite(h.door) ||
    Math.abs(h.door - h.y) > 52
  )
    return null;
  return {
    v: 1,
    seed: h.seed,
    body: h.body,
    x: h.x,
    y: h.y,
    feet: [...h.feet],
    door: h.door,
    t: Number.isFinite(h.t) ? clamp(h.t, 0, 1) : 1,
    name: plaqueName(h.name),
  };
}
export function buriedFoot(s, tx, ty) {
  const b = s.hab,
    p = s.planet;
  if (!b || Math.abs(wrapDelta(b.x, (tx + 0.5) * TILE, p.width)) > 73) return false;
  return ty * TILE >= b.y - 3 && ty * TILE <= Math.max(b.door, ...b.feet) + TILE;
}
export function atHab(s) {
  const b = s.hab,
    p = s.player;
  return (
    !!b &&
    b.t >= 1 &&
    s.ship.free &&
    p.onGround &&
    Math.abs(wrapDelta(b.x + HATCH, p.x, s.planet.width)) < 25 &&
    (Math.abs(p.y-b.door)<25 || b.claim && p.y>b.door && Math.abs(p.y-p.groundAt(b.x+HATCH))<2)
  );
}
export const ROOMS = {
  ...VESTIGES,
  ...WRECK_ROOMS,
  lock: {
    width: 266,
    items: [
      ["ground", 36],
      ["bunk", 229],
    ],
  },
  bunk: {
    width: 340,
    items: [
      ["lock", 36],
      PERSONAL,
      ["plate", 247],
    ],
  },
};
export function enterHab(s,ruin=null) {
  s.inside = { ...(ruin?{site:ruin.id}:{}), room: ruin?ruin.kind:"lock", x: 42, dir: 1, phase: 0, walk: 0, flash: 0.18 };
  s.field.clear();
  s.hud.toolRect=null;s.sia.padAim=null;
  s.sia.interrupt();
  s.drillRun = s.minando = s.rayo = null;
  s.swing = 0;
}
export function insideNear(a,s=null) {
  if(s && Math.abs(a.x-LOG_X)<=19){
    if(logBearing(s))return 'iceLog'; // Acceso y parte históricos, también si no hay una red de rastros.
    if(roomNote(s))return 'trailLog';
  }
  return ROOMS[a.room].items.find((q) => Math.abs(q[1] - a.x) <= 25)?.[0] || null;
}
export function exitHab(s) {
  const q = currentRuin(s);
  s.inside = null;
  if(q){
    // El umbral de la galería NO es la superficie de la columna. Reiniciar la caída a esa profundidad.
    const p=s.player;p.x=q.doorX;p.y=p.fallStartY=q.door;p.vx=p.vy=p.power=p.land=p.prep=p.buffer=0;p.onGround=true;p.evaScale=1;
  }else s.player.putOnSurface(wrap(s.hab.x + HATCH, s.planet.width));
  s.player.facing = -1;
  s.cam.x = wrap(s.player.x - s.game.renderer.worldW / 2, s.planet.width);
  s.cam.y = s.player.y - 20 - s.game.renderer.worldH / 2;
  s.horizonY = null;
  s.game.touch.yardKeys = s.game.touch.yardButtons = null;
  s.sia.interrupt();
  s.consoleHeld = true;
}
export function walkHab(s, dt, move, action) {
  const a = s.inside,
    was = a.x;
  a.flash = Math.max(0, a.flash - dt);
  a.x = clamp(a.x + move * 100 * (s.player.walkFactor||1) * dt, 14, ROOMS[a.room].width - 14);
  const d = a.x - was;
  a.phase += Math.abs(d) * 0.27;
  if (Math.abs(d) > 0.01) a.dir = Math.sign(d);
  a.walk += (Math.min(1, Math.abs(d) / (dt * 85)) - a.walk) * Math.min(1, dt * 14);
  const n = insideNear(a,s);
  if (action && n && a.flash <= 0) {
    if (a.orbital && n !== "box0") return useWreckDoor(s,n);
    if(n==='iceLog'||n==='trailLog'){const q=roomNote(s);if(q)q.read=true;s.supplyModal={kind:n,rects:[]};return true;}
    if (n === "ground") exitHab(s);
    else if (n==='locker'||n.startsWith('box')) return openBox(s,n);
    else if (n === "plate") {
      if(s.game.crew?.active&&!s.game.crew.fleet.ownerAccess(s))return false;
      s.supplyModal = { kind: "name", text: s.hab.name || "", cursor: 0, rects: [] };
    } else {
      a.room = n;
      a.x = n === "lock" ? 229 : 36;
      a.walk = 0;
      a.flash = 0.24;
    }
    return true;
  }
  return false;
}
