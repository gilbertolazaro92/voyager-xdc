module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    lamp = m["src/game/headlamp.js"],
    watch = m["src/game/night_watch.js"];

  check("1.7.5: la linterna manual funciona de día en mundos daylight ≤ 0,65 y los mundos normales no cambian", () => {
    A.equal(watch.LOW_LIGHT_DAYLIGHT, 0.65);
    A.equal(watch.lowLuminosity({ view: { daylight: 0.65 } }), true);
    A.equal(watch.lowLuminosity({ view: { daylight: 0.66 } }), false);
    const base = {
      planet: { widthTiles: 16, crustY: new Float32Array(16).fill(160), tileAtPx: () => 0 },
      player: { x: 48, y: 120, h: 20 }, ship: { free: true, inOrbit: false }, hora: 12,
    };
    A.equal(lamp.lampArea({ ...base, view: { daylight: 0.65 } }), "lowLightSurface");
    A.equal(lamp.lampArea({ ...base, view: { daylight: 0.66 } }), "");
    A.equal(lamp.lampArea({ ...base, view: { daylight: 1 }, hora: 0 }), "surfaceNight");
  });

  check("1.7.5: los focos actuales de Alondra quedan activos en toda visita tenue, incluso en órbita", () => {
    const visit = { view: { daylight: 0.65 }, planet: {}, ship: { inOrbit: true, altitude: 420, phase: "orbit", mooredWreck: false } };
    A.equal(watch.lowLightVisit(visit), true);
    A.equal(watch.workLightTarget(visit), true);
    A.equal(watch.rigPosition(visit), 1);
    const dimFlight = { view: { daylight: 0.4 }, planet: {}, ship: { inOrbit: false, altitude: 230, phase: "flight", mooredWreck: false } };
    A.equal(watch.workLightTarget(dimFlight), true);
    const normalDay = { view: { daylight: 1 }, planet: {}, ship: { inOrbit: false, altitude: 0, phase: "landed", mooredWreck: false }, hora: 12 };
    A.equal(watch.workLightTarget(normalDay), false);
  });
};
