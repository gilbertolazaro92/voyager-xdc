/** Pruebas del contenedor real que usa el juego; no un segundo modelo de inventario. */
const A = require("node:assert/strict");
module.exports = ({ game, check }) => {
  const Inv = game.play.inventario.constructor;
  const fs = require("node:fs"),
    path = require("node:path"),
    src = fs
      .readFileSync(path.join(__dirname, "../index.html"), "utf8")
      .split("var __modules = {};")[1]
      .split("/* ---- src/main.js (arranque)")[0],
    mods = Function("var __modules={};" + src + ";return __modules")(),
    { cargoLink, executeCargo } = mods["src/game/cargo.js"],
    { tileEnPunto } = mods["src/game/mining.js"];
  check(
    "saco: unir sólo lo que cabe, separar, intercambiar y rechazar índices o cantidades inválidos",
    () => {
      const v = new Inv({ slots: ["wood:63", "wood:17", null, "stone:2"] });
      A.equal(v.move(1, 0, 17), 1);
      A.equal(v.slots[1].n, 16);
      A.equal(v.move(1, 2, 8), 8);
      A.equal(v.move(1, 3, 1), 0);
      A.equal(v.move(1, 3, 8), 8);
      A.equal(v.slots[1].id, "stone");
      const json = v.toJSON();
      for (const args of [
        [0, 0, 8],
        [-1, 0, 1],
        [0, 16, 1],
        [2, 3, 0],
        [2, 3, 1.3],
        [0, 1, NaN],
      ])
        A.equal(v.move(...args), 0);
      A.deepEqual(v.toJSON(), json);
      A.deepEqual(new Inv(json).toJSON(), json);
      A.equal(v.count("wood"), 80);
    },
  );
  check("saco: 2.048 operaciones conservan cada material, sus límites y las posiciones al guardar", () => {
    const v = new Inv({ wood: 130, crystal: 17, stone: 68 });
    let rng = 22344;
    const roll = (n) => (
      (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0), Math.floor((rng / 4294967296) * n)
    );
    for (let j = 0; j < 2048; j++) {
      let src = roll(16),
        dst = roll(16),
        n = v.slots[src]?.n || 1;
      v.move(src, dst, [1, Math.ceil(n / 2), n][roll(3)]);
      A.deepEqual([v.count("wood"), v.count("crystal"), v.count("stone")], [130, 17, 68]);
      A.ok(v.slots.every((q) => !q || (Number.isInteger(q.n) && q.n > 0 && q.n <= 64)));
    }
    A.deepEqual(new Inv(v.toJSON()).toJSON(), v.toJSON());
  });
  check(
    "favoritos: ordenar compacta por categoría y nombre, sin usar el hueco ni las unidades marcadas",
    () => {
      const v = new Inv({
        slots: [
          "stone:64",
          null,
          "crystal:3",
          "stone:4",
          "dirt:1",
          "stone:17",
          "wood:60",
          "wood:10",
          "fuel:9",
        ],
      });
      v.favorite(3);
      const kept = v.slots[3];
      v.organize("en");
      A.equal(v.slots[3], kept);
      A.equal(kept.n, 4);
      A.deepEqual(v.toJSON().slots.slice(0, 9), [
        "dirt:1",
        "wood:64",
        "wood:6",
        "stone:4",
        "crystal:3",
        "stone:64",
        "stone:17",
        "fuel:9",
        null,
      ]);
      v.organize("es");
      A.deepEqual(v.toJSON().slots.slice(0, 5), ["wood:64", "wood:6", "dirt:1", "stone:4", "crystal:3"]);
      A.equal(v.count("stone"), 85);
      const saved = v.toJSON();
      A.deepEqual(new Inv(saved).toJSON(), saved);
      v.organize("es");
      A.deepEqual(v.toJSON(), saved);
    },
  );
  check("favoritos: marca por pila; intercambio, división, fusión y lectura de partidas sin marcas", () => {
    const v = new Inv({ slots: ["seeds:9", "dirt:30", "seeds:2"] });
    A.equal(v.favorite(9), false);
    A.ok(v.favorite(0));
    v.move(0, 1, 9);
    A.ok(!v.slots[0].fav && v.slots[1].fav && !v.slots[2].fav);
    v.move(1, 12, 5);
    v.move(12, 2, 5);
    A.deepEqual(v.toJSON().favorites, [1, 2]);
    A.equal(v.slots[2].n, 7);
    A.equal(v.favorite(2), false);
    A.ok(!v.slots[2].fav);
    v.load({ v: 2, slots: ["wood:8"] });
    A.deepEqual(v.toJSON().favorites, []);
  });
  check("bodega: 32×64, límite parcial, hueco exacto y nada perdido cuando el destino está lleno", () => {
    const eva = new Inv({ slots: ["stone:40", "stone:9"] }),
      hold = new Inv(null, 32);
    A.equal(hold.add("wood", 1984), 1984);
    A.equal(hold.add("stone", 52), 52);
    A.equal(hold.slots.length, 32);
    A.equal(eva.transferAt(0, hold, 40), 12);
    A.deepEqual(eva.toJSON().slots.slice(0, 2), ["stone:28", "stone:9"]);
    A.equal(hold.slots[31].n, 64);
    A.equal(hold.total(), 2048);
    A.equal(eva.transferAt(0, hold, 28), 0);
    A.equal(eva.transferAt(0, eva, 1), 0);
    A.equal(eva.transferAt(0, hold, -1), 0);
    A.equal(new Inv(hold.toJSON(), 32).total(), 2048);
  });
  check(
    "bodega: permutar transferencias, marcado, movimiento y orden conserva los totales tras 4.096 operaciones",
    () => {
      const v = new Inv({ wood: 97, stone: 142, crystal: 7 }),
        c = new Inv({ wood: 112, stone: 17, seeds: 88 }, 32);
      let seed = 94819;
      const roll = (n) => (
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), Math.floor((seed / 4294967296) * n)
      );
      for (let i = 0; i < 4096; i++) {
        let [a, b] = roll(2) ? [c, v] : [v, c];
        let x = roll(a.size),
          y = roll(a.size),
          n = 1 + roll(64);
        switch (roll(6)) {
          case 0:
            a.favorite(x);
            break;
          case 1:
            a.organize("es");
            break;
          case 2:
            a.move(x, y, n);
            break;
          default:
            a.transferAt(x, b, n);
        }
        A.deepEqual(
          ["wood", "stone", "crystal", "seeds"].map((k) => a.count(k) + b.count(k)),
          [209, 159, 7, 88],
        );
        for (const inv of [a, b])
          A.ok(inv.slots.every((q) => !q || (Number.isInteger(q.n) && q.n > 0 && q.n <= 64)));
      }
    },
  );
  check(
    "coincidencias: parcial con ambos extremos protegidos, sin incluir tipos nuevos ni vaciar la mochila",
    () => {
      game.startGame();
      const s = game.play;
      s.inventario.load({ slots: ["stone:40", "stone:20", "wood:9", "crystal:15"], favorites: [1] });
      A.equal(executeCargo(s, "match").why, "noMatch");
      s.bodega.load({ slots: ["wood:1", "stone:52", ...Array(30).fill("fiber:64")], favorites: [0] });
      const o = executeCargo(s, "match");
      A.equal(o.n, 12);
      A.equal(o.asked, 49);
      A.deepEqual(s.inventario.toJSON().slots.slice(0, 4), ["stone:28", "stone:20", "wood:9", "crystal:15"]);
      A.deepEqual(s.bodega.toJSON().slots.slice(0, 2), ["wood:1", "stone:64"]);
      A.equal(executeCargo(s, "match").why, "full");
      A.equal(executeCargo(s, "send", 1, 1).why, "favorite");
      s.bodega.slots[31] = null;
      A.equal(executeCargo(s, "match").n, 37 - 9); // el hueco se ocupa con la piedra antes que la madera
      A.equal(s.bodega.slots[31].id, "stone");
      A.deepEqual(s.inventario.toJSON().favorites, [1]);
    },
  );
  check("carga: ninguna recogida se redirige a la nave, aunque EVA esté junto a la rampa", () => {
    game.startGame();
    const s = game.play,
      inv = s.inventario,
      c = s.bodega,
      player = s.player,
      p = s.planet;
    let col = Math.floor(player.x / 16),
      row = p.heightMap[col],
      target = tileEnPunto(p, (col + 0.5) * 16, (row + 0.5) * 16);
    A.ok(target && cargoLink(s).deposit);
    const before = p.tileAt(col, row);
    A.ok(before);
    inv.add("wood", 1024);
    A.equal(s.romperTile(target, player), false);
    A.equal(p.tileAt(col, row), before);
    A.equal(c.total(), 0);
    inv.removeAt(15, "wood", 64);
    A.ok(s.romperTile(target, player));
    A.equal(inv.count(target.item), 1);
    A.equal(c.total(), 0);
  });
  check("carga: permiso de envío por línea recta y coordenada envuelta, fuera, pasarela y vuelo", () => {
    const s = game.play;
    const width = s.planet.width;
    let x = s.ship.x;
    s.ship.x = (x + 4 - s.ship.doorFoot + width) % width;
    const toe = s.ship.doorFoot,
      tY = s.ship.doorFootY;
    A.ok(Math.abs(toe - 4) < 0.001);
    s.inventario.load({ slots: ["stone:60"] });
    s.bodega.load({ slots: ["stone:1"] });
    for (const [dx, dy, ok] of [
      [9, 0, true],
      [10, 0, true],
      [11, 0, false],
      [-10, 0, true],
      [-10.001, 0, false],
      [0, 10, true],
      [0, 10.001, false],
      [6, 8, true],
      [6, 8.01, false],
      [8, 8, false],
      [0, -11, false],
    ]) {
      s.player.x = (toe + dx * 16 + width) % width;
      s.player.y = tY + dy * 16;
      A.equal(cargoLink(s).deposit, ok);
      A.equal(executeCargo(s, "send", 0, 1).n, ok ? 1 : 0);
      A.equal(executeCargo(s, "withdraw", 0, 1).n, 0);
    }
    for (const phase of ["approach", "boarding", "closing", "opening", "disembark"]) {
      s.ship.phase = phase;
      A.equal(cargoLink(s).deposit, false);
      A.equal(cargoLink(s).withdraw, false);
    }
    for (const phase of ["ready", "flight", "landed"]) {
      s.ship.phase = phase;
      A.equal(cargoLink(s).withdraw, true);
      A.equal(executeCargo(s, "withdraw", 0, 1).n, 1);
    }
    game.startGame();
  });
  check(
    "ranuras: bodega en órbita, de vuelta y al cargar; ni favoritos ni mercancía se heredan en partida nueva",
    () => {
      game.startGame();
      const s = game.play,
        c = s.bodega;
      const from = s.cuerpo,
        there = s.sistema.bodies.find((b) => b.id !== from.id);
      s.inventario.load({ slots: ["seeds:5"], favorites: [0] });
      c.slots[30] = { id: "stone", n: 61, fav: true };
      const expected = c.toJSON();
      s.cargarCuerpo(there, true);
      A.equal(c, s.ship.cargo);
      A.deepEqual(s.captureState().cargo, expected);
      const save = s.captureState();
      s.cargarCuerpo(from, true);
      A.equal(c, s.bodega);
      A.deepEqual(s.ship.cargo.toJSON(), expected);
      game.startGame(save);
      A.deepEqual(s.bodega.toJSON(), expected);
      A.ok(s.inventario.slots[0].fav);
      A.equal(s.cuerpo.id, there.id);
      game.startGame();
      A.equal(s.bodega.total(), 0);
      A.equal(s.inventario.total(), 0);
      delete save.cargo;
      game.startGame(save);
      A.equal(s.bodega.total(), 0);
    },
  );
};
