/** EVA–01. Cinemática de Perilunio, integrada una sola vez por paso fijo de Voyager. */
import { suitStats } from "./eva_upgrades.js";
import { surfaceGravity } from './orbital_climate.js';
import { BootTrail } from "./boot_trail.js";
import { Inventory } from "./inventory.js";
import { TILE } from "./world.js";
import { readMedium, paceIn, swimVertical, strokeRate } from './liquid_suit.js';
import { stepScorch, readScorch } from './scorch.js';
import { drawWetSuit } from './liquid_suit_art.js';
import { SpriteEVA } from "./eva_model.js";
import { wrap, wrapDelta, clamp, approach } from "./util.js";
import { MODEL_SCALE, moveSuit, occupied, surfaceSpan, unit, finite } from "./actor_terrain.js";
import { ActorFX } from "./actor_fx.js";

// Conversión de la cadencia lunar al tamaño de los planetas. La distancia de una zancada no depende del tiempo.
const S = MODEL_SCALE,
  RATE = 1.6,
  PACE = 35.2 * S * RATE,
  G = 1.62 * 32 * S * RATE * RATE,
  ENGINE = 144 * S * RATE * RATE;
const MEMORY = [
  "x",
  "y",
  "vx",
  "vy",
  "facing",
  "jetFuel",
  "health",
  "shield",
  "shieldRechargeDelay",
  "fallStartY",
  "t",
  "phase",
  "walk",
  "air",
  "fly",
  "crouch",
  "power",
  "prep",
  "buffer",
  "land",
  "impact",
  "evaScale",
];
export class Player {
  constructor(planet, x, y, levels = null) {
    this.planet = planet;
    this.local = surfaceGravity(planet.widthTiles);
    this.w = 16;
    this.h = 62 * S;
    this.x = x;
    this.y = y;
    this.vx =
      this.vy =
      this.t =
      this.phase =
      this.walk =
      this.air =
      this.fly =
      this.crouch =
      this.power =
      this.prep =
      this.buffer =
      this.land =
      this.impact =
        0;
    this.onGround = false;
    this.facing = this.evaScale = 1;
    this.medium={};this.scorch=null;this.inLava=false;this.stroke=0;this.swimCarry=false;this.swimGuard=false;
    this.carrier = null;
    this.jetLatch = false;
    Object.assign(this,suitStats(levels));
    this.health=this.maxHealth;this.shield=this.maxShield;this.jetFuel=this.maxJet;
    this.returnGrace=0;this.shieldRechargeDelay = 0;
    this.fallStartY = y;
    this.fallDamageEvent = null;
    this.inventory = new Inventory();
    this.fx = new ActorFX(planet);
    this.trail = new BootTrail(planet);
  }
  get aboard() {
    return !!this.carrier?.aboard;
  }
  get jetActive() {
    return this.power > 0 && this.jetFuel > 0;
  }
  groundAt(x) {
    const l=x-this.w/2,r=x+this.w/2, rock=surfaceSpan(this.planet,l,r);
    return this.planet.sheet?.locked.size ? Math.min(rock,this.planet.sheet.surface(l,r)) : rock;
  }
  putOnSurface(x) {
    this.x = wrap(x, this.planet.width);
    this.y = this.groundAt(this.x);
    this.vx = this.vy = 0;
    this.crewFall=false;this.fallStartY = this.y;this.scorch=null;this.inLava=false;this.iceApex=null;this.stroke=0;this.swimCarry=this.swimGuard=false;
    this.onGround = true;
    this.prep = this.buffer = this.power = this.land = 0;
    this.evaScale = 1;
  }
  placeOnSurface(tx) {
    this.putOnSurface((tx + 0.5) * TILE);
  }
  screenX(camX) {
    return wrapDelta(camX, this.x, this.planet.width);
  }
  service(dt) {
    this.t += dt;
    this.fx.step(dt);
    this.trail.step(dt);
    if (this.shieldRechargeDelay > 0) this.shieldRechargeDelay = Math.max(0, this.shieldRechargeDelay - dt);
    else this.shield = Math.min(this.maxShield, this.shield + dt * 25);
  }
  /** Se usa también durante el acercamiento: nada de atravesar una pared para embarcar. */
  stride(dt, drive, jump, thrust, speed = null, axis = -thrust) {
    const m=readMedium(this,this.medium), wet=m.fill>0;
    // La brazada ascendente puede terminar en la superficie. No convertir una orden
    // sostenida en una ignición sorpresa: fuera del agua basta soltar y volver a pulsar.
    this.swimCarry=wet&&(m.deep||this.swimCarry&&!this.onGround);
    if(axis>=-.01)this.swimGuard=false;
    if(this.swimCarry){this.swimGuard=axis<-.01;thrust=0;jump=false;this.prep=this.buffer=0;}
    else if(this.swimGuard)thrust=0;
    const grounded = this.onGround,
      oldX = this.x;
    this.land = Math.max(0, this.land - dt);
    this.buffer = jump ? 0.18 : Math.max(0, this.buffer - dt);
    if (Math.abs(drive) > 0.06) this.facing = Math.sign(drive);
    const grip = (grounded ? 106 : drive ? 56 : 22) * S * RATE * RATE * dt;
    if (!thrust) this.jetLatch = false;
    this.power =
      thrust && !this.jetLatch && this.jetFuel > 0 ? Math.min(thrust, this.jetFuel / (17 * dt)) : 0;
    // La marcha no potencia el jet. Los trayectos asistidos conservan su velocidad explícita.
    const pace=speed??(PACE*this.local.pace*(this.power?this.flightFactor:grounded?this.walkFactor:1));
    this.vx += clamp(drive*pace*(wet?paceIn(m):1)-this.vx,-grip,grip);
    if (this.power > 0) {
      this.jetFuel = Math.max(0, this.jetFuel - this.power * 17 * dt);
      if (this.jetFuel < 1e-7) {
        this.jetFuel = 0;
        this.jetLatch = true;
      }
      this.prep = 0;
    }
    if (grounded && this.prep <= 0 && this.buffer > 0 && !this.power) {
      this.prep = 0.166;
      this.buffer = 0;
    }
    let anticipation = 0;
    if (this.prep > 0) {
      anticipation = Math.sin((1 - this.prep / 0.166) * Math.PI * 0.78);
      this.prep = Math.max(0, this.prep - dt);
      if (!this.prep && grounded) {
        this.vy = -76 * S * RATE;
        this.foley?.("jump",.82);
        if(!wet)this.fx.dust(this.x, this.y, 7, 19);
      }
    }
    const net=G*this.local.accel-this.power*ENGINE;
    if(this.swimCarry){
      const target=swimVertical(m,axis);
      this.vy+=(target-this.vy)*(1-Math.exp(-9*dt));
      // En la superficie se puede bracear a lo largo de la orilla, no saltar del
      // agua y hundirse tres bloques de nuevo aunque se mantenga arriba.
      if(axis<0&&m.depth>0&&this.vy<0)this.vy=Math.max(this.vy,-Math.max(0,m.depth-.75*TILE)/dt);
      this.fallStartY=this.y;
    }else{
      this.vy = clamp(
      this.vy + (net*(this.power&&net<0?this.flightFactor:1) - this.vy*(this.power*.65+.012)*RATE)*dt,
      -(this.power ? 54*this.flightFactor : 90) * S * RATE,
      125 * S * RATE,
    );
      if(wet)this.vy*=Math.exp(-(4*m.fill+14*m.lava)*dt);
    }
    if(this.power>0 || this.vy<0 || this.aboard || this.swimCarry) this.crewFall=false;
    const impactVy=this.vy, sheet=this.planet.sheet, track=!!sheet?.cols.size && !this.aboard;
    let apex=this.iceApex;
    if(track){
      // El barrido deja una holgura subpíxel al apoyar. Una cornisa de cinco tiles sigue midiendo CINCO.
      if(grounded){const plane=Math.round(this.y);apex=Math.abs(this.y-plane)<=.021?plane:this.y;}
      else if(!Number.isFinite(apex))apex=Math.min(this.y,finite(this.fallStartY,this.y));
    }
    if (this.vy <= 0 || this.power > 0) this.fallStartY = this.y;
    moveSuit(this, dt, this.swimCarry && m.depth>0 && m.depth<TILE && axis<0);
    if(track){
      if(impactVy<=0)apex=this.y; // Altura realmente alcanzada, también con jet. No usa la velocidad como umbral.
      if(!grounded && this.onGround && impactVy>0 && sheet.breakUnder(this.x,this.y,this.w,apex)){
        this.foley?.('mineIce',.72);this.onGround=occupied(this.planet,this.x,this.y+.02,this.w,this.h);
        if(!this.onGround)this.vy=impactVy; // Continúa la misma caída; sólo el apoyo final puede cobrar daño.
      }
      this.iceApex=this.onGround?null:apex;
    }else this.iceApex=null;
    if (this.onGround) {
      if (!grounded && impactVy > 4) {
        this.land = 0.25;
        this.impact = clamp(impactVy / (74 * S * RATE), 0.15, 1);
        if(!wet)this.fx.dust(this.x, this.y, 6 + Math.floor(this.impact * 9), 16 + 18 * this.impact);
        const d = Math.max(0, this.y - this.fallStartY),
          damage = this.crewFall ? 0 : this.evalFallDamage(d);
        if (!damage) this.foley?.("land",.39+.60*this.impact);
        if (damage) {
          this.applyFallDamage(damage);
          this.fallDamageEvent = { damage, blocks: Math.round(d / TILE) };
        }
      }
      this.crewFall=false;
      if (!this.power) this.jetFuel = Math.min(this.maxJet, this.jetFuel + 55 * dt);
      this.fallStartY = this.y;
    }
    const prev = Math.floor(this.phase / Math.PI);
    this.phase += (Math.abs(wrapDelta(oldX, this.x, this.planet.width)) * Math.PI * 2) / (26.45 * S);
    if (!wet && this.onGround && prev !== Math.floor(this.phase / Math.PI)) {
      this.fx.dust(this.x + this.facing * 4, this.y, 2, 9);
      if (grounded && !this.power) {this.trail.stamp(this.x, this.y, this.facing, prev);this.foley?.("boot",1,prev);}
    }
    this.walk = approach(this.walk, this.onGround ? unit(Math.abs(this.vx) / (PACE * this.local.pace)) : 0, 12, dt);
    this.air = approach(this.air, this.onGround ? 0 : 1, 12, dt);
    this.fly = approach(this.fly, !this.onGround && this.power ? 1 : 0, 7, dt);
    this.crouch = approach(
      this.crouch,
      Math.max(anticipation, this.land ? Math.sin((1 - this.land / 0.25) * Math.PI) * this.impact : 0),
      24,
      dt,
    );
    if(m.deep)this.stroke=(this.stroke+strokeRate(m,Math.max(Math.abs(drive),Math.abs(axis)))*dt)%(Math.PI*2);
    else if(!this.swimCarry)this.stroke=0;
    if (this.jetFuel <= 0) this.power = 0;
    if (this.power) this.fx.jet(this.x - this.facing * 11 * S, this.y - 4 * S, this.vx, this.power, dt);
  }
  update(dt, c, thrust = Math.max(0, -c.moveY())) {
    this.service(dt);
    this.stride(dt, c.moveX(), !!c.jumpPressed(), thrust, null, c.moveY?.()??-thrust);
  }
  pose(tool = null, medium = null) {
    return {
      livery:this.livery,
      swim:(medium||readMedium(this,this.medium)).deep,stroke:this.stroke,
      time: this.t,
      phase: this.phase,
      walk: this.walk,
      air: this.air,
      fly: this.fly,
      thrust: this.power,
      crouch: this.crouch,
      rise: clamp(-this.vy / (76 * S * RATE), -1, 1),
      direction: this.facing,
      scale: S * this.evaScale,
      tool,
    };
  }
  render(ctx, camX, camY, tool = null, lamp = null, held = null) {
    const x = this.screenX(camX),
      y = this.y - camY,
      o = this.pose(tool);
    o.lamp=lamp;
    const hand=tool==null?null:SpriteEVA.grip(x,y,o);
    if(!drawWetSuit(ctx,this,x,y,camX,camY,o,held,hand)){
      SpriteEVA.draw(ctx,x,y,o);if(held&&hand)held(ctx,hand,0,0);
    }
    return hand;
  }
  // Un solo muestreo térmico por paso de superficie, después de caminar Y del
  // caudal: también quema una lengua recién llegada a las botas de EVA en reposo.
  heatStep(dt,tool=0) {
    if(this.aboard || !this.planet.lava?.cells.size){this.inLava=false;if(this.scorch)stepScorch(this,dt,null);return false;}
    const m=readMedium(this,this.medium),entry=m.hot&&!this.inLava;
    this.inLava=m.hot;
    if(m.hot && !this.returnGrace)this.health=Math.max(0,this.health-(entry?1:0)-(1.5+2.5*m.lava)*dt);
    if(m.hot||this.scorch)stepScorch(this,dt,m.hot?this.pose(tool,m):null);
    return entry;
  }
  coolInside(dt){this.inLava=false;if(this.scorch)stepScorch(this,dt,null);}
  takeHit(n) {
    if (n <= 0 || this.aboard || this.returnGrace>0) return 0;
    this.shieldRechargeDelay = 4;
    const sh = Math.min(this.shield, n);
    this.shield -= sh;
    this.health = Math.max(0, this.health - (n - sh));
    return n;
  }
  evalFallDamage(d) {
    const tiles = d / TILE;
    return tiles < 7.95 ? 0 : Math.round(5 + 2 * Math.max(0, tiles - 8));
  }
  applyFallDamage(n) {
    if (n <= 0 || this.aboard || this.returnGrace>0) return 0;
    this.health = Math.max(0, this.health - n);
    this.shieldRechargeDelay = Math.max(4, this.shieldRechargeDelay);
    return n;
  }
  /** Solo en migración: si el casco algo más alto invade roca, buscar hueco cercano sin sacar de la cueva. */
  resolveStance() {
    if (!occupied(this.planet, this.x, this.y, this.w, this.h)) return;
    for (let d = 1; d <= 2 * TILE; d++)
      for (const [dx, dy] of [
        [0, -d],
        [0, d],
        [-d, 0],
        [d, 0],
      ]) {
        if (!occupied(this.planet, this.x + dx, this.y + dy, this.w, this.h)) {
          this.x = wrap(this.x + dx, this.planet.width);
          this.y += dy;
          this.vx = this.vy = 0;
          this.fallStartY = this.y;
          this.onGround = occupied(this.planet, this.x, this.y + 0.02, this.w, this.h);
          return;
        }
      }
    this.putOnSurface(this.x);
  }
  snapshot() {
    const o = { ...(this.returnGrace>0?{returnGrace:this.returnGrace}:{}),onGround: this.onGround, jetLatch: this.jetLatch };
    for (const k of MEMORY) o[k] = this[k];
    if(!this.onGround && Number.isFinite(this.iceApex))o.iceApex=this.iceApex;
    if(this.inLava)o.burn=1;
    if(this.scorch)o.scorch={v:1,p:this.scorch.slice()};
    if(this.stroke||this.swimCarry||this.swimGuard)o.swim={v:1,p:this.stroke,carry:this.swimCarry,guard:this.swimGuard};
    return o;
  }
  restore(o = {}) {
    this.returnGrace=clamp(finite(o.returnGrace,0),0,3);this.inLava=o.burn===1;
    for (const k of MEMORY) this[k] = finite(o[k], this[k]);
    this.x = wrap(this.x, this.planet.width);
    this.jetFuel=clamp(this.jetFuel,0,this.maxJet);this.health=clamp(this.health,0,this.maxHealth);
    this.shield=clamp(this.shield,0,this.maxShield);this.shieldRechargeDelay=clamp(this.shieldRechargeDelay,0,4);
    this.facing = this.facing < 0 ? -1 : 1;
    const swim=o.swim?.v===1?o.swim:null;
    this.stroke=clamp(finite(swim?.p,0),0,Math.PI*2);this.swimCarry=swim?.carry===true;this.swimGuard=swim?.guard===true;
    this.jetLatch = !!o.jetLatch;
    this.onGround = occupied(this.planet, this.x, this.y + 0.02, this.w, this.h);
    this.fallStartY = finite(o.fallStartY, this.y);
    this.iceApex=finite(o.iceApex,null);
    this.scorch=readScorch(o.scorch);
    // Una .7 guardada dentro de lava ya pagó el golpe de entrada: reconstruir
    // sólo la imagen, sin llamar a heatStep ni avanzar la física/el reloj.
    if(this.inLava&&!this.scorch){const m=readMedium(this,this.medium);if(m.hot)stepScorch(this,0,this.pose(0,m));}
  }
}
