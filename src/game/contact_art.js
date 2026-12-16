/** Pantalla de marcación y desenlaces de los contactos reales. No se muestra sobre la práctica de M-02. */
import { drawText, textWidth } from "./assets.js";
import { block as R, plate, shorten } from "./panel_ink.js";
import { itemIcon } from "./pack_icons.js";
import { L } from "./land_ink.js";
import { reactor } from "./orbital_fx.js";
import { blockadePlan, markPhase, nextPhase } from "./blockade.js";
const bg = "#101f2c",
  ink = "#172e39",
  dark = "#29434b",
  edge = "#587779",
  ivory = "#f7e9cc",
  dim = "#b3c9bd",
  mint = "#a6e8ce",
  amber = "#ffb173";
function word(c, txt, x, y, w, col = ivory, size = 1) {
  drawText(c, shorten(txt, w / size), Math.round(x), Math.round(y), col, size);
}
function buttons(c, f, x, y, w, opts) {
  const gap = 4,
    bw = Math.floor((w - gap * (opts.length - 1)) / opts.length);
  f.focus = Math.min(f.focus, opts.length - 1);
  f.rects = opts.map(([key, label], i) => {
    const r = { key, x: x + i * (bw + gap), y, w: bw, h: 21 };
    plate(c, r, i === f.focus ? "#3d544e" : ink, i === f.focus ? mint : edge);
    if (i === f.focus) R(c, r.x + 2, y + 3, 2, 15, amber);
    drawText(c, shorten(label, bw - 9), r.x + bw / 2, y + 7, ivory, 1, "center");
    return r;
  });
}
// El barrido está construido en coordenadas locales: los tres retornos se distinguen del rumbo estable de la Alondra.
function scope(c, x, y, w, h, age) {
  R(c, x, y, w, h, bg);
  const cx = Math.round(x + w * 0.2),
    cy = Math.round(y + h * 0.58),
    far = Math.ceil(w * 1.23);
  for (let i = 0; i < w; i += 11) for (let j = 0; j < h; j += 9) R(c, x + i, y + j, 1, 1, dark);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const a = Math.sin(age * 1.45) * 0.32;
  for (let i = 1; i <= 4; i++) {
    c.strokeStyle = i === 3 ? edge : dark;
    c.beginPath();
    c.arc(cx, cy, i * w * 0.21, -0.8, 0.78);
    c.stroke();
  }
  L(c, cx, cy, cx + far * Math.cos(a), cy + far * Math.sin(a), edge);
  for (let i = 0; i < 3; i++) {
    const px = Math.round(x + w * (0.63 + i * 0.09)),
      py = Math.round(y + h * [0.46, 0.7, 0.32][i]);
    R(c, px - 3, py, 7, 1, amber);
    R(c, px, py - 3, 1, 7, amber);
    R(c, px, py, 2, 2, ivory);
  }
  L(c, cx - 4, cy - 3, cx + 3, cy, mint);
  L(c, cx - 4, cy + 3, cx + 3, cy, mint);
  c.restore();
}
// En el informe final el radar deja sitio al manifiesto de salvamento o al esquema de remolque.
function readout(c, x, y, w, h, f, visual) {
  R(c, x, y, w, h, bg);
  const cy = Math.round(y + h * 0.5);
  for (let yy = y + 5; yy < y + h - 2; yy += 7) R(c, x + 3, yy, w - 6, 1, "#1a3039");
  if (f.result === "won") {
    const z = visual && visual.reactors[visual.reactors.length - 1];
    if (z) {
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      reactor(c, x + w / 2, cy, visual.time - z.start, Math.min(1, (w - 3) / 70, (h - 4) / 49), z.seed);
      c.restore();
      return;
    }
    const goods = [
      ["scrap", 3],
      ["iron", f.metalKills],
      ["copper", f.metalKills],
    ];
    goods.forEach(([id, n], i) => {
      const xx = Math.round(x + (w * (i + 0.5)) / 3),
        icon = itemIcon(id);
      if (icon) c.drawImage(icon, xx - 6, cy - 12);
      drawText(c, "+" + n, xx, cy + 4, mint, 1, "center");
    });
  } else if (f.result === "lost") {
    const a = x + w * 0.2,
      b = x + w * 0.72;
    L(c, a + 5, cy, b - 3, cy + 3, amber);
    R(c, a - 5, cy - 4, 12, 7, edge);
    R(c, a - 3, cy - 7, 5, 4, ivory);
    R(c, a + 7, cy - 3, 4, 3, mint);
    L(c, b - 6, cy + 3, b + 7, cy + 3, ivory);
    L(c, b - 5, cy, b + 3, cy + 3, dim);
    L(c, b - 5, cy + 6, b + 3, cy + 3, dim);
    if (h > 43) drawText(c, "S0 / D0", x + w / 2, y + h - 14, mint, 1, "center");
  } else {
    const a = f.stock;
    for (const [i, val, cap, col] of [
      [0, a.hull, 100, amber],
      [1, a.shield, 50, mint],
    ]) {
      const yy = cy - 8 + i * 14;
      R(c, x + 6, yy, w - 12, 5, dark);
      R(c, x + 6, yy, ((w - 12) * val) / cap, 5, col);
    }
  }
}
export function contactPanel(c, w, h, s, f, visual = null) {
  const en = s.game.i18n.language === "en",
    t = (a, b) => (en ? b : a);
  const k = s.viaje.ticket,
    W = Math.min(w - 10, 354),
    H = Math.min(h - 8, 158),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  const left = x + 9,
    yy = y + H - 28,
    space = W - 18,
    wide = W >= 282,
    signal = f.phase === "alert",
    hold = f.phase === "hold";
  const back = s.cuerpo.name,
    goal = s.viaje.destino.name,
    plan = f.siege && blockadePlan(s.sistema, s.sistema.porId[f.siege.body]),
    next = plan ? nextPhase(markPhase(s.progreso, plan, f.siege.key), plan) : null,
    nextName = next ? (en ? next.en : next.es) : null;
  R(c, 0, 0, w, h, f.saveError ? "rgba(8,19,28,.34)" : "rgba(8,19,28,.72)");
  plate(c, { x, y, w: W, h: H }, ink, edge);
  R(c, x + 3, y + 3, W - 6, 16, dark);
  word(c, "AC-01  /  " + t("ENLACE ORBITAL", "ORBITAL LINK"), left, y + 8, space - 48, mint);
  drawText(c, "R " + String(k.serial).padStart(2, "0"), x + W - 8, y + 8, dim, 1, "right");
  const dry = !f.stock.laser && !f.stock.missiles && !f.bolts.some((b) => b.k !== "e");
  const title = f.saveError
    ? t("Guardado pendiente", "Save pending")
    : signal
      ? t("Contacto en ruta", "Contact ahead")
      : hold
        ? dry
          ? t("Sin munición", "Out of ammo")
          : t("Vuelo en pausa", "Flight paused")
        : f.result === "won"
          ? t("Ruta despejada", "Route clear")
          : t("Casco a cero", "Hull offline");
  const size = H >= 135 && textWidth(title) * 2 <= space ? 2 : 1;
  word(c, title, left, y + 26, space, ivory, size);
  let aa, bb, opts;
  if (f.saveError) {
    aa = t("No se pudo guardar el punto de ruta.", "Could not save the route checkpoint.");
    bb = t("El vuelo está detenido. Libera espacio.", "Flight is stopped. Free local storage.");
    opts = [["retry", t("Reintentar", "Retry")]];
  } else if (signal) {
    aa = t("Tres firmas por estribor.", "Three signals to starboard.");
    bb = t("Destino: ", "To: ") + goal;
    opts = [
      ["start", t("Desplegar AC-01", "Deploy AC-01")],
      ["retire", t("Retirarse", "Retreat")],
    ];
  } else if (hold) {
    aa = !f.stock.laser&&!f.stock.missiles?t('Última salva en vuelo.','Final salvo in flight.'):t("Retirada a ", "Withdraw to ") + back;
    bb = t("Se conserva el desgaste.", "Damage and spent rounds persist.");
    opts = !f.stock.laser&&!f.stock.missiles&&!dry ? [['resume',t('Resolver salva','Resolve salvo')]] : dry
      ? [["retire", t("Volver al origen", "Return to origin")]]
      : [
          ["resume", t("Seguir", "Resume")],
          ["retire", t("Retirarse", "Retreat")],
        ];
  } else if (f.result === "won") {
    aa = t("3 chatarras", "3 scrap") + " / " + f.metalKills + " Fe / " + f.metalKills + " Cu";
    // En una fortaleza «seguir» abre la siguiente fase sin volver a la órbita;
    // retirarse conserva el avance y deja al piloto en el planeta.
    bb = f.siege
      ? nextName
        ? t("Fase cerrada. Sigue: ", "Phase clear. Next: ") + nextName.toLowerCase()
        : f.siege.key === "guns"
          ? t("Los tres cañones cayeron. Acoplamiento listo.", "All three cannons are down. Docking approach ready.")
          : t("Última fase cerrada.", "Final phase cleared.")
      : t("Continuar a ", "Continue to ") + goal;
    opts = f.siege
      ? [
          ["finish", nextName ? t("Siguiente: ", "Next: ") + nextName : f.siege.key === "guns" ? t("Aterrizar en estación", "Land on station") : t("Seguir a ", "Continue to ") + goal],
          ["withdraw", t("Retirarse", "Withdraw")],
        ]
      : [["finish", t("Recoger y seguir", "Collect and continue")]];
  } else {
    aa = t("Remolque: ", "Tow: ") + s.atlas.byId[s.flightLog.lastPort].name + " / S0";
    bb = t("Casco 0. Carga intacta.", "Hull 0. Cargo retained.");
    opts = [["finish", t("Aceptar remolque", "Accept tow")]];
  }
  const compact = H < 134,
    sy = y + (compact ? 44 : 49),
    bottom = yy - 5,
    showScope = (wide || (W >= 222 && f.result === "won" && visual?.reactors.length)) && !f.saveError;
  let tx = left,
    tw = space;
  if (showScope) {
    const rw = Math.min(102, Math.floor(W * 0.29));
    if (signal) scope(c, left, sy, rw, bottom - sy, f.age);
    else readout(c, left, sy, rw, bottom - sy, f, visual);
    tx += rw + 8;
    tw -= rw + 8;
  }
  if (!compact)
    word(
      c,
      signal ? "RADAR / 03" : hold ? "NAV / 02" : f.saveError ? "SYS / IO" : "NAV / 03",
      tx,
      sy + 2,
      tw,
      amber,
    );
  word(c, aa, tx, sy + (compact ? 2 : 15), tw, ivory);
  word(c, bb, tx, sy + (compact ? 15 : 28), tw, dim);
  if (signal && bottom - sy > (compact ? 36 : 47))
    word(c, t("A: láser  B: buscador", "A: laser  B: seeker"), tx, bottom - 10, tw, mint);
  buttons(c, f, left, yy, space, opts);
}
