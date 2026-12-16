/** Regresión de integración; opera sobre el bundle y los mismos mandos de una partida normal. */
module.exports = ({ game, check, frames, waitFor, press, release, tap, board }) => {
  const ok = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const near = (a, b, e = 0.0001) =>
    ok(Number.isFinite(a + b) && Math.abs(a - b) < e, `${a} no coincide con ${b}`);
  const fresh = () => {
    game.state.seed = 123456789;
    game.state.planetType = "normal";
    game.startGame(null);
    frames(15);
    return game.play;
  };
  check("un solo piloto y una sola locomoción; cancelación y guardas de esclusa", () => {
    const s = fresh(),
      h = s.ship,
      p = s.player;
    ok(!h.launch() && !h.exit() && !h.land(), "maniobra sin piloto");
    tap("e");
    ok(h.phase === "approach", "sin aproximación");
    tap("e");
    ok(h.free, "no canceló");
    p.putOnSurface(h.doorFoot - 20);
    tap("e");
    waitFor(() => h.phase === "boarding");
    ok(!h.launch() && !h.exit(), "abrió en rampa");
    const x = p.x;
    press("arrowright");
    press("arrowup");
    frames(15);
    release("arrowright");
    release("arrowup");
    ok(p.x !== x && !p.power && !s.rayo, "pie libre en pasarela");
    waitFor(() => h.seated);
    ok(!h.visibleEVA && p.aboard && h.pilot === 1, "doble EVA");
    tap(" ");
    waitFor(() => h.phase === "flight");
    tap("e");
    ok(h.phase === "flight" && !h.exit() && !h.launch(), "salida en vuelo");
    press("arrowright");
    press("arrowup");
    frames(160);
    release("arrowright");
    release("arrowup");
    frames(260);
    const y = h.y,
      xh = h.x;
    frames(180);
    near(h.y, y, 1.2);
    near(h.x, xh, 0.1);
    ok(h.x !== s.planet.spawnX && h.gear === 0, "vuelo libre");
    tap(" ");
    waitFor(() => h.seated);
    near(h.x, xh, 0.5);
    ok(h.trips === 1, "no aterrizó aquí");
    tap("e");
    waitFor(() => h.free);
    near(p.y, p.groundAt(p.x), 0.05);
    const boots = p.y;
    tap(" ");
    frames(30);
    ok(p.y < boots - 6, "no salta al salir");
  });
  check("guardar/cargar en las quince fases conserva el siguiente paso de la maniobra", () => {
    const s = fresh(),
      seen = new Set();
    // El reloj de fixtures suele avanzar 16,7 ms por fotograma. A veces corresponde a
    // DOS pasos fijos: cotejar exactamente el siguiente paso, tanto antes como tras la carga.
    function nextPhysics() {
      const dt=game.engine.fixedStep, before=s.time;
      frames(1,1000*dt);
      near(s.time-before,dt,1e-7);
    }
    function resume() {
      const q = JSON.parse(JSON.stringify(s.captureState())),
        phase = q.ship.phase;
      seen.add(phase);
      const x = s.player.x,
        y = s.player.y;
      nextPhysics();
      const ref = {
        phase: s.ship.phase,
        y: s.ship.y,
        v: s.ship.vy,
        ratio: s.ship.ramp,
        pilot: s.ship.pilot,
        px: s.player.x,
        py: s.player.y,
      };
      game.startGame(q);
      ok(s.ship.phase === phase, "carga cambió " + phase);
      near(s.player.x, x, 0.05);
      near(s.player.y, y, 0.05);
      nextPhysics();
      ok(s.ship.phase === ref.phase, "no continúa");
      near(s.ship.y, ref.y, 0.01);
      near(s.ship.vy, ref.v, 0.01);
      near(s.ship.ramp, ref.ratio);
      near(s.ship.pilot, ref.pilot);
      near(s.player.x, ref.px, 0.02);
      near(s.player.y, ref.py, 0.02);
    }
    function at(k, n = 5) {
      waitFor(() => s.ship.phase === k, 850);
      frames(n);
      resume();
    }
    at("outside");
    tap("e");
    at("approach", 2);
    at("boarding", 35);
    at("closing", 23);
    at("ready");
    tap(" ");
    at("ignition", 30);
    at("lift", 62);
    at("flight", 30);
    tap(" ");
    at("braking", 10);
    at("descent", 32);
    at("flare", 19);
    at("touchdown", 23);
    at("landed");
    tap("e");
    at("opening", 40);
    at("disembark", 34);
    waitFor(() => s.ship.free);
    ok(seen.size === 15, "faltan fases: " + [...seen]);
  });
  check("EVA: 30 pasos (500 ms) continuos de stick antes del empuje; ni se suman gestos ni se frena la marcha", () => {
    const s=fresh(), c=game.controls, t=game.touch, p=s.player, f=p.jetFuel, x=p.x;
    const step=n=>{for(let j=0;j<n;j++){
      const dt=game.engine.fixedStep;game.engine.beforeStep(dt);s.update(dt,game.input);game.input.endStep();game.engine.onStep();
    }};
    const down=(dy,dx=0)=>Object.assign(t.stick,{active:true,id:7,dy,dx});
    try {
      down(-.89,.44);step(24);ok(p.x!==x && !p.jetActive && p.jetFuel===f,"espera bloqueó la marcha o gastó combustible");
      t.dropStick(true);down(-.89); // el mismo id, sin ningún paso entre suelta y nuevo contacto
      step(30);ok(!p.power && p.jetFuel===f,"el segundo gesto heredó la espera");
      step(1);near(p.power,.89);near(f-p.jetFuel,.89*17/60);
      t.onStickAxis(.08,true);t.stick.dy=-.08;step(1);ok(!p.jetActive,"no cortó al centrar");
      down(-1);step(26);s.paused=true;step(60);s.paused=false;down(-1);step(29);ok(!p.power,"arranque pendiente al cerrar la pausa");
      step(2);near(p.power,1);t.dropStick();step(1);ok(!p.power,"suprimir dedo");
    } finally {t.releaseAll();c.resetJetHold();}
  });
  check("mando físico: el eje de EVA espera medio segundo, moveY de vuelo y la tecla arriba siguen inmediatos", () => {
    // Muestreador independiente: la conexión/desconexión emulada no deja el menú en pausa en otro contrato.
    const s=fresh(), c=new game.controls.constructor(game.input,null), p=s.player, f=p.jetFuel, original=navigator.getGamepads;
    const pad={connected:true,index:0,id:"Prueba de espera",mapping:"standard",axes:[0,-1],buttons:[]};
    try {
      navigator.getGamepads=()=>[pad];
      for(let i=0;i<30;i++){c.beginStep(1/60);ok(c.moveY()===-1,"demora también el mando de la nave");p.update(1/60,c,c.evaThrust(1/60));c.endStep();}
      ok(!p.jetActive && p.jetFuel===f,"arranque analógico prematuro");
      c.beginStep(1/60);p.update(1/60,c,c.evaThrust(1/60));c.endStep();ok(p.jetActive && p.jetFuel<f,"no arranca a tiempo");
      pad.axes[1]=0;c.beginStep(1/60);near(c.evaThrust(1/60),0);c.endStep();
      press("arrowup");c.beginStep(1/60);near(c.evaThrust(1/60),1);c.endStep();
    } finally {release("arrowup");game.input.endStep();navigator.getGamepads=original;c.resetJetHold();}
  });
  check("batería vacía no empuja el traje aunque se mantenga arriba; recarga solo apoyado", () => {
    const s = fresh(),
      p = s.player;
    p.y -= 120;
    p.jetFuel = 1;
    press("arrowup");
    waitFor(() => p.jetFuel === 0, 30);
    ok(!p.jetActive, "empuja vacío");
    const y = p.y;
    frames(40);
    ok(p.y > y && p.jetFuel === 0, "levita o reposta en el aire");
    waitFor(() => p.onGround, 240);
    frames(80);
    ok(!p.jetActive && p.jetFuel > 50, "reinicio sin soltar");
    release("arrowup");
    frames(2);
    press("arrowup");
    frames(18);
    ok(p.jetActive && !p.onGround, "no rearma");
    release("arrowup");
  });
  check(
    "ascenso por encima de 2000, emergencia orbital, sin repostar en el aire ni escapar por el mapa",
    () => {
      const s = fresh();
      board(s);
      tap(" ");
      press("arrowup");
      waitFor(() => s.ship.altitude > 2050, 2400);
      ok(s.ship.canNavigate, "sin mapa arriba");
      s.ship.fuel = 0.2;
      waitFor(() => s.ship.emergency, 60);
      ok(s.ship.fuel === 0 && !s.ship.canNavigate && !s.ship.engine, "impulso al agotar depósito");
      tap("m");
      ok(!s.mapaAbierto, "escapa por el mapa");
      let maxHeat = 0;
      waitFor(() => s.ship.phase === "descent");
      frames(20);
      const q = s.captureState();
      game.startGame(q);
      ok(s.ship.emergency && s.ship.fuel === 0 && s.reentrada.desdeEspacio, "carga rescata el combustible");
      for (let i = 0; i < 2200 && s.ship.phase !== "landed"; i++) {
        frames(1);
        maxHeat = Math.max(maxHeat, s.reentrada.nivel);
        if (s.ship.phase !== "landed")
          ok(
            s.ship.fuel === 0 && !s.ship.engine && !s.ship.canNavigate,
            "motor o recarga durante emergencia",
          );
      }
      release("arrowup");
      ok(
        s.ship.phase === "landed" && s.ship.gear === 1 && maxHeat > 0.2,
        "sin toma/reentrada, calor " + maxHeat,
      );
      frames(40);
      ok(s.ship.fuel > 8, "no reposta en tierra");
      tap(" ");
      waitFor(() => s.ship.phase === "lift");
      console.log("       Emergencia desde >2050; reentrada máxima: " + maxHeat.toFixed(2));
    },
  );
  check("sin combustible en ignición o ascenso inicial no queda varada ni enciende toberas", () => {
    for (const k of ["ignition", "lift"]) {
      const s = fresh();
      board(s);
      s.ship.fuel = 3;
      ok(!s.ship.launch(), "despega sin reserva");
      s.ship.fuel = 40;
      tap(" ");
      waitFor(() => s.ship.phase === k);
      frames(22);
      s.ship.fuel = 0;
      frames(1);
      ok(s.ship.emergency && !s.ship.engine, "falta emergencia " + k);
      waitFor(() => s.ship.phase === "landed");
      near(s.ship.y, s.ship.floorY);
    }
  });
  check("viajar y recargar una luna conserva raíz, identidad, inventario y ambos tanques", () => {
    const s = fresh(),
      root = game.state.seed;
    s.ship.arrive(s.player);
    const dst = s.sistema.bodies.find((b) => b.kind === "luna");
    ok(dst, "semilla sin lunas");
    s.player.health = 61;
    s.player.shield = 52;
    s.player.shieldRechargeDelay = 3;
    s.player.jetFuel = 27;
    s.ship.fuel = 39;
    s.player.inventory.add("gold", 4);
    s.empezarViaje(dst.id);
    waitFor(() => !s.viaje, 150);
    ok(s.planet.seed === dst.seed && s.ship.canNavigate, "órbita incorrecta");
    near(s.ship.fuel, 39);
    near(s.player.jetFuel, 27);
    near(s.player.health, 61);
    near(s.player.shield, 52);
    const rec = s.captureState();
    game.startGame(rec);
    ok(
      s.cuerpo.id === dst.id &&
        s.planet.seed === dst.seed &&
        game.state.seed === root &&
        s.ship.canNavigate,
      "cambió el sistema",
    );
    ok(s.player.inventory.count("gold") === 4, "perdió oro");
    near(s.ship.fuel, 39);
    const old = {
      seed: dst.seed,
      planetType: dst.type,
      cuerpo: dst.id,
      player: { x: s.player.x, y: s.player.y, health: 61, shield: 52, aboard: true },
      ship: { x: s.ship.x, y: s.ship.y - 20, state: "space", fuel: 38, aboard: true },
      inventory: rec.inventory,
    };
    game.startGame(old);
    ok(
      s.planet.seed === dst.seed && game.state.seed === root && s.ship.canNavigate && s.ship.pilot === 1,
      "migración orbital",
    );
    near(s.ship.fuel, 38);
    near(s.player.jetFuel, 100);
    old.ship.state = "landed";
    game.startGame(old);
    ok(s.ship.phase === "ready" && s.ship.gear === 1, "migración en tierra");
    old.ship.aboard = false;
    old.player.aboard = false;
    old.player.x = s.planet.spawnX;
    old.player.y = s.planet.spawnY;
    game.startGame(old);
    ok(s.ship.free && !s.player.aboard, "EVA migrada");
  });
  check("en una cueva excavada el jet se detiene bajo la roca y no aparece en superficie", () => {
    const s = fresh(),
      p = s.player,
      w = s.planet,
      tx = 40,
      top = w.heightMap[tx] + 12;
    for (let j = top; j < top + 8; j++)
      for (let i = tx - 3; i <= tx + 3; i++) w.setTile(i, j, j === top || j === top + 7 ? 4 : 0);
    p.x = (tx + 0.5) * 16;
    p.y = (top + 7) * 16;
    p.vx = p.vy = 0;
    p.onGround = true;
    p.jetFuel = 100;
    press("arrowup");
    frames(180);
    release("arrowup");
    ok(
      p.y - p.h >= (top + 1) * 16 - 0.02 && Math.abs(p.y - p.h - (top + 1) * 16) < 0.1,
      "atravesó el techo",
    );
    frames(165);
    near(p.y, (top + 7) * 16, 0.05);
    ok(p.onGround, "no apoya dentro");
  });
  check("mando: cruceta arriba impulsa, A salta, X embarca; botones por flanco", () => {
    const s = fresh(),
      p = s.player,
      original = navigator.getGamepads;
    const pad = {
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    try {
      navigator.getGamepads = () => [pad];
      const y = p.y;
      pad.buttons[12].pressed = true;
      frames(30);
      ok(p.jetActive && p.y < y, "arriba invertido");
      pad.buttons[12].pressed = false;
      waitFor(() => p.onGround);
      pad.buttons[0].pressed = true;
      frames(13);
      pad.buttons[0].pressed = false;
      frames(25);
      ok(!p.onGround && !p.jetActive, "A es jet");
      waitFor(() => p.onGround);
      p.putOnSurface(s.ship.doorFoot - 7);
      pad.buttons[2].pressed = true;
      waitFor(() => s.ship.seated);
      frames(30);
      ok(s.ship.seated, "X se repitió");
      pad.buttons[2].pressed = false;
      frames(1);
      pad.buttons[0].pressed = true;
      frames(2);
      ok(s.ship.phase === "ignition", "A no despega");
      pad.buttons[0].pressed = false;
      pad.buttons[12].pressed = true;
      waitFor(() => s.ship.canNavigate, 2200);
      pad.buttons[12].pressed = false;
      frames(2);
      pad.buttons[3].pressed = true;
      frames(1);
      pad.buttons[3].pressed = false;
      frames(1);
      ok(s.mapaAbierto, "Y no abre el mapa");
      const selection = s.mapIndex;
      pad.buttons[15].pressed = true;
      frames(10);
      pad.buttons[15].pressed = false;
      frames(1);
      ok(s.mapIndex === selection + 1, "dirección repetida");
      pad.buttons[0].pressed = true;
      frames(1);
      ok(!!s.viaje, "no viaja con A");
    } finally {
      navigator.getGamepads = original;
      frames(2);
    }
  });
};
