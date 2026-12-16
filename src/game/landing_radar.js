import { U, plate, sign, block } from "./panel_ink.js";
/** Radar pasivo: extrapola el frenado sin escribir en la nave ni en el terreno. */
import { NaveAlondra } from "./alondra_model.js";
import { MODEL_SCALE, surfaceSpan } from "./actor_terrain.js";
import { drawText, makeCanvas } from "./assets.js";
import { wrap, wrapDelta } from "./util.js";

const S = MODEL_SCALE,
  G = NaveAlondra.geom,
  KEY = "voyager.radar.v1";
const MINT = "#97f4d5",
  AMBER = "#ffcd80",
  RED = "#ff8f7e",
  INK = "#d8e9eb";
const PHASES = new Set(["flight", "braking", "descent", "flare"]);

export class LandingRadar {
  constructor() {
    this.enabled = true;
    try {
      this.enabled = globalThis.localStorage?.getItem(KEY) !== "off";
    } catch {
      /* webxdc opaco */
    }
    this.diagrams = new Map();
    this.reset();
  }
  reset() {
    this.reading = null;
    this.next = 0;
  }
  toggle() {
    this.enabled = !this.enabled;
    this.reset();
    try {
      globalThis.localStorage?.setItem(KEY, this.enabled ? "on" : "off");
    } catch {
      /* en memoria */
    }
  }
  scan(ship) {
    const p = ship.planet;
    // El frenado real usa v *= exp(-5.8*dt) durante 0.89 s. No proyectar a través de un risco.
    const remaining =
      ship.phase === "braking" ? Math.max(0, 0.89 - ship.elapsed) : ship.phase === "flight" ? 0.89 : 0;
    const dx = (ship.vx * (1 - Math.exp(-5.8 * remaining))) / 5.8;
    let x = ship.x;
    for (let i = 1, n = Math.ceil(Math.abs(dx) / 4); i <= n; i++) {
      const next = wrap(ship.x + (dx * i) / n, p.width);
      if (ship.y > ship.groundBelow(next) - 1) break;
      x = next;
    }
    const datum = ship.groundBelow(x);
    const support = (side) => ({ x: wrap(x + (side < 0 ? -48 : 84) * S, p.width), y: ship.skid(x, side) });
    const left = support(-1),
      right = support(1),
      toe = wrap(x + G.footX * S, p.width);
    const ramp = { x: toe, y: surfaceSpan(p, toe - 8, toe + 8) };
    left.warn = left.y - datum > 16 * S + 0.1;
    right.warn = right.y - datum > 16 * S + 0.1;
    const center = p.surfaceAt(toe);
    const lo = Math.min(center, p.surfaceAt(toe - 9), p.surfaceAt(toe + 9));
    const deep = Math.max(center, p.surfaceAt(toe - 9), p.surfaceAt(toe + 9));
    const gap = ramp.y - datum > 26 || center - lo > 16 || deep - lo > 26;
    const slope = Math.abs(ramp.y - datum) > 14;
    ramp.warn = gap || slope;
    const state = gap
      ? "rdRamp"
      : Math.min(left.y, right.y) - datum > 1
        ? "rdBelly"
        : left.warn || right.warn
          ? "rdLeg"
          : slope
            ? "rdSlope"
            : "rdSafe";
    return { x, left, right, ramp, state };
  }
  update(ship, dt) {
    if (!this.enabled || !PHASES.has(ship.phase) || ship.altitude > 235) {
      this.reset();
      return;
    }
    this.next -= dt;
    if (this.next <= 0 || !this.reading) {
      this.reading = this.scan(ship);
      this.next = 0.1;
    }
  }
  guides(c, camX, camY, ship) {
    const r = this.reading;
    if (!r) return;
    c.save();
    for (const [i, t] of [r.left, r.right, r.ramp].entries()) {
      const x = Math.round(wrapDelta(camX, t.x, ship.planet.width)),
        y = Math.round(t.y - camY) - 2;
      const color = t.warn ? AMBER : MINT;
      c.fillStyle = "#0b1924";
      c.fillRect(x - 6, y - 2, 13, 4);
      c.fillStyle = color;
      if (i === 2) {
        for (let k = -3; k <= 3; k++) {
          c.fillRect(x + k, y - 4 + Math.abs(k), 1, 1);
          c.fillRect(x + k, y + 2 - Math.abs(k), 1, 1);
        }
      } else {
        c.fillRect(x - 5, y, 11, 1);
        c.fillRect(x - 5, y - 3, 1, 3);
        c.fillRect(x + 5, y - 3, 1, 3);
      }
    }
    c.restore();
  }
  schematic(ship) {
    const code = Number(ship.gear > 0.5) + 2 * Number(ship.engine > 0.05) + 4 * Number(ship.hatch > 0.5);
    // Una sola librea local ocupa esta caché (incluido el paso de multi a Individual).
    if (this.paint !== ship.livery) { this.paint=ship.livery; this.diagrams.clear(); }
    if (!this.diagrams.has(code)) {
      const sheet = makeCanvas(206, 70);
      NaveAlondra.plan(sheet.getContext("2d"), ship);
      this.diagrams.set(code, sheet);
    }
    return this.diagrams.get(code);
  }
  panel(c, w, h, ship, i18n) {
    const r = this.reading;
    if (!r) return;
    const x = 4,
      y = 52,
      pw = 132,
      ph = h < 190 ? 27 : h < 218 ? 39 : 48;
    const box = { x, y, w: pw, h: ph },
      color = r.state === "rdSafe" ? U.mint : r.state === "rdRamp" ? U.red : U.amber;
    c.save();
    plate(c, box, U.case, U.rim);
    const v = Math.round(ship.vy),
      speed = (v > 0 ? "+" : "") + v + " M/S";
    if (ph === 27) {
      // En 170 px deja libre el stick. Mantiene el plano, el estado y la lectura vertical.
      c.drawImage(this.schematic(ship), x + 3, y + 3, 34, 11);
      drawText(c, speed, x + pw - 5, y + 4, U.type, 1, "right");
      drawText(c, "VT", x + 41, y + 4, U.dim);
      drawText(c, i18n.t(r.state), x + 7, y + 16, color);
    } else {
      sign(c, "radar", x + 4, y + 4, U.mint);
      drawText(c, i18n.t("rdPanel"), x + 15, y + 4, U.dim);
      const dh = ph === 39 ? 13 : 20;
      c.drawImage(this.schematic(ship), x + 4, y + 13, Math.round(dh * 2.9), dh);
      drawText(c, speed, x + pw - 5, y + (ph === 39 ? 15 : 23), U.type, 1, "right");
      if (ph > 39) drawText(c, "VERT", x + pw - 5, y + 13, U.dim, 1, "right");
      drawText(c, i18n.t(r.state), x + 7, y + ph - 10, color);
    }
    block(c, x + 2, y + ph - 10, 2, 7, color);
    c.restore();
    return box;
  }
}
