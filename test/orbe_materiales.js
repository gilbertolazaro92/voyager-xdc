/** Compra real de cobre y hierro en A-01. Usa los módulos ensamblados; nunca recalcula un precio en lugar de ejecutar la transacción. */
module.exports = ({ m, game: g, check }) => {
  const A = require("node:assert/strict"),
    s = g.play,
    M = (k) => m["src/game/" + k + ".js"];
  const { METAL_PRICE, metalQuote, buyOneMetal, stepMetalCounter } =
    M("orbe_metals");
  const { recycle, EXCHANGE_COST, atOrbe } = M("supply_logic");
  function desk(room, kind, extra = {}) {
    s.yard.stage = "walk";
    s.yard.node = room;
    s.yard.eva.x = s.yard.cell.anchors.find((a) => a.kind === "fixture-01").x;
    s.supplyModal = { kind, rects: [], ...extra };
  }
  function begin(cr = 4) {
    g.startGame();
    s.cargarCuerpo(s.sistema.yard, true);
    desk("A-01", "orbeMetals", { item: "copper", focus: 1 });
    s.workshop.credits = cr;
    A.ok(atOrbe(s));
  }
  const money = () => s.workshop.credits;
  const stock = () => [
    money(),
    s.inventario.count("iron"),
    s.inventario.count("copper"),
  ];
  const snap = () =>
    JSON.stringify([
      s.inventario.toJSON(),
      s.bodega.toJSON(),
      s.workshop,
      s.alcaudon,
      s.reactor,
      s.ship.fuel,
    ]);
  function buy(k) {
    s.supplyModal.item = k;
    return buyOneMetal(s);
  }
  check(
    "Catálogo y compra ES/EN: incluso a 240 × 140 y con el saldo máximo hay zonas separadas para volver, seleccionar y confirmar",
    () => {
      const { makeCanvas, textWidth } = M("assets"),
        { supplyPanel } = M("supply_ui");
      const original = g.i18n.language;
      begin(Number.MAX_SAFE_INTEGER);
      for (const lang of ["es", "en"])
        for (const [w, h] of [
          [240, 140],
          [278, 148],
          [320, 170],
          [480, 255],
          [500, 280],
        ]) {
          g.i18n.setLanguage(lang);
          const c = makeCanvas(w, h).getContext("2d");
          for (const kind of ["shop", "orbeMetals"]) {
            const d = (s.supplyModal = {
              kind,
              item: "iron",
              focus: 1,
              ix: 4,
              rects: [],
            });
            supplyPanel(c, w, h, s);
            A.deepEqual(
              d.rects.map((r) => r.key),
              kind === "shop"
                ? ["back", "buy", "recycle", "oreLots", "metals"]
                : ["metal:copper", "metal:iron", "back", "metalBuy"],
            );
            const primary = d.rects[d.rects.length - 1];
            A.ok(
              textWidth(
                g.i18n.t(kind === "shop" ? "orbeMetalTab" : "orbeConfirm", {
                  cr: 2,
                }),
              ) +
                6 <=
                primary.w,
            );
            for (const [j, r] of d.rects.entries()) {
              A.ok(
                r.x >= 0 &&
                  r.y >= 0 &&
                  r.w >= 20 &&
                  r.h >= 16 &&
                  r.x + r.w <= w &&
                  r.y + r.h <= h,
              );
              for (const b of d.rects.slice(j + 1))
                A.ok(
                  r.x + r.w <= b.x ||
                    b.x + b.w <= r.x ||
                    r.y + r.h <= b.y ||
                    b.y + b.h <= r.y,
                );
            }
          }
        }
      g.i18n.setLanguage(original);
    },
  );
  check("ORBE: la Vesperita conserva la tarifa máxima, cuatro fragmentos por crédito", () => {
    begin(0);
    s.supplyModal = { kind: "recycle", rects: [] };
    s.inventario.add("vesperita", 4);
    A.equal(recycle(s, "vesperita", "one"), 1);
    A.equal(s.workshop.credits, 1);
    A.equal(s.inventario.count("vesperita"), 0);
  });
  check(
    "ORBE: abrir, cotizar, seleccionar una fila y volver no gastan; las tarifas se expresan por unidad",
    () => {
      begin();
      const initial = snap();
      A.deepEqual(METAL_PRICE, { copper: 1, iron: 2 });
      A.deepEqual(EXCHANGE_COST, { scrap: 1, iron: 1, gold: 1, copper: 2, iolite: 3, termoxita: 4, vesperita: 4 });
      for (const [id, price] of [
        ["iron", 2],
        ["copper", 1],
      ]) {
        A.deepEqual(metalQuote(s, id), {
          id,
          price,
          free: 0,
          why: "",
          after: 4 - price,
        });
        stepMetalCounter(s, "metal:" + id, null, true);
        A.equal(s.supplyModal.item, id);
      }
      stepMetalCounter(s, null, "down", true);
      A.equal(s.supplyModal.item, "iron");
      stepMetalCounter(s, null, "left", true);
      A.equal(stepMetalCounter(s, null, null, true), "catalog");
      A.equal(snap(), initial);
    },
  );
  check(
    "ORBE: una confirmación entrega exactamente una unidad; otra confirmación puede comprar otra, nunca ambos metales a la vez",
    () => {
      begin();
      A.deepEqual(buy("iron"), { id: "iron", units: 1, paid: 2 });
      A.deepEqual(stock(), [2, 1, 0]);
      A.deepEqual(buy("copper"), { id: "copper", units: 1, paid: 1 });
      A.deepEqual(stock(), [1, 1, 1]);
      const mark = snap();
      A.equal(metalQuote(s, "iron").why, "orbeNoCash");
      A.equal(buy("iron"), null);
      A.equal(snap(), mark);
      A.ok(buy("copper"));
      A.deepEqual(stock(), [0, 1, 2]);
      const done = snap();
      for (const id of ["copper", "iron"]) A.equal(buy(id), null);
      A.equal(snap(), done);
    },
  );
  check(
    "ORBE: no se compra desde el canje, catálogo, Atlas, bodega, fuera de A-01, en tránsito o con la venta del kit en curso",
    () => {
      begin(20);
      const old = snap(),
        d = s.supplyModal;
      for (const kind of [
        "shop",
        "recycle",
        "orbeOre",
        "shipyard",
        "repair",
        "armory",
        null,
      ]) {
        s.supplyModal = kind ? { ...d, kind } : null;
        A.equal(buyOneMetal(s), null);
        A.equal(snap(), old);
      }
      s.supplyModal = d;
      for (const [obj, key, value] of [
        [s, "paused", true],
        [s, "invOpen", true],
        [s, "inside", {}],
        [s, "viaje", {}],
        [s, "mapaAbierto", true],
        [s.yard, "node", "B-01"],
        [s.yard, "stage", "berth"],
        [s.yard.eva, "x", s.yard.eva.x + 36],
        [s.yard, "saleTime", 1],
        [s, "yard", null],
      ]) {
        const prev = obj[key];
        obj[key] = value;
        A.equal(buy("copper"), null);
        A.equal(snap(), old);
        obj[key] = prev;
      }
      for (const id of [
        "scrap",
        "iolite",
        "silver",
        "__proto__",
        "toString",
        undefined,
        null,
        {},
      ]) {
        A.equal(metalQuote(s, id), null);
        A.equal(buy(id), null);
        A.equal(snap(), old);
      }
      for (const cr of [
        -1,
        NaN,
        Infinity,
        1.5,
        "4",
        Number.MAX_SAFE_INTEGER + 1,
      ]) {
        s.workshop.credits = cr;
        const pre = snap();
        A.equal(buy("copper"), null);
        A.ok(Object.is(s.workshop.credits, cr));
        A.equal(snap(), pre);
      }
      s.workshop.credits = Number.MAX_SAFE_INTEGER;
      A.ok(buy("iron"));
      A.equal(money(), Number.MAX_SAFE_INTEGER - 2);
    },
  );
  check(
    "ORBE: una pila favorita casi vacía y la bodega libre no dan capacidad; llenar la última plaza sólo cobra una vez",
    () => {
      for (const id of ["copper", "iron"]) {
        const price = METAL_PRICE[id];
        begin(12);
        const inv = s.inventario,
          cargo = s.bodega;
        cargo.add(id, 7);
        inv.add(id, 2);
        inv.favorite(0);
        inv.add("stone", 64 * 14);
        A.equal(inv.room(id, true), 64);
        A.ok(buy(id));
        A.equal(inv.slots[15].n, 1);
        A.equal(inv.slots[0].n, 2);
        inv.add(id, 62, true);
        A.equal(inv.room(id, true), 1);
        A.ok(buy(id));
        A.equal(inv.slots[15].n, 64);
        A.equal(money(), 12 - 2 * price);
        A.equal(metalQuote(s, id).why, "orbeNoRoom");
        const mark = snap();
        A.equal(buy(id), null);
        A.equal(snap(), mark);
        A.equal(cargo.count(id), 7);
        A.ok(inv.slots[0].fav);
      }
    },
  );
  check(
    "ORBE vuelve a validar el presupuesto al pagar: un favorito o saldo cambiado no autoriza una cotización anterior",
    () => {
      begin(2);
      const inv = s.inventario;
      inv.add("iron", 20);
      inv.add("stone", 15 * 64);
      A.equal(metalQuote(s, "iron").after, 0);
      inv.favorite(0);
      const old = snap();
      A.equal(buy("iron"), null);
      A.equal(snap(), old);
      inv.favorite(0);
      A.equal(metalQuote(s, "iron").why, "");
      s.workshop.credits = 1;
      const less = snap();
      A.equal(buy("iron"), null);
      A.equal(snap(), less);
    },
  );
  check(
    "Comprar y revender en Canje no da beneficio: 1 hierro o 2 cobres cuestan 2 CR y devuelven sólo 1 CR",
    () => {
      for (const [id, n] of [
        ["iron", 1],
        ["copper", 2],
      ]) {
        begin(2);
        for (let j = 0; j < n; j++) A.ok(buy(id));
        A.equal(money(), 0);
        A.equal(recycle(s, id, "all"), 0);
        desk("A-01", "recycle");
        A.equal(buyOneMetal(s), null);
        A.equal(recycle(s, id, "all"), 1);
        A.deepEqual(stock(), [1, 0, 0]);
      }
    },
  );
  check(
    "Comprar 6 Fe + 4 Cu y adquirir el AC-01 cuesta 36 CR efectivos; no instala ni regala munición",
    () => {
      begin(36);
      for (const [id, n] of [
        ["iron", 6],
        ["copper", 4],
      ])
        for (let i = 0; i < n; i++) A.ok(buy(id));
      A.deepEqual(stock(), [20, 6, 4]);
      desk("M-01", "shipyard", { page: "shrike" });
      A.equal(M("alcaudon_model").buyAlcaudon(s), "");
      A.deepEqual(stock(), [0, 0, 0]);
      A.equal(s.inventario.count("shrikeModule"), 1);
      A.equal(s.alcaudon.installed, false);
      A.equal(s.alcaudon.laser, 0);
    },
  );
  check(
    "Comprar un par y reparar hasta 10 en M-01 cuesta 4 CR efectivos, incluso para el último punto",
    () => {
      for (const hull of [76, 99]) {
        begin(4);
        s.alcaudon.issued = s.alcaudon.installed = true;
        s.alcaudon.hull = hull;
        A.ok(buy("iron"));
        A.ok(buy("copper"));
        A.deepEqual(stock(), [1, 1, 1]);
        desk("M-01", "repair");
        const q = M("flight_supply").payFlightDesk(s, "hull");
        A.equal(q.cost, 1);
        A.equal(q.n, Math.min(10, 100 - hull));
        A.deepEqual(stock(), [0, 0, 0]);
        A.equal(s.alcaudon.hull, hull + q.n);
      }
    },
  );
  check(
    "A-01: una ranura anterior y otra posterior a la compra recuperan saldos distintos y nunca repiten la entrega",
    () => {
      begin(4);
      const before = snap();
      s.saveToSlot(0);
      A.ok(buy("iron"));
      A.ok(buy("copper"));
      const after = snap();
      s.saveToSlot(2);
      for (const [ix, state] of [
        [2, after],
        [0, before],
        [2, after],
      ]) {
        g.startGame(g.saves.get(ix));
        A.equal(snap(), state);
        A.equal(s.supplyModal, null);
        A.ok(atOrbe(s));
      }
      g.startGame();
    },
  );
};
