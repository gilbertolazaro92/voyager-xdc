/** Rótulos de las réplicas. Separar los nombres nunca separa sus coordenadas físicas. */
import { paintBand } from "./pilot_livery.js";
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function placePilotTags(tags, measure, bounds = {}) {
  const {
    left = -Infinity,
    right = Infinity,
    top = -Infinity,
    bottom = Infinity,
    blocks = [],
  } = bounds;
  const placed = [];
  for (const t of tags) {
    const w = Math.max(
      16,
      Math.min(
        right - left - 4,
        t.text.includes(" · ") ? 152 : 122,
        Math.ceil(measure(t.text)) + (t.livery ? 24 : 8),
      ),
    );
    const x = clamp(Math.round(t.x - w / 2), left + 2, right - w - 2),
      ideal = clamp(Math.round(t.y) - 6, top + 1, bottom - 13);
    // El perfil más cercano al casco se conserva. Si no cabe otra línea arriba,
    // probar debajo; al saturar la pantalla no hacer un bucle por cada píxel.
    let y = ideal,
      found = false;
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 16; i++) {
        const next = ideal + i * 13 * dir;
        if (next < top + 1 || next + 12 > bottom - 1) break;
        if (
          !blocks.some(
            (b) =>
              x < b.x + b.w + 1 &&
              b.x < x + w + 1 &&
              next < b.y + b.h + 1 &&
              b.y < next + 13,
          ) &&
          !placed.some(
            (p) =>
              x < p.x + p.w + 1 &&
              p.x < x + w + 1 &&
              next < p.y + 13 &&
              p.y < next + 13,
          )
        ) {
          y = next;
          found = true;
          break;
        }
      }
      if (found) break;
    }
    placed.push({ ...t, x, y, w });
  }
  return placed;
}
export function drawPilotTags(c, tags, bounds) {
  if (!tags?.length) return;
  c.save();
  c.font = "bold 9px system-ui,sans-serif";
  c.textAlign = "left";
  c.textBaseline = "middle";
  for (const { text, livery, x, y, w } of placePilotTags(
    tags,
    (t) => c.measureText(t).width,
    bounds,
  )) {
    c.fillStyle = "#10252a";
    c.fillRect(x, y, w, 12);
    c.fillStyle = "#88ad9f";
    c.fillRect(x, y, 1, 12);
    if (livery) paintBand(c, livery, x + 3, y + 3, 11, 6);
    const inset = livery ? 18 : 4;
    c.fillStyle = "#e6eee0";
    c.fillText(text, x + inset, y + 6, Math.max(1, w - inset - 3));
  }
  c.restore();
}
