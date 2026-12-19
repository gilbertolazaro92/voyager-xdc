import assert from "node:assert/strict";
import { GameScene } from "../src/game/scene_game.js";
import { Inventory } from "../src/game/inventory.js";
import { AIR, DIRT, TILE } from "../src/game/world.js";

const WIDTH_TILES = 64;
const tree = () => ({ kind: "roble", bloques: 4, talado: 0, x: 8, y: TILE });
const plant = () => ({ drop: "fiber", talado: 0, x: 8, y: TILE });

function fullInventory(id = "stone") {
  const inv = new Inventory();
  inv.slots = Array.from({ length: inv.size }, () => ({ id, n: 64 }));
  return inv;
}

function oneEmptySlot() {
  const inv = new Inventory();
  inv.slots = Array.from({ length: inv.size }, (_, i) =>
    i < inv.size - 1 ? { id: "stone", n: 64 } : null);
  return inv;
}

function makeScene(inv, trees = [], plants = []) {
  const s = Object.create(GameScene.prototype);
  let tile = DIRT;
  const column = (tx) => ((tx % WIDTH_TILES) + WIDTH_TILES) % WIDTH_TILES;
  s.time = 0;
  s.avisoLlenoEn = -1;
  s.inside = false;
  s.yard = null;
  s.ship = { free: true };
  s.ruins = [];
  s.hab = null;
  s.blockBursts = [];
  s.drillRun = null;
  s.swing = 0;
  s.cuerpo = {};
  s.mined = false;
  s.player = { onGround: true, facing: 1, inventory: inv, x: 8, y: TILE };
  s.planet = {
    widthTiles: WIDTH_TILES,
    width: WIDTH_TILES * TILE,
    heightTiles: 64,
    beacon: null,
    plants,
    treesInColumn: (tx) => trees.filter((t) =>
      !t.talado && Math.floor(t.x / TILE) === column(tx)),
    tileAt: () => tile,
    mine: () => {
      if (tile === AIR) return null;
      const old = tile;
      tile = AIR;
      s.mined = true;
      return old;
    },
  };
  s.hud = { toast() {} };
  s.game = {
    i18n: { language: "es", t: (key) => key },
    audio: { tone() {}, play() {} },
  };
  s.soltarFlyer = () => {};
  return { s, get tile() { return tile; } };
}

function withRandom(value, fn) {
  const previous = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = previous; }
}

// Una lista de drops debe reservar los huecos en conjunto, no sumar rooms
// independientes que podrían corresponder al mismo hueco vacío.
{
  const inv = oneEmptySlot();
  const before = inv.toJSON();
  const drops = [{ id: "wood", n: 40 }, { id: "fiber", n: 1 }];
  assert.equal(inv.canAddAll(drops), false);
  assert.equal(inv.addAll(drops), false);
  assert.deepEqual(inv.toJSON(), before);
}

// Tala con mochila llena o con sitio sólo para una de las dos maderas.
{
  const inv = fullInventory();
  const t = tree();
  const { s } = makeScene(inv, [t]);
  assert.equal(s.chopTree(s.player, t), false);
  assert.equal(t.talado, 0);
  assert.equal(inv.count("wood"), 0);

  const partial = new Inventory();
  partial.add("wood", 1023);
  const t2 = tree();
  const second = makeScene(partial, [t2]);
  withRandom(0.9, () => assert.equal(second.s.chopTree(second.s.player, t2), false));
  assert.equal(t2.talado, 0);
  assert.equal(partial.count("wood"), 1023);
}

// Las semillas forman parte de la reserva: no se entrega la madera y se pierde
// la semilla cuando ambos drops necesitan el único hueco libre.
{
  const inv = oneEmptySlot();
  const t = tree();
  const { s } = makeScene(inv, [t]);
  withRandom(0, () => assert.equal(s.chopTree(s.player, t), false));
  assert.equal(t.talado, 0);
  assert.equal(inv.count("wood"), 0);
  assert.equal(inv.count("seeds"), 0);
  assert.equal(inv.slots.at(-1), null);
}

// Una planta no se arranca si su drop no cabe; un objetivo ya recogido no
// vuelve a pagar.
{
  const inv = fullInventory();
  const p = plant();
  const { s } = makeScene(inv, [], [p]);
  assert.equal(s.recogerPlanta(s.player, p), false);
  assert.equal(p.talado, 0);
  assert.equal(inv.count("fiber"), 0);
  assert.equal(s.recogerPlanta(s.player, p), false);

  const enough = new Inventory();
  const p2 = plant();
  const second = makeScene(enough, [], [p2]);
  assert.equal(second.s.recogerPlanta(second.s.player, p2), true);
  assert.equal(p2.talado, 1);
  assert.equal(enough.count("fiber"), 1);
  assert.equal(second.s.recogerPlanta(second.s.player, p2), false);
  assert.equal(enough.count("fiber"), 1);
}

// El derribo colateral es atómico para árbol y planta.
{
  const inv = new Inventory();
  inv.add("wood", 1023);
  const t = tree();
  const p = plant();
  const { s } = makeScene(inv, [t], [p]);
  assert.equal(s.derribarSinSuelo(0, 1), false);
  assert.equal(t.talado, 0);
  assert.equal(p.talado, 0);
  assert.equal(inv.count("wood"), 1023);
  assert.equal(inv.count("fiber"), 0);

  const enough = new Inventory();
  const t2 = tree();
  const p2 = plant();
  const second = makeScene(enough, [t2], [p2]);
  assert.equal(second.s.derribarSinSuelo(0, 1), true);
  assert.equal(t2.talado, 1);
  assert.equal(p2.talado, 1);
  assert.equal(enough.count("wood"), 2);
  assert.equal(enough.count("fiber"), 1);
}

// Al excavar el soporte se reserva también el mineral del tile. Si el conjunto
// no cabe, ni el terreno ni la flora cambian; si cabe, se entrega todo una vez.
{
  const inv = oneEmptySlot();
  const t = tree();
  const p = plant();
  const { s } = makeScene(inv, [t], [p]);
  const before = inv.toJSON();
  assert.equal(s.romperTileLocal({ tx: 0, ty: 1, tile: DIRT, item: "dirt" }, s.player), false);
  assert.equal(s.mined, false);
  assert.equal(t.talado, 0);
  assert.equal(p.talado, 0);
  assert.deepEqual(inv.toJSON(), before);

  const enough = new Inventory();
  const t2 = tree();
  const p2 = plant();
  const second = makeScene(enough, [t2], [p2]);
  assert.equal(second.s.romperTileLocal({ tx: 0, ty: 1, tile: DIRT, item: "dirt" }, second.s.player), true);
  assert.equal(second.s.mined, true);
  assert.equal(second.tile, AIR);
  assert.equal(t2.talado, 1);
  assert.equal(p2.talado, 1);
  assert.equal(enough.count("dirt"), 1);
  assert.equal(enough.count("wood"), 2);
  assert.equal(enough.count("fiber"), 1);
}

console.log("Botín: capacidad atómica, flora y excavación de soporte. OK.");
