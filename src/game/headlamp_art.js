/** Óptica en coordenadas del mundo o del compartimento. Sin lectura de píxeles, buffers de pantalla ni azar. */
import { grottoGlints } from './grotto_art.js';
import { LIGHT, lampArea, wallRange, catchesLight, penumbra } from "./headlamp.js";
import { TILE } from "./world.js";
import { wrapDelta } from "./util.js";
import { SpriteEVA } from "./eva_model.js";
import { deckPose } from "./watch_room.js";
import { block, plate, U, lampMark } from "./panel_ink.js";
import { drawText } from "./assets.js";

export function aperture(c, p, o, dir, lo, hi, r, skin = .85) {
  const tau = 2 * Math.PI,
    angles = [],
    full = hi - lo > 6.28;
  const steps = full ? 40 : 28;
  for (let i = 0; i <= steps; i++) angles.push(lo + ((hi - lo) * i) / steps);
  // Añadir ambos lados de las esquinas de roca: los rayos uniformes por sí solos saltan un borde fino.
  if (p)
    for (let j = Math.ceil((o.y - r) / TILE); j <= (o.y + r) / TILE; j++)
      for (let i = Math.ceil((o.x - r) / TILE); i <= (o.x + r) / TILE; i++) {
        const dx = (i * TILE - o.x) * dir,
          dy = j * TILE - o.y;
        if (dx * dx + dy * dy >= r * r) continue;
        let a = Math.atan2(dy, dx);
        if (full && a < lo) a += tau;
        if (a <= lo || a >= hi) continue;
        const k = !!p.tileAt(i, j);
        if (k === !!p.tileAt(i - 1, j) && k === !!p.tileAt(i, j - 1) && k === !!p.tileAt(i - 1, j - 1))
          continue;
        angles.push(Math.max(lo, a - 0.0001), a, Math.min(hi, a + 0.0001));
      }
  angles.sort((a, b) => a - b);
  c.beginPath();
  c.moveTo(o.x, o.y);
  for (const a of angles) {
    const dx = Math.cos(a) * dir,
      dy = Math.sin(a),
      d = wallRange(p, o.x, o.y, dx, dy, r);
    const q = d === 0 ? 0 : Math.min(r, d + skin);
    c.lineTo(o.x + dx * q, o.y + dy * q);
  }
  c.closePath();
  c.clip();
}
function gradient(c, x, y, r, stops) {
  if (!c.createRadialGradient) return stops[1][1];
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [k, col] of stops) g.addColorStop(k, col);
  return g;
}
// Máscara pequeña y constante, no una copia del mundo. Se calcula una vez; si el visor no admite lienzos auxiliares se usa el mismo haz con polígonos.
let optic;
function lensMask() {
  if (optic !== undefined) return optic;
  optic = null;
  try {
    const r = LIGHT.reach,
      img = document.createElement("canvas");
    img.width = r;
    img.height = r * 2;
    const c = img.getContext("2d"),
      pix = c.createImageData(r, r * 2),
      v = pix.data;
    for (let y = 0; y < r * 2; y++)
      for (let x = 0; x < r; x++) {
        const X = x + 0.5,
          Y = y - r + 0.5,
          d = Math.hypot(X, Y),
          k = penumbra(d, Math.atan2(Y, X));
        if (!k) continue;
        const t = d / r,
          i = 4 * (x + y * r);
        v[i] = 255 - 27 * t;
        v[i + 1] = 218 - 52 * t;
        v[i + 2] = 152 - 48 * t;
        v[i + 3] = Math.round(158 * k);
      }
    c.putImageData(pix, 0, 0);
    optic = img;
  } catch {}
  return optic;
}
function spill(c, p, o, dir) {
  const r = LIGHT.reach,
    lo = LIGHT.tilt - LIGHT.spread,
    hi = LIGHT.tilt + LIGHT.spread;
  c.save();
  aperture(c, p, o, dir, lo, hi, r);
  c.globalCompositeOperation = "screen";
  const mask = lensMask();
  if (mask) {
    c.save();
    c.translate(o.x, o.y);
    c.scale(dir, 1);
    c.imageSmoothingEnabled = false;
    try {
      c.drawImage(mask, 0, -r);
      c.restore();
      c.restore();
      return;
    } catch {
      optic = null;
    }
    c.restore();
  }
  // Ruta directa: sigue el mismo recorte de roca, aunque el visor no deje copiar nuestra máscara.
  const paint = (width, peak) => {
    c.save();
    c.beginPath();
    c.moveTo(o.x, o.y);
    for (let i = 0; i <= 20; i++) {
      const a = LIGHT.tilt - width + (2 * width * i) / 20;
      c.lineTo(o.x + dir * Math.cos(a) * r * 1.02, o.y + Math.sin(a) * r * 1.02);
    }
    c.closePath();
    c.clip();
    c.globalAlpha = peak;
    c.fillStyle = gradient(c, o.x, o.y, r, [
      [0, "#ffdda0"],
      [0.27, "#ffcd7c"],
      [0.62, "#e7b16a"],
      [0.86, "#936039"],
      [1, "rgba(86,54,33,0)"],
    ]);
    c.fillRect(o.x - r, o.y - r, r * 2, r * 2);
    c.restore();
  };
  paint(LIGHT.spread, 0.12);
  paint(0.46, 0.13);
  paint(0.355, 0.13);
  paint(0.245, 0.14);
  c.restore();
}
function boots(c, p, o) {
  const r = 31;
  c.save();
  aperture(c, p, o, 1, -Math.PI, Math.PI, r);
  c.globalCompositeOperation = "screen";
  c.fillStyle = gradient(c, o.x, o.y, r, [
    [0, "rgba(255,215,142,.37)"],
    [0.44, "rgba(242,179,99,.19)"],
    [1, "rgba(179,126,76,0)"],
  ]);
  c.fillRect(o.x - r, o.y - r, r * 2, r * 2);
  c.restore();
}
function glint(c, p, o, dir, x, y, n = 4) {
  const k = catchesLight(p, o, dir, x, y);
  if (!k) return;
  c.save();
  c.globalAlpha = Math.min(0.98, 1.6 * Math.sqrt(k));
  block(c, x - 1, y, n + 2, 2, "#ac7950");
  block(c, x, y, n, 1, "#ffda8e");
  block(c, x + 1, y - 1, 1, 3, "#fff2bd");
  c.restore();
}

export function caveLight(c, s, cx, cy) {
  if (!s.lampOn) return;
  const area = lampArea(s);
  if (area !== "cave" && area !== "surfaceNight" && area !== "lowLightSurface") return;
  const p = s.planet,
    e = s.player,
    dir = e.facing,
    o = SpriteEVA.lens(e.x, e.y, e.pose());
  c.save();
  c.translate(e.screenX(cx) - e.x, -cy);
  boots(c, p, { x: e.x, y: e.y - 3 });
  spill(c, p, o, dir);
  if (area !== "cave") { c.restore(); return; }
  grottoGlints(c,p,o,dir);
  for (const q of s.ruins || []) {
    if (q.kind !== "dome") continue;
    const x = e.x + wrapDelta(e.x, q.doorX, p.width);
    if (Math.abs(x - o.x) > LIGHT.reach + 4) continue;
    // Chapa de los empalmes que ya dibuja la baliza. Comprobar aire y visión real hasta cada uno, incluso tras picar.
    for (
      let j = Math.max(Math.floor(q.shaftY / TILE), Math.floor((o.y - LIGHT.reach) / TILE));
      j < Math.min(q.ty - 3, Math.ceil((o.y + LIGHT.reach) / TILE));
      j++
    )
      if (!p.tileAt(q.tx - 1, j)) glint(c, p, o, dir, x + 2, j * TILE + 10, 2);
  }
  c.restore();
}
export function deckLight(c, s, W, items) {
  if (!s.lampOn || !lampArea(s)) return;
  const a = s.inside,
    dir = a.dir,
    o = SpriteEVA.lens(Math.round(a.x), 0, deckPose(s));
  c.save();
  c.beginPath();
  if (a.room === "dome") {
    const rim = [
      [0, -4],
      [5, -34],
      [19, -65],
      [48, -87],
      [86, -108],
      [130, -119],
      [174, -122],
      [215, -119],
      [267, -103],
      [304, -75],
      [319, -42],
      [W, -3],
      [W, 3],
      [0, 3],
    ];
    rim.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  } else c.rect(1, -100, W - 2, 105);
  c.clip();
  boots(c, null, { x: a.x, y: -3 });
  spill(c, null, o, dir);
  for (const [id, x] of items) {
    if (id.startsWith("box") || id === "record") continue;
    glint(c, null, o, dir, x - 6, a.orbital ? -51 : -55, 7);
    glint(c, null, o, dir, x + 6, a.orbital ? -17 : -23, 2);
    if (!a.orbital) glint(c, null, o, dir, x - 8, -69, 2);
  }
  if (a.room === "dome") {
    glint(c, null, o, dir, 151, -55, 8);
    glint(c, null, o, dir, 190, -44, 2);
  } else if (a.room === "lab") glint(c, null, o, dir, 238, -76, 12);
  else if (a.room === "spool") glint(c, null, o, dir, 137, -19, 6);
  c.restore();
}
export function lampButtonRect(s, w) {
  if (!lampArea(s) || s.paused || s.invOpen || s.supplyModal || s.mapaAbierto || s.game.settings?.active)
    return null;
  const touch = s.game.touchDetected && !s.game.controls.usingPad;
  return touch
    ? { x: w - 97, y: 29, w: 30, h: 26 }
    : { x: s.inside ? 168 : 139, y: s.inside ? 36 : 52, w: 40, h: 23 };
}
export function lampButton(c, s, r) {
  if (!r) return;
  const on = !!s.lampOn,
    pad = s.game.controls.usingPad,
    touch = s.game.touchDetected && !pad;
  const hot = s.game.mouse?.overRect?.(r) && !touch && !pad;
  plate(c, r, on ? "#493e2d" : hot ? U.face : U.case, on ? "#efc981" : U.rim);
  const x = r.x + (touch ? 7 : 4),
    y = r.y + 5;
  lampMark(c, x, y, on);
  if (!touch) drawText(c, pad ? "R3" : "T", r.x + r.w - 4, r.y + 7, on ? U.sun : U.type, 1, "right");
  block(c, r.x + 4, r.y + r.h - 5, r.w - 8, 2, U.well);
  block(c, r.x + 4, r.y + r.h - 5, on ? r.w - 8 : 3, 2, on ? "#ffd891" : U.rim);
}
