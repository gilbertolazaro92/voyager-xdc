/** Atlas orbital. Distancias de órbita del catálogo, nunca la proyección en pantalla.
 * La geología y la ficha comparten exactamente el mismo perfil por columna. */
import { makeRng, clamp } from "./util.js";

const TAU = 2 * Math.PI;
export const SURVEYS = {
  garden: { tint: "#6aa8a0", sterile: false },
  scorched: { tint: "#df905b", sterile: true, biome: "HOT_WASTE" },
  frozen: { tint: "#9cc9ea", sterile: true, biome: "ICE_WASTE" },
  regolith: { tint: "#aaa1a6", sterile: true, biome: "REGOLITH" },
};
export function solarBand(planets, profile=null) {
  const d = planets.map((b) => b.dist),
    near = Math.min(...d),
    far = Math.max(...d),
    span = far - near;
  let inner = near + span / 3,
    outer = far - span / 3;
  if(profile){inner=near+span*profile.inner;outer=near+span*profile.outer;}
  if (!d.some((v) => v >= inner && v <= outer)) {
    const mid = profile ? (inner + outer) / 2 : (near + far) / 2;
    const closest = d.reduce((a, b) => (Math.abs(a - mid) <= Math.abs(b - mid) ? a : b));
    inner = Math.min(inner, closest);
    outer = Math.max(outer, closest);
  }
  return { near, far, inner, outer };
}
export function classifyBody(body, orbit, band) {
  const { dist } = orbit,
    { near, far, inner, outer } = band;
  const zone = dist < inner ? "hot" : dist > outer ? "cold" : "mild";
  const mean =
    zone === "hot"
      ? 52 + (96 * (inner - dist)) / (inner - near)
      : zone === "cold"
        ? -35 - (102 * (dist - outer)) / (far - outer)
        : 24 - (19 * (dist - inner)) / (outer - inner);
  const roll = makeRng(body.seed ^ 0x2f5fc913)(),
    moon = body.kind === "luna";
  const temperatureC = Math.round(mean + (moon ? -12 - 24 * roll : 4 * roll - 2));
  const type =
    zone === "hot"
      ? "scorched"
      : zone === "cold"
        ? "frozen"
        : !moon
          ? "garden"
          : temperatureC < -8
            ? "frozen"
            : "regolith";
  return { zone, temperatureC, type, tint: SURVEYS[type].tint, hasAtmosphere: !moon };
}
/** Bandas térmicas y de humedad continuas, moduladas y giradas por semilla.
 * La onda dominante garantiza región cálida, templada y fría incluso en mundos pequeños. */
export function surfaceProfile(type, seed) {
  const spec = SURVEYS[type];
  if (!spec) return null;
  if (spec.sterile) return () => spec.biome;
  const rng = makeRng(seed ^ 0x58ef23a1),
    a = TAU * rng(),
    b = TAU * rng(),
    c = TAU * rng();
  return (x, width) => {
    const u = (x * TAU) / width,
      heat = Math.cos(u + a) + 0.14 * Math.cos(3 * u + b),
      wet = Math.sin(2 * u + c);
    if (heat < -0.48) return "TUNDRA";
    if (heat > 0.48 + 0.21 * wet) return "DESERT";
    return wet > 0.54 ? "PRAIRIE" : "TEMPLATE";
  };
}

/** Factores relativos a la física jugable del planeta de 320 bloques, no g terrestres. */
export function surfaceGravity(width) {
  const w = Number.isFinite(width) ? width : 320;
  const u = clamp((w - 320) / (w < 320 ? 192 : 384), -1, 1);
  return { accel: 1 + 0.3 * u, pace: 1 + 0.2 * u };
}
