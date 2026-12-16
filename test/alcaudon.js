/** Primera entrega: equipar no inicia una batalla. Ejercita la misma transacción, las ranuras y el tránsito que el XDC. */
module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    F = M("alcaudon_model"),
    { AC, AC_ITEM } = F,
    R = M("reactor_model"),
    J = M("jump_drive"),
    s = game.play;
  const newGame = () => {
    game.state.seed = 82;
    game.startGame();
  };
  function bench() {
    newGame();
    s.cargarCuerpo(s.sistema.yard, true);
    s.yard.stage = "walk";
    s.yard.node = "M-01";
    s.yard.eva.x = 224;
    s.supplyModal = { kind: "shipyard", page: "shrike" };
    s.workshop.credits = 20;
  }
  function outfit() {
    bench();
    s.inventario.add("iron", 6);
    s.inventario.add("copper", 4);
    A.equal(F.buyAlcaudon(s), "");
    s.supplyModal = null;
    s.invOpen = true;
    s.yard.stage = "berth";
    A.equal(
      F.fitAlcaudon(
        s,
        s.inventario.slots.findIndex((q) => q?.id === AC_ITEM),
      ),
      "",
    );
    s.invOpen = false;
  }
  check("AC-01: sin campo o sin instalar no hay munición; una lectura nunca repone ni cura", () => {
    const fresh = F.alcaudonRecord(null);
    A.deepEqual(fresh, {
      v: 1,
      installed: false,
      issued: false,
      hull: 100,
      shield: 50,
      delay: 0,
      laser: 0,
      missiles: 0,
    });
    A.deepEqual(F.alcaudonRecord({ v: 91, installed: true }), fresh);
    A.equal(F.alcaudonRecord({ v: 1, laser: 87, missiles: 9 }).laser, 0);
    const a = F.alcaudonRecord({ v: 1, installed: true, shield: 0, hull: 0, delay: 4, laser: 0, missiles: 0 });
    A.equal(a.issued, true);
    A.deepEqual(F.alcaudonRecord(a), a);
    F.stepShipShield(a, 20);
    A.equal(a.shield, 0);
    const bad = F.alcaudonRecord({
      v: 1,
      installed: true,
      laser: 999,
      missiles: -1,
      shield: 99,
      hull: -3,
      delay: Infinity,
    });
    A.deepEqual([bad.laser, bad.missiles, bad.shield, bad.hull, bad.delay], [90, 0, 50, 0, 0]);
  });
  check(
    "M-01: precio conjunto, sin venta a distancia, favoritas y bodega no pagan, ni se gasta de otra pestaña",
    () => {
      bench();
      const bag = s.inventario;
      bag.add("iron", 7);
      bag.add("copper", 4);
      bag.favorite(0);
      s.bodega.add("iron", 64);
      A.equal(F.buyAlcaudon(s), "acShort");
      A.equal(bag.count("copper"), 4);
      A.equal(s.workshop.credits, 20);
      bag.favorite(0);
      for (const [k, bad] of [
        ["paused", true],
        ["invOpen", true],
        ["mapaAbierto", true],
        ["viaje", {}],
        ["inside", {}],
      ]) {
        const prior = s[k];
        s[k] = bad;
        A.equal(F.buyAlcaudon(s), "acAtBench");
        s[k] = prior;
      }
      s.supplyModal.page = "reactor";
      A.equal(F.buyAlcaudon(s), "acAtBench");
      s.supplyModal.page = "shrike";
      A.equal(R.buyCore(s), "coreAtLab");
      s.yard.eva.x = 42;
      A.equal(F.buyAlcaudon(s), "acAtBench");
      s.yard.eva.x = 224;
      s.workshop.credits = 19;
      A.equal(F.buyAlcaudon(s), "acShort");
      s.workshop.credits = 20;
      A.equal(F.buyAlcaudon(s), "");
      A.deepEqual(
        [
          bag.count("iron"),
          bag.count("copper"),
          bag.count(AC_ITEM),
          s.workshop.credits,
          s.bodega.count("iron"),
        ],
        [1, 0, 1, 0, 64],
      );
      A.equal(s.alcaudon.installed, false);
      A.equal(s.alcaudon.laser, 0);
      A.equal(s.reactor.installed, false);
      A.equal(F.buyAlcaudon(s), "acIssued");
      const i = bag.slots.findIndex((q) => q?.id === AC_ITEM);
      bag.transferAt(i, s.bodega, 1);
      A.equal(F.buyAlcaudon(s), "acIssued");
      s.bodega.removeAt(
        s.bodega.slots.findIndex((q) => q?.id === AC_ITEM),
        AC_ITEM,
        1,
      );
      A.equal(F.buyAlcaudon(s), "acIssued"); // también cuando la pieza se ha guardado en un N-01.
    },
  );
  check("M-01 calcula el hueco después de pagar. Rechazo por mochila llena es atómico", () => {
    bench();
    const b = s.inventario;
    b.add("stone", 14 * 64);
    b.add("iron", 7);
    b.add("copper", 5);
    const before = b.toJSON();
    A.equal(F.buyAlcaudon(s), "acFull");
    A.deepEqual(b.toJSON(), before);
    A.equal(s.workshop.credits, 20);
    A.ok(!s.alcaudon.issued);
    b.removeAt(14, "iron", 1);
    A.equal(F.buyAlcaudon(s), "");
    A.ok(b.has(AC_ITEM));
    A.equal(b.count("copper"), 1);
  });
  check(
    "Instalación física en cabina: no a pie, desde bodega, en tránsito ni con favorito. Dotación una sola vez",
    () => {
      bench();
      const b = s.inventario;
      b.add("iron", 6);
      b.add("copper", 4);
      A.equal(F.buyAlcaudon(s), "");
      const i = b.slots.findIndex((q) => q?.id === AC_ITEM);
      s.invOpen = true;
      s.supplyModal = null;
      A.equal(F.fitAlcaudon(s, i), "acCabin");
      s.yard.stage = "board";
      A.equal(F.fitAlcaudon(s, i), "acCabin");
      s.yard.stage = "berth";
      s.pack.bank = "ship";
      A.equal(F.fitAlcaudon(s, i), "acCabin");
      s.pack.bank = "eva";
      b.favorite(i);
      A.equal(F.fitAlcaudon(s, i), "acUnstar");
      b.favorite(i);
      A.equal(F.fitAlcaudon(s, i), "");
      A.equal(b.count(AC_ITEM), 0);
      A.deepEqual(
        [s.alcaudon.laser, s.alcaudon.missiles, s.alcaudon.hull, s.alcaudon.shield],
        [18, 3, 100, 50],
      );
      s.alcaudon.laser = 0;
      s.alcaudon.missiles = 0;
      A.equal(F.fitAlcaudon(s, i), "acFitted");
      game.startGame(s.captureState());
      A.deepEqual([s.alcaudon.laser, s.alcaudon.missiles], [0, 0]);
    },
  );
  check(
    "Alondra: escudo primero, 5 s desde el último impacto, recarga 10/s; casco, traje y combustible independientes",
    () => {
      outfit();
      const a = s.alcaudon,
        p = [s.player.health, s.player.shield, s.ship.fuel];
      A.equal(F.shipHit(a, 60), 60);
      A.deepEqual([a.hull, a.shield, a.delay], [90, 0, 5]);
      F.stepShipShield(a, 4.9);
      A.equal(a.shield, 0);
      F.shipHit(a, 3);
      F.stepShipShield(a, 5);
      A.equal(a.shield, 0);
      F.stepShipShield(a, 0.25);
      A.equal(a.shield, 2.5);
      F.shipHit(a, 1.5);
      F.stepShipShield(a, 5.5);
      A.equal(a.shield, 6);
      F.stepShipShield(a, 80);
      A.deepEqual([a.hull, a.shield], [87, 50]);
      A.deepEqual([s.player.health, s.player.shield, s.ship.fuel], p);
      for (const n of [0, -1, NaN, Infinity]) A.equal(F.shipHit(a, n), 0);
      A.equal(F.shipHit(a, 999), 137);
      A.equal(a.hull, 0);
      F.stepShipShield(a, 100);
      A.equal(a.shield, 0);
    },
  );
  check(
    "AC-01 viaja con la nave: ranura en muelle, tránsito local, guardado de superficie y llegada RI-01 sin recargar ni reparar",
    () => {
      outfit();
      Object.assign(s.alcaudon, { laser: 0, missiles: 1, hull: 83, shield: 17, delay: 3.25 });
      const equip = { ...s.alcaudon };
      const yard = s.captureState();
      game.startGame(yard);
      A.deepEqual(s.alcaudon, equip);
      s.yard.stage = "hold";
      s.empezarViaje("P0");
      A.equal(s.viaje.destino.id, "P0");
      s.updateViaje(2);
      A.deepEqual(s.alcaudon, equip);
      game.startGame(s.captureState());
      A.deepEqual(s.alcaudon, equip);
      s.reactor = { v: 2, installed: true, charge: 100 };
      const dest = s.atlas.stars.find((v) => v.i > 0 && !J.jumpQuote(s, v).why),
        q = J.jumpQuote(s, dest);
      s.abrirMapa();
      s.galView = { detail: { id: dest.id, age: 1 } };
      A.ok(J.engageDrive(s, dest.id));
      A.equal(s.starId, dest.id);
      A.equal(s.reactor.charge, q.left);
      A.deepEqual(s.alcaudon, equip);
      game.startGame(game.saves.cross);
      A.deepEqual(s.alcaudon, equip);
      newGame();
      A.equal(s.alcaudon.installed, false);
      A.equal(s.alcaudon.hull, 100);
      A.equal(s.alcaudon.laser, 0);
      A.equal(s.workshop.credits, 0);
    },
  );
  check("AC-01: panel y pestañas ES/EN dentro de 240 × 140; seleccionar pestaña no es comprar", () => {
    bench();
    const { makeCanvas, textWidth } = M("assets"),
      ui = M("alcaudon_panel"),
      i18n = game.i18n,
      prior = i18n.language;
    for (const lang of ["es", "en"])
      for (const [w, h] of [
        [240, 140],
        [320, 170],
        [640, 350],
      ])
        for (const kind of ["systems", "shipyard"]) {
          i18n.setLanguage(lang);
          const d = (s.supplyModal = { kind, page: "reactor", rects: [] });
          A.ok(ui.stepBayTabs(s, "page:shrike", null));
          A.equal(d.page, "shrike");
          A.ok(!s.alcaudon.issued);
          ui.shrikePanel(makeCanvas(w, h).getContext("2d"), w, h, s, d, (_, l, key, x, y, w, h, label) => {
            A.ok(textWidth(label) + 6 <= w);
            l.push({ key, x, y, w, h });
          });
          A.equal(d.rects.length, kind === "systems" ? 3 : 4);
          for (const [i, a] of d.rects.entries()) {
            A.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h);
            for (const b of d.rects.slice(i + 1))
              A.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
          }
        }
    i18n.setLanguage(prior);
    newGame();
  });
};
