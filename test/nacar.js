/** Contratos de custodia, atraque y aislamiento sobre módulos del XDC. La ruta con entrada real está en nacar_web.py. */
module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    R = M("orbital_wreck"),
    W = M("watch_room"),
    C = M("vestige_chest"),
    H = M("habitat"),
    s = game.play,
    dt = 1 / 60;
  const reset = () => {
    game.state.seed = 82;
    game.state.planetType = "normal";
    game.startGame();
    return s.wreck;
  };
  const orbit = () => {
    s.ship.arrive(s.player);
    s.orbitReached = true;
    A.ok(R.hearWreck(s));
  };
  const berth = () => {
    A.ok(R.tuneWreck(s));
    A.ok(R.dockWreck(s));
    for (let i = 0; i < 100; i++) R.moorStep(s, dt);
    A.ok(!s.inside.moor && s.inside.room === "collar");
  };
  const door = (k) => {
    s.inside.x = R.WRECK_ROOMS[s.inside.room].items.find((q) => q[0] === k)[1];
    return R.useWreckDoor(s, k);
  };
  const free = {
    usingPad: false,
    modePressed: () => false,
    shotHeld: () => false,
    aim: () => null,
    sampler: { mode: "keys" },
  };
  check(
    "Nácar: 2048 semillas, una órbita local por sistema natal; otros sistemas pueden no emitir. Ni un ID ni un puerto añadidos al mapa",
    () => {
      const stats = { planeta: 0, luna: 0, outer: 0, none: 0 };
      for (let seed = 0; seed < 2048; seed++) {
        const sys = M("starsystem").makeSystem(seed),
          old = JSON.stringify(sys),
          host = R.wreckHost(sys, "G00"),
          other = R.wreckHost(sys, "G17");
        A.ok(sys.porId[host]);
        stats[sys.porId[host].kind]++;
        stats[other ? "outer" : "none"]++;
        A.equal(R.wreckHost(sys, "G00"), host);
        for (const b of sys.bodies) {
          const w = R.makeWreck(sys, b, "G00");
          A.equal(!!w, b.id === host);
          if (w) A.ok(!R.wreckRecord(w) && !w.logged && w.box.bag.usados() === 3);
        }
        if (sys.yard) A.equal(R.makeWreck(sys, sys.yard, "G00"), null);
        A.equal(JSON.stringify(sys), old);
      }
      A.ok(stats.planeta > 500 && stats.luna > 500 && stats.outer > 500 && stats.none > 1000);
      console.log(
        "       2048 sistemas natales:",
        stats.planeta,
        "en un planeta,",
        stats.luna,
        "en una luna;",
        stats.outer,
        "con estación en el sorteo exterior.",
      );
    },
  );
  check(
    "La ficha no delata una baliza inédita. Sin acoplar desde tierra, otro cuerpo, una carta abierta o la mochila",
    () => {
      reset();
      A.equal(R.knownSignal(s, s.cuerpo), null);
      A.ok(!R.tuneWreck(s));
      A.ok(!R.dockWreck(s));
      orbit();
      A.equal(R.knownSignal(s, s.cuerpo).serial, s.wreck.serial);
      const b = s.sistema.bodies.find((q) => q.id !== s.cuerpo.id);
      A.equal(R.knownSignal(s, b), null);
      for (const k of ["mapaAbierto", "invOpen", "paused", "viaje"]) {
        s[k] = true;
        A.ok(!R.tuneWreck(s));
        s[k] = false;
      }
      const host = s.cuerpo;
      s.progreso[host.id] = s.progresoActual();
      s.cargarCuerpo(b, true);
      A.equal(s.wreck, null);
      A.ok(!R.tuneWreck(s));
      A.ok(R.knownSignal(s, host));
    },
  );
  check(
    "Atraque y soltado: la ranura retoma ambas maniobras. El combustible y el cuerpo son los de origen; no hay navegación desde cubierta",
    () => {
      reset();
      orbit();
      const ship = [s.cuerpo.id, s.ship.x, s.ship.y, s.ship.fuel];
      A.ok(R.tuneWreck(s) && R.dockWreck(s));
      for (const dir of [1, -1]) {
        if (dir < 0) A.ok(door("undock"));
        R.moorStep(s, 0.41);
        const rec = s.captureState();
        A.equal(rec.wreckVisit.moor.dir, dir);
        game.startGame(rec);
        A.equal(s.inside.moor.dir, dir);
        A.equal(s.inside.moor.t, 0.41);
        A.ok(!s.ship.canNavigate && !s.ship.aboard && !M("reactor_model").inCabin(s));
        s.abrirMapa();
        A.ok(!s.mapaAbierto);
        R.moorStep(s, 1.27);
      }
      A.equal(s.inside, null);
      A.ok(s.ship.canNavigate);
      A.deepEqual([s.cuerpo.id, s.ship.x, s.ship.y, s.ship.fuel], ship);
      const w = s.wreck;
      A.ok(!R.restoreBoard(s, { id: "otro", room: "collar", x: 42 }));
      A.ok(!R.restoreBoard(s, { id: w.id, room: "__proto__", x: 0 }));
    },
  );
  check(
    "Custodios de las cuatro salas: marca fija y aviso previo; apartarse basta. La salida, la esclusa, el astillero y el camarote no son blancos",
    () => {
      reset();
      for (const kind of ["lab", "dome", "loom", "spool"]) {
        const orbital = ["loom", "spool"].includes(kind);
        if (orbital) {
          if (!s.ship.mooredWreck) {
            orbit();
            berth();
          }
          if (kind === "loom") A.ok(door("loom"));
          else A.ok(door("spool"));
        } else
          H.enterHab(
            s,
            s.ruins.find((q) => q.kind === kind),
          );
        const a = s.inside,
          g = W.guardOf(s),
          D = W.WATCH[kind],
          room = H.ROOMS[kind];
        A.equal(g.kind, kind);
        const hp = s.player.health,
          sh = s.player.shield;
        const step = () => W.stepWatch(s, free, dt, room);
        const waitWind = () => {
          for (let n = 0; n < 800 && a.watch?.mode !== "wind"; n++) step();
          A.equal(a.watch?.mode, "wind");
        };
        a.x = 34;
        for (let n = 0; n < 360; n++) step();
        A.equal(s.player.shield, sh);
        a.x = D.mount;
        waitWind();
        const point = a.watch.mark;
        for (let n = 0; n < Math.floor(D.wind * 30); n++) step();
        A.equal(s.player.shield, sh);
        a.x = point + D.radius + 8;
        for (let n = 0; n < Math.ceil(D.wind * 31) + 3; n++) step();
        // Mantenerse fuera hasta que la descarga haya llegado, no volver al centro con el pulso aún en vuelo.
        for(let n=0;n<40 && a.watch.pulse;n++)step();A.ok(!a.watch.pulse);
        A.equal(a.watch.mark, point);
        A.equal(s.player.shield, sh);
        A.equal(s.player.health, hp);
        a.x = D.mount;
        waitWind();
        while (a.watch.mode === "wind") step();
        A.ok(a.watch.pulse);A.equal(s.player.shield,sh);
        for(let n=0;n<40&&a.watch.pulse;n++)step();
        A.equal(s.player.shield, sh - D.hit);
        s.player.shield = sh;
        if (!orbital) H.exitHab(s);
      }
      A.ok(door("loom"));
      A.ok(door("collar"));
      A.equal(W.guardOf(s), null);
      reset();
      s.inside = { room: "bunk", x: 155 };
      A.equal(W.guardOf(s), null);
      s.inside = null;
      s.cargarCuerpo(s.sistema.yard, true);
      A.equal(s.wreck, null);
      A.equal(W.guardOf(s), null);
    },
  );
  check(
    "Cinta y cofre físicos: desde una puerta no se cobran. El exceso queda, ni depósito ni reaparición incluso en otra estrella con los mismos IDs",
    () => {
      reset();
      orbit();
      berth();
      A.ok(!R.useWreckDoor(s, "record") && !C.openBox(s, "box0"));
      A.ok(door("loom"));
      A.ok(door("spool"));
      const w = s.wreck,
        b = w.box.bag;
      A.ok(!R.useWreckDoor(s, "record"));
      A.ok(door("record"));
      A.ok(w.logged);
      s.supplyModal = null;
      s.inside.x = 279;
      A.ok(C.openBox(s, "box0"));
      const n = b.count("scrap");
      s.inventario.add("stone", 15 * 64);
      s.inventario.add("scrap", 63);
      A.equal(C.moveBox(s, 64), 1);
      A.equal(b.count("scrap"), n - 1);
      A.equal(C.moveBox(s, 64), 0);
      s.supplyModal.side = "bag";
      A.ok(!C.chestView(s));
      A.equal(C.moveBox(s, 64), 0);
      s.supplyModal = null;
      s.wreck.guards.spool.hp = 0;
      w.guards.loom.hp = 6;
      const host = s.cuerpo,
        rec = R.wreckRecord(w),
        sys = s.sistema;
      const original = s.captureState();
      game.startGame(original);
      A.equal(W.guardOf(s).hp, 0);
      A.equal(s.wreck.box.bag.count("scrap"), n - 1);
      A.ok(s.wreck.logged && s.wreck.guards.loom.hp === 6);
      A.ok(!M("cargo").cargoLink(s).deposit);
      const copy = JSON.parse(JSON.stringify(rec));
      copy.id = "G31:0:" + host.id;
      const other = R.makeWreck(sys, host, "G00", copy);
      A.ok(!other.logged && !other.heard && other.guards.spool.hp === 30);
      A.equal(other.box.bag.count("scrap"), n);
      // Copia real del registro por cuerpo, no un estado global por clase de ruina.
      A.ok(door("loom"));
      A.ok(door("collar"));
      A.ok(door("undock"));
      R.moorStep(s, 2);
      s.progreso[host.id] = s.progresoActual();
      s.cargarCuerpo(
        sys.bodies.find((q) => q.id !== host.id),
        true,
      );
      s.cargarCuerpo(host, true);
      A.deepEqual(R.wreckRecord(s.wreck), rec);
    },
  );
  check(
    "Rescate al agotarse la vida: en el pecio se despierta en el collar de ese cuerpo; en tierra junto a la nave, sin reponer guardianes ni cofres",
    () => {
      reset();
      orbit();
      berth();
      A.ok(door("loom"));
      s.wreck.guards.loom.hp = 6;
      s.player.health = s.player.shield = 0;
      s.update(dt, game.input);A.equal(s.returning.phase,"lost");A.equal(s.inside.room,"loom");
      for(let i=0;i<126;i++)s.update(dt,game.input);
      A.equal(s.inside.room, "collar");
      A.ok(!s.ship.canNavigate && s.ship.mooredWreck);
      A.equal(s.player.health, s.player.maxHealth);
      A.equal(s.wreck.guards.loom.hp, 6);
      reset();
      const q = s.ruins.find((q) => q.kind === "dome");
      q.guard.hp = 3;
      H.enterHab(s, q);
      s.player.health = s.player.shield = 0;
      s.update(dt, game.input);A.equal(s.returning.phase,"lost");A.equal(s.inside.room,"dome");
      for(let i=0;i<126;i++)s.update(dt,game.input);
      A.equal(s.inside, null);
      A.ok(s.ship.free);
      A.equal(s.player.health, s.player.maxHealth);
      A.equal(q.guard.hp, 3);
    },
  );
};
