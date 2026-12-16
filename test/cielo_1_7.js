module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    R = m["src/game/render.js"],
    G = m["src/game/galaxy.js"];

  check("1.7.0: clase y color K/G/A del sol coinciden en todos los sistemas", () => {
    const galaxy = G.makeGalaxy(730114);
    const seen = new Set();
    for (const star of galaxy.stars) {
      const system = G.systemFor(star, "normal"), type = G.STELLAR[star.spec];
      A.equal(system.star.type, type.type);
      A.equal(system.star.tint, type.color);
      seen.add(type.type);
    }
    A.deepEqual([...seen].sort(), ["A", "G", "K"]);
  });

  check("1.7.0: zona habitable normal, órbita interior más luminosa y exterior casi nocturna", () => {
    const band = { near: 60, far: 240, inner: 120, outer: 180 };
    const near = R.solarDaylight({ dist: 60 }, band),
      mild = R.solarDaylight({ dist: 150 }, band),
      far = R.solarDaylight({ dist: 240 }, band);
    A.ok(near > 1.5 && near <= 1.65);
    A.equal(mild, 1);
    A.ok(far >= 0.06 && far < 0.1);
    const radii = [60, 150, 240].map((dist) => R.apparentSunRadius({ dist }, band, "G"));
    A.ok(radii[0] > radii[1] && radii[1] > radii[2] && radii[2] < 5);
    A.ok(R.apparentSunRadius({ dist: 150 }, band, "A") > R.apparentSunRadius({ dist: 150 }, band, "G"));
  });

  check("1.7.0: luna real cruza el cielo, está bajo el horizonte fuera de su arco y no se inventan lunas", () => {
    const moon = { ang: 0 };
    const high = R.moonSkyPose(moon, 12, 0, 800, 400),
      low = R.moonSkyPose(moon, 0, 0, 800, 400);
    A.ok(high && high.aboveHorizon);
    A.equal(high.x, 400);
    A.equal(low, null);

    const priorSeed = game.state.seed;
    try {
      game.state.seed = 123456789;
      game.startGame(null);
      const scene = game.play,
        planet = scene.sistema.bodies.find((b) => b.kind === "planeta" && b.moons.length);
      A.ok(planet, "el sistema determinista debe tener al menos un planeta con luna");
      scene.cargarCuerpo(planet, false);
      A.deepEqual(scene.view.moons.map((m) => m.id), planet.moons);
      A.equal(scene.view.star.type, scene.sistema.star.type);
      A.equal(scene.view.daylight, R.solarDaylight(planet, scene.sistema.band));
      const realMoon = scene.view.moons[0];
      const hour = ((12 - realMoon.ang * 24 / (Math.PI * 2)) % 24 + 24) % 24;
      scene.view.drawSurfaceMoons(game.renderer.ctx, 0, 0, hour, 0, 1);

      const bare = scene.sistema.bodies.find((b) => b.kind === "planeta" && !b.moons.length);
      if (bare) {
        scene.cargarCuerpo(bare, false);
        A.equal(scene.view.moons.length, 0);
        scene.view.drawSurfaceMoons(game.renderer.ctx, 0, 0, 12, 0, 1);
      }
    } finally {
      game.state.seed = priorSeed;
      game.startGame(null);
    }
  });
};
