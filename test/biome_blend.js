const A = require('node:assert/strict');

module.exports = ({m, check}) => {
  const {Planet, TILE} = m['src/game/world.js'];
  const {wrap, clamp} = m['src/game/util.js'];

  // Referencia independiente: recorrido, acumulación, orden estable y fórmula anteriores.
  function reference(p, px, radio = 8) {
    const ancho = p.width, x = wrap(px, ancho), R = radio * TILE, pesos = new Map();
    const desde = Math.floor((x - R) / TILE), hasta = Math.floor((x + R) / TILE);
    for (let i = desde; i <= hasta; i++) {
      const c = wrap(i, p.widthTiles);
      let d = Math.abs((c + 0.5) * TILE - x);
      if (d > ancho / 2) d = ancho - d;
      if (d >= R) continue;
      const b = p.biomeMap[c];
      pesos.set(b, (pesos.get(b) || 0) + (1 - d / R));
    }
    const orden = [...pesos.entries()].sort((p1, p2) => p2[1] - p1[1]);
    const a = orden[0] ? orden[0][0] : p.biomeMap[0];
    const b = orden[1] ? orden[1][0] : a;
    const t = orden[1] ? clamp(orden[1][1] / (orden[0][1] + orden[1][1]), 0, 0.5) : 0;
    return {a, b, t};
  }

  check('biomas: selección de dos máximos equivale a Map + sort en wrap, empates y radios extremos', () => {
    const patterns = [
      ['PRAIRIE'], ['A', 'B'], ['A', 'A', 'B', 'C', 'B', 'A'],
      ['A', 'B', 'A', 'C', 'D', 'C', 'B'],
    ];
    for (const widthTiles of [1, 2, 3, 7, 16, 64, 257]) {
      const width = widthTiles * TILE;
      for (const pattern of patterns) {
        const p = Object.create(Planet.prototype);
        p.widthTiles = widthTiles; p.width = width;
        p.biomeMap = Array.from({length: widthTiles}, (_, i) => pattern[i % pattern.length]);
        const positions = [-2 * width - 3, -1, 0, .1, TILE / 2, width / 2, width - 1, width, width + 13, NaN];
        for (const px of positions) for (const radio of [undefined, 0, -2, .5, .75, 1, 8, 32, 1024, NaN]) {
          A.deepEqual(p.biomeBlendAt(px, radio), reference(p, px, radio),
            `ancho=${widthTiles}, patrón=${pattern}, px=${px}, radio=${radio}`);
        }
      }
    }
    const tie = Object.create(Planet.prototype);
    tie.widthTiles = 4; tie.width = 4 * TILE; tie.biomeMap = ['A', 'B', 'C', 'D'];
    A.deepEqual(tie.biomeBlendAt(16, .75), {a: 'A', b: 'B', t: .5});
    tie.biomeMap = ['B', 'A', 'C', 'D'];
    A.deepEqual(tie.biomeBlendAt(16, .75), {a: 'B', b: 'A', t: .5});
  });
};
