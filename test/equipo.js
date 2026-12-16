/** Contratos del mismo código que corre en el XDC, no un simulador de prueba alternativo. */
const A = require("node:assert/strict");
module.exports = ({ game, check }) => {
  const fs = require("node:fs"),
    path = require("node:path"),
    src = fs
      .readFileSync(path.join(__dirname, "../index.html"), "utf8")
      .split("var __modules = {};")[1]
      .split("/* ---- src/main.js (arranque)")[0];
  const mods = Function("var __modules={};" + src + ";return __modules")(),
    { ScrewUnit, FieldCombat, placePost, firstWall } = mods["src/game/field_combat.js"];
  const fresh = () => {
    let u = new ScrewUnit();
    u.toggle();
    u.waitRelease = false;
    return u;
  };
  check(
    "Screw-It-All: sin puntero se pica delante, bajo los pies y hasta tres alturas arriba, con la diagonal limitada a dos tiles",
    () => {
      const mining = mods["src/game/mining.js"],
        { Planet, STONE, AIR, TILE } = mods["src/game/world.js"],
        p = new Planet({ seed: 4242, kind: "planeta", type: "normal", tamano: "mediano", widthTiles: 128, zone: "temperate" }),
        px = p.spawnX,
        py = p.heightMap[Math.floor(px / TILE)] + TILE * 2;
      // Suelo delante y arriba: nada de lo que hay a la altura del pecho.
      const limpia = (x, y) => {
        const tx = Math.floor(x / TILE),
          ty = Math.floor(y / TILE);
        if (ty >= 0 && ty < p.heightTiles) p.setTile(tx, ty, AIR);
      };
      for (let dy = -6; dy <= 3; dy++) for (let dx = -3; dx <= 4; dx++) limpia(px + dx * TILE, py + dy * TILE);
      // Un solo bloque macizo justo sobre la cabeza, a un tile del jugador.
      const tx = Math.floor(px / TILE),
        ty = Math.floor((py - 30) / TILE);
      p.setTile(tx, ty, STONE);
      const hit = mining.pickTile(p, px, py, 1);
      A.ok(hit, "no pica hacia arriba");
      A.deepEqual([hit.tx, hit.ty], [tx, ty]);
      // Y en la escalera de la esquina: delante y por encima de la cabeza.
      p.setTile(tx, ty, AIR);
      const sx = Math.floor((px + 14) / TILE),
        sy = Math.floor((py - 44) / TILE);
      p.setTile(sx, sy, STONE);
      const up = mining.pickTile(p, px, py, 1);
      A.ok(up, "no pica la escalera de la esquina");
      A.deepEqual([up.tx, up.ty], [sx, sy]);
      // Extremo vertical: tres alturas desde la cabeza; la cuarta queda fuera.
      p.setTile(sx, sy, AIR);
      const above3 = Math.floor((py - 62) / TILE);
      p.setTile(Math.floor(px / TILE), above3, STONE);
      A.equal(mining.pickTile(p, px, py, 1)?.ty, above3);
      p.setTile(Math.floor(px / TILE), above3, AIR);
      const above4 = Math.floor((py - 78) / TILE);
      p.setTile(Math.floor(px / TILE), above4, STONE);
      A.equal(mining.pickTile(p, px, py, 1), null);
      // Tres alturas verticales; diagonal con máximo de dos tiles hacia delante.
      const baseX = Math.floor(px / TILE), headY = Math.floor((py - 30) / TILE);
      A.ok(mining.tileAlAlcance(p, px, py, baseX, above3, 1));
      A.ok(!mining.tileAlAlcance(p, px, py, baseX, above4, 1));
      A.ok(mining.tileAlAlcance(p, px, py, baseX + 2, headY - 2, 1));
      A.ok(!mining.tileAlAlcance(p, px, py, baseX + 3, headY - 2, 1));
      A.ok(!mining.tileAlAlcance(p, px, py, baseX - 2, headY - 2, 1));
      // Hacia abajo: dos filas debajo de la referencia, también en diagonal;
      // la tercera fila queda fuera, mientras lateral y altura siguen igual.
      const baseY = Math.floor(py / TILE);
      A.ok(mining.tileAlAlcance(p, px, py, baseX, baseY + 2, 1));
      A.ok(!mining.tileAlAlcance(p, px, py, baseX, baseY + 3, 1));
      A.ok(mining.tileAlAlcance(p, px, py, baseX + 1, baseY + 2, 1));
      A.ok(!mining.tileAlAlcance(p, px, py, baseX + 1, baseY + 3, 1));
      A.ok(mining.tileAlAlcance(p, px, py, baseX + 3, baseY, 1));
    },
  );
  check("Screw-It-All: desde frío, ocho disparos; noveno no antes de dos segundos de simulación", () => {
    const u = fresh();
    let n = 0;
    for (let i = 0; i < 200 && !u.lock; i++) {
      if (u.step(1 / 60, true)) n++;
    }
    A.equal(n, 8);
    A.equal(u.lock, 2);
    A.equal(u.bars, 8);
    for (let i = 0; i < 119; i++) A.equal(u.step(1 / 60, true), false);
    A.ok(u.lock > 0);
    A.equal(u.step(1 / 60, true), true);
    A.equal(u.heat, 1);
  });
  check(
    "Screw-It-All: espaciar tiros disipa calor; conmutar no lo borra; carga acotada e independiente",
    () => {
      const u = fresh();
      for (let i = 0; i < 30; i++) u.step(1 / 60, true);
      const hot = u.heat;
      u.step(0.31, false);
      A.ok(u.heat > 0 && u.heat < hot);
      const saved = u.save();
      u.toggle();
      A.equal(u.heat, saved.heat);
      A.equal(u.mode, "broca");
      A.deepEqual(new ScrewUnit(saved).save(), saved);
      const lock = new ScrewUnit({ heat: 7, lock: 8, mode: "fuego" });
      A.equal(lock.lock, 2);
      A.equal(lock.heat, 8);
      lock.toggle();
      A.equal(lock.lock, 2);
      A.equal(new ScrewUnit().mode, "broca");
      A.equal(new ScrewUnit({ heat: -4, mode: "?" }).heat, 0);
    },
  );
  check("Equipo: colisión barrida de roca y costura; un impacto no puede atravesar la primera celda", () => {
    const p = { width: 128, tileAt: (x, y) => (((x % 8) + 8) % 8 === 0 && y === 1 ? 1 : 0) };
    A.equal(firstWall(p, 121, 21, 28, 0), 0.25);
    A.equal(firstWall(p, 20, 21, -8, 0), 0.5);
    A.equal(firstWall(p, 10, 21, 4, 0), 0);
    A.equal(firstWall(p, 102, 1, 20, 0), Infinity);
    A.equal(firstWall(p, 16, 32, -1, -1), 0);
    const e = { x: 60, y: 42, w: 16, h: 48, takeHit: () => A.fail("el disparo propio alcanzó a EVA") };
    const post = {
      p,
      x: 22,
      y: 22,
      state: "patrulla",
      update() {},
      hit: () => A.fail("alcanzó a través de la pared"),
    };
    const f = new FieldCombat(p, post);
    f.add(121, 22, 300, 0);
    f.step(0.14, { player: e, ship: { free: true } });
    A.equal(f.bolts.length, 0);
    A.equal(f.sparks.length, 1);
    A.equal(f.sparks[0].x, 0);
  });
  check(
    "Equipo: la punta real del recorte genera el tiro y el icono comparte la geometría en ambos lados",
    () => {
      const t = mods["src/game/tool.js"],
        u = fresh(),
        gr = { x: 21.6, y: 39.2 };
      for (const a of [-Math.PI / 2, -0.35, 0, 0.42, Math.PI / 2]) {
        u.angle = a;
        const m = t.toolFrame("fuego", 0, a);
        for (const f of [-1, 1]) {
          const p = t.puntaHerramienta(gr, f, 0, u);
          A.equal(p.x, Math.round(gr.x) + f * (m.tip[0] - m.ox));
          A.equal(p.y, Math.round(gr.y) + m.tip[1] - m.oy);
        }
      }
      A.equal(t.toolIcon(u), t.toolIcon(u));
      const old = t.toolIcon(u);
      u.toggle();
      A.notEqual(t.toolIcon(u), old);
    },
  );
  check("Puestos: bioma y rampa limitan el emplazamiento determinista; no se modifica terreno alguno", () => {
    const s = game.play;
    game.state.seed = 123456789;
    game.startGame();
    const { wrapDelta } = mods["src/game/util.js"];
    for (const b of s.sistema.bodies) {
      s.cargarCuerpo(b, false);
      const p = s.planet,
        allowed = b.kind === "planeta" && ["scorched", "frozen"].includes(b.type);
      A.equal(!!s.post, allowed);
      if (!allowed) continue;
      const tiles = p.tiles.slice();
      const q = placePost(b, p, s.ship.doorFoot);
      A.equal(q.base, s.post.base);
      A.ok(Math.abs(wrapDelta(q.base, s.ship.doorFoot, p.width)) >= 44 * 16);
      A.deepEqual(tiles, p.tiles);
    }
  });
  check(
    "Puestos: diez impactos desactivan, sin abono directo a la mochila; sólo se rearma a pie ante el puesto de esa ranura",
    () => {
      const s = game.play;
      s.cargarCuerpo(
        s.sistema.bodies.find((b) => b.type === "frozen"),
        false,
      );
      const q = s.post;
      const bag = s.inventario.total();
      for (const [old, points] of [[1,3],[2,6],[3,30]]) {
        q.load({v:1,off:false,hp:old}); A.equal(q.hp,points);
        q.load(q.save()); A.equal(q.hp,points);
      }
      A.deepEqual(Array.from({length:11},()=>q.hit()), [...Array(9).fill(false),true,false]);
      A.equal(q.save().off, true);
      A.equal(s.inventario.total(), bag);
      s.player.putOnSurface(q.base);
      A.ok(q.atPost(s.ship, s.player));
      A.equal(q.atPost({ free: false }, s.player), false);
      q.reset();
      A.equal(q.hp, 30);
      A.equal(q.save().off, false);
      game.startGame();
    },
  );
};
/** 1.6.0 · Cargador del taller: el techo de disparos es un dato, no ocho escrito a mano. */
module.exports.charger = ({ game, check }) => {
  const fs = require("node:fs"),
    path = require("node:path"),
    src = fs
      .readFileSync(path.join(__dirname, "../index.html"), "utf8")
      .split("var __modules = {};")[1]
      .split("/* ---- src/main.js (arranque)")[0];
  const mods = Function("var __modules={};" + src + ";return __modules")(),
    { ScrewUnit, shotLimit } = mods["src/game/field_combat.js"],
    { BRANCHES, BRANCH_NAMES, shotLimit: suitLimit, upgradeQuote, workshopRecord } =
      mods["src/game/eva_upgrades.js"];
  const fresh = (cap) => {
    const u = new ScrewUnit(null, cap);
    u.toggle();
    u.waitRelease = false;
    return u;
  };
  const volley = (u) => {
    let n = 0;
    for (let i = 0; i < 400 && !u.lock; i++) if (u.step(1 / 60, true)) n++;
    return n;
  };
  check("Cargador: sigue siendo la sexta rama y el techo de serie sigue en ocho disparos", () => {
    A.equal(BRANCHES.length, 7);
    A.equal(BRANCHES[5], "charger");
    A.equal(BRANCH_NAMES[5], "evaCharger");
    A.equal(BRANCHES[6], "mine");
    A.equal(shotLimit(undefined), 8);
    A.equal(suitLimit(workshopRecord(null).levels), 8);
    A.equal(volley(fresh()), 8);
    A.equal(fresh().cap, 8);
  });
  check("Cargador: cada nivel suma dos disparos y se agota igual; el noveno sigue esperando el bloqueo", () => {
    for (const [n, cap] of [[1, 10], [2, 12], [3, 14]]) {
      A.equal(suitLimit({ charger: n }), cap);
      const u = fresh(cap);
      A.equal(u.cap, cap);
      A.equal(volley(u), cap);
      A.equal(u.lock, 2);
      A.equal(u.heat, cap);
      A.equal(u.bars, cap);
      // El bloqueo agota la cuenta atrás de dos segundos aunque el techo sea mayor.
      for (let i = 0; i < 119; i++) A.equal(u.step(1 / 60, true), false);
      A.equal(u.step(1 / 60, true), true);
      A.equal(u.heat, 1);
      A.equal(shotLimit(cap), cap);
    }
  });
  check("Cargador: instalarlo sube el techo sin curar el calor ya acumulado ni tocar el resto del traje", () => {
    const u = fresh();
    u.step(0.4, true);
    const hot = u.heat;
    A.ok(hot > 0 && hot < 8);
    const saved = u.save();
    A.deepEqual(new ScrewUnit(saved, 8).save(), saved);
    // Con techo 14 y calor 2, el dibujo sigue leyendo dos bandas: tibio, no bloqueado.
    A.equal(u.fit(14), 14);
    A.equal(u.heat, hot);
    A.ok(u.appearance < 8 && u.appearance > 0);
    A.ok(!u.lock);
    // Un guardado con el techo viejo no puede traer calor por encima del techo nuevo.
    A.equal(new ScrewUnit({ heat: 14 }, 8).heat, 8);
    A.equal(new ScrewUnit({ heat: 14 }, 8).lock, 2);
    // Los otros destinos del taller no cambian por tener una rama más.
    const w = workshopRecord({ v: 3, levels: { health: 2, charger: 1 }, credits: 9 });
    A.equal(w.levels.health, 2);
    A.equal(upgradeQuote(w, "charger").to, 12);
    A.equal(upgradeQuote(w, "charger").price, 6);
    A.equal(upgradeQuote(w, "health").to, 160);
    // La herramienta dibuja tres bandas sobre ocho unidades, no sobre el techo del cargador.
    const big = fresh(14);
    A.equal(big.appearance, 0);
    for (let i = 0; i < 7; i++) big.step(1 / 60, true);
    A.ok(big.appearance > 0 && big.appearance < 8);
  });
};
