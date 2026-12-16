/** Carcasa de expedición: mano, boca e icono usan el mismo recorte y la misma punta.
 * Sólo ángulos de la media vuelta frontal, seis pasos mineros y tres bandas térmicas.
 * Ninguna animación ni caché de dibujo manda sobre la simulación. */
import { P, L, O, R, sheet } from "./land_ink.js";
import { ENAMEL as C } from "./equipment_ink.js";
const cache = new Map(),
  icons = new Map();
export function toolFrame(mode = "broca", heat = 0, angle = -0.62, turn = 0) {
  if (!Number.isFinite(angle)) angle = 0;
  const mine = mode === "broca",
    blocked = !mine && heat >= 8,
    hot = !mine && heat >= 5,
    deg = mine
      ? Math.round((angle * 180) / Math.PI)
      : 2 * Math.round(Math.max(-90, Math.min(90, (angle * 180) / Math.PI)) / 2),
    phase = mine ? turn & 3 : 0;
  const key = [mine, blocked, hot, deg, phase].join(":");
  if (cache.has(key)) return cache.get(key);
  const im = sheet(54, 52),
    ox = 24,
    oy = 26,
    c = im.getContext("2d"),
    a = (deg * Math.PI) / 180,
    cs = Math.cos(a),
    sn = Math.sin(a);
  const xy = (x, y) => [ox + cs * x - sn * y, oy + sn * x + cs * y];
  const poly = (col, ...pts) =>
      P(
        c,
        pts.map((p) => xy(...p)),
        col,
      ),
    line = (col, u, v, w = 1) => L(c, ...xy(...u), ...xy(...v), col, w),
    dot = (col, x, y) => R(c, ...xy(x, y), 1, 1, col);
  // Agarre corto que nace entre los dedos, sin dibujar otro guante.
  poly(C.ink, [-2, -2], [3, -1], [1, 3], [-1, 6], [-5, 5], [-5, 3]);
  poly(C.steel, [-2, 0], [1, 0], [-1, 4], [-4, 4]);
  line(C.dark, [-3, 3], [-1, 3]);
  dot(C.shade, -4, 4);
  // El cabezal cambia su CONTORNO. El extremo visible lo comparte el anclaje de efectos.
  const tip = mine ? [20, -2] : [14, -2];
  if (mine) {
    poly(C.ink, [8, -4], [12, -5], [15, -4], [17, -3], [20.8, -2.1], [20, -1], [15, 0], [12, 1], [9, 1]);
    poly(C.mid, [10, -3.7], [14, -3.8], [18.6, -2], [15, -0.7], [10, 0.3]);
    line(C.shade, [12, -3], [18, -2]);
    line(C.sun, [18, -2], [20, -2]);
    for (let i = 0; i < 3; i++) {
      const x = 12 + i * 2.15 + (phase % 2) * 0.65;
      if (x < 18) {
        line(C.dark, [x, -1], [x + 1.05, -3]);
        dot(C.shade, x + 1.5, -2.7);
      }
    }
  } else {
    // Una cara plana, en lugar de la punta larga de extracción.
    poly(C.ink, [7, -5], [12, -6], [14.7, -4], [14.7, 0.5], [12, 1.5], [8, 1.5]);
    poly(C.mid, [9, -5], [12, -5], [13, -4], [13, 0], [9, 0.4]);
    line(C.shade, [10, -4], [12, -4]);
    line(C.dark, [13, -4], [13, -0.8]);
    dot(blocked ? C.rust : C.amber, 13, -2);
  }
  // Las placas de aviso se distinguen en la silueta, incluso sin ver el color del piloto.
  if (!mine) {
    for (const x of [0, 4, 8]) {
      const h = blocked ? 4.3 : hot ? 2.6 : 1.25;
      poly(C.ink, [x - 1, -4.5], [x - 1.4, -6.2 - h], [x + 0.4, -6.5 - h], [x + 1.8, -5]);
      line(blocked ? C.warm : C.steel, [x - 0.6, -5.7 - h], [x + 0.5, -5.4]);
    }
  }
  // Tres planos de carcasa y una banda ancha: se leen a un píxel por unidad del mundo.
  poly(
    C.ink,
    [-5.3, -4.3],
    [-3, -6.5],
    [4.1, -6.8],
    [8.5, -5.6],
    [11, -4.3],
    [11, 0],
    [8.5, 2.3],
    [2.7, 2.8],
    [-1.4, 1.3],
    [-4.5, 1],
    [-5.4, -1],
  );
  poly(
    C.steel,
    [-4.2, -4],
    [-2.5, -5.5],
    [4, -5.8],
    [9.8, -4],
    [9.8, -0.1],
    [8, 1.4],
    [2.5, 1.6],
    [-3.7, -0.2],
  );
  poly(
    C.ivory,
    [-4.4, -3.8],
    [-2.5, -5.6],
    [4, -5.9],
    [8, -4.7],
    [8.8, -2.8],
    [5, -1],
    [1, -0.3],
    [-3.9, -0.8],
  );
  line(C.sun, [-2.2, -5.2], [3.5, -5.4]);
  poly(C.orange, [1, -5.6], [3.3, -5.6], [2.3, -0.9], [0.2, -0.35]);
  dot(C.warm, 1.8, -5.5);
  dot(C.rust, 1, -0.8);
  poly(C.mid, [5, -1], [8.8, -3.1], [9.5, -1], [7.8, 0.9], [4, 0.9]);
  line(C.dark, [9.1, -4], [9.1, 0]);
  line(C.mid, [10, -3.8], [10, -1]);
  line(C.dark, [-4, -2.2], [-2, -2.2]);
  dot(mine ? C.mint : blocked ? C.rust : C.amber, -3.5, -2.5);
  dot(C.shade, 5.5, -3.8);
  dot(C.ink, 5.5, 0.4);
  const state = { im, ox, oy, tip: xy(...tip), mode, deg, phase };
  cache.set(key, state);
  return state;
}

function drillAngle(g) {
  return -0.62 + (Math.round(5 * Math.max(0, Math.min(1, g))) * 1.22) / 5;
}
function frameFor(g, t, unit) {
  const fire = unit?.mode === "fuego";
  return toolFrame(
    fire ? "fuego" : "broca",
    fire ? unit.appearance : 0,
    fire ? unit.angle : drillAngle(g),
    !fire && g > 0.05 ? Math.floor(t * 14) % 4 : 0,
  );
}
function tipAt(m, gr, f) {
  return { x: Math.round(gr.x) + f * (m.tip[0] - m.ox), y: Math.round(gr.y) + m.tip[1] - m.oy };
}
export function puntaHerramienta(grip, facing, g = 0, unit = null) {
  return tipAt(frameFor(g, 0, unit), grip, facing);
}
export function drawTool(c, gr, f, g = 0, t = 0, unit = null) {
  const m = frameFor(g, t, unit);
  c.save();
  c.translate(Math.round(gr.x), Math.round(gr.y));
  c.scale(f, 1);
  c.drawImage(m.im, -m.ox, -m.oy);
  c.restore();
  return tipAt(m, gr, f);
}
export function toolIcon(unit) {
  const mode = unit?.mode || "broca",
    h = unit?.appearance || 0,
    band = h >= 8 ? 8 : h >= 5 ? 5 : 0,
    key = mode + ":" + band;
  if (!icons.has(key)) {
    const m = toolFrame(mode, band, 0),
      im = sheet(29, 21);
    im.getContext("2d").drawImage(m.im, 6 - m.ox, 12 - m.oy);
    icons.set(key, im);
  }
  return icons.get(key);
}
export function muzzleFlash(c, tip, a, f) {
  const vx = f * Math.cos(a),
    vy = Math.sin(a),
    at = (d, p) => [tip.x + vx * d - vy * p, tip.y + vy * d + vx * p];
  P(c, [at(1, 0), at(3, -1.8), at(5, -0.3), at(7, 0), at(3, 1.4)], C.warm);
  L(c, ...at(1, 0), ...at(4, 0), C.core);
}

/**
 * El rayo de la Screw-It-All: una linea gruesa de luz con el contorno oscuro
 * y un fogonazo en la punta. Cuando el bloque esta fuera del alcance el rayo
 * se queda corto y se dibuja apagado, para que se vea que no llega.
 */
export function drawRayo(ctx, x0, y0, x1, y1, tiempo = 0, fuerte = true, progreso = 0, fisura = false) {
  const dx = x1 - x0,
    dy = y1 - y0;
  const pasos = Math.max(1, Math.round(Math.hypot(dx, dy) * 2));
  // tiembla un poco: el rayo no es una regla
  const temblor = fuerte ? Math.sin(tiempo * 47) * 0.6 : 0;
  const nucleo = fuerte ? "#ffffff" : "#8a93a8";
  const luz = fuerte ? "#7ee7ef" : "#5c6480";
  const halo = fuerte ? "#13e8e8" : "#3a4159";
  for (const [color, grosor] of [
    [halo, 5],
    [luz, 3],
    [nucleo, 1],
  ]) {
    ctx.save();
    ctx.globalAlpha = color === nucleo ? 1 : color === luz ? 0.75 : 0.35;
    ctx.fillStyle = color;
    for (let i = 0; i <= pasos; i++) {
      const t = i / pasos;
      const xx = x0 + dx * t + (color === nucleo ? temblor : 0);
      const yy = y0 + dy * t;
      ctx.fillRect(Math.round(xx - grosor / 2), Math.round(yy - grosor / 2), grosor, grosor);
    }
    ctx.restore();
  }
  if (fisura) return; // el golpe en piedra lo cuenta la fractura; no cubrirla con un fogonazo
  // contacto sobre la vegetación
  const r = Math.round(2 + 3 * progreso + (fuerte ? Math.sin(tiempo * 33) * 0.6 : 0));
  ctx.save();
  ctx.globalAlpha = fuerte ? 0.9 : 0.4;
  ctx.fillStyle = fuerte ? "#ffffff" : "#8a93a8";
  for (let dy2 = -r; dy2 <= r; dy2++) {
    const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy2 * dy2)));
    if (hw < 1) continue;
    ctx.fillRect(Math.round(x1 - hw), Math.round(y1 + dy2), hw * 2, 1);
  }
  ctx.restore();
}
