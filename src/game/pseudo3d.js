/**
 * Prototipo visual pseudo-3D para la superficie planetaria.
 *
 * No es un segundo motor de juego: GameScene sigue calculando y dibujando la
 * misma escena 2D en una hoja auxiliar. Después se proyecta esa hoja por
 * franjas para dar profundidad, sin tocar posiciones, colisiones o guardados.
 * Las funciones de proyección también permiten convertir el puntero de vuelta
 * al espacio de la escena, de modo que la herramienta siga apuntando al bloque
 * que se ve. Si Canvas 2D no puede crear la hoja auxiliar, se usa el render 2D.
 */

const DEPTH = 0.72;
const MIN_SCALE = 1;
const MAX_SCALE = 1.08;
const MAX_STRIPS = 128;
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;

/** Fila de horizonte estable; no se recalcula ni se modifica la cámara física. */
export function pseudo3DHorizon(scene, w, h) {
  const target = scene?.ship?.aboard ? scene.ship : scene.player;
  const fallback = target && scene?.cam ? target.y - scene.cam.y : h * 0.56;
  const raw = finite(scene?.horizonY, finite(fallback, h * 0.56));
  return clamp(raw, h * 0.30, h * 0.72);
}

/** Parámetros inmutables por frame para que dibujo y puntero usen la misma vista. */
export function pseudo3DProjection(w, h, horizon = null) {
  const width = Math.max(1, finite(w, 1));
  const height = Math.max(1, finite(h, 1));
  const hy = clamp(finite(horizon, height * 0.56), height * 0.30, height * 0.72);
  return Object.freeze({ w: width, h: height, horizon: hy, depth: DEPTH });
}

function rowAt(y, projection) {
  const p = projection;
  const t = clamp((y - p.horizon) / Math.max(1, p.h - p.horizon), 0, 1);
  const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * t;
  return { t, scale, denominator: 1 + p.depth * (1 - t) };
}

/** Proyecta un punto de la hoja 2D al lienzo visible. El cielo no se deforma. */
export function projectPseudo3D(x, y, projection) {
  const p = projection;
  if (y <= p.horizon) return { x, y };
  const row = rowAt(y, p);
  return {
    x: p.w * 0.5 + (x - p.w * 0.5) * row.scale,
    y: p.horizon + (p.h - p.horizon) * row.t / row.denominator,
  };
}

/** Inversa de projectPseudo3D; se usa sólo para apuntar, nunca para simular. */
export function unprojectPseudo3D(x, y, projection) {
  const p = projection;
  if (y <= p.horizon) return { x, y };
  const u = clamp((y - p.horizon) / Math.max(1, p.h - p.horizon), 0, 1);
  const t = u * (1 + p.depth) / Math.max(1e-8, 1 + u * p.depth);
  const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * t;
  return {
    x: p.w * 0.5 + (x - p.w * 0.5) / scale,
    y: p.horizon + (p.h - p.horizon) * t,
  };
}

/** El modo es global como preferencia, pero su efecto inicial es deliberadamente local. */
export function pseudo3DEligible(scene, worldOnly = false) {
  if (worldOnly || scene?.game?.graphics?.options?.viewMode !== "3d") return false;
  if (!scene?.planet || !scene?.player || !scene?.ship) return false;
  if (scene.inside || scene.yard || scene.air || scene.viaje || scene.returning || scene.supplyModal) return false;
  // Durante la transición a órbita se conserva el render original, incluida su mezcla.
  if (scene.ship.inOrbit || !(scene.ship.spaceBlend <= 0.001)) return false;
  return true;
}

/**
 * Convierte una coordenada del lienzo visible a la hoja 2D que entiende el juego.
 * En 2D es exactamente la conversión de zoom que ya existía.
 */
export function pointerToWorldScreen(scene, point) {
  const r = scene?.game?.renderer;
  if (!point || !r) return point;
  const rw = finite(r.width, 1), rh = finite(r.height, 1);
  const ww = finite(r.worldW, rw), wh = finite(r.worldH, rh);
  const visible = { x: point.x * ww / Math.max(1, rw), y: point.y * wh / Math.max(1, rh) };
  if (!pseudo3DEligible(scene)) return visible;
  const cached = scene.pseudo3d?.lastProjection;
  // Con un presenter real, una proyección ausente significa que se está
  // mostrando el fallback 2D (o que aún no se ha dibujado el primer frame 3D).
  if (scene.pseudo3d && (!cached || cached.w !== Math.round(ww) || cached.h !== Math.round(wh))) return visible;
  const projection = cached || pseudo3DProjection(ww, wh, pseudo3DHorizon(scene, ww, wh));
  return unprojectPseudo3D(visible.x, visible.y, projection);
}

/** Hoja auxiliar reutilizable; como máximo se dibujan 128 franjas por frame. */
export class Pseudo3DPresenter {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.lastStrips = 0;
    this.lastProjection = null;
  }

  source(w, h, pixelScale = 1) {
    if (!globalThis.document?.createElement) return null;
    if (!this.canvas) {
      try {
        this.canvas = globalThis.document.createElement("canvas");
        this.ctx = this.canvas.getContext?.("2d", { alpha: false });
      } catch {
        this.canvas = this.ctx = null;
      }
    }
    if (!this.ctx) { this.canvas = null; return null; }
    const width = Math.max(1, Math.round(w)), height = Math.max(1, Math.round(h));
    const scale = clamp(finite(pixelScale, 1), 0.5, 4);
    try {
      const bw = Math.max(1, Math.round(width * scale)), bh = Math.max(1, Math.round(height * scale));
      if (this.canvas.width !== bw || this.canvas.height !== bh) {
        this.canvas.width = bw;
        this.canvas.height = bh;
      }
      const ctx = this.ctx;
      ctx.setTransform?.(scale, 0, 0, scale, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect?.(0, 0, width, height);
      return ctx;
    } catch {
      this.canvas = this.ctx = null;
      return null;
    }
  }

  render(scene, ctx, w, h, afterRender = null, pixelScale = 1) {
    const width = Math.max(1, Math.round(w)), height = Math.max(1, Math.round(h));
    this.lastProjection = null;
    this.lastStrips = 0;
    const source = this.source(width, height, pixelScale);
    // Fallback real para WebView sin canvas auxiliar: no se pierde el frame.
    if (!source) return scene.renderScene(ctx, width, height);
    const view = scene.renderScene(source, width, height);
    // La luz se pinta en las mismas coordenadas que el mundo y viaja con él.
    if (afterRender) afterRender(source, view, width, height);
    const projection = pseudo3DProjection(width, height, pseudo3DHorizon(scene, width, height));
    this.lastProjection = projection;
    const horizon = Math.max(0, Math.min(height, Math.ceil(projection.horizon)));
    const scaleY = this.canvas.height / height;
    const rowSource = y => {
      const sy = Math.max(0, Math.min(this.canvas.height - 1, Math.floor(y * scaleY)));
      const sh = Math.max(1, Math.min(this.canvas.height - sy, Math.ceil((y + 1) * scaleY) - sy));
      return { sy, sh };
    };
    ctx.save?.();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#101827";
    ctx.fillRect(0, 0, width, height);
    // Sólo el cielo se copia completo. Las filas de terreno conservan al menos
    // todo el ancho: no hace falta una base 2D ni estirar sprites de los bordes.
    if (horizon > 0) {
      const skyH = Math.min(this.canvas.height, Math.ceil(horizon * scaleY));
      ctx.drawImage(this.canvas, 0, 0, this.canvas.width, skyH, 0, 0, width, horizon);
    }
    const step = Math.max(1, Math.ceil((height - horizon) / MAX_STRIPS));
    // Muestreo inverso por filas visibles: las escalas vecinas cambian de forma
    // continua y no aparecen los cortes de estirar bloques de la hoja original.
    for (let dy = horizon; dy < height; dy += step) {
      const dh = Math.min(step, height - dy);
      const visibleY = Math.min(height, dy + dh * 0.5);
      const sourceY = unprojectPseudo3D(0, visibleY, projection).y;
      const sy = Math.max(0, Math.min(height - 1, Math.floor(sourceY)));
      const row = rowAt(sourceY, projection);
      const sourceRow = rowSource(sy);
      const dx = projection.w * 0.5 - projection.w * 0.5 * row.scale;
      const dw = projection.w * row.scale;
      ctx.drawImage(this.canvas, 0, sourceRow.sy, this.canvas.width, sourceRow.sh, dx, dy, dw, dh);
      this.lastStrips++;
    }
    ctx.restore?.();
    return view;
  }
}
