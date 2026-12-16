/** Vigilancia de interiores. La marca del suelo queda fija al armarse. Una sala, un reloj, ningún proyectil exterior. */
import { METALS, enemyMetals, lootText } from "./metal_loot.js";
import { clamp } from "./util.js";
import { SENTRY_REACH } from "./patrol.js";
import { assistedHand, footAngle, barrelAngle } from './foot_aim.js';
import { SpriteEVA } from "./eva_model.js";
import { puntaHerramienta } from "./tool.js";
import { SHOT_DAMAGE, strikeSuit } from "./field_combat.js";

export const WATCH = {
  lab: {
    key: "wSurveyor",
    max: 24,
    scrap: 2,
    mount: 202,
    slide: 31,
    y: -42,
    cone: 78,
    radius: 16,
    wind: 0.5,
    rest: 0.7,
    slew: 73,
    hit: 18,
    eye: "rail",
  },
  dome: {
    key: "wLimpet",
    max: 24,
    scrap: 2,
    mount: 194,
    slide: 0,
    y: -25,
    cone: 68,
    radius: 23,
    wind: 0.55,
    rest: 0.85,
    hit: 23,
    eye: "rib",
  },
  loom: {
    key: "wSpindle",
    max: 30,
    scrap: 3,
    mount: 211,
    slide: 41,
    y: -42,
    cone: 88,
    radius: 19,
    wind: 0.45,
    rest: 0.65,
    slew: 84,
    hit: 21,
    eye: "rail",
  },
  spool: {
    key: "wKeeper",
    max: 30,
    scrap: 3,
    mount: 203,
    slide: 0,
    y: -28,
    cone: 89,
    radius: 22,
    wind: 0.5,
    rest: 0.75,
    hit: 24,
    eye: "rib",
  },
};
const DROP_OFFSET = 22;
export const DROP_TIME = 0.36;
export function newWatch(kind, hp, drop, pose, answer) {
  const d = WATCH[kind],
    g = { kind, hp: Number.isFinite(hp) ? clamp(Math.round(hp), 0, d.max) : d.max };
  if(answer==='denied'||answer==='cleared')g.answer=answer;
  if(pose&&Number.isFinite(pose.x+pose.y)){g.pose={x:clamp(pose.x,32,336),y:clamp(pose.y,-47,-14)};}
  // Sin registro de restos no hay pago retroactivo para custodios inactivos en ediciones anteriores.
  if (
    hp === 0 &&
    Number.isSafeInteger(drop?.n) &&
    drop.n >= 0 &&
    METALS.every(id => drop[id] === undefined || drop[id] === 1) &&
    (drop.n > 0 || METALS.some(id => drop[id] === 1)) &&
    drop.n <= d.scrap * 3 &&
    Number.isSafeInteger(drop.x) &&
    (Math.abs(drop.x - (d.mount + DROP_OFFSET)) <= d.slide || (g.pose && Math.abs(drop.x - (g.pose.x+DROP_OFFSET))<=1))
  )
    g.drop = { x: drop.x, n: drop.n, ...Object.fromEntries(METALS.filter(id => drop[id] === 1).map(id => [id, 1])) };
  return g;
}
function shedParts(g, z, x, times = 1) {
  // Sólo en la transición del último impacto. Ni el dibujo ni volver a entrar pueden crear piezas.
  // 1.6.6 · Acertar la contraseña paga el triple de chatarra: el custodio se
  // rinde, no se pelea, y el atajo tiene que compensar. Sin minerales nuevos.
  g.drop = { x: Math.round(x) + DROP_OFFSET, n: WATCH[g.kind].scrap * times, ...enemyMetals() };
  z.fall = DROP_TIME;
}
export function breakWatch(s,g,z,b,dialogue=false){if(z.burst&&z.burst.t===0)return;g.hp=0;z.burst={x:b.x,y:b.y,t:0};shedParts(g,z,b.x,dialogue?3:1);z.bolts.length=0;z.pulse=null;z.mode='off';s.game.audio.play('robotBurst',.82,0,1,dialogue);}
function gatherParts(s, g, z, dt) {
  const q = g.drop;
  if (!q) return;
  z.fall = Math.max(0, (z.fall || 0) - dt);
  if (z.fall > 0 || s.player.health <= 0 || Math.abs(s.inside.x - q.x) > 13) return;
  const got = {};
  for (const id of ["scrap", ...METALS]) {
    const key = id === "scrap" ? "n" : id;
    if (!q[key]) continue;
    const n = s.inventario.add(id, q[key], true);
    if (!n) continue;
    got[id] = n;
    q[key] -= n;
    if (key !== "n" && !q[key]) delete q[key];
  }
  if (!Object.keys(got).length) return;
  if (!q.n && !METALS.some(id => q[id])) delete g.drop;
  z.gathered = lootText(got, s.game.i18n);
  z.receipt = 1.45;
  s.game.audio.play("receive", 0.65);
}
export function guardOf(s) {
  const a = s.inside;
  if (!a || a.moor) return null;
  if (a.orbital) return a.orbital === s.wreck?.id ? s.wreck.guards[a.room] || null : null;
  return a.site ? s.ruins?.find((q) => q.id === a.site && q.kind === a.room)?.guard || null : null;
}
export function roomFrame(s, w, h, W) {
  const sc = clamp(s.game.renderer.height / 185, 0.95, 1.5),
    vw = w / sc,
    vh = h / sc;
  return {
    sc,
    view: vw,
    origin: Math.round(W < vw - 22 ? (W - vw) / 2 : clamp(s.inside.x - vw * 0.47, -10, W - vw + 10)),
    floor: Math.round(Math.min(vh - 22, vh * 0.73 + 5)),
  };
}
export function runtime(a, kind) {
  return a.watch?.kind === kind
    ? a.watch
    : (a.watch = {
        kind,
        t: 0,
        x: WATCH[kind].mount,
        facing: -1,
        mode: "scan",
        left: 0,
        mark: 0,
        glow: 0,
        stung: 0,
        flash: 0,
        hitSuit: false,
        pulse: null,
        shot: null,
        bolts: [],
      });
}
export function watchShape(g, z) {
  const d = WATCH[g.kind],
    t = z?.t || 0,
    rail = d.eye === "rail";
  const x = !g.hp && g.drop ? g.drop.x - DROP_OFFSET : (g.pose?.x ?? z?.x ?? d.mount),
    y = g.hp > 0 ? (g.pose?.y ?? d.y + (rail ? 2 * Math.cos(t * 1.55) : 0)) : rail ? -14 : -12;
  return {
    x,
    y,
    rx: rail ? 16 : 18,
    ry: rail ? 14 : 17,
    scan: x + (rail ? d.cone * Math.sin(t * 1.48) : 0),
    span: rail ? 22 : d.cone,
  };
}
export function deckPose(s) {
  const a = s.inside;
  return {
    livery:s.player?.livery,
    time: s.time,
    phase: a.phase,
    walk: a.walk,
    direction: a.dir,
    scale: 0.74,
    lamp: a.site || a.orbital ? !!s.lampOn : null,
    tool: s.sia.mode === "fuego" ? 0 : null,
  };
}
// Segmento / elipse sin usar la envoltura cilíndrica del planeta: una pared no conecta los extremos de la sala.
function impact(x, y, dx, dy, b) {
  const X = (x - b.x) / b.rx,
    Y = (y - b.y) / b.ry,
    U = dx / b.rx,
    V = dy / b.ry,
    A = U * U + V * V,
    B = X * U + Y * V,
    C = X * X + Y * Y - 1;
  if (C <= 0) return 0;
  const D = B * B - A * C;
  if (A < 1e-11 || B >= 0 || D < 0) return Infinity;
  const t = (-B - Math.sqrt(D)) / A;
  return t >= 0 && t <= 1 ? t : Infinity;
}
function sight(s, c, b, guard, frame, w, h) {
  const a = s.inside,
    u = s.sia,
    r = s.game.renderer;
  let dx = a.dir,
    dy = 0;
  const pt = c.aim();
  if (c.usingPad) {
    const ax = c.pad()?.axes || [];
    if (Math.hypot(ax[2] || 0, ax[3] || 0) > 0.22) u.padAim = [ax[2], ax[3]];
    if (u.padAim) [dx, dy] = u.padAim;
  } else u.padAim = null;
  const pointer =
    !c.usingPad && pt && (s.game.mouse?.down || s.game.touch.aim?.down || c.sampler.mode === "mouse");
  // El disparo direccional histórico de teclado sigue igual. Tacto y mando nunca fijan un guardián al frente.
  const useAssist = !c.usingPad && c.sampler?.mode!=='touch' && !pointer && !u.padAim && Math.sign(b.x-a.x)===a.dir;
  const tx = pointer ? (pt.x * w) / r.width / frame.sc + frame.origin : useAssist ? b.x : null,
    ty = pointer ? (pt.y * h) / r.height / frame.sc - frame.floor : useAssist ? b.y : null;
  if (tx !== null) dx = tx - a.x;
  if (Math.abs(dx) > 0.01) a.dir = Math.sign(dx);
  const hand = SpriteEVA.grip(Math.round(a.x), 0, deckPose(s));
  if (tx !== null) {
    dx = Math.max(0, (tx - hand.x) * a.dir);
    dy = ty - hand.y;
  }
  let raw=Math.atan2(dy, Math.abs(dx));
  if (guard.hp>0 && assistedHand(c)) {
    // Esta sala no envuelve a izquierda/derecha. Sólo existe línea de tiro dentro del mismo interior abierto.
    raw=footAngle(raw,a.dir,hand.x,hand.y,[{x:b.x,y:b.y,hp:guard.hp}],(x,xx)=>xx-x,
      t=>t.x>=frame.origin && t.x<frame.origin+frame.view && t.y+frame.floor>=0 && (t.y+frame.floor)*frame.sc<h);
  }
  u.angle=barrelAngle(raw);
  return { hand, tip: puntaHerramienta(hand, a.dir, 0, u) };
}
const EPS = 1e-7,
  TARGET_Y = -22,
  PULSE_SPEED = 420;

// A cubierto mientras se pueda cruzar una puerta real; un lateral vacío o un cofre no son refugios.
const DOORS = new Set(["ground", "collar", "loom", "spool"]);
function atThreshold(a, room) {
  return room.items.some(([id, x]) => DOORS.has(id) && Math.abs(a.x - x) <= 25);
}
function cancelAim(z) {
  if (z.mode === "wind") {
    z.mode = "scan";
    z.left = 0;
  }
  z.pulse = null;
  z.stung = z.flash = 0;
  z.hitSuit = false;
}
function inSight(a, b, g, fr, h) {
  const radius = SENTRY_REACH[WATCH[g.kind].eye === "rail" ? "drone" : "wheel"];
  // El mismo encuadre que el dibujo, también en el zoom estrecho. No iniciar un aviso fuera de pantalla.
  return (
    b.x >= fr.origin + 8 &&
    b.x < fr.origin + fr.view - 8 &&
    b.y + fr.floor >= 2 &&
    b.y + fr.floor < h / fr.sc - 2 &&
    Math.hypot(a.x - b.x, TARGET_Y - b.y) <= radius
  );
}
function firePulse(z, b, d) {
  const side = Math.sign(z.mark - b.x) || z.facing,
    fromX = b.x + side * (d.eye === "rail" ? 12 : 5),
    fromY = b.y + 2;
  z.pulse = {
    fromX,
    fromY,
    toX: z.mark,
    toY: TARGET_Y,
    x: fromX,
    y: fromY,
    t: 0,
    span: Math.max(0.1, Math.hypot(z.mark - fromX, TARGET_Y - fromY) / PULSE_SPEED),
  };
  z.flash = 0.1;
  z.mode = "rest";
  z.left = d.rest;
}
function advancePulse(s, z, d, dt) {
  const p = z.pulse;
  if (!p) return;
  p.t += dt;
  const k = Math.min(1, p.t / p.span);
  p.x = p.fromX + (p.toX - p.fromX) * k;
  p.y = p.fromY + (p.toY - p.fromY) * k;
  if (p.t + EPS < p.span) return;
  // La descarga ocurre al llegar a la marca anunciada. No te persigue ni hiere al cruzar otro tramo de la sala.
  z.hitSuit = Math.abs(s.inside.x - p.toX) <= d.radius;
  z.stung = 0.19;
  z.pulse = null;
  if (z.hitSuit) strikeSuit(s, d.hit);
}
function attack(s, z, a, g, b, room, fr, h, dt) {
  const d = WATCH[g.kind],
    clear = !atThreshold(a, room);
  if (z.mode === "rest" && (z.left = Math.max(0, z.left - dt)) < EPS) {
    z.left = 0;
    z.mode = "scan";
  }
  if(g.pose && clear){const rail=d.eye==='rail',target=rail?clamp(a.x,d.mount-d.slide,d.mount+d.slide):clamp(a.x+Math.sign(b.x-a.x)*29,34,room.width-40);g.pose.y+=clamp((rail?d.y:-16)-g.pose.y,-48*dt,48*dt);g.pose.x+=clamp(target-g.pose.x,-(rail?d.slew:45)*dt,(rail?d.slew:45)*dt);b.x=z.x=g.pose.x;b.y=g.pose.y;}
  else if (!g.pose && d.slide && z.mode !== "wind") {
    // Desplazamiento físico continuo en el riel; no teletransportar ni extrapolar al jugador.
    const follow = clear && Math.abs(a.x - b.x) <= SENTRY_REACH.drone;
    const dest = follow
      ? clamp(a.x, d.mount - d.slide, d.mount + d.slide)
      : d.mount + d.slide * Math.sin(z.t * 1.45);
    z.x += clamp(dest - z.x, -d.slew * dt, d.slew * dt);
    b.x = z.x;
  }
  if (!clear || !inSight(a, b, g, fr, h)) {
    cancelAim(z);
    return;
  }
  advancePulse(s, z, d, dt);
  z.facing = Math.sign((z.mode === "wind" ? z.mark : a.x) - b.x) || z.facing;
  if (z.mode === "scan") {
    // Igual que en superficie: primer paso con visión, de frente o de espaldas. El barrido es sólo la animación en reposo.
    z.mode = "wind";
    z.left = d.wind;
    z.mark = a.x;
    z.stung = 0;
    z.hitSuit = false;
    s.game.audio.tone(d.eye === "rail" ? 702 : 483, 0.095, "triangle", 0.12, "world", "field", "robotAlert");
  } else if (z.mode === "wind" && (z.left -= dt) <= EPS) {
    firePulse(z, b, d);
    s.game.audio.tone(d.eye === "rib" ? 171 : 281, 0.082, "triangle", 0.16, "world", "field", "robotShot");
  }
}
export function stepWatch(s, c, dt, room) {
  const W = room.width;
  const g = guardOf(s),
    a = s.inside;
  if (!g) return;
  const z = runtime(a, g.kind),
    u = s.sia,
    r = s.game.renderer;
  const { w, h } = r.worldSizeAt(s.escalaMundo()),
    fr = roomFrame(s, w, h, W);
  if (!s.game.worldVisible) {
    cancelAim(z);
    z.bolts.length = 0;
    u.interrupt();
    return;
  }
  if(z.burst)z.burst.t+=dt;
  z.t += dt;
  z.glow = Math.max(0, z.glow - dt);
  z.receipt = Math.max(0, (z.receipt || 0) - dt);
  z.stung = Math.max(0, z.stung - dt);
  z.flash = Math.max(0, z.flash - dt);
  if (z.shot && (z.shot.life -= dt) <= 0) z.shot = null;
  const b = watchShape(g, z),
    wasHot = u.lock > 0;
  const changed = c.modePressed(s.hud.toolRect);
  if (changed) {
    u.toggle();
    s.game.audio.play("toolReady", 0.55);
  }
  const held = c.shotHeld(),
    armed = u.mode === "fuego";
  if (!held) u.waitRelease = false;
  const aim = armed ? sight(s, c, b, g, fr, w, h) : null;
  if (u.step(dt, !!(armed && held && !changed && !u.waitRelease)) && aim) {
    const { tip, hand } = aim,
      born = {
        x: tip.x,
        y: tip.y,
        vx: 345 * a.dir * Math.cos(u.angle),
        vy: 345 * Math.sin(u.angle),
        life: 1.3,
      };
    // Apoyar el cañón contra el guardián cuenta también, sin hacerlo atravesar la boca del arma.
    if (g.hp && impact(hand.x, hand.y, tip.x - hand.x, tip.y - hand.y, b) <= 1) {
      born.x = hand.x;
      born.y = hand.y;
    }
    z.bolts.push(born);
    s.game.audio.tone(318, 0.046, "triangle", 0.14, "world", "field", "toolShot");
  }
  if (wasHot && !u.lock) s.game.audio.play("toolReady", 0.66);
  for (let i = z.bolts.length - 1; i >= 0; i--) {
    const p = z.bolts[i],
      dx = p.vx * dt,
      dy = p.vy * dt;
    const k = g.hp ? impact(p.x, p.y, dx, dy, b) : Infinity;
    if (k <= 1) {
      g.hp = Math.max(0, g.hp - SHOT_DAMAGE);
      z.glow = 0.13;
      z.shot = { x: p.x + k * dx, y: p.y + k * dy, life: 0.18 };
      z.bolts.splice(i, 1);
      if(g.hp){if(!g.pose){g.pose={x:b.x,y:b.y};s.game.audio.play('pursuitServo',.52);}s.game.audio.play("wall",.62); }
      if (!g.hp) {
        breakWatch(s,g,z,b);
        z.mode = "off";
        z.stung = 0;break;
      }
      continue;
    }
    p.x += dx;
    p.y += dy;
    p.life -= dt;
    if (p.x < 6 || p.x > W - 6 || p.y > 0 || p.y < -120 || p.life <= 0) z.bolts.splice(i, 1);
  }
  if (!g.hp) {
    if (g.drop) z.x = g.drop.x - DROP_OFFSET;
    gatherParts(s, g, z, dt);
    cancelAim(z);
    z.mode = "off";
    return;
  }
  attack(s, z, a, g, b, room, fr, h, dt);
}
