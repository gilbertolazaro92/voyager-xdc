const A = require("node:assert/strict");
const { survey, inspect } = require("./censo_grutas");
module.exports = ({ m, game, check }) => {
  const M = (id) => m["src/game/" + id + ".js"],
    G = M("grotto_field"),
    D = M("grotto_drip"),
    s = game.play,
    start = (n) => {
      game.state.seed = n;
      game.state.planetType = "normal";
      game.startGame(null);
      return s.planet;
    },
    volume = (f) => f?.snapshot().mass || 0,
    clone = (o) => JSON.parse(JSON.stringify(o));
  check(
    "Grutas · nueva ARCIRA: dos pozas de roca nativa con un solo labio mineral; ni botín ni PRNG desplazados",
    () => {
      const sys = M("galaxy").chartedSystem(M("galaxy").makeGalaxy(1186).stars[0], "normal"),
        b = sys.porId[sys.inicio];
      const a = survey(M, sys, b),
        c = survey(M, sys, b),
        before = c.planet.rng();
      A.ok(inspect(M, a).transfer);
      // Nueva visita independiente, no una segunda siembra encima del agua existente.
      const p = start(1186);
      A.deepEqual(p.grotto, a.planet.grotto);
      A.equal(a.planet.rng(), before);
      A.deepEqual(p.grotto.lips, [{ x: 74, y: 167, built: true }]);
      A.deepEqual(p.grotto.beds.slice(0, 2), [
        { x: 72, y: 167, n: 2 },
        { x: 75, y: 168, n: 8 },
      ]);
      A.ok(p.grotto.forms.some((f) => f.k === "fold"));
      A.ok(p.grotto.forms.some((f) => f.k === "staff"));
      A.equal(volume(p.water), 260);
    },
  );
  check(
    "Grutas · un golpe baja la cota superior, sube la inferior y no mueve la marca. Cola, fase, suelo y 240 pasos idénticos al recargar",
    () => {
      let p = start(1186);
      const g = p.grotto,
        f = p.water;
      const beds = clone(g.beds),
        tick = () => M("water_flow").stepLiquids(s.planet),
        d = g.forms.find((q) => q.k === "drip" && q.x === 72);
      g.t = 313;
      A.equal(f.at(167 * f.w + 72), 11);
      A.equal(D.dripFrame(p, d, 0).wet, 11);
      A.equal(p.mine(74, 167), 3);
      for (let i = 0; i < 9; i++) tick();
      A.ok(f.active.size);
      const save = clone(s.captureState()),
        mid = clone(f.snapshot());
      const trace = () =>
        Array.from({ length: 240 }, () => {
          const n = tick();
          A.ok(n <= 48);
          return s.planet.water.snapshot();
        });
      const seq = trace();
      const end = s.planet.water.snapshot();
      A.equal(end.mass, 260);
      A.equal(f.at(167 * f.w + 72) + f.at(167 * f.w + 73), 0);
      A.equal(end.q.length, 0);
      game.startGame(save);
      p = s.planet;
      A.equal(p.grotto.t, 313);
      A.deepEqual(p.grotto.beds, beds);
      A.deepEqual(p.water.snapshot(), mid);
      A.ok(p.rotos.has(167 * f.w + 74));
      A.equal(p.tileAt(74, 167), 0);
      A.deepEqual(trace(), seq);
      for (let t = 0; t < 1440; t++) {
        const f = D.dripFrame(p, d, t);
        A.ok(f && !f.wet && !f.ring);
      }
      A.equal(volume(p.water), 260);
    },
  );
  check(
    "Grutas · sin registro no se puebla una mina, ni un cuerpo cargado sin ficha. Un registro de agua vacío no se rellena",
    () => {
      const p = start(1186),
        snap = clone(s.captureState()),
        own = snap.progreso[s.cuerpo.id];
      const foreign = clone(own.grotto);
      foreign.seed ^= 123;
      delete own.grotto;
      delete own.water;
      game.startGame(snap);
      A.ok(!s.planet.grotto && !s.planet.water);
      A.equal(s.planet.tileAt(74, 167), 0);
      A.equal(G.visitGrotto(s, null, true), null);
      s.planet.mine(74, s.planet.heightMap[74]);
      A.equal(G.visitGrotto(s, null, false), null);
      A.equal(G.visitGrotto(s, { grotto: foreign }, true), null);
      const empty = clone(G.grottoRecord(p.grotto));
      own.grotto = empty;
      own.water = new (M("water_flow").WaterFlow)(p).snapshot();
      game.startGame(snap);
      A.equal(volume(s.planet.water), 0);
      A.ok(s.planet.grotto);
      A.equal(s.planet.tileAt(74, 167), 3);
    },
  );
  check(
    "Grutas · raíces sólo someras, burbujas dentro de hielo real, tubo frío sin lava y fósil en arenisca. La broca quita el soporte sin premio especial",
    () => {
      for (const [n, k, x, where, host] of [
        [243, "roots", 291, "roof"],
        [115, "bubbles", 30, "floor", 7],
        [109, "tube", 413, "floor"],
        [169, "fossil", 176, "floor", 5],
      ]) {
        const p = start(n),
          q = p.grotto.forms.find((r) => r.k === k && r.x === x);
        A.ok(q, k);
        const gid = JSON.stringify(p.grotto),
          bag = s.inventario.toJSON(),
          y = where === "roof" ? q.a - 1 : q.b;
        if (k === "roots") {
          A.ok(["TEMPLATE", "PRAIRIE"].includes(p.biomeMap[x]));
          A.ok(q.a - p.heightMap[x] <= 8);
        }
        if (host) A.equal(p.tileAt(x, y), host);
        A.ok(!p.lava?.cells.has((q.b - 1) * p.widthTiles + x));
        A.ok(D.formationAlive(p, q));
        p.mine(x, y);
        A.ok(!D.formationAlive(p, q));
        A.deepEqual(s.inventario.toJSON(), bag);
        A.equal(JSON.stringify(p.grotto), gid);
        game.startGame(s.captureState());
        A.ok(!D.formationAlive(s.planet, q));
      }
    },
  );
  check(
    "Grutas · fuente local tras una tapia, silencio en superficie o en cabina, sin sonido ni gota si se pica el techo",
    () => {
      const p = start(1186),
        q = p.grotto.forms[0],
        events = [],
        g = p.grotto,
        stub = {
          planet: p,
          game: { audio: { usable: () => true, play: (...a) => events.push(a) } },
          player: { x: 74.5 * 16, y: 164 * 16, h: 49.6 },
          ship: { free: true },
        };
      g.t = Array.from({ length: 1440 }, (_, i) => i).find((i) => !D.dripPhase(q, i));
      D.hearDrips(stub);
      A.ok(events.some((a) => a[0] === "cavePlink" && a[1] > 0 && a[2] < 0));
      events.length = 0;
      stub.inside = { room: "hall" };
      D.hearDrips(stub);
      stub.inside = null;
      stub.player.y = p.crustY[74];
      D.hearDrips(stub);
      A.equal(events.length, 0);
      A.ok(!D.seesStone(p, { x: 74.5 * 16, y: p.crustY[74] - 8, lamp: true }, 72.5 * 16, 167 * 16));
      p.mine(q.x, q.a - 1);
      A.equal(D.dripFrame(p, q, g.t), null);
    },
  );
  check(
    "Grutas · una cubeta cruza la costura de x=0 con un único nivel, sin duplicar líquido o señales",
    () => {
      const P = M("world").Planet,
        p = new P({ widthTiles: 128, airTiles: 40, groundTiles: 40, type: "garden", seed: 381 });
      p.tiles.fill(0);
      for (let y = 20; y < p.heightTiles; y++) p.tiles.fill(3, y * 128, (y + 1) * 128);
      p.heightMap.fill(20);
      p.crustY.fill(320);
      p.surfaceY.fill(320);
      p.biomeMap.fill("PRAIRIE");
      p.spawnX = 60 * 16;
      for (let raw = -7; raw <= 7; raw++) {
        const col = (128 + raw) % 128;
        for (let y = 26; y < (Math.abs(raw) <= 3 ? 35 : 33); y++) p.tiles[y * 128 + col] = 0;
      }
      const sc = { planet: p, ship: { x: 60 * 16, doorFoot: 64 * 16 }, cuerpo: { type: "garden" } },
        g = (p.grotto = G.visitGrotto(sc, null, false));
      A.ok(g.beds.some((q) => q.x + q.n > 128));
      const f = p.water,
        old = volume(f);
      A.ok(f.at(34 * 128 + 127) > 0 && f.at(34 * 128) > 0);
      p.mine(0, 35);
      while (f.active.size) f.tick();
      A.ok(f.at(35 * 128) > 0);
      A.equal(volume(f), old);
    },
  );
  check(
    "Grutas · las copias cilíndricas de la misma pared se ven igual; un anclaje importado inválido falla en seco",
    () => {
      const p = start(1186),
        q = p.grotto.forms[0],
        x = q.x * T() + 8,
        y = q.a * T() + 2;
      function T() {
        return M("world").TILE;
      }
      const eye = { x: x + 1, y: y + 1, lamp: true };
      A.equal(D.seesStone(p, eye, x + p.width, y), true);
      A.equal(D.seesStone(p, { ...eye, x: eye.x - p.width }, x, y), true);
      const rec = G.grottoRecord(p.grotto);
      rec.forms[0].x = -1;
      A.notEqual(rec.forms[0].x, p.grotto.forms[0].x);
      A.equal(G.visitGrotto(s, { grotto: rec }, true), null);
    },
  );
};
