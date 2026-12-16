/** Portada de vuelo. El mostrador usa el modelo de la Alondra; no arranca ni modifica una partida. */
import { drawText, textWidth, logoCanvas, logoReady, makeCanvas } from "./assets.js";
import { makeRng, fbm2, clamp } from "./util.js";
import { NaveAlondra } from "./alondra_model.js";
import { titleSignal, signalCard } from "./title_signal.js";
import { drawBody } from "./celestial.js";
import { U, block, plate, cut, screw, actionKey } from "./panel_ink.js";

// Composición editorial, independiente de la semilla de juego. Se prepara una vez por tamaño.
const moon = { seed: 1407, kind: "luna", tint: "#9a997e", rings: false };
function horizon(w, h) {
  const im = makeCanvas(w, h),
    c = im.getContext("2d");
  const rng = makeRng(3420),
    sky = ["#0e1923", "#101e29", "#14232e", "#182a34", "#1e3039", "#263b42"],
    sea = ["#1d333a", "#28444a", "#385358", "#496164", "#596d6a", "#718178", "#8a9482"],
    clouds = ["#41595b", "#586c68", "#6d7b70", "#909a85", "#a5ad95"];
  block(c, 0, 0, w, h, sky[5]);
  sky.forEach((ink, i) => block(c, 0, Math.floor((i * h) / 8), w, Math.ceil(h / 8) + 1, ink));
  for (let k = 0; k < (w * h) / 510; k++) {
    const x = Math.floor(rng() * w),
      y = Math.floor(rng() * h * 0.76),
      bright = rng();
    block(c, x, y, bright > 0.98 ? 2 : 1, 1, bright > 0.91 ? "#c0cac0" : bright > 0.48 ? "#72888b" : "#475b63");
    if (bright > 0.987) {
      block(c, x - 1, y, 4, 1, "#8a9a94");
      block(c, x, y - 1, 1, 3, "#c0cac0");
    }
  }
  const radius = w * 1.47,
    cx = w * 0.08,
    cy = h * 0.66 + radius,
    start = Math.floor(h * 0.64) - 4;
  for (let yy = start; yy < h; yy++) {
    let last = null,
      x0 = 0;
    for (let x = 0; x <= w; x++) {
      let color = null;
      if (x < w) {
        const dx = x - cx,
          edge = cy - Math.sqrt(Math.max(0, radius * radius - dx * dx)),
          d = yy - edge;
        if (d >= -4) {
          if (d < -2) color = "#41565c";
          else if (d < -0.6) color = "#929880";
          else if (d < 1) color = "#ead4a6";
          else if (d < 2.4) color = "#c0bea0";
          else {
            const f = clamp(d / (h * 0.42), 0, 1),
              bend = d + 0.0013 * dx * dx,
              warp = fbm2(x * 0.014, bend * 0.061, 512, 2),
              n = fbm2(x * 0.029 + 1.8 * warp, bend * 0.1 + 3.1 * warp, 145, 3);
            const vv = clamp(0.82 - 0.65 * f + 0.72 * (n - 0.5), 0, 0.999),
              streak = Math.sin(bend * 0.17 + warp * 11 + n * 4);
            color = streak > 0.39 && n > 0.45 ? clouds[Math.min(4, Math.floor(vv * 5))] : sea[Math.floor(vv * 7)];
          }
        }
      }
      if (last !== color) {
        if (last) block(c, x0, yy, x - x0, 1, last);
        x0 = x;
        last = color;
      }
    }
  }
  return im;
}
let shipCard = null;
function model() {
  if (!shipCard) {
    shipCard = makeCanvas(236, 124);
    NaveAlondra.draw(shipCard.getContext("2d"), 118, 105, {
      scale: 1,
      time: 0.3,
      gear: 0,
      ramp: 0,
      hatch: 0,
      compression: 0,
      pilot: 1,
      engine: 0.07,
      altitude: 400,
    });
  }
  return shipCard;
}
export class TitleBackdrop {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.t = 0;
    this.sheet = null;
  }
  update(dt) {
    this.t += dt;
  }
  render(c) {
    if (!this.sheet || this.sheet.width !== this.w || this.sheet.height !== this.h)
      this.sheet = horizon(this.w, this.h);
    c.drawImage(this.sheet, 0, 0);
  }
}
// En 320×170 caben las nueve teclas y el pie. No hay estados donde Volver o Créditos queden fuera.
export function consoleLayout(w, h, n) {
  const m = h < 196 ? 4 : Math.min(16, Math.max(7, Math.round(w * 0.023))),
    foot = h < 196 ? 12 : 16,
    head = h < 196 ? 13 : 20;
  const maxWidth = Math.min(274, Math.floor(w * 0.54) + 21),
    cw = Math.min(maxWidth, Math.max(192, Math.round(w * 0.445))),
    x = w - m - cw;
  const stride = Math.min(26, Math.floor((h - foot - 2 * m - head - 5) / n)),
    height = head + n * stride + 4,
    top = m + Math.floor((h - foot - 2 * m - height) / 2);
  return {
    m,
    foot,
    head,
    left: x - 2 * m,
    cab: { x, y: top, w: cw, h: height },
    rows: Array.from({ length: n }, (_, i) => ({
      x: x + 5,
      y: top + head + i * stride,
      w: cw - 10,
      h: stride - 1,
    })),
  };
}
export function flightMenu(c, t, opts) {
  const g = t.game,
    w = g.renderer.width,
    h = g.renderer.height,
    i = g.i18n,
    F = consoleLayout(w, h, opts.length),
    { cab, m, head, left, foot } = F;
  t.layout = F;
  c.imageSmoothingEnabled = false;
  const flat = h < 196,
    lx = m + 1,
    available = left - 2;
  // Viñeta de aproximación. El rótulo transparente conserva su rejilla y el encuadre de la consola.
  const cap = i.t('editionName'),
    lineY = flat ? 10 : Math.max(13, Math.round(h * 0.083));
  block(c, lx, lineY, 3, 7, U.orange);
  // En el mínimo horizontal caben dos renglones entre margen y logotipo, no una etiqueta recortada.
  const lines=[''];
  for(const word of cap.split(' ')) {
    const j=lines.length-1, next=lines[j] ? lines[j]+' '+word : word;
    if(lines[j] && textWidth(next)>available-9) lines.push(word); else lines[j]=next;
  }
  lines.forEach((str,j)=>drawText(c,str,lx+7,lineY-4*(lines.length-1)+8*j,U.ivory));
  const barX = lx + Math.max(...lines.map(str=>textWidth(str))) + 12;
  if (barX < lx + available - 3) block(c, barX, lineY + 3, lx + available - barX, 1, U.seam);
  const logo = logoCanvas(),
    lw = Math.min(logo.naturalWidth || 272, available),
    lh = Math.round((lw * 67) / 272);
  if (logoReady()) c.drawImage(logo, lx + Math.floor((available - lw) / 2), lineY + (flat ? 19 : 21), lw, lh);
  const planeW = Math.min(available - 5, 235, Math.round((h - foot) * 0.88)),
    planeH = Math.round((124 * planeW) / 236),
    base = Math.round((h - foot) * 0.605),
    px = lx + Math.round((available - planeW) / 2),
    py = base - Math.round(planeH * 0.44);
  drawBody(
    c,
    moon,
    lx + Math.round(available * 0.83),
    Math.min(py + 1, Math.max(lineY + lh + 18, Math.round(h * 0.39))),
    Math.max(4, Math.min(12, Math.round(available * 0.042))),
  );
  const signal = titleSignal(t.signalTime),
    reduced = g.graphics?.options?.portalMotion === 'reduce' || !!t.motionQuery?.matches;
  const shipY = py + (reduced ? 0 : Math.round(Math.sin(t.time * .75)));
  // Rectángulo de interacción sobre la nave, no sobre su tarjeta ni el panel.
  t.shipRect = { x: px, y: shipY, w: planeW, h: planeH };
  c.drawImage(signalCard(model(), signal, reduced), px, shipY, planeW, planeH);
  const nameY = h - foot - (flat ? 15 : 27),
    name = signal.ac ? "ALCAUDÓN" : "ALONDRA",
    label = signal.ac ? "AC-01" : "VT-02",
    tagW = textWidth(label) + 10;
  cut(c, lx, nameY - 4, tagW, 15, U.paper, 1);
  drawText(c, label, lx + 5, nameY, U.black);
  const tagX = lx + tagW + 3,
    nw = textWidth(name) + 10;
  cut(c, tagX, nameY - 4, nw, 15, U.case, 1);
  drawText(c, name, tagX + 5, nameY, U.type);
  if (!flat && available > textWidth(i.t("expeditionShip")) + 4) {
    const caption = signal.ac ? (i.language === "en" ? "Interceptor profile" : "Perfil de intercepción") : i.t("expeditionShip");
    cut(c, lx, nameY + 12, textWidth(caption) + 8, 11, U.well, 1);
    drawText(c, caption, lx + 4, nameY + 14, U.dim);
  }
  // Chasis y lengüeta de selección; cada rectángulo publicado ES la propia tecla.
  plate(c, cab, U.case, U.shade);
  const { x, y, w: cw } = cab;
  block(c, x + 2, y + 3, 2, head - 5, U.rust);
  block(c, x + 6, y + (flat ? 4 : 6), 2, 5, U.orange);
  drawText(c, i.t(t.mode==='play'?"soloMenu":"flightConsole"), x + 12, y + (flat ? 3 : 6), U.sun);
  const cnt = String(t.index + 1).padStart(2, "0") + "/" + String(opts.length).padStart(2, "0");
  drawText(c, cnt, x + cw - 12, y + (flat ? 3 : 6), U.dim, 1, "right");
  if (!flat) {
    screw(c, x + cw - 7, y + 6);
    block(c, x + 5, y + head - 3, cw - 10, 1, U.well);
  } else block(c, x + cw - 7, y + 4, 2, 3, U.mint);
  for (let j = 0; j < opts.length; j++) {
    const active = j === t.index,
      hit = t.activeKey === opts[j].id && t.feedback > 0;
    if(opts[j].disabled)c.globalAlpha=.55;
    actionKey(c, F.rows[j], opts[j], active, hit && opts[j].id === "seed", hit && t.feedback > 0.47);
    if(opts[j].disabled)c.globalAlpha=1;
  }
  // El pie no comparte línea con los botones; tres lecturas con blancos reservados.
  const fy = h - foot;
  block(c, 0, fy, w, foot, U.night);
  block(c, 0, fy, w, 1, U.seam);
  const by = fy + Math.floor((foot - 7) / 2) + 1;
  drawText(c, g.version, m, by, U.dim);
  drawText(
    c,
    i.t(g.controls.usingPad ? "menuPad" : g.touchDetected ? "menuTouch" : "menuKeys"),
    w / 2,
    by,
    U.type,
    1,
    "center",
  );
  drawText(c, Math.round(g.fps || 60) + " FPS", w - m, by, U.mint, 1, "right");
  return F.rows;
}
