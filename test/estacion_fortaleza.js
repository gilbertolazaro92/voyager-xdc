/** 1.6.3 · Estación fortaleza por dentro: plano propio, guarnición, cofres y registro. */
const A = require("node:assert/strict");
module.exports = ({ m, check }) => {
  const P = m["src/game/yard_plan.js"],
    B = m["src/game/blockade.js"],
    S = m["src/game/scene_game.js"],
    F = m["src/game/fort_inside.js"],
    W = m["src/game/fort_watch.js"],
    G = m["src/game/guardian_gate.js"],
    H = m["src/game/yard_hull.js"],
    C = m["src/game/vestige_chest.js"],
    ChestUI = m["src/game/vestige_panel.js"],
    Renderer = m["src/game/render.js"].PlanetRenderer,
    { makeSystem } = m["src/game/starsystem.js"],
    { YardVisit } = m["src/game/yard_visit.js"],
    { Inventory } = m["src/game/inventory.js"];

  const forts = (n = 60, step = 9973) =>
    Array.from({ length: n }, (_, i) => makeSystem((i + 1) * step, "normal"))
      .map((sys) => ({ sys, body: sys.bodies.find((b) => b.fortress) }))
      .filter((q) => q.body);

  check("Fortaleza interior: plano propio, otra semilla y otra paleta; el astillero solar no cambia", () => {
    const solar = P.makeYard(1234);
    A.equal(P.FORT_ID, "F0");
    A.equal(solar.id, "S0");
    A.equal(solar.fortress, false);
    A.ok(P.yardService("A-01",solar), "S0 debe conservar sus servicios");
    A.equal(solar.tint, "#e7a16a");
    A.notEqual(P.makeFortress({ id: "P2", seed: 77, name: "ZYX", fortress: true }, 1234).seed, solar.seed);
    for (const { sys, body } of forts()) {
      const f = P.makeFortress(body, sys.seed);
      A.notEqual(H.hullPlate(f),H.hullPlate(solar),"F0 debe dibujar un casco diferente a S0");
      A.equal(f.id, "F0");
      A.equal(f.fortress, true);
      A.equal(f.parent, body.id);
      A.equal(f.tint, P.FORT_TINT);
      A.ok(f.rooms.length >= 4, "fortaleza sin salas");
      for (const id of f.rooms) {
        A.ok(f.nodes[id], "sala sin nodo");
        A.equal(P.yardService(id,f),null,"F0 no debe contener tiendas ni servicios");
      }
      A.deepEqual(F.passcodeRooms(f,body),[],"las puertas no usan códigos");
      // Los anclajes llevan el id del plano, no el S0 histórico.
      for (const id of Object.keys(f.nodes))
        for (const a of f.nodes[id].anchors) A.ok(a.id.startsWith("F0/"), "anclaje con id ajeno: " + a.id);
      // El mismo cuerpo da siempre el mismo plano; otro cuerpo del mismo sistema, otro.
      A.deepEqual(P.makeFortress(body, sys.seed), f);
    }
    const sys = forts(1, 4242)[0];
    const other = sys.sys.bodies.find((b) => b.kind === "planeta" && b.id !== sys.body.id);
    if (other) A.notEqual(P.makeFortress(other, sys.sys.seed).seed, P.makeFortress(sys.body, sys.sys.seed).seed);
  });

  check("Fortaleza interior: guarnición por peligro y extensión en todos los cuartos y pasillos", () => {
    A.ok(F.fortGuardRooms(P.makeFortress({id:"PX",seed:9,name:"PX",fortress:true},3)).includes("A"));
    const soft = { id: "P1", fortress: true, danger: 0, widthTiles: 320, seed: 5 },
      hard = { id: "P2", fortress: true, danger: 2, widthTiles: 704, seed: 6 };
    A.equal(F.guardCount(soft), 1);
    A.ok(F.guardCount(hard) >= F.guardCount(soft));
    A.ok(F.guardCount(hard) <= 2);
    for (const { sys, body } of forts()) {
      const f = P.makeFortress(body, sys.seed),
        g = F.fortGuards(f, body);
      A.ok(g && g.guards, "fortaleza sin guarnición");
      const need = F.fortGuardRooms(f);
      A.deepEqual(Object.keys(g.guards).sort(), [...need].sort());
      for (const id of need) {
        A.equal(g.guards[id].hp, g.guards[id].n * F.GUARD_HP);
        A.ok(g.guards[id].hp > 0);
        A.ok(["lab","dome","loom","spool"].includes(g.guards[id].kind),"tipo fuera de los custodios de mazmorra");
      }
    }
    A.equal(F.fortGuards(P.makeYard(7), soft), null, "el astillero solar no lleva guarnición");
  });

  check("Fortaleza interior: el botín aleatorio de metales y minerales se guarda y se recoge", () => {
    const {sys,body}=forts(32,1911)[0],def=P.makeFortress(body,sys.seed),
      room=F.fortGuardRooms(def).find(id=>def.nodes[id]),
      roll=F.rollFortLoot(def,body,room,0,92);
    A.deepEqual(roll,F.rollFortLoot(def,body,room,0,92),"el loot de un mismo vigía cambió al volver a cargar");
    A.ok(F.FORT_LOOT_POOL.includes(roll.kind)&&roll.n>=1&&roll.n<=3,"drop fuera del pool o cantidad inválida");
    const saved=F.saveFortLoot({},body.id,{[room]:[roll]},def);
    A.deepEqual(F.fortLoot(saved,body.id,def)[room],[roll],"el drop no sobrevivió al guardado");
    const y=new YardVisit(def,{},null,null,[],null,body,saved[body.id]);
    y.stage="walk";y.node=room;y.eva.x=roll.x;
    y.fortLoot[room][0].y=-3;y.fortLoot[room][0].vy=0;
    const inv=new Inventory(),s={sia:new (m["src/game/field_combat.js"].ScrewUnit)({mode:"fuego"},8),
      player:y.eva,inventario:inv,progreso:saved,
      game:{i18n:{language:"es",t:k=>k},audio:{tone(){},play(){}}},hud:{toast(){}}};
    W.stepFort(s,y,0.02,false);
    A.equal(inv.count(roll.kind),roll.n,"EVA no recogió el material al tocarlo");
    A.equal(y.fortLoot[room].length,0,"el material recogido sigue dibujándose en el suelo");
    A.equal(F.fortLoot(s.progreso,body.id,def)[room],undefined,"el material recogido reaparecería tras cargar");
  });

  check("Fortaleza interior: el Alcaudón queda fijado en FUEGO al entrar y al reanudar", () => {
    const u={mode:"broca",padAim:{x:1},stopped:false,interrupt(){this.stopped=true;} };
    A.equal(F.forceFortressWeapon(u),true);
    A.equal(u.mode,"fuego"); A.equal(u.padAim,null); A.equal(u.stopped,true);
    u.stopped=false;
    A.equal(F.forceFortressWeapon(u),false,"no debe reiniciar cada fotograma");
    A.equal(u.stopped,false,"interrumpió un arma ya preparada");
  });

  check("Fortaleza interior: puertas sin contraseña y los combates se activan al entrar", () => {
    const { sys, body } = forts(1, 1919)[0], def = P.makeFortress(body, sys.seed);
    A.deepEqual(F.passcodeRooms(def, body), [], "F0 no debe generar acertijos de acceso");
    A.deepEqual(F.fortGuardRooms(def), [...def.rooms, "A", "B"]);
    for(const id of F.fortGuardRooms(def)){
      const y={def,body,stage:"walk",node:id,progresoRecord:{},fortHp:{}};
      A.ok(W.guardHere(y), "zona sin encuentro: "+id);
    }
    A.equal(G.fortGateAvailable({def,body,stage:"walk",node:"B-01"}), false,
      "las puertas son de proximidad y no exigen código");
    // Muelle y vestíbulo son los únicos tramos seguros.
    for(const id of ["D0","H0"]){
      const y={def,body,stage:"walk",node:id,progresoRecord:{},fortHp:{}};
      A.equal(W.guardHere(y),null,"zona inicial debería quedar segura: "+id);
    }
  });

  check("Fortaleza interior: botín propio — dos materiales distintos y nada de munición por cofre", () => {
    for (const { sys, body } of forts(24)) {
      const f = P.makeFortress(body, sys.seed),
        chests = F.fortChests(f, body);
      A.ok(chests.length >= 2 && chests.length <= 4, "cofres fuera de la tabla");
      const rooms = chests.map((c) => c.room);
      A.equal(new Set(rooms).size, rooms.length, "dos cofres en la misma sala");
      for (const c of chests) {
        A.ok(F.FORT_BOX_MATERIALS.includes(c.material));
        A.ok(F.RARE.includes(c.rare));
        A.notEqual(c.material,c.rare,"el cofre repitió el mismo material");
        A.ok(c.n >= 1 && c.n <= 3 && c.m >= 1 && c.m <= 3);
        A.equal(Object.hasOwn(c,"ammo"),false,"el cofre aún sortea munición");
        A.ok(Number.isInteger(c.x) && c.x > 0);
      }
      // Determinista y sin tocar tiradas ajenas.
      A.deepEqual(F.fortChests(f, body), chests);
    }
  });

  check("Fortaleza interior: lo derrotado no se repite y el registro se sanea", () => {
    const { sys, body } = forts(1, 555)[0],
      f = P.makeFortress(body, sys.seed),
      id = body.id;
    let rec = {};
    A.equal(F.fortCleared(rec, id, f), false);
    A.deepEqual(F.cleanedRooms(rec, id, f), []);
    rec = F.markInside(rec, id, { room: "M-02" });
    rec = F.markInside(rec, id, { room: "B-01" });
    A.deepEqual(F.cleanedRooms(rec, id, f), ["B-01", "M-02"]);
    // Repetir no duplica ni desordena.
    rec = F.markInside(rec, id, { room: "M-02" });
    A.deepEqual(F.cleanedRooms(rec, id, f), ["B-01", "M-02"]);
    rec = F.markInside(rec, id, { room: "M-01" });
    A.equal(F.fortCleared(rec, id, f), false, "faltan salas y pasillos por limpiar");
    for(const room of F.fortGuardRooms(f))rec=F.markInside(rec,id,{room});
    A.equal(F.fortCleared(rec, id, f), true);
    // Cofres abiertos: enteros, sin repetir, ordenados.
    let r2 = F.markInside({}, id, { box: 2 });
    r2 = F.markInside(r2, id, { box: 0 });
    A.deepEqual(F.openedBoxes(r2, id, 4), [0, 2]);
    // Basura de una partida vieja: salas inventadas, negativos y texto.
    const junk = { [id]: { inside: { cleared: ["Z-99", "M-01", "M-01", 7, null], boxes: [-1, 0, 0, 99, "1"] } } };
    A.deepEqual(F.cleanedRooms(junk, id, f), ["M-01"]);
    A.deepEqual(F.openedBoxes(junk, id, 4), [0]);
    // El registro no muta el de entrada.
    const before = JSON.stringify(rec);
    F.markInside(rec, id, { room: "A-01" });
    A.equal(JSON.stringify(rec), before);
    A.ok(F.fortLine(rec, id, f, false).length > 0);
  });

  check("Fortaleza interior: los cofres dan materiales, nunca munición; lo no cabido persiste", () => {
    const { sys, body } = forts(1, 777)[0],
      f = P.makeFortress(body, sys.seed),
      c = F.fortChests(f, body).find(q => q.n >= 2) || F.fortChests(f, body)[0],
      makeState = (progreso = {}) => {
        const s = {
          inventario: new Inventory(),
          alcaudon: { installed: true, laser: 0, missiles: 0 },
          cuerpo: body,
          progreso,
          game: { i18n: { language: "es" }, audio: { play() {} }, touch: { setActive() {} } },
          yard: { def: f, body, progresoRecord: progreso[body.id] || {}, walk: true, stage: "walk", node: c.room },
        };
        s.yard.eva = { x: c.x };
        return s;
      },
      s = makeState();
    A.ok(W.openFortBox(s, c.ix), "no abrió el cofre");
    A.equal(s.supplyModal.kind, "chest");
    A.equal(s.supplyModal.fort, true);
    let v = C.chestView(s);
    A.ok(v && v.fort, "la vista no reconoce el cofre fuerte");
    A.equal(v.slots.length, 2);
    A.equal(v.slots[0].id, c.material);
    A.equal(v.slots[1].id, c.rare);
    A.ok(v.slots.every(q => !["laser","missiles"].includes(q.id)), "apareció munición como botín");
    // Sacar parte y llenar el saco: el material restante no se pierde ni se recarga.
    A.equal(C.moveBox(s, 1), 1);
    s.inventario.slots = Array.from({ length: 16 }, () => ({ id: "wood", n: 64 }));
    A.equal(C.moveBox(s, 64), 0, "el material debería permanecer con el saco lleno");
    A.ok(W.openFortBox(s, c.ix), "no reabrió el cofre parcialmente saqueado");
    let reopened = C.chestView(s);
    A.equal(reopened.slots[0].n, c.n - 1, "reapareció el material ya retirado");
    A.equal(reopened.slots[1].n, c.m, "se alteró la segunda pila");
    A.ok(reopened.slots.every(q => !["laser","missiles"].includes(q.id)));
    s.inventario.slots[15] = null;
    A.equal(C.moveBox(s, 64), c.n - 1);
    // Saco lleno: el segundo material tampoco se pierde ni marca el cofre como abierto.
    s.inventario.slots = Array.from({ length: 16 }, () => ({ id: "wood", n: 64 }));
    A.equal(C.moveBox(s, 64), 0);
    A.deepEqual(F.openedBoxes(s.progreso, body.id, 4), []);
    A.ok(W.openFortBox(s, c.ix), "no reabrió el cofre con material que no cabía");
    const materialLeft = C.chestView(s);
    A.equal(materialLeft.slots.length, 1);
    A.equal(materialLeft.slots[0].n, c.m, "el segundo material no cabido se perdió o duplicó");
    s.inventario.slots[15] = null;
    A.ok(C.moveBox(s, 64) > 0);
    A.equal(s.supplyModal, null, "al vaciar el cofre debe cerrarse el panel para no bloquear la partida");
    A.equal(s.fortBoxLive, null, "no debe quedar una consola vacía activa");
    A.deepEqual(F.openedBoxes(s.progreso, body.id, 4), [c.ix]);
    A.deepEqual(F.openedBoxes(s.yard.progresoRecord, body.id, 4), [c.ix], "el estado de la visita debe sincronizar el cofre vacío");
    A.equal(W.openFortBox(s, c.ix), false, "no debe volver a abrir ni regenerar un cofre ya vaciado");
    A.equal(s.supplyModal, null);
    // Guardia frente a una partida vieja que restaure un modal sin botín: cierra
    // el panel invisible antes de renderizar, en vez de ocultar el escenario.
    s.supplyModal = { kind: "chest", fort: true, index: 0, rects: [] };
    ChestUI.stepChest(s, {}, null, null);
    A.equal(s.supplyModal, null, "un modal de cofre ya vacío debe autocerrarse");

    // Un guardado antiguo que aún tenga misiles se migra a material, nunca vuelve al panel.
    const legacy = F.saveFortBoxRemaining({}, body.id, c.ix,
        [{ id: "missiles", n: 2, ac: true }, { id: c.rare, n: c.m, ac: false }]),
      oldState = makeState(legacy);
    A.ok(W.openFortBox(oldState, c.ix));
    const oldView = C.chestView(oldState);
    A.equal(oldView.slots[0].id, c.material);
    A.equal(oldView.slots[0].n, 2);
    A.ok(oldView.slots.every(q => !["laser","missiles"].includes(q.id)));
    A.equal(F.fortBoxRemaining(oldState.progreso, body.id, c.ix)[0].id, c.material);
  });

  check("Órbita: la silueta F0 aparece sólo en su planeta y queda fija respecto al disco", () => {
    const calls = [],
      view = Object.create(Renderer.prototype),
      ctx = { fillRect() {}, save() {}, restore() {} };
    Object.assign(view, { w: 240, h: 140, stars: [], starsFar: [], parent: null, moons: [],
      planet: { biomeBlendAt: () => "TEMPLATE" }, fortress: true, drawStars() {},
      drawFortressStation(_ctx, radius, top) { calls.push([radius, top]); } });
    view.drawSpace(ctx, 2100, 20, 0);
    view.drawSpace(ctx, 2100, 9000, 73);
    A.equal(calls.length, 2);
    A.deepEqual(calls[0], calls[1], "la estación deriva con la cámara o con el tiempo");
    view.fortress = false;
    calls.length = 0;
    view.drawSpace(ctx, 2100, 20, 0);
    A.equal(calls.length, 0, "la silueta F0 apareció en un planeta normal");
    view.drawSpace(ctx, 2100, 20, 0, true);
    A.equal(calls.length, 1, "el cuerpo activo no reactivó la silueta tras volver a la órbita");
    calls.length = 0;
    view.drawSpace(ctx, 2100, 20, 0, false);
    A.equal(calls.length, 0, "un planeta normal no debe dibujar la estación aunque el renderer antiguo lo recordara");
  });

  check("Render orbital: las filas cacheadas conservan exactamente el arco y el preset no crea copias por frame", () => {
    const view=Object.create(Renderer.prototype);Object.assign(view,{w:240,h:140,presetSource:null,preset:{}});
    const rows=view.spaceArcRows(420,92),expected=[],cx=view.w/2,cy=92+420;
    for(let y=0;y<view.h;y++){
      const dy=y-cy,rr=420*420-dy*dy;if(rr<=0)continue;
      const half=Math.sqrt(rr);if(half<1)continue;
      const x0=Math.round(cx-half),x1=Math.round(cx+half);if(x1<0||x0>=view.w)continue;
      const left=Math.max(0,x0);
      expected.push({y,left,width:Math.min(view.w,x1)-left,depth:Math.max(0,Math.min(1,(y-92)/Math.max(1,view.h-92)))});
    }
    A.deepEqual(rows,expected,"la caché del arco debe conservar la geometría de cada fila");
    A.strictEqual(view.spaceArcRows(420,92),rows,"las mismas dimensiones deben reutilizar la caché");
    const profile={cloudLayers:0,ridgeLayers:1,tileVariants:1,starCount:0};
    view.setPreset(profile);const saved=view.preset;view.setPreset(profile);
    A.strictEqual(view.preset,saved,"el preset no debe reconstruirse en cada frame");
    A.equal(view.preset.starCount,0,"la calidad personalizada de cero estrellas se perdió");
  });

  check("Fortaleza: salir de F0 conserva el permiso de aterrizaje, la vida de vigías y el progreso interior", () => {
    const { sys, body } = forts(1, 1883)[0],
      def = P.makeFortress(body, sys.seed),
      id = body.id,
      room = Object.keys(F.fortGuards(def, body).guards)[0],
      spec = F.fortGuards(def, body).guards[room],
      hp = Array(spec.n).fill(F.GUARD_HP);
    hp[0] = 9;
    const record = { [id]: { cleared: ["ships", "sats", "guns"], inside: { cleared: ["M-01"], boxes: [0] }, custom: 7 } },
      plan = { body: id, phases: B.PHASES },
      scene = {
        cuerpo: body,
        yard: { def, body, fortHp: { [room]: hp } },
        progreso: record,
        progresoActual() {
          const old = this.progreso[id];
          return { cleared: old.cleared, inside: { ...old.inside, loot: { "M-02": [] } }, seen: ["D0"] };
        },
      };
    A.equal(S.GameScene.prototype.guardarProgresoFortalezaActiva.call(scene), true);
    A.deepEqual(scene.progreso[id].cleared, ["ships", "sats", "guns"]);
    A.deepEqual(scene.progreso[id].inside.cleared, ["M-01"]);
    A.deepEqual(scene.progreso[id].inside.boxes, [0]);
    A.deepEqual(scene.progreso[id].inside.loot, { "M-02": [] });
    A.deepEqual(F.fortGuardHealth(scene.progreso, id, def, body)[room], hp);
    A.equal(scene.progreso[id].custom, 7);
    A.equal(B.canLand(scene.progreso, plan), true, "la visita F0 volvió a sellar el planeta");
  });

  check("Fortaleza interior: sólo se aborda con la órbita limpia, en el espacio y sin visita abierta", () => {
    const plan = { body: "P2", phases: [], total: 0 },
      base = { ship: { state: "space" }, yard: null, viaje: null, air: null, paused: false, invOpen: false, mapaAbierto: false };
    A.equal(F.canBoardFort(base, plan, true), true);
    A.equal(F.canBoardFort(base, plan, false), false, "sin órbita limpia no se aborda");
    A.equal(F.canBoardFort({ ...base, ship: { state: "landed" } }, plan, true), false);
    A.equal(F.canBoardFort({ ...base, yard: {} }, plan, true), false);
    A.equal(F.canBoardFort({ ...base, viaje: {} }, plan, true), false);
    A.equal(F.canBoardFort({ ...base, paused: true }, plan, true), false);
    A.equal(F.canBoardFort(base, null, true), false, "un mundo que no es fortaleza no se aborda");
    A.equal(F.fortOf({}, { kind: "luna", fortress: true }), null);
  });

  check("Fortaleza interior: el disparo tiene trazador visible y el vigía ataca también a quemarropa", () => {
    const { sys, body } = forts(1, 1771)[0],
      f = P.makeFortress(body, sys.seed),
      W = m["src/game/fort_watch.js"],
      Unit = m["src/game/field_combat.js"].ScrewUnit,
      room = F.fortGuardRooms(f).find((id) => f.nodes[id]),
      y = { def:f, body, progresoRecord:{}, stage:"walk", walk:true, node:room,
        eva:{x:0,facing:1}, fortGuard:null, clock:0, cell:f.nodes[room] },
      slot = W.guardSlot(y),
      u = new Unit({mode:"fuego"},8);
    y.eva.x=slot-12; u.waitRelease=false;
    let hits=0;
    const s={sia:u,player:{health:100,shield:0,takeHit(n){hits+=n;}},progreso:{},
      game:{i18n:{t:k=>k},audio:{tone(){},play(){}}},hud:{toast(){}}};
    W.stepFort(s,y,0.02,true);
    A.equal(y.eva.facing,1,"EVA quedó de espaldas al vigía que tiene delante");
    A.ok(y.fortGuard?.bolts?.length,"al disparar no se creó una bala móvil");
    A.equal(Math.sign(y.fortGuard.bolts[0].vx),1,"el proyectil no avanzó hacia el vigía");
    let visiblePulse=null;
    for(let i=0;i<90;i++){
      W.stepFort(s,y,0.02,false);
      visiblePulse ||= y.fortGuard?.units?.find(z=>z.pulse)?.pulse||null;
    }
    A.ok(visiblePulse&&Number.isFinite(visiblePulse.vx+visiblePulse.vy),"el disparo enemigo no apareció como proyectil visible");
    A.ok(hits>0,"el vigía no atacó dentro de su alcance a corta distancia");
  });

  check("Fortaleza interior: los vigías patrullan y persiguen a EVA al detectarla", () => {
    const {sys,body}=forts(1,1903)[0],
      def=P.makeFortress(body,sys.seed),
      y=new YardVisit(def,{},null,null,[],null,body,{}),
      room=F.fortGuardRooms(def).find(id=>def.nodes[id]?.type==="room")||F.fortGuardRooms(def)[0],
      W=m["src/game/fort_watch.js"],
      Unit=m["src/game/field_combat.js"].ScrewUnit;
    y.stage="walk";y.node=room;
    const s={sia:new Unit({mode:"fuego"},8),player:y.eva,progreso:{},
      game:{i18n:{t:k=>k},audio:{tone(){},play(){}}},hud:{toast(){}}};
    let before=W.guardSlot(y);
    y.eva.x=Math.abs(before-15)>Math.abs(y.cell.width-15-before)?15:y.cell.width-15;
    for(let i=0;i<50;i++)W.stepFort(s,y,0.02,false);
    const patrolled=W.guardSlot(y);
    A.notEqual(patrolled,before,"el vigía no patrulló cuando EVA estaba lejos");
    y.eva.x=Math.max(15,Math.min(y.cell.width-15,patrolled+(patrolled<y.cell.width/2?100:-100)));
    before=Math.abs(y.eva.x-W.guardSlot(y));
    for(let i=0;i<20;i++)W.stepFort(s,y,0.02,false);
    A.ok(Math.abs(y.eva.x-W.guardSlot(y))<before,"el vigía detectó a EVA pero no la persiguió");
  });

  check("Fortaleza interior: dos vigías tienen posición, vida y ataques independientes", () => {
    const {sys,body:base}=forts(32,1909)[0],body={...base,danger:2,widthTiles:704},
      def=P.makeFortress(body,sys.seed),
      room=F.fortGuardRooms(def).find(id=>def.nodes[id]?.type==="room")||F.fortGuardRooms(def)[0],
      y=new YardVisit(def,{},null,null,[],null,body,{}),
      Unit=m["src/game/field_combat.js"].ScrewUnit;
    y.stage="walk";y.node=room;
    const g=W.guardHere(y);
    A.ok(g,"no se creó la guarnición de la sala elegida ("+room+")");
    A.ok(y.fortGuard,"no se inicializó el estado individual de los enemigos");
    const units=y.fortGuard.units;
    A.equal(g.n,2,"la sala de peligro alto debe tener dos unidades");
    A.ok(Math.abs(units[0].x-units[1].x)>=50,"los enemigos aparecen superpuestos");
    // EVA queda en el extremo de uno: un disparo debe reducir sólo su propia vida.
    const target=units[0],other=units[1],roomHp=y.fortHp[room];
    y.eva.x=target.x>other.x?target.x+80:target.x-80;
    A.ok(y.eva.x>15&&y.eva.x<y.cell.width-15,"la prueba no encontró sitio para EVA");
    const s={sia:{mode:"fuego",waitRelease:false,step:(dt,held)=>held},player:y.eva,progreso:{},
      game:{i18n:{t:k=>k},audio:{tone(){},play(){}}},hud:{toast(){}}};
    W.stepFort(s,y,0.02,true);
    const bolt=y.fortGuard.bolts[0],combat=m["src/game/field_combat.js"];
    A.ok(bolt,"el arma no creó un proyectil móvil");
    A.equal(Math.round(Math.hypot(bolt.vx,bolt.vy)),combat.SUIT_BOLT_SPEED,"la velocidad no coincide con los tiros planetarios");
    A.equal(roomHp[target.index],F.GUARD_HP,"el proyectil no debe aplicar daño instantáneo");
    for(let i=0;i<24;i++)W.stepFort(s,y,0.02,false);
    A.equal(roomHp[target.index],F.GUARD_HP-combat.SHOT_DAMAGE,"el disparo no alcanzó a su objetivo individual");
    A.equal(roomHp[other.index],F.GUARD_HP,"el mismo disparo dañó también al segundo enemigo");
    // Dejamos al mismo blanco con un tiro de vida para aislar la animación de baja.
    roomHp[target.index]=combat.SHOT_DAMAGE;
    W.stepFort(s,y,0.02,true);
    for(let i=0;i<24;i++)W.stepFort(s,y,0.02,false);
    A.equal(roomHp[target.index],0,"el vigía no cayó con el impacto final");
    A.ok(y.fortGuard.bursts.length===1&&y.fortGuard.bursts[0].t>=0,"la derrota no generó una animación de explosión");

    // En una visita nueva, ambos apuntan y alcanzan a EVA por separado.
    const y2=new YardVisit(def,{},null,null,[],null,body,{}),room2=room;
    y2.stage="walk";y2.node=room2;
    const g2=W.guardHere(y2);
    A.ok(g2,"la segunda visita no restauró sus dos enemigos");
    const middle=Math.round((g2.units[0].x+g2.units[1].x)/2);
    y2.eva.x=middle;y2.eva.shield=0;y2.eva.health=100;
    let damage=0;
    const s2={sia:new Unit({mode:"fuego"},8),player:{...y2.eva,takeHit(n){damage+=n;}},progreso:{},
      game:{i18n:{t:k=>k},audio:{tone(){},play(){}}},hud:{toast(){}}};
    y2.eva=s2.player;
    for(let i=0;i<110;i++)W.stepFort(s2,y2,0.02,false);
    A.ok(damage>=2*16,"no atacaron los dos vigías por separado (daño="+damage+")");
    A.ok(y2.fortGuard?.units?.every(z=>Number.isFinite(z.x)),"a un vigía le falta posición propia");
  });

  check("Fortaleza interior: recibir un pulso al tocar al vigía no bloquea la visita", () => {
    const {sys,body}=forts(1,1907)[0],
      def=P.makeFortress(body,sys.seed),
      y=new YardVisit(def,{},null,null,[],null,body,{}),
      room=F.fortGuardRooms(def).find(id=>def.nodes[id]),
      W=m["src/game/fort_watch.js"],
      Unit=m["src/game/field_combat.js"].ScrewUnit;
    y.stage="walk";y.node=room;y.eva.x=W.guardSlot(y);y.eva.shield=0;
    const before=y.eva.health,
      s={sia:new Unit({mode:"fuego"},8),player:y.eva,progreso:{},
        game:{i18n:{t:k=>k},audio:{tone(){},play(){}}},hud:{toast(){}}};
    for(let i=0;i<70;i++)W.stepFort(s,y,0.02,false);
    A.ok(y.eva.health<before,"el vigía no alcanzó al EVA en contacto");
    A.ok(y.eva.health>0,"el caso de prueba debía aislar el primer impacto, no la derrota");
  });

  check("Fortaleza interior: la sala se cierra con el gatillo de siempre y la guarnición contesta", () => {
    const { sys, body } = forts(1, 313)[0],
      f = P.makeFortress(body, sys.seed),
      y = {
        def: f,
        body,
        progresoRecord: {},
        stage: "walk",
        walk: true,
        node: F.fortGuardRooms(f).find((id) => f.nodes[id]),
        eva: { x: 40, facing: 1 },
        fortGuard: null,
        clock: 0,
      };
    y.cell = f.nodes[y.node];
    const g = W.guardHere(y);
    A.ok(g, "sala sin vigía");
    const slot = W.guardSlot(y);
    A.ok(slot > 0 && slot < y.cell.width);
    y.eva.x = slot - 20;
    A.equal(W.fortNear(y)?.to, "guard", "el vigía no se da por alcanzable");
    const s = {
      sia: { mode: "fuego", step: () => true },
      game: { i18n: { t: (k) => k }, audio: { tone() {}, play() {} } },
      hud: { toast() {} },
      progreso: {},
    };
    let changed = false;
    for (let i = 0; i < 40 && W.guardHere(y); i++) changed = W.stepFort(s, y, 0.02, true) || changed;
    A.equal(W.guardHere(y), null, "el vigía no cayó");
    A.equal(changed, true);
    A.ok(F.cleanedRooms(s.progreso, body.id, f).includes(y.node), "la sala limpia no se apuntó");
    A.equal(W.guardHere(y), null, "un vigía derrotado no vuelve");
    const resumed = { ...y, progresoRecord: s.progreso[body.id], fortHp: {}, fortGuard: null };
    A.equal(W.guardHere(resumed), null, "una sala limpia no debe regenerar su dron tras cargar la partida");
  });

  check("Fortaleza: al ser expulsado de F0, la órbita conserva reentrada directa a la estación", () => {
    const { sys, body } = forts(1, 881)[0],
      plan = B.blockadePlan(sys, body),
      fases = plan.phases.map(q => q.key),
      s = {
        cuerpo: body, sistema: sys, progreso: { [body.id]: { cleared: [], inside: { cleared: ["A-01"] } } },
        yard: { def: { fortress: true }, ship: { fuel: 63 } },
        player: { health: 11, shield: 4, maxHealth: 100, maxShield: 100, returnGrace: 0, shieldRechargeDelay: 0, jetFuel: 20, maxJet: 50 },
        game: { audio: { play() {} }, i18n: { t: k => k } },
        hud: { toast() {} },
        guardarProgresoFortalezaActiva() { return true; },
        cargarCuerpo(c, orbit, crew) {
          this.yard = null; this.ship = { state: "space" }; this.view = { fortress: c.fortress };
          this.arrival = { body: c, orbit, crew };
        },
      };
    S.GameScene.prototype.yardDefeat.call(s);
    A.deepEqual(s.progreso[body.id].cleared, fases, "la salida no debe volver a sellar la órbita conquistada");
    A.deepEqual(s.progreso[body.id].inside.cleared, ["A-01"], "expulsar a EVA no debe borrar el progreso interior");
    A.equal(s.arrival.orbit, true);
    A.equal(s.view.fortress, true, "la vista orbital debe seguir reconociendo F0");
    A.equal(F.canBoardFort(s, plan, B.canLand(s.progreso, plan)), true, "debe poder volver a abordar sin repetir el asedio");
  });

  check("Fortaleza interior: la puerta se anima sin código y queda sellada hasta limpiar la sala", () => {
    const {sys,body}=forts(1,901)[0], def=P.makeFortress(body,sys.seed),
      room=def.rooms.find(id=>def.nodes[id].doors.length),
      y=new YardVisit(def,{},null,null,[],null,body,{});
    y.stage="walk"; y.node=room; y.eva.x=def.nodes[room].doors[0].x; y.doorFlash=0;
    const door=def.nodes[room].doors[0];
    A.ok(W.guardHere(y),"la sala de combate no despertó");
    y.step(0,0,false,true,{yard:y,game:{audio:{play(){}},touch:{setActive(){}}}});
    A.equal(y.node,room,"la puerta dejó abandonar una sala en combate");
    const cleared=F.markInside({},body.id,{room}); y.progresoRecord=cleared[body.id];
    y.step(0,0,false,true,{yard:y,game:{audio:{play(){}},touch:{setActive(){}}}});
    A.equal(y.node,door.to,"la puerta no se abrió al limpiar la sala");
  });
};
