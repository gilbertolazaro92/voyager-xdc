/** 1.6.1 · Fortalezas planetarias: sorteo propio, inicio protegido y ficha que avisa. */
const A = require("node:assert/strict");
module.exports = ({ m, check }) => {
  const F = m["src/game/fortress.js"],
    { makeSystem } = m["src/game/starsystem.js"],
    { fortresses, isFortress, assignFortress, FORTRESS_SALT } = F;
  const planets = (sys) => sys.bodies.filter((b) => b.kind === "planeta");
  const sample = (n = 512, step = 7717) =>
    Array.from({ length: n }, (_, i) => makeSystem((i + 1) * step, "normal"));

  check("Fortaleza: 512 sistemas con al menos una, el inicio nunca, y la lista del sistema coincide", () => {
    let two = 0,
      one = 0;
    for (const sys of sample()) {
      const f = fortresses(sys.bodies);
      A.ok(f.length >= 1, "sistema sin fortaleza: " + sys.seed);
      A.equal(f.length <= 2, true);
      if (f.length === 2) two++;
      else one++;
      A.ok(!f.some((b) => b.id === sys.inicio), "el inicio es fortaleza: " + sys.seed);
      A.deepEqual(
        sys.fortalezas,
        f.map((b) => b.id),
        "la lista del sistema no cuadra con los cuerpos marcados",
      );
      // Sólo los planetas llevan la marca; ni lunas ni estación.
      for (const b of sys.bodies)
        if (b.kind !== "planeta") A.ok(!b.fortress, "marca en un cuerpo que no es planeta: " + b.kind);
      // La segunda sólo en sistemas grandes.
      if (f.length === 2) A.ok(planets(sys).length >= 4, "segunda fortaleza en un sistema pequeño");
    }
    A.ok(one > 200 && two > 100, `reparto raro: ${one} de una y ${two} de dos`);
  });

  check("Fortaleza: nunca toca peligro, semilla, tamaño, órbita ni tipo del planeta", () => {
    for (const sys of sample(256, 104729)) {
      const stamp = planets(sys).map((b) => [b.id, b.danger, b.seed, b.widthTiles, b.type, b.dist.toFixed(6), b.r].join("|"));
      // La misma semilla, otra vez: reparto idéntico y cifras idénticas.
      const again = makeSystem(sys.seed, "normal");
      A.deepEqual(
        planets(again).map((b) => [b.id, b.danger, b.seed, b.widthTiles, b.type, b.dist.toFixed(6), b.r].join("|")),
        stamp,
      );
      A.deepEqual(again.fortalezas, sys.fortalezas);
    }
  });

  check("Fortaleza: el mismo reparto con la misma semilla, y una fortaleza que se puede leer por id", () => {
    const sys = makeSystem(123456789, "normal");
    const first = sys.fortalezas.slice();
    assignFortress(sys.bodies, sys.inicio, 123456789);
    A.deepEqual(fortresses(sys.bodies).map((b) => b.id), first, "segundo sorteo distinto");
    A.deepEqual(fortresses(sys.bodies).map((b) => b.id), first);
    A.equal(FORTRESS_SALT, 0x5be1f0a7);
    for (const id of first) A.equal(isFortress(sys, id), true);
    const plain = planets(sys).find((b) => !b.fortress);
    if (plain) {
      A.equal(isFortress(sys, plain.id), false);
      A.equal(isFortress(sys, plain.id), false);
    }
    A.equal(isFortress(sys, sys.inicio), false);
    A.equal(isFortress(sys, "no-existe"), false);
    A.equal(isFortress(null, "P0"), false);
    // Las lunas nunca son fortaleza aunque compartan prefijo de id.
    const luna = sys.bodies.find((b) => b.kind === "luna");
    if (luna) A.equal(isFortress(sys, luna.id), false);
  });

  check("Fortaleza: un sistema de un solo planeta que es el inicio no se contradice", () => {
    const lone = { id: "P0", kind: "planeta", seed: 7, danger: 0 };
    A.deepEqual(assignFortress([lone], "P0", 99), []);
    A.equal(lone.fortress, false);
    // Con dos planetas y el inicio en uno, la fortaleza cae en el otro.
    const pair = [
      { id: "P0", kind: "planeta", seed: 1 },
      { id: "P1", kind: "planeta", seed: 2 },
    ];
    A.deepEqual(assignFortress(pair, "P0", 5), ["P1"]);
    A.equal(pair[0].fortress, false);
    A.equal(pair[1].fortress, true);
    // Idempotente: repetirlo no añade ni mueve nada.
    A.deepEqual(assignFortress(pair, "P0", 5), ["P1"]);
  });
};
