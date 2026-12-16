/** Verificación independiente: volver a cartografiar el aire y medir distancias MÍNIMAS
 * por cada componente (con cilindro); no usar las bandejas ni la máscara del colocador. */
const A = require("node:assert/strict"),
  fs = require("node:fs"),
  { survey } = require("./censo_grutas");
function modules(file) {
  const src = fs
    .readFileSync(file, "utf8")
    .split("var __modules = {};")[1]
    .split("/* ---- src/main.js (arranque)")[0];
  return Function("var __modules={};" + src + ';return n=>__modules["src/game/"+n+".js"]')();
}
function verify(M, p, relief) {
  const w = p.widthTiles,
    h = p.heightTiles,
    N = w * h,
    dist = new Int16Array(N).fill(-2),
    todo = new Int32Array(N),
    done = new Uint8Array(N);
  let air = 0,
    features = 0,
    caves = 0,
    large = 0,
    seam = 0,
    max = 0,
    packed = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (y * 16 > p.crustY[x] && !p.tileAt(x, y)) dist[y * w + x] = -1;
  for (const d of p.ruins || [])
    if (d.kind === "dome")
      for (let dx = -2; dx <= 2; dx++)
        for (let y = d.ty - 4; y < d.ty; y++) dist[y * w + ((d.tx + dx + w) % w)] = -2;
  for (let i = 0; i < N; i++) air += +(dist[i] === -1);
  // Búsqueda multi-origen independiente sobre el aire actual, antes de que el jugador lo toque.
  for (const list of relief.cols)
    for (const q of list) {
      const i = q.y * w + q.x;
      A.equal(dist[i], -1);
      A.ok(M("cave_relief").reliefAlive(p, q));
      if (q.pair) A.ok(M("cave_relief").reliefAlive(p, q, 1));
      dist[i] = 0;
      todo[features++] = i;
    }
  const visit = (k, fn) => {
    const x = k % w;
    fn(k - w);
    fn(k + w);
    fn(x === 0 ? k + w - 1 : k - 1);
    fn(x === w - 1 ? k - w + 1 : k + 1);
  };
  let tail = features;
  for (let i = 0; i < tail; i++) {
    const k = todo[i],
      l = dist[k] + 1;
    visit(k, (n) => {
      if (dist[n] === -1) {
        dist[n] = l;
        todo[tail++] = n;
        max = Math.max(max, l);
      }
    });
  }
  A.equal(tail, air, "quedó aire natural sin formación accesible en su componente");
  A.ok(max <= 7, "más de siete pasos sin relieve");
  A.equal(features, relief.count);
  for (let i = 0; i < N; i++)
    if (dist[i] >= 0 && !done[i]) {
      let hasRoom = false,
        cross = false,
        anchors = 0;
      tail = 1;
      todo[0] = i;
      done[i] = 1;
      caves++;
      for (let z = 0; z < tail; z++) {
        const k = todo[z],
          x = k % w,
          east = x === w - 1 ? k + 1 - w : k + 1;
        if (x === w - 1 && dist[east] >= 0) cross = true;
        if (!hasRoom) hasRoom = [0, w, w * 2, w * 3].every((d) => dist[k + d] >= 0 && dist[east + d] >= 0); // Hueco de 2x4 como mínimo.
        anchors += +(dist[k] === 0);
        visit(k, (n) => {
          if (dist[n] >= 0 && !done[n]) {
            done[n] = 1;
            todo[tail++] = n;
          }
        });
      }
      A.ok(anchors > 0);
      large += +hasRoom;
      seam += +cross;
      packed += +(anchors > 1);
    }
  return {
    caves,
    roomy: large,
    withFormation: caves,
    withSeveral: packed,
    seams: seam,
    air,
    anchors: features,
    maxSteps: max,
  };
}
function sample(M, sys, b, star) {
  const s = survey(M, sys, b, star),
    p = s.planet,
    r = M("cave_relief"),
    src = r.reliefSource(p, null, false);
  p.grotto = M("grotto_field").visitGrotto(s, null, false);
  const tiles = p.tiles.slice(),
    water = JSON.stringify(p.water?.snapshot()),
    lava = JSON.stringify(p.lava?.snapshot());
  const old = p.rng;
  p.rng = () => {
    throw Error("consumo del PRNG");
  };
  const t = performance.now();
  p.relief = r.layRelief(p, src, p.grotto);
  const ms = performance.now() - t;
  p.rng = old;
  A.deepEqual(p.tiles, tiles);
  A.equal(water, JSON.stringify(p.water?.snapshot()));
  A.equal(lava, JSON.stringify(p.lava?.snapshot()));
  A.ok(JSON.stringify(p.relief.stamp).length < 64);
  return { ...verify(M, p, p.relief), ms };
}
module.exports = { modules, verify, sample };
if (require.main === module) {
  const M = modules(process.argv[2] || "index.html"),
    systems = Number(process.argv[3] || 32),
    G = M("galaxy");
  const byType = {},
    total = {},
    times = [];
  for (let i = 0; i < systems; i++) {
    const seed = i < 7 ? [1186, 1629, 1107, 5, 4, 7, 74][i] : (Math.imul(i, 2654435761) ^ 0x2f7a13b5) >>> 0,
      star = G.makeGalaxy(seed).stars[i > 6 && i % 3 === 2 ? 1 + ((i * 7) % 31) : 0],
      sys = G.chartedSystem(star, "normal");
    for (const b of sys.bodies) {
      try {
        const { ms, ...stats } = sample(M, sys, b, star.id);
        times.push(ms);
        for (const o of [total, (byType[b.type] ||= {})]) {
          o.bodies = 1 + (o.bodies || 0);
          for (const [k, v] of Object.entries(stats))
            o[k] = k === "maxSteps" ? Math.max(o[k] || 0, v) : v + (o[k] || 0);
        }
      } catch (err) {
        console.error(seed, star.id, b.id, b.name);
        throw err;
      }
    }
  }
  times.sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        systems,
        total,
        byType,
        medianMs: times[times.length >> 1],
        p95Ms: times[Math.floor(times.length * 0.95)],
      },
      null,
      2,
    ),
  );
}
