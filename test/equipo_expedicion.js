const A = require("node:assert/strict");
module.exports = ({ m, game, check }) => {
  const M = (id) => m["src/game/" + id + ".js"],
    E = M("env_gear"),
    B = M("gear_book"),
    L = M("supply_logic"),
    P = M("pack_ops"),
    S = M("gear_panel"),
    J = M("jump_drive"),
    s = game.play;
  const blank = { cold: false, heat: false, rad: false },
    set = { cold: true, heat: true, rad: true };
  const start = () => {
    game.state.seed = 4;
    game.state.planetType = "normal";
    game.startGame();
  };
  const rows = (k) => B.gearRows(s, k),
    status = (id) => rows("ship").find((q) => q.id === id),
    snap = () =>
      JSON.stringify([
        s.workshop,
        s.inventario.toJSON(),
        s.bodega.toJSON(),
        s.reactor,
        s.alcaudon,
        s.ship.fuel,
        s.player.health,
        s.player.shield,
      ]);
  const toBank = () => {
    s.cargarCuerpo(s.sistema.yard, true);
    const y = s.yard;
    y.stage = "walk";
    y.node = "B-01";
    y.eva.x = y.cell.anchors.find((q) => q.kind === "fixture-01").x;
    s.supplyModal = { kind: "workbench", page: "env" };
  };
  check(
    "Equipo: fichas grises sólo consultan. Siete ramas, tres canales y dos sistemas con costes del banco, en ES y EN",
    () => {
      start();
      const sig = snap();
      A.equal(rows("eva").length, 10);
      A.equal(rows("ship").length, 2);
      for (const lang of ["es", "en"]) {
        game.i18n.setLanguage(lang);
        for (const bank of ["eva", "ship"])
          for (const row of rows(bank)) {
            A.equal(row.state, "off");
            const g = B.gearGuide(s, row).flat().join(" ");
            A.ok(g.includes(bank === "ship" ? "M-01" : "B-01"));
            A.ok(!/[{}]/.test(g));
            const expected =
              row.kind === "system"
                ? 20
                : row.kind === "liner"
                  ? E.LINERS[row.id].price
                  : 3;
            A.ok(g.includes(expected + " CR"));
            A.ok(g.includes("A-01"));
            const d = { bank, focus: 0, sheet: null };
            S.stepGearBook(s, d, "g:" + row.id, null, false);
            A.equal(d.sheet, row.id);
            A.equal(snap(), sig);
          }
      }
      game.i18n.setLanguage("es");
    },
  );
  check(
    "Equipo: filtros exclusivos del banco de B-01, pago único 6/9/12, rechazo por saldo, ORBE, consulta o pestaña equivocada",
    () => {
      start();
      toBank();
      s.workshop.credits = 5;
      A.equal(L.fitLiner(s, "cold"), "evaShort");
      s.workshop.credits = 27;
      const safe = snap();
      for (const kind of ["gearBook", "shop", "systems", "shipyard"]) {
        s.supplyModal.kind = kind;
        A.ok(L.fitLiner(s, "cold"));
      }
      s.supplyModal.kind = "workbench";
      s.supplyModal.page = "suit";
      A.ok(L.fitLiner(s, "cold"));
      s.supplyModal.page = "env";
      s.yard.node = "A-01";
      A.ok(L.fitLiner(s, "cold"));
      s.yard.node = "B-01";
      A.ok(L.fitUpgrade(s, "health"));
      A.ok(L.fitLiner(s, "unknown"));
      A.equal(safe, snap());
      for (const [id, price] of [
        ["cold", 6],
        ["heat", 9],
        ["rad", 12],
      ]) {
        const cr = s.workshop.credits;
        A.equal(L.fitLiner(s, id), "");
        A.equal(s.workshop.credits, cr - price);
        A.equal(L.fitLiner(s, id), "eqAlready");
        A.equal(s.workshop.credits, cr - price);
      }
      s.saveToSlot(1);
      start();
      A.deepEqual(s.workshop.env, blank);
      game.startGame(game.saves.get(1));
      A.deepEqual(s.workshop.env, set);
      A.equal(s.workshop.credits, 0);
      A.deepEqual(L.newWorkshop({ v: 2, credits: 14, env: set }).env, blank);
      A.deepEqual(
        L.newWorkshop({ v: 3, env: { cold: 1, heat: "true", rad: true } }).env,
        { ...blank, rad: true },
      );
    },
  );
  check(
    "Dosímetro: nieve/arena sólo durante el frente y a cielo abierto. Radiación independiente bajo roca; cabina sella; lluvia, inicio y mundos previos no contribuyen",
    () => {
      const sample = (profile, cover, wet, type, env) =>
        E.exposureSample(profile, cover, { activo: wet, tipo: type }, env);
      const before = sample("envRad", "exposed", true, "arena", {}),
        after = sample("envRad", "exposed", true, "arena", { heat: true });
      A.equal(before.rad.inside, 100);
      A.deepEqual(after, {
        cold: { outside: 0, inside: 0 },
        heat: { outside: 100, inside: 25 },
        rad: { outside: 100, inside: 100 },
      });
      A.equal(sample("envRad", "covered", false, "lluvia", set).rad.inside, 25);
      for (const id of E.CHANNELS)
        A.equal(sample("envRad", "sealed", true, "arena", set)[id].inside, 0);
      A.equal(sample("envCold", "exposed", true, "nieve", set).cold.inside, 25);
      A.equal(sample("envCold", "covered", true, "nieve", set).cold.inside, 0);
      A.equal(sample("envHot", "exposed", false, "arena", set).heat.inside, 0);
      for (const key of ["envWarm", "envQuiet", "envHome", "envPrior"])
        for (const id of E.CHANNELS)
          A.equal(sample(key, "exposed", true, "lluvia", set)[id].outside, 0);
    },
  );
  check(
    "Alondra: del catálogo al saco, bodega o cofre remoto. Una pieza entregada no se ofrece de nuevo ni se dibuja como montada",
    () => {
      start();
      A.equal(status("core").state, "off");
      s.inventario.add("reactorCore", 1);
      A.equal(status("core").state, "pack");
      s.inventario.transferAt(
        s.inventario.slots.findIndex((q) => q?.id === "reactorCore"),
        s.bodega,
        1,
      );
      A.equal(status("core").state, "hold");
      s.bodega.removeAt(
        s.bodega.slots.findIndex((q) => q?.id === "reactorCore"),
        "reactorCore",
        1,
      );
      s.distant.G07 = {
        P2: {
          hab: { x: 420 },
          locker: { slots: ["reactorCore:1", "shrikeModule:1"] },
        },
      };
      for (const id of ["core", "shrike"]) {
        const row = status(id);
        A.equal(row.state, "locker");
        A.ok(B.gearGuide(s, row).flat().join(" ").includes("G07 / P2"));
      }
      A.equal(M("reactor_model").coreQuote(s).why, "coreOwned");
      A.equal(M("alcaudon_model").alcaudonQuote(s).why, "acIssued");
      delete s.distant.G07;
      s.alcaudon.issued = true;
      A.equal(status("shrike").state, "issued");
      s.alcaudon.installed = true;
      A.equal(status("shrike").state, "on");
      s.reactor.installed = true;
      A.equal(status("core").state, "on");
    },
  );
  check(
    "Equipo: el salto conserva filtros, lectura de notas y niveles en su estrella sin cobrar otra vez; reabrir su diario no instala nada",
    () => {
      start();
      const roots = s.progresoActual().fieldNotes;
      s.workshop.env.cold = true;
      s.workshop.levels.walk = 2;
      s.workshop.credits = 11;
      s.ship.arrive(s.player);
      s.reactor = { v: 2, installed: true, charge: 100 };
      s.mapaAbierto = true;
      s.galView = { detail: { id: "G18", age: 1 } };
      A.ok(J.engageDrive(s, "G18"));
      const cell = JSON.parse(JSON.stringify(game.saves.cross));
      A.deepEqual(s.distant.G00.P3.fieldNotes, roots);
      A.deepEqual(cell.workshop.env, { ...blank, cold: true });
      const debit = s.reactor.charge;
      game.startGame(cell);
      A.equal(s.reactor.charge, debit);
      A.equal(s.workshop.credits, 11);
      A.equal(s.workshop.levels.walk, 2);
      A.equal(s.workshop.env.rad, false);
      const w = s.workshop;
      start();
      A.notEqual(w, s.workshop);
      A.deepEqual(s.workshop.env, blank);
    },
  );
  check(
    "NOXEON-270 real: RD-01 reduce 100 a 25 en exterior y en una cavidad con techo, de día y de noche; dentro de Alondra da cero",
    () => {
      game.state.seed = 1;
      game.startGame();
      toBank();
      s.workshop.credits = 12;
      A.equal(L.fitLiner(s, "rad"), "");
      s.cargarCuerpo(s.sistema.porId.P0, false);
      A.equal(s.cuerpo.name, "NOXEON-270");
      const reading = () => E.suitReading(s).rad;
      for (const hour of [12, 0]) {
        s.hora = hour;
        A.deepEqual(reading(), { outside: 100, inside: 25 });
      }
      const p = s.planet;
      let chamber = null;
      for (let col = 0; col < p.widthTiles && !chamber; col++)
        for (let row = p.heightMap[col] + 4; row < p.heightTiles - 2; row++)
          if (
            p.tileAt(col, row) &&
            !p.tileAt(col, row - 1) &&
            !p.tileAt(col, row - 2)
          ) {
            chamber = [(col + 0.5) * 16, row * 16];
            break;
          }
      A.ok(chamber);
      [s.player.x, s.player.y] = chamber;
      A.equal(M("environment").exposureAt(s), "covered");
      A.deepEqual(reading(), { outside: 100, inside: 25 });
      s.ship.arrive(s.player);
      A.equal(M("environment").exposureAt(s), "sealed");
      A.deepEqual(reading(), { outside: 0, inside: 0 });
      A.ok(!s.workshop.credits);
      start();
    },
  );
};
