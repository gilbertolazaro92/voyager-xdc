/** Carta 1: cada índice tiene su propio PRNG. Añadir otros sectores no cambia un solo punto anterior. */
import { makeRng } from "./util.js";
import { BAND_CHARGE } from "./reactor_model.js";
import { resolveSurfaces } from "./surface_extent.js";
import { makeSystem, cuerpoInicial } from "./starsystem.js";
export const HOME = "G00";
export const BAND_SIZE = 18;
export const SECTORS = ["LIRA", "VELA", "ARA", "CORVO"];
export const STELLAR = [
  { type: "K", color: "#ffad7c", inner: 0.17, outer: 0.44 },
  { type: "G", color: "#ffdb8f", inner: 1 / 3, outer: 2 / 3 },
  { type: "A", color: "#addcf9", inner: 0.49, outer: 0.83 },
];
const cells = [
  [3, 1],
  [2, 1],
  [1, 0],
  [3, 0],
  [0, 1],
  [2, 0],
  [0, 0],
  [1, 1],
];
const names = [
  "ASTER",
  "BRUMA",
  "CAEL",
  "CALIMA",
  "DENEB",
  "DORIA",
  "ELIA",
  "ERID",
  "ESTELA",
  "FARO",
  "GEMA",
  "HALO",
  "IRIS",
  "IZAR",
  "JASPE",
  "KAIR",
  "LUMEN",
  "MAIA",
  "MERID",
  "NACAR",
  "NAIRA",
  "ONICE",
  "ORIEL",
  "PRISMA",
  "QUILLA",
  "RIGEL",
  "SIRMA",
  "TALOS",
  "UMBRIA",
  "VEGA",
  "YARA",
  "ZAFIR",
];
export function makeGalaxy(seed, sectorCount = SECTORS.length) {
  const count = Number.isInteger(sectorCount)
    ? Math.max(4, Math.min(12, sectorCount))
    : 4;
  const root = seed >>> 0,
    r = makeRng(root ^ 0x7c319e3a),
    tags = names.slice();
  for (let i = tags.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [tags[i], tags[j]] = [tags[j], tags[i]];
  }
  const stars = [],
    ports = [
      0,
      ...Array.from({ length: count - 1 }, (_, i) => i + 1).map(
        (k) =>
          8 * k + Math.floor(makeRng(root ^ Math.imul(k, 0x5327acb1))() * 8),
      ),
    ];
  for (let i = 0; i < count * 8; i++) {
    const sector = i >> 3,
      sysSeed = (root + Math.imul(i, 0x9e3779b9)) >>> 0,
      q = makeRng(sysSeed ^ 0x633a92e7),
      cell = cells[i % 8];
    let x = (cell[0] + (sector % 2) * 4) * 14 + Math.round(q() * 6) - 3,
      y = (cell[1] + (sector >> 1) * 2) * 14 + Math.round(q() * 6) - 3;
    if (i === 1) {
      x = stars[0].x - 14;
      y = stars[0].y + Math.round(q() * 4) - 2;
    }
    const spec = i === 0 ? 1 : Math.floor(q() * 3);
    stars.push({
      id: "G" + String(i).padStart(2, "0"),
      i,
      sector,
      x,
      y,
      seed: sysSeed,
      name:
        i === 0 ? "SOL" : i < 32 ? tags[i] : tags[i % 32] + "-" + (sector + 1),
      spec,
      port: ports.includes(i),
    });
  }
  return {
    v: 1,
    seed: root,
    stars,
    byId: Object.fromEntries(stars.map((s) => [s.id, s])),
  };
}
export function fare(a, b) {
  if (!a || !b) return null;
  const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  if (!d) return 0;
  for (let k = 1; k <= 3; k++) if (d <= (BAND_SIZE * k) ** 2) return k * BAND_CHARGE;
  return null;
}
export function systemFor(star, kind) {
  if (star.id === HOME) return makeSystem(star.seed, kind, null, STELLAR[star.spec]);
  const p = STELLAR[star.spec];
  return makeSystem(star.seed, "normal", {
    ...p,
    inner: star.spec === 0 && star.seed % 3 === 0 ? 0 : p.inner,
    name: star.name,
    port: star.port,
  });
}
// El catálogo efectivo es ligero: se resuelven anchos, nunca se construyen superficies aquí.
export function chartedSystem(star,kind,records={},loading=null) {
  const sys=systemFor(star,kind);
  return resolveSurfaces(sys,records,loading,loading ? cuerpoInicial(sys,loading.cuerpo).id : null);
}
// La copia activa sigue en «progreso» por compatibilidad. away contiene SÓLO sistemas inactivos, no duplica la galaxia en cada ranura.
export function restoreChart(seed, save) {
  const atlas = makeGalaxy(seed),
    data = save?.galaxy;
  const here =
      data?.v === 1 && Object.hasOwn(atlas.byId, data.system)
        ? data.system
        : HOME,
    away = {};
  if (data?.v === 1)
    for (const s of atlas.stars) {
      const p = data.away?.[s.id];
      if (s.id !== here && p && typeof p === "object" && !Array.isArray(p))
        away[s.id] = p;
    }
  return { atlas, here, away };
}
export function chartState(s) {
  return {
    v: 1,
    system: s.starId,
    away: { ...s.distant },
    mark: s.navMark || null,
  };
}
export function bearing(atlas, star) {
  return "V1-" + atlas.seed.toString(36).toUpperCase() + "-" + star.id;
}
