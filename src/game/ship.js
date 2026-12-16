/** Alondra VT–02. Única autoridad de embarque, movimiento y tren. Sin DOM ni reloj propio. */
import { FLOOD_RANGE } from './night_watch.js';
import { beaconReserve } from "./ice_beacon.js";
import { NaveAlondra } from "./alondra_model.js";
import { MODEL_SCALE, surfaceSpan, smooth, unit, finite } from "./actor_terrain.js";
import { ActorFX } from "./actor_fx.js";
import { wrap, wrapDelta, clamp, lerp, approach } from "./util.js";

export const SPACE_ALT = 1150;
export const SPACE_FADE = 260;
const S = MODEL_SCALE,
  D = NaveAlondra.geom;
const DUR = {
  boarding: 1.62,
  closing: 1.37,
  ignition: 1.62,
  lift: 2.64,
  braking: 0.89,
  flare: 0.86,
  touchdown: 1.08,
  opening: 1.31,
  disembark: 1.61,
};
const GROUND = [
  "outside",
  "approach",
  "boarding",
  "closing",
  "ready",
  "ignition",
  "touchdown",
  "landed",
  "opening",
  "disembark",
];
const ALL = [...GROUND, "lift", "flight", "braking", "descent", "flare"];
const SAVE = [
  "x",
  "y",
  "vx",
  "vy",
  "elapsed",
  "clock",
  "fuel",
  "gear",
  "ramp",
  "hatch",
  "pilot",
  "leftPower",
  "rightPower",
  "compression",
  "rcs",
  "tilt",
  "targetY",
  "fromH",
  "descT",
  "flareH",
  "brakeGear",
  "lastDelta",
  "stuck",
  "trips",
];
// Las reservas se tratan como una unión al frenar: dos estructuras no se devuelven la nave una a otra.
function blocked(p,x,r){return beaconReserve(p,x,r) || !!(p.habitation&&Math.abs(wrapDelta(p.habitation.x,x,p.width))<r)||(p.ruins||[]).some(q=>Math.abs(wrapDelta(q.x,x,p.width))<(q.kind==='lab'?r:116));}
export class Ship {
  /** Elegir un punto inicial para un vehículo de 177 px, no un llano de una sola columna.
   * Se lee el terreno existente; ni se aplana ni se cambia la semilla. Nunca se usa al pedir aterrizaje. */
  berth(near) {
    const planet = this.planet;
    let best = near,
      cost = Infinity;
    const treeCols = new Set(planet.trees.filter((t) => !t.talado).map((t) => Math.floor(t.x / 16)));
    for (let i = -80; i <= 80; i++) {
      const x = near + i * 16;
      if(blocked(planet,x,170))continue;
      let lo = Infinity,
        hi = -Infinity,
        obstacles = 0;
      for (let j = -7; j <= 6; j++) {
        const wx = x + j * 16,
          y = planet.surfaceAt(wx);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        if (treeCols.has(wrap(Math.floor(wx / 16), planet.widthTiles))) obstacles++;
      }
      const datum = this.groundBelow(x),
        toe = x + D.footX * S,
        entry = surfaceSpan(planet, toe - 8, toe + 8);
      const legTravel = Math.max(this.skid(x, -1), this.skid(x, 1)) - datum;
      const score =
        legTravel * 3 + Math.abs(entry - datum) * 2 + (hi - lo) * 0.4 + Math.abs(i) * 0.45 + obstacles * 4;
      if (score < cost) {
        cost = score;
        best = x;
      }
    }
    return wrap(best, planet.width);
  }
  constructor(planet, x) {
    this.planet = planet;
    this.x = wrap(x, planet.width);
    this.w = (D.nose - D.tail) * S;
    this.h = D.roof * S;
    this.y = this.groundBelow(this.x);
    this.fx = new ActorFX(planet);
    this.phase = "outside";
    this.padDeparture = false;
    this.fuel = 100;
    this.gear = this.hatch = this.ramp = 1;
    this.pilot =
      this.vx =
      this.vy =
      this.leftPower =
      this.rightPower =
      this.tilt =
      this.rcs =
      this.compression =
        0;
    this.elapsed = this.clock = this.trips = this.fromH = this.stuck = this.lastDelta = 0;
    this.descT = 1;
    this.flareH = 9 * S;
    this.brakeGear = 0;
    this.targetY = this.y;
    this.inOrbit = this.emergency = false;
    this.altitude = this.spaceBlend = 0;
  }
  get free() {
    return this.phase === "outside";
  }
  get seated() {
    return this.phase === "ready" || this.phase === "landed";
  }
  get visibleEVA() {
    return (
      this.free || this.phase === "approach" || this.phase === "boarding" || this.phase === "disembark"
    );
  }
  get aboard() {
    return !this.mooredWreck && !this.visibleEVA;
  }
  get state() {
    return this.inOrbit ? "space" : GROUND.includes(this.phase) ? "landed" : "flying";
  }
  get canNavigate() {
    return !this.mooredWreck && this.phase === "flight" && this.inOrbit && this.fuel > 0 && !this.emergency;
  }
  get engine() {
    return (this.leftPower + this.rightPower) / 2;
  }
  get doorFoot() {
    return wrap(this.x + D.footX * S, this.planet.width);
  }
  /** Cota real del extremo de la pasarela: la misma para su dibujo y el enlace de carga. */
  get doorFootY(){const x=this.doorFoot;return surfaceSpan(this.planet,x-8,x+8);}
  get floorY() {
    return this.groundBelow(this.x);
  }
  /** Apoyos reales [-57,-39], [75,94] en unidades del dibujo y despeje del vientre. */
  skid(x, side) {
    const pos = side < 0 ? -48 : 84;
    return surfaceSpan(this.planet, x + (pos - 9) * S, x + (pos + 10) * S);
  }
  groundBelow(x) {
    return Math.min(
      this.skid(x, -1),
      this.skid(x, 1),
      surfaceSpan(this.planet, x + D.tail * S, x + D.nose * S) + 11 * S,
    );
  }
  updateAltitude() {
    this.altitude = Math.max(0, this.floorY - this.y);
    if (this.altitude > FLOOD_RANGE) this.padDeparture = false;
    this.spaceBlend = unit((this.altitude - (SPACE_ALT - SPACE_FADE)) / SPACE_FADE);
    if (this.altitude >= SPACE_ALT) this.inOrbit = true;
    else if (this.altitude < SPACE_ALT - SPACE_FADE) this.inOrbit = false;
  }
  screenX(camX) {
    return wrapDelta(camX, this.x, this.planet.width);
  }
  enter(p) {
    this.padDeparture = p === "flight" && this.phase === "lift";
    this.phase = p;
    this.elapsed = 0;
  }
  canBoard(p) {
    return (
      this.free &&
      p.onGround &&
      Math.abs(wrapDelta(this.x, p.x, this.planet.width)) < this.w * 0.5 + 43 &&
      Math.abs(p.y - p.groundAt(p.x)) < 2 &&
      (Math.abs(p.y - this.floorY) < 112 || Math.abs(wrapDelta(this.doorFoot, p.x, this.planet.width)) < 30)
    );
  }
  board(p) {
    if (!this.canBoard(p)) return false;
    this.enter("approach");
    this.stuck = 0;
    p.buffer = p.prep = p.power = 0;
    return true;
  }
  cancel() {
    if (this.phase !== "approach") return false;
    this.enter("outside");
    return true;
  }
  launch() {
    if (
      !this.seated ||
      !this.aboard ||
      this.altitude > 0.05 ||
      this.hatch > 0.001 ||
      this.ramp > 0.001 ||
      this.pilot < 0.999 ||
      this.fuel < 8
    )
      return false;
    this.emergency = false;
    this.enter("ignition");
    return true;
  }
  land() {
    if (this.phase !== "flight") return false;
    this.beginBraking();
    return true;
  }
  overHab(){return blocked(this.planet,this.x,164);}
  clearSide(){const p=this.planet;for(let d=1;d<=p.width/2;d+=8){if(!blocked(p,this.x+d,164))return 1;if(!blocked(p,this.x-d,164))return -1;}return 1;}
  beginBraking() {
    this.brakeGear = this.gear;
    this.enter("braking");
  }
  exit() {
    if (!this.seated || this.altitude > 0.05 || this.engine > 0.01 || this.gear < 0.999) return false;
    this.enter("opening");
    return true;
  }
  context(p) {
    if (this.free) return this.board(p);
    if (this.phase === "approach") return this.cancel();
    return this.exit();
  }
  primary() {
    return this.seated ? this.launch() : this.land();
  }
  /** Mismo tablero de la pasarela para los pies y el dibujo, de umbral a tierra (local, y abajo). */
  deck() {
    const pts = [],
      y = this.y,
      foot = this.doorFootY;
    for (let i = 0; i <= 12; i++) {
      const f = i / 12,
        lx = lerp(D.hatchX, D.footX, f),
        wx = this.x + lx * S;
      const ceiling = surfaceSpan(this.planet, wx - 8, wx + 8);
      pts.push([
        lx,
        i === 0
          ? -D.sill
          : i === 12
            ? (foot - y) / S
            : Math.min(lerp(-D.sill, (foot - y) / S, f), (ceiling - y) / S),
      ]);
    }
    return pts;
  }
  rampWalk(p, u, out, dt) {
    const f = out ? smooth(u) : 1 - smooth(u),
      deck = this.deck(),
      z = f * (deck.length - 1),
      i = Math.min(deck.length - 2, Math.floor(z));
    const a = deck[i],
      b = deck[i + 1],
      lx = lerp(a[0], b[0], z - i),
      ly = lerp(a[1], b[1], z - i),
      x = wrap(this.x + lx * S, this.planet.width),
      dy = this.y + ly * S - p.y,
      dx = wrapDelta(p.x, x, this.planet.width);
    p.x = x;
    p.y = this.y + ly * S;
    p.vx = dx / dt;
    p.vy = dy / dt;
    p.facing = out ? -1 : 1;
    p.phase += (Math.abs(dx) * Math.PI * 2) / (24 * S);
    p.walk = unit(Math.abs(p.vx) / (23 * S));
    p.air = p.fly = p.power = 0;
    p.onGround = false;
    p.evaScale = lerp(0.77, 1, smooth(f));
    p.crouch = 0.43 * smooth((0.36 - f) / 0.36);
    p.fallStartY = p.y;
  }
  /** Horizonte cilíndrico: parar ante la ladera, no teletransportar la nave sobre ella. */
  drift(dx) {
    const steps = Math.max(1, Math.ceil(Math.abs(dx) / 4));
    for (let i = 0; i < steps; i++) {
      const x = wrap(this.x + dx / steps, this.planet.width);
      if (this.y > this.groundBelow(x) - 1) {
        this.vx = 0;
        break;
      }
      this.x = x;
    }
  }
  forceLanding() {
    if (this.emergency) return;
    this.emergency = true;
    this.leftPower = this.rightPower = this.rcs = 0;
    if (this.phase === "ignition" || (this.phase === "lift" && this.altitude < 0.05)) {
      this.gear = 1;
      this.compression = 0;
      this.enter("touchdown");
    } else if (this.phase === "lift" || this.phase === "flight") this.beginBraking();
  }
  update(dt, p, axes) {
    this.clock += dt;
    this.fx.step(dt);
    this.updateAltitude();
    if (
      this.fuel <= 0 &&
      ["ignition", "lift", "flight", "braking", "descent", "flare"].includes(this.phase)
    )
      this.forceLanding();
    this.elapsed += dt;
    const m = this.phase,
      t = this.clock,
      u = unit(this.elapsed / (m === "descent" ? this.descT : DUR[m] || 1)),
      oldY = this.y;
    if (GROUND.includes(m)) this.y = this.floorY;
    if (m === "approach") {
      const d = wrapDelta(p.x, this.doorFoot, this.planet.width),
        speed = Math.min(65 * S, Math.sqrt(2 * 153 * S * Math.abs(d)));
      if (Math.abs(d) < 0.68 && p.onGround) {
        p.putOnSurface(this.doorFoot);
        this.enter("boarding");
      } else {
        this.stuck = Math.abs(d - this.lastDelta) < 0.003 ? this.stuck + dt : 0;
        this.lastDelta = d;
        p.stride(dt, Math.sign(d), this.stuck > 0.18 && p.onGround, 0, speed);
        if (d * wrapDelta(p.x, this.doorFoot, this.planet.width) < 0) {
          p.x = this.doorFoot;
          p.vx = 0;
        }
        if (this.elapsed > 9 || this.stuck > 3.5) this.cancel();
      }
    } else if (m === "boarding" || m === "disembark") {
      this.rampWalk(p, u, m === "disembark", dt);
      if (u >= 1) {
        p.vx = p.vy = 0;
        if (m === "boarding") {
          this.enter("closing");
        } else {
          p.putOnSurface(this.doorFoot);
          p.crouch = p.walk = p.air = p.fly = 0;
          this.enter("outside");
        }
      }
    } else if (m === "closing") {
      this.ramp = 1 - smooth(this.elapsed / 0.92);
      this.hatch = 1 - smooth((this.elapsed - 0.21) / 0.91);
      this.pilot = smooth((this.elapsed - 1.04) / 0.33);
      if (u >= 1) {
        this.hatch = this.ramp = 0;
        this.pilot = 1;
        this.enter("ready");
      }
    } else if (m === "opening") {
      this.pilot = 1 - smooth(this.elapsed / 0.29);
      this.hatch = smooth((this.elapsed - 0.15) / 0.74);
      this.ramp = smooth((this.elapsed - 0.32) / 0.97);
      if (u >= 1) {
        this.hatch = this.ramp = 1;
        this.pilot = 0;
        this.enter("disembark");
        this.rampWalk(p, 0, true, dt);
        p.vx = p.vy = 0;
      }
    } else if (m === "ignition") {
      this.leftPower = 0.92 * smooth((u - 0.09) / 0.91);
      this.rightPower = 0.91 * smooth((u - 0.25) / 0.75);
      this.compression = 0.42 * Math.sin(u * Math.PI);
      if (u >= 1) {
        this.compression = 0;
        this.enter("lift");
      }
    } else if (m === "lift") {
      this.y = this.floorY - 83 * S * smooth(u);
      this.gear = 1 - smooth((u - 0.26) / 0.53);
      this.leftPower = unit(0.92 + 0.08 * Math.sin(Math.PI * u * 2) - 0.54 * smooth((u - 0.53) / 0.47));
      this.rightPower = this.leftPower * (0.977 + 0.023 * Math.cos(t * 8));
      if (u >= 1) {
        this.gear = this.vy = 0;
        this.targetY = this.y;
        this.enter("flight");
      }
    } else if (m === "flight") {
      const drive = axes.x,
        vert = axes.y,
        high = smooth((this.altitude - 90) / 480),
        maxV = lerp(54, 190, high),
        oldVx = this.vx;
      // Ya no es la columna de salida si el piloto inicia traslación o baja en vuelo manual.
      if (Math.abs(drive) > .16 || vert > .16) this.padDeparture = false;
      const req = drive * lerp(104, 172, high),
        acc = drive ? 77 : 61;
      this.vx += clamp(req - this.vx, -acc * dt, acc * dt);
      this.drift(this.vx * dt);
      const ax = (this.vx - oldVx) / dt;
      this.rcs = approach(this.rcs, clamp(ax / 76, -1, 1), 8, dt);
      this.tilt = approach(this.tilt, clamp(-ax * 0.00105 - this.vx * 0.00021, -0.109, 0.109), 3.2, dt);
      // Consigna ABSOLUTA. Al soltar, se mantiene el nivel, no la distancia al relieve.
      const ground = this.floorY-(this.overHab()?72:0);
      this.targetY = Math.min(ground - 23 * S, this.targetY + vert * maxV * dt);
      const limit = lerp(70, 255, high),
        ay = clamp((this.targetY + 0.3 * Math.sin(t * 1.6) - this.y) * 4.2 - this.vy * 3.15, -limit, limit);
      this.vy = clamp(this.vy + ay * dt, -maxV * 1.2, maxV * 1.2);
      this.y = Math.min(ground - 2, this.y + this.vy * dt);
      const power = clamp((52 - ay) / 141, 0.1, 0.96);
      this.leftPower = unit(power + this.tilt * 0.53);
      this.rightPower = unit(power - this.tilt * 0.53);
      if (vert > 0.32 && ground - this.y < 26 * S) this.land();
    } else if (m === "braking") {
      // En descenso asistido se guarda el paso de la esclusa, incluso en emergencia.
      if(this.overHab()){const side=this.clearSide();
        this.y=Math.min(this.y,this.floorY-74);this.vx=0;this.drift(side*110*dt);
      }else this.drift(this.vx * dt);
      this.vx = approach(this.vx, 0, 5.8, dt);
      this.vy = approach(this.vy, 0, 5.5, dt);
      this.y = Math.min(this.floorY, this.y + this.vy * dt);
      this.tilt = approach(this.tilt, 0, 5.8, dt);
      this.rcs = approach(this.rcs, -Math.sign(this.vx) * unit(Math.abs(this.vx) / 50), 7, dt);
      this.gear = lerp(this.brakeGear, Math.max(this.brakeGear, 0.48), smooth(u));
      this.leftPower = this.rightPower = 0.4;
      if (u >= 1 && !this.overHab()) {
        this.vx = this.vy = this.tilt = this.rcs = 0;
        this.fromH = Math.max(0, this.floorY - this.y);
        this.flareH = Math.min(this.fromH, 9 * S);
        this.brakeGear = this.gear;
        this.descT = 1.65 + this.fromH / lerp(92 * S, 182, smooth((this.fromH - 100) / 570));
        this.enter("descent");
      }
    } else if (m === "descent") {
      this.y = this.floorY - lerp(this.fromH, this.flareH, smooth(u));
      this.gear = lerp(this.brakeGear, 1, smooth(u / 0.54));
      this.leftPower = 0.26 + 0.24 * smooth((u - 0.6) / 0.4);
      this.rightPower = this.leftPower * 0.99;
      if (u >= 1) {
        this.gear = 1;
        this.enter("flare");
      }
    } else if (m === "flare") {
      this.y = this.floorY - this.flareH * (1 - smooth(u));
      this.leftPower = 0.45 + 0.14 * Math.sin(Math.PI * u);
      this.rightPower = this.leftPower * 0.97;
      if (u >= 1) {
        this.trips++;
        this.fx.dust(this.x, this.floorY, 32, 50);
        this.enter("touchdown");
      }
    } else if (m === "touchdown") {
      this.compression =
        0.98 * Math.sin(Math.PI * unit(this.elapsed / 0.5)) +
        0.26 * Math.sin(Math.PI * unit((this.elapsed - 0.51) / 0.38));
      this.leftPower = 0.44 * (1 - smooth(u / 0.6));
      this.rightPower = 0.44 * (1 - smooth((u - 0.06) / 0.64));
      if (u >= 1) {
        this.leftPower = this.rightPower = this.compression = 0;
        this.emergency = false;
        this.enter("landed");
      }
    }
    if (["lift", "descent", "flare"].includes(m) && this.phase !== "flight") this.vy = (this.y - oldY) / dt;
    if (GROUND.includes(this.phase)) this.vy = 0;
    this.updateAltitude();
    if (this.emergency) {
      this.leftPower = this.rightPower = this.rcs = 0;
    } else if (this.engine > 0) {
      this.fuel = Math.max(0, this.fuel - dt * (6.5 * this.engine + Math.abs(this.rcs) * 0.7));
      if (this.fuel <= 0) this.forceLanding();
      else if (this.phase === "flight" && this.altitude > 700 && !axes.x && !axes.y)
        this.fuel = Math.min(100, this.fuel + 2.4 * dt);
    } else if (
      this.free ||
      this.seated ||
      ["approach", "boarding", "closing", "opening", "disembark"].includes(m)
    )
      this.fuel = Math.min(100, this.fuel + 20 * dt);
    if (this.aboard) {
      p.x = this.x;
      p.y = this.y - 24 * S;
      p.vx = p.vy = p.power = 0;
      p.fallStartY = p.y;
    }
    if (this.engine > 0.02) {
      this.fx.jet(this.x - 76 * S, this.y - 11 * S, this.vx, this.leftPower, dt);
      this.fx.jet(this.x + 35 * S, this.y - 10 * S, this.vx, this.rightPower, dt);
      if (this.altitude < 35 && Math.random() < dt * 22 * this.engine) {
        const x = this.x + (Math.random() < 0.5 ? -76 : 35) * S;
        this.fx.dust(x, this.planet.surfaceAt(x), 2, 32 * this.engine);
      }
    }
  }
  arrive(p) {
    this.enter("flight");
    this.y = this.floorY - (SPACE_ALT + 140);
    this.targetY = this.y;
    this.pilot = 1;
    this.hatch = this.ramp = this.gear = 0;
    this.leftPower = this.rightPower = 0.37;
    this.updateAltitude();
    p.x = this.x;
    p.y = this.y - 24 * S;
    p.vx = p.vy = p.power = 0;
    p.onGround = false;
  }
  pose() {
    const f = smooth(1 - this.altitude / 24),
      g = this.floorY;
    const span = (side) => f * Math.max(0, (this.skid(this.x, side) - g) / S),
      left = span(-1),
      right = span(1);
    return {
      livery: this.livery,
      time: this.clock,
      gear: this.gear,
      hatch: this.hatch,
      ramp: this.ramp,
      compression: this.compression,
      engine: this.engine,
      leftPower: this.leftPower,
      rightPower: this.rightPower,
      pilot: this.pilot,
      altitude: this.altitude / S,
      tilt: this.tilt,
      vx: this.vx,
      rcs: this.rcs,
      scale: S,
      lights: this.aboard && this.gear > 0.05,
      inDoor: this.phase === "closing" || (this.phase === "opening" && this.elapsed > 0.22),
      leaving: this.phase === "opening",
      deck: this.ramp > 0 ? this.deck() : null,
      legL: Math.min(16, left),
      legR: Math.min(16, right),
      anchorL: Math.max(0, left - 16),
      anchorR: Math.max(0, right - 16),
    };
  }
  render(c, camX, camY) {
    this.fx.draw(c, camX, camY);
    const x = this.screenX(camX),
      y = this.y - camY;
    if (
      x < -this.w ||
      x > (c.canvas?.width || 1600) + this.w ||
      y < -200 ||
      y > (c.canvas?.height || 900) + this.h + 40
    )
      return;
    NaveAlondra.draw(c, x, y, this.pose());
  }
  snapshot() {
    const o = { phase: this.phase, inOrbit: this.inOrbit, emergency: this.emergency };
    if (this.phase === "flight" && this.padDeparture && this.altitude <= FLOOD_RANGE) o.padDeparture = true;
    for (const k of SAVE) o[k] = this[k];
    return o;
  }
  restore(o = {}, schema = 0) {
    this.padDeparture = schema >= 2 && o.phase === "flight" && o.padDeparture === true;
    if (schema >= 2 && ALL.includes(o.phase)) {
      for (const k of SAVE) this[k] = finite(o[k], this[k]);
      this.phase = o.phase;
      this.inOrbit = !!o.inOrbit;
      this.emergency = !!o.emergency;
    } else {
      // Solo traduce datos de 0.10.x. Nunca ejecuta la física antigua.
      this.x = finite(o.x, this.x);
      this.fuel = finite(o.fuel, 100);
      const flying = o.aboard && (o.state === "flying" || o.state === "space");
      if (flying) {
        this.enter("flight");
        this.y = Math.min(this.floorY - 2, finite(o.y, this.y) + 20);
        this.vx = finite(o.vx, 0);
        this.vy = finite(o.vy, 0);
        this.targetY = this.y;
        this.inOrbit = o.state === "space";
        this.gear = this.ramp = this.hatch = 0;
        this.pilot = 1;
      } else {
        this.y = this.floorY;
        if (o.aboard) {
          this.enter("ready");
          this.ramp = this.hatch = 0;
          this.pilot = 1;
        }
      }
    }
    this.x = wrap(this.x, this.planet.width);
    this.fuel = clamp(this.fuel, 0, 100);
    if (GROUND.includes(this.phase)) this.y = this.floorY;
    this.updateAltitude();
    if (
      (this.phase === "flight" || this.phase === "lift" || this.phase === "ignition") &&
      this.fuel === 0
    ) {
      this.emergency = false;
      this.forceLanding();
    }
  }
}
