/** Arte compartido: logotipo y tipografía bitmap. */
let A = null;

export function installAssets(assets) {
  A = assets;
  return A;
}

export function getAssets() { return A; }

export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return c;
}

let logoImage = null;
export function logoCanvas() {
  if (logoImage) return logoImage;
  logoImage = new Image();
  logoImage.src = A.logo;
  return logoImage;
}

export function logoReady() {
  return logoImage && logoImage.complete && logoImage.naturalWidth > 0;
}

// ------------------------------------------------------------------ texto

const ACCENT_MARKS = {
  "\u0301": [[1, 0], [2, -1]],   // agudo  ´
  "\u0300": [[2, -1], [1, 0]],   // grave  `
  "\u0308": [[1, 0], [3, 0]],    // diéresis
  "\u0303": [[1, 0], [2, 0], [3, -1]], // tilde nasal
};
const GLYPH_CACHE_LIMIT = 256;
let cachedFont = null, glyphCache = new Map();

/** Ancho en pixels de una cadena con la tipografia 5x7. */
export function textWidth(str, scale = 1) {
  if (!str.length) return 0;
  return str.length * 6 * scale - scale;
}

/**
 * Glifo normalizado como trazos planos [x, y, ancho, ...] en píxeles lógicos.
 * Los acentos permanecen al final y en su orden original: pueden solaparse con
 * la base. La caché es FIFO y acotada; cambiar la fuente la invalida entera.
 */
function glyphRuns(raw) {
  const font = A.font;
  if (font !== cachedFont) { cachedFont = font; glyphCache = new Map(); }
  const cached = glyphCache.get(raw);
  if (cached) return cached;
  const parts = raw.normalize ? raw.normalize("NFD") : raw;
  const base = (parts[0] || " ").toUpperCase(), glyph = font[base], runs = [];
  if (glyph) {
    for (let r = 0; r < glyph.length; r++) {
      const row = glyph[r];
      let c = 0;
      while (c < row.length) {
        if (row[c] !== "#") { c++; continue; }
        const from = c;
        while (c < row.length && row[c] === "#") c++;
        runs.push(from, r, c - from);
      }
    }
  }
  for (let i = 1; i < parts.length; i++) {
    const marks = ACCENT_MARKS[parts[i]];
    if (!marks) continue;
      for (const [mx, my] of marks) runs.push(mx, my, 1);
  }
  if (glyphCache.size >= GLYPH_CACHE_LIMIT)
    glyphCache.delete(glyphCache.keys().next().value);
  glyphCache.set(raw, runs);
  return runs;
}

/**
 * Unir píxeles adyacentes sólo es equivalente cuando todas las aristas caen
 * en coordenadas enteras del dispositivo y no hay efectos que las solapen.
 * El resto de contextos conserva el recorrido original, píxel por píxel.
 */
function canMergeRuns(ctx, scale) {
  if (!Number.isInteger(scale) || scale <= 0 ||
      ctx.globalCompositeOperation !== "source-over" || ctx.filter !== "none" ||
      ctx.shadowBlur !== 0 || ctx.shadowOffsetX !== 0 || ctx.shadowOffsetY !== 0 ||
      !["rgba(0, 0, 0, 0)", "transparent"].includes(ctx.shadowColor) ||
      typeof ctx.getTransform !== "function") return false;
  const m = ctx.getTransform();
  return m.b === 0 && m.c === 0 && Number.isInteger(m.a) && Number.isInteger(m.d) &&
    Number.isInteger(m.e) && Number.isInteger(m.f);
}

/**
 * Dibuja texto bitmap 5x7. El texto se normaliza; los acentos se dibujan
 * como pixels adicionales sobre la fila superior del glifo base.
 */
export function drawText(ctx, str, x, y, color = "#ffffff", scale = 1, align = "left") {
  const text = String(str);
  let ox = x;
  if (align === "center") ox = Math.round(x - textWidth(text, scale) / 2);
  else if (align === "right") ox = Math.round(x - textWidth(text, scale));
  ox = Math.round(ox); y = Math.round(y);
  ctx.fillStyle = color;
  const merge = canMergeRuns(ctx, scale);
  for (const raw of text) {
    const runs = glyphRuns(raw);
    for (let i = 0; i < runs.length; i += 3) {
      const rx = runs[i], ry = runs[i + 1], width = runs[i + 2];
      if (merge) {
        ctx.fillRect(ox + rx * scale, y + ry * scale, width * scale, scale);
        continue;
      }
      for (let x = 0; x < width; x++)
        ctx.fillRect(ox + (rx + x) * scale, y + ry * scale, scale, scale);
    }
    ox += 6 * scale;
  }
}

/** Texto con sombra dura de 1 pixel, para leer sobre cualquier fondo. */
export function drawTextShadow(ctx, str, x, y, color, scale = 1, align = "left", shadow = "#08060f") {
  drawText(ctx, str, x + scale, y + scale, shadow, scale, align);
  drawText(ctx, str, x, y, color, scale, align);
}

