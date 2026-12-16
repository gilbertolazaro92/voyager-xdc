/** Registro de taller por expedición: ramas de traje/herramienta y tres módulos pasivos. */
export const BRANCHES = ["health", "shield", "walk", "flight", "tank", "charger", "mine"];
export const BRANCH_NAMES = [
  "evaHealth",
  "evaShield",
  "evaWalkModule",
  "evaFlight",
  "evaTank",
  "evaCharger",
  "evaMining",
];
// El cargador avanza de dos en dos: 8 → 10 → 12 → 14 disparos antes del bloqueo.
export const CHARGER_STEP = 2;
export const SHOT_LIMIT = 8;
export const PRICES = [3, 6, 9];
export const MAX_LEVELS = Object.freeze({ mine: 2 });
export const MINING_LEVEL_MULTIPLIERS = Object.freeze([1, 1.25, 1.5]);
export const MINING_MATERIAL_COSTS = Object.freeze([
  Object.freeze({ copper: 2 }),
  Object.freeze({ copper: 2, iron: 1 }),
]);
const rank = (id, x) => (Number.isInteger(x) ? Math.min(maxUpgradeLevel(id), Math.max(0, x)) : 0);
export function maxUpgradeLevel(id) { return MAX_LEVELS[id] || 3; }
export function miningMultiplier(level) {
  return MINING_LEVEL_MULTIPLIERS[rank("mine", level)];
}
export function effectiveMiningMultiplier(level, developmentOverride = 1) {
  const debug = Number.isFinite(developmentOverride) ? Math.max(1, developmentOverride) : 1;
  return Math.max(miningMultiplier(level), debug);
}
export function shotLimit(levels) {
  return SHOT_LIMIT + CHARGER_STEP * rank("charger", levels?.charger);
}
export function workshopRecord(data) {
  const levels = {};
  for (const id of BRANCHES) levels[id] = rank(id, data?.levels?.[id]);
  return {
    v: 3,
    env: {
      cold: data?.v === 3 && data.env?.cold === true,
      heat: data?.v === 3 && data.env?.heat === true,
      rad: data?.v === 3 && data.env?.rad === true,
    },
    credits:
      Number.isSafeInteger(data?.credits) && data.credits > 0
        ? data.credits
        : 0,
    levels,
  };
}
export function stepSize(id) {
  return id === "walk" || id === "flight" ? 10 : id === "charger" ? CHARGER_STEP : 20;
}
export function statusValue(id, n) {
  if (id === "mine") return miningMultiplier(n);
  const base = id === "charger" ? SHOT_LIMIT : 100;
  return base + stepSize(id) * rank(id, n);
}
export function suitStats(levels) {
  return {
    maxHealth: statusValue("health", levels?.health),
    maxShield: statusValue("shield", levels?.shield),
    maxJet: statusValue("tank", levels?.tank),
    walkFactor: 1 + 0.1 * rank("walk", levels?.walk),
    flightFactor: 1 + 0.1 * rank("flight", levels?.flight),
  };
}
export function formatUpgradeValue(id, value, unit = "") {
  return id === "mine" ? "×" + Number(value).toFixed(2) : String(value) + unit;
}
function freeCount(inventory, id) {
  return inventory?.slots?.reduce((n, q) => n + (q?.id === id && !q.fav ? q.n : 0), 0) || 0;
}
export function upgradeQuote(work, id, inventory = null) {
  if (!BRANCHES.includes(id)) return null;
  const n = rank(id, work.levels[id]),
    max = maxUpgradeLevel(id),
    price = n >= max ? null : PRICES[n] ?? null,
    materials = id === "mine" && n < max ? MINING_MATERIAL_COSTS[n] : null,
    missingMaterials = !!(materials && inventory && Object.entries(materials).some(([item, count]) => freeCount(inventory, item) < count));
  return {
    n,
    max,
    price,
    from: statusValue(id, n),
    to: statusValue(id, Math.min(max, n + 1)),
    materials,
    why: price === null ? "evaDone" : work.credits < price ? "evaShort" : missingMaterials ? "evaMaterialsShort" : "",
  };
}
