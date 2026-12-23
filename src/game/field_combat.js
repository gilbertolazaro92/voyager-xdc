import {wakeRobot,huntStep,burstInk,BURST_TIME} from './robot_response.js';
/** Equipo EVA y encuentro del yermo. Tiempo de simulación en segundos; nada depende del reloj de render. */
import { clamp, wrap, wrapDelta, makeRng } from "./util.js";
import { TILE } from "./world.js";
import { assistedHand, footAngle, barrelAngle } from './foot_aim.js';
import { SpriteEVA } from "./eva_model.js";
import { puntaHerramienta } from "./tool.js";
import { P, L, R } from "./land_ink.js";
import { nearSound, suitHitCue } from './sound_events.js';
import { dropParts,readLoot,stepLoot } from "./salvage.js";
import { ENAMEL as C } from "./equipment_ink.js";

// Casco hostil: 30 puntos. El tiro de EVA conserva sus 3 puntos de daño.
export const HULL_POINTS = 30;
export const SHOT_DAMAGE = 3;
export const MAX_HEAT = 8;
export const LOCK_TIME = 2;
// Tope de disparos antes del bloqueo. Es el de serie; el cargador del taller (1.6.0) lo sube.
export function shotLimit(n) {
  return Number.isInteger(n) ? clamp(n, MAX_HEAT, 64) : MAX_HEAT;
}
export const SUIT_BOLT_SPEED = 308;
export const SUIT_BOLT_LIFETIME = 1.16;
export const HOSTILE_BOLT_SPEED = 119;
export const HOSTILE_BOLT_LIFETIME = 1.8;
const RATE = 0.18,
  COOL = 3.2,
  ZONE = 14 * TILE,
  EPS = 1e-8;
const bounded = (n, hi) => (Number.isFinite(n) ? clamp(n, 0, hi) : 0);

// Una sola operación de daño para láser y pulso; la salida sonora sólo observa el resultado.
export function strikeSuit(s,n){
  const p=s.player,sh=p.shield,hp=p.health;
  if(typeof p.takeHit==="function")p.takeHit(n);
  else if(n>0&&!p.aboard&&!(p.returnGrace>0)){
    p.shieldRechargeDelay=4;
    const absorbed=Math.min(Math.max(0,p.shield||0),n);
    p.shield=Math.max(0,(p.shield||0)-absorbed);
    p.health=Math.max(0,(p.health||0)-(n-absorbed));
  }
  const cue=suitHitCue(sh,hp,p);
  if(cue)s.game?.audio?.play?.(cue,cue==='shieldHit'?.86:1);
}

export class ScrewUnit {
  constructor(data, limit) {
    this.mode = data?.mode === "fuego" ? "fuego" : "broca";
    this.cap = shotLimit(limit);
    this.lock = bounded(data?.lock, LOCK_TIME);
    this.heat = this.lock ? this.cap : bounded(data?.heat, this.cap);
    if (!this.lock && this.heat === this.cap) this.lock = LOCK_TIME;
    this.delay = bounded(data?.delay, RATE);
    this.angle = 0;
    this.padAim = null;
    this.flash = 0;
    this.waitRelease = true;
  }
  save() {
    return { v: 1, mode: this.mode, heat: this.heat, lock: this.lock, delay: this.delay };
  }
  // El dibujo de la herramienta conoce tres bandas (frío, caliente, bloqueado) sobre ocho
  // unidades; el cargador sólo cambia cuándo se llega a cada una.
  get appearance() {
    return this.lock > 0 ? MAX_HEAT : Math.min(MAX_HEAT - 0.01, (this.heat * MAX_HEAT) / this.cap);
  }
  // Celdas llenas: mientras enfría, la cuenta atrás; si no, el calor real. El techo es el del cargador.
  get bars() {
    const filled = Math.ceil((this.lock ? (this.cap * this.lock) / LOCK_TIME : this.heat) - EPS);
    return Math.max(0, Math.min(this.lock ? this.cap : this.cap - 1, filled));
  }
  /** El cargador se instala en el taller: sube el techo y deja el calor actual donde estaba. */
  fit(limit) {
    this.cap = shotLimit(limit);
    this.heat = Math.min(this.heat, this.cap);
    return this.cap;
  }
  interrupt() {
    this.waitRelease = true;
    this.flash = 0;
  }
  toggle() {
    this.mode = this.mode === "broca" ? "fuego" : "broca";
    this.interrupt();
    this.padAim = null;
  }
  step(dt, held) {
    this.flash = Math.max(0, this.flash - dt);
    this.delay = Math.max(0, this.delay - dt);
    if (this.lock > 0) {
      this.lock = Math.max(0, this.lock - dt);
      if (this.lock > EPS) return false;
      this.lock = 0;
      this.heat = 0;
    }
    if (!held || this.mode !== "fuego") {
      this.heat = Math.max(0, this.heat - dt * COOL);
      return false;
    }
    if (this.waitRelease || this.delay > EPS) return false;
    this.flash = 0.065;
    this.delay = RATE;
    this.heat = Math.min(this.cap, this.heat + 1);
    if (this.heat >= this.cap - EPS) {
      this.heat = this.cap;
      this.lock = LOCK_TIME;
    }
    return true;
  }
}

/** Tiempo del primer contacto [0..1] con una celda ocupada del mundo cilíndrico, sin perforarla. */
export function firstWall(p, x, y, dx, dy) {
  let tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  if (p.tileAt(tx, ty)) return 0;
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    ax = sx ? TILE / Math.abs(dx) : Infinity,
    ay = sy ? TILE / Math.abs(dy) : Infinity;
  let nx = sx ? ((tx + (sx > 0 ? 1 : 0)) * TILE - x) / dx : Infinity,
    ny = sy ? ((ty + (sy > 0 ? 1 : 0)) * TILE - y) / dy : Infinity;
  while (Math.min(nx, ny) <= 1) {
    const t = Math.min(nx, ny);
    if (nx === ny) {
      if (p.tileAt(tx + sx, ty) || p.tileAt(tx, ty + sy)) return Math.max(0, t);
      tx += sx;
      ty += sy;
      nx += ax;
      ny += ay;
    } else if (nx < ny) {
      tx += sx;
      nx += ax;
    } else {
      ty += sy;
      ny += ay;
    }
    if (p.tileAt(tx, ty)) return Math.max(0, t);
  }
  return Infinity;
}
export function bodyHit(p, x, y, dx, dy, cx, cy, rx, ry) {
  const xx = wrapDelta(cx, x, p.width) / rx,
    yy = (y - cy) / ry,
    vx = dx / rx,
    vy = dy / ry;
  const c = xx * xx + yy * yy - 1;
  if (c <= 0) return 0;
  const a = vx * vx + vy * vy,
    b = xx * vx + yy * vy,
    d = b * b - a * c;
  if (a <= EPS || b >= 0 || d < 0) return Infinity;
  const t = (-b - Math.sqrt(d)) / a;
  return t >= 0 && t <= 1 ? t : Infinity;
}

/** Un único puesto por planeta yermo; la generación sólo lee altura, bioma y primera rampa. */
export function placePost(body, p, ramp) {
  if (body?.kind !== "planeta" || !["scorched", "frozen"].includes(body.type)) return null;
  const rng = makeRng(p.seed ^ 0x534f4e44),
    sign = rng() < 0.5 ? -1 : 1,
    far = Math.min(p.widthTiles * 0.42, 59 + rng() * 17),
    target = wrap(ramp + sign * far * TILE, p.width);
  const biome = body.type === "frozen" ? "ICE_WASTE" : "HOT_WASTE";
  let best = null,
    score = Infinity;
  for (let i = 0; i < p.widthTiles; i++) {
    const x = (i + 0.5) * TILE;
    if (
      Math.abs(wrapDelta(ramp, x, p.width)) < 44 * TILE ||
      Math.abs(wrapDelta(p.spawnX, x, p.width)) < 35 * TILE ||
      p.biomeAt(x) !== biome
    )
      continue;
    let grade = 0;
    for (let n = -3; n <= 3; n++) grade += Math.abs(p.heightMap[wrap(i + n, p.widthTiles)] - p.heightMap[i]);
    const cost = (Math.abs(wrapDelta(target, x, p.width)) / TILE) * 0.48 + grade;
    if (cost < score) {
      score = cost;
      best = x;
    }
  }
  return best === null ? null : new ProbePost(p, best, rng() * 2 * Math.PI);
}
class ProbePost {
  constructor(p, x, phase) {
    this.p = p;
    this.base = x;
    this.phase = phase;
    this.clock = 0;
    this.u = 0;
    this.x = x;
    this.y = p.surfaceAt(x) - 49;
    this.hp = this.maxHP = HULL_POINTS;this.hunt=0;
    this.facing = -1;
    this.blink = 0;
    this.state = "patrulla";
    this.delay = 1.15;
    this.wind = 0;
    this.paid = false;
    this.aimX = 0;
    this.aimY = 0;
  }
  save() {
    return { v: 2, ...(this.hunt?{hunt:this.hunt,u:this.u,y:this.y}:{}),off: this.state === "inactiva", hp: this.hp, paid:this.paid };
  }
  load(data) {
    if(data?.hunt>0&&Number.isFinite(data.u+data.y)){this.hunt=clamp(data.hunt,0,5);this.u=clamp(data.u,-this.p.width/2,this.p.width/2);this.x=wrap(this.base+this.u,this.p.width);this.y=data.y;}
    this.paid = data?.paid===true || (data?.paid===undefined && data?.off===true);
    if (data?.off === true) {
      this.hp = 0;
      this.state = "inactiva";
    } else if (Number.isInteger(data?.hp)) {
      this.hp = data.v === 2 ? clamp(data.hp, 1, HULL_POINTS) : data.hp >= 3 ? HULL_POINTS : clamp(data.hp, 1, 2) * SHOT_DAMAGE;
      this.state = "patrulla";
    }
  }
  inside(player) {
    return (
      Math.abs(wrapDelta(this.base, player.x, this.p.width)) <= ZONE &&
      Math.abs(player.y - this.p.surfaceAt(player.x)) < 118
    );
  }
  atPost(ship, p) {
    return (
      !this.sleeping && this.state === "inactiva" &&
      ship.free &&
      p.onGround &&
      Math.hypot(wrapDelta(this.base, p.x, this.p.width), this.p.surfaceAt(this.base) - p.y) <= 27
    );
  }
  reset() {
    this.hp = this.maxHP = HULL_POINTS;this.hunt=0;
    this.state = "patrulla";
    this.delay = 2;
    this.u = 0;
    this.x = this.base;
    this.y = this.p.surfaceAt(this.base) - 34;
    this.wind = this.blink = 0;
  }
  hit() {
    if (this.state === "inactiva") return false;
    this.hp = Math.max(0, this.hp - SHOT_DAMAGE);
    this.blink = 0.42;
    if (this.hp > 0) return false;
    this.state = "inactiva";
    this.wind = 0;
    return true;
  }
  update(dt, sc, field) {
    if (this.state === "inactiva") return;
    const p = this.p,
      e = sc.player,
      from = wrapDelta(this.base, e.x, p.width),
      free = sc.ship.free;
    if (!free || (!this.hunt && Math.abs(from) > ZONE + 260)) {
      this.state = "patrulla";
      this.wind = 0;
      this.delay = Math.max(0.8, this.delay);
      return;
    }
    const inside = this.inside(e),
      side = from >= this.u ? -1 : 1;
    this.clock += dt;
    const a = this.phase + this.clock;
    const dest = inside
      ? clamp(from + side * (71 + 13 * Math.sin(a * 0.8)), -ZONE + 30, ZONE - 30)
      : Math.sin(a * 0.51) * 72;
    if(huntStep(this,e,dt,field.refuge)){this.u=wrapDelta(this.base,this.x,p.width);}
    else {
    this.u += clamp(dest - this.u, -49 * dt, 49 * dt);
    this.x = wrap(this.base + this.u, p.width);
    const ground = Math.min(p.surfaceAt(this.x - 14), p.surfaceAt(this.x), p.surfaceAt(this.x + 14));
    const altitude = ground - (inside ? 47 : 39) - 14 * Math.sin(a * 1.83) - 6 * Math.sin(a * 0.63);
    this.y = Math.min(ground - 19, this.y + clamp(altitude - this.y, -62 * dt, 62 * dt));
    }
    this.blink = Math.max(0, this.blink - dt);
    this.delay = Math.max(0, this.delay - dt);
    const dx = wrapDelta(this.x, e.x, p.width),
      dy = e.y - e.h * 0.53 - this.y;
    this.facing = inside ? Math.sign(dx) || this.facing : Math.sign(dest - this.u) || this.facing;
    if (!inside) {
      this.state = "patrulla";
      this.wind = 0;
      this.delay = Math.max(0.72, this.delay);
      return;
    }
    if (this.state === "aviso") {
      this.wind -= dt;
      if (this.wind <= EPS) {
        const eyeX = wrap(this.x + this.facing * 4, p.width),
          eyeY = this.y + 1;
        const xx = wrapDelta(eyeX, this.aimX, p.width),
          yy = this.aimY - eyeY,
          n = Math.hypot(xx, yy) || 1;
        field.add(eyeX, eyeY, (xx / n) * HOSTILE_BOLT_SPEED, (yy / n) * HOSTILE_BOLT_SPEED, true, HOSTILE_BOLT_LIFETIME);
        sc.game.audio.tone(278, 0.1, "sine", 0.13,'world','field','robotShot');
        this.state = "patrulla";
        this.delay = 1.4;
      }
      return;
    }
    if (this.delay <= EPS && Math.hypot(dx, dy) < 194 && firstWall(p, this.x, this.y, dx, dy) === Infinity) {
      // Compromete el punto al anunciarlo: el jugador puede esquivar; el pulso no le sigue.
      this.state = "aviso";
      this.wind = 0.83;
      this.aimX = e.x;
      this.aimY = e.y - e.h * 0.53;
      sc.game.audio.tone(768, 0.15, "triangle", 0.13,'world','field','robotAlert');
    }
  }
}

/** Bala hostil celeste; misma pieza dibujada por el combate planetario y la guarnición F0. */
export function drawEnemyBolt(c,x,y) {
  P(c,[[x-4,y],[x,y-3],[x+4,y],[x,y+3]],C.ink);
  P(c,[[x-3,y],[x,y-2],[x+3,y],[x,y+2]],C.signal);
  R(c,x,y,1,1,C.sun);
}

/** Render reutilizable del proyectil de FUEGO de EVA; comparte el mismo arte pixelado en el yermo y F0. */
export function drawSuitBolt(c, x, y, vx, vy) {
  const a = Math.atan2(vy, vx),
    dx = Math.cos(a),
    dy = Math.sin(a),
    at = (d, n) => [x + dx * d - dy * n, y + dy * d + dx * n];
  P(c, [at(-5, 0), at(-2, -2), at(2, -2), at(4, 0), at(1, 2), at(-2, 2)], C.ink);
  P(c, [at(-3, 0), at(0, -1), at(2, -1), at(3, 0), at(1, 1), at(-2, 1)], C.warm);
  L(c, ...at(-1, 0), ...at(2, 0), C.core);
}

export class FieldCombat {
  constructor(p, post) {
    this.p = p;
    this.post = post;
    this.bolts = [];this.bursts=[];
    this.sparks = [];
    this.loot=[];this.robots = []; this.wave=0; this.refuge=null;
  }
  saveVisit(){return {v:2,wave:this.wave,loot:this.loot.map(q=>({...q})),units:this.robots.map(a=>a.save())};}
  restoreVisit(saved,returned){
    this.wave=Number.isSafeInteger(saved?.wave)?clamp(saved.wave,0,1e9):0;
    if(returned&&saved){this.wave++;return;}
    this.loot=readLoot(this.p,saved?.loot);
    const units=Array.isArray(saved?.units)?saved.units.slice(0,32):[];
    for(const a of this.robots)a.load(units.find(q=>q?.id===a.id));
  }
  clear() {
    this.bolts.length = this.sparks.length = this.bursts.length = 0;
  }
  add(x, y, vx, vy, pulse = false, life = SUIT_BOLT_LIFETIME, owner = null) {
    if (!Number.isFinite(x + y + vx + vy + life) || life <= 0) return;
    if (this.bolts.length < 24) this.bolts.push({ x: wrap(x, this.p.width), y, vx, vy, pulse, life, owner:pulse?(owner||this.emitter||this.post):null });
  }
  spark(x, y, pulse) {
    if (!Number.isFinite(x + y)) return;
    if (this.sparks.length >= 18) this.sparks.shift();
    this.sparks.push({ x: wrap(x, this.p.width), y, pulse, life: 0.14 });
  }
  step(dt, s, view = null) {
    const post = this.post,
      e = s.player;
    const safe=!s.ship.free||this.refuge?.(e.x,e.y);
    const targets=post&&!post.sleeping?[post,...this.robots]:this.robots;
    for(const a of targets){
      if(a.state==='inactiva')continue;
      if(safe||this.refuge?.(a.x,a.y)){if(a.calm)a.calm(dt);else {a.wind=0;a.state='patrulla';a.delay=Math.max(.7,a.delay);}continue;}
      this.emitter=a;a.update(dt,s,this,view);
    }
    this.emitter=null;
    if (!s.ship.free) {
      this.clear();
      return;
    }
    for(const b of this.bursts)b.t+=dt;this.bursts=this.bursts.filter(b=>b.t<BURST_TIME);
    for (let i = this.sparks.length - 1; i >= 0; i--)
      if ((this.sparks[i].life -= dt) <= EPS) this.sparks.splice(i, 1);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      if (b.pulse && (safe || !b.owner || b.owner.state === "inactiva" || !b.owner.inside(e))) {
        this.bolts.splice(i, 1);
        continue;
      }
      const span = Math.min(dt, b.life),
        dx = b.vx * span,
        dy = b.vy * span,
        wall = firstWall(this.p, b.x, b.y, dx, dy);
      let target=null, actor=Infinity;
      if(b.pulse)actor=bodyHit(this.p,b.x,b.y,dx,dy,e.x,e.y-e.h*.5,e.w*.52,e.h*.5);
      else for(const a of targets){
        if(a.state==='inactiva')continue;
        const hit=bodyHit(this.p,b.x,b.y,dx,dy,a.x,a.y,a.rx||13,a.ry||8);
        if(hit<actor){actor=hit;target=a;}
      }
      const t = Math.min(wall, actor);
      if (t <= 1) {
        this.spark(b.x + dx * t, b.y + dy * t, b.pulse);
        if (actor < wall) {
          if (b.pulse) {
            strikeSuit(s,18);
          } else if (target.hit()) {
            this.bursts.push({x:target.x,y:target.y,t:0});if(this.bursts.length>24)this.bursts.shift();nearSound(s,'robotBurst',target.x,target.y,.85,410);
            dropParts(this,target);
            s.hud.toast(s.game.i18n.t(target.id?"patrolOff":"probeOff"), "#bdd4be", 2);
          } else {if(!(target.hunt>0))nearSound(s,'pursuitServo',target.x,target.y,.56,370);wakeRobot(target);s.game.audio.tone(530,0.07,'triangle',.12,'world','field','robotAlert');}
        } else nearSound(s,'wall',b.x+dx*t,b.y+dy*t,.88,285);
        this.bolts.splice(i, 1);
        continue;
      }
      b.x = wrap(b.x + dx, this.p.width);
      b.y += dy;
      b.life -= span;
      if (b.life <= EPS) this.bolts.splice(i, 1);
    }
    stepLoot(this,s,dt,firstWall);
  }
  shoot(s, hand, tip, angle) {
    const p = this.p,
      x = hand.x,
      y = hand.y,
      dx = wrapDelta(x, tip.x, p.width),
      dy = tip.y - y;
    const contact = firstWall(p, x, y, dx, dy);
    if (contact <= 1) {
      this.spark(x + dx * contact, y + dy * contact, false);
      nearSound(s,'wall',x+dx*contact,y+dy*contact,.83,285);
      return;
    }
    this.add(tip.x, tip.y, SUIT_BOLT_SPEED * Math.cos(angle) * s.player.facing, SUIT_BOLT_SPEED * Math.sin(angle));
  }
  draw(c, cx, cy) {
    for (const b of this.bolts) {
      const x = Math.round(wrapDelta(cx, b.x, this.p.width)),
        y = Math.round(b.y - cy);
      if (b.pulse) drawEnemyBolt(c,x,y);
      else drawSuitBolt(c, x, y, b.vx, b.vy);
    }
    for(const b of this.bursts)burstInk(c,wrapDelta(cx,b.x,this.p.width),b.y-cy,b.t);
    for (const h of this.sparks) {
      const x = Math.round(wrapDelta(cx, h.x, this.p.width)),
        y = Math.round(h.y - cy),
        r = Math.round(2 + 4 * (1 - h.life / 0.14));
      const col = h.pulse ? C.signal : C.amber;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        L(c, x + u * r, y + v * r, x + u * (r + 1), y + v * (r + 1), col);
      if (h.life > 0.07) R(c, x - 1, y - 1, 3, 2, C.core);
    }
  }
}

/** Se toma la misma pose y el mismo redondeo de pantalla que en drawTool. */
export function aimFire(s, c, view=null) {
  const e = s.player,
    u = s.sia,
    p = s.planet,
    r = s.game.renderer,
    f0 = e.facing;
  const grip = () => SpriteEVA.grip(e.screenX(s.cam.x), e.y - s.cam.y, e.pose(s.swing));
  let g = grip(),
    dx = e.facing,
    dy = 0;
  if (c.usingPad) {
    const a = c.pad()?.axes || [],
      n = Math.hypot(a[2] || 0, a[3] || 0);
    if (n > 0.22) u.padAim = [a[2] / n, a[3] / n];
    if (u.padAim) [dx, dy] = u.padAim;
  } else {
    u.padAim = null;
    const a = c.aim();
    if (a) {
      const point = typeof s.pointerForWorld === "function"
        ? s.pointerForWorld(a)
        : { x: (a.x * r.worldW) / r.width, y: (a.y * r.worldH) / r.height };
      const x = point.x, y = point.y;
      dx = x - e.screenX(s.cam.x);
      if (Math.abs(dx) > 0.8) e.facing = Math.sign(dx);
      g = grip();
      dx = (x - g.x) * e.facing < 0 ? 0 : x - g.x;
      dy = y - g.y;
    }
  }
  if (Math.abs(dx) > 0.001) e.facing = Math.sign(dx);
  if (e.facing !== f0) g = grip();
  let raw = Math.atan2(dy, Math.abs(dx));
  const hand={x:wrap(s.cam.x+g.x,p.width), y:s.cam.y+g.y};
  if (s.game.worldVisible && assistedHand(c) && s.field && !s.field.refuge?.(e.x,e.y)) {
    const f=s.field, hosts=f.post ? [f.post,...f.robots] : f.robots;
    const v=view || {x:s.cam.x,y:s.cam.y,w:r.worldW,h:r.worldH};
    raw=footAngle(raw,e.facing,hand.x,hand.y,hosts,(x,xx)=>wrapDelta(x,xx,p.width),(a,vx,vy)=>{
      const sx=wrapDelta(v.x,a.x,p.width), sy=a.y-v.y;
      return sx>=0 && sx<v.w && sy>=0 && sy<v.h && !f.refuge?.(a.x,a.y) && firstWall(p,hand.x,hand.y,vx,vy)===Infinity;
    });
  }
  u.angle = barrelAngle(raw);
  const tip = puntaHerramienta(g, e.facing, s.swing, u);
  return {
    hand,
    tip: { x: wrap(s.cam.x + tip.x, p.width), y: s.cam.y + tip.y },
  };
}
