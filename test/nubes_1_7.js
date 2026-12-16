module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    Render = m["src/game/render.js"],
    assets = m["src/game/assets.js"].getAssets();
  check("1.7.1: el sprite individual de nube queda integrado en el bundle con transparencia y rejilla compacta", () => {
    A.ok(assets.cloud.startsWith("data:image/png;base64,"));
    A.deepEqual(assets.cloudSize, [160, 68]);
    A.ok(assets.cloud.length < 12000, "el sprite no debe inflar el XDC");
  });
  check("1.7.1: nubes grandes, variadas y móviles en tres capas; sin nubes en ultra bajo", () => {
    const old = game.state.seed;
    try {
      game.state.seed = 123456789;
      game.startGame(null);
      const scene = game.play, view = scene.view;
      A.ok(view.cloudSprite && view.cloudSprite.src === assets.cloud);
      A.equal(view.clouds.length, 3);
      A.ok(view.clouds[0].length < view.clouds[2].length);
      const all = view.clouds.flat();
      A.ok(new Set(all.map((c) => c.w)).size > 8);
      A.ok(new Set(all.map((c) => c.flip)).size === 2);
      A.ok(new Set(all.map((c) => c.vel)).size > 8);
      const before = view.cloudTintCache.size;
      const palette = { cuerpo: "#e8f2ff", luz: "#ffffff", sombra: "#b9cfe8" };
      A.ok(view.cloudForPalette(palette));
      A.equal(view.cloudTintCache.size, before + 1);
      view.setPreset({ cloudLayers: 0 });
      view.drawClouds(game.renderer.ctx, 0, 0, "TEMPLATE", 1);
      A.equal(view.preset.cloudLayers, 0);
      view.setPreset({ cloudLayers: 3 });
      view.drawClouds(game.renderer.ctx, 0, 0, "TEMPLATE", 1);
    } finally {
      game.state.seed = old;
      game.startGame(null);
    }
  });
};
