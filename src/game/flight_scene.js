import { boardingBeat, morphBeat, sortieSounds } from './encounter_score.js';
/** Un mismo piloto para M-02 y los contactos: sólo el simulador recibe una ficha de préstamo. */
import { TRACK, newSortie, changePhase, flyTick, stepSparks } from "./flight_model.js";
import { RIG_TIME } from "./flight_rig.js";
import { atFlightDesk } from "./flight_supply.js";
import { boardTime, dryFlight } from "./boarding_ledger.js";
import { beginBoarding, checkpoint, settleLeg } from "./flight_route.js";

export function bindFlight(s, active) {
  const t = s.game.touch,
    c = s.game.controls;
  c.input.cancelHeld();
  t.setActive(false);
  t.releaseAll();
  t.yardKeys = null;
  t.yardButtons = active ? ["A", "B", "P"] : null;
  t.yardWalk = active;
  t.siaRect = t.lampRect = null;
  t.fireTouch = false;
  t.setActionIcon("letra");
  t.setMapaVisible(false);
  t.setActive(active);
  c.sampler.requireRelease(c.pad());
}
export function startSim(s) {
  if (s.air || !atFlightDesk(s, "armory")) return false;
  s.air = newSortie();
  s.supplyModal = null;
  s.sia.interrupt();
  bindFlight(s, false);
  return true;
}
function stopSim(s) {
  s.game.audio?.stopMorph?.();
  s.game.audio?.play?.("morphFold", 0.76, 0, 0.90);
  bindFlight(s, false);
  s.air = null;
  s.supplyModal = { kind: "armory", rects: [], focus: 0 };
  s.consoleHeld = true;
}
export function syncFlight(s) {
  const f = s.air;
  if (!f || f.sim) return true;
  if (checkpoint(s)) {
    f.saveError = false;
    f.lastSync = f.clock;
    return true;
  }
  f.saveError = true;
  f.rects = [];
  bindFlight(s, false);
  return false;
}
function deliverControls(s) {
  const f = s.air,
    transformed = f.phase === "morph";
  changePhase(f, "fly");
  f.handoff = transformed ? 0.7 : 0;
  bindFlight(s, true);
  syncFlight(s);
}
function commands(c, f) {
  const heldA =
    c.anyHeld([" ", "j"]) ||
    !!c.pad()?.buttons[0]?.pressed ||
    !!c.touch?.buttons.A.down;
  const heldB =
    c.anyHeld(["x", "k"]) ||
    !!c.pad()?.buttons[1]?.pressed ||
    !!c.touch?.buttons.B.down;
  const primary = heldA || c.anyPressed([" ", "j"]) || !!c.touch?.buttonEdges?.has("A"),
    directMissile = c.anyPressed(["x", "k"]) || c.padEdge(1) || !!c.touch?.buttonEdges?.has("B");
  return {
    heldA,
    heldB,
    laser: f.weapon !== "missiles" && primary,
    missile: (f.weapon === "missiles" && primary) || directMissile,
    x: c.moveX(),
    y: c.moveY(),
  };
}
const dry = (f, a) =>
  !a.laser && !a.missiles && !f.bolts.some((b) => b.k !== "e");
export function stepFlight(s, dt, c) {
  const f = s.air;
  if (!s.game.worldVisible) return;
  if (f.boardRetry) {
    if (
      c.confirmPressed() ||
      (f.rects || []).some((r) => r.key === "retry" && c.clicked(r))
    ) {
      beginBoarding(s);
      bindFlight(s, false);
    }
    return;
  }
  if (f.saveError) {
    if (
      (c.confirmPressed() ||
        (f.rects || []).some((r) => r.key === "retry" && c.clicked(r))) &&
      syncFlight(s)
    ) {
      if (f.phase === "fly") {
        changePhase(f, "hold");
        bindFlight(s, false);
      }
      f.rects = [];
      if (f.phase !== "boarding") f.age = 0;
    }
    return;
  }
  if (f.phase === "boarding") {
    const hit = (f.rects || []).find((r) => c.clicked(r))?.key;
    if (c.sampler.lost || c.menuPressed() || c.padBack() || hit === "pause") {
      f.boardHold = c.sampler.lost || !f.boardHold;
      s.game.audio.clear();
      return;
    }
    if (f.boardHold) {
      if (c.confirmPressed() || hit === "resume") f.boardHold = false;
      return;
    }
    const duration = boardTime(s),
      before = f.age;
    f.age = Math.min(duration, f.age + dt);
    if (before < duration && f.age >= duration && !syncFlight(s)) return;
    boardingBeat(s.game.audio,before,f.age,duration);
    if (f.age < duration) return;
    const opts = (f.rects || []).filter((r) => r.key !== "pause");
    if (
      c.nav === "left" ||
      c.nav === "right" ||
      c.anyPressed(["arrowleft", "arrowright"])
    )
      f.focus = (f.focus + 1) % Math.max(1, opts.length);
    const k = hit || (c.confirmPressed() ? opts[f.focus]?.key : null);
    if(k==="page"&&f.pages>1){f.sheet=((f.sheet||0)+1)%f.pages;s.game.audio.play("pageTurn",.42);}
    if (k === "return" && settleLeg(s, "boarded")) {
      bindFlight(s, false);
      s.consoleHeld = true;
    }
    return;
  }
  if (f.phase === "stationLanding") {
    f.clock += dt;
    f.age = Math.min(3.6, f.age + dt);
    if (f.age >= 3.6) {
      f.phase = "result";
      f.age = 0;
      if (settleLeg(s, "won", false)) {
        bindFlight(s, false);
        s.consoleHeld = true;
      } else {
        f.saveError = true;
        bindFlight(s, false);
      }
    } else if (f.clock - (f.lastSync || 0) >= 0.5) syncFlight(s);
    return;
  }
  if (
    !f.sim &&
    ["alert", "hold", "fly"].includes(f.phase) &&
    dryFlight(f) &&
    f.stock.hull > 0 &&
    f.down < Math.max(1, Math.min(TRACK.goal * 4, f.goal || TRACK.goal))
  ) {
    beginBoarding(s);
    bindFlight(s, false);
    return;
  }
  if (f.phase === "fly") {
    const clickedWeapon = (f.weaponRects || []).find((r) => c.clicked(r))?.key,
      keyWeapon = c.input.wasPressed("1") ? "laser" : c.input.wasPressed("2") ? "missiles" : null,
      nextWeapon = clickedWeapon || keyWeapon;
    if (nextWeapon && nextWeapon !== f.weapon) {
      f.weapon = nextWeapon;
      if (!f.sim) syncFlight(s);
    }
  }
  const cmd = commands(c, f);
  if (f.phase === "morph") {
    const prev = f.age;
    f.age += dt;
    const skip =
      s.rigSeen &&
      f.age > 0.25 &&
      (c.confirmPressed() ||
        (f.rects || []).some((r) => r.key === "skip" && c.clicked(r)));
    if (skip) {
      s.game.audio?.stopMorph?.();
      s.game.audio?.play?.("morphLock", 0.72);
      s.rigSeen = true;
      deliverControls(s);
      return;
    }
    morphBeat(s.game.audio, prev, f.age, RIG_TIME);
    if (f.age >= RIG_TIME) {
      s.rigSeen = true;
      deliverControls(s);
    }
    return;
  }
  if (f.phase === "fly") {
    if (c.menuPressed() || c.sampler.lost) {
      s.game.audio.clear();
      changePhase(f, "hold");
      bindFlight(s, false);
      syncFlight(s);
      return;
    }
    if (f.blocked) {
      f.blocked = cmd.heldA || cmd.heldB;
      cmd.laser = cmd.missile = false;
    }
    const a = f.stock,
      l = a.laser,
      m = a.missiles,
      hull = a.hull,
      shield = a.shield,
      issued = f.issued,
      down = f.down;
    flyTick(f,a,dt,cmd);
    sortieSounds(s.game.audio,f,a,l,m,hull,shield,down,dt);
    if (!f.sim && f.phase === "fly" && dry(f, a)) {
      beginBoarding(s);
      bindFlight(s, false);
      return;
    }
    if (f.phase !== "fly") bindFlight(s, false);
    if (
      !f.sim &&
      (l !== a.laser ||
        m !== a.missiles ||
        hull !== a.hull ||
        a.shield < shield ||
        issued !== f.issued ||
        down !== f.down ||
        f.phase !== "fly" ||
        f.clock - (f.lastSync || 0) >= 1.5)
    )
      syncFlight(s);
    return;
  }
  f.age += dt;
  if (f.phase === "result") stepSparks(f, dt);
  const rects = f.rects || [],
    hit = rects.find((r) => c.clicked(r))?.key;
  if (f.age < 0.18) return;
  if (
    c.nav === "left" ||
    c.nav === "right" ||
    c.anyPressed(["arrowleft", "arrowright"])
  )
    f.focus = (f.focus + 1) % Math.max(1, rects.length);
  const choose = hit || (c.confirmPressed() ? rects[f.focus]?.key : null);
  if (choose === "start") {
    if (!f.sim && f.stock.hull <= 0) {
      f.result = "lost";
      changePhase(f, "result");
    } else {
      changePhase(f, "morph");
      s.game.audio?.play?.("morphSeal", 0.85, 0);
    }
    bindFlight(s, false);
    syncFlight(s);
    return;
  }
  if (choose === "resume") {
    deliverControls(s);
    return;
  }
  if (!f.sim) {
    // 1.6.2 · «Retirarse» con la fase cerrada es la salida limpia del asedio: se conserva
    // la fase ganada y la nave vuelve a la órbita de origen, sin repetir lo derrotado.
    if (choose === "finish" && f.siege?.key === "guns" && f.result === "won") {
      // El usuario confirmó «Aterrizar en estación»: persistir ese destino antes de
      // empezar la cinemática, para que la llegada no se degrade al flujo genérico.
      if (s.viaje?.ticket) s.viaje.ticket.landFortress = true;
      changePhase(f, "stationLanding");
      f.landingStartX = f.x;
      f.landingStartY = f.y;
      bindFlight(s, false);
      syncFlight(s);
      return;
    }
    if (choose === "retire" || choose === "finish" || (choose === "withdraw" && f.siege && f.result === "won")) {
      const outcome = choose === "withdraw" ? "won" : choose === "retire" ? "retired" : f.result;
      const continueSiege = choose === "finish" && f.siege && f.result === "won";
      if (settleLeg(s, outcome, continueSiege)) {
        s.game.audio?.stopMorph?.();
        s.game.audio?.play?.("morphFold", 0.76, 0, 0.90);
        bindFlight(s, false);
        s.consoleHeld = true;
      }
    } else if (
      f.phase === "hold" &&
      !dry(f, f.stock) &&
      (c.menuPressed() || c.padBack())
    )
      deliverControls(s);
    return;
  }
  if (choose === "exit" || c.menuPressed() || c.padBack()) stopSim(s);
}
