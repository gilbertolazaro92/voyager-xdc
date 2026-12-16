module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    { coreQuote, buyCore, installCore, reactorRecord, inCabin } =
      M("reactor_model"),
    { Inventory } = M("inventory");
  function scene() {
    return {
      inventario: new Inventory(),
      bodega: new Inventory(null, 32),
      reactor: reactorRecord(null),
      workshop: { credits: 20 },
      yard: { walk: true, node: "M-01", near: () => ({ to: "coreCradle" }) },
      ship: { aboard: false, phase: "outside" },
      supplyModal: { kind: "shipyard" },
    };
  }
  check(
    "RI-01: 30 iolitas libres MÁS 20 créditos, una sola operación; ni favoritos ni bodega pagan",
    () => {
      const s = scene();
      s.inventario.add("iolite", 30);
      s.bodega.add("iolite", 44);
      s.inventario.favorite(0);
      A.equal(buyCore(s), "corePrice");
      s.inventario.favorite(0);
      s.workshop.credits = 19;
      A.equal(buyCore(s), "corePrice");
      A.equal(s.inventario.count("iolite"), 30);
      s.workshop.credits = 20;
      s.yard.node = "B-01";
      A.equal(buyCore(s), "coreAtLab");
      s.yard.node = "M-01";
      A.equal(buyCore(s), "");
      A.equal(s.bodega.count("iolite"), 44);
      A.equal(s.workshop.credits, 0);
      A.ok(s.inventario.has("reactorCore"));
      A.equal(buyCore(s), "coreOwned");
      s.inventario.transferAt(
        s.inventario.slots.findIndex((a) => a?.id === "reactorCore"),
        s.bodega,
        1,
      );
      A.equal(coreQuote(s).why, "coreOwned");
    },
  );
  check(
    "RI-01: mochila llena sin espacio no pierde divisas; la pila consumida puede abrir exactamente un hueco",
    () => {
      const s = scene();
      s.inventario.load({
        slots: Array(15).fill("stone:64").concat("iolite:31"),
      });
      A.equal(buyCore(s), "coreFull");
      A.ok(s.workshop.credits === 20 && s.inventario.count("iolite") === 31);
      s.inventario.removeAt(15, "iolite", 1);
      A.equal(buyCore(s), "");
      A.equal(s.inventario.slots[15].id, "reactorCore");
    },
  );
  check(
    "RI-01: seleccionar en tierra o en la esclusa no instala; en cabina consume sólo esa pieza y no se repite",
    () => {
      const s = scene();
      s.inventario.add("reactorCore", 1);
      A.equal(installCore(s, 0), "coreCabin");
      s.ship.aboard = true;
      s.ship.phase = "opening";
      A.ok(!inCabin(s));
      s.ship.phase = "ready";
      s.inventario.favorite(0);
      A.equal(installCore(s, 0), "coreUnmark");
      s.inventario.favorite(0);
      A.equal(installCore(s, 0), "");
      A.ok(reactorRecord(s.reactor).installed);
      A.equal(s.inventario.count("reactorCore"), 0);
      A.equal(buyCore(s), "coreOwned");
      A.equal(installCore(s, 0), "coreOwned");
      A.ok(!reactorRecord({ installed: "true" }).installed);
    },
  );
};
