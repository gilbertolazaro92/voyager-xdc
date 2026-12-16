const A = require("node:assert/strict");
module.exports = ({ m, game, check }) => {
  const M = (n) => m["src/game/" + n + ".js"],
    B = M("ice_beacon"),
    H = M("habitat"),
    V = M("vestige_sites"),
    J = M("jump_drive"),
    s = game.play,
    { tileEnPunto } = M("mining"),
    { Weather } = M("weather"),
    { wrapDelta } = M("util");
  const fresh = (root = 4) => {
    game.state.seed = root;
    game.state.planetType = "normal";
    game.startGame();
    return s.planet.beacon;
  };
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const cut = (q, row) => s.romperTile(tileEnPunto(s.planet, q.ex, (row + 0.5) * 16), s.player);
  const lift = () => {
    const q = s.planet.beacon;
    s.player.putOnSurface(q.ex - 17);
    A.equal(B.beaconNear(s), "bDig");
    A.ok(cut(q, q.row - 1));
    A.ok(cut(q, q.row));
    A.equal(B.beaconNear(s), "bLift");
    A.ok(B.useBeacon(s, "bLift"));
    return q;
  };
  check(
    "B-03: sólo en yermos extensos de primera visita. Un registro sin sitio, aunque sea reescrito hoy, conserva la ausencia",
    () => {
      const q = fresh();
      A.equal(q.tx, 47);
      A.equal(q.end, 52);
      const raw = s.captureState(),
        rec = raw.progreso.P3;
      const stamp = copy(rec.iceBeacon);
      delete rec.iceBeacon;
      raw.version = "0.54.1";
      game.startGame(raw);
      A.ok(!s.planet.beacon);
      const saved = s.captureState();
      game.startGame(saved);
      A.ok(!s.planet.beacon);
      for (const patch of [
        { star: "G15" },
        { body: "P2" },
        { v: 7 },
        { seed: stamp.seed + 1 },
        { w: 1024 },
        { stage: "purchased" },
        { row: stamp.row + 1 },
        { lead: 1000000 },
        { tx: -1 },
      ]) {
        rec.iceBeacon = { ...stamp, ...patch };
        game.startGame(raw);
        A.equal(s.planet.beacon, null);
      }
      fresh();
      let checked = 0;
      for (const b of s.sistema.bodies)
        if (!B.beaconWorld(b)) {
          A.equal(B.placeBeacon({ ...s, cuerpo: b }, null, null), null);
          checked++;
        }
      A.ok(checked >= 3);
      const v = fresh();
      A.deepEqual(s.progresoActual().iceBeacon, stamp);
      A.equal(JSON.stringify([v.x, v.end, v.lab]), JSON.stringify([q.x, q.end, q.lab]));
    },
  );
  check(
    "B-03: una campaña anterior continúa en ORBE. Su P0 sigue intacto; P4 no visitado en esa misma campaña sí tiene su baliza",
    () => {
      const rec = copy(require("../test/fixtures/ruta/46.json")),
        str = JSON.stringify(rec);
      game.startGame(rec);
      A.equal(s.cuerpo.id, "S0");
      A.ok(!("P4" in s.progreso));
      s.empezarViaje("P4");
      s.updateViaje(3);
      A.equal(s.cuerpo.name, "ZYXIRA-903");
      A.equal(s.planet.beacon.stage, "field");
      A.deepEqual(s.progreso.P0, rec.progreso.P0);
      s.empezarViaje("P0");
      s.updateViaje(3);
      A.equal(s.planet.beacon, null);
      A.equal(s.progresoActual().excavado, rec.progreso.P0.excavado);
      A.equal(JSON.stringify(rec), str);
    },
  );
  check(
    "B-03: cable que cruza la costura 383→0; el kit, la pasarela y la broca respetan los pies, no bloquean los dos tapones",
    () => {
      const q = fresh(7),
        p = s.planet;
      A.equal(p.widthTiles, 384);
      A.equal(q.tx, 383);
      A.equal(q.end, 6);
      A.ok(B.beaconReserve(p, 0));
      A.ok(V.reservedSurface(p, p.width + 20, 68));
      A.equal(H.footprint(s, q.x).why, "vBlocked");
      A.equal(H.footprint(s, q.ex).why, "vBlocked");
      A.ok(!s.ship.overHab());
      s.ship.x = 0;
      A.ok(s.ship.overHab());
      A.ok(V.fixedFoot(s, -1, q.y / 16));
      A.ok(!V.fixedFoot(s, q.end, q.row - 1));
      A.ok(!V.fixedFoot(s, q.end, q.row));
      A.ok(V.fixedFoot(s, q.end, q.row + 1));
      A.ok(wrapDelta(q.x, q.ex, p.width) > 0);
      const shot = s.captureState();
      game.startGame(shot);
      A.deepEqual(s.progresoActual().iceBeacon, shot.progreso.P5.iceBeacon);
    },
  );
  check(
    "B-03: sensor sepultado, semiabierto y suelto. Una bolsa llena y una perforación lateral no dan el repuesto",
    () => {
      const q = fresh(),
        p = s.planet;
      s.player.putOnSurface(q.ex - 17);
      A.equal(B.useBeacon(s, "bLift"), false);
      A.equal(B.useBeacon(s, "bFit"), false);
      s.inventario.load({ slots: Array(s.inventario.size).fill("wood:64") });
      A.equal(cut(q, q.row - 1), false);
      A.ok(!B.uncovered(p));
      s.inventario.load(null);
      // Se puede picar desde la pared. Con el techo intacto, la pieza no atraviesa la nieve.
      A.ok(cut(q, q.row));
      A.equal(B.uncovered(p), false);
      A.equal(B.beaconNear(s), "bDig");
      const saved = s.captureState();
      game.startGame(saved);
      const v = s.planet.beacon;
      A.equal(B.uncovered(s.planet), false);
      A.ok(cut(v, v.row - 1));
      A.equal(B.beaconNear(s), "bLift");
      const free = s.inventario.toJSON();
      A.ok(B.useBeacon(s, "bLift"));
      A.ok(!B.useBeacon(s, "bLift"));
      A.ok(!B.useBeacon(s, "bFit"));
      s.player.putOnSurface(v.x);
      A.ok(B.useBeacon(s, "bFit"));
      A.ok(!B.useBeacon(s, "bFit"));
      A.equal(B.beaconNear(s), "bRead");
      A.deepEqual(s.inventario.toJSON(), free);
      A.equal(s.workshop.credits, 0);
    },
  );
  check(
    "L-07: sólo el parte del laboratorio más cercano y del planeta correcto; sin laboratorio se puede completar la ruta igual",
    () => {
      const q = fresh(),
        l = s.ruins.find((r) => r.id === q.lab);
      H.enterHab(s, l);
      s.inside.x = B.LOG_X;
      A.equal(H.insideNear(s.inside, s), "iceLog");
      A.equal(B.logBearing(s), "bWest");
      for (const r of s.ruins.filter((r) => r.id !== q.lab)) {
        H.enterHab(s, r);
        s.inside.x = B.LOG_X;
        A.equal(B.logBearing(s), null);
        A.notEqual(H.insideNear(s.inside, s), "iceLog");
      }
      const z = fresh(435);
      A.ok(z && !z.lab && !s.ruins.some((r) => r.kind === "lab"));
      A.equal(B.logBearing(s), null);
      // El cable es la pista que basta: ninguna bandera lineal obliga a leer o activar el mástil antes de excavar.
      lift();
      s.player.putOnSurface(z.x);
      A.ok(B.useBeacon(s, "bFit"));
      A.equal(z.stage, "online");
    },
  );
  check(
    "B-03: registro transaccional por estrella, dos sensores independientes, cargar un salto no repite pago ni repuebla una llegada .54.1",
    () => {
      fresh();
      lift();
      const rec = s.progresoActual().iceBeacon;
      s.ship.arrive(s.player);
      s.reactor = { v: 2, installed: true, charge: 100 };
      const hop = (id) => {
        s.mapaAbierto = true;
        s.galView = { detail: { id, age: 1 } };
        A.ok(J.engageDrive(s, id));
      };
      hop("G18");
      A.equal(s.reactor.charge, 60);
      A.equal(s.planet.beacon.stage, "field");
      A.deepEqual(s.distant.G00.P3.iceBeacon, rec);
      const committed = copy(game.saves.cross);
      A.ok(committed.entry.firstSurface && committed.entry.iceSurvey === 1);
      const virgin = s.progresoActual().iceBeacon;
      const prior = copy(committed);
      delete prior.entry.iceSurvey;
      prior.version = "0.54.1";
      game.startGame(prior);
      A.equal(s.planet.beacon, null);
      A.equal(s.planet.widthTiles, virgin.w);
      game.startGame(committed);
      A.deepEqual(s.progresoActual().iceBeacon, virgin);
      A.equal(s.reactor.charge, 60);
      hop("G00");
      A.equal(s.reactor.charge, 20);
      A.deepEqual(s.progresoActual().iceBeacon, rec);
      A.deepEqual(s.distant.G18.P4.iceBeacon, virgin);
      A.ok(!("G00" in s.distant));
      const home = copy(game.saves.cross);
      game.startGame(home);
      A.deepEqual(s.progresoActual().iceBeacon, rec);
      A.equal(s.reactor.charge, 20);
    },
  );
  check(
    "B-03: dos partes seguidos leen el reloj de Weather, no uno paralelo. Cargar bajo preaviso no repite; sin señal no hay mensajes",
    () => {
      const q = fresh(),
        p = s.planet,
        env = {
          planet: p,
          clima: new Weather(p, 320, 180),
          game: { worldVisible: true },
          ship: { spaceBlend: 0 },
          starId: s.starId,
          cuerpo: s.cuerpo,
        };
      const tick = (kind = "ICE_WASTE") => {
        env.clima.update(1 / 60, 0, 0, kind, 0);
        return B.snowNotice(env);
      };
      for (let i = 0; i < 310; i++) A.equal(tick(), false);
      q.stage = "carried";
      A.equal(tick(), false);
      q.stage = "online";
      env.ship.spaceBlend = 1;
      A.equal(tick(), false);
      env.ship.spaceBlend = 0;
      A.equal(tick("TEMPLATE"), false);
      env.game.worldVisible = false;
      A.equal(tick(), false);
      env.game.worldVisible = true;
      A.equal(tick(), true);
      const file = copy(B.beaconRecord(env)),
        left = file.sky.next - file.sky.at;
      A.ok(left > 19 && left < 20);
      const w = new Weather(p, 320, 180);
      env.clima = w;
      q.said = false;
      B.resumeBeaconSky(env, file);
      A.equal(q.said, true);
      A.equal(w.t, file.sky.at);
      A.equal(w.proximo, file.sky.next);
      const events = [];
      for (let i = 1; i < 20000 && events.filter((e) => e[0] === "snow").length < 2; i++) {
        const was = w.activo;
        if (tick()) events.push(["radio", i, w.proximo - w.t]);
        if (!was && w.activo) events.push(["snow", i]);
      }
      A.deepEqual(
        events.map((e) => e[0]),
        ["snow", "radio", "snow"],
      );
      A.ok(Math.abs(events[0][1] / 60 - left) < 0.018);
      A.ok(Math.abs((events[2][1] - events[1][1]) / 60 - 20) < 0.018);
      A.ok(!q.said);
    },
  );
};
