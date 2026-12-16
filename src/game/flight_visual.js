/** Reloj y memoria de dibujo por salida: no se añade ningún campo al AC-01, los proyectiles o la ranura. */
import { REACTOR_LIFE } from "./orbital_fx.js";
import { FIGHTER_SCALE } from "./alcaudon_art.js";
const flights = new WeakMap();
const tail = 55 * FIGHTER_SCALE;
export function observeFlight(f) {
  let v = flights.get(f);
  if (!v) {
    v = { seen: new WeakSet(), trails: new WeakMap(), reactors: [], time: 0 };
    flights.set(f, v);
  }
  // En pausa se conserva el cuadro; al ganar la simulación deja de avanzar, el informe tiene su propio reloj.
  v.time = f.clock + (f.phase === "result" ? f.age : 0);
  for (let i = 0; i < f.sparks.length; i++) {
    const p = f.sparks[i];
    if (v.seen.has(p)) continue;
    v.seen.add(p);
    v.reactors.push({ x: p.x, y: p.y, start: f.clock - p.t, seed: Math.max(0, f.down - f.sparks.length + i) });
  }
  // No reciclar una chispa del modelo cuyo t se ha congelado en la pantalla de salvamento.
  v.reactors = v.reactors.filter((z) => v.time - z.start < REACTOR_LIFE);
  for (const b of f.bolts) {
    if (b.k !== "m") continue;
    let dots = v.trails.get(b);
    if (!dots) {
      dots = [];
      v.trails.set(b, dots);
    }
    const a = Math.atan2(b.vy, b.vx),
      x = b.x - tail * Math.cos(a),
      y = b.y - tail * Math.sin(a),
      last = dots[dots.length - 1];
    const distance = last ? Math.hypot(last.x - x, last.y - y) : Infinity;
    if (distance > 2.8) {
      if (distance > 40) dots.length = 0;
      dots.push({ x, y });
      if (dots.length > 9) dots.shift();
    }
  }
  return v;
}
