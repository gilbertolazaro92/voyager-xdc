/** Contratos procedurales y de guardado del edificio real incluido en el XDC. */
const A = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
module.exports = ({ game, check, tap, frames }) => {
  const src = fs
    .readFileSync(path.join(__dirname, "../index.html"), "utf8")
    .split("var __modules = {};")[1]
    .split("/* ---- src/main.js (arranque)")[0];
  const mods = Function("var __modules={};" + src + ";return __modules")(),
    mod = (n) => mods["src/game/" + n + ".js"];
  const { makeSystem, visitables, posEnMapa, layout } = mod("starsystem"),
    { YardVisit, YARD_TIMES } = mod("yard_visit"),
    { cargoLink } = mod("cargo");
  check(
    "Astillero: 1024 semillas, órbita interior propia, dos alas conexas y anclajes válidos de ida y vuelta",
    () => {
      const sizes = new Set(),
        splits = new Set(),
        plans = new Set();
      for (let seed = 1; seed <= 1024; seed++) {
        const sys = makeSystem(seed),
          v = visitables(sys),
          y = sys.yard;
        A.equal(v.at(-1), y);
        A.equal(y, sys.porId.S0);
        A.equal(y.parent, null);
        A.ok(y.dist > sys.star.r && y.dist < sys.bodies[0].dist);
        A.equal(v.filter((q) => q.kind === "estacion").length, 1);
        A.ok(!sys.bodies.includes(y) && !v.includes(sys.star));
        A.equal(sys.porId[sys.inicio].kind, "planeta");
        A.equal(sys.porId[sys.seleneId].kind, "luna");
        A.deepEqual(y, makeSystem(seed).yard);
        A.ok(y.wings.A.length >= 1 && y.wings.B.length >= 1);
        sizes.add(y.rooms.length);
        splits.add(y.wings.A.length + "," + y.wings.B.length);
        plans.add(y.nodes.A.width + "," + y.nodes.B.width);
        const ids = new Set(),
          seen = new Set(["D0"]),
          q = ["D0"];
        while (q.length) {
          const id = q.shift(),
            n = y.nodes[id];
          for (const d of n.doors) {
            const dest = y.nodes[d.to];
            A.ok(dest && d.x >= 25 && d.x < n.width - 25);
            A.equal(dest.doors.filter((f) => f.to === id && f.arrive === d.x && f.x === d.arrive).length, 1);
            if (!seen.has(d.to)) {
              q.push(d.to);
              seen.add(d.to);
            }
          }
        }
        A.equal(seen.size, Object.keys(y.nodes).length);
        A.equal(y.nodes.H0.doors.length, 3);
        A.deepEqual(y.nodes.D0.doors.map(d=>d.to),["H0","M-01","M-02"]);
        for (const id of y.rooms) {
          const n = y.nodes[id];
          A.equal(n.doors.length, 1);
          A.equal(n.anchors.length, 2);
          for (const a of n.anchors) {
            A.ok(!ids.has(a.id));
            ids.add(a.id);
            A.equal(a.room, n.id);
            A.equal(a.floor, 0);
            A.ok(a.x - a.w / 2 > 15 && a.x + a.w / 2 < n.width - 15);
            A.ok(Math.abs(a.x - n.doors[0].x) > a.w / 2 + 25);
          }
          const [a, b] = n.anchors;
          A.ok(Math.abs(a.x - b.x) > (a.w + b.w) / 2);
        }
        const lay = layout(sys, 417, 186);
        for (const t of [0, 13, 126]) {
          const pos = posEnMapa(sys, y, t, lay);
          A.ok(Math.hypot(pos.x - lay.cx, pos.y - lay.cy) > lay.solarR + y.r);
        }
      }
      A.equal(sizes.size, 3);
      A.ok(splits.size >= 7 && plans.size > 110);
    },
  );
  check("Astillero: el viaje rápido desde la órbita termina el atraque solar y no se queda en la transición", () => {
    const s = game.play;
    game.state.seed = 20261118;
    game.startGame();
    s.ship.arrive(s.player);
    A.ok(s.ship.canNavigate);
    s.abrirMapa();
    s.empezarViaje("S0");
    A.ok(s.viaje && s.viaje.destino.id === "S0");
    s.updateViaje(s.viaje.dur + 0.01);
    A.equal(s.viaje, null);
    A.equal(s.cuerpo.id, "S0");
    A.ok(s.yard && s.yard.stage === "hold");
    A.equal(s.ship.phase, "flight");
    A.equal(s.planet, null);
    A.doesNotThrow(() => s.ear.step(1 / 60, 0), "la banda sonora debe tolerar el astillero sin planeta");
    A.equal(s.captureThumb() !== null, true);
  });
  check("Astillero: las siete fases cargan sin mover sala, reaplicar combustible ni duplicar transiciones", () => {
    const s = game.play;
    game.state.seed = 44172;
    game.startGame();
    s.cargarCuerpo(s.sistema.yard, true);
    const y = s.yard;
    y.eva.jetFuel = 31;
    y.eva.shield = 44;
    y.eva.health = 64;
    y.ship.fuel = 55;
    s.inventario.add("crystal", 2);
    s.bodega.add("stone", 18);
    for (const stage of ["hold", "capture", "berth", "exit", "walk", "board", "release"]) {
      const y = s.yard;
      y.go(stage);
      y.node = y.walk ? y.def.rooms.at(-1) : "D0";
      y.timer = (YARD_TIMES[stage] || 0) * 0.46;
      y.eva.x = 122;
      y.eva.y = y.walk ? 0 : -3;
      y.eva.facing = -1;
      y.seen.add(y.node);
      const save = s.captureState();
      game.startGame(JSON.parse(JSON.stringify(save)));
      const n = s.yard;
      A.ok(!s.planet && !s.post && !s.field && !s.site);
      A.deepEqual(n.snapshot(), save.yard);
      A.equal(s.player.health, 64);
      A.equal(s.ship.fuel, 55);
      A.equal(s.player.shield, 44);
      A.equal(s.player.jetFuel, 31);
      A.equal(s.inventario.count("crystal"), 2);
      A.equal(s.bodega.count("stone"), 18);
      A.equal(!!s.captureThumb(), true);
      if (YARD_TIMES[stage]) {
        for (let j = 0; j < 250; j++) n.step(1 / 60, 0, false, false);
        A.equal(n.stage, { capture: "berth", exit: "walk", board: "berth", release: "hold" }[stage]);
      }
    }
    const n = s.yard;
    n.restore({ ...n.snapshot(), stage: "walk", node: "__proto__", x: 1e8 });
    A.equal(n.node, "D0");
    A.ok(n.eva.x < n.cell.width);
  });
  check("Astillero: carga según la cubierta real, sin siembra, herramienta, jet, salto ni viaje a pie", () => {
    const s = game.play;
    game.startGame();
    s.cargarCuerpo(s.sistema.yard, true);
    const y = s.yard;
    y.go("walk");
    y.eva.x = y.ship.doorFoot;
    A.equal(cargoLink(s).kind, "near");
    y.eva.x += 161;
    A.equal(cargoLink(s).kind, "far");
    y.node = "A-01";
    y.eva.x = y.ship.doorFoot;
    A.equal(cargoLink(s).deposit, false);
    const k = [s.player.jetFuel, s.player.health, s.player.y, s.sia.mode, s.sia.heat];
    s.inventario.add("seeds", 2);
    A.equal(s.plantarSemilla(), false);
    A.equal(mod("pack_ops").canPackAction(s, "plant"), false);
    s.abrirMapa();
    s.empezarViaje(s.sistema.inicio);
    tap(" ");
    tap("v");
    tap("x");
    tap("m");
    tap("arrowup");
    A.deepEqual([s.player.jetFuel, s.player.health, s.player.y, s.sia.mode, s.sia.heat], k);
    A.ok(!s.viaje && !s.mapaAbierto && !s.rayo && !s.game.touch.siaRect);
    A.equal(y.stage, "walk");
    A.equal(y.node, "A-01");
    y.node = "D0";
    y.go("board");
    A.equal(cargoLink(s).kind, "ramp");
    y.go("berth");
    A.ok(cargoLink(s).withdraw);
    A.equal(y.ship.canNavigate, false);
  });
};
