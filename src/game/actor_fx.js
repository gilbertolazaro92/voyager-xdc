/** Polvo y gases por actor; efímeros, sin colisión de juego ni datos de guardado. */
import { wrap, wrapDelta } from "./util.js";
export class ActorFX {
  constructor(p) {
    this.p = p;
    this.items = [];
    this.residue = 0;
  }
  dot(x, y, vx, vy, hot = false) {
    if (this.items.length >= 96) this.items.shift();
    const life = hot ? 0.2 + Math.random() * 0.25 : 0.34 + Math.random() * 0.48;
    this.items.push({ x, y, vx, vy, hot, life, max: life });
  }
  dust(x, y, n, force) {
    for (let i = 0; i < n; i++)
      this.dot(
        x + (Math.random() - 0.5) * 7,
        y - 1,
        (Math.random() - 0.5) * force,
        -(4 + Math.random() * force * 0.45),
      );
  }
  jet(x, y, vx, power, dt) {
    this.residue += dt * power * 34;
    while (this.residue >= 1) {
      this.residue--;
      this.dot(
        x + (Math.random() - 0.5) * 4,
        y,
        vx * 0.18 + (Math.random() - 0.5) * 9,
        26 + Math.random() * 27,
        true,
      );
    }
  }
  step(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const q = this.items[i];
      q.life -= dt;
      q.x = wrap(q.x + q.vx * dt, this.p.width);
      q.y += q.vy * dt;
      q.vy += dt * (q.hot ? 8 : 52);
      if (q.life <= 0 || this.p.tileAt(Math.floor(q.x / 16), Math.floor(q.y / 16)) !== 0)
        this.items.splice(i, 1);
    }
  }
  draw(c, x, y) {
    c.save();
    for (const q of this.items) {
      c.globalAlpha = Math.min(0.8, q.life / q.max);
      c.fillStyle = q.hot ? "#a4ece3" : "#b4a891";
      c.fillRect(Math.round(wrapDelta(x, q.x, this.p.width)), Math.round(q.y - y), q.hot ? 1 : 2, 1);
    }
    c.restore();
  }
}
