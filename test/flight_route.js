/** Itinerarios de producción, relectura desde almacenamiento y tres desenlaces. No se fabrican victorias. */
module.exports = ({ m, game: g, check }) => {
  const A = require("node:assert/strict"),
    M = (n) => m["src/game/" + n + ".js"],
    R = M("flight_route"),
    F = M("flight_scene"),
    FM = M("flight_model"),
    RIG = M("flight_rig"),
    B = M("blockade"),
    s = g.play;
  const copy = (x) => JSON.parse(JSON.stringify(x)),
    dt = 1 / 60;
  function fresh() {
    g.state.seed = 82;
    g.startGame();
    s.cargarCuerpo(s.sistema.porId.P0, true);
    Object.assign(s.alcaudon, {
      issued: true,
      installed: true,
      hull: 82,
      shield: 50,
      laser: 18,
      missiles: 3,
    });
    s.inventario.add("scrap", 2);
    s.inventario.slots.find((q) => q?.id === "scrap").fav = true;
  }
  const moon = () =>
    s.sistema.bodies.find((q) => q.kind === "luna" && q !== s.cuerpo);
  function leg(hit = true, to = moon()) {
    let j = 0;
    while (
      R.legNoise(s.sistema.seed, s.flightLog.serial + 1, s.cuerpo.id, to.id) <
        0.25 !==
        hit &&
      j++ < 128
    )
      s.flightLog.serial++;
    s.empezarViaje(to.id);
    A.equal(s.viaje.ticket.contact, hit);
    return s.viaje.ticket.serial;
  }
  function realClock(opts = {}) {
    return {
      nav: "",
      sampler: { lost: false },
      anyHeld: (ks) => !!(opts.laser && ks.includes(" ")),
      anyPressed: (ks) => !!(opts.missile && ks.includes("x")),
      input: { wasPressed: (key) => opts.key === key },
      pad: () => null,
      padEdge: () => false,
      menuPressed: () => false,
      confirmPressed: () => false,
      padBack: () => false,
      moveX: () => 0,
      moveY: () => opts.y || 0,
      clicked: (r) => opts.click === r?.key,
    };
  }
  function tick(opts) {
    F.stepFlight(s, dt, realClock(opts));
  }
  function fly() {
    s.updateViaje(2);
    A.equal(s.air.phase, "alert");
    A.equal(s.air.stock, s.alcaudon);
    FM.changePhase(s.air, "morph");
    for (let j = 0; j < 218 && s.air.phase === "morph"; j++) tick();
    A.equal(s.air.phase, "fly");
    tick();
  }
  const disk = () =>
    copy(
      new (M("saves").SaveSystem)(g.saves.storage, g.saves.key).resumeRecord(),
    );
  const cargo = () =>
    JSON.stringify([
      s.inventario.toJSON(),
      s.bodega.toJSON(),
      s.workshop,
      s.reactor,
    ]);
  check(
    "Rutas: planetas y lunas distintos del mismo sistema; ni pieza en mochila, ni puerto, ni cuerpo ajeno. Una tirada estable al 25 %",
    () => {
      fresh();
      const dest = moon();
      A.ok(R.eligibleLeg(s, dest));
      A.ok(R.eligibleLeg(s, s.sistema.porId.P1));
      A.ok(!R.eligibleLeg(s, s.cuerpo));
      A.ok(!R.eligibleLeg(s, { ...dest }));
      A.ok(!R.eligibleLeg(s, s.sistema.yard));
      let hits = 0;
      for (let i = 1; i <= 16384; i++)
        if (R.legNoise(82, i, "P0", dest.id) < 0.25) hits++;
      A.ok(hits > 3800 && hits < 4370, hits);
      s.alcaudon.installed = false;
      s.inventario.add("shrikeModule", 1);
      s.empezarViaje(dest.id);
      A.equal(s.viaje.ticket, undefined);
      s.updateViaje(2);
      A.ok(!s.air && s.cuerpo === dest);
      A.equal(s.flightLog.serial, 0);
      s.alcaudon.installed = true;
      s.empezarViaje("S0");
      s.updateViaje(2);
      s.empezarViaje("P0");
      s.updateViaje(2);
      A.equal(s.flightLog.serial, 0);
      const n = leg(false);
      const before = disk();
      s.empezarViaje("P1");
      A.equal(s.flightLog.serial, n);
      g.startGame(before);
      A.equal(s.viaje.ticket.serial, n);
      s.updateViaje(3);
      A.ok(!s.air && s.ship.canNavigate);
      A.equal(disk().leg, undefined);
    },
  );
  check(
    "Contacto: el aviso sobrevive a Continuar. El resultado y coste de la salva en vuelo se restauran juntos, sin duplicar proyectiles ni misiles",
    () => {
      fresh();
      const serial = leg();
      s.updateViaje(1);
      A.equal(s.air.phase, "alert");
      const shot0 = disk();
      g.startGame(shot0);
      A.equal(s.air.phase, "alert");
      A.equal(s.viaje.ticket.serial, serial);
      FM.changePhase(s.air, "morph");
      const orig = JSON.stringify(s.alcaudon);
      for (let i = 0; i < 110; i++) tick({ laser: true, missile: true });
      A.equal(orig, JSON.stringify(s.alcaudon));
      A.equal(s.air.foes.length, 0);
      for (let j = 0; j < 112 && s.air.phase === "morph"; j++) tick();
      tick();
      for (let i = 0; i < 50; i++) tick();
      tick({ missile: true });
      A.equal(s.alcaudon.missiles, 2);
      const held = disk(),
        bolts = copy(s.air.bolts);
      A.deepEqual(held.leg.air.bolts, bolts);
      g.startGame(held);
      A.equal(s.air.phase, "hold");
      A.deepEqual(s.air.bolts, bolts);
      A.equal(s.air.stock, s.alcaudon);
      A.equal(s.alcaudon.missiles, 2);
      const where = s.cuerpo.id,
        wear = copy(s.alcaudon);
      A.ok(R.settleLeg(s, "retired"));
      A.ok(!R.settleLeg(s, "retired"));
      g.startGame(disk());
      s.updateViaje(2);
      A.equal(s.cuerpo.id, where);
      A.equal(s.viaje, null);
      A.equal(s.air, null);
      A.deepEqual(s.alcaudon, wear);
      A.ok(s.ship.canNavigate && g.touch.active && !g.touch.yardButtons);
      A.equal(s.inventario.count("scrap"), 2);
    },
  );
  check(
    "Victoria real: tres blancos alcanzados, 3 chatarras no favoritas, un solo abono antes y después de cargar, incluso si falla el guardado",
    () => {
      fresh();
      const dest = moon(),
        oldSlot = g.saves.storage.getItem(g.saves.key);
      leg(true, dest);
      fly();
      let launches = 0;
      for (let i = 0; i < 1500 && s.air.phase === "fly"; i++) {
        const f = s.air,
          fire = !!(
            f.foes.some((e) => e.x < 370) &&
            !f.rail &&
            !f.bolts.some((b) => b.k === "m")
          );
        if (fire && s.alcaudon.missiles > 0) launches++;
        const e = f.foes.find((q) => q.id === f.lock) || f.foes[0];
        tick({
          missile: fire,
          laser: e && Math.abs(e.y + 5 - f.y) < 8,
          y: e ? Math.max(-1, Math.min(1, (e.y + 5 - f.y) / 6)) : 0,
        });
      }
      A.equal(s.air.result, "won");
      A.equal(s.air.metalKills, 3);
      A.ok(launches > 0 && launches <= 3);
      A.equal(s.alcaudon.missiles, 0);
      A.equal(s.inventario.count("scrap"), 2);
      g.startGame(disk());
      A.equal(s.air.phase, "result");
      A.equal(s.air.metalKills, 3);
      const writer = g.saves.crossing;
      try {
        g.saves.crossing = () => false;
        A.ok(!R.settleLeg(s, "won"));
        A.equal(s.inventario.count("scrap"), 2);
        A.equal(s.viaje.ticket.settled, "");
        A.equal(
          s.inventario.count("iron") +
            s.inventario.count("copper") +
            R.heldSalvage(s.flightLog),
          0,
        );
      } finally {
        g.saves.crossing = writer;
      }
      A.ok(R.settleLeg(s, "won"));
      A.equal(s.inventario.count("scrap"), 5);
      A.equal(s.inventario.slots.find((q) => q?.fav).n, 2);
      A.deepEqual(
        [s.inventario.count("iron"), s.inventario.count("copper")],
        [3, 3],
      );
      const paid = disk();
      A.equal(paid.leg.settled, "won");
      g.startGame(paid);
      A.ok(!s.air && !R.settleLeg(s, "won"));
      s.updateViaje(2);
      A.equal(s.cuerpo.id, dest.id);
      g.startGame(disk());
      A.equal(s.cuerpo.id, dest.id);
      A.ok(!s.viaje && !s.air);
      A.equal(s.inventario.count("scrap"), 5);
      A.equal(s.alcaudon.missiles, 0);
      A.equal(g.saves.storage.getItem(g.saves.key), oldSlot);
      A.deepEqual(
        [s.inventario.count("iron"), s.inventario.count("copper")],
        [3, 3],
      );
      s.empezarViaje("S0");
      s.updateViaje(2);
      A.equal(s.viaje, null);
      s.yard.go("walk");
      s.yard.node = "A-01";
      s.yard.eva.x = s.yard.cell.anchors.find((a) => a.kind === "fixture-01").x;
      s.supplyModal = { kind: "recycle" };
      const balance = s.workshop.credits;
      A.equal(M("supply_logic").recycle(s, "scrap", "all"), 3);
      A.equal(s.workshop.credits, balance + 3);
      A.deepEqual(
        s.inventario.slots.find((q) => q?.fav),
        { id: "scrap", n: 2, fav: true },
      );
    },
  );
  check(
    "Última salva: la victoria y el remolque tienen prioridad; con un depósito útil no hay asalto",
    () => {
      fresh();
      leg();
      fly();
      const f = s.air;
      for (const [l, m] of [
        [1, 0],
        [0, 1],
      ]) {
        Object.assign(s.alcaudon, { laser: l, missiles: m });
        A.ok(!R.beginBoarding(s));
      }
      f.down = 2;
      f.issued = 3;
      f.metalKills = 2;
      f.foes = [
        {
          id: 2,
          x: 310,
          y: 107,
          home: 107,
          life: 1,
          age: 0,
          shot: 5,
          flash: 0,
        },
      ];
      f.bolts = [{ k: "m", id: 2, x: 308, y: 110, vx: 150, vy: 0 }];
      s.alcaudon.missiles = 0;
      A.ok(!R.beginBoarding(s));
      tick();
      A.equal(f.result, "won");
      A.equal(f.down, 3);
      A.equal(f.board, undefined);
      A.equal(s.inventario.count("scrap"), 2);
      fresh();
      leg();
      fly();
      Object.assign(s.alcaudon, {
        laser: 0,
        missiles: 0,
        hull: 1,
        shield: 0,
        delay: 5,
      });
      const a = s.air;
      a.bolts = [
        { k: "e", x: a.x, y: a.y, vx: 1, vy: 0 },
        { k: "l", x: 429.9, y: 49, vx: 264, vy: 0 },
      ];
      tick();
      A.equal(a.result, "lost");
      A.ok(!a.board);
      A.equal(s.inventario.count("scrap"), 2);
      const sim = FM.newSortie();
      sim.phase = "fly";
      sim.stock.laser = sim.stock.missiles = 0;
      s.air = sim;
      tick();
      A.ok(sim.sim && !sim.board);
      A.equal(s.inventario.count("scrap"), 2);
    },
  );
  check(
    "AC-01: la nave sigue visible al terminar la transformación y 1/2 o clic seleccionan láser/misil buscador",
    () => {
      fresh();
      leg(true);
      fly();
      A.equal(s.air.phase, "fly");
      A.ok(s.air.handoff > 0, "la entrega de control debe conservar el pulso visual de la nave");
      A.ok(Number.isFinite(s.air.x) && Number.isFinite(s.air.y));
      A.equal(RIG.rigCamera({ age: 3.6, x: s.air.x, y: s.air.y }).k, 1.6,
        "la cámara no debe alejar el Alcaudón a una escala menor que el primer fotograma jugable");
      s.air.blocked = false;
      const missiles = s.alcaudon.missiles;
      tick({ key: "2" });
      A.equal(s.air.weapon, "missiles");
      tick({ laser: true });
      A.equal(s.alcaudon.missiles, missiles - 1, "el disparo principal debe lanzar un misil buscador seleccionado");
      A.ok(s.air.bolts.some((b) => b.k === "m"));
      tick({ key: "1" });
      A.equal(s.air.weapon, "laser");
      const lasers = s.alcaudon.laser;
      tick({ laser: true });
      A.equal(s.alcaudon.laser, lasers - 1, "el disparo principal vuelve al láser al seleccionar 1");
      s.air.weaponRects = [{ key: "missiles", x: 10, y: 10, w: 80, h: 16 }];
      tick({ click: "missiles" });
      A.equal(s.air.weapon, "missiles", "clic del ratón debe seleccionar misiles buscadores");
    },
  );
  check(
    "Contacto parcial: guarda la baja real, retírate y no cobres ningún metal ni chatarra",
    () => {
      fresh();
      const before = cargo();
      leg();
      fly();
      for (let i = 0; i < 650 && !s.air.down; i++) {
        const e = s.air.foes[0];
        tick({
          missile: e?.x < 370 && s.alcaudon.missiles === 3,
          laser: e && Math.abs(e.y + 5 - s.air.y) < 8,
          y: e ? Math.max(-1, Math.min(1, (e.y + 5 - s.air.y) / 6)) : 0,
        });
      }
      A.equal(s.air.down, 1);
      A.equal(s.air.metalKills, 1);
      const live = disk();
      A.equal(live.leg.air.metalKills, 1);
      const legacy = copy(live);
      delete legacy.leg.air.metalKills;
      delete legacy.flightLog.pendingIron;
      delete legacy.flightLog.pendingCopper;
      g.startGame(legacy);
      A.equal(s.air.down, 1);
      A.equal(s.air.metalKills, 0);
      A.equal(R.heldSalvage(s.flightLog), 0);
      g.startGame(live);
      A.equal(s.air.metalKills, 1);
      A.ok(R.settleLeg(s, "retired"));
      s.updateViaje(2);
      A.equal(cargo(), before);
      A.equal(R.heldSalvage(s.flightLog), 0);
    },
  );
  check(
    "Abordaje real: sin proyectiles propios, mitad por inventario, recibo y regreso sin duplicar el cobro",
    () => {
      fresh();
      s.inventario.add("copper", 3);
      s.bodega.add("copper", 5);
      s.bodega.add("iron", 1);
      const origin = s.cuerpo.id,
        cr = s.workshop.credits;
      Object.assign(s.alcaudon, {
        laser: 0,
        missiles: 0,
        hull: 43,
        shield: 12,
        delay: 5,
      });
      leg();
      const writer = g.saves.crossing;
      g.saves.crossing = () => false;
      try {
        s.updateViaje(2);
        A.equal(s.air.phase, "alert");
        A.ok(!R.settleLeg(s, "retired"));
        A.ok(s.air.boardRetry);
        A.equal(s.inventario.count("scrap"), 2);
        A.equal(s.bodega.count("copper"), 5);
      } finally {
        g.saves.crossing = writer;
      }
      A.ok(R.beginBoarding(s));
      A.equal(s.air.phase, "boarding");
      A.deepEqual(s.air.board, {
        pack: { scrap: 1, copper: 1 },
        hold: { copper: 2 },
      });
      const paid = disk();
      g.startGame(paid);
      A.equal(s.air.phase, "boarding");
      A.equal(s.inventario.count("scrap"), 1);
      A.equal(s.inventario.count("copper"), 2);
      A.equal(s.bodega.count("copper"), 3);
      A.equal(s.bodega.count("iron"), 1);
      A.ok(s.inventario.slots.find((q) => q?.id === "scrap").fav);
      A.equal(R.beginBoarding(s), false);
      s.air.age = 4;
      A.ok(R.settleLeg(s, "boarded"));
      g.startGame(disk());
      s.updateViaje(2);
      A.equal(s.cuerpo.id, origin);
      A.equal(s.workshop.credits, cr);
      A.equal(s.alcaudon.hull, 43);
      A.equal(s.bodega.count("copper"), 3);
      A.equal(s.course.local[s.starId]?.length || 0, 0);
    },
  );
  check(
    "Derrota real fuera del sistema del astillero: último puerto, no Sol por defecto; bodega, EVA, reactor y mundos originales intactos",
    () => {
      fresh();
      const port = s.atlas.stars.find(
        (st) =>
          st.port &&
          st.id !== "G00" &&
          s.atlas.stars.some(
            (o) => !o.port && M("galaxy").fare(st, o) !== null,
          ),
      );
      A.ok(port);
      const rec = s.captureState();
      rec.galaxy.system = port.id;
      g.startGame(rec);
      s.cargarCuerpo(s.sistema.yard, true);
      s.yard.seen.add("M-01");
      A.equal(s.flightLog.lastPort, port.id);
      s.reactor = { v: 2, installed: true, charge: 100 };
      s.bodega.add("copper", 9);
      const dest = s.atlas.stars.find(
        (o) => !o.port && !M("jump_drive").jumpQuote(s, o).why,
      );
      A.ok(dest);
      s.abrirMapa();
      s.galView = { detail: { id: dest.id, age: 1 } };
      A.ok(M("jump_drive").engageDrive(s, dest.id));
      A.ok(s.viaje.interstellar && !s.viaje.ticket);
      s.updateViaje(2);
      s.mapaAbierto = false;
      s.galView = null;
      A.equal(s.flightLog.lastPort, port.id);
      A.ok(!s.sistema.yard);
      Object.assign(s.alcaudon, {
        hull: 1,
        shield: 0,
        delay: 5,
        laser: 1,
        missiles: 0,
      });
      const old = cargo(),
        eva = s.player.health,
        fuel = s.ship.fuel;
      leg();
      fly();
      for (let i = 0; i < 1900 && s.air.phase === "fly"; i++) tick();
      A.equal(s.air.result, "lost");
      A.equal(s.alcaudon.hull, 0);
      A.ok(R.settleLeg(s, "lost"));
      g.startGame(disk());
      s.updateViaje(2);
      A.deepEqual(
        [
          s.starId,
          s.cuerpo.id,
          s.yard.stage,
          s.alcaudon.hull,
          s.alcaudon.shield,
        ],
        [port.id, "S0", "berth", 0, 0],
      );
      A.equal(s.player.health, eva);
      A.equal(s.ship.fuel, fuel);
      A.equal(cargo(), old);
      A.ok(s.yard.seen.has("M-01"));
      A.ok(s.distant[dest.id]);
      g.startGame(disk());
      A.ok(!s.viaje && s.yard.ship.aboard && s.alcaudon.hull === 0);
      A.equal(s.returning, null);
      A.equal(s.returns.rows.length, 0); // El remolque no es una muerte de EVA.
    },
  );
  check(
    "Acoplamiento completo: el resultado de cañones conserva el aterrizaje y entra en F0 tras la cinemática",
    () => {
      fresh();
      const body = s.sistema.bodies.find((b) => b.fortress);
      A.ok(body, "el fixture debe incluir un planeta fortaleza");
      const plan = B.blockadePlan(s.sistema, body);
      s.progreso = B.markPhase(B.markPhase(s.progreso, plan, "ships"), plan, "sats");
      s.viaje = { t: 0.57, dur: 1.7, destino: body, nombre: body.name, tint: body.tint,
        ticket: { contact: true, formation: 0, siege: { body: body.id, key: "guns" }, settled: "" } };
      const f = R.makeContact(s);
      f.phase = "result"; f.result = "won"; f.age = 0.2; f.down = f.goal; f.issued = f.goal;
      f.foes = []; f.rects = [{ key: "finish", x: 0, y: 0, w: 1, h: 1 }];
      tick({ click: "finish" });
      A.equal(s.air.phase, "stationLanding", "Aterrizar en estación debe iniciar la cinemática");
      A.equal(s.viaje.ticket.landFortress, true, "el destino F0 debe guardarse antes de la cinemática");
      for (let i = 0; i < 240 && s.air?.phase === "stationLanding"; i++) tick();
      A.equal(s.air, null, "la cinemática debe liquidar el asalto final");
      A.equal(s.viaje.ticket.landFortress, true, "el ticket debe conservar el destino de fortaleza");
      A.equal(s.viaje.ticket.settled, "won");
      s.updateViaje(2);
      A.ok(s.yard?.def?.fortress, "la ruta completa debe abrir F0, no la estación solar");
      A.equal(s.yard.def.id, "F0");
      A.equal(s.yard.body.id, body.id);
      A.equal(s.yard.node, "D0");
      A.equal(s.yard.stage, "berth");
    },
  );
  check(
    "Retirarse tras los cañones no acopla: conserva la órbita limpia y no visita la estación solar",
    () => {
      fresh();
      const body = s.sistema.bodies.find((b) => b.fortress), plan = B.blockadePlan(s.sistema, body);
      A.ok(body);
      s.progreso = B.markPhase(B.markPhase(s.progreso, plan, "ships"), plan, "sats");
      s.viaje = { t: 0.57, dur: 1.7, destino: body, nombre: body.name, tint: body.tint,
        ticket: { contact: true, formation: 0, siege: { body: body.id, key: "guns" }, settled: "" } };
      const f = R.makeContact(s);
      f.phase = "result"; f.result = "won"; f.age = 0.2; f.down = f.goal; f.issued = f.goal;
      f.foes = []; f.rects = [{ key: "withdraw", x: 0, y: 0, w: 1, h: 1 }];
      tick({ click: "withdraw" });
      A.equal(s.air, null);
      A.notEqual(s.viaje.ticket.landFortress, true, "retirada no es una orden de acoplamiento");
      s.updateViaje(2);
      A.equal(s.yard, null, "retirada debe dejar al piloto en órbita del planeta");
      A.equal(s.ship.state, "space");
      A.equal(s.cuerpo.id, body.id);
    },
  );
  check(
    "Aterrizaje del asedio: landFortress entra en F0 del planeta y nunca deriva a S0 solar",
    () => {
      fresh();
      const body = s.sistema.bodies.find((b) => b.fortress);
      A.ok(body, "el fixture debe incluir un planeta fortaleza");
      const plan = B.blockadePlan(s.sistema, body);
      let record = s.progreso;
      for (const phase of plan.phases) record = B.markPhase(record, plan, phase.key);
      s.progreso = record;
      s.viaje = { t: 0, dur: 1.7, destino: body, nombre: body.name, tint: body.tint,
        ticket: { contact: true, settled: "won", landFortress: true, siege: { body: body.id, key: "guns" }, formation: 0 } };
      s.air = null;
      s.updateViaje(2);
      A.equal(s.viaje, null);
      A.ok(s.yard?.def?.fortress, "la llegada debe abrir la estación fortaleza");
      A.equal(s.yard.def.id, "F0");
      A.notEqual(s.yard.def.id, "S0");
      A.equal(s.yard.body.id, body.id, "el interior debe pertenecer al planeta asediado");
      A.equal(s.yard.node, "D0");
      A.equal(s.yard.stage, "berth");
    },
  );
  check(
    "Salvamento con ambas bodegas llenas: el resto espera, no toca favoritos ni desaparece al guardar o recoger dos veces",
    () => {
      fresh();
      for (const box of [s.inventario, s.bodega])
        for (let i = 0; i < box.slots.length; i++)
          box.slots[i] = {
            id: i === 0 ? "scrap" : "iron",
            n: i === 0 ? 1 : 64,
            fav: true,
          };
      Object.assign(s.flightLog, {
        pending: 3,
        pendingIron: 3,
        pendingCopper: 3,
      });
      R.unloadSalvage(s);
      A.equal(s.flightLog.pending, 3);
      g.startGame(s.captureState());
      s.bodega.slots[3] = null;
      R.unloadSalvage(s);
      R.unloadSalvage(s);
      A.equal(s.flightLog.pending, 0);
      A.equal(R.heldSalvage(s.flightLog), 6);
      s.inventario.slots[4] = null;
      R.unloadSalvage(s);
      A.deepEqual(s.inventario.slots[4], { id: "iron", n: 3 });
      g.startGame(s.captureState());
      A.equal(s.flightLog.pendingCopper, 3);
      s.bodega.slots[4] = null;
      R.unloadSalvage(s);
      R.unloadSalvage(s);
      A.deepEqual(s.bodega.slots[4], { id: "copper", n: 3 });
      A.equal(R.heldSalvage(s.flightLog), 0);
      A.deepEqual(s.bodega.slots[3], { id: "scrap", n: 3 });
      A.deepEqual(s.inventario.slots[0], { id: "scrap", n: 1, fav: true });
    },
  );
  check(
    "Si el diario no se puede escribir, no zarpa ni avanza el número de ruta; al reintentar no se cambia la tirada",
    () => {
      fresh();
      const n = s.flightLog.serial,
        write = g.saves.crossing,
        d = moon();
      try {
        g.saves.crossing = () => false;
        s.empezarViaje(d.id);
        A.equal(s.viaje, null);
        A.equal(s.flightLog.serial, n);
      } finally {
        g.saves.crossing = write;
      }
      s.empezarViaje(d.id);
      A.equal(
        s.viaje.ticket.contact,
        R.legNoise(s.sistema.seed, n + 1, s.cuerpo.id, d.id) < 0.25,
      );
      g.startGame();
    },
  );
};
