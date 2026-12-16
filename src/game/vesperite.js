/** Vesperita: geoda escasa, sólo en paredes de cuevas naturales. */
import { AIR, STONE, SANDSTONE, ICE, ASH, VESPERITE, TILE } from "./world.js";
import { makeRng, wrapDelta } from "./util.js";
import { scaledQuota } from "./surface_extent.js";
import { P, L, R } from "./land_ink.js";

export const VESPERITE_YIELD = 4;
const host = new Set([STONE, SANDSTONE, ICE, ASH]);
const sides = [
  { dx: 0, dy: -1, id: "up" },
  { dx: 0, dy: 1, id: "down" },
  { dx: -1, dy: 0, id: "left" },
  { dx: 1, dy: 0, id: "right" },
];

/** Siembra un geodo por cuerpo natural estándar, y escala sólo con el mundo ampliado. */
export function seedVesperite(p, body) {
  if (!p || !body || !["planeta", "luna"].includes(body.kind)) return [];
  const quota = scaledQuota(1, body),
    rng = makeRng((body.seed ^ Math.imul(p.widthTiles, 0x9e3779b1) ^ 0x6d2b79f5) >>> 0),
    out = [],
    minDepth = 12,
    bottomMargin = 4,
    maxTries = quota * 2400;
  if (!quota || p.heightTiles - bottomMargin <= minDepth + 2) return out;
  for (let tries = 0; tries < maxTries && out.length < quota; tries++) {
    const tx = Math.floor(rng() * p.widthTiles),
      surface = p.heightMap[tx],
      from = Math.max(surface + minDepth, minDepth),
      span = p.heightTiles - bottomMargin - from;
    if (span < 1) continue;
    const ty = from + Math.floor(rng() * span),
      tile = p.tileAt(tx, ty);
    if (!host.has(tile)) continue;
    const open = sides.filter((d) => p.tileAt(tx + d.dx, ty + d.dy) === AIR);
    if (!open.length) continue;
    const x = (tx + 0.5) * TILE;
    if (Math.abs(wrapDelta(p.spawnX, x, p.width)) < 180) continue;
    if (out.some((q) => Math.hypot(wrapDelta(q.x, x, p.width) / TILE, q.ty - ty) < 22)) continue;
    const face = open[Math.floor(rng() * open.length)],
      variant = Math.floor(rng() * 3);
    p.setTile(tx, ty, VESPERITE);
    out.push({ tx, ty, x, y: (ty + 0.5) * TILE, face: face.id, variant, matrix: tile });
  }
  return out;
}

/** Punto del racimo que también puede alcanzar el puntero, no sólo el tile matriz. */
export function vesperFacet(s, wx, wy) {
  const p = s.planet;
  for (const q of s.vesperVeins || []) {
    if (p.tileAt(q.tx, q.ty) !== VESPERITE) continue;
    if (Math.abs(wrapDelta(q.x, wx, p.width)) > 10 || wy < q.y - 14 || wy > q.y + 7) continue;
    return { tx: q.tx, ty: q.ty, tile: VESPERITE, item: "vesperita", wx: q.x, wy: q.y - 3 };
  }
  return null;
}

/** Racimo pixelado de tres puntas, petróleo oscuro con facetas turquesa y un ápice ámbar. */
export function vesperiteArt(c, s, camX, camY, w, h) {
  const p = s.planet;
  for (const q of s.vesperVeins || []) {
    if (p.tileAt(q.tx, q.ty) !== VESPERITE) continue;
    const x = Math.round(wrapDelta(camX, q.x, p.width)),
      y = Math.round(q.y - camY);
    if (x < -18 || x > w + 18 || y < -18 || y > h + 18) continue;
    c.save();
    c.translate(x, y);
    if (q.face === "right" || q.variant === 1) c.scale(-1, 1);
    // Sombra mineral incrustada en la matriz, sin halo para que la veta no parezca común.
    P(c, [[-8, 5], [-6, 2], [-2, 1], [0, 3], [3, 1], [7, 3], [9, 6], [5, 8], [-5, 8]], "#153a40");
    // Punta central y dos cristales laterales: siluetas distintas, facetas de 1 px.
    P(c, [[-3, 3], [-5, -3], [-2, -11], [1, -14], [4, -8], [3, 2], [1, 5]], "#245b60");
    P(c, [[-3, 1], [-4, -3], [-2, -9], [0, -11], [0, 1]], "#39a69a");
    L(c, -2, -9, 0, -12, "#9bf1d6");
    P(c, [[-7, 4], [-8, 0], [-6, -5], [-3, -2], [-3, 3]], "#205158");
    L(c, -7, 0, -6, -4, "#58cbbb");
    P(c, [[3, 3], [4, -2], [7, -7], [9, -5], [8, 2], [6, 5]], "#28716f");
    L(c, 6, -3, 8, -6, "#8ae5cc");
    // El pequeño brillo ámbar identifica una Vesperita sin teñir todo el racimo de oro.
    R(c, -1, -6, 2, 2, "#e8b879");
    R(c, 0, -6, 1, 1, "#fff0bd");
    c.restore();
  }
}
