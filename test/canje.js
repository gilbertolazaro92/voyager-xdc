/** Contratos de los cuatro guardianes y del mostrador sobre los módulos que realmente entran en el XDC. */
module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    W = M("watch_room"),
    H = M("habitat"),
    O = M("orbital_wreck"),
    C = M("supply_logic"),
    { Inventory } = M("inventory"),
    s = game.play;
  const start = () => {
    game.state.seed = 82;
    game.startGame();
  };
  function open(kind) {
    start();
    if (kind === "lab" || kind === "dome")
      H.enterHab(
        s,
        s.ruins.find((v) => v.kind === kind),
      );
    else {
      s.ship.arrive(s.player);
      A.ok(O.tuneWreck(s) && O.dockWreck(s));
      O.moorStep(s, 2);
      for (const id of kind === "loom" ? ["loom"] : ["loom", "spool"]) {
        s.inside.x = H.ROOMS[s.inside.room].items.find(([k]) => k === id)[1];
        A.ok(O.useWreckDoor(s, id));
      }
    }
    s.inside.x = 95;
    s.inside.dir = 1;
  }
  function step(held = false) {
    W.stepWatch(
      s,
      {
        usingPad: false,
        modePressed: () => false,
        shotHeld: () => held,
        aim: () => null,
        sampler: { mode: "keys" },
      },
      1 / 60,
      H.ROOMS[s.inside.room],
    );
  }
  for (const [kind, pieces] of [
    ["lab", 2],
    ["dome", 2],
    ["loom", 3],
    ["spool", 3],
  ])
    check("Chatarra de " + kind + ": baja por impactos, distancia, resto guardado y cobro único", () => {
      open(kind);
      s.sia.toggle();
      step();
      let g = W.guardOf(s);
      for (let i = 0; i < 480 && g.hp; i++) step(true);
      A.equal(g.hp, 0);
      A.equal(g.drop.n, pieces);
      A.equal(s.inventario.count("scrap"), 0);
      A.equal(s.workshop.credits, 0);
      const x = g.drop.x;
      for (let i = 0; i < 100; i++) step(true);
      A.deepEqual(g.drop, { x, n: pieces, iron:1, copper:1 });
      s.inventario.add("stone", 15 * 64);
      s.inventario.add("scrap", 63);
      s.inventario.favorite(15);
      s.inside.x = x;
      step();
      A.equal(s.inventario.count("scrap"), 63);
      A.equal(g.drop.n, pieces);
      s.inventario.favorite(15);
      step();
      A.equal(s.inventario.count("scrap"), 64);
      A.equal(g.drop.n, pieces - 1);
      const partial = JSON.parse(JSON.stringify(s.captureState()));
      game.startGame(partial);
      g = W.guardOf(s);
      A.deepEqual(g.drop, { x, n: pieces - 1, iron:1, copper:1 });
      for (let i = 0; i < 10; i++) step();
      A.equal(g.drop.n, pieces - 1);
      s.inventario.removeAt(0, "stone", 64);
      step();
      A.deepEqual(g.drop,{x,n:0,iron:1,copper:1});
      s.inventario.removeAt(1,"stone",64);
      step();
      A.deepEqual(g.drop,{x,n:0,copper:1});
      game.startGame(s.captureState());
      g=W.guardOf(s);
      A.deepEqual(g.drop,{x,n:0,copper:1});
      s.inventario.removeAt(2,"stone",64);
      step();
      A.ok(!g.drop);
      A.equal(s.inventario.count("scrap"), 63 + pieces);
      game.startGame(s.captureState());
      g = W.guardOf(s);
      A.equal(g.hp, 0);
      A.ok(!g.drop);
      for (let i = 0; i < 65; i++) step(true);
      A.equal(s.inventario.count("scrap"), 63 + pieces);
      A.equal(s.workshop.credits, 0);
      A.deepEqual([s.inventario.count("iron"),s.inventario.count("copper")],[1,1]);
    });
  check(
    "Migración: las bajas antiguas y los datos de restos ajenos o no válidos no conceden chatarra",
    () => {
      const pos = W.WATCH.dome.mount + 22;
      for (const [hp, drop] of [
        [0, undefined],
        [3, { x: pos, n: 2 }],
        [0, { x: pos, n: 7 }],
        [0, { x: NaN, n: 1 }],
        [0, { x: -2, n: 1 }],
        [0, { x: pos, n: -1 }],
      ])
        A.ok(!W.newWatch("dome", hp, drop).drop);
      A.deepEqual(W.newWatch("dome",0,{x:pos,n:2}).drop,{x:pos,n:2});
      open("dome");
      const slot = s.captureState();
      const rec = slot.progreso[s.cuerpo.id].vestiges;
      rec.sites.find((q) => q.kind === "dome").guardHP = 0;
      game.startGame(slot);
      s.inside.x = pos;
      step();
      A.ok(!W.guardOf(s).drop);
      A.equal(s.inventario.count("scrap"), 0);
    },
  );
  function market() {
    start();
    s.cargarCuerpo(s.sistema.yard, true);
    s.yard.stage = "walk";
    s.yard.node = "A-01";
    s.yard.eva.x = s.yard.cell.anchors.find((a) => a.kind === "fixture-01").x;
    s.supplyModal = { kind: "recycle" };
    A.ok(C.atOrbe(s));
  }
  check(
    "Canje ES/EN: oro visible en el mostrador y acciones dentro del panel a 240 × 140, también con saldo máximo",
    () => {
      market();
      const paint = M("exchange_panel").exchangePanel,
        { textWidth, makeCanvas } = M("assets"),
        i18n = game.i18n,
        prior = i18n.language;
      for (const l of ["es", "en"])
        for (const [w, h] of [
          [240, 140],
          [278, 148],
          [320, 170],
          [500, 280],
        ]) {
          i18n.setLanguage(l);
          const ctx = makeCanvas(w, h).getContext("2d");
          s.workshop.credits = Number.MAX_SAFE_INTEGER;
          const d = s.supplyModal;
          d.rects = [];
          paint(ctx, w, h, s, d, (_c, list, key, x, y, w, h, label) => {
            A.ok(textWidth(label) + 6 <= w, label);
            list.push({ key, x, y, w, h });
          });
          A.ok(d.rects.length === 9 || d.rects.length === 10, "filas de canje y botones fuera de rango");
          A.ok(d.rects.some(r => r.key === "offer:gold"), "el oro no aparece en la tienda");
          for (const [i, a] of d.rects.entries()) {
            A.ok(a.x >= 0 && a.y >= 0 && a.w > 0 && a.h >= 10 && a.x + a.w <= w && a.y + a.h <= h);
            for (const b of d.rects.slice(i + 1))
              A.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
          }
        }
      i18n.setLanguage(prior);
    },
  );
  check("Canje: tabla material → CR, lotes entre pilas, favoritos, sobrantes y bodega separada", () => {
    market();
    const bag = s.inventario;
    bag.add("iron", 2);
    bag.add("copper", 5);
    bag.move(1, 6, 1);
    bag.add("iolite", 8);
    bag.add("crystal", 9);
    bag.add("gold", 2);
    bag.add("scrap", 6);
    let i = bag.slots.findIndex((q) => q?.id === "iolite");
    bag.move(i, 7, 1);
    bag.move(i, 10, 2);
    bag.favorite(10);
    s.bodega.add("iolite", 63);
    s.bodega.add("copper", 64);
    A.equal(C.recycle(s, "copper", "one"), 1);
    A.equal(bag.count("copper"), 3);
    A.equal(bag.count("iron"), 2);
    A.equal(C.recycle(s, "copper"), 1);
    A.equal(bag.count("copper"), 1);
    A.equal(C.recycle(s, "copper"), 0);
    A.deepEqual(C.exchangeQuote(bag, "iolite"), { cost: 3, free: 6, lots: 2, remainder: 0 });
    A.equal(C.recycle(s, "iolite"), 2);
    A.equal(bag.count("iolite"), 2);
    A.deepEqual(bag.slots[10], { id: "iolite", n: 2, fav: true });
    A.equal(C.recycle(s, "iron"), 2);
    A.equal(C.recycle(s, "gold"), 2);
    A.equal(bag.count("gold"), 0);
    A.equal(C.recycle(s), 6);
    A.equal(C.recycle(s, "crystal"), 0);
    A.equal(C.recycle(s, "toString"), 0);
    A.equal(s.workshop.credits, 14);
    A.equal(bag.count("crystal"), 9);
    A.equal(s.bodega.count("copper"), 64);
    A.equal(s.bodega.count("iolite"), 63);
    for (let n = 0; n < 13; n++) {
      const inv = new Inventory();
      inv.add("iolite", n);
      const q = C.exchangeQuote(inv, "iolite");
      A.equal(q.lots, Math.floor(n / 3));
      A.equal(q.remainder, n % 3);
    }
  });
  check(
    "Canje: sin crédito remoto, sala/panel incorrectos, orden inválida o saldo desbordado; sin débitos parciales",
    () => {
      market();
      s.inventario.add("iolite", 7);
      const inv = JSON.stringify(s.inventario.toJSON());
      for (const bad of ["paused", "invOpen", "mapaAbierto", "viaje"]) {
        s[bad] = true;
        A.equal(C.recycle(s, "iolite"), 0);
        s[bad] = false;
      }
      s.supplyModal.kind = "shop";
      A.equal(C.recycle(s, "iolite"), 0);
      s.supplyModal.kind = "recycle";
      A.equal(C.recycle(s, "iolite", "wrong"), 0);
      s.workshop.credits = Number.MAX_SAFE_INTEGER - 1;
      A.equal(C.recycle(s, "iolite"), 0);
      A.equal(s.workshop.credits, Number.MAX_SAFE_INTEGER - 1);
      A.equal(JSON.stringify(s.inventario.toJSON()), inv);
      A.equal(C.recycle(s, "iolite", "one"), 1);
      A.equal(s.inventario.count("iolite"), 4);
      A.equal(s.workshop.credits, Number.MAX_SAFE_INTEGER);
      s.workshop.credits = 0;
      s.yard.eva.x = 5;
      A.equal(C.atOrbe(s), false);
      A.equal(C.recycle(s, "iolite"), 0);
      A.equal(s.inventario.count("iolite"), 4);
      start();
    },
  );
};
