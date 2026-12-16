module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    vegetation = m["src/game/vegetation.js"],
    strata = m["src/game/land_strata.js"],
    fx = m["src/game/harvest_fx.js"],
    world = m["src/game/world.js"];

  check("1.7.2: tala anima el árbol existente sin cambiar su marca de tala", () => {
    const tree = { kind: "muerto", x: 12, y: 48, alto: 28, ancho: 14, talado: 0, variante: 0 };
    A.ok(vegetation.beginTreeBreak(tree, 4, -1));
    A.equal(tree.talado, 1);
    A.deepEqual(tree.breakFx, { at: 4, dir: -1 });
    const planet = { trees: [tree], width: 256 };
    vegetation.drawVegetation(game.renderer.ctx, planet, 0, 0, 160, 4.2, 0, true);
    A.ok(tree.breakFx);
    vegetation.drawVegetation(game.renderer.ctx, planet, 0, 0, 160, 4.6, 0, true);
    A.equal(tree.breakFx, null);
    A.equal(tree.talado, 1);
    A.equal(vegetation.beginTreeBreak(tree, 5, 1), false);
  });

  check("1.7.8: la animación de tala se dibuja en la posición del árbol, no en el origen del lienzo", () => {
    const tree = { kind: "muerto", x: 40, y: 80, alto: 28, ancho: 14, talado: 0, variante: 0 };
    vegetation.beginTreeBreak(tree, 1, -1);
    const translations = [];
    const ctx = {
      globalAlpha: 1,
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, rotate() {},
      translate(x, y) { translations.push([x, y]); },
      fillRect() {},
    };
    vegetation.drawVegetation(ctx, { trees: [tree], width: 256 }, 0, 0, 160, 1.2, 0, true);
    A.ok(translations.filter(([x, y]) => x === 40 && y === 80).length >= 2,
      "ambos fragmentos deben partir del x/y real del árbol en pantalla");
  });

  check("1.7.2: los fragmentos usan colores de cada tile y el acento, son efímeros y no cambian el drop", () => {
    const dirt = strata.tileBreakColors(world.DIRT, "#c98d5b"),
      sand = strata.tileBreakColors(world.SAND, "#c98d5b"),
      ice = strata.tileBreakColors(world.ICE, "#c98d5b");
    A.ok(dirt.includes("#c98d5b"));
    A.notDeepEqual(dirt, sand);
    A.notDeepEqual(sand, ice);
    const burst = fx.makeBlockBurst(32, 48, dirt, 2, 3);
    A.equal(burst.parts.length, 8);
    A.ok(burst.parts.every((p) => dirt.includes(p.color)));
    const bursts = [burst];
    fx.stepBlockBursts(bursts, 0.12);
    A.equal(bursts.length, 1);
    fx.drawBlockBursts(game.renderer.ctx, bursts, 0, 0, 256);
    fx.stepBlockBursts(bursts, 0.25);
    A.equal(bursts.length, 0);
    A.equal(m["src/game/mining.js"].tileDrop(world.DIRT), "dirt");
    A.equal(m["src/game/mining.js"].tileDrop(world.ICE), "stone");
  });
};
