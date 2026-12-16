/** 1.6.4 · Superficie fortaleza: cinco veces los enemigos por zona y más mazmorras. */
const A = require("node:assert/strict");
module.exports = ({ m, check }) => {
  const G = m["src/game/fort_ground.js"],
    P = m["src/game/patrol.js"],
    V = m["src/game/vestige_sites.js"],
    W = m["src/game/prairie_sites.js"],
    X = m["src/game/surface_extent.js"],
    { makeSystem } = m["src/game/starsystem.js"],
    { Planet, TILE } = m["src/game/world.js"],
    { Ship } = m["src/game/ship.js"],
    { fieldLayout } = m["src/game/field_layout.js"];

  const forts = (n = 60, step = 9973) =>
    Array.from({ length: n }, (_, i) => makeSystem((i + 1) * step))
      .map((sys) => ({ sys, body: sys.bodies.find((b) => b.fortress) }))
      .filter((q) => q.body);

  // El control son los cuerpos de peligro alto que NO son fortaleza: el reparto de riesgo deja
  // una fortaleza por sistema y el resto sigue siendo mundo normal.
  const plain = (n = 60, step = 9973) =>
    Array.from({ length: n }, (_, i) => makeSystem((i + 1) * step))
      .map((sys) => ({ sys, body: sys.bodies.find((b) => b.kind === "planeta" && !b.fortress && b.danger === 2) }))
      .filter((q) => q.body);
  // El reparto de patrullas sólo mira cuerpo y terreno; el sistema de verdad hace falta para
  // las vetas y el clima, así que se monta el mundo sobre su sistema real.
  const world = (body, sys) => {
    const planet = new Planet({ ...body }),
      ship = new Ship(planet, planet.spawnX + 6 * TILE);
    return { sistema: sys, cuerpo: body, planet, ship, ...fieldLayout(sys, body, planet, ship) };
  };

  check("Superficie fortaleza: el cupo de cada zona se multiplica por cinco, con tope de diseño", () => {
    A.equal(G.FORT_MULT, 5);
    for (const { body } of forts()) {
      for (const zone of ["cave", "surface"]) {
        const base = 3,
          got = G.fortQuota(body, zone, base);
        A.equal(got, Math.min(G.FORT_CAP[zone], base * G.FORT_MULT));
        A.ok(got > base + 1, "la fortaleza no pide más guarnición que un mundo normal");
        A.ok(got <= G.FORT_CAP[zone]);
      }
    }
    // Un cupo de cero sigue siendo cero: la fortaleza no inventa enemigos donde el mundo no los tiene.
    A.equal(G.fortQuota({ fortress: true, danger: 0 }, "surface", 0), 0);
    // Un cupo enorme se recorta al tope de la zona.
    A.equal(G.fortQuota({ fortress: true }, "cave", 99), G.FORT_CAP.cave);
    // La cuenta no depende de la visita: el mismo cuerpo pide lo mismo siempre.
    const b = forts(1)[0].body;
    A.equal(G.fortQuota(b, "cave", 2), G.fortQuota(b, "cave", 2));
  });

  check("Superficie fortaleza: fuera de la fortaleza todo queda como estaba", () => {
    for (const { body } of plain(40)) {
      for (const zone of ["cave", "surface"]) {
        A.equal(G.fortQuota(body, zone, 0), 0);
        A.equal(G.fortQuota(body, zone, 1), 1);
        A.equal(G.fortQuota(body, zone, 3), 3);
      }
      A.equal(G.fortSiteBudget(body, 1), 1);
      A.equal(G.fortSiteBudget(body, 0), 0);
      A.equal(G.fortGroundLine(body), "");
      A.equal(G.fortGroundLine(body, true), "");
    }
    // Un cuerpo sin fortaleza declarada, uno sin id y `null` se tratan igual: intactos.
    for (const q of [{}, { fortress: false }, { fortress: null }]) {
      A.equal(G.fortQuota(q, "cave", 2), 2);
      A.equal(G.fortSiteBudget(q, 2), 2);
    }
    A.equal(G.fortQuota(null, "surface", 4), 4);
    A.equal(G.fortSiteBudget(undefined, 7), 7);
    // Basura: un cupo que no es número no se convierte en enemigos.
    A.equal(G.fortQuota({ fortress: true }, "cave", NaN), 0);
    A.equal(G.fortQuota({ fortress: true }, "cave", -4), 0);
    A.equal(G.fortSiteBudget({ fortress: true }, NaN), G.FORT_SITES);
  });

  check("Superficie fortaleza: más mazmorras, con presupuesto propio", () => {
    A.equal(G.FORT_SITES, 2);
    for (const { body } of forts()) {
      const base = X.fieldBudget(body);
      A.equal(G.fortSiteBudget(body, base), base + G.FORT_SITES);
      A.ok(G.fortSiteBudget(body, base) > base);
    }
    // El rango de emplazamientos que abre `placeVestiges` crece con el presupuesto ampliado.
    for (const { sys, body } of forts(20)) {
      const open = G.fortSiteBudget(body, 2 + X.fieldBudget(body));
      A.ok(open >= 2 + X.fieldBudget(body));
      A.ok(open <= 4 + G.FORT_SITES, "demasiados emplazamientos para una fortaleza");
      A.equal(typeof sys.seed, "number");
    }
    A.equal(V.candidateKinds instanceof Function, true);
    A.equal(W.meadowSites instanceof Function, true);
  });

  check("Superficie fortaleza: la guarnición sale multiplicada y se regenera al volver", () => {
    let compared = 0;
    for (const { sys, body } of forts(24)) {
      const live = world(body, sys),
        robots = live.field.robots;
      // Se regenera: dos montajes del mismo cuerpo dan exactamente la misma guarnición.
      const again = world(body, sys).field.robots;
      A.equal(again.length, robots.length, "la guarnición no es determinista");
      A.deepEqual(
        again.map((a) => a.id),
        robots.map((a) => a.id),
      );
      // Y no hay memoria: no se apunta nada de la superficie.
      if (robots.length) {
        for (const a of robots.slice(0, 3)) a.hp = 0, (a.state = "inactiva");
        const fresh = world(body, sys).field.robots;
        A.equal(fresh.length, robots.length);
        A.ok(
          fresh.every((a) => a.hp > 0),
          "un mundo fortaleza recordó lo abatido",
        );
        compared++;
      }
      // La guarnición de una fortaleza nunca es menor que la de siempre, y con peligro hay más.
      const cave = robots.filter((a) => a.zone === "cave").length,
        surf = robots.filter((a) => a.zone === "surface").length;
      if (body.danger === 2) {
        A.ok(cave > 3, "una fortaleza peligrosa con la guarnición de siempre");
        A.ok(surf > 1, "una fortaleza peligrosa sin superficie poblada");
      }
      // El tope es por sondeo: sondas y ruedas se cuentan aparte en cada zona.
      A.ok(cave <= G.FORT_CAP.cave + G.FORT_CAP.cave, "galería desbordada");
      A.ok(surf <= G.FORT_CAP.surface + G.FORT_CAP.surface, "superficie desbordada");
    }
    A.ok(compared > 5, "no se comparó ninguna fortaleza poblada");
  });

  check("Superficie fortaleza: hasta un mundo de peligro cero mantiene centinelas exteriores", () => {
    const { sys, body } = forts(1, 54321)[0],
      fort = { ...body, danger: 0 },
      live = world(fort, sys),
      surface = live.field.robots.filter(a => a.zone === "surface");
    A.equal(fort.danger, 0, "no se debe alterar el nivel de peligro del planeta");
    A.ok(surface.length >= 24, "la fortaleza sin peligro no llega a triplicar la patrulla del planeta normal más peligroso");
    A.ok(surface.some(a => a.kind === "drone"));
    A.ok(surface.some(a => a.kind === "wheel"));
    const ordinary = world({ ...fort, fortress: false }, sys);
    A.equal(ordinary.field.robots.length, 0, "un planeta normal de peligro cero cambió");
  });

  check("Superficie fortaleza: ningún mundo de siempre cambia su guarnición", () => {
    for (const { sys, body } of plain(30)) {
      const live = world(body, sys),
        robots = live.field.robots;
      // Sin fortaleza, el cupo es el histórico: lo mismo que multiplicar por uno.
      const cave = robots.filter((a) => a.zone === "cave").length,
        surf = robots.filter((a) => a.zone === "surface").length;
      // La cuenta de siempre, al grano: 2 o 3 sondas + 1 rueda abajo; 3 sondas + 1 rueda arriba
      // sólo con peligro 2. Todo lo demás es de la fortaleza.
      A.equal(cave, (body.danger === 1 ? 2 : 3) + 1);
      A.equal(surf, body.danger === 2 ? 4 : 0);
      A.equal(robots.length, robots.filter((a) => a.hp > 0).length);
      // Nada de la fortaleza se cuela en un mundo normal.
      for (const a of robots) A.ok(a.id.startsWith("D/") || a.id.startsWith("R/"), "unidad con nombre de fortaleza en un mundo normal");
    }
  });

  check("Superficie fortaleza: la ficha lo dice sin revelar el reparto", () => {
    const es = G.fortGroundLine({ fortress: true }),
      en = G.fortGroundLine({ fortress: true }, true);
    A.match(es, /cinco veces/i);
    A.match(en, /five times/i);
    A.notEqual(es, en);
    A.equal(G.fortGroundLine({ fortress: true }), G.fortGroundLine(forts(1)[0].body, false));
  });
};
