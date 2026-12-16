/** Contratos de Vestigios sobre los módulos empacados. No dependen del reloj de render. */
module.exports = ({ m, check, game }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"],
    G = M("vestige_sites"),
    C = M("vestige_chest"),
    H = M("habitat"),
    L = M("field_layout"),
    s = game.play,
    { Inventory } = M("inventory"),
    { Planet, BEDROCK } = M("world"),
    { Ship } = M("ship"),
    { wrapDelta } = M("util"),
    { occupied } = M("actor_terrain"),
    { makeSystem } = M("starsystem");
  function scene(sys, b) {
    const planet = new Planet(b),
      ship = new Ship(planet, planet.spawnX + 96);
    return { sistema: sys, cuerpo: b, planet, ship, ...L.fieldLayout(sys, b, planet, ship) };
  }
  check(
    "Vestigios: reservas reales de ambos tipos, fondos sólidos, sin allanar ni sustituir mineral, vegetación, rampa o misión",
    () => {
      let n = 0,
        lab = 0,
        dome = 0,
        cut = 0,
        none = 0,
        both = 0,
        wrapped = 0,
        uneven = 0,
        backup = 0;
      const lim = +(process.env.VESTIGIOS_SEEDS || 64);
      const seeds = new Set([266, 0, 0xffffffff, 123456789, ...Array.from({ length: lim }, (_, i) => i + 1)]);
      for (const seed of seeds) {
        const sys = makeSystem(seed),
          hosts = L.homeHosts(scene(sys, sys.porId[sys.inicio])),
          preferred = G.sponsors(sys);
        if (hosts.dome !== preferred.dome) backup++;
        A.ok(hosts.lab && hosts.dome);
        const arrived = {};
        for (const b of sys.bodies) {
          n++;
          if (!G.candidateKinds(sys, b, hosts).length) {
            none++;
            continue;
          }
          const v = scene(sys, b),
            p = v.planet,
            heights = p.heightMap.slice(),
            surface = p.surfaceY.slice(),
            tiles = p.tiles.slice(),
            flora = JSON.stringify([p.trees, p.plants]),
            start = v.ship.berth(v.ship.x);
          const q = G.placeVestiges(v, null, null, hosts);
          if (q.length === 2) both++;
          if (q.length === 0) none++;
          const del = new Set();
          for (const z of q) {
            arrived[z.kind] ??= new Set();
            arrived[z.kind].add(b.id);
            A.ok(Math.abs(wrapDelta(start, z.x, p.width)) >= 250);
            A.equal(occupied(p, z.doorX, z.door, 16, 49.6), false);
            A.equal(occupied(p, z.doorX, z.door + 0.02, 16, 49.6), true);
            if (z.tx < 4 || z.tx >= p.widthTiles - 4) wrapped++;
            if (z.kind === "lab") {
              lab++;
              A.equal(z.cut.length, 0);
              if (new Set(z.feet).size > 1) uneven++;
              A.deepEqual(
                z.feet,
                G.PADS.map((d) => p.surfaceAt(z.x + d)),
              );
            } else {
              dome++;
              A.ok(z.shaftY <= z.y - 7 * 16 && z.cut.length <= 6);
              for (const [xx, yy] of z.cut) {
                const i = yy * p.widthTiles + xx;
                A.ok(tiles[i] > 0 && tiles[i] < BEDROCK);
                A.equal(p.tiles[i], 0);
                del.add(i);
                cut++;
              }
              // Dos columnas de paso: ni techo indestructible ni protección encima del umbral.
              for (const xx of [z.tx - 1, z.tx])
                for (let yy = p.heightMap[(xx + p.widthTiles) % p.widthTiles]; yy < z.ty; yy++) {
                  A.notEqual(p.tileAt(xx, yy), BEDROCK);
                  A.equal(G.fixedFoot({ ...v, ruins: q }, xx, yy), false);
                }
            }
          }
          for (const [i, t] of tiles.entries()) if (p.tiles[i] !== t) A.ok(del.has(i));
          A.deepEqual(p.heightMap, heights);
          A.deepEqual(p.surfaceY, surface);
          A.equal(JSON.stringify([p.trees, p.plants]), flora);
          A.equal(p.rotos.size, 0);
          p.ruins = q;
          A.equal(v.ship.berth(v.ship.x), start);
        }
        A.ok(arrived.lab?.has(hosts.lab) && arrived.dome?.has(hosts.dome));
      }
      A.ok(cut && wrapped && uneven && backup && both && none && none < n);
      console.log(
        `       ${seeds.size} sistemas / ${n} cuerpos: ${lab} laboratorios, ${dome} cúpulas, ${both} con ambos, ${none} sin vestigios. ${backup} suplencias; ${cut} celdas de roca común retiradas en total.`,
      );
    },
  );
  function reset() {
    game.state.seed = 82;
    game.state.planetType = "normal";
    game.startGame();
    return s.ruins;
  }
  function visit(q, n) {
    s.inside = null;
    s.supplyModal = null;
    s.player.onGround = true;
    s.player.x = q.doorX;
    s.player.y = q.door;
    A.equal(G.ruinNear(s)?.id, q.id);
    H.enterHab(s, q);
    s.inside.x = G.VESTIGES[q.kind].items[n + 1][1];
    A.ok(C.openBox(s, "box" + n));
  }
  check(
    "Créditos sólo en persona, al taller, incluso con mochila llena. Sin depósito, desbordamiento ni segunda recompensa",
    () => {
      const [q] = reset();
      s.inventario.add("stone", 1024);
      s.bodega.add("iron", 64);
      A.equal(C.openBox(s, "box0"), false);
      visit(q, 0);
      const n = q.chests[0].cr;
      A.ok(n >= 1 && n <= 3);
      s.supplyModal.side = "bag";
      A.equal(C.moveBox(s, 64), 0);
      s.supplyModal.side = "box";
      s.workshop.credits = Number.MAX_SAFE_INTEGER;
      A.equal(C.moveBox(s, 1), 0);
      s.workshop.credits = 0;
      s.inside.x = 50;
      A.equal(C.moveBox(s, 64), 0);
      s.inside.x = 145;
      A.equal(C.moveBox(s, 64), n);
      A.equal(C.moveBox(s, 64), 0);
      A.equal(s.workshop.credits, n);
      A.equal(s.inventario.total(), 1024);
      A.equal(s.bodega.total(), 64);
      const r = s.captureState(),
        copy = JSON.stringify(r);
      game.startGame(r);
      A.equal(s.inside.site, q.id);
      A.ok(!s.supplyModal);
      A.ok(C.openBox(s, "box0"));
      A.equal(C.moveBox(s, 64), 0);
      A.equal(s.workshop.credits, n);
      A.equal(JSON.stringify(r), copy);
      r.ruinVisit.body = "otra";
      game.startGame(r);
      A.equal(s.inside, null);
    },
  );
  check(
    "Chatarra parcial, cupo cero y una segunda caja independiente. Al salir de la cúpula no se sube al techo",
    () => {
      const [, q] = reset();
      visit(q, 0);
      const n = q.chests[0].bag.count("scrap"),
        other = q.chests[1].bag.toJSON();
      s.inventario.add("stone", 15 * 64);
      s.inventario.add("scrap", 63);
      A.equal(C.moveBox(s, 64), 1);
      A.equal(C.moveBox(s, 64), 0);
      A.equal(q.chests[0].bag.count("scrap"), n - 1);
      A.deepEqual(q.chests[1].bag.toJSON(), other);
      const id = s.cuerpo.id,
        body = s.sistema.porId[id];
      H.exitHab(s);
      s.supplyModal = null;
      A.equal(s.player.y, q.door);
      A.equal(s.player.x, q.doorX);
      A.ok(s.player.onGround && s.player.y > s.player.groundAt(q.doorX));
      s.progreso[id] = s.progresoActual();
      s.cargarCuerpo(s.sistema.yard, true);
      const save = s.captureState();
      game.startGame(save);
      s.cargarCuerpo(body, false);
      A.equal(s.ruins[1].id, q.id);
      A.equal(s.ruins[1].chests[0].bag.count("scrap"), n - 1);
      A.deepEqual(s.ruins[1].chests[1].bag.toJSON(), other);
    },
  );
  check(
    "Ocho pilas locales de 64, con sobrante exacto, favoritos protegidos y sin bodega remota; el puesto de otro cuerpo empieza vacío",
    () => {
      reset();
      const a = s.sistema.porId[s.cuerpo.id],
        b = s.sistema.bodies.find((q) => q.id !== a.id);
      function build() {
        const slot = s.inventario.slots.findIndex((q) => q?.id === "habkit");
        for (let i = 0; i < s.planet.widthTiles; i++) {
          const off = Math.min(93, H.buildRange(s));
          s.player.putOnSurface((i + 0.5) * 16 - off);
          s.player.facing = 1;
          if (!H.beginPlan(s, slot)) throw Error("sin kit");
          if (H.found(s)) {
            s.supplyModal = null;
            s.hab.t = 1;
            H.enterHab(s);
            s.inside.room = "bunk";
            s.inside.x = 186;
            return;
          }
          s.supplyModal = null;
        }
        throw Error("sin huella");
      }
      s.inventario.add("habkit", 1);
      build();
      A.ok(C.openBox(s, "locker"));
      s.inventario.add("iron", 9);
      s.inventario.favorite(0);
      s.inventario.add("stone", 512);
      s.bodega.add("iron", 19);
      s.supplyModal.side = "bag";
      A.equal(C.moveBox(s, 64), 0);
      for (let i = 1; i <= 8; i++) {
        s.supplyModal.index = i;
        A.equal(C.moveBox(s, 64), 64);
      }
      s.inventario.add("stone", 7);
      s.supplyModal.index = 1;
      A.equal(C.moveBox(s, 64), 0);
      A.equal(s.locker.total(), 512);
      s.supplyModal.side = "box";
      s.supplyModal.index = 0;
      A.equal(C.moveBox(s, 1), 1);
      s.supplyModal.side = "bag";
      s.supplyModal.index = 1;
      A.equal(C.moveBox(s, 64), 1);
      A.equal(s.inventario.count("stone"), 7);
      A.equal(s.bodega.count("iron"), 19);
      s.progreso[a.id] = s.progresoActual();
      s.cargarCuerpo(b, false);
      s.inventario.add("habkit", 1);
      build();
      A.equal(s.locker.total(), 0);
      s.progreso[b.id] = s.progresoActual();
      s.cargarCuerpo(a, false);
      A.equal(s.locker.count("stone"), 512);
      A.ok(s.inventario.slots[0].fav);
    },
  );
  check(
    "El registro viaja con el sistema (dos P0 no comparten fondo); preparar e inspeccionar no reescribe ranuras",
    () => {
      const [q] = reset();
      visit(q, 1);
      const n = q.chests[1].cr;
      C.moveBox(s, 64);
      H.exitHab(s);
      s.supplyModal = null;
      const A0 = s.atlas,
        id = s.cuerpo.id,
        old = s.todoElProgreso();
      s.progreso[id] = old[id];
      s.cargarCuerpo(s.cuerpo, true);
      s.reactor = { v: 2, installed: true, charge: 100 };
      s.mapaAbierto = true;
      const dest = A0.stars.find((x) => x.i > 0 && M("galaxy").fare(A0.stars[0], x) === 20);
      s.galView = { detail: { id: dest.id, age: 1 } };
      A.ok(M("jump_drive").engageDrive(s, dest.id));
      A.equal(s.starId, dest.id);
      A.deepEqual(s.distant.G00[id].vestiges, old[id].vestiges);
      A.ok(!s.progreso[id]?.vestiges);
      s.viaje = null;
      s.mapaAbierto = true;
      s.galView = { detail: { id: "G00", age: 1 } };
      A.ok(M("jump_drive").engageDrive(s, "G00"));
      A.equal(s.workshop.credits, n);
      A.equal(s.ruins.find((v) => v.id === q.id).chests[1].cr, 0);
    },
  );
};
