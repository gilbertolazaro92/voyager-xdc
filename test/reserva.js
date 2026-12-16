// Ninguna prueba simula saltos: todas las cantidades se obtienen por carga o por lectura de una ranura.
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"];
  const {
      reactorRecord,
      reserveReading,
      chargeQuote,
      rechargeCore,
      CORE_CAPACITY,
      FUTURE_JUMP_COST,
    } = M("reactor_model"),
    { Inventory } = M("inventory");
  function cabin(v = 0) {
    return {
      reactor: reactorRecord({ v: 2, installed: true, charge: v }),
      inventario: new Inventory(),
      bodega: new Inventory(null, 32),
      ship: { aboard: true, phase: "landed", fuel: 47 },
      workshop: { credits: 13 },
      supplyModal: { kind: "systems" },
    };
  }
  check(
    "Reserva: de 0 a 100, cinco segmentos parciales coherentes; aviso sólo con 0–19 o 20–39",
    () => {
      A.equal(CORE_CAPACITY, 100);
      A.equal(FUTURE_JUMP_COST, 20);
      for (let i = 0; i <= 100; i++) {
        const r = reserveReading(cabin(i).reactor);
        A.equal(r.charge, i);
        A.equal(r.jumps, Math.floor(i / 20));
        A.equal(r.warning, i < 20 ? "riInsufficient" : i < 40 ? "riLast" : "");
        A.equal(r.segments.length, 5);
        A.equal(
          r.segments.reduce((a, b) => a + b),
          i,
        );
        A.equal(r.segments.filter((v) => v === 20).length, r.jumps);
        A.ok(r.segments.every((v) => v >= 0 && v <= 20));
      }
      A.deepEqual(
        reserveReading(cabin(37).reactor).segments,
        [20, 17, 0, 0, 0],
      );
      A.equal(reserveReading(null).warning, "");
    },
  );
  check(
    "Reserva: 37/100 más 83 en mochila admite 63, conserva 20 y no cambia bodega, créditos ni combustible",
    () => {
      const s = cabin(37);
      s.inventario.add("termoxita", 83);
      s.inventario.add("crystal", 7);
      s.bodega.add("termoxita", 32);
      A.equal(chargeQuote(s).n, 63);
      A.equal(s.reactor.charge, 37);
      A.deepEqual(rechargeCore(s), { n: 63, remaining: 20, why: "" });
      A.equal(rechargeCore(s).why, "riFull");
      A.equal(s.reactor.charge, 100);
      A.equal(s.inventario.count("termoxita"), 20);
      A.equal(s.bodega.count("termoxita"), 32);
      A.equal(s.inventario.count("crystal"), 7);
      A.equal(s.ship.fuel, 47);
      A.equal(s.workshop.credits, 13);
      for (const [start, qty] of [
        [0, 120],
        [19, 1],
        [20, 19],
        [39, 1],
        [80, 10],
        [99, 64],
        [100, 5],
      ]) {
        const x = cabin(start);
        x.inventario.add("termoxita", qty);
        const r = rechargeCore(x);
        A.equal(r.n, Math.min(100 - start, qty));
        A.equal(
          x.reactor.charge + x.inventario.count("termoxita"),
          start + qty,
        );
        A.deepEqual(reactorRecord(x.reactor), x.reactor);
      }
    },
  );
  check(
    "Reserva: sólo el reactor instalado en cabina; ni banco, rampa, viaje, bodega, favoritos, combustible o iolita cargan",
    () => {
      const s = cabin();
      s.inventario.add("termoxita", 24);
      s.bodega.add("termoxita", 12);
      for (const kind of ["shipyard", "shop", "workbench", null]) {
        s.supplyModal = { kind };
        A.equal(rechargeCore(s).why, "riAtCard");
      }
      s.supplyModal.kind = "systems";
      s.reactor.installed = false;
      s.inventario.add("reactorCore", 1);
      A.equal(rechargeCore(s).why, "riNotFitted");
      s.reactor.installed = true;
      for (const phase of [
        "outside",
        "opening",
        "closing",
        "boarding",
        "disembark",
      ]) {
        s.ship.phase = phase;
        s.ship.aboard = phase === "opening" || phase === "closing";
        A.equal(rechargeCore(s).why, "riAboard");
      }
      s.ship.phase = "ready";
      s.ship.aboard = true;
      s.viaje = {};
      A.equal(rechargeCore(s).why, "riAboard");
      s.viaje = null;
      s.inventario.favorite(0);
      A.equal(rechargeCore(s).why, "riMarked");
      s.inventario.add("termoxita", 7, true);
      A.equal(rechargeCore(s).n, 7);
      A.deepEqual(s.inventario.slots[0], { id: "termoxita", n: 24, fav: true });
      s.inventario.load(null);
      for (const k of ["fuel", "iolite", "crystal", "scrap"])
        s.inventario.add(k, 12);
      A.equal(rechargeCore(s).why, "riNoOre");
      A.equal(s.reactor.charge, 7);
      A.equal(s.bodega.count("termoxita"), 12);
    },
  );
  check(
    "Reserva por expedición: la 0.44 conserva el montaje pero no obtiene energía; no se inventan piezas ni carga inválida",
    () => {
      for (const raw of [
        null,
        {},
        { v: 1, installed: true },
        { v: 2, installed: false, charge: 100 },
        { v: 2, installed: true, charge: -3 },
        { v: 2, installed: true, charge: 1.5 },
        { v: 2, installed: true, charge: "100" },
      ])
        A.equal(reactorRecord(raw).charge, 0);
      A.ok(reactorRecord({ v: 1, installed: true }).installed);
      A.ok(!reactorRecord().installed);
      A.equal(
        reactorRecord({ v: 2, installed: true, charge: 900 }).charge,
        100,
      );
      A.equal(reactorRecord({ v: 2, installed: true, charge: 37 }).charge, 37);
    },
  );
};
