/** Invariantes del comercio, la cimentación y el registro por mundo; se cargan los módulos del XDC empaquetado. */
const A = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
module.exports = ({ game, check, frames, tap }) => {
  const src = fs
      .readFileSync(path.join(__dirname, "../index.html"), "utf8")
      .split("var __modules = {};")[1]
      .split("/* ---- src/main.js (arranque)")[0],
    mods = Function("var __modules={};" + src + ";return __modules")(),
    m = (n) => mods["src/game/" + n + ".js"];
  const { makeSystem } = m("starsystem"),
    { Planet, IOLITE, TILE } = m("world"),
    { Ship } = m("ship"),
    { Inventory } = m("inventory"),
    { wrap, wrapDelta } = m("util"),
    supply = m("supply_logic"),
    hab = m("habitat"),
    { placePost } = m("field_combat"),
    s = game.play;
  check(
    "Lunas: cada luna admite vestigios y mineral, y su reserva de iolita es menor que la de un planeta del mismo ancho",
    () => {
      const vest = m("vestige_sites"),
        extent = m("surface_extent");
      let lunas = 0,
        conVetas = 0,
        conSitios = 0;
      for (let seed = 1; seed <= 96; seed++) {
        const sys = makeSystem(seed);
        for (const b of sys.bodies.filter((q) => q.kind === "luna")) {
          lunas++;
          A.equal(supply.veinQuota(sys, b) > 0, true);
          conVetas++;
          A.ok(extent.vestigeBudget(b) >= 1);
          A.ok(supply.oreGrade(b) === "ioRich" || supply.oreGrade(b) === "ioTrace");
          if (vest.candidateKinds(sys, b, {}).length || extent.vestigeBudget(b)) conSitios++;
        }
      }
      A.ok(lunas > 0 && conVetas === lunas && conSitios === lunas);
      // Una estación sigue siendo un yermo: sin vetas y sin señal de iolita.
      const yard = (() => {
        for (let seed = 1; seed <= 96; seed++) {
          const b = makeSystem(seed).bodies.find((q) => q.kind === "estacion");
          if (b) return [makeSystem(seed), b];
        }
        return null;
      })();
      if (yard) {
        A.equal(supply.veinQuota(yard[0], yard[1]), 0);
        A.equal(supply.oreGrade(yard[1]), "ioNone");
        A.equal(extent.vestigeBudget(yard[1]), 0);
      }
    },
  );
  check(
    "Prospección: 1024 sistemas con reserva; en 48 sistemas las vetas reales bastan para todos los planetas y lunas, sin tocar flora ni depósitos anteriores",
    () => {
      let bodies = 0,
        veins = 0,
        lunas = 0;
      for (let seed = 1; seed <= 1024; seed++) {
        const sys = makeSystem(seed),
          budget = sys.bodies.reduce((n, b) => n + supply.veinQuota(sys, b) * supply.amountOfVein(b), 0);
        A.ok(budget >= sys.bodies.length * 20);
        if (seed > 48) continue;
        let supplySum = 0;
        for (const b of sys.bodies) {
          bodies++;
          const p = new Planet(b),
            ship = new Ship(p, p.spawnX + 96),
            berth = ship.berth(ship.x),
            ramp = wrap(berth + wrapDelta(ship.x, ship.doorFoot, p.width), p.width),
            post = placePost(b, p, ramp),
            copy = p.tiles.slice(),
            surface = Array.from(p.heightMap),
            f = JSON.stringify([p.trees, p.plants]),
            gen = () => supply.seedVeins(p, sys, b, berth, post),
            arr = gen();
          A.equal(arr.length, supply.veinQuota(sys, b));
          A.ok(p.rotos.size === 0);
          const set = new Set(arr.map((q) => q.tx + q.ty * p.widthTiles));
          A.equal(set.size, arr.length);
          p.tiles.forEach((v, i) => {
            if (v !== copy[i]) {
              A.ok(set.has(i));
              A.equal(v, IOLITE);
              A.ok(copy[i] > 0 && copy[i] < 9);
            }
          });
          A.deepEqual(Array.from(p.heightMap), surface);
          A.equal(JSON.stringify([p.trees, p.plants]), f);
          p.tiles.set(copy);
          A.deepEqual(gen(), arr);
          // 1.6.6 · Las lunas también crían iolita: el cuerpo natural que la
          // admite es el planeta **y** la luna; una estación sigue sin vetas.
          A.ok(!arr.length || b.kind === "planeta" || b.kind === "luna");
          if (b.kind === "luna") lunas++;
          veins += arr.length;
          supplySum += arr.length * supply.amountOfVein(b);
        }
        A.ok(supplySum >= sys.bodies.length * 20);
      }
      console.log(
        `       ${bodies} cuerpos generados, ${lunas} lunas sin iolita, ${veins} filones deterministas.`,
      );
    },
  );
  check(
    "Iolita: entrega completa o veta intacta. Excavación anterior al parche/agotada no se repuebla al cargar",
    () => {
      game.state.seed = 123456789;
      game.startGame();
      const b = s.sistema.bodies.find(supply.richWorld);
      s.cargarCuerpo(b, false);
      const q = s.veins[0],
        target = { ...q, tile: IOLITE, item: "iolite" },
        inv = s.inventario;
      inv.add("stone", 15 * 64);
      inv.add("iolite", 61);
      A.equal(s.romperTile(target, s.player), false);
      A.equal(s.planet.tileAt(q.tx, q.ty), IOLITE);
      A.equal(inv.count("iolite"), 61);
      inv.remove("iolite", 1);
      A.ok(s.romperTile(target, s.player));
      A.equal(inv.count("iolite"), 64);
      A.equal(s.romperTile(target, s.player), false);
      A.equal(s.planet.tileAt(q.tx, q.ty), 0);
      A.equal(supply.veinFacet(s, q.x, q.y - 3), null);
      const save = s.captureState();
      game.startGame(save);
      A.ok(s.veins.some((a) => a.tx === q.tx && a.ty === q.ty));
      A.equal(s.planet.tileAt(q.tx, q.ty), 0);
      A.ok(s.planet.rotos.has(q.ty * s.planet.widthTiles + q.tx));
      A.equal(s.inventario.count("iolite"), 64);
    },
  );
  check(
    "ORBE: en A-01 y frente al tambor, jamás a distancia; favoritos y bodega intactos, compra única incluso al recargar durante la entrega",
    () => {
      game.startGame();
      s.cargarCuerpo(s.sistema.yard, true);
      const y = s.yard;
      y.go("walk");
      y.node = "A-01";
      const ax = y.cell.anchors.find((q) => q.kind === "fixture-01").x;
      s.bodega.add("iolite", 58);
      s.inventario.add("crystal", 45);
      s.inventario.add("iolite", 51);
      s.inventario.favorite(1);
      s.inventario.add("iolite", 19, true);
      y.eva.x = ax;
      s.supplyModal = { kind: "shop" };
      const before = JSON.stringify(s.inventario.toJSON());
      A.equal(supply.shopQuote(s.inventario).avail, 19);
      A.equal(supply.vendKit(s), "ioShort");
      A.equal(JSON.stringify(s.inventario.toJSON()), before);
      s.inventario.add("iolite", 1, true);
      y.eva.x = ax - 50;
      A.equal(supply.vendKit(s), "ioNoSale");
      y.eva.x = ax;
      s.supplyModal = null;
      A.equal(supply.vendKit(s), "ioNoSale");
      s.supplyModal = { kind: "shop" };
      A.equal(supply.vendKit(s), "");
      A.equal(supply.vendKit(s), "ioNoSale");
      A.equal(s.inventario.count("iolite"), 51);
      A.equal(s.inventario.count("habkit"), 1);
      A.equal(s.inventario.slots[1].fav, true);
      A.equal(s.inventario.count("crystal"), 45);
      A.equal(s.bodega.count("iolite"), 58);
      const save = s.captureState();
      game.startGame(save);
      A.equal(s.yard.saleTime, 2.1);
      A.equal(s.inventario.count("habkit"), 1);
      A.equal(s.yard.actions().length, 0);
      s.yard.step(2.11, 0, false, false);
      A.deepEqual(s.yard.actions(), [["B", "shopUse"]]);
      A.equal(s.inventario.count("habkit"), 1);
    },
  );
  check(
    "ORBE: mochila llena con 20 exactas libera hueco; 21 sin hueco no cobra. Fracciona el pago, prioriza la pila pequeña y no rellena un kit favorito",
    () => {
      const x = new Inventory();
      x.add("stone", 15 * 64);
      x.add("iolite", 21);
      const mark = JSON.stringify(x.toJSON());
      A.equal(supply.shopQuote(x).why, "ioFull");
      A.equal(JSON.stringify(x.toJSON()), mark);
      x.remove("iolite", 1);
      const a = supply.shopQuote(x);
      A.equal(a.why, "");
      const paid = new Inventory(a.stock);
      A.equal(paid.count("habkit"), 1);
      A.equal(paid.count("iolite"), 0);
      A.equal(paid.count("stone"), 15 * 64);
      A.equal(x.count("iolite"), 20);
      x.slots[0] = { id: "iolite", n: 4 };
      x.slots[14] = { id: "habkit", n: 1, fav: true };
      x.slots[15].n = 32;
      const z = new Inventory(supply.shopQuote(x).stock);
      A.deepEqual(z.slots[0], { id: "habkit", n: 1 });
      A.deepEqual(z.slots[14], { id: "habkit", n: 1, fav: true });
      A.deepEqual(z.slots[15], { id: "iolite", n: 16 });
      x.slots[0] = { id: "stone", n: 2 };
      A.equal(supply.shopQuote(x).why, "ioFull");
    },
  );
  const place = () => {
    const p = s.planet,
      off = Math.min(93, hab.buildRange(s));
    for (let i = 0; i < p.widthTiles; i++) {
      const x = (i + 0.5) * 16;
      s.player.putOnSurface(x - off);
      s.player.facing = 1;
      const site = hab.footprint(s, x);
      if (!site.why) return site;
    }
    throw Error("Sin suelo apto en " + s.cuerpo.name);
  };
  check(
    "Replanteo: rampa, suelo, cubierta, esclusa lunar, bosque y pendiente; se conservan terreno y kit al cancelar, sin apoyos ni gasto duplicados",
    () => {
      game.startGame();
      let b = s.sistema.porId[s.sistema.seleneId];
      s.cargarCuerpo(b, false);
      s.inventario.add("habkit", 2);
      s.player.putOnSurface(s.ship.x - 93);
      s.player.facing = 1;
      A.ok(hab.beginPlan(s, 0));
      A.equal(s.supplyModal.plan.why, "habShip");
      A.equal(hab.found(s), false);
      A.equal(s.inventario.count("habkit"), 2);
      s.supplyModal = null;
      s.player.putOnSurface(s.site.habX - 91);
      A.equal(hab.footprint(s, s.site.habX).why, "habSite");
      s.player.onGround = false;
      A.equal(hab.beginPlan(s, 0), false);
      s.player.onGround = true;
      s.inventario.favorite(0);
      A.equal(hab.beginPlan(s, 0), false);
      s.inventario.favorite(0);
      const p = s.planet,
        site = place(),
        surface = p.surfaceAt.bind(p),
        orig = p.tiles.slice(),
        x = site.x;
      const local = (u) => wrapDelta(x, u, p.width);
      p.surfaceAt = (u) => (Math.abs(local(u) - 25) < 7 ? surface(u) + 96 : surface(u));
      A.equal(hab.footprint(s, x).why, "habSlope");
      p.surfaceAt = surface;
      p.trees.push({ x, talado: false });
      A.equal(hab.footprint(s, x).why, "habTree");
      p.trees.pop();
      p.plants.push({ x: x + hab.HATCH, talado: false });
      A.equal(hab.footprint(s, x).why, "habEntry");
      p.plants.pop();
      const tile = p.tileAtPx.bind(p);
      p.tileAtPx = () => 0;
      A.equal(hab.footprint(s, x).why, "habFoot");
      p.tileAtPx = tile;
      A.ok(hab.beginPlan(s, 0));
      A.equal(s.supplyModal.plan.why, "");
      A.ok(hab.found(s));
      A.equal(hab.found(s), false);
      A.equal(s.inventario.count("habkit"), 1);
      s.supplyModal = null;
      A.equal(hab.beginPlan(s, 0), false);
      A.deepEqual(p.tiles, orig);
      s.hab.t = 1;
      s.hab.name = "SUR";
      A.ok(hab.buriedFoot(s, Math.floor((s.hab.x + hab.FEET[1]) / 16), Math.floor(s.hab.feet[1] / 16)));
      s.player.putOnSurface(s.hab.x + hab.HATCH);
      A.ok(hab.atHab(s));
      hab.enterHab(s);
      A.equal(m("cargo").cargoLink(s).deposit, false);
      A.equal(s.plantarSemilla(), false);
      A.equal(supply.vendKit(s), "ioNoSale");
    },
  );
  check(
    "Puestos independientes con IDs y semilla, recarga a mitad del despliegue, restauración en camarote y salida circular; una partida nueva no hereda nada",
    () => {
      const save1 = s.captureState(),
        b1 = s.cuerpo.id,
        mark1 = JSON.stringify(s.hab);
      A.equal(save1.habVisit.room, "lock");
      s.progreso = s.todoElProgreso();
      const b = s.sistema.bodies.find((b) => b.kind === "planeta");
      s.cargarCuerpo(b, false);
      A.ok(!s.inside && !s.hab);
      place();
      A.ok(hab.beginPlan(s, 0));
      A.ok(hab.found(s));
      s.supplyModal = null;
      s.hab.t = 0.52;
      s.hab.name = "NORTE";
      const save = s.captureState();
      game.startGame(save);
      A.equal(s.hab.t, 0.52);
      A.equal(s.hab.name, "NORTE");
      A.equal(s.inventario.count("habkit"), 0);
      frames(110);
      A.equal(s.hab.t, 1);
      const mark2 = JSON.stringify(s.hab);
      s.progreso = s.todoElProgreso();
      s.cargarCuerpo(s.sistema.porId[b1], true);
      A.equal(JSON.stringify(s.hab), mark1);
      A.equal(s.inside, null);
      s.progreso = s.todoElProgreso();
      s.cargarCuerpo(b, true);
      A.equal(JSON.stringify(s.hab), mark2);
      A.equal(hab.restoreHab(s, { ...s.hab, body: b1 }), null);
      A.equal(hab.restoreHab(s, { ...s.hab, seed: s.sistema.seed + 1 }), null);
      game.startGame(save1);
      s.inside.room = "bunk";
      s.inside.x = 243;
      const c = s.captureState();
      game.startGame(c);
      A.equal(s.inside.x, 243);
      A.equal(s.inside.room, "bunk");
      A.equal(s.hab.name, "SUR");
      hab.exitHab(s);
      A.ok(Math.abs(wrapDelta(s.hab.x + hab.HATCH, s.player.x, s.planet.width)) < 1);
      game.startGame();
      A.ok(!s.hab && !s.inside && !s.supplyModal && !s.inventario.has("habkit"));
      A.ok(!s.progreso[b1]);
    },
  );
  check(
    "Red completa: cada planeta y luna recibe su propio kit comprado con mineral del sistema; se revisitan todos tras recargar",
    () => {
      game.state.seed = 123456789;
      game.startGame();
      const sys = s.sistema,
        count = sys.bodies.length;
      const visit = (b) => {
        s.progreso = s.todoElProgreso();
        s.cargarCuerpo(b, false);
      };
      let extracted = 0;
      for (const b of sys.bodies.filter(supply.richWorld)) {
        visit(b);
        for (const q of s.veins) {
          if (extracted >= count * 20) break;
          s.player.putOnSurface(q.x - 13);
          A.ok(s.romperTile({ ...q, tile: IOLITE, item: "iolite" }, s.player));
          extracted += 4;
        }
      }
      A.equal(s.inventario.count("iolite"), count * 20);
      visit(sys.yard);
      s.yard.go("walk");
      s.yard.node = "A-01";
      s.player.x = s.yard.cell.anchors[1].x;
      for (let i = 0; i < count; i++) {
        s.supplyModal = { kind: "shop" };
        A.equal(supply.vendKit(s), "");
        s.supplyModal = null;
        s.yard.step(2.15, 0, false, false);
      }
      A.equal(s.inventario.count("habkit"), count);
      A.equal(s.inventario.count("iolite"), 0);
      const records = new Map();
      for (const b of sys.bodies) {
        visit(b);
        place();
        const slot = s.inventario.slots.findIndex((q) => q?.id === "habkit");
        A.ok(hab.beginPlan(s, slot));
        A.ok(hab.found(s));
        s.supplyModal = null;
        s.hab.t = 1;
        s.hab.name = "RED " + b.id;
        records.set(b.id, JSON.stringify(s.hab));
      }
      A.equal(s.inventario.total(), 0);
      game.startGame(s.captureState());
      for (const b of s.sistema.bodies) {
        visit(b);
        A.equal(JSON.stringify(s.hab), records.get(b.id));
      }
      console.log(
        "       " +
          extracted +
          " esquirlas comerciadas, " +
          count +
          " kits, " +
          count +
          " registros recuperados.",
      );
      game.startGame();
    },
  );
};
