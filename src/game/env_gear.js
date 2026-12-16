/** Cartuchos del traje. El catálogo define el débito y la curva del instrumento. No cambia
 * el clima, no llama a daño, no amortigua caídas, disparos ni contacto térmico con lava. */
import { ambientProfile, exposureAt } from "./environment.js";
export const FILTER = 75;
export const LINERS = Object.freeze({
  cold: Object.freeze({
    code: "FR-01",
    title: "eqCold",
    desc: "eqColdNote",
    price: 6,
  }),
  heat: Object.freeze({
    code: "CT-01",
    title: "eqHeat",
    desc: "eqHeatNote",
    price: 9,
  }),
  rad: Object.freeze({
    code: "RD-01",
    title: "eqRad",
    desc: "eqRadNote",
    price: 12,
  }),
});
export const CHANNELS = Object.freeze(Object.keys(LINERS));
export function linerQuote(work, id) {
  if (!CHANNELS.includes(id)) return null;
  const fitted = work.env?.[id] === true,
    price = LINERS[id].price;
  return {
    fitted,
    price,
    why: fitted
      ? "eqAlready"
      : !Number.isSafeInteger(work.credits) || work.credits < price
        ? "evaShort"
        : "",
  };
}
// Porcentaje normalizado por canal, no HP ni un pronóstico de daño. La cabina sellada
// aísla los tres; el techo detiene sólo la precipitación. La radiación no consulta la hora.
export function exposureSample(profile, cover, weather, env) {
  const storm = cover === "exposed" && weather?.activo === true,
    raw = {
      cold:
        storm && profile === "envCold" && weather.tipo === "nieve" ? 100 : 0,
      heat:
        storm &&
        ["envHot", "envRad"].includes(profile) &&
        ["arena", "ceniza"].includes(weather.tipo)
          ? 100
          : 0,
      rad: profile === "envRad" && cover !== "sealed" ? 100 : 0,
    };
  const out = {};
  for (const id of CHANNELS)
    out[id] = {
      outside: raw[id],
      inside: raw[id] * (env?.[id] === true ? (100 - FILTER) / 100 : 1),
    };
  return out;
}
export function suitReading(s) {
  const profile = ambientProfile(s.sistema, s.cuerpo, s.starId, s.envSince);
  return exposureSample(profile, exposureAt(s), s.clima, s.workshop.env);
}
