import { courseDots, flipCourse } from './course_log.js';
/** Plotter de Alondra: posiciones en coordenadas de carta; un toque selecciona pero nunca compra un cruce. */
import { drawText } from "./assets.js";
import { chartButton } from "./atlas_chart.js";
import {
  BAND_SIZE,
  SECTORS,
  STELLAR,
  bearing,
  fare,
  chartedSystem,
} from "./galaxy.js";
import { jumpQuote, engageDrive, OPEN_STARS } from "./jump_drive.js";
import { nextPort, firstLeg, codePanel } from "./bearings.js";
import { THERMOXITE } from "./world.js";
import { HEAT_YIELD } from "./thermoxite.js";
import { spendable } from "./reactor_model.js";
import { makeRng } from "./util.js";
import { starPins } from "./pilot_radar.js";
import { blockadePlan, blockadeLine, canLand, clearedPhases } from "./blockade.js";
const ink = "#e2eee8",
  muted = "#9db6bc",
  gold = "#ffd78b",
  mint = "#8be1ce",
  line = "#31505e",
  night = "#091722",
  panel = "#112631";
const dust = (() => {
  const r = makeRng(0x827fd31);
  return Array.from({ length: 190 }, (_, i) => [r(), r(), i % 5]);
})();
const rect = (x, y, w, h) => ({ x, y, w, h });
const fill = (c, color, x, y, w, h) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const put = (c, text, x, y, col = ink, size = 1, align = "left") =>
  drawText(c, text, x, y, col, size, align);
function ring(c, x, y, r, col) {
  c.strokeStyle = col;
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x + 0.5, y + 0.5, r, 0, Math.PI * 2);
  c.stroke();
}
function corner(c, x, y, w, h, col) {
  for (const a of [0, 1])
    for (const b of [0, 1]) {
      const X = x + a * (w - 1),
        Y = y + b * (h - 1);
      fill(c, col, X - (a ? 3 : 0), Y, 4, 1);
      fill(c, col, X, Y - (b ? 3 : 0), 1, 4);
    }
}
const word = (s, a, b) => (s.game.i18n.language === "en" ? b : a);
function keyBtn(c, r, label, bright = false) {
  chartButton(c, r, label, bright);
  return r;
}
export function showGalaxy(s) {
  s.galView = { index: s.atlas.byId[s.navMark || s.starId].i, detail: null };
  s.chartUi = null;
  s.gesture.reset();
}
export function backChart(s) {
  if (s.galView.detail) s.galView.detail = null;
  else s.galView = null;
  s.chartUi = null;
  s.gesture.reset();
}
export function galaxyHit(s, x, y) {
  const u = s.chartUi;
  if (!u) return null;
  const hit = (r) =>
    r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  for (const k of s.galView.detail
    ? ["back", "jump", "share"]
    : ["back", "route", "prev", "next", "ports", "detail"])
    if (hit(u[k])) return k;
  if (s.galView.detail) return null;
  let d = 13,
    best = null;
  for (const p of u.stars || []) {
    const a = Math.hypot(x - p.x, y - p.y);
    if (a < d) {
      d = a;
      best = "star:" + p.i;
    }
  }
  return best;
}
export function stepGalaxy(s, c, dt) {
  const v = s.galView,
    evt = s.gesture.step(dt),
    a = evt?.target;
  if (a === "back") {
    backChart(s);
    return;
  }
  if (v.detail) {
    v.detail.age += dt;
    if (c.sampler.lost) {
      backChart(s);
      return;
    }
    if (a === "share" || c.input.wasPressed("c") || c.padEdge(2)) {
      codePanel(s.game, s.atlas.byId[v.detail.id]);
      return;
    }
    if (a === "jump" || c.confirmPressed()) engageDrive(s, v.detail.id);
    return;
  }
  if(a==='route'||c.input.wasPressed('v')||c.padEdge(10)){flipCourse(s);return;}
  if (c.input.wasPressed("g") || c.padEdge(5)) {
    backChart(s);
    return;
  }
  if (a === "ports" || c.input.wasPressed("r") || c.padEdge(4)) {
    v.index = nextPort(
      s.atlas,
      s.atlas.byId[s.starId],
      s.atlas.stars[v.index],
    ).i;
    return;
  }
  if (a?.startsWith("star:")) {
    v.index = Number(a.slice(5));
    return;
  }
  const d = c.mapPadStep(),
    prev =
      a === "prev" ||
      d < 0 ||
      ["arrowleft", "a", "arrowup", "w"].some((k) => c.input.wasPressed(k)),
    next =
      a === "next" ||
      d > 0 ||
      ["arrowright", "d", "arrowdown", "s"].some((k) => c.input.wasPressed(k));
  if (prev || next) {
    v.index =
      (v.index + (prev ? -1 : 1) + s.atlas.stars.length) % s.atlas.stars.length;
    return;
  }
  if (a === "detail" || c.confirmPressed() || c.inspectPressed()) {
    const star = s.atlas.stars[v.index],
      sys =
        star.id === s.starId
          ? s.sistema
          : chartedSystem(star, s.game.state.planetType,s.distant[star.id]),
      planets = sys.bodies.filter((b) => b.kind === "planeta");
    const hot = planets.filter((b) => b.zone === "hot"),
      current = star.id === s.starId,
      records = current ? s.progreso : s.distant[star.id] || {},
      audit = hot.map((b) =>
        current && b.id === s.cuerpo.id
          ? s.heatVeins.reduce(
              (n, v) =>
                n +
                (s.planet.tileAt(v.tx, v.ty) === THERMOXITE ? HEAT_YIELD : 0),
              0,
            )
          : records[b.id]?.thermal,
      );
    const left = audit.every(Number.isInteger)
      ? audit.reduce((a, b) => a + b, 0)
      : null;
    const waypoint =
      fare(s.atlas.byId[s.starId], star) === null
        ? firstLeg(s.atlas, s.atlas.byId[s.starId], star)
        : null;
    v.detail = {
      localOre: left,
      waypoint: waypoint?.id || null,
      id: star.id,
      age: 0,
      hot: planets.filter((p) => p.zone === "hot").length,
      garden: planets.filter((p) => p.type === "garden").length,
      port: sys.yard?.name || "",
      n: planets.length,
      // 1.6.1 · cuántos planetas del sistema son fortaleza. Se lee antes de saltar.
      forts: planets.filter((p) => p.fortress).length,
    };
    s.chartUi = null;
    s.gesture.reset();
  }
}
/** 1.6.2 · Resumen de defensas de las fortalezas de una estrella, ya en una línea corta. */
function fortWords(s, starId, T) {
  const star = s.atlas.byId[starId],
    sys =
      star.id === s.starId
        ? s.sistema
        : chartedSystem(star, s.game.state.planetType, s.distant[star.id]),
    rec = star.id === s.starId ? s.progreso : s.distant[star.id] || {},
    forts = sys.bodies.filter((b) => b.kind === "planeta" && b.fortress);
  if (!forts.length) return "";
  const en = s.game.i18n.language === "en";
  const parts = forts.map((b) => {
    const plan = blockadePlan(sys, b);
    if (!plan) return "";
    const done = clearedPhases(rec, b.id).length;
    return b.name + " " + done + "/3";
  });
  const out = T("Defensas: ", "Defences: ") + parts.filter(Boolean).join("  ");
  return out.length > 68 ? out.slice(0, 66) + "…" : out;
}
function sheet(c, w, h, s, home, star) {
  const T = (a, b) => word(s, a, b),
    f = fare(home, star),
    W = Math.min(w - 8, 382),
    H = Math.min(h - 6, 185),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  fill(c, "rgba(2,8,15,.84)", 0, 0, w, h);
  fill(c, panel, x, y, W, H);
  corner(c, x, y, W, H, mint);
  fill(c, "#263e48", x + 2, y + 2, W - 4, 15);
  put(c, "RI-01 / " + T("FICHA DE RUMBO", "BEARING CARD"), x + 9, y + 6, mint);
  put(
    c,
    star.id + " / " + SECTORS[star.sector],
    x + W - 9,
    y + 6,
    gold,
    1,
    "right",
  );
  put(c, star.name, x + 10, y + 22, ink, 2);
  put(
    c,
    "NAV " + bearing(s.atlas, star),
    x + W - 10,
    y + 25,
    muted,
    1,
    "right",
  );
  fill(c, line, x + 9, y + 42, W - 18, 1);
  const d = s.galView.detail,
    q = jumpQuote(s, star),
    available = !q.why,
    msg = {
      here: T("Aquí está Alondra.", "Alondra is here."),
      closed: T(
        "Cartografiado. Aún no está abierto.",
        "Charted. Not yet open.",
      ),
      range: T(
        "Fuera del radio. Busca una escala.",
        "Out of range. Choose a stopover.",
      ),
      core: T(
        "Instala el RI-01 en Alondra.",
        "Install the RI-01 aboard Alondra.",
      ),
      orbit: T(
        "Se requiere una órbita navegable.",
        "A navigable orbit is required.",
      ),
      short:
        T("Carga insuficiente. Faltan ", "Insufficient charge. Need ") +
        Math.abs(q.left || 0),
    };
  put(
    c,
    T("Puerto: ", "Port: ") + (d.port || T("ninguno", "none")),
    x + 10,
    y + 49,
    d.port ? mint : muted,
  );
  // Una sola línea: si el sistema tiene fortaleza se dice en su lugar, sin mover la rejilla.
  // 1.6.2 · Con bloqueo, la línea cuenta lo que falta de cada fortaleza; si no cabe, el recuento.
  const fortShort = d.forts ? fortWords(s, d.id, T) : "";
  put(
    c,
    d.forts
      ? fortShort || T("Fortaleza: ", "Fortress: ") + d.forts +
          T(" planeta(s) con defensas en órbita.", " planet(s) with orbital defences.")
      : `${d.n} ` +
          T("planetas / ", "planets / ") +
          d.hot +
          T(" calientes / ", " hot / ") +
          d.garden +
          T(" templados", " mild"),
    x + 10,
    y + 61,
    d.forts ? "#ff9378" : muted,
  );
  const gutter = (W - 20) / 3,
    by = y + 76;
  [
    [T("Reserva", "Reserve"), q.charge],
    [T("Ida", "Fare"), q.cost ?? "--"],
    [T("Llegada", "Arrival"), q.left !== null && q.left >= 0 ? q.left : "--"],
  ].forEach(([lab, num], i) => {
    const bx = x + 9 + i * gutter;
    fill(c, "#0b1d29", bx, by, gutter - 2, 26);
    put(c, lab, bx + 5, by + 3, muted);
    put(c, String(num), bx + 5, by + 15, i === 1 ? gold : ink);
  });
  const pack = spendable(s.inventario, "termoxita"),
    cargo = spendable(s.bodega, "termoxita");
  const note = d.error
    ? T("No se pudo guardar. No se cobró.", "Could not save. No charge spent.")
    : (q.why === "range" && d.waypoint
        ? T("Fuera de radio. Escala: ", "Out of range. Stop: ") +
          d.waypoint +
          " " +
          s.atlas.byId[d.waypoint].name
        : msg[q.why]) ||
      (q.left < 20 && d.localOre === 0 && q.left + pack + cargo < 20
        ? d.port
          ? T(
              "Sin mineral. ORBE: 10 CR. Saldo: ",
              "No ore. ORBE: 10 CR. Balance: ",
            ) + s.workshop.credits
          : T(
              "Riesgo: sin carga ni mineral para salir.",
              "Risk: no charge or ore for another jump.",
            )
        : "") ||
      (q.left < 20
        ? T(
            "Último tramo: recarga tras llegar.",
            "Last band: recharge after arrival.",
          )
        : T(
            "Salto de ida. El regreso es opcional.",
            "One-way jump. Returning is optional.",
          ));
  put(c, note, x + 10, y + 108, q.why || d.error || q.left < 20 ? gold : mint);
  put(
    c,
    (d.localOre === null
      ? T("Mineral local: sin sondear", "Local ore: unsurveyed")
      : T("Termoxita local: ", "Local thermoxite: ") + d.localOre) +
      (d.port ? " / ORBE: 20 TX = 10 CR" : ""),
    x + 10,
    y + 121,
    muted,
  );
  const by2 = y + H - 27,
    back = keyBtn(c, rect(x + 8, by2, 65, 21), T("Volver", "Back"));
  const jump = available
    ? keyBtn(
        c,
        rect(x + W / 2 - 42, by2, 84, 21),
        T("Saltar -", "Jump -") + q.cost,
        true,
      )
    : null;
  const share = keyBtn(
    c,
    rect(x + W - 86, by2, 78, 21),
    (s.game.controls.usingPad ? "X: " : "C: ") + T("Código", "Code"),
  );
  return { back, jump, share };
}
export function renderGalaxy(c, w, h, s) {
  const T = (a, b) => word(s, a, b),
    stars = s.atlas.stars,
    home = s.atlas.byId[s.starId],
    star = stars[s.galView.index],
    chosen = s.galView.index,
    sp = STELLAR[star.spec],
    cost = fare(home, star),
    visited = star.id === home.id || !!s.distant[star.id];
  fill(c, night, 0, 0, w, h);
  const wide = w >= 415,
    side = wide ? 146 : 102,
    px = w - side - 6,
    top = 26,
    bottom = h - 34,
    X = 5,
    Y = top,
    pw = px - X - 4,
    ph = bottom - top;
  fill(c, "#192f3c", 0, 0, w, 19);
  fill(c, mint, 0, 0, 3, 19);
  put(c, T("ATLAS / GALAXIA", "ATLAS / GALAXY"), 8, 6, ink);
  put(
    c,
    `${Object.keys(s.distant).length + 1} / 32   NAV 01`,
    w - 8,
    6,
    mint,
    1,
    "right",
  );
  c.save();
  c.beginPath();
  c.rect(X, Y, pw, ph);
  c.clip();
  fill(c, "#0c202c", X, Y, pw, ph);
  for (const [a, b, k] of dust) {
    const dx = X + a * pw,
      dy = Y + b * ph;
    fill(c, k < 2 ? "#416270" : "#203b48", dx, dy, 1, 1);
  }
  const scale = Math.min((pw - 25) / 106, (ph - 17) / 51),
    cx = X + pw / 2,
    cy = Y + ph / 2,
    ax = (x) => Math.round(cx + (x - 49) * scale),
    ay = (y) => Math.round(cy + (y - 21) * scale),
    sx = ax(home.x),
    sy = ay(home.y);
  for (let j = 0; j < 4; j++) {
    let x = ax((j % 2 ? 56 : 0) + 21),
      y = ay(j < 2 ? -1 : 41);
    put(c, "0" + (j + 1), x, y, "#42606a", 1, "center");
  }
  for (let i = 1; i <= 3; i++)
    ring(
      c,
      sx,
      sy,
      BAND_SIZE * i * scale,
      ["", "#517d72", "#44656c", "#36535f"][i],
    );
  for (let a = X; a < X + pw; a += 5) fill(c, "#35505b", a, ay(21), 2, 1);
  for (let a = Y; a < Y + ph; a += 5) fill(c, "#35505b", ax(49), a, 1, 2);
  if(s.course?.show)courseDots(c,s.course.space,id=>{const b=s.atlas.byId[id];return b&&{x:ax(b.x),y:ay(b.y)};});
  const points = [];
  for (const b of stars) {
    const x = ax(b.x),
      y = ay(b.y),
      col = STELLAR[b.spec].color;
    points.push({ i: b.i, x, y });
    fill(c, "#28414c", x - 2, y - 2, 5, 5);
    fill(c, col, x - 2, y, 5, 1);
    fill(c, col, x, y - 2, 1, 5);
    fill(c, "#fff2cb", x, y, 1, 1);
    if (b.port) {
      fill(c, gold, x + 3, y + 4, 5, 1);
      fill(c, gold, x + 3, y + 2, 1, 3);
      fill(c, gold, x + 7, y + 2, 1, 3);
    }
    const pilotPin=s.game?.crew?.active&&s.game.crew.fleet.mark;
    if(b.id===pilotPin?.star){fill(c,'#edbc77',x+5,y-7,5,1);fill(c,'#edbc77',x+9,y-7,1,5);}
    if (b.id === s.navMark) {
      fill(c, "#efb5d2", x - 7, y - 7, 6, 2);
      fill(c, "#efb5d2", x - 7, y - 7, 1, 7);
    }
    if (s.distant[b.id]) fill(c, mint, x - 2, y + 5, 5, 1);
    if (b.id === home.id) {
      ring(c, x, y, 5, mint);
      fill(c, mint, x - 1, y - 8, 3, 2);
    }
    if (b.i === chosen) corner(c, x - 7, y - 7, 15, 15, ink);
  }
  // Señales de otros pilotos: una estrella marcada, no un planeta inventado.
  // El atlas no dice en qué cuerpo del sistema está nadie.
  const señales = s.game?.crew?.active ? starPins(s.game.crew) : new Map();
  for (const row of señales.values()) {
    const b = s.atlas.byId[row.star];
    if (!b) continue;
    const x = ax(b.x),
      y = ay(b.y);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      fill(c, "#a9e6ff", x + Math.round(Math.cos(a) * 7), y + Math.round(Math.sin(a) * 7), 1, 1);
    }
    fill(c, "#a9e6ff", x - 6, y - 6, 3, 1);
    if (row.names.length > 1) fill(c, "#a9e6ff", x + 4, y - 6, 2, 1);
  }
  c.restore();
  corner(c, X, Y, pw, ph, line);
  fill(c, panel, px, top, side, ph);
  fill(c, sp.color, px, top, 3, ph);
  const tx = px + 7;
  put(c, SECTORS[star.sector] + " / " + star.id, tx, top + 6, muted);
  put(c, star.name, tx, top + 19, sp.color, wide ? 2 : 1);
  const y = top + (wide ? 40 : 32);
  put(
    c,
    T("Clase ", "Class ") +
      sp.type +
      (star.port ? " / " + T("Puerto", "Port") : ""),
    tx,
    y,
    ink,
  );
  put(
    c,
    home === star
      ? T("Aquí / Alondra", "Here / Alondra")
      : visited
        ? T("Visitado", "Visited")
        : T("Detectado", "Detected"),
    tx,
    y + 13,
    mint,
  );
  if (ph > 90) {
    fill(c, line, tx, y + 25, side - 14, 1);
    put(
      c,
      cost === null
        ? T("Fuera de radio", "Out of range")
        : cost === 0
          ? T("Sistema actual", "Current system")
          : T("Ida: ", "Fare: ") + cost,
      tx,
      y + 32,
      gold,
    );
  }
  if (ph > 152 && star.i >= OPEN_STARS)
    put(c, T("Sólo consulta", "Survey only"), tx, y + 47, muted);
  const aquí = señales.get(star.id);
  if (aquí && ph > 118) {
    put(
      c,
      T("Pilotos ahora", "Pilots now") + ": " + aquí.names.length,
      tx,
      bottom - 30,
      "#a9e6ff",
    );
  }
  if (ph > 128)
    put(
      c,
      "RI-01  " + (s.reactor?.charge || 0) + "/100",
      tx,
      bottom - 14,
      muted,
    );
  const by = h - 26,
    back = keyBtn(c, rect(5, by, wide ? 84 : 67, 21), T("Sistema", "System")),
    prev = keyBtn(c, rect(back.x + back.w + 4, by, 26, 21), "<"),
    next = keyBtn(c, rect(prev.x + 30, by, 26, 21), ">"),
    detail = keyBtn(
      c,
      rect(w - (wide ? 111 : 82), by, wide ? 106 : 77, 21),
      T("Ficha", "Details"),
      true,
    );
  const pw2 = Math.min(84, detail.x - next.x - next.w - 6),
    ports = keyBtn(
      c,
      rect(Math.round((next.x + next.w + detail.x - pw2) / 2), by, pw2, 21),
      (wide ? (s.game.controls.usingPad ? "LB: " : "R: ") : "") +
        T("Puertos", "Ports"),
    );
  if (ph > 155) {
    fill(c, line, tx, y + 52, side - 14, 1);
    put(c, T("Anillos RI-01", "RI-01 bands"), tx, y + 60, muted);
    [20, 40, 60].forEach((n, i) => {
      const x = tx + i * Math.floor((side - 12) / 3);
      fill(
        c,
        ["#31594e", "#304e51", "#2c414a"][i],
        x,
        y + 72,
        Math.floor((side - 12) / 3) - 2,
        12,
      );
      put(c, n, x + 4, y + 75, n <= s.reactor.charge ? mint : muted);
    });
  }
  const route=rect(Math.round(w*.5)-40,1,80,17);if(!s.galView.detail&&s.course)keyBtn(c,route,(s.game.controls.usingPad?'L3: ':'V: ')+T('Ruta ','Trail ')+(s.course.show?'ON':'OFF'),s.course.show);
  return s.galView.detail
    ? sheet(c, w, h, s, home, star)
    : { back, route, prev, next, ports, detail, stars: points };
}
