/** Huellas del Laboratorio EVA: impresas sobre un tile concreto, no sobre una línea de horizonte. */
import { TILE, SNOW, ICE, SAND, DIRT, GRASS, ASH } from "./world.js";
import { wrap, wrapDelta, clamp } from "./util.js";

// duración en segundos de juego local, contraste, sombra y filo
const SNOW_INK = [240, 0.92, "#425673", "#ecfbff"],
  SAND_INK = [35, 0.78, "#6b473a", "#e0c493"];
const DIRT_INK = [100, 0.7, "#3f392f", "#b49b69"],
  ROCK_INK = [60, 0.41, "#292d37", "#a6a5a2"];
const CAP = 160;
function ink(tile) {
  return tile === SNOW || tile === ICE
    ? SNOW_INK
    : tile === SAND
      ? SAND_INK
      : [DIRT, GRASS, ASH].includes(tile)
        ? DIRT_INK
        : ROCK_INK;
}
export class BootTrail {
  constructor(planet) {
    this.p = planet;
    this.marks = [];
    this.clock = 0;
  }
  supported(x, row, tile) {
    const tx = Math.floor(x / TILE);
    return (
      row >= 0 &&
      row < this.p.heightTiles &&
      tile > 0 &&
      this.p.tileAt(tx, row) === tile &&
      this.p.tileAt(tx, row - 1) === 0
    );
  }
  stamp(feetX, feetY, dir, side) {
    const row = Math.round(feetY / TILE);
    if (Math.abs(row * TILE - feetY) > 0.09) return false;
    for (const offset of [4, 0, -5]) {
      const x = wrap(Math.round(feetX + dir * offset), this.p.width),
        tile = this.p.tileAt(Math.floor(x / TILE), row);
      if (!this.supported(x, row, tile)) continue;
      if (this.marks.length >= CAP) this.marks.shift();
      this.marks.push({
        x,
        row,
        tile,
        dir: dir < 0 ? -1 : 1,
        side: side & 1,
        end: this.clock + ink(tile)[0],
      });
      return true;
    }
    return false;
  }
  step(dt) {
    this.clock += dt;
    // Compactar sin asignaciones ni dejar marcas flotantes después de una excavación.
    let n = 0;
    for (const m of this.marks)
      if (m.end > this.clock && this.supported(m.x, m.row, m.tile)) this.marks[n++] = m;
    this.marks.length = n;
  }
  draw(c, camX, camY, w, h) {
    c.save();
    for (const m of this.marks) {
      const px = Math.round(wrapDelta(camX, m.x, this.p.width)),
        py = Math.round(m.row * TILE - camY);
      if (px < -6 || px > w + 6 || py < -5 || py > h) continue;
      const [life, alpha, shadow, edge] = ink(m.tile),
        hard = alpha < 0.5;
      const u = (m.end - this.clock) / life;
      c.globalAlpha = alpha * clamp(u * 2.5, 0, 1);
      // Mantener el dibujo completo encima de la columna que lo sostiene, incluso en un borde.
      const x = px + clamp(m.x % TILE, 4, TILE - 5) - (m.x % TILE),
        y = py + 1 + m.side * 2;
      c.fillStyle = shadow;
      c.fillRect(x - 2, y, hard ? 3 : 5, 1);
      c.fillRect(x + (m.dir < 0 ? 2 : -3), y + 1, 2, 1);
      if (!hard) {
        c.fillRect(x + 3 * m.dir, y - 1, 2, 1);
        c.fillRect(x, y + 1, 2, 1);
      }
      c.fillStyle = edge;
      c.fillRect(x - 2, y + 2, hard ? 1 : 3, 1);
      if (!hard) c.fillRect(x + 3 * m.dir, y, 1, 1);
    }
    c.restore();
  }
  save() {
    return this.marks.map((m) => [
      m.x,
      m.row,
      m.tile,
      m.dir,
      m.side,
      Math.max(1, Math.ceil((m.end - this.clock) * 10)),
    ]);
  }
  load(rows) {
    this.marks.length = 0;
    this.clock = 0;
    if (!Array.isArray(rows)) return;
    for (const a of rows.slice(-CAP)) {
      if (!Array.isArray(a) || a.length !== 6 || !a.every(Number.isFinite)) continue;
      const [x, row, tile, dir, side, tenths] = a;
      if (
        !Number.isInteger(x) ||
        x < 0 ||
        x >= this.p.width ||
        !Number.isInteger(row) ||
        !this.supported(x, row, tile) ||
        tenths <= 0
      )
        continue;
      this.marks.push({
        x,
        row,
        tile,
        dir: dir < 0 ? -1 : 1,
        side: side & 1,
        end: Math.min(tenths / 10, ink(tile)[0]),
      });
    }
  }
}
