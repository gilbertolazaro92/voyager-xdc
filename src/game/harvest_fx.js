/** Fragmentos efímeros de bloque: color y textura derivados del tile que acaba de romperse. */
import { makeRng, wrapDelta } from "./util.js";

export const BLOCK_BREAK_SECONDS = 0.36;

export function makeBlockBurst(x, y, colors, tx, ty) {
  const rng = makeRng((Math.imul(tx + 17, 0x45d9f3b) ^ Math.imul(ty + 31, 0x119de1f3)) >>> 0);
  const palette = Array.isArray(colors) && colors.length ? colors : ["#a9a090"];
  const parts = [];
  for (let i = 0; i < 8; i++) {
    const angle = rng() * Math.PI * 2, speed = 18 + rng() * 48;
    parts.push({
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 12,
      size: i < 3 ? 2 : 1 + (rng() < 0.28 ? 1 : 0),
      color: palette[Math.floor(rng() * palette.length)],
    });
  }
  return { x, y, age: 0, parts };
}

export function stepBlockBursts(bursts, dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    bursts[i].age += dt;
    if (bursts[i].age >= BLOCK_BREAK_SECONDS) bursts.splice(i, 1);
  }
}

export function drawBlockBursts(ctx, bursts, camX, camY, planetWidth) {
  for (const burst of bursts) {
    const t = burst.age, alpha = Math.max(0, 1 - t / BLOCK_BREAK_SECONDS);
    for (const part of burst.parts) {
      const x = Math.round(wrapDelta(camX, burst.x + part.vx * t, planetWidth));
      const y = Math.round(burst.y + part.vy * t + 46 * t * t - camY);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = part.color;
      ctx.fillRect(x, y, part.size, part.size);
    }
  }
  ctx.globalAlpha = 1;
}
