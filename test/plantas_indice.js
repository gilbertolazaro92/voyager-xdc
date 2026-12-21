const A = require('node:assert/strict');

module.exports = ({m, check}) => {
  const {Planet, TILE} = m['src/game/world.js'];
  const {wrap} = m['src/game/util.js'];
  const {floraPlan} = m['src/game/scene_game.js'];

  function reference(scene, tx, ty) {
    const p = scene.planet, column = wrap(tx, p.widthTiles);
    const trees = (p.trees || []).filter(t => !t.talado && Math.floor(t.x / TILE) === column && Math.floor(t.y / TILE) === ty);
    const plants = (p.plants || []).filter(q => !q.talado && Math.floor(q.x / TILE) === column && Math.floor(q.y / TILE) === ty);
    return {tx, ty, trees, plants, drops: [
      ...trees.map(() => ({id: 'wood', n: 2})),
      ...plants.filter(q => q.drop).map(q => ({id: q.drop, n: 1})),
    ]};
  }

  check('excavación: índice de plantas conserva flora, orden, botín e invalidación', () => {
    const p = Object.create(Planet.prototype);
    p.widthTiles = 16; p.width = 16 * TILE;
    p.trees = Array.from({length: 24}, (_, i) => ({
      x: (i * 29) % p.width, y: (i % 5) * TILE, talado: i % 6 === 0, id: `t${i}`,
    }));
    p.plants = Array.from({length: 80}, (_, i) => ({
      x: (i * 37 + 8) % p.width, y: (i % 7) * TILE,
      talado: i % 9 === 0, drop: i % 4 === 0 ? null : (i % 2 ? 'fiber' : 'crystal'), id: `p${i}`,
    }));
    p.rebuildTreeIndex(); p.rebuildPlantIndex();
    const scene = {planet: p};
    const compare = (tx, ty) => A.deepEqual(floraPlan(scene, tx, ty), reference(scene, tx, ty), `tx=${tx}, ty=${ty}`);
    for (const tx of [-17, -1, 0, 3, 15, 16, 31]) for (const ty of [-1, 0, 1, 2, 5, 8]) compare(tx, ty);

    // La ruta anterior sigue disponible para planetas simulados sin el método.
    const indexed = floraPlan(scene, 3, 2);
    p.plantsInColumn = null;
    A.deepEqual(floraPlan(scene, 3, 2), indexed, 'fallback lineal sin plantsInColumn');
    delete p.plantsInColumn;

    const added = {x: 3 * TILE + 8, y: 2 * TILE, talado: 0, drop: 'fiber', id: 'added'};
    p.plants.push(added); p.indexPlant(added, p.plants.length - 1);
    compare(3, 2);
    A.equal(p.plantsInColumn(3).filter(q => q === added).length, 1, 'un alta explícita no se indexa dos veces');

    const automatic = {x: 3 * TILE + 1, y: 2 * TILE, talado: 0, drop: 'crystal', id: 'automatic'};
    p.plants.push(automatic); compare(3, 2); // la longitud invalida perezosamente
    added.talado = 1; compare(3, 2);          // la tala se lee en cada consulta
    added.talado = 0;

    p.plants = p.plants.map(q => ({...q})); compare(3, 2); // identidad nueva, misma longitud
    p.plants[0].x = (p.plants[0].x + 5 * TILE) % p.width;
    p.rebuildPlantIndex();                   // las coordenadas son estables salvo reconstrucción explícita
    for (const tx of [-1, 0, 3, 8, 15, 16]) for (const ty of [0, 1, 2, 6]) compare(tx, ty);

    const generated = new Planet({seed: 1389, widthTiles: 32, airTiles: 30, groundTiles: 30});
    A.equal(generated.plantIndexRef, generated.plants, 'generar construye el índice de plantas');
    A.equal(generated.plantIndexLength, generated.plants.length);
    A.deepEqual(generated.plantsInColumn(0), generated.plants.filter(q => !q.talado && Math.floor(q.x / TILE) === 0));
  });
};
