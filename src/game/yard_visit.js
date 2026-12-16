/** Visita a un lugar construido, nunca a un Planet falso. Coordenadas de cubierta en píxeles; y=0 son las botas en el suelo. */
import { clamp, lerp } from "./util.js";
import { DECK_SHIP_SCALE, YARD_SCHEMA, SHOP, yardService } from "./yard_plan.js";
import { NaveAlondra } from "./alondra_model.js";

export const YARD_TIMES = Object.freeze({ capture: 3.4, exit: 1.55, board: 1.55, release: 2.8 });
const stages = ["hold", "capture", "berth", "exit", "walk", "board", "release"];
import { suitStats } from "./eva_upgrades.js";
import { fortGuards, cleanedRooms, fortLoot as readFortLoot, fortGuardHealth, cleanFortGuardHp } from "./fort_inside.js";
import { fortNear, openFortBox, guardHere } from "./fort_watch.js";
const good = (v, lo, hi, d) => (Number.isFinite(v) ? clamp(v, lo, hi) : d);
const ease = (v) => {
  v = clamp(v, 0, 1);
  return v * v * (3 - 2 * v);
};
function roomExists(d, id) {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(d.nodes, id);
}
class MooredShip {
  constructor(yard, fuel, cargo) {
    this.yard = yard;
    this.fuel = good(fuel, 0, 100, 100);
    this.cargo = cargo;
  }
  get phase() {
    return {
      hold: "flight",
      capture: "landing",
      berth: "landed",
      exit: "disembark",
      walk: "outside",
      board: "boarding",
      release: "ascent",
    }[this.yard.stage];
  }
  get aboard() {
    return ["hold", "capture", "berth", "release"].includes(this.yard.stage);
  }
  get canNavigate() {
    return this.yard.stage === "hold" && this.fuel > 0;
  }
  get free() {
    return this.yard.stage === "walk";
  }
  get x() {
    return this.yard.def.shipX;
  }
  get doorFoot() {
    return this.x + NaveAlondra.geom.footX * DECK_SHIP_SCALE;
  }
  get doorFootY() {
    return 0;
  }
  pose() {
    const y = this.yard,
      f = y.progress(),
      dock = ["berth", "walk", "board", "exit"].includes(y.stage);
    const open =
      y.stage === "walk"
        ? 1
        : y.stage === "exit"
          ? ease(f / 0.4)
          : y.stage === "board"
            ? ease((1 - f) / 0.4)
            : 0;
    return {
      livery: this.livery,
      time: y.clock,
      gear: dock
        ? 1
        : y.stage === "capture"
          ? ease((f - 0.48) / 0.4)
          : y.stage === "release"
            ? 1 - ease(f / 0.4)
            : 0,
      pilot: this.aboard ? 1 : 0,
      hatch: open,
      ramp: open,
      compression: dock ? 0.45 : 0,
      engine: dock ? 0 : 0.32,
      altitude: dock ? 0 : 65,
      scale: DECK_SHIP_SCALE,
    };
  }
}
export class YardVisit {
  constructor(def, crew, inventory, cargo, visited, levels=null, cuerpo=null, registro=null) {
    this.def = def;
    // 1.6.3 · Sólo la fortaleza lleva cuerpo, guarnición y registro propio.
    this.body = def?.fortress ? cuerpo : null;
    this.progresoRecord = def?.fortress ? registro : null;
    this.fortGuard = null;
    this.fortHp = def?.fortress ? fortGuardHealth(registro,cuerpo?.id,def,cuerpo) : {};
    this.fortLoot = def?.fortress ? readFortLoot(registro,cuerpo?.id,def) : {};
    this.cofres = def?.fortress ? fortGuards(def, cuerpo) : null;
    this.stage = "hold";
    this.node = "D0";
    this.timer = this.clock = this.doorFlash = 0;
    this.seen = new Set((Array.isArray(visited) ? visited : []).filter((k) => roomExists(def, k)));
    this.keys = [];
    this.ship = new MooredShip(this, crew?.fuel, cargo);
    const stats=suitStats(levels);
    this.eva = {
      ...stats,
      x: this.ship.doorFoot,
      y: 0,
      facing: 1,
      walk: 0,
      phase: 0,
      inventory,
      health: good(crew?.health, 0, stats.maxHealth, stats.maxHealth),
      shield: good(crew?.shield, 0, stats.maxShield, stats.maxShield),
      jetFuel: good(crew?.jetFuel, 0, stats.maxJet, stats.maxJet),
      shieldRechargeDelay: good(crew?.shieldRechargeDelay, 0, 99, 0),
    };
  }
  get cell() {
    return this.def.nodes[this.node];
  }
  get walk() {
    return this.stage === "walk";
  }
  get roomCount() {
    return this.def.rooms.filter((id) => this.seen.has(id)).length;
  }
  progress() {
    return clamp(this.timer / (YARD_TIMES[this.stage] || 1), 0, 1);
  }
  go(s) {
    this.stage = s;
    this.timer = 0;
    this.keys = [];
    this.eva.walk = 0;
  }
  near() {
    if (!this.walk) return null;
    // 1.6.3 · Guarnición y cofres de la fortaleza tienen prioridad sobre puertas y mostradores.
    const fort = fortNear(this);
    if (fort) return fort;
    const x = this.eva.x;
    if (this.node === "D0" && Math.abs(x - this.ship.doorFoot) <= 25)
      return { to: "ship", x: this.ship.doorFoot };
    const service = yardService(this.node,this.def);
    if (service) {
      const a = this.cell.anchors.find((q) => q.kind === "fixture-01");
      if (Math.abs(a.x - x) <= 30) return { to: service.target, x: a.x };
    }
    return this.cell.doors.find((d) => Math.abs(d.x - x) <= 25) || null;
  }
  actions() {
    if (this.stage === "hold") return [["A", "yardConfirm"]];
    if (this.stage === "berth")
      return [
        ["B", "yardExit"],
        ["A", "yardLaunch"],
      ];
    const n = this.near();
    if (n?.to === "guard") return [];
    if (n?.to === "box") return [["B", "vOpenBox"]];
    const service = yardService(this.node,this.def);
    if (service && n?.to === service.target)
      return service === SHOP && this.saleTime > 0 ? [] : [["B", service.use]];
    return n ? [["B", n.to === "ship" ? "yardBoard" : "yardEnter", n.to]] : [];
  }
  step(dt, move, a, b, s = null) {
    const p = this.eva;
    this.clock += dt;this.millTime=Math.max(0,(this.millTime||0)-dt);
    this.saleTime = Math.max(0, (this.saleTime || 0) - dt);
    this.timer += dt;
    this.doorFlash = Math.max(0, this.doorFlash - dt);
    if (this.stage === "hold") {
      if (a) this.go("capture");
      return;
    }
    if (this.stage === "berth") {
      if (b) this.go("exit");
      else if (a) this.go("release");
      return;
    }
    if (this.stage === "walk") {
      const origin = p.x;
      p.x = clamp(p.x + clamp(move, -1, 1) * 100 * p.walkFactor * dt, 15, this.cell.width - 15);
      p.y = 0;
      const d = p.x - origin;
      if (Math.abs(d) > 0.02) p.facing = Math.sign(d);
      p.phase += Math.abs(d) * 0.28;
      p.walk += (Math.min(1, Math.abs(d) / (dt * 85)) - p.walk) * Math.min(1, dt * 14);
      const n = this.near();
      if (b && n?.to === "box" && this.doorFlash <= 0) {
        if (openFortBox(s, n.box)) return "chest";
      }
      // Los módulos de combate se sellan al entrar y sólo se reabren al derrotar la guarnición.
      if (b && n && this.def?.fortress && this.cell?.type === "room" && guardHere(this)) return;
      if (b && n?.to === "guard") return;
      if (b && n && this.doorFlash <= 0) {
        const service = yardService(this.node,this.def);
        if (service && n.to === service.target)
          return service === SHOP && this.saleTime > 0 ? null : service.panel;
        if (n.to === "ship") {
          p.x = this.ship.doorFoot;
          this.go("board");
        } else {
          this.node = n.to;
          this.seen.add(this.node);
          p.x = n.arrive;
          p.walk = 0;
          this.doorFlash = 0.26;
          this.keys = [];
        }
      }
      return;
    }
    if (this.stage === "board" || this.stage === "exit") {
      const along = this.stage === "exit" ? this.progress() : 1 - this.progress(),
        q = ease((along - 0.35) / 0.59);
      p.x = lerp(this.ship.x + NaveAlondra.geom.hatchX * DECK_SHIP_SCALE, this.ship.doorFoot, q);
      p.y = lerp(-NaveAlondra.geom.sill * DECK_SHIP_SCALE, 0, q);
      p.facing = this.stage === "exit" ? -1 : 1;
      p.walk = q > 0 && q < 1 ? 0.72 : 0;
      p.phase = q * 12;
    }
    if (this.timer + 1e-9 >= YARD_TIMES[this.stage]) {
      const s = this.stage;
      this.go(s === "capture" || s === "board" ? "berth" : s === "exit" ? "walk" : "hold");
      if (this.stage === "berth" || this.walk) this.seen.add("D0");
      p.x = this.ship.doorFoot;
      p.y = 0;
      p.facing = 1;
    }
  }
  snapshot() {
    return {
      schema: YARD_SCHEMA,
      seed: this.def.seed,
      stage: this.stage,
      node: this.node,
      x: this.eva.x,
      y: this.eva.y,
      facing: this.eva.facing,
      timer: this.timer,
      clock: this.clock,
      ...(this.saleTime > 0 ? { saleTime: this.saleTime } : {}),
      seen: [...this.seen],
      ...(this.def?.fortress ? { fort: {
        cleared: cleanedRooms(this.progresoRecord, this.body?.id, this.def),
        guardHp: cleanFortGuardHp(this.fortHp,this.def,this.body),
      } } : {}),
    };
  }
  restore(rec) {
    if (!rec || rec.seed !== this.def.seed || rec.schema !== YARD_SCHEMA) return;
    this.go(stages.includes(rec.stage) ? rec.stage : "hold");
    this.node = this.walk && roomExists(this.def, rec.node) ? rec.node : "D0";
    this.eva.x = good(rec.x, 15, this.cell.width - 15, this.ship.doorFoot);
    this.eva.y = this.walk ? 0 : good(rec.y, -24, 0, 0);
    this.eva.facing = rec.facing === -1 ? -1 : 1;
    this.timer = good(rec.timer, 0, YARD_TIMES[this.stage] || 1e9, 0);
    this.saleTime = this.node === SHOP.room ? good(rec.saleTime, 0, 2.1, 0) : 0;
    this.clock = good(rec.clock, 0, 1e10, 0);
    for (const id of Array.isArray(rec.seen) ? rec.seen : []) if (roomExists(this.def, id)) this.seen.add(id);
    if(this.def?.fortress)this.fortHp=cleanFortGuardHp(rec.fort?.guardHp,this.def,this.body);
    if (this.walk) this.seen.add(this.node);
  }
}
