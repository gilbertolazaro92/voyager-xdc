const A = require('node:assert/strict');

module.exports = ({m, check}) => {
  const V = m['src/game/vegetation.js'];
  const {wrapDelta} = m['src/game/util.js'];
  const FASE = [0.26, 0.62, 1];
  const ALTOS = {hongo: 8, cristalillo: 11, hueso: 5};

  // Referencias lineales independientes para las especies sin máscaras canvas.
  function treeReference(planet, wx, wy) {
    for (let i = planet.trees.length - 1; i >= 0; i--) {
      const t = planet.trees[i], dx = wrapDelta(t.x, wx, planet.width), dy = wy - t.y;
      if (t.talado || Math.abs(dx) > 100 || dy < -125 || dy > 2) continue;
      const k = FASE[t.fase === undefined ? 2 : t.fase] || 1;
      const alto = Math.max(4, Math.round(t.alto * k));
      const ancho = Math.max(3, Math.round(t.ancho * k));
      if (Math.abs(wrapDelta(wx, t.x, planet.width)) > ancho * 0.5 + 2) continue;
      if (wy > t.y + 2 || wy < t.y - alto) continue;
      return t;
    }
    return null;
  }
  function plantReference(planet, wx, wy) {
    for (let i = planet.plants.length - 1; i >= 0; i--) {
      const p = planet.plants[i], dx = wrapDelta(p.x, wx, planet.width), dy = wy - p.y;
      if (p.talado || !p.drop || Math.abs(dx) > 12 || dy < -16 || dy > 2) continue;
      if (Math.abs(wrapDelta(wx, p.x, planet.width)) > 4) continue;
      const alto = ALTOS[p.kind] * (0.6 + (p.variante || 0.5) * 0.6) + 2;
      if (wy > p.y + 2 || wy < p.y - alto) continue;
      return p;
    }
    return null;
  }
  function reachReference(planet, px, alcance) {
    let mejor = null, mejorD = alcance;
    for (const p of planet.plants) {
      if (p.talado || !p.drop) continue;
      const d = Math.abs(wrapDelta(px, p.x, planet.width));
      if (d <= mejorD) {mejorD = d; mejor = p;}
    }
    return mejor;
  }

  check('flora: consultas locales conservan selección, solapamientos, wrap y desempates', () => {
    for (const width of [128, 1000, 1024, 8192]) {
      const planet = {width};
      planet.trees = Array.from({length: 96}, (_, i) => ({
        x: (i * 173) % width, y: (i * 37) % 160, kind: 'muerto',
        alto: 12 + (i % 5) * 7, ancho: 8 + (i % 7) * 9,
        fase: i % 3, talado: i % 11 === 0, id: i,
      }));
      planet.plants = Array.from({length: 80}, (_, i) => ({
        x: (i * 97 + 3) % width, y: (i * 29) % 160,
        kind: ['hongo', 'cristalillo', 'hueso'][i % 3],
        drop: i % 7 === 0 ? null : 'fiber', variante: (i % 9) / 9,
        talado: i % 13 === 0, id: i,
      }));
      for (let i = 0; i < 96; i++) {
        const t = planet.trees[i], p = planet.plants[i % planet.plants.length];
        for (const dx of [-101, -100, -4, 0, 4, 100, 101]) {
          for (const dy of [-125, -20, 0, 2, 3]) {
            A.equal(V.treeAtPoint(planet, t.x + dx, t.y + dy), treeReference(planet, t.x + dx, t.y + dy),
              `árbol width=${width} i=${i} dx=${dx} dy=${dy}`);
          }
        }
        for (const dx of [-13, -12, -4, 0, 4, 12, 13]) {
          for (const dy of [-16, -5, 0, 2, 3]) {
            A.equal(V.plantAtPoint(planet, p.x + dx, p.y + dy), plantReference(planet, p.x + dx, p.y + dy),
              `planta width=${width} i=${i} dx=${dx} dy=${dy}`);
          }
        }
        for (const reach of [-1, 0, 1, 20, 100, width / 2, width, Infinity, NaN]) {
          A.equal(V.plantInReach(planet, p.x, reach), reachReference(planet, p.x, reach),
            `alcance width=${width} i=${i} reach=${reach}`);
        }
      }
    }

    const overlap = {width: 1024,
      trees: [0, 1].map(id => ({x: 0, y: 100, kind: 'muerto', alto: 40, ancho: 30, fase: 2, id})),
      plants: [0, 1].map(id => ({x: 100, y: 100, kind: 'hongo', drop: 'fiber', variante: .5, id}))};
    A.equal(V.treeAtPoint(overlap, 1024, 90), overlap.trees[1], 'la última copa solapada sigue delante');
    A.equal(V.plantAtPoint(overlap, 100, 95), overlap.plants[1], 'la última planta solapada sigue delante');
    overlap.plants.push({x: 140, y: 100, kind: 'hongo', drop: 'fiber', id: 2});
    A.equal(V.plantInReach(overlap, 120, 20), overlap.plants[2], 'en alcance, un empate gana el elemento posterior');
    A.equal(V.plantInReach(overlap, 120, 19.99), null, 'fuera de alcance no aparece por estar en otra celda');
  });
};
