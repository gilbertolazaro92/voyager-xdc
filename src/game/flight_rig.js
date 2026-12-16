/** Cuatro movimientos de una sola nave: coraza, alas, tambor dorsal y carril ventral. */
import { clamp } from "./util.js";
import { block as R } from "./panel_ink.js";
import { drawText } from "./assets.js";
import { drawAfilada, drawAfiladaDirect, afiladaPose, FIGHTER_SCALE } from "./alcaudon_art.js";
import { TRACK } from "./flight_model.js";
export const RIG_TIME = 3.6;
const ease = (u) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  },
  part = (v, a, b) => ease((v - a) / (b - a));
export function rigPose(f, a, progress = 1) {
  // Dos vueltas enteras: al entregar el control el primer paso de f.spin continúa con la misma cara.
  return afiladaPose(
    progress,
    f.phase === "morph" ? progress * (4 * Math.PI) : f.spin,
    1 - f.rail / TRACK.reload,
    a.missiles,
  );
}
export function rigCamera(f) {
  const p = clamp(f.age / RIG_TIME, 0, 1),
    close = part(p, 0.7, 1);
  // El último cuadro conserva la misma escala de vuelo: evita el salto visual que hacía parecer que el Alcaudón desaparecía al entregar el control.
  return { x: 202 + (f.x - 202) * close, y: 107 + (f.y - 107) * close, k: 1.6 + 2.7 * (1 - close), p };
}
const ink = "#192937",
  charcoal = "#364852",
  lit = "#e9e3c8",
  orange = "#f3ab6c",
  cold = "#a2eee1";
export function fighterArt(c, x, y, k, f, a, progress = 1, livery=null) {
  const flash = f.phase === "fly" ? clamp((f.laserCD - 0.11) / 0.07, 0, 1) : 0;
  drawAfilada(
    c,
    x,
    y,
    FIGHTER_SCALE * k,
    rigPose(f, a, progress),
    f.clock + (f.phase === "morph" ? f.age : f.phase === "alert" || f.phase === "brief" ? 0 : RIG_TIME),
    flash, livery,
  );
}
export function fighterArtDirect(c, x, y, k, f, a, progress = 1, livery = null) {
  const flash = f.phase === "fly" ? clamp((f.laserCD - 0.11) / 0.07, 0, 1) : 0;
  drawAfiladaDirect(
    c,
    x,
    y,
    FIGHTER_SCALE * k,
    rigPose(f, a, progress),
    f.clock + (f.phase === "morph" ? f.age : f.phase === "alert" || f.phase === "brief" ? 0 : RIG_TIME),
    flash,
    livery,
  );
}
export function rigSlate(c, w, h, s, f) {
  const en = s.game.i18n.language === "en",
    t = (a, b) => (en ? b : a),
    p = clamp(f.age / RIG_TIME, 0, 1);
  R(c, 0, 0, w, 18, ink);
  drawText(c, "VT-02 / AC-01", 7, 6, cold);
  drawText(c, t("Cambio de perfil", "Profile change"), w - 7, 6, lit, 1, "right");
  const labels = [
      t("Sellar cabina", "Seal cockpit"),
      t("Extender alas", "Sweep wings"),
      t("Girar tambor", "Spin drum"),
      t("Armar soporte", "Deploy rail"),
    ],
    i = Math.min(3, Math.floor(p * 4));
  drawText(c, "0" + (i + 1) + " / " + labels[i], 8, h - 27, lit);
  for (let j = 0; j < 4; j++) {
    const width = Math.min(24, Math.floor((w - 120) / 4));
    R(c, 8 + j * (width + 2), h - 13, width, 3, j <= i ? orange : charcoal);
  }
  f.rects = [];
  if (s.rigSeen && f.age > 0.25) {
    const r = { key: "skip", x: w - 104, y: h - 31, w: 97, h: 24 };
    f.rects = [r];
    R(c, r.x, r.y, r.w, r.h, ink);
    drawText(c, t("Omitir / A", "Skip / A"), r.x + r.w / 2, r.y + 9, cold, 1, "center");
  }
}
