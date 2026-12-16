/** Censo reproducible con los módulos del juego empaquetado. Cada cuerpo se inspecciona
 * inmediatamente antes y después de su primera visita, incluidos amarre, capa de hielo y D-12. */
const A = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  { performance } = require("node:perf_hooks");
function survey(M, sys, b, star = "G00") {
  const p = new (M("world").Planet)(b),
    h = new (M("ship").Ship)(p, p.spawnX + 96),
    F = M("field_layout"),
    s = { planet: p, ship: h, sistema: sys, starId: star, cuerpo: b, ...F.fieldLayout(sys, b, p, h) };
  p.ruins = s.ruins = M("vestige_chest").fillVestiges(
    M("vestige_sites").placeVestiges(s, null, null, star === "G00" ? F.homeHosts(s) : null),
    b.seed,
  );
  const shores = b.baseWidth < b.widthTiles;
  p.water = M("water_field").surfaceWater(s, null, false, shores);
  p.lava = M("water_field").surfaceLava(s, null, false, shores);
  p.sheet = M("ice_sheet").attachSheet(p, null, false);
  if (shores) s.fauna?.settle(s, null, false);
  h.x = h.berth(h.x);
  p.beacon = M("ice_beacon").placeBeacon(s, null, null, false);
  p.notes = M("field_notes").fieldNotes(s, null, null, false);
  return s;
}
const sum = (f) => (f ? [...f.cells.values()].reduce((t, n) => t + n, 0) : 0);
function inspect(M, s) {
  const p = s.planet,
    w = p.widthTiles,
    base = p.tiles.slice(),
    surface = p.heightMap.slice(),
    prior = new Map(p.water?.cells),
    ice = p.sheet?.snapshot(),
    lava = p.lava?.snapshot(),
    rng = p.rng,
    land = JSON.stringify([
      p.trees,
      p.plants,
      s.ship.x,
      s.ship.doorFoot,
      s.ruins,
      s.veins,
      s.heatVeins,
      p.beacon,
    ]);
  const t = performance.now(),
    g = (p.grotto = M("grotto_field").visitGrotto(s, null, false)),
    ms = performance.now() - t;
  A.equal(p.rng, rng);
  A.deepEqual(p.heightMap, surface);
  A.deepEqual(ice, p.sheet?.snapshot());
  A.deepEqual(lava, p.lava?.snapshot());
  A.equal(
    land,
    JSON.stringify([p.trees, p.plants, s.ship.x, s.ship.doorFoot, s.ruins, s.veins, s.heatVeins, p.beacon]),
  );
  const gate = g?.lips?.find((q) => q.built),
    allow = gate ? gate.y * w + gate.x : -1;
  for (let i = 0; i < p.tiles.length; i++)
    if (i === allow) {
      A.equal(base[i], 0);
      A.equal(p.tiles[i], 3);
      A.ok(i / w > p.heightMap[i % w] + 4);
    } else A.equal(p.tiles[i], base[i]);
  for (const [k, v] of prior) A.equal(p.water.at(k), v);
  const keys = [];
  for (const k of p.water?.cells.keys() || [])
    if (!prior.has(k)) {
      A.equal(base[k], 0);
      A.ok(Math.floor(k / w) >= surface[k % w] + 4);
      A.equal(p.sheet?.locked.has(k) || false, false);
      keys.push(k);
    }
  let forms = {};
  if (g) {
    A.ok(JSON.stringify(g).length < 6000);
    A.ok(g.beds.length <= 4);
    A.equal(p.rotos.size, 0);
    for (const q of g.forms) {
      A.ok(M("grotto_drip").formationAlive(p, q), JSON.stringify(q));
      A.ok(q.a >= surface[q.x] + 4);
      A.ok(!s.ruins.some((r) => Math.abs(M("util").wrapDelta((q.x + 0.5) * 16, r.x, p.width)) < 80));
      A.ok(![...s.veins, ...s.heatVeins].some((r) => r.tx === q.x));
      if (q.k === "roots") {
        A.ok(q.depth >= 4 && q.depth <= 8);
        A.ok(["TEMPLATE", "PRAIRIE"].includes(p.biomeMap[q.x]));
      }
      if (q.k === "bubbles") {
        A.equal(p.type, "frozen");
        A.equal(p.tileAt(q.x, q.b), 7);
      }
      if (q.k === "tube") A.equal(p.type, "scorched");
      if (q.k === "fossil") A.equal(p.tileAt(q.x, q.b), 5);
      if (q.k === "fold") {
        A.ok(q.b - q.a >= 5);
        A.equal(Math.abs(q.step), 1);
      }
      if (q.k === "drip") A.ok(M("grotto_drip").dripFrame(p, q, 0)?.wet);
      forms[q.k] = (forms[q.k] || 0) + 1;
    }
  }
  let transfer = false;
  if (keys.length) {
    const f = p.water,
      wet = f.snapshot();
    A.equal(f.active.size, 0);
    for (const k of keys) f.wake(k);
    f.tick();
    while (f.active.size) f.tick();
    A.deepEqual(f.snapshot(), wet, "una cubeta intacta debe estar realmente en equilibrio");
    if (g.lips.length) {
      const q = g.lips[0],
        over = g.beds[0],
        under = g.beds[1];
      const v = (b) => {
        let n = 0;
        for (let j = 0; j < b.n; j++) for (let y = b.y; y <= b.y + 2; y++) n += f.at(y * w + ((b.x + j) % w));
        return n;
      };
      const a = v(over),
        b = v(under);
      A.ok(p.mine(q.x, q.y));
      let n = 0;
      while (f.active.size && ++n < 6000) A.ok(f.tick() <= 48);
      A.ok(n < 6000);
      A.equal(sum(f), wet.mass);
      A.ok(v(over) < a && v(under) > b, JSON.stringify([p.seed, q, a, b, v(over), v(under)]));
      transfer = true;
    }
  }
  return { ms, forms, basins: g?.beds.length || 0, changed: allow < 0 ? 0 : 1, transfer };
}
module.exports = { survey, inspect };
if (require.main === module) {
  const html = fs
      .readFileSync(process.argv[2] || path.join(__dirname, "../index.html"), "utf8")
      .split("var __modules = {};")[1]
      .split("/* ---- src/main.js (arranque)")[0],
    M = Function("var __modules={};" + html + ';return n=>__modules["src/game/"+n+".js"]')(),
    total = +(process.argv[3] || 48),
    G = M("galaxy");
  let bodies = 0,
    pools = 0,
    pairs = 0,
    added = 0,
    wet = 0,
    forms = {},
    times = [],
    seam = 0;
  for (let i = 0; i < total; i++) {
    const seed = i < 7 ? [1186, 1629, 1107, 5, 4, 7, 74][i] : (Math.imul(i, 2654435761) ^ 0x2f7a13b5) >>> 0,
      star = G.makeGalaxy(seed).stars[i > 6 && i % 3 === 2 ? 1 + ((i * 7) % 31) : 0],
      sys = G.chartedSystem(star, "normal");
    for (const b of sys.bodies) {
      const s = survey(M, sys, b, star.id);
      try {
        const a = inspect(M, s);
        times.push(a.ms);
        bodies++;
        pools += a.basins;
        wet += +(a.basins > 0);
        pairs += +a.transfer;
        added += a.changed;
        for (const [k, n] of Object.entries(a.forms)) forms[k] = (forms[k] || 0) + n;
        seam += +(s.planet.grotto?.beds.some((q) => q.x + q.n > s.planet.widthTiles) || false);
      } catch (e) {
        console.error(seed, star.id, b.id, b.name);
        throw e;
      }
    }
  }
  times.sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        systems: total,
        bodies,
        wet,
        pools,
        pairs,
        added,
        seam,
        forms,
        medianMs: times[times.length >> 1],
        p95Ms: times[Math.floor(times.length * 0.95)],
      },
      null,
      2,
    ),
  );
}
