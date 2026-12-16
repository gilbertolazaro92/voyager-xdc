/** Pruebas de la ruta de radio del bundle, con un reloj controlado. */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    M = m["src/game/live_motion.js"],
    { FlightRadio } = m["src/game/flight_radio.js"];
  const room = "19".repeat(12),
    h = [100, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    base = {
      op: "pose",
      v: 1,
      room,
      by: "Iria",
      sid: "01".repeat(12),
      n: 1,
      star: "G00",
      body: "P0",
      node: "field",
      name: "Iria",
      kind: "eva",
      x: 8,
      y: 160,
      sx: 24,
      sy: 160,
      sg: 1,
      se: 0,
      sp: 0,
      f: -1,
      w: 0,
      p: 0,
      yard: "",
      u: 0,
    };
  const a = () => ({
    h: h.slice(),
    e: [0, 0, 0, 0, 0],
    d: [31, 10, 3, 44, 85, 0, 0],
  });
  const P = {
    width: 512,
    widthTiles: 32,
    heightTiles: 48,
    tileAt: (x, y) => (x === 31 && y === 10 ? 3 : 0),
  };
  const scene = () => ({
    starId: "G00",
    cuerpo: { id: "P0" },
    planet: P,
    game: { worldVisible: true },
    ship: {
      free: true,
      visibleEVA: true,
      x: 24,
      y: 160,
      pose: () => ({ gear: 1, hatch: 1, ramp: 1 }),
    },
    player: {
      facing: -1,
      x: 8,
      y: 160,
      pose: () => ({ air: 0.6, fly: 0.4, thrust: 1, rise: -0.6 }),
    },
    sia: { mode: "broca" },
    rayo: {
      clase: "tile",
      tx: 31,
      ty: 10,
      disparando: true,
      cerca: true,
      tile: 3,
    },
    minando: { clase: "tile", tx: 31, ty: 10, progreso: 0.44 },
    swing: 0.85,
  });
  check(
    "Directo · sólo broca activa sobre mineral alcanzable; ni cursor, vegetación, tránsito ni menús se anuncian",
    () => {
      const s = scene(),
        sh = s.ship.pose();
      let z = M.captureMotion(s, base, sh, false);
      A.deepEqual(z.d, a().d);
      A.equal(z.e[2], 100);
      A.ok(M.motionOK(z, base));
      A.equal(M.captureMotion(s, { ...base, kind: "hidden" }, sh, false), null);
      A.equal(
        M.captureMotion(s, { ...base, node: "H0" }, sh, false).e,
        undefined,
      );
      A.equal(M.captureMotion(s, base, sh, true).d, undefined);
      A.equal(M.captureMotion(s, base, sh, true).e[2], 0);
      for (const key of [
        "paused",
        "invOpen",
        "supplyModal",
        "mapaAbierto",
        "returning",
      ]) {
        s[key] = true;
        A.ok(M.motionPaused(s));
        delete s[key];
      }
      s.rayo.disparando = false;
      A.equal(M.captureMotion(s, base, sh, false).d, undefined);
      s.rayo.disparando = true;
      s.rayo.clase = "arbol";
      A.equal(M.captureMotion(s, base, sh, false).d, undefined);
      s.rayo.clase = "tile";
      s.sia.mode = "fuego";
      A.equal(M.captureMotion(s, base, sh, false).d, undefined);
    },
  );
  check(
    "Directo · contacto en la costura: segmento corto, progreso recibido, nunca sobre el hueco ni en un blanco distante",
    () => {
      const p = { ...base, fresh: true, anim: a() },
        d = M.contactInk(p, P);
      A.equal(d.dx, -16);
      A.equal(d.dy, 8);
      A.equal(d.progress, 0.44);
      A.equal(M.contactInk({ ...p, x: 235 }, P), null);
      A.equal(M.contactInk({ ...p, fresh: false }, P), null);
      A.equal(M.contactInk(p, { ...P, tileAt: () => 0 }), null);
      A.equal(
        M.contactInk(
          { ...p, anim: { ...a(), d: [99, 10, 3, 44, 85, 0, 0] } },
          P,
        ),
        null,
      );
    },
  );
  check(
    "Directo · geometría finita, magnitudes acotadas y señal antigua sin extensión compatible",
    () => {
      A.ok(M.motionOK(undefined, base));
      A.ok(M.motionOK(a(), base));
      for (const v of [
        true,
        {},
        [],
        { ...a(), debug: "x" },
        { ...a(), h: [1] },
        { ...a(), d: [-1, 0, 3, 50, 90, 0, 0] },
        { ...a(), d: [2, 2, 3, Infinity, 20, 0, 0] },
        { ...a(), e: [0, 0, 150, 0, 0] },
        { ...a(), e: undefined },
      ])
        A.equal(M.motionOK(v, base), false);
      for (const patch of [
        { kind: "ship" },
        { yard: "walk" },
        { node: "H0" },
        { kind: "hidden" },
      ])
        A.equal(M.motionOK(a(), { ...base, ...patch }), false);
    },
  );
  check(
    "Directo · 499 ms no inventan progreso; a los 500 cesan efectos, no presencia. Reordenación, parada, cambio de lugar y despedida",
    () => {
      const s = scene(),
        r = new FlightRadio({}, "Mar", "Mar", room, s),
        clock = { t: 100 };
      r.now = () => clock.t;
      const pose = (n, more = {}) => ({ ...base, n, anim: a(), ...more });
      A.ok(r.take(pose(1), 100));
      clock.t = 599;
      A.equal(M.contactInk(r.here()[0], P).progress, 0.44);
      clock.t = 600;
      A.equal(M.contactInk(r.here()[0], P), null);
      A.equal(r.here().length, 1);
      A.equal(r.take(pose(1), 601), false);
      A.ok(r.take(pose(2), 602));
      clock.t = 602;
      A.equal(M.contactInk(r.here()[0], P).progress, 0.44);
      A.ok(r.take(pose(3, { anim: { h } }), 603));
      clock.t = 603;
      A.equal(M.contactInk(r.here()[0], P), null);
      A.equal(r.take(pose(2), 604), false);
      A.ok(r.take(pose(4, { body: "P1" }), 605));
      A.equal(r.here().length, 0);
      A.ok(
        r.take(pose(5, { node: "transit", kind: "hidden", anim: null }), 606),
      );
      A.equal(r.here().length, 0);
      A.ok(r.take({ ...base, op: "bye", n: 6, why: "exit" }, 607));
      A.equal(r.take(pose(7), 608), false);
    },
  );
  check(
    "Directo · no parpadea el haz inmóvil: renovación corta y parada explícita sin esperar al siguiente envío",
    () => {
      const s = scene(),
        z = [],
        r = new FlightRadio({}, "Mar", "Mar", room, s);
      let t = 0;
      r.now = () => t;
      r.ch = {};
      r.last = -Infinity;
      r.seq = 0;
      r.send = (p) => z.push(p);
      r.tickScene(s);
      for (t = 10; t <= 1200; t += 10) r.tickScene(s);
      A.ok(z.length >= 6 && z.length <= 11);
      A.ok(z.every((p) => p.anim.d[3] === 44 && p.anim.e[2] === 100));
      let n = z.length;
      s.paused = true;
      r.tickScene(s);
      A.equal(z.length, n + 1);
      A.equal(z.at(-1).anim.d, undefined);
      A.equal(z.at(-1).anim.e[2], 0);
      n = z.length;
      for (let i = 0; i < 90; i++) {
        t += 10;
        r.tickScene(s);
      }
      A.equal(z.length, n);
    },
  );
  check(
    "Directo · motores izquierdo y derecho, toberas e inclinación; en silencio se congelan el tren y la posición, no el chorro",
    () => {
      const sh = {
        gear: 0.76,
        tilt: -0.098,
        rcs: 1,
        engine: 0.5,
        leftPower: 0.25,
        rightPower: 0.75,
        hatch: 0.2,
        ramp: 0.3,
        compression: 0.25,
        altitude: 29,
      };
      const s = scene(),
        a = M.captureMotion(s, { ...base, kind: "ship" }, sh, false),
        p = { ...base, anim: a, fresh: true };
      let v = M.hullInk(p, 1, 0.8);
      A.deepEqual(
        [v.leftPower, v.rightPower, v.rcs, v.tilt, v.gear, v.hatch, v.ramp],
        [0.25, 0.75, 1, -0.098, 0.76, 0.2, 0.3],
      );
      v = M.hullInk({ ...p, fresh: false }, 2, 0.8);
      A.deepEqual(
        [v.leftPower, v.rightPower, v.engine, v.rcs, v.tilt, v.gear],
        [0, 0, 0, 0, -0.098, 0.76],
      );
      const outer = M.portAttitude("capture", 0.3),
        berth = M.portAttitude("capture", 1);
      A.ok(outer.engine > 0 && outer.tilt < 0);
      A.equal(berth.gear, 1);
      A.equal(berth.engine, 0);
      A.ok(
        M.deckApproach({ ...p, u: 0.3 }).y < M.deckApproach({ ...p, u: 0.9 }).y,
      );
    },
  );
};
