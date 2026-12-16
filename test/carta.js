module.exports = ({ m, check }) => {
  const a = require("node:assert/strict"),
    { makeGalaxy, fare, restoreChart, bearing } = m["src/game/galaxy.js"];
  check(
    "Carta: 256 semillas, 32 identidades, cuatro puertos, enlace natal y conectividad física sin fronteras",
    () => {
      for (let i = 0; i < 256; i++) {
        const A = makeGalaxy(Math.imul(i, 0x831c5377));
        a.equal(new Set(A.stars.map((b) => b.seed)).size, 32);
        a.equal(new Set(A.stars.map((b) => b.name)).size, 32);
        for (let j = 0; j < 4; j++)
          a.equal(A.stars.filter((b) => b.sector === j && b.port).length, 1);
        a.equal(fare(A.stars[0], A.stars[1]), 20);
        const seen = new Set([0]),
          q = [A.stars[0]];
        while (q.length) {
          const b = q.pop();
          for (const c of A.stars)
            if (!seen.has(c.i) && fare(b, c) > 0) {
              seen.add(c.i);
              q.push(c);
            }
        }
        a.equal(seen.size, 32);
      }
    },
  );
  check(
    "Carta: límites exactos e inclusivos en ambas direcciones, coordenadas reproducibles e independientes del visor",
    () => {
      const p = { x: 0, y: 0 };
      for (const [x, cost] of [
        [0, 0],
        [18, 20],
        [19, 40],
        [36, 40],
        [37, 60],
        [54, 60],
        [55, null],
      ]) {
        a.equal(fare(p, { x, y: 0 }), cost);
        a.equal(fare({ x, y: 0 }, p), cost);
      }
      const A = makeGalaxy(123456789);
      a.deepEqual(A, makeGalaxy(123456789));
      a.notDeepEqual(A, makeGalaxy(987));
      a.equal(bearing(A, A.stars[31]), "V1-21I3V9-G31");
    },
  );
  check(
    "Carta: una ranura anterior se convierte en origen, no consulta ni mezcla otra ranura",
    () => {
      const c = restoreChart(0, { progreso: { P0: { excavado: "7x71" } } });
      a.equal(c.here, "G00");
      a.deepEqual(c.away, {});
      const x = restoreChart(34, {
        galaxy: {
          v: 1,
          system: "G01",
          away: { G01: {}, G00: { P0: { hora: 12 } }, BAD: { S0: 7 } },
        },
      });
      a.equal(x.here, "G01");
      a.deepEqual(x.away, { G00: { P0: { hora: 12 } } });
    },
  );
};
