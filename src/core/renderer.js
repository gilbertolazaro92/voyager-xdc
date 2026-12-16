import { diagnostics } from "./diagnostics.js";

/** Crisp logical-pixel renderer . */
export class PixelRenderer {
  constructor(canvas, logicalWidth, logicalHeight, resolutionScale = 1) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.width = logicalWidth;
    this.height = logicalHeight;
    this.resolutionScale = 1;
    // el mundo se dibuja aparte (mira beginWorld): el zoom lo hace mas grande
    // o mas pequeño, pero la interfaz sigue dibujandose a su tamaño de siempre
    this.world = null;
    this.worldCtx = null;
    this.worldW = logicalWidth;
    this.worldH = logicalHeight;
    this.worldScale = 1;
    this.resize(logicalWidth, logicalHeight, resolutionScale);
  }

  /**
   * Mantiene estables las coordenadas del juego mientras el bitmap del canvas
   * se supermuestrea. Nada de esto cambia las hitbox: solo cuantos pixels
   * reales se usan para dibujar cada pixel logico.
   */
  resize(logicalWidth, logicalHeight, resolutionScale = this.resolutionScale) {
    this.width = Math.max(1, Math.round(logicalWidth));
    this.height = Math.max(1, Math.round(logicalHeight));
    // Permite render interno sub-1x para equipos lentos; el canvas final conserva su tamaño CSS y vecino más cercano.
    this.resolutionScale = Math.max(0.5, Math.min(4, Number(resolutionScale) || 1));
    this.worldW = this.width;
    this.worldH = this.height;
    this.canvas.width = Math.max(1, Math.round(this.width * this.resolutionScale));
    this.canvas.height = Math.max(1, Math.round(this.height * this.resolutionScale));
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.setTransform?.(
      this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
  }

  // Una sola medida para simulación y dibujo, incluso en el paso en que cambia el zoom.
  worldSizeAt(escala = 1) {
    const z = Math.max(0.2, Number(escala) || 1), direct = z > 0.98 && z < 1.02;
    return direct ? { w: this.width, h: this.height, direct } : {
      w: Math.max(80, Math.min(2400, Math.round(this.width / z))),
      h: Math.max(60, Math.min(2400, Math.round(this.height / z))), direct,
    };
  }

  /**
   * Lienzo del mundo. Con zoom se dibuja en una hoja aparte, mas pequeña (si
   * se acerca) o mas grande (si se aleja), y luego se vuelca sobre el lienzo
   * de siempre estirandola con vecino mas cercano: el terreno y los sprites
   * cambian de tamaño, pero la interfaz, que se dibuja despues sobre el lienzo
   * normal, no se entera del zoom. Con zoom 1 no hay hoja aparte: se dibuja
   * directamente, como siempre.
   *
   * Devuelte el contexto donde hay que pintar el mundo; las medidas a usar son
   * `worldW` y `worldH` (que con zoom 1 son las del lienzo).
   */
  beginWorld(escala = 1) {
    const endMeasure=diagnostics.start("renderer.beginWorld");
    if(diagnostics.enabled){
      diagnostics.gauge("canvas.logicalWidth",this.width);
      diagnostics.gauge("canvas.logicalHeight",this.height);
      diagnostics.gauge("canvas.resolutionScale",this.resolutionScale);
      diagnostics.gauge("canvas.backingPixels",this.canvas.width*this.canvas.height);
    }
    const { w: ww, h: wh, direct } = this.worldSizeAt(escala);
    if (direct) {
      this.worldScale = 1;
      this.worldW = this.width;
      this.worldH = this.height;
      if(diagnostics.enabled){diagnostics.gauge("canvas.worldWidth",this.width);diagnostics.gauge("canvas.worldHeight",this.height);diagnostics.gauge("canvas.worldBitmapPixels",this.canvas.width*this.canvas.height);}
      endMeasure?.();
      return this.ctx;
    }
    if (!this.world) {
      this.world = document.createElement("canvas");
      this.worldCtx = this.world.getContext("2d", { alpha: false });
    }
    // La hoja del mundo comparte la escala interna: zoom != 1 no debe eludir
    // el modo de bajo consumo dibujando cada escena a resolución completa.
    const pixelScale=this.resolutionScale;
    const bw=Math.max(1,Math.round(ww*pixelScale)),bh=Math.max(1,Math.round(wh*pixelScale));
    if (this.world.width !== bw || this.world.height !== bh) {
      this.world.width = bw;
      this.world.height = bh;
    }
    this.worldW = ww;
    this.worldH = wh;
    this.worldScale = ww / this.width;      // escala lógica del zoom, independiente del bitmap
    const c = this.worldCtx;
    c.setTransform?.(pixelScale, 0, 0, pixelScale, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#101827";
    c.fillRect(0, 0, ww, wh);
    if(diagnostics.enabled){diagnostics.gauge("canvas.worldBitmapPixels",this.world.width*this.world.height);diagnostics.gauge("canvas.worldWidth",ww);diagnostics.gauge("canvas.worldHeight",wh);}
    endMeasure?.();
    return c;
  }

  /** Vuelca la hoja del mundo sobre el lienzo, estirada sin suavizado. */
  endWorld() {
    const endMeasure=diagnostics.start("renderer.compositeWorld");
    if (!this.world || this.worldScale === 1) {endMeasure?.();return;}
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.world, 0, 0, this.world.width, this.world.height, 0, 0, this.width, this.height);
    endMeasure?.();
  }

  setResolutionScale(resolutionScale) {
    this.resize(this.width, this.height, resolutionScale);
  }
  beginFrame(color = "#101827") {
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }
  endFrame() {}
  pixel(x, y, color) { this.ctx.fillStyle = color; this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  rect(x, y, w, h, color) { this.ctx.fillStyle = color; this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  sprite(image, x, y, scale = 1) { this.ctx.drawImage(image, Math.round(x), Math.round(y), image.width * scale, image.height * scale); }
  text(text, x, y, color = "#fff", font = "8px monospace") {
    this.ctx.fillStyle = color; this.ctx.font = font; this.ctx.textBaseline = "top";
    this.ctx.fillText(String(text), Math.round(x), Math.round(y));
  }
}

