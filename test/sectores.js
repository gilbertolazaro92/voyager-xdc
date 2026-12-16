module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    { makeGalaxy, bearing, fare } = M("galaxy"),
    { parseBearing, nextPort, firstLeg } = M("bearings");
  check(
    "32 abiertos, los cuatro puertos y las escalas sugeridas convergen sin ejecutar un salto",
    () => {
      A.equal(M("jump_drive").OPEN_STARS, 32);
      for (const seed of [0, 1, 123456789, 0xffffffff]) {
        const atlas = makeGalaxy(seed);
        for (const s of atlas.stars) {
          let p = s;
          const ports = new Set();
          for (let i = 0; i < 4; i++) {
            p = nextPort(atlas, s, p);
            A.ok(p.port);
            ports.add(p.id);
          }
          A.equal(ports.size, 4);
          for (const dest of atlas.stars) {
            let u = s,
              n = 0;
            while (u !== dest && n++ < 32) {
              const v = firstLeg(atlas, u, dest);
              A.ok(fare(u, v) > 0);
              u = v;
            }
            A.equal(u, dest);
          }
        }
      }
    },
  );
  check(
    "Un código sólo contiene versión de carta, semilla y estrella: admite los extremos y rechaza texto inválido",
    () => {
      for (const seed of [0, 1, 123456789, 0xffffffff]) {
        const A0 = makeGalaxy(seed);
        for (const s of A0.stars)
          A.deepEqual(parseBearing(bearing(A0, s).toLowerCase()), {
            seed,
            id: s.id,
          });
      }
      for (const x of [
        "V2-1-G21",
        "V1-01-G00",
        "V1-1-G32",
        "V1-1-G9",
        "V1-1-G00/2",
        "V1-1Z141Z4-G00",
        "",
        {},
        null,
      ])
        A.equal(parseBearing(x), null);
    },
  );
};
