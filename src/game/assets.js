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

/** Ancho en pixels de una cadena con la tipografia 5x7. */
export function textWidth(str, scale = 1) {
  if (!str.length) return 0;
  return str.length * 6 * scale - scale;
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
  for (const raw of text) {
    const parts = raw.normalize ? raw.normalize("NFD") : raw;
    const base = (parts[0] || " ").toUpperCase();
    const glyph = A.font[base];
    if (glyph) {
      for (let r = 0; r < glyph.length; r++) {
        const row = glyph[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c] === "#") ctx.fillRect(ox + c * scale, y + r * scale, scale, scale);
        }
      }
    }
    for (let i = 1; i < parts.length; i++) {
      const marks = ACCENT_MARKS[parts[i]];
      if (!marks) continue;
      for (const [mx, my] of marks) ctx.fillRect(ox + mx * scale, y + my * scale, scale, scale);
    }
    ox += 6 * scale;
  }
}

/** Texto con sombra dura de 1 pixel, para leer sobre cualquier fondo. */
export function drawTextShadow(ctx, str, x, y, color, scale = 1, align = "left", shadow = "#08060f") {
  drawText(ctx, str, x + scale, y + scale, shadow, scale, align);
  drawText(ctx, str, x, y, color, scale, align);
}

