module.exports = ({ m, check }) => {
  const a = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    { makeGalaxy, systemFor, STELLAR } = M("galaxy"),
    { jumpQuote, OPEN_STARS } = M("jump_drive"),
    { SaveSystem } = M("saves");
  check(
    "RI-01: sólo ida en tres anillos; la bodega, el posible regreso y los puertos no autorizan ni deniegan el cobro",
    () => {
      const home = { id: "G00", x: 0, y: 0 },
        star = { id: "G01", i: 1, x: 18, y: 0 },
        s = {
          atlas: { byId: { G00: home } },
          starId: "G00",
          ship: { aboard: true, phase: "flight", canNavigate: true },
          reactor: { v: 2, installed: true, charge: 0 },
          distant: { G01: { P0: { thermal: 0 } } },
        };
      for (const [dist, cost] of [
        [18, 20],
        [36, 40],
        [54, 60],
      ]) {
        star.x = dist;
        for (const c of [cost - 1, cost, 100]) {
          s.reactor.charge = c;
          const q = jumpQuote(s, star);
          a.equal(q.cost, cost);
          a.equal(q.left, c - cost);
          a.equal(q.why, c < cost ? "short" : "");
          a.equal(s.reactor.charge, c);
        }
      }
      star.x = 55;
      a.equal(jumpQuote(s, star).why, "range");
      star.x = 1;
      s.reactor.installed = false;
      a.equal(jumpQuote(s, star).why, "core");
      s.ship.canNavigate = false;
      a.equal(jumpQuote(s, star).why, "orbit");
    },
  );
  check(
    "Cuatro puertos reales, Selene única y clase estelar cambia la distribución térmica sin alterar Sol",
    () => {
      for (let root = 0; root < 16; root++) {
        const A = makeGalaxy(root);
        for (const s of A.stars) {
          const sys = systemFor(s, "normal"),
            ps = sys.bodies.filter((b) => b.kind === "planeta");
          a.equal(!!sys.yard, s.port);
          a.equal(!!sys.seleneId, s.i === 0);
          a.equal(!!sys.porId.S0, s.port);
          a.ok(ps.some((b) => b.type === "garden"));
          a.ok(ps.every((b) => Number.isFinite(b.temperatureC)));
          if (s.i) {
            a.equal(sys.star.name, s.name);
            a.equal(sys.star.tint, STELLAR[s.spec].color);
          } else a.deepEqual(sys, M("starsystem").makeSystem(root, "normal"));
        }
      }
    },
  );
  check(
    "Continuar elige el cruce o la ranura más reciente incluso en el mismo milisegundo; cuota llena no cambia ninguna copia",
    () => {
      const mem = new Map(),
        local = {
          getItem: (k) => mem.get(k),
          setItem: (k, v) => mem.set(k, v),
        },
        ss = new SaveSystem(local),
        rec = {
          entry: { v: 1 },
          galaxy: { v: 1 },
          seed: 12,
          reactor: { charge: 17 },
        };
      ss.save(1, { seed: 2 }, null);
      const manual = mem.get(ss.key);
      a.ok(ss.crossing(rec));
      a.equal(mem.get(ss.key), manual);
      a.equal(ss.get(1).seed, 2);
      a.equal(new SaveSystem(local).resumeRecord().seed, 12);
      ss.save(2, { seed: 9 }, null);
      a.equal(new SaveSystem(local).resumeRecord().seed, 9);
      const db = Array.from(mem),
        prev = ss.cross;
      local.setItem = () => {
        throw Error("quota");
      };
      a.equal(ss.crossing({ ...rec, seed: 1 }), false);
      a.equal(ss.cross, prev);
      a.equal(ss.save(1, { seed: 1 }, null), null);
      a.equal(ss.get(1).seed, 2);
      a.deepEqual(Array.from(mem), db);
      a.equal(new SaveSystem(null).crossing(rec), false);
      a.ok(OPEN_STARS >= 2);
    },
  );
};
