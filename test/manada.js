/** Contratos del comportamiento empaquetado. Los encuentros y controles de verdad se prueban en manada_web.py. */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    mod = (n) => m["src/game/" + n + ".js"];
  const { PrairieLife } = mod("prairie_life"),
    { wrap, wrapDelta } = mod("util");
  const { watchPlan, addMeadowWatch } = mod("meadow_watch"),
    { makeSystem } = mod("starsystem");
  const { Planet } = mod("world"),
    { Ship } = mod("ship"),
    { Flyer, Monocycle } = mod("patrol");
  function flat() {
    const n = 160,
      fy = 224,
      p = {
        width: n * 16,
        widthTiles: n,
        seed: 4,
        type: "garden",
        spawnX: 800,
        trees: [],
        plants: [],
        biomeMap: Array(n).fill("PRAIRIE"),
        heightMap: Array(n).fill(fy / 16),
        surfaceAt(x) {
          return this.heightMap[wrap(Math.floor(x / 16), n)] * 16;
        },
        biomeAt() {
          return "PRAIRIE";
        },
        tileAt(x, y) {
          return y >= this.heightMap[wrap(x, n)] ? 1 : 0;
        },
        tileAtPx(x, y) {
          return this.tileAt(Math.floor(x / 16), Math.floor(y / 16));
        },
      };
    const L = new PrairieLife(p, { kind: "planeta", type: "garden" }, 800),
      g = L.groups[0],
      s = {
        player: { x: g.site.x - 134, y: fy, h: 48, power: 0 },
        sia: { flash: 0 },
        field: { robots: [] },
        ship: { state: "landed", free: true, x: 800 },
        clima: null,
      };
    const step = (n = 1) => {
      while (n-- > 0) L.step(1 / 60, s, { w: 480, h: 270 });
    };
    return { p, g, s, step };
  }
  check(
    "Manada: recorre pastos distintos, se para a masticar y los adultos acompañan a la cría sin cosechar fibra",
    () => {
      function log() {
        const { p, g, step } = flat();
        p.plants.push({ kind: "hierba", x: g.site.x + 26, y: g.site.y, talado: 0 });
        const before = JSON.stringify([p.plants, p.heightMap]),
          result = [];
        let stops = 0,
          moved = 0,
          last = 0,
          low = Infinity,
          high = -Infinity,
          open = 0,
          closed = 0;
        for (let i = 0; i < 1800; i++) {
          step();
          const a = g.herd[2];
          low = Math.min(low, a.u);
          high = Math.max(high, a.u);
          if (a.task === "comer") {
            stops++;
            A.ok(Math.abs(a.u - last) < 0.03);
            if (a.bite > 0.85) open++;
            if (a.bite < 0.15) closed++;
          }
          if (a.walk > 0.6) moved++;
          last = a.u;
          for (const b of g.herd) {
            A.ok(!b.hidden && Math.abs(b.u) < 78 && Math.abs(b.u - a.u) < 55);
            A.equal(b.y, p.surfaceAt(b.x));
          }
          if (i % 60 === 0) result.push([a.u, a.task, a.bite]);
        }
        A.ok(high - low > 54 && stops > 300 && moved > 220 && open > 30 && closed > 30);
        A.equal(JSON.stringify([p.plants, p.heightMap]), before);
        return result;
      }
      A.deepEqual(log(), log());
    },
  );
  check(
    "Manada: primero observa a EVA, baja la cabeza si se queda quieta y un adulto se coloca entre ella y la cría",
    () => {
      const { p, g, s, step } = flat();
      s.player.x = wrap(g.site.x - 80, p.width);
      step(1);
      A.ok(g.herd.every((a) => a.task === "mirar" && a.dir === -1));
      step(75);
      A.ok(g.herd.every((a) => a.mode === "pasto"));
      s.player.x = wrap(g.herd[2].x - 33, p.width);
      step(105);
      const [guardian, , calf] = g.herd;
      A.equal(guardian.mode, "resguardo");
      A.ok(guardian.u < calf.u && guardian.u > wrapDelta(g.site.x, s.player.x, p.width));
      for (const cause of ["jet", "disparo"]) {
        s.player.power = cause === "jet" ? 1 : 0;
        s.sia.flash = cause === "disparo" ? 0.1 : 0;
        step();
        A.equal(g.pasture.reason, cause);
        A.ok(g.herd.every((a) => a.mode === "alerta"));
        s.player.power = s.sia.flash = 0;
        step(31);
        A.ok(g.herd.every((a) => a.mode === "huida"));
        s.player.x = wrap(g.site.x - 156, p.width);
        step(245);
        A.ok(g.herd.every((a) => a.mode === "pasto"));
        s.player.x = wrap(g.herd[2].x - 30, p.width);
      }
    },
  );
  check(
    "Manada: si la cría queda rezagada, la adulta de delante espera o retrocede en lugar de ir al pasto sin ella",
    () => {
      const { p, g, step } = flat(),
        calf = g.herd[2];
      for (let i = 0; i < 150 && !g.pasture?.walking; i++) step();
      A.ok(g.pasture.walking);
      const dir = Math.sign(g.pasture.goal - calf.u),
        front = g.herd.find((a) => a.side === dir),
        before = front.u;
      // Desfase controlado de familia; no se altera la meta, el suelo ni el reloj del adulto.
      calf.u = before - dir * 59;
      calf.x = wrap(g.site.x + calf.u, p.width);
      const lag = calf.u;
      step(4);
      A.equal(calf.u, lag);
      A.ok((front.u - before) * dir < -0.7);
      step(75);
      A.ok((calf.u - lag) * dir > 8 && Math.abs(front.u - calf.u) < 42);
    },
  );
  check(
    "Manada: una patrulla activa y a la vista causa retirada; detrás de roca o desactivada no se percibe",
    () => {
      const { p, g, s, step } = flat();
      const u = { x: g.site.x + 90, y: g.site.y - 34, hp: 15, state: "patrulla", id: "D/pradera/test" };
      s.field.robots = [u];
      let walled = true;
      const original = p.tileAt.bind(p),
        wall = Math.floor((g.site.x + 62) / 16);
      p.tileAt = (x, y) => (walled && x === wall && y >= 8 ? 3 : original(x, y));
      step(65);
      A.equal(g.pasture.sentinel, null);
      walled = false;
      step(9);
      A.equal(g.pasture.reason, "centinela");
      step(75);
      A.ok(g.herd[2].u < -25 && g.herd.every((a) => !a.hidden));
      u.hp = 0;
      u.state = "inactiva";
      step(285);
      A.equal(g.pasture.sentinel, null);
      A.equal(g.pasture.reason, null);
      A.ok(g.herd.every((a) => a.mode === "pasto" && !("hp" in a)));
    },
  );
  check(
    "Manada: el grupo no atraviesa un hueco excavado para alcanzar el siguiente bocado ni huir de un ruido",
    () => {
      const { p, g, s, step } = flat();
      const cut = wrap(g.site.tx + 2, p.widthTiles);
      p.heightMap[cut] += 4;
      s.player.x = g.site.x - 76;
      s.player.power = 1;
      step(260);
      A.ok(g.herd[2].u >= 0 && g.herd[2].u < 24);
      A.ok(g.herd[0].u < 24);
      A.ok(g.herd.filter((a) => !a.hidden).every((a) => Math.floor(wrap(a.x, p.width) / 16) !== cut));
    },
  );
  check(
    "Patrulla de claro: la ficha y el terreno dan el mismo dron o R-1; ningún cambio en el inicio, lunas, estaciones, yermos o claros sin ronda",
    () => {
      for (const [seed, id, expected] of [
        [2074080, "P2", "drone"],
        [115512559, "P1", "wheel"],
        [1541332, "P2", null],
        [43670554, "P2", null],
      ]) {
        const sys = makeSystem(seed),
          b = sys.porId[id],
          p = new Planet(b),
          h = new Ship(p, p.spawnX + 96),
          x = h.berth(h.x),
          L = new PrairieLife(p, b, x),
          sites = L.groups.map((g) => g.site);
        const remote = watchPlan(b),
          local = watchPlan(
            { ...b },
            p,
            { x, foot: wrap(x + wrapDelta(h.x, h.doorFoot, p.width), p.width) },
            sites,
          );
        A.deepEqual(remote, local);
        A.equal(remote?.kind ?? null, expected);
        A.equal(watchPlan(sys.porId[sys.inicio]), null);
        A.equal(watchPlan(sys.yard), null);
        for (const q of sys.bodies.filter((q) => q.kind === "luna" || q.type !== "garden"))
          A.equal(watchPlan(q), null);
        if (remote) {
          A.ok(sites.some((s) => s.tx === remote.siteTx));
          A.ok(Math.abs(wrapDelta(x + wrapDelta(h.x, h.doorFoot, p.width), remote.base, p.width)) >= 18 * 16);
          const field = { robots: [], p };
          addMeadowWatch(field, remote);
          A.ok(field.robots[0] instanceof (expected === "wheel" ? Monocycle : Flyer));
          A.equal(field.robots[0].save().id, remote.id);
        }
      }
    },
  );
};
