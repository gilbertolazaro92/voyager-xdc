/** Contratos sobre los módulos exactos del XDC. Sólo el recorrido Web usa un custodio y entradas reales. */
const A = require("node:assert/strict");
module.exports = ({ m, game: g, check }) => {
  const M = (k) => m["src/game/" + k + ".js"],
    F = M("return_field"),
    L = M("return_ledger"),
    B = M("return_anchor"),
    H = M("habitat"),
    G = M("gear_book"),
    dt = 1 / 60,
    s = g.play;
  const cp = (o) => JSON.parse(JSON.stringify(o)),
    tick = (n) => {
      for (let i = 0; i < n; i++) s.update(dt, g.input);
    };
  function fresh(seed = 82) {
    g.state.seed = seed;
    g.state.planetType = "normal";
    g.startGame(null);
    g.i18n.setLanguage("es");
    return s.player;
  }
  function land(d = 130) {
    s.player.putOnSurface(s.ship.doorFoot + d);
    const p = s.player;
    if (!B.safeAnchor(s, p.x, p.y)) {
      const b = B.fieldAnchor(s, { x: p.x, y: p.y, depth: 0 });
      A.ok(b);
      p.x = b.x;
      p.y = b.y;
    }
    p.returnGrace = 0;
  }
  function at(q) {
    const p = s.player;
    if (q.room) {
      A.equal(q.room, s.inside.room);
      s.inside.x = q.anchor.x;
    } else {
      p.x = q.anchor.x;
      p.y = p.fallStartY = q.anchor.y;
      p.vx = p.vy = 0;
      p.onGround = true;
    }
  }
  function die() {
    const p = s.player;
    p.health = 0;
    tick(1);
    A.equal(s.returning.phase, "lost");
    tick(126);
    A.ok(!s.returning);
    return s.returns.rows.at(-1);
  }
  const manual = () => [0, 1, 2, 3, 4, 5].map((i) => JSON.stringify(g.saves.get(i)));
  check(
    "Retorno · todas las pilas y sus marcas, incluso un núcleo emitido; sin bodega, créditos, traje ni reescritura por muerte",
    () => {
      const p = fresh();
      land();
      s.workshop.credits = 17;
      s.workshop.levels.shield = 2;
      s.reactor.issued = true;
      s.locker.add("gold", 9);
      s.bodega.add("iron", 46);
      s.inventario.add("stone", 125);
      s.inventario.favorite(1);
      s.inventario.add("reactorCore");
      const orig = cp(s.inventario.slots),
        world = s.planet.tiles.slice(),
        normal = cp(s.progresoActual().vestiges),
        creds = s.workshop.credits,
        slots = manual(),
        fuel = (s.ship.fuel = 61);
      const pos = { x: p.x, y: p.y };
      const time = s.time,
        clock = s.ship.clock,
        planetTime = s.hora;
      p.health = p.shield = p.jetFuel = 0;
      tick(1);
      A.equal(s.returning.phase, "lost");
      const q = s.returns.rows[0];
      A.deepEqual(q.load, orig);
      A.equal(s.inventario.total(), 0);
      A.deepEqual([q.fall.x, q.fall.y], [pos.x, pos.y]);
      A.ok(q.anchor && B.safeAnchor(s, q.anchor.x, q.anchor.y));
      A.equal(s.returns.selected, q.id);
      tick(77);
      A.equal(s.returning.phase, "lost");
      A.equal(p.health, 0);
      A.equal(s.time, time);
      tick(1);
      A.equal(s.returning.phase, "sync");
      A.deepEqual([p.health, p.shield, p.jetFuel], [p.maxHealth, p.maxShield, p.maxJet]);
      A.equal(p.returnGrace, 0);
      tick(47);
      A.equal(s.returning.phase, "sync");
      tick(1);
      A.ok(!s.returning);
      A.equal(p.returnGrace, 3);
      A.equal(s.ship.clock, clock);
      A.equal(s.hora, planetTime);
      A.deepEqual(s.planet.tiles, world);
      A.deepEqual(s.progresoActual().vestiges, normal);
      A.equal(s.ship.fuel, fuel);
      A.ok(Math.abs(M("util").wrapDelta(p.x, s.ship.doorFoot, s.planet.width)) < 33);
      A.equal(s.bodega.count("iron"), 46);
      A.equal(s.locker.count("gold"), 9);
      A.equal(s.workshop.credits, creds);
      A.equal(s.workshop.levels.shield, 2);
      A.equal(G.gearRows(s, "ship")[0].state, "returnCase");
      A.deepEqual(manual(), slots);
      at(q);
      A.ok(F.useReturn(s));
      A.deepEqual(s.inventario.slots, orig);
      A.equal(s.returns.rows.length, 0);
      A.equal(G.gearRows(s, "ship")[0].state, "pack");
      A.deepEqual(manual(), slots);
    },
  );
  check(
    "Retorno · los tres segundos empiezan al devolver el control y se congelan en la mochila. Daño por impacto, por caída y por lava",
    () => {
      const p = fresh();
      die();
      const resources = [p.health, p.shield, p.jetFuel];
      A.equal(p.takeHit(500), 0);
      A.equal(p.applyFallDamage(500), 0);
      s.invOpen = true;
      tick(100);
      A.equal(p.returnGrace, 3);
      s.invOpen = false;
      tick(179);
      A.ok(p.returnGrace > 0);
      A.equal(p.takeHit(45), 0);
      const r = s.captureState();
      g.startGame(r);
      A.ok(s.player.returnGrace > 0 && s.player.returnGrace < 0.018);
      tick(2);
      A.equal(s.player.returnGrace, 0);
      A.ok(s.player.takeHit(5) > 0);
      A.deepEqual(resources, [100, 100, 100]);
      const a = s.player,
        P = s.planet,
        W = M("water_flow").WaterFlow;
      land();
      P.lava = new W(P, true);
      const k = Math.floor(a.y / 16) - 1,
        ix = Math.floor(a.x / 16);
      P.lava.put(k * P.widthTiles + ix, 16);
      a.returnGrace = 1;
      a.heatStep(dt);
      A.ok(a.inLava);
      A.equal(a.health, 100);
      a.returnGrace = 0;
      a.heatStep(dt);
      A.ok(a.health < 100);
    },
  );
  check(
    "Retorno · dos muertes en el mismo punto, tercera con mochila vacía, selector físico y apertura de la más antigua sin borrar la otra",
    () => {
      fresh();
      land(210);
      s.inventario.add("gold", 5);
      const first = die(),
        desc = cp(first);
      at(first);
      s.inventario.add("wood", 9);
      const second = die();
      A.equal(s.returns.selected, second.id);
      A.deepEqual(first, desc);
      const keys = cp(L.returnFields(s));
      die();
      A.deepEqual(L.returnFields(s), keys);
      A.equal(F.useReturn(s), false);
      at(first);
      A.equal(F.nearReturns(s).length, 2);
      A.ok(F.useReturn(s));
      const d = s.supplyModal;
      A.equal(d.kind, "returnBox");
      A.equal(s.inventario.total(), 0);
      F.stepKeyPanel(s, d, "next", null, false);
      A.equal(d.id, first.id);
      A.equal(F.stepKeyPanel(s, d, "collect", null, false), "close");
      s.supplyModal = null;
      A.equal(s.returns.selected, second.id);
      A.deepEqual(s.returns.rows, [second]);
      A.equal(s.inventario.count("gold"), 5);
      A.equal(s.inventario.count("wood"), 0);
      A.ok(F.useReturn(s));
      A.equal(s.inventario.count("wood"), 9);
      A.ok(!F.useReturn(s));
      A.ok(!F.openKeyring(s));
      A.equal(s.returnEchoes.length, 2);
      A.deepEqual(L.returnFields(s), {});
      tick(40);
      A.equal(s.returnEchoes.length, 0);
    },
  );
  check(
    "Retorno · ensayo atómico calcula los dos huecos extra incluso con un parcial. Sin tocar destino ni llave; un solo cobro al hacer espacio",
    () => {
      fresh();
      land(310);
      s.inventario.add("fiber", 3);
      s.inventario.add("wood", 64);
      s.inventario.add("scrap", 1);
      s.inventario.favorite(1);
      const q = die(),
        saved = cp(q);
      s.inventario.add("iron", 15 * 64);
      s.inventario.add("fiber", 60);
      const before = cp(s.inventario.toJSON());
      at(q);
      A.ok(F.useReturn(s));
      const d = s.supplyModal;
      A.equal(d.notice, 2);
      A.deepEqual(s.inventario.toJSON(), before);
      A.deepEqual(s.returns.rows, [saved]);
      A.equal(s.returnEchoes.length, 0);
      A.equal(F.stepKeyPanel(s, d, "collect", null, false), undefined);
      A.equal(d.notice, 2);
      A.deepEqual(s.inventario.toJSON(), before);
      s.supplyModal = null;
      s.inventario.remove("iron", 128);
      A.ok(F.useReturn(s));
      A.equal(s.inventario.count("fiber"), 63);
      A.equal(s.inventario.usados(), 16);
      A.equal(s.inventario.count("wood"), 64);
      A.ok(s.inventario.slots.find((v) => v.id === "wood").fav);
      A.deepEqual(s.returns.rows, []);
      A.ok(!F.useReturn(s));
    },
  );
  check(
    "Retorno · mezcla de pilas 16×64: prueba de conservación y déficit mínimo con 250 pares de mochilas distintas",
    () => {
      const { Inventory, ITEM_IDS } = M("inventory"),
        rng = M("util").makeRng(547),
        make = () => {
          const b = new Inventory();
          b.slots = b.slots.map(() =>
            rng() < 0.27
              ? null
              : {
                  id: ITEM_IDS[Math.floor(rng() * ITEM_IDS.length)],
                  n: 1 + Math.floor(rng() * 64),
                  ...(rng() < 0.4 ? { fav: true } : {}),
                },
          );
          return b;
        };
      for (let j = 0; j < 250; j++) {
        const dest = make(),
          load = make(),
          old = cp(dest.slots),
          left = cp(load.slots),
          plan = L.returnPlan(dest, { load: load.slots });
        A.deepEqual(old, dest.slots);
        A.deepEqual(left, load.slots);
        const need = ITEM_IDS.reduce(
          (k, id) =>
            k +
            Math.ceil(
              Math.max(0, load.count(id) - dest.slots.reduce((n, v) => n + (v?.id === id ? 64 - v.n : 0), 0)) /
                64,
            ),
          0,
        );
        A.equal(plan.missing, Math.max(0, need - 16 + dest.usados()));
        for (const id of ITEM_IDS) {
          A.equal(
            plan.slots.filter((v) => v?.id === id).reduce((n, v) => n + v.n, 0),
            dest.count(id) + load.count(id),
          );
        }
        A.ok(plan.slots.every((v) => !v || (v.n >= 1 && v.n <= 64)));
      }
    },
  );
  check(
    "Retorno · cueva y costura: la caja elige la orilla seca conectada, no otra cámara detrás de la pared. Recoloca al minar sin tocar líquido o excavar",
    () => {
      const p = fresh(),
        P = s.planet,
        T = 16,
        w = P.widthTiles;
      P.tiles.fill(3);
      P.crustY.fill(10 * T);
      P.lava = new (M("water_flow").WaterFlow)(P, true);
      P.water = P.sheet = null;
      function air(x, y) {
        P.tiles[y * w + ((x + w) % w)] = 0;
      }
      for (let xx = -5; xx <= 3; xx++) for (let j = 19; j <= 24; j++) air(xx, j);
      for (let j = 19; j <= 24; j++) air(5, j);
      for (const xx of [0, 1, 2, 3]) P.lava.put(24 * w + xx, 16);
      s.ruins = [];
      s.hab = s.site = null;
      p.x = 8;
      p.y = 25 * T;
      p.inLava = true;
      p.onGround = true;
      s.inventario.add("crystal", 9);
      const before = P.tiles.slice(),
        mass = P.lava.snapshot().mass;
      const q = L.sealLoad(s, B.fallSite(s));
      A.equal(q.fall.kind, "lava");
      A.deepEqual(q.anchor, { x: (w - 0.5) * T, y: 25 * T });
      A.deepEqual(P.tiles, before);
      A.match(F.visorReturn(s), /O 1 bl./);
      const fall = cp(q.fall),
        a = q.anchor;
      P.setTile(w - 1, 25, 0);
      const edited = P.tiles.slice();
      F.maintainReturns(s, dt);
      A.notDeepEqual(q.anchor, a);
      A.ok(B.safeAnchor(s, q.anchor.x, q.anchor.y));
      A.deepEqual(q.fall, fall);
      A.equal(q.id, s.returns.selected);
      A.deepEqual(P.tiles, edited);
      A.equal(P.lava.snapshot().mass, mass);
      p.x = (5 + 0.5) * T;
      p.y = 25 * T;
      A.ok(!F.useReturn(s));
      at(q);
      A.ok(F.useReturn(s));
      A.equal(s.inventario.count("crystal"), 9);
    },
  );
  check(
    "Retorno · placa helada fraccionaria y su rotura: la caja se desplaza al borde seco sin rellenar agua o hielo",
    () => {
      const p = fresh(),
        P = s.planet,
        w = P.widthTiles,
        ix = 4,
        r = 18,
        W = M("water_flow").WaterFlow;
      P.tiles.fill(0);
      P.tiles.fill(3, 20 * w);
      P.heightMap.fill(20);
      P.surfaceY.fill(320);
      P.crustY.fill(320);
      P.biomeMap.fill("ICE_WASTE");
      P.lava = null;
      P.water = new W(P);
      const flow = P.water;
      flow.put(r * w + ix, 9);
      flow.put((r + 1) * w + ix, 16);
      P.sheet = M("ice_sheet").attachSheet(P, null, false);
      A.ok(P.sheet?.locked.size);
      s.ruins = [];
      s.hab = s.site = null;
      p.x = (ix + 0.5) * 16;
      p.y = P.sheet.surface(p.x - 8, p.x + 8);
      p.onGround = true;
      s.inventario.add("gold", 1);
      const q = L.sealLoad(s, B.fallSite(s));
      A.deepEqual(q.anchor, { x: p.x, y: p.y });
      const m = flow.snapshot().mass,
        cols = P.tiles.slice();
      P.sheet.unseal(ix);
      const after = P.sheet.locked.size;
      F.maintainReturns(s, dt);
      A.notEqual(q.anchor.x, p.x);
      A.ok(B.safeAnchor(s, q.anchor.x, q.anchor.y));
      A.equal(P.sheet.locked.size, after);
      A.equal(flow.snapshot().mass, m);
      A.deepEqual(P.tiles, cols);
      A.ok(q.fall.y !== q.anchor.y);
    },
  );
  check(
    "Retorno · caída en el aire sobre una puerta. Sitio original separado del apoyo; el taladro nunca rompe el contenedor",
    () => {
      const p = fresh(),
        P = s.planet,
        q = s.ruins.find((v) => v.kind === "lab"),
        before = P.tiles.slice();
      p.x = q.doorX;
      p.y = q.door - 65;
      p.onGround = false;
      s.inventario.add("stone", 5);
      const r = B.fallSite(s);
      A.equal(r.fall.kind, "air");
      A.ok(r.anchor && B.safeAnchor(s, r.anchor.x, r.anchor.y));
      A.ok(
        Math.abs(M("util").wrapDelta(r.anchor.x, q.doorX, P.width)) >= 31 ||
          Math.abs(r.anchor.y - q.door) >= 38,
      );
      A.deepEqual(before, P.tiles);
      const seal = L.sealLoad(s, r);
      A.ok(!P.mine(Math.floor(r.anchor.x / 16), Math.floor((r.anchor.y - 2) / 16)));
      F.maintainReturns(s, dt);
      A.equal(s.returns.rows[0], seal);
    },
  );
  check(
    "Retorno · L-07 y D-12: caída en el acceso, suelo libre de su propia sala, inventario completo, guardianes heridos y cofres normales intactos",
    () => {
      for (const room of ["lab", "dome"]) {
        fresh();
        const site = s.ruins.find((v) => v.kind === room);
        site.guard.hp = 3;
        H.enterHab(s, site);
        s.inside.x = H.ROOMS[room].items[0][1];
        s.inventario.add("scrap", 8);
        const normal = cp(s.progresoActual().vestiges),
          q = die();
        A.equal(s.inside, null);
        A.equal(q.room, room);
        A.equal(q.site, site.id);
        A.ok(H.ROOMS[room].items.every(([, x]) => Math.abs(q.anchor.x - x) > 25));
        A.deepEqual(normal, s.progresoActual().vestiges);
        A.ok(!F.useReturn(s));
        H.enterHab(
          s,
          s.ruins.find((v) => v.kind !== room),
        );
        A.equal(F.nearReturns(s).length, 0);
        H.enterHab(s, site);
        at(q);
        A.ok(F.useReturn(s));
        A.equal(site.guard.hp, 3);
        A.equal(s.inventario.count("scrap"), 8);
        A.deepEqual(normal, s.progresoActual().vestiges);
      }
    },
  );
  check(
    "Retorno · guardar/exportar, recargar en otra sala y retroceder. Rumbos apagados se conservan y los datos capturados no son alias del mundo vivo",
    () => {
      fresh();
      land();
      s.inventario.add("scrap", 1);
      s.inventario.favorite(0);
      const pre = s.captureState(),
        q = die();
      s.returns.selected = null;
      const sn = s.captureState(),
        file = M("save_file"),
        raw = file.writeSaveFile([sn], g.version),
        r = file.readSaveFile(raw, g.version)[0];
      A.deepEqual(r.returns, sn.returns);
      A.equal(s.returns.selected, null);
      A.equal(F.visorReturn(s), "");
      at(q);
      A.ok(F.useReturn(s));
      A.equal(sn.returns.rows.length, 1);
      A.ok(sn.returns.rows[0].load[0].fav);
      g.startGame(r);
      A.deepEqual(s.captureState().returns, r.returns);
      at(s.returns.rows[0]);
      A.ok(F.useReturn(s));
      A.equal(s.inventario.count("scrap"), 1);
      g.startGame(pre);
      A.equal(s.returns.rows.length, 0);
      A.equal(s.inventario.count("scrap"), 1);
      A.ok(!g.play.returning);
      for (const change of [
        (r) => r.returns.rows.push(cp(r.returns.rows[0])),
        (r) => (r.returns.rows[0].load[0].n = 65),
        (r) => (r.returns.selected = 44),
      ]) {
        const wrong = cp(sn);
        change(wrong);
        A.throws(() => file.writeSaveFile([wrong], g.version), /invalid/);
      }
    },
  );
  check(
    "Retorno · otra luna, astillero, salto interestelar con diario y remolque: ni tumbas nuevas ni cajas en el cuerpo homónimo",
    () => {
      fresh();
      land(180);
      s.inventario.add("reactorCore");
      const q = die();
      const mark = cp(L.returnFields(s)),
        own = s.cuerpo.id;
      s.inventario.add("iron", 4);
      s.bodega.add("copper", 15);
      s.ship.arrive(s.player);
      const moon = s.sistema.bodies.find((v) => v.kind === "luna" && v.id !== own);
      s.empezarViaje(moon.id);
      s.updateViaje(2);
      A.equal(F.localReturns(s).length, 0);
      A.equal(F.visorReturn(s), "");
      A.deepEqual(L.returnFields(s), mark);
      s.empezarViaje(own);
      s.updateViaje(2);
      A.equal(F.localReturns(s)[0].id, q.id);
      s.cargarCuerpo(s.sistema.yard, true);
      A.deepEqual(s.captureState().returns, mark.returns);
      s.reactor = { v: 2, installed: true, charge: 100 };
      const J = M("jump_drive"),
        away = s.atlas.stars.find((st) => !J.jumpQuote(s, st).why);
      A.ok(away);
      s.abrirMapa();
      s.galView = { detail: { id: away.id, age: 1 } };
      A.ok(J.engageDrive(s, away.id));
      s.updateViaje(2);
      A.equal(s.starId, away.id);
      A.equal(F.localReturns(s).length, 0);
      A.deepEqual(L.returnFields(s), mark);
      const cross = g.saves.cross;
      A.deepEqual(cross.returns, mark.returns);
      g.startGame(cross);
      A.equal(s.returns.selected, q.id);
      s.towAlondra();
      A.equal(s.starId, "G00");
      A.equal(s.yard.stage, "berth");
      A.equal(s.returning, null);
      A.equal(s.inventario.count("iron"), 4);
      A.equal(s.bodega.count("copper"), 15);
      A.deepEqual(L.returnFields(s), mark);
      s.cargarCuerpo(s.sistema.porId[own], false);
      at(s.returns.rows[0]);
      A.ok(F.useReturn(s));
      A.equal(s.inventario.count("reactorCore"), 1);
      A.deepEqual(L.returnFields(s), {});
    },
  );
  check(
    "Retorno · silencio del mundo durante la desconexión; corte y dos tonos usan avisos finitos, no un motor o música",
    () => {
      const bank = m["src/core/foley_bank.js"],
        mix = m["src/core/mixer.js"];
      for (const k of ["radioCut", "linkPair", "returnLatch"]) {
        A.equal(mix.soundFamily(k), "ui");
        A.ok(!bank.BEDS[k]);
        const a = bank.synthFoley(k);
        A.ok(a?.length && a.length < bank.FOLEY_RATE * 0.5);
        A.equal(a[0], 0);
        A.equal(a.at(-1), 0);
      }
      A.equal(bank.CUES.linkPair.length, 2);
      A.ok(bank.CUES.linkPair[1].at > bank.CUES.linkPair[0].dt);
    },
  );
  fresh();
};
