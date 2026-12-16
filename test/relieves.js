const A = require("node:assert/strict"),
  { verify, sample } = require("./censo_relieves");
module.exports = ({ m, game, check }) => {
  const M = (id) => m["src/game/" + id + ".js"],
    R = M("cave_relief"),
    s = game.play,
    clone = (v) => JSON.parse(JSON.stringify(v));
  const load = (n) => {
    game.state.seed = n;
    game.state.planetType = "normal";
    game.startGame(null);
    return s.planet;
  };
  function fixture() {
    const p = new (M("world").Planet)({
        widthTiles: 57,
        airTiles: 32,
        groundTiles: 32,
        type: "regolith",
        seed: 631,
      }),
      w = p.widthTiles;
    p.tiles.fill(0);
    p.tiles.fill(3, 15 * w);
    p.heightMap.fill(15);
    p.crustY.fill(15 * 16);
    p.surfaceY.fill(15 * 16);
    p.biomeMap.fill("REGOLITH");
    const air = (x, y) => (p.tiles[y * w + M("util").wrap(x, w)] = 0);
    for (let x = -19; x <= 20; x++) for (let y = 22; y <= 24; y++) air(x, y); // larga, y no empieza en cero
    for (let x = 5; x < 18; x++) for (let y = 28; y <= 35; y++) air(x, y);
    for (let x = 4; x < 20; x++) air(x, 37); // pared de un bloque: no saltar a la cámara de arriba
    air(23, 40);
    air(24, 41); // contacto sólo diagonal; una formación en cada uno
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [-1, 0],
      [0, 1],
    ])
      p.tiles[(40 + dy) * w + 23 + dx] = 12; // el oro rodea el hueco
    p.ruins = [{ kind: "dome", tx: 31, ty: 38 }];
    for (let x = 29; x <= 33; x++) for (let y = 34; y < 38; y++) air(x, y);
    for (let x = 29; x <= 33; x++) for (let y = 42; y < 46; y++) air(x, y); // ¡una cueva real debajo de D-12!
    return p;
  }
  check(
    "Relieves · cavernas separadas por una pared o una diagonal, bolsillo en mineral, galería larga a través de x=0, y cueva bajo D-12",
    () => {
      const p = fixture(),
        r = (p.relief = R.layRelief(p, R.reliefSource(p, null, false), null)),
        o = verify(M, p, r);
      A.equal(o.caves, 6);
      A.equal(o.withFormation, 6);
      A.equal(o.seams, 1);
      A.ok(o.withSeveral >= 2);
      A.ok(r.cols[23].some((q) => q.y === 40 && q.f === 4));
      A.ok(r.cols[24].some((q) => q.y === 41));
      A.ok(!r.cols.flat().some((q) => q.x >= 29 && q.x <= 33 && q.y >= 34 && q.y < 38));
      A.ok(r.cols.flat().some((q) => q.x >= 29 && q.x <= 33 && q.y >= 42 && q.y < 46));
      const plan = JSON.stringify(r.cols),
        g = p.rng;
      p.rng = () => {
        throw Error("PRNG del mundo");
      };
      const cells = p.tiles.slice();
      A.deepEqual(R.layRelief(p, R.reliefSource(p, { relief: r.stamp }, true), null).cols, r.cols);
      A.deepEqual(cells, p.tiles);
      p.rng = g;
      p.mine(24, 40);
      A.equal(JSON.stringify(r.cols), plan);
      A.equal(R.reliefSource(p, null, false), null);
    },
  );
  check(
    "Relieves · todos los biomas y las lunas secas tienen cobertura sin tocar un bloque, agua, lava ni PRNG",
    () => {
      const G = M("galaxy"),
        seen = new Set();
      for (const n of [1186, 14, 5]) {
        const st = G.makeGalaxy(n).stars[0],
          sys = G.chartedSystem(st, "normal");
        for (const b of sys.bodies) {
          if (seen.has(b.type)) continue;
          const a = sample(M, sys, b, st.id);
          A.ok(a.caves > 0 && a.anchors >= a.caves && a.withFormation === a.caves && a.maxSteps <= 7);
          seen.add(b.type);
        }
      }
      A.deepEqual([...seen].sort(), ["frozen", "garden", "regolith", "scorched"]);
    },
  );
  check(
    "Relieves · una sola firma por mundo; perforar, guardar y volver no puebla túneles ni resucita un apoyo",
    () => {
      const p = load(4),
        q = p.relief.cols[15].find((f) => f.y === 167 && f.f === 0);
      A.ok(q && R.reliefAlive(p, q));
      const before = clone(p.relief.cols);
      A.equal(p.mine(15, 168), q.mat);
      A.ok(!R.reliefAlive(p, q));
      for (let y = p.heightMap[17]; y < 161; y++) if (p.tileAt(17, y)) p.mine(17, y);
      const snap = s.captureState(),
        mark = clone(snap.progreso[s.cuerpo.id].relief);
      A.deepEqual(Object.keys(mark).sort(), ["h", "seed", "v", "w"]);
      A.ok(JSON.stringify(mark).length < 64);
      game.startGame(snap);
      A.deepEqual(s.planet.relief.cols, before);
      A.deepEqual(s.progresoActual().relief, mark);
      A.equal(R.reliefAlive(s.planet, q), false);
      A.equal(s.planet.tileAt(17, 157), 0);
      A.ok(!s.planet.relief.cols[17].some((z) => z.y >= 156 && z.y < 161));
      const q0 = s.planet;
      for (const v of [
        null,
        {},
        { ...mark, v: 7 },
        { ...mark, seed: mark.seed + 1 },
        { ...mark, w: mark.w + 1 },
        { ...mark, h: 3 },
      ]) {
        const test = clone(snap);
        test.progreso[test.cuerpo].relief = v;
        game.startGame(test);
        A.equal(s.planet.relief, null);
        A.equal(s.progresoActual().relief, undefined);
      }
      A.ok(q0.relief.count);
    },
  );
  check(
    "Relieves · muestra auténtica 0.54.5 con gruta y pozo, histórico sin ficha y siguiente cuerpo virgen de la misma expedición",
    () => {
      const bank = require("../test/fixtures/ruta/ARCIRA-TERRAZAS.voyager.json"),
        old = clone(bank.saves[0]),
        text = JSON.stringify(old);
      game.startGame(old);
      A.equal(old.version, "0.54.5");
      A.equal(s.planet.relief, null);
      const rec = old.progreso[old.cuerpo];
      A.deepEqual(s.progresoActual().grotto, rec.grotto);
      A.deepEqual(s.planet.water.snapshot(), rec.water);
      A.equal(s.encodeExcavated(), rec.excavado);
      A.equal(s.progresoActual().relief, undefined);
      const again = s.captureState();
      game.startGame(again);
      A.equal(s.planet.relief, null);
      A.equal(JSON.stringify(old), text);
      const moon = s.sistema.bodies.find((b) => b.kind === "luna" && !Object.hasOwn(old.progreso, b.id));
      A.ok(moon);
      s.cargarCuerpo(moon);
      A.ok(s.planet.relief.count);
      s.cargarCuerpo(s.sistema.porId[old.cuerpo]);
      A.equal(s.planet.relief, null);
      A.deepEqual(s.progresoActual().grotto, rec.grotto);
      const no = clone(old);
      delete no.progreso;
      game.startGame(no);
      A.equal(s.planet.relief, null);
      A.equal(s.progresoActual().relief, undefined);
    },
  );
  check(
    "Relieves · no se ven a través de piedra, en la cabina o en la superficie; el mismo paño sale en ambas copias del cilindro",
    () => {
      const p = fixture(),
        r = (p.relief = R.layRelief(p, R.reliefSource(p, null, false), null)),
        G = M("grotto_drip"),
        D = M("cave_relief_art"),
        q = r.cols[23].find((q) => q.y === 40),
        X = q.x * 16,
        Y = q.y * 16;
      const S = {
          planet: p,
          player: { x: X + 8, y: Y + 14, h: 12, facing: 1 },
          ship: { free: true },
          lampOn: false,
        },
        eye = G.grottoEyes(S);
      A.ok(eye);
      const ctx = game.renderer.ctx;
      A.ok(D.drawRelief(ctx, p, X, Y, 16, 16, eye) > 0);
      A.equal(D.drawRelief(ctx, p, X + p.width, Y, 16, 16, { ...eye, x: eye.x + p.width }), 1);
      A.equal(D.drawRelief(ctx, p, X, Y, 16, 16, { ...eye, x: 24.5 * 16, y: 41.5 * 16 }), 0);
      S.inside = { room: "hall", site: "D-12" };
      A.equal(G.grottoEyes(S), null);
      S.inside = null;
      S.ship.free = false;
      A.equal(G.grottoEyes(S), null);
      S.ship.free = true;
      S.player.y = 14 * 16;
      A.equal(G.grottoEyes(S), null);
      A.equal(D.drawRelief(ctx, p, X, Y, 16, 16, null), 0);
    },
  );
};
