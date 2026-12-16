/** Operan sobre los módulos del XDC. El render nunca autoriza una interacción ni toca el guardado. */
module.exports = ({ m, check, game }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"];
  const {
      nightSurface,
      workLightTarget,
      stepWorkLights,
      rigPosition,
      lampMount,
      FLOOD_RANGE: R,
    } = M("night_watch"),
    { floodInk } = M("night_art"),
    { lampArea, lampStep } = M("headlamp");
  const T = M("world").TILE;
  function rig() {
    const calls = [];
    const s = {
      hora: 23,
      player: { x: 100, y: 160, h: 30 },
      planet: { width: 1600 },
      view: { daylight: 1 },
      ship: {
        x: 130,
        y: 161,
        w: 177,
        h: 87,
        altitude: 0,
        tilt: 0,
        compression: 0,
        clock: 1,
        free: true,
        phase: "outside",
      },
      game: {
        audio: {
          play(...a) {
            calls.push(a);
          },
        },
        graphics: { options: { portalMotion: "full" } },
        worldVisible: true,
      },
    };
    return [s, calls];
  }
  check("Luces · un anochecer y un amanecer por vuelta del reloj; medianoche no interrumpe el haz", () => {
    A.equal(R, 5 * T);
    A.equal(nightSurface(NaN), false);
    A.equal(nightSurface(undefined), false);
    A.ok(!nightSurface(12) && nightSurface(22) && nightSurface(24) && nightSurface(0));
    let rise = 0,
      dusk = 0;
    for (let i = 0; i < 1440; i++) {
      const a = nightSurface(i / 60),
        b = nightSurface((i + 1) / 60);
      if (a !== b) {
        if (b) {
          dusk++;
          A.ok(i >= 17 * 60 && i < 19.5 * 60);
        } else {
          rise++;
          A.ok(i >= 5 * 60 && i < 7.5 * 60);
        }
      }
    }
    A.deepEqual([rise, dusk], [1, 1]);
  });
  check(
    "Luces · EVA elige con el mismo botón; la noche no enciende un casco apagado; cuevas y puertas conservan su prioridad",
    () => {
      const z = game.play;
      game.state.seed = 82;
      game.startGame();
      z.view.daylight = 1; // fixture normal: keep this legacy test independent of the seeded orbit
      z.hora = 12;
      A.equal(lampArea(z), "");
      z.hora = 23;
      A.equal(lampArea(z), "surfaceNight");
      A.equal(z.lampOn, false);
      const c = { lampPressed: () => false, lampAction: () => true };
      A.equal(lampStep(z, c, false), false);
      A.equal(lampStep(z, c, true), true);
      A.equal(z.lampOn, true);
      A.equal(lampStep(z, { lampPressed: () => true, lampAction: () => false }, false), true);
      A.equal(z.lampOn, false);
      for (const k of ["paused", "invOpen", "mapaAbierto", "supplyModal"]) {
        z[k] = true;
        A.equal(lampStep(z, c, true), false);
        z[k] = false;
      }
      for (const [k, v] of [
        ["air", {}],
        ["viaje", {}],
        ["returning", {}],
        ["yard", {}],
        ["inside", { room: "bunk" }],
      ])
        A.equal(lampArea({ ...z, [k]: v }), "");
      A.equal(lampArea({ ...z, inside: { room: "lab", site: "L" } }), "lab");
      A.equal(lampArea({ ...z, inside: { room: "spool", orbital: "N" } }), "spool");
    },
  );
  check(
    "Faros · cubren ambos extremos hasta cinco bloques, en tierra y en maniobra; no crucero, salto ni atraque",
    () => {
      const [s] = rig(),
        a = s.ship;
      for (const phase of [
        "outside",
        "boarding",
        "opening",
        "ready",
        "landed",
        "ignition",
        "lift",
        "braking",
        "descent",
        "flare",
        "touchdown",
        "disembark",
      ]) {
        a.phase = phase;
        for (const [alt, w] of [
          [0, true],
          [R, true],
          [R + 0.01, false],
        ]) {
          a.altitude = alt;
          A.equal(workLightTarget(s), w, phase + alt);
        }
      }
      a.altitude = 20;
      a.phase = "flight";
      A.ok(!workLightTarget(s));
      a.padDeparture = true;
      A.ok(workLightTarget(s));
      a.phase = "outside";
      A.ok(workLightTarget({ ...s, inside: { site: "L", room: "lab" } }));
      for (const k of ["yard", "air", "viaje"]) A.ok(!workLightTarget({ ...s, [k]: {} }));
      A.ok(!workLightTarget({ ...s, ship: { ...a, inOrbit: true } }));
      A.ok(!workLightTarget({ ...s, ship: { ...a, mooredWreck: true } }));
      s.hora = 12;
      A.ok(!workLightTarget(s));
      for (const side of [-1, 1]) {
        const a0 = lampMount(a, side, 0),
          a1 = lampMount(a, side, 1);
        A.ok(side * (a1.eye.x - a1.pin.x) > 8);
        A.ok(a1.eye.y > a0.eye.y);
        A.ok(side * (a1.eye.x - a.x) > a.w / 2 - 1);
      }
      A.ok(floodInk(45, 30) > 0.2);
      A.equal(floodInk(-50, -1), 0);
      for (let i = 0; i < 64; i++) {
        const f = (i * Math.PI) / 32;
        A.equal(floodInk((R + 0.01) * Math.cos(f), (R + 0.01) * Math.sin(f)), 0);
      }
    },
  );
  check(
    "Faros · sin relé al cargar, sin bucle a medianoche y sin avisos tardíos tras pausa, distancia o cámara interior",
    () => {
      const [s, c] = rig(),
        dt = 1 / 60;
      s.hora = 12;
      stepWorkLights(s, dt, true);
      A.equal(rigPosition(s), 0);
      s.hora = 23;
      stepWorkLights(s, dt, true);
      A.ok(rigPosition(s) > 0);
      for (let i = 0; i < 90; i++) stepWorkLights(s, dt, true);
      A.equal(rigPosition(s), 1);
      s.hora = 0;
      stepWorkLights(s, dt, true);
      A.deepEqual(
        c.map((a) => a[0]),
        ["lampDeploy"],
      );
      s.hora = 12;
      stepWorkLights(s, dt, true);
      for (let i = 0; i < 40; i++) stepWorkLights(s, dt, true);
      A.equal(rigPosition(s), 0);
      A.deepEqual(
        c.map((a) => a[0]),
        ["lampDeploy", "lampFold"],
      );
      s.hora = 23;
      stepWorkLights(s, dt, false);
      A.equal(rigPosition(s), 0);
      stepWorkLights(s, dt, true);
      A.equal(c.length, 2);
      s.inside = { room: "lab" };
      stepWorkLights(s, dt, true);
      A.equal(rigPosition(s), 0);
      s.inside = null;
      stepWorkLights(s, dt, true);
      A.equal(rigPosition(s), 1);
      A.equal(c.length, 2);
      s.player.x += 600;
      s.hora = 12;
      stepWorkLights(s, dt, true);
      A.equal(c.length, 2);
      s.game.graphics.options.portalMotion = "reduce";
      s.hora = 23;
      stepWorkLights(s, dt, true);
      A.equal(rigPosition(s), 1);
    },
  );
  check(
    "Faros · la primera subida sobrevive a guardar el mando a 4 bloques; caer a baja altura en crucero no vuelve a abrirlos",
    () => {
      game.state.seed = 82;
      game.startGame();
      const z = game.play,
        a = z.ship;
      z.view.daylight = 1; // test the unchanged night-only behavior on a normal-light body
      z.hora = 23;
      a.enter("lift");
      a.y = a.floorY - 4 * T;
      a.updateAltitude();
      a.enter("flight");
      A.ok(workLightTarget(z) && a.snapshot().padDeparture);
      const rec = z.captureState();
      game.startGame(rec);
      z.view.daylight = 1;
      const k = z.ship;
      A.ok(workLightTarget(z));
      k.y = k.floorY - R - 2;
      k.updateAltitude();
      A.ok(!workLightTarget(z));
      k.y = k.floorY - 4 * T;
      k.updateAltitude();
      A.ok(!workLightTarget(z) && !k.snapshot().padDeparture);
      k.beginBraking();
      A.ok(workLightTarget(z));
    },
  );
  check(
    "Luces · dos timbres únicos de la familia nave y ninguna escritura física ni consumo aleatorio al mover los focos",
    () => {
      const bank = m["src/core/foley_bank.js"],
        mix = m["src/core/mixer.js"],
        [s] = rig();
      for (const id of ["lampFold", "lampDeploy"]) {
        A.equal(mix.soundFamily(id), "ship");
        const x = bank.synthFoley(id);
        A.ok(x.length > 500 && x.length < 0.5 * bank.FOLEY_RATE);
      }
      const data = JSON.stringify([s.planet, s.ship, s.player]);
      const rand = Math.random;
      try {
        Math.random = () => {
          throw Error("RNG en fotometría");
        };
        for (const h of [8, 23, 0, 6, 18, 22]) {
          s.hora = h;
          stepWorkLights(s, 1 / 60, true);
          lampMount(s.ship, -1, rigPosition(s));
          A.ok(floodInk(20, 35) > 0);
        }
      } finally {
        Math.random = rand;
      }
      A.equal(JSON.stringify([s.planet, s.ship, s.player]), data);
    },
  );
};
