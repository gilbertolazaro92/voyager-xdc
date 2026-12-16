module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    C = m["src/game/encounter_score.js"];
  check(
    "Ecos · cierre, transferencia y recibo sólo al cruzar sus marcas; reloj parado o reconstrucción del recibo en silencio",
    () => {
      for (const n of [30, 60, 144]) {
        const out = [],
          b = { play: (id) => out.push(id) };
        let prev = 0;
        for (let i = 1; i <= n * 4; i++) {
          const end = Math.min(2.8, i / n);
          C.boardingBeat(b, prev, end, 2.8);
          for (let j = 0; j < 3; j++) C.boardingBeat(b, end, end, 2.8);
          prev = end;
        }
        A.deepEqual(out, ["boardClamp", "boardTransfer", "manifestSeal"]);
      }
      const ids = [],
        b = { play: (k) => ids.push(k) };
      C.boardingBeat(b, 0, 0.38, 0.38);
      C.boardingBeat(b, 0.38, 0.38, 0.38);
      A.deepEqual(ids, ["manifestSeal"]);
    },
  );
  check(
    "Ecos · cada baja y cada disparo espacial suenan en su paso físico, no por dibujar varias veces una chispa",
    () => {
      const out = [],
        b = { play: (id) => out.push(id) },
        dt = 1 / 60,
        f = { down: 1, sparks: [{ x: 301 }], bolts: [{ k: "e", age: dt }] },
        stock = { laser: 1, missiles: 0, shield: 40, hull: 100 };
      C.sortieSounds(b, f, stock, 2, 1, 100, 50, 0, dt);
      A.deepEqual(out, [
        "acRay",
        "acSeeker",
        "acIncoming",
        "reactorBurst",
        "acImpact",
      ]);
      out.length = 0;
      f.bolts[0].age += dt;
      C.sortieSounds(b, f, stock, 1, 0, 100, 40, 1, dt);
      A.equal(out.length, 0);
    },
  );
};
