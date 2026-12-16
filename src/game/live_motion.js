/** Muestras efímeras para dibujar. No hay aquí escrituras de mundo, sonido,
 * inventario, relojes de simulación ni llamadas al diario de excavación. */
import { clamp, wrapDelta } from "./util.js";
import { TILE } from "./world.js";
import { tileDrop, tileAlAlcance } from "./mining.js";
import { SpriteEVA } from "./eva_model.js";
import { drawTool, drawRayo } from "./tool.js";
import { quarryMark } from "./land_strata.js";

export const EFFECT_TTL = 500;
const number = (v, lo, hi, factor = 1) =>
  Math.round(clamp(Number.isFinite(v) ? v : 0, lo, hi) * factor);
const pct = (v) => number(v, 0, 1, 100);
const smooth = (x) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

/** Vista de la misma maniobra desde las dos cámaras de la estación. */
export function portAttitude(stage, u) {
  return {
    tilt: stage === "hold" ? -0.06 : -0.04 * (1 - smooth(u)),
    gear: smooth((u - 0.52) / 0.35),
    compression: u > 0.995 ? 0.45 : 0,
    rcs: stage === "hold" ? 0.09 : 0.45,
    engine: 0.33 * (1 - u),
    lights: true,
  };
}
export function deckApproach(p) {
  // La nave se ve por la abertura del pórtico de D0; el arco no es un cuerpo físico.
  const u = smooth(p.u),
    far = 1 - u;
  return { x: p.sx - 108 * far, y: -4 - 59 * far, scale: 0.7 - 0.47 * far };
}
export function motionPaused(s) {
  const g = s.game;
  return !!(
    s.paused ||
    s.invOpen ||
    s.mapaAbierto ||
    s.supplyModal ||
    s.erase ||
    s.returning ||
    g.worldVisible === false ||
    g.settings?.active ||
    g.bearingPanel ||
    g.portal?.active ||
    g.crew?.chatDesk?.active ||
    g.crew?.console?.active
  );
}
export function captureMotion(s, base, sh, paused) {
  if (base.kind === "hidden") return null;
  const atPort = ["hold", "capture", "release"].includes(base.yard);
  const ship = atPort ? { ...sh, ...portAttitude(base.yard, base.u) } : sh;
  const left = paused ? 0 : (ship.leftPower ?? ship.engine),
    right = paused ? 0 : (ship.rightPower ?? ship.engine);
  const h = [
    pct(ship.gear),
    pct(ship.hatch),
    pct(ship.ramp),
    pct(ship.compression),
    number(ship.tilt, -0.2, 0.2, 1000),
    pct(left),
    pct(right),
    paused ? 0 : number(ship.rcs, -1, 1, 100),
    number(ship.altitude, 0, 128),
    number(ship.vx, -256, 256),
    pct(ship.pilot),
    ship.lights ? 1 : 0,
  ];
  const a = { h };
  if (base.node !== "field" || base.kind !== "eva" || !s.player.pose) return a;
  const suit = s.player.pose();
  a.e = [
    pct(suit.air),
    pct(suit.fly),
    paused ? 0 : pct(suit.thrust),
    number(suit.rise, -1, 1, 100),
    pct(suit.crouch),
  ];
  const P = s.planet,
    r = s.rayo,
    m = s.minando;
  if (
    !paused &&
    s.ship.free &&
    s.sia?.mode === "broca" &&
    r?.clase === "tile" &&
    r.disparando &&
    r.cerca &&
    m?.clase === "tile" &&
    m.tx === r.tx &&
    m.ty === r.ty &&
    P &&
    tileAlAlcance(P, s.player.x, s.player.y, r.tx, r.ty, s.player.facing)
  ) {
    const tile = P.tileAt(r.tx, r.ty),
      wx = (r.tx + 0.5) * TILE,
      wy = (r.ty + 0.5) * TILE;
    if (tileDrop(tile) && (r.tile == null || r.tile === tile))
      a.d = [
        r.tx,
        r.ty,
        tile,
        Math.min(99, pct(m.progreso)),
        pct(s.swing),
        number(wrapDelta(wx, r.wx ?? wx, P.width), -16, 16),
        number((r.wy ?? wy) - wy, -20, 16),
      ];
  }
  return a;
}
// El directo acepta un esquema pequeño y cerrado. Una pose antigua sin esta extensión sigue siendo dibujable.
const valid = (a, ranges) =>
  Array.isArray(a) &&
  a.length === ranges.length &&
  ranges.every(
    ([lo, hi], i) => Number.isInteger(a[i]) && a[i] >= lo && a[i] <= hi,
  );
const unit = [0, 100],
  hs = [
    unit,
    unit,
    unit,
    unit,
    [-200, 200],
    unit,
    unit,
    [-100, 100],
    [0, 128],
    [-256, 256],
    unit,
    [0, 1],
  ],
  es = [unit, unit, unit, [-100, 100], unit],
  ds = [[0, 4095], [0, 4095], [1, 255], [0, 99], unit, [-16, 16], [-20, 16]];
export function motionOK(a, p) {
  if (a == null) return true;
  return (
    p.kind !== "hidden" &&
    typeof a === "object" &&
    !Array.isArray(a) &&
    Object.keys(a).every((k) => k === "h" || k === "e" || k === "d") &&
    valid(a.h, hs) &&
    (a.e === undefined ||
      (p.kind === "eva" && p.node === "field" && !p.yard && valid(a.e, es))) &&
    (a.d === undefined || (!!a.e && valid(a.d, ds) && !!tileDrop(a.d[2])))
  );
}
export function activeEffects(a) {
  if (!a) return 0;
  return (
    (a.d ? 1 : 0) |
    (a.e?.[2] > 0 ? 2 : 0) |
    (a.h[5] > 0 || a.h[6] > 0 || a.h[7] !== 0 ? 4 : 0)
  );
}
export function hullInk(p, time, scale) {
  const h = p.anim?.h,
    live = p.fresh === true;
  if (!h)
    return {
      livery: p.livery,
      time,
      scale,
      gear: p.sg,
      engine: live ? p.se : 0,
      pilot: p.sp,
      lights: true,
    };
  const leftPower = live ? h[5] / 100 : 0,
    rightPower = live ? h[6] / 100 : 0;
  return {
    livery: p.livery,
    time,
    scale,
    gear: h[0] / 100,
    hatch: h[1] / 100,
    ramp: h[2] / 100,
    compression: h[3] / 100,
    tilt: h[4] / 1000,
    leftPower,
    rightPower,
    engine: (leftPower + rightPower) / 2,
    rcs: live ? h[7] / 100 : 0,
    altitude: h[8],
    vx: h[9],
    pilot: h[10] / 100,
    lights: !!h[11],
  };
}
export function contactInk(p, P) {
  const d = p.fresh && p.anim?.d;
  if (
    !d ||
    p.kind !== "eva" ||
    p.node !== "field" ||
    !P ||
    d[0] >= P.widthTiles ||
    d[1] >= P.heightTiles ||
    !tileAlAlcance(P, p.x, p.y, d[0], d[1], p.facing) ||
    P.tileAt(d[0], d[1]) !== d[2]
  )
    return null;
  // Diferencia respecto a los pies, no dos proyecciones independientes de la costura del planeta.
  return {
    tx: d[0],
    ty: d[1],
    progress: d[3] / 100,
    arm: d[4] / 100,
    dx: wrapDelta(p.x, (d[0] + 0.5) * TILE + d[5], P.width),
    dy: (d[1] + 0.5) * TILE + d[6] - p.y,
  };
}
export function drawFieldPeer(c, p, x, y, s) {
  const e = p.anim?.e,
    d = contactInk(p, s.planet);
  const pose = {
    livery: p.livery,
    time: s.time,
    direction: p.dir,
    phase: p.phase,
    walk: p.walk,
    scale: 0.8,
    air: (e?.[0] || 0) / 100,
    fly: (e?.[1] || 0) / 100,
    thrust: p.fresh ? (e?.[2] || 0) / 100 : 0,
    rise: (e?.[3] || 0) / 100,
    crouch: (e?.[4] || 0) / 100,
    tool: d ? d.arm : null,
  };
  SpriteEVA.draw(c, x, y, pose);
  if (!d) return;
  const grip = SpriteEVA.grip(x, y, pose),
    tip = drawTool(c, grip, p.dir, d.arm, s.time),
    tx = x + d.dx,
    ty = y + d.dy;
  drawRayo(c, tip.x, tip.y, tx, ty, s.time, true, d.progress, true);
  quarryMark(
    c,
    Math.round(tx - TILE / 2),
    Math.round(ty - TILE / 2),
    true,
    d.progress,
    d.tx,
    d.ty,
  );
}
