/** 1.6.2 · Bloqueo orbital: plan por cuerpo, fases en orden y sello de aterrizaje. */
const A = require("node:assert/strict");
module.exports = ({ m, check }) => {
  const B = m["src/game/blockade.js"],
    { settleLeg } = m["src/game/flight_route.js"],
    { newSortie, flyTick, stepSparks } = m["src/game/flight_model.js"],
    { makeSystem } = m["src/game/starsystem.js"],
    { BLOCK_SALT, CAPS, PHASES, WIDE_TILES, phaseCounts, blockadePlan, clearedPhases, nextPhase, markPhase, canLand, blockadeLine } = B;
  const fort = (sys) => sys.bodies.find((b) => b.fortress);
  const systems = (n = 240, step = 7717) =>
    Array.from({ length: n }, (_, i) => makeSystem((i + 1) * step, "normal"));

  check("Bloqueo: tres fases en orden, con su enemigo, y ninguna fuera de la tabla", () => {
    A.deepEqual(PHASES.map((p) => p.key), ["ships", "sats", "guns"]);
    A.deepEqual(PHASES.map((p) => p.foe), ["nave", "satelite", "canon"]);
    A.equal(BLOCK_SALT, 0x2c9be51d);
    A.equal(WIDE_TILES, 512);
    for (const sys of systems()) {
      const b = fort(sys),
        plan = blockadePlan(sys, b);
      A.ok(plan, "fortaleza sin plan: " + sys.seed);
      A.equal(plan.body, b.id);
      A.equal(plan.phases.length, 3);
      A.deepEqual(plan.phases.map((p) => p.key), ["ships", "sats", "guns"]);
      for (const p of plan.phases) {
        A.ok(p.count >= 2 && p.count <= CAPS[p.key], `${p.key}=${p.count} fuera de la tabla`);
        A.ok(Number.isInteger(p.count));
      }
      A.equal(plan.total, plan.phases.reduce((a, p) => a + p.count, 0));
    }
  });

  check("Bloqueo: escala con peligro y extensión; un mundo tranquilo y pequeño pide menos", () => {
    const soft = { id: "P1", fortress: true, danger: 0, widthTiles: 320, seed: 5 },
      hard = { id: "P2", fortress: true, danger: 2, widthTiles: 704, seed: 6 };
    for (let s = 0; s < 200; s++) {
      const a = phaseCounts(soft, s),
        b = phaseCounts(hard, s);
      A.ok(b.ships >= a.ships && b.sats >= a.sats && b.guns >= a.guns, "el duro pide menos");
      A.ok(a.ships + a.sats + a.guns < b.ships + b.sats + b.guns, "sin diferencia real de tamaño");
    }
    // La variación por semilla nunca mueve más de una unidad sobre la cuenta base.
    const base = (body, s) => {
      const c = phaseCounts(body, s);
      return [c.ships, c.sats, c.guns];
    };
    const spread = new Set(Array.from({ length: 64 }, (_, s) => base(hard, s * 977).join("/")));
    const totals = [...spread].map((k) => k.split("/").reduce((a, n) => a + +n, 0));
    A.ok(Math.max(...totals) - Math.min(...totals) <= 1, "la semilla mueve más de un enemigo");
    // Y con la misma semilla el plan es idéntico: nada de azar por paso.
    A.deepEqual(blockadePlan({ seed: 42 }, hard), blockadePlan({ seed: 42 }, hard));
    A.deepEqual(blockadePlan({ seed: 42 }, hard), blockadePlan({ seed: 42 }, { ...hard }));
  });

  check("Bloqueo: un cuerpo que no es fortaleza no tiene plan y no sella nada", () => {
    for (const sys of systems(64, 104729)) {
      for (const b of sys.bodies.filter((x) => !x.fortress)) {
        A.equal(blockadePlan(sys, b), null);
        A.equal(canLand({}, null), true);
        A.equal(blockadeLine({}, null), "");
        A.equal(nextPhase({}, null), null);
      }
    }
    A.equal(blockadePlan({ seed: 1 }, null), null);
    A.equal(blockadePlan({ seed: 1 }, {}), null);
  });

  check("Bloqueo: lo derrotado no se repite y el registro aguanta el desorden", () => {
    const sys = makeSystem(123456789, "normal"),
      b = fort(sys),
      plan = blockadePlan(sys, b);
    let rec = {};
    // Al empezar se libra la primera fase, y sólo esa.
    A.equal(nextPhase(rec, plan).key, "ships");
    A.equal(canLand(rec, plan), false);
    // Cerrar en desorden no adelanta la siguiente.
    rec = markPhase(rec, plan, "guns");
    A.equal(nextPhase(rec, plan).key, "ships");
    A.deepEqual(clearedPhases(rec, plan.body), ["guns"]);
    rec = markPhase(rec, plan, "ships");
    A.equal(nextPhase(rec, plan).key, "sats");
    // Repetir una fase cerrada no la duplica ni la mueve de sitio.
    const once = JSON.stringify(rec);
    A.equal(JSON.stringify(markPhase(rec, plan, "ships")), once);
    A.deepEqual(clearedPhases(rec, plan.body), ["ships", "guns"]);
    A.equal(canLand(rec, plan), false);
    rec = markPhase(rec, plan, "sats");
    A.equal(canLand(rec, plan), true);
    A.equal(nextPhase(rec, plan), null);
    A.deepEqual(clearedPhases(rec, plan.body), ["ships", "sats", "guns"]);
    // El registro no muta el de entrada: se puede guardar el anterior tal cual.
    A.deepEqual(clearedPhases({}, plan.body), []);
    // Basura de una ficha vieja o tocada a mano no revienta ni adelanta fases.
    A.deepEqual(clearedPhases({ P0: { cleared: "ships" } }, "P0"), []);
    A.deepEqual(clearedPhases({ P0: { cleared: ["ships", "ships", "nope", 7] } }, "P0"), ["ships"]);
    A.deepEqual(clearedPhases({ P0: null }, "P0"), []);
    A.equal(canLand({ P0: { cleared: ["ships", "sats", "guns", "x"] } }, plan), false);
    A.deepEqual(clearedPhases({ [plan.body]: { cleared: ["guns", "ships"] } }, plan.body), ["ships", "guns"]);
  });

  check("Bloqueo: dos fortalezas del mismo sistema no comparten el registro", () => {
    let pair = null;
    for (const sys of systems(400, 419))
      if (sys.bodies.filter((b) => b.fortress).length === 2) {
        pair = sys;
        break;
      }
    A.ok(pair, "ningún sistema con dos fortalezas en la muestra");
    const [a, b] = pair.bodies.filter((x) => x.fortress),
      pa = blockadePlan(pair, a),
      pb = blockadePlan(pair, b);
    A.notEqual(pa.body, pb.body);
    let rec = markPhase({}, pa, "ships");
    A.deepEqual(clearedPhases(rec, pa.body), ["ships"]);
    A.deepEqual(clearedPhases(rec, pb.body), []);
    A.equal(nextPhase(rec, pb).key, "ships");
    A.equal(canLand(rec, pb), false);
  });

  check("Bloqueo: la línea de la ficha dice lo que falta, en los dos idiomas", () => {
    const sys = makeSystem(987654321, "normal"),
      b = fort(sys),
      plan = blockadePlan(sys, b);
    A.ok(blockadeLine({}, plan).startsWith("Defensas: "));
    A.ok(blockadeLine({}, plan, true).startsWith("Defences: "));
    A.ok(blockadeLine({}, plan).includes("naves"));
    const half = markPhase(markPhase({}, plan, "ships"), plan, "sats");
    A.ok(!blockadeLine(half, plan).includes("naves"), "nombra una fase ya cerrada");
    A.ok(blockadeLine(half, plan).includes("cañones"));
    A.ok(blockadeLine(half, plan, true).includes("guns"));
    const done = markPhase(half, plan, "guns");
    A.ok(/limpia/.test(blockadeLine(done, plan)));
    A.ok(/clear/.test(blockadeLine(done, plan, true)));
  });

  check("Bloqueo: continuar encadena la fase siguiente y checkpoint guarda el avance", () => {
    const body = { id: "P1", fortress: true, danger: 0, widthTiles: 320, seed: 37 },
      sys = { seed: 123, bodies: [body], porId: { P1: body } },
      bank = () => ({ slots: [], toJSON: () => [], load: () => {}, add: () => 0 }),
      s = {
        sistema: sys,
        cuerpo: { id: "P0" },
        progreso: {},
        alcaudon: { hull: 100, laser: 20, missiles: 3 },
        inventario: bank(),
        bodega: bank(),
        book: null,
        bookDirty: false,
        flightLog: { pending: 0, pendingIron: 0, pendingCopper: 0 },
        viaje: { t: 0.2, destino: body, ticket: { contact: true, settled: "", siege: { body: "P1", key: "ships" }, formation: 0 } },
        legBase: { progreso: {} },
        game: { crew: null, saves: { crossing(record) { this.record = record; return true; } } },
        todoElProgreso() { return this.progreso; },
      };
    const result = () => ({
      phase: "result", result: "won", sim: false,
      siege: { body: "P1", key: "ships", foe: "nave" }, foe: "nave", goal: 2, down: 2,
      stock: s.alcaudon, metalKills: 0, foes: [], bolts: [], sparks: [],
    });
    s.air = result();
    A.equal(settleLeg(s, "won", true), true);
    A.equal(s.air.phase, "alert");
    A.equal(s.air.siege.key, "sats");
    A.equal(s.air.foe, "satelite", "la segunda fase debe crear satélites, no naves");
    A.equal(s.air.goal, blockadePlan(sys, body).phases[1].count);
    A.deepEqual(clearedPhases(s.progreso, "P1"), ["ships"]);
    A.deepEqual(clearedPhases(s.game.saves.record.progreso, "P1"), ["ships"]);
    for (const key of ["sats", "guns"]) {
      s.air.phase = "result";
      s.air.result = "won";
      s.air.siege.key = key;
      if (key === "guns") s.viaje.ticket.landFortress = true; // simula la elección explícita de aterrizar
      A.equal(settleLeg(s, "won", true), true);
      if (key === "sats") {
        A.equal(s.air.siege.key, "guns");
        A.equal(s.air.foe, "canon", "la tercera fase debe crear cañones de estación");
        A.equal(s.air.goal, blockadePlan(sys, body).phases[2].count);
      }
    }
    A.equal(s.air, null, "la última fase continúa hacia la órbita");
    A.equal(s.viaje.ticket.settled, "won");
    A.equal(s.viaje.ticket.landFortress, true, "la victoria de cañones debe dirigir el aterrizaje a F0");
    A.deepEqual(clearedPhases(s.game.saves.record.progreso, "P1"), ["ships", "sats", "guns"]);
    A.equal(canLand(s.progreso, blockadePlan(sys, body)), true);
  });

  check("Bloqueo: cada oleada conserva su enemigo al crear la unidad", () => {
    for (const [foe, key] of [["nave", "ships"], ["satelite", "sats"], ["canon", "guns"]]) {
      const f = newSortie();
      f.sim = false;
      f.foe = foe;
      f.siege = { body: "P1", key, foe };
      f.goal = 1;
      f.spawn = 0;
      f.phase = "fly";
      for (let i = 0; i < 40; i++) flyTick(f, f.stock, 1 / 60, { x: 0, y: 0, laser: false, missile: false });
      A.equal(f.issued, 1);
      A.equal(f.foes[0].foe, foe);
    }
  });

  check("Bloqueo: la explosión del satélite se conserva como efecto propio y dura más", () => {
    const f = newSortie();
    f.sim = false;
    f.foe = "satelite";
    f.goal = 2;
    f.phase = "fly";
    f.spawn = 10;
    f.issued = 1;
    f.foes = [{ id: 0, foe: "satelite", x: 300, y: 100, home: 100, age: 0, shot: 20, life: 1, maxLife: 1, flash: 0 }];
    f.bolts = [{ k: "l", x: 300, y: 100, vx: 0, vy: 0, id: null }];
    flyTick(f, f.stock, 1 / 60, { x: 0, y: 0, laser: false, missile: false });
    A.equal(f.down, 1);
    A.equal(f.sparks[0]?.foe, "satelite");
    for (let i = 0; i < 40; i++) flyTick(f, f.stock, 1 / 60, { x: 0, y: 0, laser: false, missile: false });
    A.equal(f.sparks.length, 0, "la animación propia debe completar su duración extendida");
    const last = { sparks: [{ x: 20, y: 20, t: 0, foe: "satelite" }] };
    stepSparks(last, 0.5);
    A.equal(last.sparks.length, 1, "la explosión no debe cortarse al entrar al resultado");
    stepSparks(last, 0.17);
    A.equal(last.sparks.length, 0);
  });

  check("Bloqueo: los cañones estáticos aparecen dentro de pista y disparan desde pantalla", () => {
    const f = newSortie();
    f.sim = false;
    f.foe = "canon";
    f.goal = 1;
    f.spawn = 0;
    f.phase = "fly";
    for (let i = 0; i < 210; i++) flyTick(f, f.stock, 1 / 60, { x: 0, y: 0, laser: false, missile: false });
    A.equal(f.issued, 1);
    A.equal(f.foes.length, 1);
    A.ok(f.foes[0].x >= 291 && f.foes[0].x < 400, "el cañón debe quedar visible en la pista");
    A.ok(f.bolts.some((b) => b.k === "e"), "el cañón visible debe poder disparar");
  });
};
