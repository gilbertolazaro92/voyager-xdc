/** Una pregunta pertenece al objeto guardián de ESTA expedición, no a un perfil o a un contador global. */
import { burstInk, BURST_TIME } from "./robot_response.js";
import { makeRng } from "./util.js";
import { drawText as text } from "./assets.js";
import { block as R, plate } from "./panel_ink.js";
import {
  WATCH,
  guardOf,
  runtime,
  watchShape,
  breakWatch,
} from "./watch_room.js";
import { sentryPortrait } from "./watch_art.js";
import { guardHere } from "./fort_watch.js";
import { markInside, passcodeAnswers, passcodeRooms } from "./fort_inside.js";
const lex = [
  "UMBRA",
  "NIVAL",
  "VANTA",
  "HELIX",
  "LUMEN",
  "ORIEL",
  "ZENIT",
  "VEGA",
  "LIRA",
  "VESTA",
  "NAOS",
  "ARIEL",
];
export function gateCodes(seed, id) {
  let h = (seed ^ 0x6a3ed279) >>> 0;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rand = makeRng(h),
    words = [...lex];
  for (let i = words.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [words[i], words[j]] = [words[j], words[i]];
  }
  return {
    labels: words
      .slice(0, 3)
      .map((w) => w + "-" + String(10 + Math.floor(rand() * 90))),
    right: Math.floor(rand() * 3),
  };
}
export function fortGateAvailable(y) {
  return !!(y?.def?.fortress && y.stage === "walk" && guardHere(y) &&
    passcodeRooms(y.def, y.body).includes(y.node) &&
    !passcodeAnswers(y.progresoRecord, y.body?.id, y.def)[y.node]);
}

/** Abre el mismo reto de clave en algunos drones de las salas de la estación. */
export function gateEnterFort(s) {
  const y = s.yard;
  if (!fortGateAvailable(y) || s.supplyModal || s.paused || s.invOpen || s.viaje || s.mapaAbierto || !s.game.worldVisible) return false;
  const key = [s.starId, y.body.id, y.def.id, y.node].join("/");
  s.supplyModal = {
    kind: "passcode", fort: true, room: y.node, bodyId: y.body.id,
    age: 0, focus: -1, armed: false, rects: [],
    ...gateCodes(y.def.seed, key), soft: softMotion(s), model: "loom",
  };
  s.sia.interrupt();
  s.game.touch.setActive(false);
  if (!s.supplyModal.soft) s.game.audio.play("gateWake", 0.69, -0.12);
  return true;
}

export function softMotion(s) {
  const p = s.game.graphics?.options?.portalMotion;
  return p === "reduce" || (p !== "full" && !!s.game.portal?.systemReduced?.());
}
export function gateEnter(s) {
  const g = guardOf(s);
  if (
    !g?.hp ||
    g.answer ||
    s.supplyModal ||
    s.paused ||
    s.invOpen ||
    s.returning ||
    s.viaje ||
    s.mapaAbierto ||
    !s.game.worldVisible
  )
    return false;
  const a = s.inside,
    key = [s.starId, s.cuerpo.id, a.site || a.orbital, a.room].join("/");
  s.supplyModal = {
    kind: "passcode",
    age: 0,
    focus: -1,
    armed: false,
    rects: [],
    ...gateCodes(s.sistema.seed, key),
    soft: softMotion(s),
    model: g.kind,
  };
  s.sia.interrupt();
  s.game.touch.setActive(false);
  if (!s.supplyModal.soft) s.game.audio.play("gateWake", 0.69, -0.12);
  return true;
}
function held(s, c) {
  return (
    c.anyHeld(["enter", " ", "e", "x"]) ||
    [0, 2].some((i) => c.pad()?.buttons[i]?.pressed) ||
    s.game.mouse?.down ||
    c.touch?.tap?.down
  );
}
export function gateStep(s, d, dt, c, hit) {
  if (!s.game.worldVisible) return;
  const y = d.fort ? s.yard : null,
    g = d.fort ? guardHere(y) : guardOf(s);
  if (!g && !d.result) {
    s.supplyModal = null;
    return;
  }
  if (c.sampler.lost) {
    d.hold = true;
    d.armed = false;
    s.game.audio.clear();
    return;
  }
  if (c.menuPressed() || c.padBack() || hit === "pause") {
    d.hold = !d.hold;
    d.armed = false;
    s.game.audio.clear();
    return;
  }
  if (d.hold) {
    if (hit === "resume" || c.confirmPressed()) {
      d.hold = false;
      d.armed = false;
    }
    return;
  }
  const prev = d.age;
  d.age += dt;
  const readyAt = d.soft ? 0.24 : 1.6;
  if (!d.result && prev < readyAt && d.age >= readyAt)
    s.game.audio.play("relayReady", 0.48);
  if (d.result) {
    const burst = d.fort ? d.burst : s.inside.watch?.burst;
    if (burst) {
      burst.t += dt;
      if (burst.t >= BURST_TIME) {
        if (d.fort) d.burst = null;
        else s.inside.watch.burst = null;
      }
    }
    if (d.age > (d.soft ? 0.38 : 0.9)) {
      s.supplyModal = null;
      s.game.touch.setActive(true);
      s.game.controls.sampler.requireRelease(c.pad());
      s.consoleHeld = true;
    }
    return;
  }
  if (d.age < (d.soft ? 0.24 : 1.6)) return;
  if (!d.armed) {
    if (!held(s, c)) d.armed = true;
    return;
  }
  const nav =
    c.nav ||
    ["left", "right", "up", "down"].find((k) =>
      c.input.wasPressed("arrow" + k),
    );
  if (nav)
    d.focus =
      d.focus < 0 ? 0 : (d.focus + (["left", "up"].includes(nav) ? 2 : 1)) % 3;
  const key = c.input.wasPressed("1")
    ? 0
    : c.input.wasPressed("2")
      ? 1
      : c.input.wasPressed("3")
        ? 2
        : hit?.startsWith("code")
          ? Number(hit[4])
          : c.confirmPressed()
            ? d.focus
            : -1;
  if (!Number.isInteger(key) || key < 0 || key > 2 || g.answer) return;
  d.focus = key;
  g.answer = d.result = key === d.right ? "cleared" : "denied";
  d.age = 0;
  d.armed = false;
  if (d.fort) {
    const room = d.room;
    s.progreso = markInside(s.progreso, y.body.id, { room, answer: g.answer });
    y.progresoRecord = s.progreso[y.body.id];
    if (g.answer === "cleared") {
      d.burst = { t: 0 };
      if (y.fortGuard?.room === room) for(const z of y.fortGuard.units||[])z.pulse=null;
      s.game.audio.play("passAccept", 0.68);
      let scrap = 3;
      for (const box of [s.inventario, s.bodega]) if (scrap && box?.add) scrap -= box.add("scrap", scrap, true);
      if (scrap && s.flightLog) s.flightLog.pending += scrap;
      s.hud?.toast?.(s.game.i18n.t("fortPasswordReward"), "#a5f6d9", 2.6);
    } else {
      s.game.audio.play("passReject", 0.73);
      if (y.fortGuard?.room === room) {
        const target=(y.fortGuard.units||[]).filter(z=>z.hp!==0).reduce((a,z)=>!a||Math.abs(y.eva.x-z.x)<Math.abs(y.eva.x-a.x)?z:a,null);
        if(target)target.facing=Math.sign(y.eva.x-target.x)||1;
      }
    }
  } else {
    const z = runtime(s.inside, g.kind),
      b = watchShape(g, z);
    if (g.answer === "cleared") {
      s.game.audio.play("passAccept", 0.68);
      breakWatch(s, g, z, b, true);
    } else {
      s.game.audio.play("passReject", 0.73);
      z.facing = Math.sign(s.inside.x - b.x) || 1;
    }
  }
}
export function gatePanel(c, w, h, s, d, button) {
  const L = s.game.i18n.language === "en",
    W = Math.min(430, w - 12),
    x = (w - W) >> 1,
    T = (a, b) => (L ? b : a),
    mint = "#a0ddc8",
    gold = "#f0c083",
    ink = "#102331";
  R(c, 0, 0, w, h, "#07151e");
  const bay = Math.max(58, h - 83),
    cx = w * 0.5,
    cy = bay * 0.65;
  for (let j = 0; j < 5; j++) {
    const k = 0.17 + j * 0.185,
      ww = Math.round(W * k),
      hh = Math.round(bay * k),
      xx = Math.round(cx - ww / 2),
      yy = Math.round(cy - hh * 0.61);
    R(c, xx, yy, ww, 2, "#223d46");
    R(c, xx, yy, 2, hh, "#294752");
    R(c, xx + ww - 2, yy, 2, hh, "#294752");
    R(c, xx, yy + hh, ww, 1, "#3e5b59");
  }
  const t = d.soft || d.result ? 1 : Math.min(1, d.age / 1.55),
    rise = t * t * (3 - 2 * t),
    k = Math.min(bay / 58, 2.7);
  const size = Math.max(0.56, k * (0.42 + 0.57 * rise)),
    px = cx + (1 - rise) * 22,
    py = cy - (1 - rise) * 8;
  if (d.result === "cleared") {
    c.save();
    c.translate(cx, cy);
    c.scale(k, k);
    burstInk(c, 0, 0, d.soft ? 0.22 : d.age);
    c.restore();
  } else sentryPortrait(c, d.model, px, py, size, rise > 0.48);

  R(c, x, 5, W, 13, ink);
  text(
    c,
    T("CANAL PRIVADO", "PRIVATE CHANNEL") +
      "  /  " +
      s.game.i18n.t(WATCH[d.model].key),
    x + 6,
    8,
    mint,
  );
  const rack = h - 72;
  R(c, x, rack, W, 68, ink);
  R(c, x, rack, W, 2, gold);
  const title = d.hold
    ? T("Pausa", "Paused")
    : d.result === "cleared"
      ? T(
          "Acceso autorizado. Autodestrucción.",
          "Access granted. Self-destruct.",
        )
      : d.result === "denied"
        ? T(
            "Acceso denegado. Defensa activa.",
            "Access denied. Defence active.",
          )
        : d.age < (d.soft ? 0.24 : 1.6)
          ? T("El guardián despierta.", "The guardian wakes.")
          : T("Identifícate. Contraseña:", "Identify yourself. Passcode:");
  text(c, title, cx, rack + 8, paper(), 1, "center");
  if (d.hold) {
    button(
      c,
      d.rects,
      "resume",
      cx - 46,
      rack + 27,
      92,
      25,
      T("Continuar", "Resume"),
      true,
    );
    return;
  }
  if (!d.result && d.age >= (d.soft ? 0.24 : 1.6)) {
    const bw = Math.floor((W - 16) / 3);
    d.labels.forEach((lab, i) =>
      button(
        c,
        d.rects,
        "code" + i,
        x + 4 + i * (bw + 4),
        rack + 25,
        bw,
        25,
        lab,
        i === d.focus,
      ),
    );
    text(
      c,
      T("Una respuesta. Sin pistas.", "One answer. No hints."),
      cx,
      h - 15,
      "#a7b5b7",
      1,
      "center",
    );
  }
  if (!d.result) button(c, d.rects, "pause", w - 28, 2, 24, 18, "II");
}
const paper = () => "#efe4ca";
