const A = require("node:assert/strict");
module.exports = ({ m, check, game }) => {
  const mod = (n) => m["src/game/" + n + ".js"],
    { BRANCHES, suitStats, upgradeQuote, workshopRecord } = mod("eva_upgrades"),
    { fitUpgrade, recycle, vendKit } = mod("supply_logic"),
    { Player } = mod("player");
  const eq = (a, b, t = 0.00001) => A.ok(Math.abs(a - b) <= t, `${a} != ${b}`);
  function desk(s) {
    s.cargarCuerpo(s.sistema.yard, true);
    s.yard.stage = "walk";
    s.yard.node = "B-01";
    s.yard.eva.x = s.yard.cell.anchors.find((q) => q.kind === "fixture-01").x;
    s.supplyModal = { kind: "workbench" };
  }
  check("Servicios: 1024 planos con A-01 a la izquierda y B-01 a la derecha. ORBE, taller y una sola recicladora ocupan los anclajes previstos.", () => {
    const { makeYard, yardService,recyclerRoom } = mod("yard_plan"), { YardVisit } = mod("yard_visit");
    for (let k=0; k<1024; k++) {
      const def = makeYard(k), y = new YardVisit(def);
      const [a,b] = ["A","B"].map(wing => def.nodes.H0.doors.find(d => d.to === wing).x);
      A.ok(a < def.nodes.H0.width/2 && b > def.nodes.H0.width/2);
      for (const [wing,id,target,panel] of [["A","A-01","drum","shop"],["B","B-01","bench","workbench"]]) {
        const hall=def.nodes[wing], lobby=hall.doors.find(d=>d.to==="H0").x;
        const rows=hall.doors.filter(d=>d.to!=="H0").sort((a,b)=>Math.abs(lobby-a.x)-Math.abs(lobby-b.x));
        A.equal(rows[0].to,id); A.equal(yardService(id).panel,panel);
        for (const door of rows) {
          y.go("walk"); y.node=door.to;
          y.eva.x=y.cell.anchors.find(q=>q.kind==="fixture-01").x;
          A.equal(y.near()?.to, door===rows[0] ? target : y.node===recyclerRoom(def)?"millHopper":undefined);
          A.equal(y.step(1/60,0,false,true), door===rows[0] ? panel : y.node===recyclerRoom(def)?"mineralMill":undefined);
          // El banco no invade la puerta de vuelta, incluso con la sala en espejo.
          A.ok(Math.abs(y.eva.x-y.cell.doors[0].x)>55);
        }
      }
    }
  });
  check("Economía local: ni un panel forzado permite instalar en ORBE, vender en el taller ni comprar a distancia", () => {
    game.startGame(); const s=game.play; desk(s); const y=s.yard;
    s.workshop.credits=3;s.inventario.add("iolite",20);s.inventario.add("scrap",2);
    const signature=()=>JSON.stringify([s.workshop,s.inventario.toJSON(),s.bodega.toJSON(),s.player.maxHealth]);
    const before=signature();
    for (const [room,delta,walking] of [["A-01",0,true],["B-01",31,true],["B-01",0,false],["B",0,true]]) {
      y.stage=walking?"walk":"berth";y.node=room;y.eva.x=(y.cell.anchors.find(q=>q.kind==="fixture-01")?.x||40)+delta;
      s.supplyModal={kind:"workbench"};A.equal(fitUpgrade(s,"health"),"ioNoSale");A.equal(signature(),before);
    }
    desk(s); s.supplyModal={kind:"recycle"};A.equal(recycle(s),0);
    s.supplyModal={kind:"shop"};A.equal(vendKit(s),"ioNoSale");A.equal(fitUpgrade(s,"health"),"ioNoSale");
    A.equal(signature(),before);y.node="A-01";y.eva.x=y.cell.anchors[1].x+31;
    A.equal(vendKit(s),"ioNoSale");s.supplyModal={kind:"recycle"};A.equal(recycle(s),0);A.equal(signature(),before);
    game.startGame();
  });
  check("Perforación: costes 3 CR + 2 Cu y 6 CR + 2 Cu + 1 Fe; sólo usa minerales libres de la mochila EVA",()=>{
    game.startGame(); const s=game.play; desk(s); s.workshop.credits=20;
    const quote1=upgradeQuote(s.workshop,"mine",s.inventario);
    A.equal(quote1.why,"evaMaterialsShort");A.equal(quote1.price,3);A.deepEqual(quote1.materials,{copper:2});
    A.equal(fitUpgrade(s,"mine"),"evaMaterialsShort");
    A.equal(s.workshop.credits,20);A.equal(s.workshop.levels.mine,0);
    s.inventario.add("copper",2);
    A.equal(fitUpgrade(s,"mine"),"");
    A.equal(s.workshop.credits,17);A.equal(s.workshop.levels.mine,1);A.equal(s.inventario.count("copper"),0);
    s.inventario.add("copper",2);s.inventario.add("iron",1);
    const copperSlot=s.inventario.slots.findIndex(q=>q?.id==="copper");
    s.inventario.favorite(copperSlot);
    const quote2=upgradeQuote(s.workshop,"mine",s.inventario);
    A.equal(quote2.why,"evaMaterialsShort");A.equal(quote2.price,6);A.deepEqual(quote2.materials,{copper:2,iron:1});
    A.equal(fitUpgrade(s,"mine"),"evaMaterialsShort");A.equal(s.workshop.credits,17);A.equal(s.workshop.levels.mine,1);
    s.inventario.favorite(copperSlot);
    A.equal(fitUpgrade(s,"mine"),"");
    A.equal(s.workshop.credits,11);A.equal(s.workshop.levels.mine,2);
    A.equal(s.inventario.count("copper"),0);A.equal(s.inventario.count("iron"),0);
    A.equal(fitUpgrade(s,"mine"),"evaDone");
    s.saveToSlot(0);game.startGame(game.saves.get(0));
    A.equal(game.play.workshop.levels.mine,2);
    game.startGame();
  });
  check(
    "Taller: ramas normales y perforación se compran por niveles sin curar, gastar iolita ni cambiar Alondra",
    () => {
      game.state.seed = 123456789;
      game.startGame();
      const s = game.play;
      const planet = s.cuerpo;
      s.player.health = 61;
      s.player.shield = 33;
      s.player.jetFuel = 41;
      s.ship.fuel = 54;
      desk(s);
      s.inventario.add("iolite", 20);
      A.ok(fitUpgrade(s, "health"));
      A.equal(s.workshop.credits, 0);
      s.workshop.credits = 117;
      const balances = [];
      for (const id of BRANCHES.filter((q) => q !== "mine")) {
        A.equal(s.workshop.levels[id], 0);
        for (const price of [3, 6, 9]) {
          const pre = s.workshop.credits;
          A.equal(upgradeQuote(s.workshop, id).price, price);
          A.equal(fitUpgrade(s, id), "");
          A.equal(s.workshop.credits, pre - price);
          balances.push(pre - price);
        }
        A.equal(fitUpgrade(s, id), "evaDone");
      }
      s.inventario.add("copper", 4);
      s.inventario.add("iron", 1);
      A.equal(upgradeQuote(s.workshop, "mine", s.inventario).price, 3);
      A.equal(fitUpgrade(s, "mine"), "");
      A.equal(s.workshop.levels.mine, 1);
      A.equal(s.inventario.count("copper"), 2);
      A.equal(upgradeQuote(s.workshop, "mine", s.inventario).price, 6);
      A.equal(fitUpgrade(s, "mine"), "");
      A.equal(s.workshop.levels.mine, 2);
      A.equal(s.inventario.count("copper"), 0);
      A.equal(s.inventario.count("iron"), 0);
      A.equal(fitUpgrade(s, "mine"), "evaDone");
      A.equal(s.workshop.credits, 0);
      A.equal(s.inventario.count("iolite"), 20);
      A.deepEqual(
        [
          s.player.maxHealth,
          s.player.maxShield,
          s.player.maxJet,
          s.player.walkFactor,
          s.player.flightFactor,
          s.sia.cap,
        ],
        [160, 160, 160, 1.3, 1.3, 14],
      );
      A.deepEqual([s.player.health, s.player.shield, s.player.jetFuel, s.ship.fuel], [61, 33, 41, 54]);
      s.player.health = 153;
      s.player.shield = 127;
      s.player.jetFuel = 149;
      s.saveToSlot(0);
      game.startGame();
      s.saveToSlot(1);
      game.startGame(game.saves.get(0));
      A.deepEqual([s.player.health, s.player.shield, s.player.jetFuel, s.ship.fuel], [153, 127, 149, 54]);
      s.cargarCuerpo(s.sistema.porId[planet.id], true);
      A.deepEqual([s.player.health, s.player.shield, s.player.jetFuel, s.ship.fuel], [153, 127, 149, 54]);
      s.saveToSlot(2);
      game.startGame(game.saves.get(2));
      A.equal(s.player.maxJet, 160);
      A.equal(s.player.jetFuel, 149);
      desk(s);
      A.equal(s.player.shield, 127);
      game.startGame(game.saves.get(1));
      A.deepEqual(
        BRANCHES.map((id) => s.workshop.levels[id]),
        [0, 0, 0, 0, 0, 0, 0],
      );
      A.deepEqual(workshopRecord({ v: 1, credits: 12 }).levels, s.workshop.levels);
      A.equal(workshopRecord({ credits: -1, levels: { health: 88, tank: -8 } }).levels.health, 3);
      game.startGame();
    },
  );
  check(
    "Medidas físicas: cada nivel suma 10 % a marcha o a ambas componentes de vuelo; la autonomía aumenta 20 % por nivel sin gastar combustible de la nave",
    () => {
      const p = {
        seed: 21,
        widthTiles: 1024,
        width: 16384,
        heightTiles: 500,
        surfaceAt: () => 4096,
        tileAt: (x, y) => (y >= 256 ? 1 : 0),
      };
      const actor = (lv) => {
        const a = new Player(p, 150, 4096, lv);
        a.fx = { jet() {}, dust() {} };
        a.trail = { stamp() {} };
        a.onGround = true;
        return a;
      };
      function measure(lv, fly) {
        const a = actor(lv);
        for (let i = 0; i < 120; i++) a.stride(1 / 60, 1, false, fly ? 1 : 0);
        return [a.vx, a.vy];
      }
      const base = measure({}, false),
        flight = measure({}, true);
      for (let n = 0; n < 4; n++) {
        eq(measure({ walk: n }, false)[0], base[0] * (1 + 0.1 * n));
        eq(measure({ walk: n }, true)[0], flight[0]);
        eq(measure({ flight: n }, false)[0], base[0]);
        const f = measure({ flight: n }, true);
        eq(f[0], flight[0] * (1 + 0.1 * n));
        eq(f[1], flight[1] * (1 + 0.1 * n));
        const a = actor({ tank: n });
        let sec = 0;
        while (a.jetFuel > 0 && sec < 12) {
          a.stride(1 / 120, 0, false, 1);
          sec += 1 / 120;
        }
        eq(sec, (100 * (1 + 0.2 * n)) / 17, 1 / 120 + 0.0001);
      }
    },
  );
  check(
    "Escudo: conserva cuatro segundos de espera y +25/s. Rellenos respetan los nuevos máximos, la nave sigue a 100.",
    () => {
      game.startGame();
      const s = game.play;
      s.workshop.levels = { health: 3, shield: 2, walk: 1, flight: 2, tank: 3 };
      s.cargarCuerpo(s.cuerpo, false);
      const e = s.player;
      e.takeHit(18);
      A.equal(e.shieldRechargeDelay, 4);
      A.equal(e.shield, 122);
      e.service(2);
      A.equal(e.shield, 122);
      e.service(2);
      A.equal(e.shield, 122);
      e.service(0.5);
      eq(e.shield, 134.5);
      e.service(1);
      A.equal(e.shield, 140);
      e.jetFuel = 150;
      for (let i = 0; i < 30; i++) e.stride(1 / 60, 0, false, 0);
      eq(e.jetFuel, 160);
      e.health = 0;
      s.respawnPlayer();
      for(let tick=0;tick<126;tick++)s.stepGame(1/60,game.input);
      A.deepEqual([e.health, e.shield, e.jetFuel, s.ship.fuel], [160, 140, 160, 100]);
      const r = e.snapshot();
      e.restore({ ...r, health: 999, shield: 999, jetFuel: 999 });
      A.deepEqual([e.health, e.shield, e.jetFuel], [160, 140, 160]);
      game.startGame();
    },
  );

  check("Cargador 1.6.0: se instala en B-01 y la herramienta sube su techo en el sitio, sin tocar el calor", () => {
    game.startGame();
    const s = game.play;
    desk(s);
    s.workshop.credits = 3;
    s.sia.toggle();
    s.sia.waitRelease = false;
    s.sia.step(0.4, true);
    const hot = s.sia.heat;
    A.equal(s.sia.cap, 8);
    A.equal(fitUpgrade(s, "charger"), "");
    A.equal(s.workshop.levels.charger, 1);
    A.equal(s.workshop.credits, 0);
    A.equal(s.sia.cap, 10);
    A.equal(s.sia.heat, hot);
    A.ok(!s.sia.lock);
    // La segunda visita, con la misma ficha, conserva el cargador.
    const again = mod("supply_logic").newWorkshop(s.workshop);
    A.equal(again.levels.charger, 1);
    A.equal(mod("eva_upgrades").shotLimit(again.levels), 10);
    game.startGame();
  });
};
