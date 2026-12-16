/** Contratos del Atlas contra los módulos del XDC, sin versiones duplicadas del generador. */
const A = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
module.exports = ({ game, check, frames, tap, press, release, waitFor }) => {
  const src = fs
    .readFileSync(path.join(__dirname, "../index.html"), "utf8")
    .split("var __modules = {};")[1]
    .split("/* ---- src/main.js (arranque)")[0];
  const modules = Function("var __modules={};" + src + ";return __modules")();
  const mod = (name) => modules["src/game/" + name + ".js"];
  const { makeSystem } = mod("starsystem"),
    { solarBand, surfaceProfile } = mod("orbital_climate"),
    { Planet } = mod("world");
  check("franja: distancias, tres zonas, lunas estériles e inicio variable (2048 semillas)", () => {
    const starts = new Set();
    let irregular = 0;
    for (let seed = 0; seed < 2048; seed++) {
      const s = makeSystem(seed),
        p = s.bodies.filter((b) => !b.parent),
        band = s.band;
      A.equal(p[0].zone, "hot");
      A.equal(p.at(-1).zone, "cold");
      A.ok(p.some((b) => b.zone === "mild"));
      A.equal(s.porId[s.inicio].kind, "planeta");
      starts.add(s.porId[s.inicio].zone);
      p.forEach((b, i) => {
        A.equal(b.type, b.dist < band.inner ? "scorched" : b.dist > band.outer ? "frozen" : "garden");
        if (i) A.ok(p[i - 1].temperatureC >= b.temperatureC);
        if (i > 0 && i < p.length - 1 && b.type !== "garden") irregular++;
        for (const id of b.moons) {
          const m = s.porId[id];
          A.equal(m.zone, b.zone);
          A.notEqual(m.type, "garden");
          A.ok(m.temperatureC < b.temperatureC);
        }
      });
    }
    A.equal(starts.size, 3);
    A.ok(irregular > 500);
    const d = [0, 18, 72, 100].map((dist) => ({ dist })),
      band = solarBand(d);
    A.equal(band.outer, 72);
    A.equal(band.inner, 100 / 3);
  });
  check(
    "suelo real: franjas terrestres jugables, flora prohibida en todo yermo y luna, perfiles reproducibles",
    () => {
      const s = makeSystem(123456789);
      for (const b of s.bodies) {
        const p = new Planet({ ...b }),
          profile = surfaceProfile(b.type, b.seed);
        A.deepEqual(
          p.biomeMap,
          Array.from({ length: p.widthTiles }, (_, x) => profile(x, p.widthTiles)),
        );
        if (b.type === "garden") {
          A.ok(new Set(p.biomeMap).size >= 3);
          A.ok(p.trees.length > 0 && p.plants.length > 0);
        } else {
          A.equal(p.trees.length + p.plants.length, 0);
          for (let x = 0; x < p.widthTiles; x++) {
            A.equal(p.plantar(x), null);
            A.ok(![1, 2].includes(p.tileAt(x, p.heightMap[x])));
          }
        }
      }
    },
  );
  check("gravedad: marcha física, altura y duración de salto, jet y consumo en tres tamaños", () => {
    const { Player } = mod("player"),
      { surfaceGravity } = mod("orbital_climate");
    const sample = (width) => {
      const p = new Planet({ widthTiles: width, type: "regolith", seed: 42 }),
        row = 154,
        y = row * 16;
      // Pista horizontal idéntica para aislar gravedad de pendiente, medida con el integrador real.
      for (let tx = 0; tx < width; tx++) {
        p.heightMap[tx] = row;
        p.surfaceY[tx] = y;
        for (let ty = row - 16; ty <= row; ty++) p.setTile(tx, ty, ty === row ? 3 : 0);
      }
      const e = new Player(p, 600, y);
      e.putOnSurface(600);
      for (let i = 0; i < 180; i++) e.stride(1 / 60, 1, false, 0);
      const walk = e.vx;
      e.putOnSurface(600);
      let min = y,
        air = 0;
      for (let i = 0; i < 300; i++) {
        e.stride(1 / 60, 0, i === 0, 0);
        min = Math.min(min, e.y);
        if (!e.onGround) air++;
        else if (air) break;
      }
      for (let i = 0; i < 20; i++) e.stride(1 / 60, 0, false, 1);
      return { walk, jump: y - min, air, jet: y - e.y, fuel: e.jetFuel };
    };
    const small = sample(128),
      mid = sample(320),
      big = sample(704);
    A.ok(Math.abs(small.walk / mid.walk - 0.8) < 1e-6 && Math.abs(big.walk / mid.walk - 1.2) < 1e-6);
    for (const k of ["jump", "air", "jet"]) A.ok(small[k] > mid[k] && mid[k] > big[k], k);
    A.equal(small.fuel, big.fuel);
    A.ok(small.fuel < 100);
    for (let w = 129; w <= 704; w++) {
      A.ok(surfaceGravity(w).accel > surfaceGravity(w - 1).accel);
    }
  });
  check("ficha: cada porcentaje deriva del terreno y consultarlo no genera ni visita el mundo", () => {
    const { surveyRows } = mod("atlas_chart");
    const sys = makeSystem(424242);
    for (const b of sys.bodies) {
      const p = new Planet({ ...b }),
        rows = surveyRows(b);
      A.equal(
        rows.reduce((n, e) => n + e[1], 0),
        p.widthTiles,
      );
      for (const [id, n] of rows) A.equal(p.biomeMap.filter((v) => v === id).length, n);
    }
    const s = game.play;
    game.startGame();
    s.ship.arrive(s.player);
    s.abrirMapa();
    const before = JSON.stringify(s.captureState());
    tap("f");
    A.ok(s.survey);
    tap("escape");
    A.equal(s.survey, null);
    A.ok(s.mapaAbierto);
    A.equal(s.viaje, null);
    const old = JSON.parse(before);
    A.equal(s.ship.fuel, old.ship.fuel);
    A.equal(s.cuerpo.id, old.cuerpo);
  });
  check("mando: eje con zona muerta, prioridad estándar, pérdida, reconexión y API denegada", () => {
    const { PadSampler, menuAxis } = mod("standard_pad"),
      sam = new PadSampler(),
      old = navigator.getGamepads;
    const gp = {
        index: 1,
        id: "std",
        connected: true,
        mapping: "standard",
        axes: [0.12, -0.18, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      },
      previous = [];
    try {
      navigator.getGamepads = () => [{ ...gp, index: 0, id: "other", mapping: "" }, gp];
      A.equal(sam.take(previous).index, 1);
      A.equal(sam.mode, "keys");
      A.equal(menuAxis(gp), "");
      gp.axes[1] = 0.85;
      A.equal(menuAxis(sam.take(previous)), "down");
      A.equal(sam.mode, "pad");
      navigator.getGamepads = () => [];
      A.equal(sam.take(previous), null);
      A.equal(sam.lost, true);
      gp.buttons[0].pressed = true;
      navigator.getGamepads = () => [gp];
      A.equal(sam.take(previous).buttons[0].pressed, false);
      gp.buttons[0].pressed = false;
      sam.take(previous);
      gp.buttons[0].pressed = true;
      A.equal(sam.take(previous).buttons[0].pressed, true);
      navigator.getGamepads = () => {
        throw Error("API denied");
      };
      A.equal(sam.take(previous), null);
      A.equal(sam.denied, true);
    } finally {
      navigator.getGamepads = old;
    }
  });
  check("mando: plantar desde el foco del saco; suelo estéril no gasta semillas", () => {
    game.state.seed = 123456789;
    game.startGame();
    const s = game.play;
    const open = (type) => {
      s.cargarCuerpo(
        s.sistema.bodies.find((b) => b.type === type),
        false,
      );
      s.invOpen = true;
      s.invIndex = 1;
    };
    s.inventario.add("stone", 1);
    s.inventario.add("seeds", 2);
    const input = { nav: "", confirmPressed: () => true, clicked: () => false };
    const usePlant=()=>{s.pack.area='actions';s.pack.action=mod('pack_ops').packActions(s).indexOf('plant');s.updateInventory(input);};
    open("scorched");
    s.updateInventory(input);A.ok(s.pack.pending);A.equal(s.inventario.count("seeds"),2);mod("pack_ops").packBack(s);
    usePlant();
    A.equal(s.inventario.count("seeds"), 2);
    open("garden");
    const p = s.planet;
    let tx = p.biomeMap.findIndex(
      (b, x) => b === "TEMPLATE" && p.tileAt(x, p.heightMap[x]) === 1 && !p.treesInColumn(x).length,
    );
    A.ok(tx >= 0);
    s.player.placeOnSurface(tx);
    usePlant();
    A.equal(s.inventario.count("seeds"), 1);
    A.ok(p.treesInColumn(tx).some((t) => t.plantado));
    s.invOpen = false;
  });
};
