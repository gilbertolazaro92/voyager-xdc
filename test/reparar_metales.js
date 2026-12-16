/** Saldo/metal incoherente no autoriza ningún débito. Sólo repuestos de EVA no favoritos. */
module.exports = ({ m, game: g, check }) => {
  const A = require("node:assert/strict"),
    s = g.play,
    S = m["src/game/flight_supply.js"],
    R = m["src/game/flight_route.js"];
  function bench(hull = 76, cr = 3) {
    g.startGame();
    s.cargarCuerpo(s.sistema.yard, true);
    s.yard.stage = "walk";
    s.yard.node = "M-01";
    s.yard.eva.x = 224;
    s.supplyModal = { kind: "repair", focus: 0, rects: [] };
    s.alcaudon.installed = true;
    s.alcaudon.issued = true;
    s.alcaudon.hull = hull;
    s.workshop.credits = cr;
  }
  const snap = () =>
    JSON.stringify([
      s.alcaudon,
      s.workshop,
      s.inventario.toJSON(),
      s.bodega.toJSON(),
      s.reactor,
    ]);
  check(
    "M-01: sin hierro, cobre o créditos suficientes para el total no se cobra nada. La bodega y las pilas favoritas no cuentan",
    () => {
      for (const [cr, fe, cu, why] of [
        [2, 3, 3, "cash"],
        [3, 2, 3, "iron"],
        [3, 3, 2, "copper"],
        [0, 0, 0, "cash"],
      ]) {
        bench(76, cr);
        for (const k of ["iron", "copper"]) {
          s.bodega.add(k, 48);
          s.inventario.add(k, 2);
          s.inventario.favorite(
            s.inventario.slots.findIndex((q) => q?.id === k),
          );
        }
        s.inventario.add("iron", fe, true);
        s.inventario.add("copper", cu, true);
        const old = snap();
        A.deepEqual(S.flightQuote(s, "hull", true), {
          cost: 3,
          n: 24,
          iron: 3,
          copper: 3,
          why,
        });
        A.equal(S.payFlightDesk(s, "hull", true), null);
        A.equal(snap(), old);
        if (cr && fe && cu) {
          A.equal(S.payFlightDesk(s, "hull").n, 10);
          A.equal(s.workshop.credits, cr - 1);
          A.equal(s.inventario.count("iron"), 2 + fe - 1);
          A.equal(s.inventario.count("copper"), 2 + cu - 1);
        }
        for (const k of ["iron", "copper"]) {
          A.equal(s.bodega.count(k), 48);
          A.equal(s.inventario.slots.find((q) => q?.fav && q.id === k).n, 2);
        }
      }
    },
  );
  check(
    "Reparar 1, 10, 11, 24 o 100 puntos: fracción de tramo, contabilidad exacta; guardar/cargar no cobra por segunda vez",
    () => {
      for (const damage of [0, 1, 10, 11, 24, 99, 100]) {
        bench(100 - damage, 10);
        s.inventario.add("iron", 10);
        s.inventario.add("copper", 10);
        s.alcaudon.shield = 7;
        const lots = Math.ceil(damage / 10),
          q = S.flightQuote(s, "hull", true);
        A.deepEqual(
          [q.iron, q.copper, q.cost, q.n],
          [lots, lots, lots, damage],
        );
        const receipt = S.payFlightDesk(s, "hull", true);
        A.equal(!!receipt, !!damage);
        if (receipt)
          A.deepEqual(receipt, {
            key: "hull",
            n: damage,
            cost: lots,
            iron: lots,
            copper: lots,
          });
        const settled = snap();
        A.equal(s.alcaudon.shield, 7);
        A.equal(s.alcaudon.hull, 100);
        A.equal(s.workshop.credits, 10 - lots);
        A.equal(s.inventario.count("iron"), 10 - lots);
        A.equal(s.inventario.count("copper"), 10 - lots);
        A.equal(S.payFlightDesk(s, "hull", true), null);
        A.equal(snap(), settled);
        s.supplyModal = null;
        s.saveToSlot(2);
        g.startGame(g.saves.get(2));
        A.equal(snap(), settled);
      }
    },
  );
  check(
    "Presupuestar, cancelar o alejarse no consume nada; al confirmar se comprueban de nuevo las pilas libres",
    () => {
      bench(0, 10);
      s.inventario.add("iron", 10);
      s.inventario.add("copper", 10);
      const old = snap();
      for (let j = 0; j < 25; j++) S.flightQuote(s, "hull", true);
      S.deskBack(s);
      A.equal(snap(), old);
      A.equal(S.payFlightDesk(s, "hull", true), null);
      s.supplyModal = { kind: "repair" };
      s.yard.eva.x = 8;
      A.equal(S.payFlightDesk(s, "hull", true), null);
      A.equal(snap(), old);
      s.yard.eva.x = 224;
      A.equal(S.flightQuote(s, "hull", true).why, "");
      s.inventario.favorite(1);
      const marked = snap();
      A.equal(S.payFlightDesk(s, "hull", true), null);
      A.equal(snap(), marked);
      s.inventario.favorite(1);
      s.alcaudon.installed = false;
      const unfit = snap();
      A.equal(S.payFlightDesk(s, "hull"), null);
      A.equal(snap(), unfit);
    },
  );
  check(
    "Sin casco ni repuestos tras el remolque: se puede ir desde el puerto a un planeta con patrullas sin pagar otra reparación ni sufrir una intercepción",
    () => {
      bench(0, 0);
      s.supplyModal = null;
      s.cargarCuerpo(s.sistema.yard, true);
      const dest = s.sistema.bodies.find(
        (b) => b.kind === "planeta" && b.danger === 2,
      );
      A.ok(dest && !R.eligibleLeg(s, dest));
      s.empezarViaje(dest.id);
      A.ok(s.viaje && !s.viaje.ticket);
      s.updateViaje(2);
      A.ok(!s.air && s.cuerpo.id === dest.id && s.field.robots.length);
      A.equal(s.alcaudon.hull, 0);
      g.startGame();
    },
  );
};
