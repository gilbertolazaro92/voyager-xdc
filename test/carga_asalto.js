module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    B = m["src/game/boarding_ledger.js"],
    { Inventory } = m["src/game/inventory.js"];
  check(
    "Asalto · mitades por tipo entre varias pilas; última salva antes de cobro y simulador aislado",
    () => {
      const bag = new Inventory();
      bag.add("wood", 69);
      bag.add("stone", 1);
      bag.favorite(0);
      const q = B.shareLoot(bag),
        out = new Inventory(q.next);
      A.equal(q.take.wood, 34);
      A.equal(bag.count("wood"), 69);
      A.equal(out.count("wood"), 35);
      A.equal(out.count("stone"), 1);
      let f = { stock: { laser: 0, missiles: 0 }, bolts: [{ k: "m" }] };
      A.equal(B.dryFlight(f), false);
      f.bolts = [{ k: "e" }];
      A.equal(B.dryFlight(f), true);
    },
  );
};
