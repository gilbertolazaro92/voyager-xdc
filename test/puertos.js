module.exports = ({ m, check }) => {
  const a = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    { makeGalaxy } = M("galaxy"),
    { buyLot, lotReason, LOT_CR, LOT_UNITS } = M("port_counter"),
    { Inventory } = M("inventory");
  check(
    "Expansión de catálogo: añadir sectores no cambia el origen ni una sola entrada de los cuatro primeros",
    () => {
      for (let k = 0; k < 32; k++) {
        const seed = Math.imul(k, 0xe13300b1);
        const atlas = makeGalaxy(seed),
          b = makeGalaxy(seed, 6);
        a.equal(b.stars.length, 48);
        a.deepEqual(b.stars.slice(0, 32), atlas.stars);
        a.equal(b.stars.filter((x) => x.port).length, 6);
        a.equal(new Set(b.stars.map((x) => x.name)).size, 48);
      }
    },
  );
  check(
    "ORBE compra íntegra de 20 por 10 CR: sólo ante el mostrador en A-01; ninguna recarga, ganancia parcial ni segunda entrega de la orden",
    () => {
      const inv = new Inventory(),
        s = {
          inventario: inv,
          bodega: new Inventory(null, 32),
          workshop: { credits: 9 },
          supplyModal: { kind: "orbeOre" },
          yard: { walk: true, node: "A-01", near: () => ({ to: "drum" }) },
          ship: { fuel: 27 },
          reactor: { installed: true, v: 2, charge: 0 },
        };
      a.equal(LOT_CR, 10);
      a.equal(LOT_UNITS, 20);
      a.equal(lotReason(s), "lotShort");
      a.equal(buyLot(s), "lotShort");
      a.equal(inv.total(), 0);
      a.equal(s.workshop.credits, 9);
      s.workshop.credits = 20;
      s.yard.node = "M-01";
      a.equal(buyLot(s), "ioNoSale");
      s.yard.node = "A-01";
      s.supplyModal.kind = "systems";
      a.equal(buyLot(s), "ioNoSale");
      s.supplyModal.kind = "orbeOre";
      inv.load({
        slots: Array(inv.size - 1)
          .fill("stone:64")
          .concat("termoxita:45"),
      });
      const pre = inv.toJSON();
      a.equal(buyLot(s), "lotFull");
      a.deepEqual(inv.toJSON(), pre);
      a.equal(s.workshop.credits, 20);
      inv.slots[inv.size - 1].n = 44;
      inv.favorite(inv.size - 1);
      a.equal(buyLot(s), "lotFull");
      inv.favorite(inv.size - 1);
      a.equal(buyLot(s), "");
      a.equal(s.workshop.credits, 10);
      a.equal(inv.count("termoxita"), 64);
      a.equal(buyLot(s), "lotReceipt");
      a.equal(s.workshop.credits, 10);
      a.equal(s.reactor.charge, 0);
      a.equal(s.ship.fuel, 27);
      a.equal(s.bodega.total(), 0);
    },
  );
};
