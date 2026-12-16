/** Mezcla de campo: los sonidos siguen la fase del actor, no los fotogramas del dibujo. */
import { hearDrips } from './grotto_drip.js';
import { TILE } from "./world.js";
import { SHOP } from "./yard_plan.js";
import { bootCue, RiskChime, nearSound } from "./sound_events.js";
import { clamp, makeRng } from "./util.js";
import { PRECIP } from "../core/foley_bank.js";
import { BiomeMusic, dominantBiome, inNaturalCave } from "./biome_music.js";
import { lampArea } from "./headlamp.js";
const unit = (x) => clamp(x, 0, 1);
export class Soundscape {
  constructor(scene) {
    this.s = scene;
    this.bus = scene.game.audio;
    this.risk = new RiskChime();
    this.music = new BiomeMusic(this.bus);
    this.reset();
  }
  reset(freshRisk = true) {
    this.prev = null;
    this.animals = new WeakMap();
    this.heardGrotto = -1;
    this.windSeed = ((this.s.cuerpo?.seed ?? this.s.game.state?.seed ?? 1) ^ 0x47b9123) >>> 0;
    this.nextWind = 3.8 + 1.7*this.windNumber();
    this.dropNumber = makeRng((this.s.cuerpo?.seed ?? this.s.game.state?.seed ?? 1) ^ 0x1d847ba3);
    this.dropKit = null;
    this.nextDrop = 0;
    this.lastDrop = -1;
    if (freshRisk) this.risk.reset();
  }
  leave() {
    this.music.stop(0.18);
    this.bus.setWorld(false);
    this.reset();
  }
  flight(dt) {
    const s = this.s, f = s.air, b = this.bus;
    if (!f || !s.game.worldVisible || f.boardHold || f.saveError || f.phase === "hold") {
      this.music.stop(0.28);
      return;
    }
    b.setWorld(false);
    if (f.phase === "morph" || f.phase === "fly" || f.phase === "boarding" || f.phase === "stationLanding") {
      this.music.step(dt, "COMBAT", s.starId ?? s.cuerpo?.seed ?? 1, { group: "ui", fade: 0.65, gain: 1.25 });
    } else if (f.phase === "result") {
      this.music.stop(1.1);
    } else {
      this.music.stop(0.35);
    }
  }
  suit(id, k = 1, side = 0) {
    const s = this.s,
      b = this.bus;
    if (!b.usable("world")) return;
    if (id === "boot") {
      const p = s.player,
        row = Math.floor((p.y + 0.08) / TILE);
      let tile = 0;
      for (const off of [4, 0, -5]) {
        tile = s.planet.tileAt(Math.floor((p.x + off * p.facing) / TILE), row);
        if (tile) break;
      }
      b.play(bootCue(tile), 0.69, side & 1 ? 0.075 : -0.075, side & 1 ? 1.02 : 0.98);
    } else b.play(id, k);
  }
  wildlife() {
    const s = this.s;
    if (!s.fauna) return;
    for (const g of s.fauna.groups) {
      if (!s.ship.free) {
        for (const a of g.herd) this.animals.delete(a);
        for (const a of g.birds) this.animals.delete(a);
        continue;
      }
      if(!g.active) for(const a of g.herd)this.animals.delete(a);
      else for (const a of g.herd) {
        const step = Math.floor((a.gait * 3) / (Math.PI * 2)),
          old = this.animals.get(a);
        this.animals.set(a, step);
        if (old !== undefined && step !== old && !a.hidden && a.walk > 0.15)
          nearSound(s, "hoof", a.x, a.y, a.young ? 0.53 : 0.72, 135, a.young ? 1.22 : 0.91);
      }
      for (const a of g.birds) {
        const old = this.animals.get(a);
        this.animals.set(a, a.mode);
        if (old && old !== a.mode && (old === "posada" || a.mode === "posada"))
          nearSound(s, a.mode === "posada" ? "wingsRest" : "wingsUp", a.x, a.y, 0.9, 185);
      }
    }
  }
  // Reloj acústico local: no consume azar de la fauna, del clima ni del botín. No acumula ráfagas pendientes.
  windNumber() {
    this.windSeed = (Math.imul(this.windSeed,1664525) + 1013904223) >>> 0;
    return this.windSeed / 4294967296;
  }
  windStep(dt,sky,wind,front) {
    if (sky<.02) return;
    this.nextWind -= dt;
    if (this.nextWind>0) return;
    const v=this.windNumber(), side=this.windNumber(), colour=this.windNumber();
    // De 6–11 s entre comienzos en calma: el soplo de menos de 2,4 s deja silencio real.
    // Antes de un frente se acorta la espera, pero la precipitación siempre tiene su propia pista.
    this.nextWind = (6.3+4.6*v)*(1-.34*front);
    this.bus.play("windPass",sky*(.025+.012*unit(wind)+.019*front),.3*(side-.5),.93+.15*colour);
  }
  precipitation(dt, sky, amount, kind) {
    // Sólo el parte real hace caer material. Ni una partícula visible ni acercarse a la Alondra
    // es un disparador. Al escampar se espacian y se apagan los impactos.
    const kit = sky >= .02 && amount >= .025 ? PRECIP[kind] : null;
    const rand = this.dropNumber;
    if (kit !== this.dropKit) {
      if (this.dropKit) this.bus.stopPrecipitation();
      this.dropKit = kit;
      this.lastDrop = -1;
      this.nextDrop = kit ? .08 + .19*rand() : 0;
    }
    if (!kit) return;
    this.nextDrop -= dt;
    if (this.nextDrop > 0) return;
    // A lo sumo un grupo por paso, sin compensar retrasos ni programar audio a futuro.
    this.nextDrop = kit.interval*(.50+1.32*rand()) / (.24+.76*amount);
    const n=kit.ids.length;
    this.lastDrop = this.lastDrop < 0 ? Math.floor(n*rand()) : (this.lastDrop+1+Math.floor((n-1)*rand()))%n;
    this.bus.play(kit.ids[this.lastDrop], sky*amount*kit.level*(.66+.34*rand()), .78*(rand()-.5), .84+.31*rand());
  }
  outdoor(jetPower,dt) {
    const s = this.s,
      b = this.bus,
      h = s.ship,
      p = s.player,
      w = s.clima,
      crew = h.aboard ? h : p;
    // En una luna sin aire, una cueva profunda o en órbita no hay lluvia dentro del casco.
    const cover = unit(1 - Math.max(0, crew.y - s.planet.surfaceAt(crew.x) - 14) / 82);
    const sky = s.cuerpo.kind === "luna" ? 0 : cover * (h.aboard ? 0.22 * unit(1 - h.altitude / 320) : 1);
    const soon = w.activo ? unit(1 - w.t / 4) : unit(1 - (w.proximo - w.t) / 4),
      wind = Math.abs(w.viento) / 38,
      amount = w.intensidad;
    this.windStep(dt,sky,wind,Math.max(soon,amount));
    this.precipitation(dt, sky, amount, w.tipo);
    const tick=s.planet.grotto?.t;
    if(h.free&&tick!=null&&tick!==this.heardGrotto){hearDrips(s);this.heardGrotto=tick;}
    const cabin = h.inOrbit ? 0.79 : 1;
    b.bed("motorL", "turbine", h.leftPower * 0.67 * cabin, 0.64 + h.leftPower * 0.7, -0.52);
    b.bed("motorR", "turbine", h.rightPower * 0.65 * cabin, 0.67 + h.rightPower * 0.72, 0.52);
    // Sólo el empuje aplicado por EVA produce chorro. Nunca se coloca una fuente en el mapa.
    b.driveJet(jetPower, p.jetLatch);
  }
  step(dt, jetPower = 0) {
    const s = this.s,
      b = this.bus,
      h = s.ship,
      p = s.player,
      y = s.yard,
      i = s.inside;
    const open =
      !!h &&
      !s.returning && !s.paused &&
      !s.invOpen &&
      !s.supplyModal &&
      !s.viaje &&
      !s.mapaAbierto &&
      !s.erase &&
      s.game.worldVisible;
    b.setWorld(open);
    if (!s.radar.enabled) this.risk.reset();
    if (!open || !b.usable("world")) {
      this.music.stop(0.18);
      if (this.prev) this.reset(false);
      return;
    }
    const region = y ? "yard" : i ? "hab" : "outside",
      last = this.prev;
    // El astillero orbital y sus cubiertas no tienen planeta. No consultar superficie, cuevas
    // ni bioma fuera de un cuerpo natural: al terminar el viaje a S0 eso detenía el RAF.
    const surfaceDepth = !y && !i && s.planet ? Math.max(0, p.y - s.planet.surfaceAt(p.x)) : 0;
    const naturalCave = !y && !i && !!s.planet && h.free && !h.inOrbit && lampArea(s) === "cave" && inNaturalCave(s.planet, p);
    const musicTheme = naturalCave ? "CAVE" : (!y && !i && !!s.planet && h.free && !h.inOrbit && lampArea(s) !== "cave" && surfaceDepth <= 14
      ? dominantBiome(s.planet.biomeBlendAt(p.x)) : null);
    this.music.step(dt, musicTheme, s.cuerpo?.seed ?? s.planet?.seed ?? 1);
    const old = last?.actor === p && last.region === region ? last : null;
    if (last && !old) {
      b.clear("world");
      this.reset();
      if (last.actor === p && (region === "hab" || last.region === "hab")) b.play("hatchOpen", 0.73);
    }
    const step = Math.floor((i?.phase ?? p.phase ?? 0) / Math.PI),
      phase = y ? y.stage : h.phase;
    const hab = s.hab?.t ?? 1,
      sale = y?.saleTime || 0;
    if (y || i) {
      b.bed("room", "room", y ? (y.walk ? 0.16 : 0.11) : 0.14, i?.room === "bunk" ? 0.81 : 1, -0.1);
      if (
        old &&
        step !== old.step &&
        (i
          ? i.walk > 0.13 && old.room === i.room
          : y.eva.walk > 0.13 && old.node === y.node && old.phase === phase)
      )
        b.play("bootMetal", 0.58, step & 1 ? 0.08 : -0.08, step & 1 ? 1.03 : 0.98);
      if (i && old && old.room !== i.room) b.play("hatchSeal", 0.67);
      if (y && old) {
        if (old.sale > 1.34 && sale <= 1.34 && y.walk && y.node === SHOP.room && old.node === y.node)
          b.play("kitDrop", 0.82);
        if (old.sale > 0.37 && sale <= 0.37 && y.walk && y.node === SHOP.room && old.node === y.node)
          b.play("kitLatch", 0.86);
        if (phase !== old.phase) {
          if (phase === "capture" || phase === "release")
            b.play(phase === "capture" ? "gearDown" : "gearUp", 0.75);
          if (phase === "berth") b.play(old.phase === "capture" ? "dock" : "hatchSeal");
          if (phase === "exit") b.play("hatchOpen");
        }
      }
    } else {
      this.outdoor(jetPower,dt);
      this.wildlife();
      const risk = this.risk.step(s.radar.enabled ? s.radar.reading?.state : null, dt);
      if (risk) b.play(risk, 0.8);
      if (old) {
        if (phase !== old.phase) {
          if (phase === "closing") b.play("rampMove");
          if (phase === "opening") b.play("hatchOpen");
          if (phase === "touchdown") b.play("skids");
        }
        if (phase === "opening" && old.ramp < 0.07 && h.ramp >= 0.07) b.play("rampMove", 0.76, 0, 1.08);
        if (phase === "closing" && old.hatch > 0.02 && h.hatch <= 0.02) b.play("hatchSeal");
        if (phase === "ignition") {
          if (old.left < 0.055 && h.leftPower >= 0.055) b.play("ignition", 0.88, -0.61, 0.91);
          if (old.right < 0.055 && h.rightPower >= 0.055) b.play("ignition", 0.84, 0.61, 1.08);
        }
        if (old.gear >= 0.92 && h.gear < 0.92) b.play("gearUp", 0.84);
        if (old.gear <= 0.08 && h.gear > 0.08) b.play("gearDown", 0.88);
        if (step !== old.step && old.phase === phase && (phase === "boarding" || phase === "disembark"))
          b.play("bootMetal", 0.71, step & 1 ? 0.085 : -0.085);
        if (h.emergency && !old.emergency) b.play("dry");
        else if (!h.emergency && h.aboard && h.fuel < 25 && !old.reserve) b.play("reserve", 0.91);
        if (s.hab && s.hab === old.structure) {
          for (const [edge, id] of [
            [0.07, "struts"],
            [0.3, "unfold"],
            [0.64, "pressure"],
            [1, "habReady"],
          ])
            if (old.hab < edge && hab >= edge) nearSound(s, id, s.hab.x, s.hab.y, 1.04, 270);
        }
      }
    }
    this.prev = {
      actor: p,
      region,
      step,
      phase,
      node: y?.node,
      room: i?.room,
      sale,
      structure: s.hab,
      hab,
      left: h.leftPower,
      right: h.rightPower,
      gear: h.gear,
      hatch: h.hatch,
      ramp: h.ramp,
      emergency: h.emergency,
      reserve: h.aboard && (h.fuel < 25 || (h.fuel < 28 && old?.reserve)),
    };
  }
}
