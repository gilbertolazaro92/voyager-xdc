/** Montaje sobre un solo tiempo de partitura. El menú tras el barrido utiliza
 * su propio dibujante, pero no acepta entrada hasta el cambio real de escena. */
import { ease, FilmLand } from "./intro_land.js";
import { typeWidth, typeWrap, typeLine } from "./intro_type.js";
import { drawFilmKeys, filmKeys } from "./intro_cabin.js";
import { TitleBackdrop, flightMenu } from "./flight_console.js";
import { makeCanvas, logoCanvas, logoReady } from "./assets.js";
import { NaveAlondra } from "./alondra_model.js";
const { round, min, max } = Math;
const words = {
  es: [
    "Bienvenido,",
    "viajero",
    "Aquí comienza el viaje más asombroso de tu vida:",
    "explora",
    "combate",
    "construye",
    "encuentra!",
  ],
  en: [
    "Welcome,",
    "traveler",
    "The most amazing journey of your life begins here:",
    "explore",
    "fight",
    "build",
    "discover!",
  ],
};
export function captionAt(t, lang) {
  const a = words[lang] || words.es;
  if (t >= 24) return [];
  if (t < 4) return a.slice(0, t < 1 ? 1 : 2);
  return [a[t < 8 ? 2 : t < 12 ? 3 : t < 16 ? 4 : t < 20 ? 5 : 6]];
}
function intertitle(c, w, h, t, lang) {
  const a = captionAt(t, lang);
  if (!a.length) return;
  const x = round(w * 0.0625),
    cream = "#fff2cf",
    copper = "#ffb379",
    y = round(h * 0.245),
    k = max(2, min(4, Math.floor(h / 94))),
    large = k + 2;
  c.save();
  if (t < 4) {
    c.globalAlpha = 0.33 + 0.67 * ease(0, 0.55, t);
    typeLine(c, a[0], x, y, k, cream);
    if (a.length > 1) {
      c.globalAlpha = ease(1, 1.4, t);
      const s = min(large + 1, Math.floor((w * 0.67) / typeWidth(a[1], 1)));
      typeLine(c, a[1], x, y + 9 * k + 4, max(2, s), copper);
    }
  } else if (t < 8) {
    const width = max(w * 0.57, min(w * 0.77, 230)),
      lines = typeWrap(a[0], k, width);
    c.globalAlpha = 0.42 + 0.58 * ease(4, 4.32, t);
    lines.forEach((v, i) => typeLine(c, v, x, y + i * 10 * k, k, cream));
  } else {
    const s = max(2, min(large, Math.floor((w * 0.64) / typeWidth(a[0], 1))));
    c.globalAlpha = 0.45 + 0.55 * ease(t - (t % 4), t - (t % 4) + 0.32, t);
    typeLine(c, a[0], x, y + round(h * 0.075), s, copper);
  }
  c.restore();
}
// Borde de popa por fila del mismo sprite RGBA que pasa en primer plano. La
// máscara toca el casco, no corre por delante del avión ni deja estela óptica.
function passModel() {
  const im = makeCanvas(240, 127),
    c = im.getContext("2d");
  NaveAlondra.draw(c, 117, 115, {
    gear: 0,
    hatch: 0,
    ramp: 0,
    engine: 0,
    rcs: 0,
    pilot: 1,
    lights: true,
    time: 1,
    altitude: 400,
  });
  const { data } = c.getImageData(0, 0, im.width, im.height),
    aft = [];
  let first = -1,
    last = 0;
  for (let y = 0; y < im.height; y++) {
    let x = 0;
    for (; x < im.width; x++) if (data[4 * (y * im.width + x) + 3] > 128) break;
    if (x < im.width) {
      aft[y] = x + 1;
      if (first < 0) first = y;
      last = y;
    }
  }
  for (let y = 0; y < im.height; y++) if (aft[y] == null) aft[y] = y < first ? aft[first] : aft[y - 1] || 29;
  return { im, aft, first, last };
}
function mask(c, ship, w, h, px, py, scale) {
  const edge = (y) => px + round(scale * ship.aft[max(0, min(ship.aft.length - 1, Math.floor((y - py) / scale)))]);
  c.beginPath();
  c.moveTo(0, 0);
  let last = edge(0);
  c.lineTo(last, 0);
  for (let y = 1; y < h; y++) {
    const next = edge(y);
    if (next !== last) {
      c.lineTo(last, y);
      c.lineTo(next, y);
      last = next;
    }
  }
  c.lineTo(last, h);
  c.lineTo(0, h);
  c.closePath();
  c.clip();
}
export class FilmProjection {
  constructor(scene) {
    this.scene = scene;
    this.land = new FilmLand();
    this.ship = null;
    this.menu = null;
    this.w = 0;
  }
  prepare(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    this.menu = null;
    this.shade = makeCanvas(w, h);
    const c = this.shade.getContext("2d"),
      g = c.createLinearGradient(0, 0, w * 0.84, h * 0.12);
    g.addColorStop(0, "rgba(13,26,39,.51)");
    g.addColorStop(0.56, "rgba(18,28,37,.25)");
    g.addColorStop(1, "rgba(22,29,37,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const v = c.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, "rgba(9,20,34,.15)");
    v.addColorStop(0.7, "rgba(9,20,34,0)");
    v.addColorStop(1, "rgba(9,20,34,.34)");
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
  }
  menuPlate(w, h) {
    if (this.menu) return this.menu;
    const g = this.scene.game,
      im = makeCanvas(w, h),
      c = im.getContext("2d"),
      model = { game: g, index: 0, activeKey: null, time: 0, feedback: 0 };
    new TitleBackdrop(w, h).render(c);
    flightMenu(c, model, g.title.options());
    return (this.menu = im);
  }
  render(c, w, h, t) {
    const scene = this.scene;
    this.prepare(w, h);
    this.land.draw(c, w, h, t);
    c.drawImage(this.shade, 0, 0);
    intertitle(c, w, h, t, scene.es ? "es" : "en");
    const logo = logoCanvas();
    if (t >= 24) {
      c.save();
      const dim = ease(24, 27.5, t);
      c.globalAlpha = dim * 0.68;
      c.fillStyle = "#10182a";
      c.fillRect(0, 0, w, h);
      c.globalAlpha = ease(24, 28.35, t);
      const lw = round(min(w * 0.69, h * 1.47, 365)),
        lh = round((lw * 67) / 272);
      if (logoReady()) c.drawImage(logo, round((w - lw) / 2), round((h - lh) / 2), lw, lh);
      c.restore();
    }
    const F = filmKeys(w, h, scene);
    drawFilmKeys(c, F, scene);
    if (t >= 29.4) {
      this.ship ||= passModel();
      const menu = this.menuPlate(w, h);
      if (t >= 30) {
        const scale = min((w * 0.6) / 240, (h * 0.68) / 127, 1.8),
          sw = round(240 * scale),
          sh = round(127 * scale),
          px = round(-sw + (w + sw) * min(1, (t - 30) * 0.5)),
          py = round(h * 0.5 - sh * 0.46);
        c.save();
        mask(c, this.ship, w, h, px, py, scale);
        c.drawImage(menu, 0, 0);
        c.restore();
        c.drawImage(this.ship.im, px, py, sw, sh);
      }
    }
    return F;
  }
}
