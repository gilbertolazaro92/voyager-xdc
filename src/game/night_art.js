/** Focos de maniobra VT-02. La textura es pequeña y fija; las sombras y las superficies son las actuales. */
import { FLOOD_RANGE, outsideHull, lowLightVisit, workLightTarget, rigPosition, lampMount } from "./night_watch.js";
import { aperture } from "./headlamp_art.js";
import { wallRange } from "./headlamp.js";
import { block as rect } from "./panel_ink.js";
import { L } from "./land_ink.js";
import { clamp } from "./util.js";
const R = FLOOD_RANGE,
  LO = -0.24,
  HI = 2.38,
  AX = 0.97;
export function floodInk(dx, dy) {
  const d = Math.hypot(dx, dy);
  if (d >= R) return 0;
  const a = Math.atan2(dy, dx);
  if (a < LO || a > HI) return 0;
  const b = clamp((a < AX ? (a - LO) / (AX - LO) : (HI - a) / (HI - AX)) * 2.45, 0, 1);
  const edge = clamp((1 - d / R) * 3.2, 0, 1);
  return b * b * (3 - 2 * b) * edge * edge * (3 - 2 * edge) * (1 - (0.47 * d) / R);
}
let film;
function texture() {
  if (film !== undefined) return film;
  film = null;
  try {
    const a = document.createElement("canvas");
    a.width = a.height = 2 * R;
    const c = a.getContext("2d"),
      p = c.createImageData(2 * R, 2 * R),
      d = p.data;
    for (let y = 0; y < 2 * R; y++)
      for (let x = 0; x < 2 * R; x++) {
        const u = floodInk(x + 0.5 - R, y + 0.5 - R);
        if (!u) continue;
        const i = 4 * (y * 2 * R + x);
        d[i] = 249;
        d[i + 1] = 183 + Math.round(38 * u);
        d[i + 2] = 111 + Math.round(65 * u);
        d[i + 3] = Math.round(157 * u);
      }
    c.putImageData(p, 0, 0);
    film = a;
  } catch {}
  return film;
}
// Fallback de doce tintas. Las carreras se preparan una vez, sin drawImage ni otra textura.
// En un WebView sin copia de lienzos no recalculamos miles de ángulos por fotograma.
let bands;
function softBands(c, amount) {
  if (!bands) {
    bands = Array.from({ length: 13 }, () => []);
    for (let y = -R; y < R; y += 3) {
      let last = 0,
        from = -R;
      for (let x = -R; x < R + 3; x += 3) {
        const level = x >= R ? 0 : Math.round(12 * floodInk(x + 1.5, y + 1.5));
        if (level !== last) {
          if (last) bands[last].push([from, y, x - from]);
          from = x;
          last = level;
        }
      }
    }
  }
  c.fillStyle = "#fadaac";
  for (let i = 1; i < bands.length; i++) {
    c.globalAlpha = (0.615 * amount * i) / 12;
    c.beginPath();
    for (const [x, y, w] of bands[i]) c.rect(x, y, w, 3);
    c.fill();
  }
}
function wash(c, p, m, amount) {
  const o = m.eye,
    dir = m.dir;
  if (amount <= 0 || p.tileAtPx(o.x, o.y)) return;
  c.save();
  aperture(c, p, o, dir, LO, HI, R, 2.2);
  c.globalCompositeOperation = "screen";
  c.globalAlpha = amount;
  c.translate(o.x, o.y);
  c.scale(dir, 1);
  c.imageSmoothingEnabled = false;
  const a = texture();
  let painted = false;
  if (a)
    try {
      c.drawImage(a, -R, -R);
      painted = true;
    } catch {
      film = null;
    }
  if (!painted) softBands(c, amount);
  c.restore();
  // Luz rasante en la cara superior del primer bloque visible (no un foco pintado en el HUD).
  // Apenas dos píxeles de piel: nunca se revelan los recursos detrás de la roca.
  c.save();
  c.globalCompositeOperation = "screen";
  for (let x = Math.ceil((o.x - R) / 2) * 2; x <= o.x + R - 2; x += 2) {
    const top = p.surfaceAt(x + 1),
      dx = x + 1 - o.x,
      dy = top - 0.3 - o.y,
      k = floodInk(dir * dx, dy),
      d = Math.hypot(dx, dy);
    if (k < 0.018 || d < 1 || d + 2 >= R || wallRange(p, o.x, o.y, dx / d, dy / d, d) < d - 0.01) continue;
    c.globalAlpha = 0.74 * amount * k;
    rect(c, x, top, 2, 1, "#ffe3a6");
    c.globalAlpha = 0.35 * amount * k;
    rect(c, x, top + 1, 2, 1, "#e9be82");
  }
  // El pequeño vidrio emisor no se oscurece con el cielo. El brazo metálico, sí.
  c.globalAlpha = amount;
  rect(c, o.x + (dir > 0 ? 0 : -2), o.y, 3, 2, "#fff2cc");
  rect(c, o.x + (dir > 0 ? 1 : -2), o.y, 2, 1, "#fffee6");
  c.restore();
}
function fixture(c, m, lit) {
  const a = m.pin,
    b = m.joint,
    e = m.eye,
    d = m.dir;
  L(c, a.x, a.y, b.x, b.y, "#1d2731", 4);
  L(c, b.x, b.y, e.x, e.y, "#26313a", 4);
  L(c, a.x, a.y - 1, b.x, b.y - 1, "#c1bda7", 2);
  L(c, b.x, b.y, e.x, e.y, "#d18e63", 2);
  rect(c, a.x - 2, a.y - 2, 4, 4, "#435664");
  rect(c, a.x - 1, a.y - 2, 2, 1, "#e7d5ae");
  rect(c, e.x - 4, e.y - 2, 8, 5, "#172833");
  rect(c, e.x - 3, e.y - 2, 6, 2, "#9eabac");
  rect(c, e.x + (d > 0 ? -1 : -3), e.y, 5, 2, lit ? "#fff2c9" : "#829491");
  if (lit) rect(c, e.x + (d > 0 ? 1 : -3), e.y, 2, 1, "#fffbe5");
}
export function hullLights(c, s, camX, camY, w, h, housings = false) {
  const a = s.ship;
  const sourceOnly = housings && lowLightVisit(s) && !outsideHull(s);
  if (!outsideHull(s) && !sourceOnly) return;
  const t = rigPosition(s);
  if (t <= 0) return;
  const sx = a.screenX(camX),
    sy = a.y - camY;
  if (sx < -a.w / 2 - R - 10 || sx > w + a.w / 2 + R + 10 || sy < -R - 12 || sy > h + a.h + R) return;
  const on = workLightTarget(s),
    k = on ? clamp((t - 0.12) / 0.88, 0, 1) : 0;
  c.save();
  c.translate(sx - a.x, -camY);
  for (const dir of [-1, 1]) {
    const m = lampMount(a, dir, t);
    if (housings) fixture(c, m, k > 0.1);
    else if (outsideHull(s)) wash(c, s.planet, m, k);
  }
  c.restore();
}
