/** Puesto de arranque de la VT-02. El parabrisas, sus largueros y el pupitre son
 * una sola cabina a medida del marco. No es la portada ni contiene su logotipo. */
import { R, P, L, O, rnd } from "./land_ink.js";
import { cut, screw } from "./panel_ink.js";
import { drawText, textWidth, makeCanvas } from "./assets.js";
import { typeWidth, typeLine } from "./intro_type.js";
const { round, min, max } = Math;
const C = {
  night: "#101d24",
  shadow: "#1b2a30",
  deck: "#33454a",
  seam: "#5b6e6c",
  skin: "#455955",
  steel: "#81908a",
  iv: "#f2e5c5",
  copper: "#f5ad74",
  burn: "#976047",
  mint: "#abdfc7",
};
function rail(c, x, y, n, dy = 0) {
  for (let j = 0; j < n; j++) R(c, x + j * 4, y + dy * j, 2, 1, j % 5 === 0 ? C.copper : C.seam);
}
function strut(c, w, h, m) {
  c.save();
  if (m) {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  const e = round(w * 0.12),
    f = round(h * 0.44),
    tip = round(h * 0.58);
  P(
    c,
    [
      [0, 0],
      [e + 6, 0],
      [15, f],
      [35, tip],
      [0, tip + 10],
    ],
    C.night,
  );
  P(
    c,
    [
      [0, 0],
      [e, 0],
      [10, f],
      [26, tip],
      [0, tip + 4],
    ],
    C.skin,
  );
  P(
    c,
    [
      [0, 0],
      [e - 9, 0],
      [0, f - 1],
    ],
    C.deck,
  );
  L(c, e - 2, 0, 9, f, C.steel, 2);
  L(c, 9, f, 30, tip, C.seam, 2);
  L(c, e + 5, 0, 14, f, C.burn, 2);
  for (let i = 0; i < 4; i++) {
    const a = (i + 1) / 5,
      x = e * (1 - a) + 5 * a,
      y = f * a;
    screw(c, round(x - 4), round(y));
  }
  c.restore();
}
export function cabinPlate(w, h) {
  const im = makeCanvas(w, h),
    c = im.getContext("2d"),
    r = rnd(2012),
    edge = round(h * 0.58);
  const grad = c.createLinearGradient(0, 0, 0, edge + 18);
  grad.addColorStop(0, "#0a1826");
  grad.addColorStop(0.6, "#213342");
  grad.addColorStop(1, "#676965");
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < w * 1.4; i++) {
    const x = r() * w,
      y = r() * edge,
      cl = r();
    c.globalAlpha = 0.2 + r() * 0.54;
    R(c, x, y, cl > 0.97 ? 2 : 1, 1, cl > 0.63 ? "#ebddbc" : "#8db3be");
    if (cl > 0.993) R(c, x + 1, y - 1, 1, 3, C.iv);
  }
  c.globalAlpha = 1;
  // Limbo de un mundo al otro lado del cristal: sol rasante, estratos y terminador.
  const W = w * 0.97,
    cx = w * 0.78,
    cy = edge + W * 0.94;
  for (let x = 0; x < w; x++) {
    const dx = x - cx,
      y = round(cy - Math.sqrt(max(0, W * W - dx * dx)));
    if (y >= edge + 10) continue;
    R(c, x, y, 1, edge + 13 - y, "#746b65");
    R(c, x, y - 2, 1, 1, "#bc987a");
    R(c, x, y - 1, 1, 1, "#e5b68b");
    R(c, x, y + 1, 1, 1, "#97938a");
  }
  for (let i = 0; i < 48; i++) {
    const x = r() * w,
      y = edge - r() * 8;
    R(c, x, y, 3 + r() * 22, 1, "#818079");
  }
  strut(c, w, h, false);
  strut(c, w, h, true);
  const y = edge - 1;
  R(c, 0, y, w, h - y, C.deck);
  R(c, 0, y, w, 3, C.night);
  R(c, 0, y + 3, w, 2, C.seam);
  R(c, 0, y + 5, w, 1, C.burn);
  for (const side of [-1, 1]) {
    c.save();
    if (side < 0) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const ww = max(21, round(w * 0.11));
    P(
      c,
      [
        [0, y + 8],
        [ww, y + 8],
        [ww + 12, h - 7],
        [0, h - 7],
      ],
      "#2c3d42",
    );
    L(c, ww, y + 9, ww + 12, h - 6, C.seam, 1);
    for (let j = 0; j < 5; j++) {
      const yy = h - 11 - j * 4;
      L(c, 3, yy, ww - 8, yy - 2, "#1a2a32", 2);
    }
    for (let j = 0; j < 3; j++) {
      cut(c, 5 + j * 6, y + 12, 4, 3, j === 1 ? C.mint : C.burn, 1);
    }
    c.restore();
  }
  R(c, 0, h - 4, w, 4, C.night);
  rail(c, 5, h - 2, round((w - 10) / 4));
  // La placa de identificación pertenece al travesaño, no al rótulo del juego.
  const bw = min(152, w * 0.5),
    bx = round((w - bw) / 2);
  P(
    c,
    [
      [bx - 8, 0],
      [bx + bw + 8, 0],
      [bx + bw - 3, 14],
      [bx + 4, 14],
    ],
    C.night,
  );
  R(c, bx + 4, 13, bw - 7, 1, C.seam);
  R(c, bx + 9, 5, 3, 5, C.copper);
  drawText(c, "VT-02 / ALONDRA", w / 2, 4, C.iv, 1, "center");
  screw(c, bx + bw - 12, 5);
  return im;
}
export function cabinLayout(w, h, ready) {
  const pw = min(326, w - 24),
    ph = min(130, round(h * 0.59)),
    x = round((w - pw) / 2),
    y = min(h - ph - 6, round(h * 0.47));
  const gap = 7,
    inset = 12,
    kh = min(53, max(29, round(ph * 0.39))),
    ky = round(y + ph * 0.34),
    kw = Math.floor((pw - inset * 2 - gap) / 2);
  const r1 = { x: x + inset, y: ky, w: ready ? pw - inset * 2 : kw, h: kh },
    r2 = { x: x + inset + kw + gap, y: ky, w: kw, h: kh };
  const sw = 78,
    sh = min(21, ph - kh - 9);
  return {
    panel: { x, y, w: pw, h: ph },
    keys: ready ? [r1] : [r1, r2],
    sound: { x: x + pw - inset - sw, y: y + ph - sh - 4, w: sw, h: sh },
  };
}
function speaker(c, x, y, mute, col) {
  P(
    c,
    [
      [x, y + 3],
      [x + 3, y + 3],
      [x + 6, y],
      [x + 6, y + 10],
      [x + 3, y + 7],
      [x, y + 7],
    ],
    col,
  );
  if (mute) {
    L(c, x + 8, y + 3, x + 12, y + 7, col);
    L(c, x + 12, y + 3, x + 8, y + 7, col);
  } else {
    L(c, x + 9, y + 3, x + 10, y + 5, col);
    L(c, x + 10, y + 5, x + 9, y + 7, col);
    R(c, x + 12, y + 3, 1, 5, col);
  }
}
export function soundKey(c, r, selected, muted, waiting = false) {
  cut(c, r.x, r.y, r.w, r.h, C.night);
  cut(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, selected ? "#4c5550" : "#24363b");
  R(c, r.x + 4, r.y + 1, r.w - 8, 1, selected ? C.copper : C.seam);
  const cy = round(r.y + r.h / 2);
  speaker(c, r.x + 5, cy - 5, muted, muted ? "#dda58c" : C.mint);
  drawText(c, waiting ? "AUDIO >" : muted ? "AUDIO OFF" : "AUDIO ON", r.x + 22, cy - 3, C.iv);
}
function ignitionKey(c, r, label, active, idx, single) {
  const { x, y, w, h } = r,
    k = typeWidth(label, 2) <= w - 15 ? 2 : 1;
  cut(c, x, y + 1, w, h + 1, "#0b171d", 3);
  cut(c, x + 1, y, w - 2, h - 1, active ? "#d5b48c" : "#829b93", 2);
  cut(c, x + 2, y + 2, w - 4, h - 5, active ? "#454a46" : "#30494d", 2);
  R(c, x + 4, y + 3, w - 8, 1, active ? "#66685b" : "#526b66");
  R(c, x + 4, y + h - 5, w - 8, 2, active ? "#a77c5a" : "#57796f");
  const col = active ? C.copper : C.mint;
  R(c, x + 6, y + 6, 7, 2, col);
  R(c, x + 6, y + 8, 7, 1, active ? C.burn : C.seam);
  rail(c, x + w - 27, y + 7, 5);
  const ty = y + Math.round((h - 7 * k) / 2) + 1;
  typeLine(c, label, x + round((w - typeWidth(label, k)) / 2), ty, k, active ? "#ffe5b7" : "#d5ebd8");
  if (h >= 48)
    drawText(
      c,
      single ? "VT-02" : "0" + (idx + 1) + " / " + (idx === 0 ? "ES" : "EN"),
      x + 7,
      y + h - 14,
      active ? "#d6b38e" : "#a0bdb3",
    );
}
export function showCabin(c, w, h, scene, ready) {
  if (!scene.cabin || scene.cabin.width !== w || scene.cabin.height !== h) scene.cabin = cabinPlate(w, h);
  c.drawImage(scene.cabin, 0, 0);
  const F = cabinLayout(w, h, ready),
    { x, y, w: pw, h: ph } = F.panel;
  cut(c, x - 2, y + 3, pw + 4, ph, "#16232b", 4);
  cut(c, x, y, pw, ph, C.seam, 4);
  cut(c, x + 1, y + 1, pw - 2, ph - 2, C.skin, 3);
  cut(c, x + 3, y + 3, pw - 6, ph - 6, "#293c40", 3);
  R(c, x + 10, y + 3, pw - 20, 1, "#72817a");
  for (const dx of [5, pw - 9]) for (const dy of [5, ph - 9]) screw(c, x + dx, y + dy);
  const tx = x + 12,
    ty = y + round(ph * 0.12);
  R(c, tx, ty, 2, 14, C.copper);
  const head = ready ? (scene.es ? "Presentación" : "Presentation") : "Idioma / Language";
  const k = ph >= 120 ? 2 : 1;
  typeLine(c, head, tx + 6, ty + (k === 1 ? 2 : 0), k, C.iv, false);
  const tx2 = tx + typeWidth(head, k) + 14;
  if (tx2 < x + pw - 26) {
    R(c, tx2, ty + 5, x + pw - 17 - tx2, 1, C.seam);
    R(c, x + pw - 18, ty + 4, 3, 3, C.mint);
  }
  F.keys.forEach((r, i) =>
    ignitionKey(
      c,
      r,
      ready ? (scene.es ? "Comenzar" : "Begin") : i === 0 ? "Español" : "English",
      i === scene.index,
      i,
      ready,
    ),
  );
  const py = F.sound.y + round(F.sound.h / 2) - 3;
  drawText(c, "VT-02", tx, py, "#b2b9a7");
  R(c, tx + 35, py + 3, 15, 1, C.seam);
  rail(c, tx + 54, py + 3, 4);
  soundKey(c, F.sound, scene.index === F.keys.length, scene.game.audio.muted);
  return F;
}
export function filmKeys(w, h, scene) {
  const tag = scene.es ? "Saltar" : "Skip",
    prefix = scene.game.controls.usingPad ? "B / " : scene.game.touchDetected ? "" : "ESC / ",
    label = prefix + tag + " / 1 s";
  const sw = textWidth(label) + 15,
    m = max(5, round(min(w, h) * 0.035)),
    kh = max(19, min(25, round(h * 0.088)));
  return {
    sound: { x: m, y: h - m - kh, w: 77, h: kh },
    skip: { x: w - m - sw, y: h - m - kh, w: sw, h: kh },
    label,
  };
}
export function drawFilmKeys(c, F, scene) {
  c.save();
  c.globalAlpha = scene.hold ? 0.94 : 0.81;
  soundKey(c, F.sound, scene.index === 1, scene.game.audio.muted, scene.soundWaiting);
  const r = F.skip;
  cut(c, r.x, r.y, r.w, r.h, C.night);
  cut(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, "#26383c");
  drawText(c, F.label, r.x + r.w / 2, r.y + round((r.h - 7) / 2), C.iv, 1, "center");
  R(c, r.x + 3, r.y + r.h - 3, r.w - 6, 1, C.seam);
  R(c, r.x + 3, r.y + r.h - 3, round((r.w - 6) * scene.hold), 2, C.copper);
  c.restore();
}
