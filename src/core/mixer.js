/** Niveles locales. El interruptor histórico de silencio sigue siendo independiente de estas ganancias. */
import { PRECIP } from "./foley_bank.js";
export const MIX_PREF = "voyager.mix.v1";
export const MIX_DEFAULTS = Object.freeze({
  master: 100, wind: 25, weather: 100, ship: 100, jet: 100, life: 100, field: 100, ui: 100, music: 100,
});
// Esta clasificación no decide si un efecto debe cortarse al pausar: eso corresponde a su grupo de vida (world/ui).
const byId = Object.create(null);
for (const [family, ids] of Object.entries({
  wind: "windPass",
  ship: "turbine reactorBurst acImpact acIncoming acSeeker acRay boardTransfer boardApproach boardClamp orePress rampMove hatchOpen hatchSeal ignition gearUp gearDown lampDeploy lampFold skids dock room warpTravel warpArrive morphSeal morphWings morphDrum morphRail morphLock morphFold",
  jet: "jet jetOn jetOff jetDry",
  life: "bootSoil bootSand bootSnow bootRock bootMetal jump land wingsUp wingsRest hoof",
  field: "cavePlink pursuitServo gateWake robotBurst caveTap shieldHit shieldBreak suitHit wall mineSoil mineSand mineAsh mineSnow mineStone mineSandstone mineIce mineOre mineCopper mineIron mineGold mineCrystal mineThermoxite mineVesperite mineIolite minePlant drillBeam waterSplash lavaSplash lavaBurn kitMotor kitDrop kitLatch unfold struts pressure",
  ui: "radioCut manifestSeal chartStamp relayReady passReject passAccept pageTurn logEntry linkPair returnLatch portalLatch radarRisk radarSafe reserve dry toolReady habReady siteFound packClose stack mark detent panel send receive partial deny switchOn",
})) for (const id of ids.split(" ")) byId[id] = family;
for (const kit of Object.values(PRECIP)) for (const id of kit.ids) byId[id] = "weather";
export const soundFamily = id => byId[id];
export const percent = value => Math.max(0, Math.min(100, Math.round(value)));
export function loadLevels(storage) {
  const levels = { ...MIX_DEFAULTS };
  try {
    const saved = JSON.parse(storage?.getItem(MIX_PREF) || "{}");
    for (const id of Object.keys(levels)) if (Number.isFinite(saved?.[id])) levels[id] = percent(saved[id]);
  } catch {} // sin almacenamiento, el mezclador sigue funcionando en memoria
  return levels;
}
