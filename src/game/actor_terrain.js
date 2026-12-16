/** Adaptador mundo → actores. El píxel de Voyager es la unidad física. */
import { TILE } from "./world.js";
import { wrap, clamp } from "./util.js";

export const MODEL_SCALE = 0.8;
const EPS = 0.00001;
/** Altura de la primera roca bajo un intervalo horizontal (también cruza x=0). */
export function surfaceSpan(planet, left, right) {
  let y = Infinity;
  for (let col = Math.floor(left / TILE); col <= Math.floor((right - EPS) / TILE); col++)
    y = Math.min(y, planet.surfaceAt((col + 0.5) * TILE));
  return y;
}
/** Volumen del traje: semia­bierto por derecha/abajo; las cuevas no son suelo macizo. */
export function occupied(p, x, boots, w, h) {
  const l = Math.floor((x - w / 2 + EPS) / TILE),
    r = Math.floor((x + w / 2 - EPS) / TILE);
  const a = Math.floor((boots - h + EPS) / TILE),
    b = Math.floor((boots - EPS) / TILE);
  for (let j = a; j <= b; j++) for (let i = l; i <= r; i++) if (p.tileAt(i, j) !== 0) return true;
  return !!(p.sheet?.locked.size && p.sheet.intersects(x,boots,w,h));
}
/** Barrido de un desplazamiento corto; recorta al primer contacto, no reaparece encima de una cueva. */
function sweep(p, x, y, dx, dy, w, h) {
  if (!occupied(p, x + dx, y + dy, w, h)) return 1;
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 15; i++) {
    const f = (lo + hi) / 2;
    if (occupied(p, x + dx * f, y + dy * f, w, h)) hi = f;
    else lo = f;
  }
  return lo;
}
export function moveSuit(a, dt, bankStep=false) {
  const p = a.planet,
    w = a.w,
    h = a.h;
  const n = Math.max(1, Math.ceil((Math.max(Math.abs(a.vx), Math.abs(a.vy)) * dt) / 4));
  let grounded = a.onGround;
  for (let i = 0; i < n; i++) {
    const dx = (a.vx * dt) / n,
      dy = (a.vy * dt) / n;
    if (dx) {
      let q = sweep(p, a.x, a.y, dx, 0, w, h);
      // Una orilla puede sobresalir 0,25 o 12 píxeles, no necesariamente un
      // tile entero. Sólo ganar la altura real del borde, con techo libre y
      // apoyo al otro lado; nunca salvar dos bloques ni un muro vertical.
      if(q<1 && bankStep){
        const lip=Math.floor((a.y-EPS)/TILE)*TILE;
        if(a.y-lip<=TILE+EPS && !occupied(p,a.x,lip,w,h) &&
           !occupied(p,a.x+dx,lip,w,h) && occupied(p,a.x+dx,lip+.02,w,h)){
          a.y=lip;q=1;
        }
      }
      if (
        q < 1 &&
        grounded &&
        a.vy >= 0 &&
        !occupied(p, a.x, a.y - TILE, w, h) &&
        !occupied(p, a.x + dx, a.y - TILE, w, h)
      ) {
        // Un peldaño natural. Se necesitan tanto hueco sobre el casco como apoyo nuevo.
        if (occupied(p, a.x + dx, a.y - TILE + 0.2, w, h)) {
          a.y -= TILE;
          q = 1;
        }
      }
      a.x = wrap(a.x + dx * q, p.width);
      if (q < 1) a.vx = 0;
    }
    if (dy) {
      const f = sweep(p, a.x, a.y, 0, dy, w, h);
      a.y += dy * f;
      if (f < 1) a.vy = 0;
    }
    grounded = a.vy >= 0 && occupied(p, a.x, a.y + 0.02, w, h);
  }
  a.onGround = grounded;
}
export const unit = (n) => clamp(n, 0, 1);
export const smooth = (n) => {
  const u = unit(n);
  return u * u * (3 - 2 * u);
};
export const finite = (value, fallback) => (Number.isFinite(value) ? value : fallback);
