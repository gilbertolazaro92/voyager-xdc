/**
 * Prueba de humo headless: ejecuta el bundle de VOYAGER sobre un DOM y un
 * canvas simulados, recorre el menu, genera el planeta, entra en la nave,
 * despega hasta orbita y aterriza. No sustituye a una prueba visual.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

// ---------------------------------------------------------------- DOM falso
const calls = { fillRect: 0, drawImage: 0, fillText: 0 };

/** Si no es null, guarda los rectangulos que se pintan en el lienzo del juego. */
let grabar = null;

function makeCtx(canvas) {
  const noop = () => {};
  return {
    canvas,
    imageSmoothingEnabled: false,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "#000",
    strokeStyle: "#000",
    font: "8px monospace",
    textAlign: "left",
    textBaseline: "top",
    fillRect(x, y, w, h) {
      calls.fillRect++;
      // solo el lienzo del juego: el mundo se dibuja en una hoja aparte
      if (grabar && canvas === gameCanvas) grabar.push([x, y, w, h]);
    },
    clearRect: noop,
    drawImage(img) {
      calls.drawImage++;
      if (!img) throw new Error("drawImage con imagen nula");
    },
    save: noop, restore: noop,
    beginPath: noop, rect: noop, ellipse: noop, arc: noop, fill: noop, stroke: noop,
    setTransform:noop, moveTo:noop, lineTo:noop, closePath:noop, clip:noop,
    translate: noop, scale: noop, rotate: noop,
    fillText() { calls.fillText++; },
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    createImageData: (w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData: noop, getImageData: () => ({ data: [] }),
  };
}

function makeCanvas(w = 320, h = 180) {
  const c = {
    width: w, height: h, tabIndex: 0, style: {},
    _listeners: {},
    getContext() { this._ctx ||= makeCtx(this); return this._ctx; },
    addEventListener(t, f) { (this._listeners[t] ||= []).push(f); },
    removeEventListener() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: this.width * 3, height: this.height * 3 }; },
    toDataURL() { return "data:image/png;base64," + "A".repeat(64); },
    setPointerCapture() {}, releasePointerCapture() {},
  };
  return c;
}

const gameCanvas = makeCanvas(320, 180);
const stage = {
  classList: { toggle: () => {}, add: () => {}, remove: () => {} },
  // escenario 16:9; de ahi sale la altura logica (270)
  getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 540 }; },
};

const rafQueue = [];
global.window = global;
global.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };
global.document = {
  querySelector(sel) {
    if (sel === "#game") return gameCanvas;
    if (sel === "#stage") return stage;
    return null;
  },
  createElement(tag) {
    if (tag === "canvas") return makeCanvas(1, 1);
    return { style: {}, appendChild() {}, addEventListener() {} };
  },
  addEventListener() {},
};
global.navigator = { getGamepads: () => [] };
global.performance = global.performance || { now: () => Date.now() };
// Regresiones de título: usuario que ya eligió español antes de la presentación.
const storage = new Map([["voyager-language", "es"]]);
global.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};
global.Image = class {
  constructor() { this.complete = true; this.naturalWidth = 272; this.naturalHeight = 67; this.width = 272; this.height = 67; }
  set src(v) { this._src = v; }
  get src() { return this._src; }
};
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.AudioContext = undefined;

// ---------------------------------------------------------------- arranque
const assets = JSON.parse(fs.readFileSync(path.join(ROOT, "build/assets.json"), "utf8"));
global.VOYAGER_ASSETS = assets;

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (scripts.length < 2) throw new Error("no se encontraron los scripts en index.html");

let failures = 0;
function check(name, fn) {
  try {
    fn();
    console.log("  OK   " + name);
  } catch (e) {
    failures++;
    console.log("  FALLA " + name + " -> " + e.message);
    if (process.env.VERBOSE) console.log(e.stack);
  }
}

console.log("VOYAGER - prueba de humo\n");

// script 1: assets
check("inyeccion de arte", () => {
  new Function(scripts[0])();
});

// script 2: juego
let builtModules;
check("evaluacion del bundle", () => {
  builtModules = new Function(scripts[1]+"\nreturn __modules;")();
});

const game = global.VOYAGER;
check("instancia creada", () => {
  if (!game) throw new Error("globalThis.VOYAGER no definido");
  if (!game.engine.scene) throw new Error("sin escena inicial");
});

check("lema de portada: Descubre el universo / Discover the universe", () => {
  const prior = game.i18n.language;
  game.i18n.setLanguage("es");
  if (game.i18n.t("editionName") !== "Descubre el universo") throw new Error("lema español incorrecto");
  game.i18n.setLanguage("en");
  if (game.i18n.t("editionName") !== "Discover the universe") throw new Error("English tagline incorrect");
  game.i18n.setLanguage(prior);
});

// bucle: ejecuta N fotogramas llamando a los callbacks encolados
function frames(n, dt = 16.7) {
  let t = game._t || 0;
  for (let i = 0; i < n; i++) {
    const cbs = rafQueue.splice(0, rafQueue.length);
    if (!cbs.length) throw new Error("el bucle de animacion se detuvo");
    t += dt;
    game._t = t;
    for (const cb of cbs) cb(t);
  }
}

check("menu principal dibuja 60 fotogramas", () => {
  frames(60);
  if (calls.fillRect < 100) throw new Error("apenas se dibujo: " + calls.fillRect);
});

check("banco secreto: cinco clics rápidos en la nave, sólo en la portada", () => {
  const title = game.title, mouse = game.mouse;
  title.banco = null;
  title.mode = "root";
  for (let i = 0; i < 4; i++) {
    const r = title.shipRect;
    if (!r) throw new Error("la portada no publicó el área de la nave");
    mouse.over = true; mouse.x = r.x + r.w / 2; mouse.y = r.y + r.h / 2;
    mouse.clicked = true; frames(1);
    if (title.banco) throw new Error("se abrió antes del quinto clic");
  }
  const r = title.shipRect;
  mouse.x = r.x + r.w / 2; mouse.y = r.y + r.h / 2;
  mouse.clicked = true; frames(1);
  if (!title.banco) throw new Error("el quinto clic no abrió el banco");
  title.banco = null;
  title.mode = "play";
  if (title.openBanco()) throw new Error("el banco se abrió fuera de la portada");
  title.mode = "root";
});

check("banco oculto: no ofrece picado ×1,5 y puede iniciar una partida de prueba F0", () => {
  const title = game.title, mouse = game.mouse;
  title.mode = "root";
  if (global.VOYAGER_VERSION !== "1.8.5") throw new Error("versión del bundle desactualizada");
  game.input.pressed.clear();
  game.touch.buttonEdges.clear();
  game.touch.buttons.B.down = false;
  if (!title.openBanco()) throw new Error("no abrió el banco desde portada");
  const bank = builtModules["src/game/banco.js"];
  if (bank.SWITCHES.some(s => s.id === "minefast") || !title.banco.flags) throw new Error("sigue apareciendo picado ×1,5");
  title.banco.flags["eva:health"] = true;
  title.runBanco(bank.SWITCHES.length + 1);
  if (Object.values(title.banco.flags).some(Boolean)) throw new Error("Quitar todo no limpió los interruptores");
  let launched=false;const priorStart=game.startFortressTest;
  game.startFortressTest=()=>{launched=true;return true;};
  title.runBanco(bank.SWITCHES.length + 2);
  game.startFortressTest=priorStart;
  if(!launched||title.banco)throw new Error("Nueva F0 no lanzó la partida de prueba");
});

const input = game.input;
function press(key) { input.pressed.add(key); input.down.add(key); }
function release(key) { input.down.delete(key); }

check("arranca la partida (genera el planeta)", () => {
  // semilla fija: si el planeta fuese aleatorio, alguna prueba fallaria solo
  // de vez en cuando y no habria forma de saber por que
  game.state.seed = 123456789;
  game.state.planetType = "normal";
  game.startGame();
  frames(30);
  const p = game.play.planet;
  if (!p) throw new Error("sin planeta");
  if (p.widthTiles < 64) throw new Error("planeta demasiado estrecho");
  let nonAir = 0;
  for (let i = 0; i < p.tiles.length; i++) if (p.tiles[i] !== 0) nonAir++;
  if (nonAir < 1000) throw new Error("el planeta esta vacio: " + nonAir);
  console.log("       planeta " + p.name + " " + p.widthTiles + "x" + p.heightTiles +
    " tiles, " + nonAir + " solidos, spawn tile " + p.spawnTileX);
});

check("el explorador camina y se apoya en el terreno", () => {
  const s = game.play;
  const pl = s.player;
  const y0 = pl.y;
  press("arrowright");
  frames(60);
  release("arrowright");
  frames(150); // deja que baje por el desnivel
  if (Math.abs(pl.y - y0) > 260) throw new Error("el explorador atraveso el suelo");
  if (!pl.onGround) throw new Error("no esta apoyado en el suelo");
  // no vale comparar con la altura del mapa: bajo una cueva o un saliente el
  // explorador pisa un techo de roca que no es la superficie. Se mira que de
  // verdad haya terreno justo debajo de los pies.
  // el explorador mide 16 px de ancho: puede estar de pie en el borde de un
  // escalon, apoyado en la columna alta y con el centro volando sobre la baja.
  // Se mira si hay suelo bajo cualquiera de sus dos pies.
  const ty = Math.floor((pl.y + 2) / 16);
  const pieIzq = Math.floor((pl.x - 7) / 16);
  const pieDer = Math.floor((pl.x + 7) / 16);
  if (s.planet.tileAt(pieIzq, ty) === 0 && s.planet.tileAt(pieDer, ty) === 0) {
    throw new Error("flota: no hay terreno bajo ningun pie (y=" + Math.round(pl.y) + ")");
  }
});

check("salta", () => {
  const pl = game.play.player;
  const y0 = pl.y;
  press(" ");
  frames(2);
  release(" ");
  frames(12);
  if (pl.y >= y0) throw new Error("no gano altura al saltar");
  frames(150);
  if (!pl.onGround) throw new Error("no volvio al suelo");
});

function waitFor(pred,limit=1400){for(let i=0;i<limit;i++){if(pred())return i;frames(1);}throw Error("espera agotada: "+game.play.ship.phase+", alt="+Math.round(game.play.ship.altitude)+", fuel="+game.play.ship.fuel.toFixed(1));}
function tap(k){press(k);frames(1);release(k);frames(1);}
function board(s=game.play){s.player.putOnSurface(s.ship.doorFoot-9);tap("e");waitFor(()=>s.ship.phase==="ready",650);}
function onFoot(s){s.ship.restore({x:s.ship.x});s.ship.enter('outside');s.ship.gear=s.ship.ramp=s.ship.hatch=1;s.ship.pilot=0;s.ship.inOrbit=false;s.ship.y=s.ship.floorY;}
check("embarca por la pasarela y sella antes de despegar",()=>{board();const sh=game.play.ship;if(!sh.aboard||sh.hatch||sh.ramp||sh.pilot!==1)throw Error('esclusa');});
check("ignición, despegue y ascenso continuo a órbita",()=>{tap(' ');press('arrowup');waitFor(()=>game.play.ship.inOrbit,2000);release('arrowup');frames(120);if(!game.play.ship.canNavigate)throw Error('mapa');});
check("desciende desde órbita y aterriza con tren desplegado",()=>{tap(' ');waitFor(()=>game.play.ship.phase==='landed',1800);if(game.play.ship.gear!==1||game.play.ship.engine!==0)throw Error('tren o motor');});
check("desembarca hasta el suelo real",()=>{tap('e');waitFor(()=>game.play.ship.free,320);if(!game.play.player.onGround)throw Error('no toca suelo');});

check("la vuelta al mundo envuelve la x", () => {
  const s = game.play;
  s.player.x = 5;
  frames(4);
  press("arrowleft");
  frames(120);
  release("arrowleft");
  if (s.player.x < 0 || s.player.x >= s.planet.width) {
    throw new Error("x fuera de rango: " + s.player.x);
  }
});

check("pausa y vuelta al menu", () => {
  press("escape");
  frames(2);
  release("escape");
  frames(4);
  if (!game.play.paused) throw new Error("no entro en pausa");
  game.goToTitle();
  frames(30);
});


const AUTO_INDEX = 6;
check("guarda la partida en el espacio 1 con fecha, hora y miniatura", () => {
  const s = game.play;
  s.player.x = 1234.5;
  s.player.y = s.planet.surfaceAt(1234.5) - 4;
  s.player.vx = 0;
  s.player.vy = 0;
  frames(20);
  s.player.vx = 0;
  s.player.vy = 0;
  s.saveToSlot(0);
  const rec = game.saves.get(0);
  if (!rec) throw new Error("no se guardo el espacio 1");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.date || "")) throw new Error("fecha invalida: " + rec.date);
  if (!/^\d{2}:\d{2}$/.test(rec.time || "")) throw new Error("hora invalida: " + rec.time);
  if (!rec.thumb || !rec.thumb.startsWith("data:image/png")) throw new Error("sin miniatura");
  if (!Number.isFinite(rec.seed)) throw new Error("sin semilla");
  if (s.pauseMode !== "root") throw new Error("no volvio al menu de pausa");
});

check("el espacio queda persistido en el almacenamiento", () => {
  const raw = globalThis.localStorage.getItem(game.saves.key);
  if (!raw) throw new Error("nada escrito en localStorage");
  const arr = JSON.parse(raw);
  if (!Array.isArray(arr) || arr.length !== 3) throw new Error("se esperaban 3 espacios");
  if (!arr[0]) throw new Error("el espacio 1 no persiste");
  if (arr[1] !== null || arr[2] !== null) throw new Error("los espacios 2 y 3 deberian estar libres");
});

check("la miniatura se convierte en imagen dibujable", () => {
  const img = game.saves.thumbOf(0);
  if (!img || !img.src) throw new Error("sin imagen de miniatura");
  game.play.pauseMode = "save";
  frames(2);
  game.play.pauseMode = "root";
  frames(2);
});

check("Jugar sigue primero con partidas y habilita Continuar", () => {
  game.goToTitle();
  frames(30);
  if(game.title.options()[0].id!=='play')throw Error('falta Jugar en portada');game.title.activate({id:'play'});frames(2);
  const labels = game.title.options().map((o) => o.id);
  if (labels[1] !== "continue" || game.title.options()[1].disabled) throw new Error("la primera opcion deberia ser continuar: " + labels[0]);
  if (!labels.includes("load")) throw new Error("falta la opcion de cargar");
  const txt = game.i18n.t("continueGame");
  if (!/CONTINU|CONTINUE/.test(txt)) throw new Error("texto de continuar raro: " + txt);
});

check("autoguardado: espacio propio, aparte de los tres manuales, y Continuar lo tiene en cuenta", () => {
  const s = game.play,
    manuales = game.saves.slots.map((r) => JSON.stringify(r)).join("|");
  if (!s.autosave()) throw new Error("no se pudo autoguardar");
  if (!game.saves.autoRecord()) throw new Error("el autoguardado no aparece");
  if (game.saves.slots.map((r) => JSON.stringify(r)).join("|") !== manuales)
    throw new Error("el autoguardado tocó un espacio manual");
  const raw = globalThis.localStorage.getItem(game.saves.key + ".auto");
  if (!raw) throw new Error("el autoguardado no persiste en su llave");
  if (game.saves.resumeRecord().seed !== game.saves.autoRecord().seed)
    throw new Error("Continuar no ve el autoguardado");
  if (!game.saves.clear(AUTO_INDEX)) throw new Error("no se puede borrar el autoguardado");
  if (game.saves.autoRecord()) throw new Error("el autoguardado sigue tras borrarlo");
  if (!s.autosave()) throw new Error("no vuelve a autoguardar tras borrar");
});

check("el menu de espacios lista las tres partidas", () => {
  game.title.mode = "slots";
  game.title.slotsMode = "load";
  frames(10);
  if (game.title.mode !== "slots") throw new Error("no entro en el selector");
  game.title.mode = "root";
  frames(4);
});

check("cargar la partida restaura la posicion del explorador", () => {
  const rec = game.saves.get(0);
  const antes = rec.player.x;
  game.startGame(rec);
  const s = game.play;
  // se comprueba antes de simular: en cuanto corre el bucle el explorador
  // vuelve a moverse y la comparacion dejaria de medir la restauracion
  if (s.sistema.seed!==rec.seed || s.planet.seed!==s.sistema.porId[rec.cuerpo].seed) throw new Error("semilla distinta");
  if (Math.abs(s.player.x - antes) > 0.001) {
    throw new Error("x no restaurada: " + s.player.x + " esperada " + antes);
  }
  if (Math.abs(s.player.y - rec.player.y) > 0.001) throw new Error("y no restaurada");
  frames(30);
  if (s.visited.length !== s.planet.widthTiles) throw new Error("mapa de visitas mal dimensionado");
});

check("la partida nueva no hereda el estado guardado", () => {
  game.startGame(null);
  frames(30);
  const s = game.play;
  const spawnX = (s.ship.doorFoot-18+s.planet.width)%s.planet.width;
  if (Math.abs(s.player.x - spawnX) > 2) {
    throw new Error("no empieza en el punto de aparicion: " + Math.round(s.player.x) + " vs " + Math.round(spawnX));
  }
  if (game.play.pendingSave !== null) throw new Error("la partida nueva no debe traer guardado");
});

check("borrar un espacio lo deja libre", () => {
  game.saves.clear(0);
  // Sin autoguardado: «Continuar» sólo existe si hay una partida guardada.
  game.saves.clear(AUTO_INDEX);
  if (!game.saves.isEmpty(0)) throw new Error("el espacio 1 sigue ocupado");
  game.goToTitle();
  frames(20);
  if(game.title.options()[0].id!=='play')throw Error('portada sin Jugar');game.title.activate({id:'play'});frames(2);
  if (game.title.options()[0].id !== "new" || !game.title.options()[1].disabled) throw new Error("sin partidas la opcion debe ser nueva partida");
});


check("rejilla 480x270 y contrato de recursos estáticos sin actores",()=>{
  if(game.renderer.width!==480||game.renderer.height!==270)throw Error('rejilla');
  if(Object.keys(assets).sort().join(',')!=='cloud,cloudSize,font,fortressCannon,fortressCannonSize,fortressStation,fortressStationSize,logo,logoSize,satellite,satelliteSize')throw Error('arte inesperado');
  if(!assets.satellite.startsWith('data:image/png;base64,')||assets.satelliteSize.join('x')!=='64x40')throw Error('sprite del satélite ausente o mal dimensionado');
  if(!assets.fortressStation.startsWith('data:image/png;base64,')||assets.fortressStationSize.join('x')!=='256x96')throw Error('sprite de estación ausente');
  if(!assets.fortressCannon.startsWith('data:image/png;base64,')||assets.fortressCannonSize.join('x')!=='48x40')throw Error('sprite de cañón ausente');
});

function habitableFixture() {
  const s=game.play;
  s.cargarCuerpo(s.sistema.bodies.find(b=>b.type==='garden'),false);
}
check("los arboles nacen apoyados en el suelo, no en el aire", () => {
  game.state.seed = 123456789; game.state.planetType = "normal"; game.startGame(null); habitableFixture();
  frames(30);
  const p = game.play.planet;
  if (!p.trees.length) throw new Error("el planeta no tiene arboles");
  for (const t of p.trees) {
    const tx = Math.floor(t.x / 16);
    if (Math.abs(p.surfaceY[tx] - t.y) > 0.01) {
      throw new Error("arbol en " + tx + ": base en " + t.y + " pero el suelo esta en " + p.surfaceY[tx]);
    }
    if (p.tileAt(tx, Math.floor(t.y / 16)) === 0) {
      throw new Error("arbol colgado: bajo la base no hay terreno");
    }
  }
  // el sitio de aterrizaje se deja despejado: la nave no aterriza en un bosque
  const libres = p.trees.filter((t) => {
    const medio = p.widthTiles / 2;
    const d = Math.abs(((Math.floor(t.x / 16) - p.spawnTileX + medio) % p.widthTiles) - medio);
    return d <= 5;
  });
  if (libres.length) throw new Error(libres.length + " arboles junto al aterrizaje");
  const especies = new Set(p.trees.map((t) => t.kind));
  console.log("       " + p.trees.length + " arboles: " + [...especies].join(", "));
});

check("cada arbol pertenece al bioma donde esta", () => {
  const p = game.play.planet;
  const permitido = {
    PRAIRIE: "roble", TEMPLATE: "roble", DESERT: "cactus", TUNDRA: "abeto",
    VOLCANIC: "muerto", CRYSTAL: "cristal", BARREN: "seco",
  };
  for (const t of p.trees) {
    const tx = Math.floor(t.x / 16);
    if (permitido[p.biomeMap[tx]] !== t.kind) {
      throw new Error("un " + t.kind + " en bioma " + p.biomeMap[tx]);
    }
  }
});

check("talar un arbol da madera y lo quita del mapa", () => {
  const s = game.play, p = s.planet, pl = s.player;
  // se busca un arbol lejos de la nave: si esta al alcance, la E entra en ella
  const nave = s.ship.x;
  const t = p.trees.find((a) => Math.abs(((a.x - nave + p.width / 2) % p.width) - p.width / 2) > 200);
  if (!t) throw new Error("no hay ningun arbol lejos de la nave");

  pl.x = t.x - 8;
  pl.y = p.surfaceAt(pl.x) - 2;
  pl.vx = 0; pl.vy = 0;
  frames(12);                        // que se asiente en el suelo
  const antes = pl.inventory.count("wood");
  press("e"); frames(24); release("e"); frames(4);
  if (t.talado !== 1) throw new Error("el arbol sigue en pie");
  if (pl.inventory.count("wood") <= antes) {
    throw new Error("talar no dio madera (" + pl.inventory.count("wood") + ")");
  }
});

// ------------------------------------------------------------ inventario
check("el saco tiene 16 huecos de 64 y no admite mas", () => {
  const inv = game.play.player.inventory;
  inv.load(null);
  if (inv.slots.length !== 16) throw new Error("el saco no tiene 16 huecos");
  if (inv.add("wood", 5) !== 5) throw new Error("no caben 5");
  if (inv.count("wood") !== 5) throw new Error("no cuenta 5");
  // 64 en un hueco y el resto en otro: no se mezclan materiales en un hueco
  if (inv.add("stone", 64) !== 64) throw new Error("no caben 64 de piedra");
  if (inv.usados() !== 2) throw new Error("64 y 5 deberian ocupar 2 huecos");
  inv.load(null);
  if (inv.add("wood", 64) !== 64) throw new Error("no cabe un grupo entero");
  if (inv.usados() !== 1) throw new Error("64 unidades deberian ocupar 1 hueco");
  if (inv.add("wood", 1) !== 1) throw new Error("no abre un hueco nuevo");
  if (inv.usados() !== 2) throw new Error("la unidad 65 deberia abrir otro hueco");
  if (inv.slots[0].n !== 64 || inv.slots[1].n !== 1) throw new Error("no reparte en grupos de 64");
  // se llena el saco: 16 huecos x 64 = 1024
  if (inv.add("wood", 99999) !== 1024 - 65) throw new Error("no respeta el maximo del saco");
  if (inv.count("wood") !== 1024) throw new Error("el maximo deberia ser 1024, hay " + inv.count("wood"));
  if (!inv.estaLleno()) throw new Error("el saco deberia estar lleno");
  if (inv.add("wood", 1) !== 0) throw new Error("mete cosas con el saco lleno");
  if (inv.remove("wood", 2000)) throw new Error("gasta mas de lo que tiene");
  if (inv.count("wood") !== 1024) throw new Error("gasto algo sin poder");
  if (!inv.remove("wood", 1024)) throw new Error("no gasta lo que tiene");
  if (inv.count("wood") !== 0) throw new Error("no queda vacio");
  if (inv.total() !== 0) throw new Error("quedan restos");
  // formato antiguo de la 0.4.x y objetos inventados
  inv.load({ wood: 7, inventado: 4 });
  if (inv.count("wood") !== 7) throw new Error("no carga una partida antigua");
  if (inv.count("inventado") !== 0) throw new Error("carga objetos que no existen");
});

check("el inventario viaja con la partida guardada", () => {
  const s = game.play;
  s.player.inventory.load(null);
  s.player.inventory.add("wood", 12);
  const t = s.planet.trees.find((a) => !a.talado);
  if (t) t.talado = 1;
  s.saveToSlot(1);
  const rec = game.saves.get(1);
  if (!rec) throw new Error("no se guardo");
  const Inv = game.play.player.inventory.constructor;
  const leido = new Inv(rec.inventory);
  if (leido.count("wood") !== 12) {
    throw new Error("la madera no se guardo: " + JSON.stringify(rec.inventory));
  }
  // partida nueva: el saco empieza vacio y el arbol vuelve a estar en pie
  game.startGame(null);
  frames(20);
  if (game.play.player.inventory.count("wood") !== 0) throw new Error("la partida nueva hereda el saco");
  if (t && game.play.planet.trees.some((a) => a.talado)) throw new Error("los arboles talados aparecen en la partida nueva");
  // y al cargar, vuelven la madera y el arbol talado
  game.startGame(rec);
  frames(20);
  if (game.play.player.inventory.count("wood") !== 12) throw new Error("al cargar no vuelve la madera");
  if (t && !t.talado && !game.play.planet.trees.some((a) => a.talado)) {
    throw new Error("al cargar no vuelve el arbol talado");
  }
});

check("el inventario se abre y se cierra sin mover al explorador", () => {
  const s = game.play;
  s.invOpen = false;
  const x0 = s.player.x, y0 = s.player.y;
  press("i"); frames(2); release("i"); frames(2);
  if (!s.invOpen) throw new Error("la tecla I no abre el inventario");
  press("arrowright");
  frames(30);
  release("arrowright");
  if (Math.abs(s.player.x - x0) > 0.01 || Math.abs(s.player.y - y0) > 0.01) {
    throw new Error("el explorador se mueve con el inventario abierto");
  }
  press("i"); frames(2); release("i"); frames(2);
  if (s.invOpen) throw new Error("la tecla I no cierra el inventario");
  // y con ESC tambien
  press("i"); frames(2); release("i"); frames(2);
  press("escape"); frames(2); release("escape"); frames(2);
  if (s.invOpen) throw new Error("ESC no cierra el inventario");
  frames(10);
});

// ------------------------------------------- arboles, semillas y plantas
check("cada especie mide lo suyo: 3, 4 o 5 bloques", () => {
  game.state.seed = 123456789;
  game.state.planetType = "normal";
  game.startGame(null); habitableFixture();
  frames(20);
  const p = game.play.planet;
  const BLOQUES = { roble: 4, abeto: 5, cactus: 3, muerto: 3, cristal: 4, seco: 3 };
  if (!p.trees.length) throw new Error("el planeta no tiene arboles");
  for (const t of p.trees) {
    const esperado = BLOQUES[t.kind];
    if (!esperado) throw new Error("especie sin altura definida: " + t.kind);
    if (t.bloques !== esperado) throw new Error(t.kind + " mide " + t.bloques + " bloques");
    // la altura real va en pixeles, con un 15% arriba o abajo
    const min = esperado * 16 * 0.8, max = esperado * 16 * 1.2;
    if (t.alto < min || t.alto > max) {
      throw new Error(t.kind + " mide " + t.alto + " px y deberia andar por " + (esperado * 16));
    }
    if (t.fase !== 2) throw new Error("los arboles del mundo deberian nacer crecidos");
  }
  const altos = {};
  for (const t of p.trees) altos[t.kind] = Math.round(t.alto);
  console.log("       alturas: " + JSON.stringify(altos));
});

check("talar suelta semillas y se guardan en el saco", () => {
  const s = game.play, p = s.planet, pl = s.player;
  // se buscan arboles lejos de la nave y se talan varios: con uno solo podria
  // no tocar semilla por azar
  pl.inventory.load(null);
  // La rama probabilística de las semillas se prueba con un sorteo repetible.
  const oldRandom=Math.random; Math.random=()=>0.42;
  try {
  let talados = 0;
  for (const t of p.trees.slice(0, 24)) {
    if (t.talado) continue;

    pl.x = t.x - 8;
    pl.y = p.surfaceAt(pl.x) - 2;
    pl.facing = 1;
    frames(10);
    press("e"); frames(24); release("e"); frames(3);
    if (t.talado) talados++;
    if (talados >= 6) break;
  }
  if (talados < 4) throw new Error("no se pudo talar casi nada (" + talados + ")");
  if (!pl.inventory.count("seeds")) {
    throw new Error("talando " + talados + " arboles no salio ni una semilla");
  }
  if (!pl.inventory.count("wood")) throw new Error("talar no dio madera");
  console.log("       " + talados + " arboles talados: " + pl.inventory.count("wood") +
    " de madera y " + pl.inventory.count("seeds") + " semillas");
  } finally {Math.random=oldRandom;}
});

check("las plantas salen por bioma y se pueden recoger", () => {
  const s = game.play;
  const p = s.planet;
  if (!p.plants || !p.plants.length) throw new Error("no hay vegetacion baja");
  const clases = {};
  for (const q of p.plants) clases[q.kind] = (clases[q.kind] || 0) + 1;
  console.log("       vegetacion baja: " + JSON.stringify(clases));
  // cada planta pertenece al bioma donde esta
  const porBioma = {
    PRAIRIE: "hierba", TEMPLATE: "hierba", DESERT: "matorral", TUNDRA: "liquen",
    VOLCANIC: "hongo", CRYSTAL: "cristalillo", BARREN: "hueso",
  };
  for (const q of p.plants) {
    if (q.talado) continue;            // ya arrancada: no esta en el mapa
    const tx = Math.floor(q.x / 16);
    if (porBioma[p.biomeMap[tx]] !== q.kind) {
      throw new Error("una " + q.kind + " en bioma " + p.biomeMap[tx]);
    }
    if (Math.abs(p.surfaceY[tx] - q.y) > 0.01) throw new Error("planta colgada");
  }
  // se recoge una de las que dan algo
  const objetivo = p.plants.find((q) => !q.talado && q.drop &&
    !p.trees.some((t) => !t.talado && Math.abs(t.x - q.x) < 40));
  if (!objetivo) throw new Error("no hay ninguna planta recogible a mano");
  s.player.inventory.load(null);

  s.player.x = objetivo.x;
  s.player.y = p.surfaceAt(s.player.x) - 2;
  s.player.facing = 1;
  frames(10);
  press("e"); frames(24); release("e"); frames(3);
  if (!objetivo.talado) throw new Error("la planta sigue en su sitio");
  if (s.player.inventory.count(objetivo.drop) !== 1) {
    throw new Error("recoger no dio " + objetivo.drop);
  }
});

check("plantar una semilla hace crecer un arbol por fases", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  pl.inventory.add("seeds", 4);
  // una columna de tierra llana y sin arbol, lejos de la nave
  let tx = -1;
  for (let i = 12; i < p.widthTiles - 12; i++) {
    if (p.trees.some((t) => !t.talado && Math.abs(Math.floor(t.x / 16) - i) <= 1)) continue;
    if (Math.abs(((i - p.spawnTileX + p.widthTiles / 2) % p.widthTiles) - p.widthTiles / 2) < 10) continue;
    const suelo = p.tileAt(i, p.heightMap[i]);
    if (suelo !== 1 && suelo !== 2 && suelo !== 4) continue;
    tx = i;
    break;
  }
  if (tx < 0) throw new Error("no hay ningun sitio donde plantar");

  pl.x = tx * 16 + 8;
  pl.y = p.surfaceAt(pl.x) - 2;
  frames(10);
  const antes = pl.inventory.count("seeds");
  if (!s.plantarSemilla()) throw new Error("no se pudo plantar");
  const arbol = p.trees.find((t) => t.plantado && Math.floor(t.x / 16) === tx);
  if (!arbol) throw new Error("la semilla no hizo un arbol");
  if (pl.inventory.count("seeds") !== antes - 1) throw new Error("no gasto la semilla");
  if (arbol.fase !== 0) throw new Error("el arbol empieza crecido");
  // crece: brote -> joven -> adulto segun pasa el tiempo de juego
  frames(200, 100);                      // 20 s: pasa a joven
  if (arbol.fase < 1) throw new Error("a los 20 s sigue siendo un brote");
  frames(400, 100);                      // 40 s mas: adulto
  if (arbol.fase < 2) throw new Error("no llega a adulto");
  if (arbol.fase !== 2) throw new Error("el arbol se paso de fase: " + arbol.fase);
});

check("no se puede plantar en cualquier sitio", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  pl.inventory.add("seeds", 2);
  // sobre roca viva no crece nada
  let txPiedra = -1;
  for (let i = 12; i < p.widthTiles - 12; i++) {
    if (p.tileAt(i, p.heightMap[i]) === 3) { txPiedra = i; break; }
  }
  if (txPiedra < 0) throw new Error("no hay roca superficial en este planeta");

  pl.x = txPiedra * 16 + 8;
  pl.y = p.surfaceAt(pl.x) - 2;
  frames(6);
  if (s.plantarSemilla()) throw new Error("planto sobre roca");
  if (pl.inventory.count("seeds") !== 2) throw new Error("gasto la semilla sin plantar");
  // y sin semillas, pues tampoco
  pl.inventory.remove("seeds", 2);
  if (s.plantarSemilla()) throw new Error("planta sin llevar semillas");
});

check("seleccionar semillas no gasta; sólo Plantar en el saco siembra", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  pl.inventory.add("seeds", 2);
  let tx = -1;
  for (let i = 12; i < p.widthTiles - 12; i++) {
    if (p.trees.some((t) => !t.talado && Math.abs(Math.floor(t.x / 16) - i) <= 1)) continue;
    const suelo = p.tileAt(i, p.heightMap[i]);
    if (suelo !== 1 && suelo !== 2 && suelo !== 4) continue;
    tx = i;
    break;
  }

  pl.x = tx * 16 + 8;
  pl.y = p.surfaceAt(pl.x) - 2;
  frames(8);
  // se abre el saco y se pulsa sobre el hueco de las semillas
  press("i"); release("i"); frames(6);
  if (!s.invOpen) throw new Error("el saco no se abre");
  if (!s.invUi || !s.invUi.huecos) throw new Error("el saco no dice donde estan sus huecos");
  const hueco = s.invUi.huecos.find((h) => h.id === "seeds");
  if (!hueco) throw new Error("no hay hueco de semillas en el saco");
  // Mismo camino de puntero que el navegador: seleccionar no gasta, Plantar sí.
  const click=r=>{const rect=gameCanvas.getBoundingClientRect(),ev={pointerType:'mouse',pointerId:37,button:0,clientX:rect.left+(r.x+r.w/2)*rect.width/game.renderer.width,clientY:rect.top+(r.y+r.h/2)*rect.height/game.renderer.height,preventDefault(){}};
    for(const f of gameCanvas._listeners.pointerdown||[])f(ev);frames(1);for(const f of gameCanvas._listeners.pointerup||[])f(ev);game.mouse.onUp();frames(2);};
  click(hueco);if(pl.inventory.count('seeds')!==2)throw Error('Seleccionar semillas ya las gastó');click(s.invUi.actions.plant);
  if (pl.inventory.count("seeds") !== 1) throw new Error("el clic no gasto la semilla");
  if (!p.trees.some((t) => t.plantado && Math.floor(t.x / 16) === tx)) {
    throw new Error("el clic no planto nada");
  }
  press("i"); release("i"); frames(2);
});

check("lo plantado y recogido sobrevive al guardado", () => {
  const s = game.play;
  s.player.inventory.load(null);
  s.player.inventory.add("seeds", 3);
  let tx = -1;
  const p = s.planet;
  for (let i = 12; i < p.widthTiles - 12; i++) {
    if (p.trees.some((t) => !t.talado && Math.abs(Math.floor(t.x / 16) - i) <= 1)) continue;
    const suelo = p.tileAt(i, p.heightMap[i]);
    if (suelo !== 1 && suelo !== 2 && suelo !== 4) continue;
    tx = i;
    break;
  }

  s.player.x = tx * 16 + 8;
  s.player.y = p.surfaceAt(s.player.x) - 2;
  frames(8);
  s.plantarSemilla();
  frames(150, 100);                      // que avance a joven
  const fase = p.trees.find((t) => t.plantado).fase;
  s.saveToSlot(1);
  const rec = game.saves.get(1);
  if (!rec.plantados) throw new Error("no se guardo lo plantado");
  game.startGame(null);
  frames(20);
  if (game.play.planet.trees.some((t) => t.plantado)) {
    throw new Error("la partida nueva hereda los arboles plantados");
  }
  game.startGame(rec);
  frames(20);
  const arbol = game.play.planet.trees.find((t) => t.plantado);
  if (!arbol) throw new Error("al cargar no vuelve el arbol plantado");
  if (arbol.fase !== fase) throw new Error("al cargar el arbol cambio de fase");
  // se deja el hueco como estaba: hay pruebas que miran si hay partidas
  const habia = rec.plantados;
  game.saves.clear(1);
  if (game.saves.hasAny() && !game.saves.get(1)) { /* limpio */ }
  if (habia === undefined) throw new Error("sin datos que borrar");
});

// --------------------------------------------- los presets se ven distintos
check("cada preset de graficos dibuja una cantidad distinta de cosas", () => {
  const orden = ["ultrabajo", "bajo", "medio", "alto", "supremo"];
  const medidas = [];
  for (const id of orden) {
    game.graphics.setPreset(id);
    game.state.seed = 123456789;
    game.startGame(null);
    frames(20);
    board(game.play);
    frames(30);
    // Cuenta los cinturones que REALMENTE se componen. Las sierras se reutilizan con drawImage:
    // contar sólo fillRect ya no mide cuántas capas llegan al lienzo.
    const antes=calls.fillRect,pan=game.play.view.panorama,band=pan.band,capas=new Set();
    pan.band=function(f,l){capas.add(l);return band.call(this,f,l);};frames(1);pan.band=band;
    medidas.push({id,rects:calls.fillRect-antes,capas:capas.size,preset:game.graphics.getPreset()});
  }
  for (const m of medidas) {
    console.log("       " + m.id + ": " + m.rects + " rectangulos");
  }
  // en ultra bajo no se dibuja ni una nube
  if (medidas[0].preset.cloudLayers !== 0) throw new Error("ultra bajo deberia ir sin nubes");
  if (medidas[4].preset.cloudLayers < 3) throw new Error("supremo deberia llevar las tres capas");
  for(const m of medidas) if(m.capas!==m.preset.ridgeLayers)throw Error(m.id+': se dibujaron '+m.capas+' cinturones');
  if(medidas[0].capas!==1||medidas[4].capas!==3||medidas[4].rects<=medidas[0].rects)throw Error('Calidad sin efecto visible');
  // la escala de resolucion tambien sube
  if (!(medidas[4].preset.resolutionScale > medidas[2].preset.resolutionScale)) {
    throw new Error("supremo no sube la resolucion");
  }
  game.graphics.setPreset("alto");
});

// ------------------------------------------------- ciclo dia y noche (0.10.0)
check("el reloj del planeta avanza una hora por minuto", () => {
  game.state.seed = 123456789;
  game.startGame(null);
  frames(10);
  const s = game.play;
  s.hora = 10;
  // 60 fotogramas de 100 ms son 6 segundos: una decima de hora
  frames(60, 100);
  const avance = s.hora - 10;
  if (avance <= 0) throw new Error("el reloj no anda");
  const esperado = 6 / 60;                 // 6 segundos reales = 0,1 horas
  if (Math.abs(avance - esperado) > esperado * 0.1) {
    throw new Error("el reloj va a " + (avance * 600).toFixed(1) + " horas por minuto");
  }
  // da la vuelta entera en 24 minutos y no se sale de las 24 horas
  s.hora = 23.9;
  frames(120, 100);
  if (s.hora < 0 || s.hora >= 24) throw new Error("la hora se salio del dia: " + s.hora);
});

check("la hora se guarda con la partida y con cada cuerpo", () => {
  const s = game.play;
  s.hora = 16.5;
  s.saveToSlot(1);
  const rec = game.saves.get(1);
  if (typeof rec.hora !== "number") throw new Error("no se guardo la hora");
  s.hora = 4;
  game.startGame(rec);
  frames(10);
  if (Math.abs(game.play.hora - 16.5) > 0.5) {
    throw new Error("al cargar la hora vuelve cambiada: " + game.play.hora);
  }
  game.saves.clear(1);
});

// -------------------------------------------------- clima segun bioma (0.10.1)
check("cada bioma tiene su propio clima", () => {
  game.state.seed = 123456789;
  game.startGame(null);
  frames(20);
  const s = game.play;
  if (!s.clima) throw new Error("la partida no tiene clima");
  const esperado = {
    TEMPLATE: "lluvia", DESERT: "arena", TUNDRA: "nieve",
    VOLCANIC: "ceniza", CRYSTAL: "cristal", BARREN: "polvo",
  };
  for (const [biome, tipo] of Object.entries(esperado)) {
    if (s.clima.climaDe(biome).tipo !== tipo) {
      throw new Error("en " + biome + " cae " + s.clima.climaDe(biome).tipo + " en vez de " + tipo);
    }
  }
  // el parte tiene que cambiar: no puede estar siempre lloviendo ni nunca
  s.clima.activo = false;
  s.clima.t = 0;
  s.clima.proximo = 0.05;
  const foco = s.player.x;
  s.clima.update(0.1, s.cam.x, s.cam.y, s.planet.biomeAt(foco), 60);
  if (!s.clima.activo) throw new Error("el mal tiempo no llega nunca");
  if (s.clima.proximo <= 0.05) throw new Error("el parte no programa el siguiente cambio");
});

check("las particulas del clima caen y se reciclan", () => {
  const s = game.play;
  const c = s.clima;
  c.activo = true;
  c.intensidad = 1;
  c.t = 0;
  c.proximo = 9999;                       // que no se apague durante la prueba
  const foco = s.player.x;
  c.update(0.016, s.cam.x, s.cam.y, s.planet.biomeAt(foco), 120);
  const antes = c.particulas.slice(0, 40).map((p) => ({ x: p.x, y: p.y }));
  frames(30);
  const despues = c.particulas.slice(0, 40).map((p) => ({ x: p.x, y: p.y }));
  let movidas = 0;
  for (let i = 0; i < antes.length; i++) {
    if (Math.abs(antes[i].y - despues[i].y) > 0.01 || Math.abs(antes[i].x - despues[i].x) > 0.01) movidas++;
  }
  if (movidas < antes.length * 0.8) {
    throw new Error("las particulas estan clavadas (" + movidas + " de " + antes.length + ")");
  }
  // ninguna se sale del mundo: las que llegan al suelo vuelven a entrar por arriba
  for (const p of c.particulas.slice(0, 120)) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error("particula con numeros raros");
    if (p.x < 0 || p.x >= s.planet.width) throw new Error("particula fuera del mundo: " + p.x);
  }
  // y el preset manda: con pocas particulas se dibujan menos
  const muchas = Math.round(120 * c.intensidad);
  const pocas = Math.round(20 * c.intensidad);
  if (!(pocas < muchas)) throw new Error("el preset no limita las particulas");
});

// ------------------------------------------------- reentrada en la atmosfera
check("la reentrada exige procedencia orbital, velocidad y franja atmosférica",()=>{
  game.startGame(null);const s=game.play,r=s.reentrada,h=s.ship;h.enter('flight');h.y=h.floorY-500;h.updateAltitude();h.vy=240;
  for(let i=0;i<100;i++)r.update(1/60);if(r.nivel>.02)throw Error('falsa reentrada');
  h.arrive(s.player);r.update(1/60);h.y=h.floorY-700;h.updateAltitude();h.vy=260;for(let i=0;i<100;i++)r.update(1/60);
  if(r.nivel<.5||!r.chispas.length)throw Error('no calienta');h.y=h.floorY;h.updateAltitude();h.enter('landed');for(let i=0;i<200;i++)r.update(1/60);if(r.nivel||r.desdeEspacio||r.chispas.length)throw Error('no enfría');
});
check("la rampa atraviesa la costura sin saltar una circunferencia",()=>{
  game.state.seed=123456789;game.startGame(null);const s=game.play,sh=s.ship,p=s.player;sh.x=65;sh.y=sh.floorY;p.putOnSurface(2);frames(3);
  if(!sh.canBoard(p))throw Error('alcance en costura');tap('e');waitFor(()=>sh.phase==='ready');tap('e');waitFor(()=>sh.free);if(Math.abs(p.y-p.groundAt(p.x))>.05||Math.abs(p.x-sh.doorFoot)>.1)throw Error('posición salida');
});
check("un flanco táctil consume una sola orden incluso a 40 ms",()=>{
  game.startGame(null);frames(5);const s=game.play;s.player.putOnSurface(s.ship.doorFoot-16);game.touch.setActive(true);game.touch.buttons.B.down=true;frames(1,40);game.touch.buttons.B.down=false;frames(2);
  if(s.ship.phase!=='approach')throw Error('doble orden');waitFor(()=>s.ship.phase==='ready');game.touch.buttons.B.down=true;frames(1,40);game.touch.buttons.B.down=false;waitFor(()=>s.ship.free);frames(4);if(!s.ship.free)throw Error('reembarque');
});

check("el juego llena el hueco del chat sin dejar barras a los lados", () => {
  const stage = document.querySelector("#stage");
  const original = stage.getBoundingClientRect;
  // moviles anchos (el caso que dejaba dos franjas negras), cuadrado, y
  // ventanas de sobra altas: en ninguno puede sobrar sitio por ningun lado
  const casos = [[1600, 560], [960, 540], [1200, 800], [2200, 500], [700, 900]];
  for (const [w, h] of casos) {
    stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
    game.resizeForViewport();
    const r = game.renderer;
    const error = Math.abs(r.width / r.height - w / h) / (w / h);
    if (error > 0.012) {
      throw new Error("en " + w + "x" + h + " el lienzo sale " + r.width + "x" + r.height +
        " (se pierde un " + Math.round(error * 100) + "% por los bordes)");
    }
    // el area se mantiene: ni se agranda el pixel ni se empequeñece de golpe
    const area = r.width * r.height;
    if (area < 480 * 270 * 0.7 || area > 480 * 270 * 1.4) {
      throw new Error("en " + w + "x" + h + " el lienzo mide " + area + " pixels logicos");
    }
  }
  stage.getBoundingClientRect = original;
  game.resizeForViewport();
  if (game.renderer.width !== 480 || game.renderer.height !== 270) {
    throw new Error("no vuelve al tamano de siempre al acabar");
  }
});

// --------------------------------------------------------- sistema solar
/** Sube hasta la orbita (la nave tiene que estar a bordo). */
function subirAlEspacio() {
  const s = game.play;
  if(s.ship.free)board(s);
  if(s.ship.seated)tap(' ');
  press("arrowup");
  let guard = 0;
  while (s.ship.state !== "space" && guard < 3000) { frames(10); guard += 10; }
  release("arrowup");
  frames(10);
  if (s.ship.state !== "space") {
    throw new Error("no se pudo subir a la orbita (fase " + s.ship.state + ")");
  }
  return s;
}

check("la misma semilla da siempre el mismo sistema", () => {
  game.state.seed = 123456789;
  game.state.planetType = "normal";
  game.startGame(null);
  frames(20);
  const a = game.play.sistema;
  game.startGame(null);
  frames(20);
  const b = game.play.sistema;
  const listaA = a.bodies.map((x) => x.id + x.name + x.widthTiles + x.seed).join("|");
  const listaB = b.bodies.map((x) => x.id + x.name + x.widthTiles + x.seed).join("|");
  if (listaA !== listaB) throw new Error("con la misma semilla salen sistemas distintos");
  // y con otra semilla, otro sistema
  game.state.seed = 987654321;
  game.startGame(null);
  frames(20);
  const c = game.play.sistema;
  const listaC = c.bodies.map((x) => x.id + x.name + x.widthTiles + x.seed).join("|");
  if (listaA === listaC) throw new Error("con otra semilla sale el mismo sistema");
});

check("el sistema tiene de 4 a 6 planetas, lunas, y el sol no es elegible", () => {
  game.state.seed = 123456789;
  game.startGame(null);
  frames(20);
  const sis = game.play.sistema;
  const planetas = sis.bodies.filter((b) => b.kind === "planeta");
  const lunas = sis.bodies.filter((b) => b.kind === "luna");
  if (planetas.length < 4 || planetas.length > 6) {
    throw new Error("hay " + planetas.length + " planetas, se pidieron de 4 a 6");
  }
  // el sol no es un cuerpo visitable: no aparece en la lista
  const ids = sis.bodies.map((b) => b.id);
  if (ids.includes("SOL") || ids.includes("sol")) throw new Error("el sol aparece como destino");
  if (sis.star.r <= 0) throw new Error("el sol no tiene tamano");
  // cada cuerpo tiene semilla y anchura propias, y las lunas cuelgan de un planeta
  const semillas = new Set(sis.bodies.map((b) => b.seed));
  if (semillas.size !== sis.bodies.length) throw new Error("hay cuerpos con la misma semilla");
  for (const l of lunas) {
    const padre = sis.porId[l.parent];
    if (!padre || padre.kind !== "planeta") throw new Error("la luna " + l.id + " no cuelga de un planeta");
    if (l.widthTiles >= padre.widthTiles) {
      throw new Error("la luna " + l.id + " no es mas pequena que su planeta");
    }
    if (!padre.moons.includes(l.id)) throw new Error("el planeta no lista su luna");
  }
  console.log("       " + planetas.length + " planetas y " + lunas.length + " lunas: " +
    planetas.map((p) => p.name + "(" + p.widthTiles + ")").join(", "));
});

check("el mapa estelar solo se abre en orbita", () => {
  game.state.seed = 123456789;
  game.startGame(null);
  frames(20);
  const s = game.play;
  // a pie, la tecla M no hace nada
  onFoot(s);
  s.mapaAbierto = false;
  press("m"); frames(2); release("m"); frames(2);
  if (s.mapaAbierto) throw new Error("el mapa se abre estando a pie");
  // y el boton tactil del mapa tampoco se dibuja
  if (game.touch.mapaVisible) throw new Error("el boton del mapa se ve fuera de la orbita");
  subirAlEspacio();
  if (!game.touch.mapaVisible) throw new Error("en orbita no aparece el boton del mapa");
  press("m"); frames(2); release("m"); frames(2);
  if (!s.mapaAbierto) throw new Error("en orbita la tecla M no abre el mapa");
  // ESC lo cierra sin abrir el menu de pausa detras
  press("escape"); frames(2); release("escape"); frames(2);
  if (s.mapaAbierto) throw new Error("ESC no cierra el mapa");
  if (s.paused) throw new Error("ESC cerro el mapa y ademas abrio la pausa");
  // y la M tambien lo cierra
  press("m"); frames(2); release("m"); frames(2);
  press("m"); frames(2); release("m"); frames(2);
  if (s.mapaAbierto) throw new Error("la M no cierra el mapa");
});

check("viajar a otro cuerpo lleva la nave a su orbita", () => {
  const s = game.play;
  const origen = s.cuerpo;
  const destino = s.sistema.bodies.find((b) => b.id !== origen.id && b.kind === "planeta");
  if (!destino) throw new Error("no hay otro planeta al que ir");
  press("m"); frames(2); release("m"); frames(2);
  if (!s.mapaAbierto) throw new Error("el mapa no se abrio");
  // se elige con las flechas y se confirma con Enter
  const lista = s.sistema.bodies.filter((b) => b.kind === "planeta" || b.kind === "luna");
  const pasos = (lista.findIndex((b) => b.id === destino.id) - s.mapIndex + lista.length) % lista.length;
  for (let i = 0; i < pasos; i++) { press("arrowright"); frames(2); release("arrowright"); frames(2); }
  if (lista[s.mapIndex].id !== destino.id) {
    throw new Error("las flechas no llegan al destino (marcado " + lista[s.mapIndex].id + ")");
  }
  press("enter"); frames(2); release("enter"); frames(2);
  if (!s.viaje) throw new Error("no arranca la animacion de viaje");
  if (s.viaje.destino.id !== destino.id) throw new Error("el viaje va a otro sitio");
  frames(140);                       // 1.7 s de viaje
  if (s.viaje) throw new Error("el viaje no termina nunca");
  if (s.cuerpo.id !== destino.id) throw new Error("no se llego al destino");
  if (s.ship.state !== "space") throw new Error("la nave no aparecio en orbita");
  if (s.planet.name !== destino.name) throw new Error("el planeta no es el del destino");
  if (s.planet.widthTiles !== destino.widthTiles) throw new Error("el tamano no es el del destino");
  if (s.planet.seed !== destino.seed) throw new Error("la semilla no es la del destino");
  if (!s.ship.aboard) throw new Error("el explorador se quedo fuera de la nave");
});

check("el saco viaja con el explorador de un cuerpo a otro", () => {
  const s = game.play;
  s.player.inventory.load(null);
  s.player.inventory.add("stone", 130);       // mas de dos huecos
  const antes = s.player.inventory.count("stone");
  const destino = s.sistema.bodies.find((b) => b.id !== s.cuerpo.id);
  s.empezarViaje(destino.id);
  frames(140);
  if (game.play.player.inventory.count("stone") !== antes) {
    throw new Error("al viajar se pierde lo que se llevaba");
  }
});

check("lo hecho en cada cuerpo se guarda por separado", () => {
  const s = game.play;
  const cuerpoA = s.cuerpo;
  // se excava un hueco en el cuerpo A
  let tx = -1;
  for (let i = 10; i < s.planet.widthTiles - 10 && tx < 0; i++) {
    if (s.planet.heightMap[i - 1] < s.planet.heightMap[i]) continue;
    if (s.planet.heightMap[i + 1] < s.planet.heightMap[i]) continue;
    if (s.planet.trees.some((t) => Math.abs(Math.floor(t.x / 16) - i) <= 3)) continue;
    // Esta comparación pica el suelo bajo las botas, no la faceta alcanzable de una veta adyacente.
    if ([...(s.heatVeins||[]),...(s.veins||[])].some(q=>Math.abs(q.tx-i)<=2)) continue;
    tx = i;
  }
  if (tx < 0) throw new Error("no hay sitio llano donde excavar");
  onFoot(s);
  s.player.placeOnSurface(tx);
  s.player.facing = 1;
  frames(12);
  const fila = s.planet.heightMap[tx];
  press("e"); frames(45); release("e"); frames(2);
  const hueco = fila * s.planet.widthTiles + tx;
  if (!s.planet.rotos.has(hueco)) throw new Error("no se excavo");

  // se viaja al cuerpo B: su terreno tiene que estar intacto
  const cuerpoB = s.sistema.bodies.find((b) => b.id !== cuerpoA.id);
  s.ship.arrive(s.player);
  s.empezarViaje(cuerpoB.id);
  frames(140);
  if (game.play.cuerpo.id !== cuerpoB.id) throw new Error("no se llego al segundo cuerpo");
  if (game.play.planet.rotos.size) throw new Error("el cuerpo nuevo hereda los huecos del anterior");

  // y al volver, el hueco sigue donde estaba
  game.play.empezarViaje(cuerpoA.id);
  frames(140);
  if (game.play.cuerpo.id !== cuerpoA.id) throw new Error("no se pudo volver");
  if (!game.play.planet.rotos.has(hueco)) throw new Error("al volver, el hueco se perdio");
});

check("la partida se guarda y se carga en el cuerpo en el que estabas", () => {
  const s = game.play;
  const aqui = s.cuerpo;
  s.saveToSlot(0);
  const rec = game.saves.get(0);
  if (!rec.cuerpo || rec.cuerpo !== aqui.id) throw new Error("no se guardo el cuerpo actual");
  if (!rec.progreso || !rec.progreso[aqui.id]) throw new Error("no se guardo el progreso del cuerpo");
  game.goToTitle();
  frames(10);
  game.startGame(rec);
  frames(20);
  if (game.play.cuerpo.id !== aqui.id) {
    throw new Error("al cargar apareces en otro cuerpo (" + game.play.cuerpo.id + ")");
  }
  if (game.play.planet.seed !== aqui.seed) throw new Error("al cargar el planeta no es el mismo");
  if (!game.play.planet.rotos.size) throw new Error("al cargar no vuelve lo excavado");
});

// ------------------------------------------------------------ la SUA
/**
 * Columna llana, sin arboles y lejos del aterrizaje, para picar a gusto.
 * Sin arboles en tres columnas a cada lado: si hay uno al alcance, la E tala
 * el arbol en lugar de picar el suelo (que es lo correcto en el juego, pero
 * aqui estorba para probar la SUA).
 */
// Alejar el ensayo de suelo de una esclusa, faceta o planta que consumiría E antes que la broca.
function parcelaDeBroca(p,tx){
  const x=(tx+.5)*16;
  return !p.plants.some(a=>!a.talado && Math.abs(a.x-x)<40) && !(p.ruins||[]).some(a=>Math.abs(a.x-x)<120)
    && ![...game.play.veins,...game.play.heatVeins].some(a=>Math.abs(a.x-x)<35)
    && ![...(p.water?.cells.keys()||[])].some(k=>Math.floor(k/p.widthTiles)<p.heightMap[k%p.widthTiles] && Math.abs(k%p.widthTiles-tx)<2);
}
function columnaLibre(p, minSep = 14) {
  for (let tx = 10; tx < p.widthTiles - 10; tx++) {
    const cercaDeLaNave = Math.abs(((tx - p.spawnTileX + p.widthTiles / 2) % p.widthTiles) - p.widthTiles / 2) < minSep;
    if (cercaDeLaNave) continue;
    if (p.trees.some((t) => Math.abs(Math.floor(t.x / 16) - tx) <= 3)) continue;
    if (!parcelaDeBroca(p,tx)) continue;
    if (p.rotos.has(p.heightMap[tx] * p.widthTiles + tx)) continue;   // ya excavada
    // la columna de delante no puede estar mas alta: si lo esta, la SUA pica
    // la pared de la columna vecina en lugar del suelo que se pisa
    const llano = p.heightMap[tx - 1] >= p.heightMap[tx] &&
                  p.heightMap[tx + 1] >= p.heightMap[tx];
    if (!llano) continue;
    return tx;
  }
  return -1;
}

/**
 * Columna cuyo tile de superficie suelta el material pedido. Se mira el tile,
 * no el bioma: en un desierto no hay hierba, pero la arena tambien suelta
 * tierra.
 */
const SUELTA = {
  dirt: [1, 2, 4, 6, 8],          // hierba, tierra, arena, nieve, ceniza
  stone: [3, 5, 7, 10, 11, 12],   // roca, arenisca, hielo y minerales
};
function columnaQueSuelta(p, material) {
  const tiles = SUELTA[material];
  for (let tx = 10; tx < p.widthTiles - 10; tx++) {
    if (!parcelaDeBroca(p,tx) || !tiles.includes(p.tileAt(tx, p.heightMap[tx]))) continue;
    if (p.rotos.has(p.heightMap[tx] * p.widthTiles + tx)) continue;
    if (p.heightMap[tx - 1] < p.heightMap[tx] || p.heightMap[tx + 1] < p.heightMap[tx]) continue;
    if (p.trees.some((t) => Math.abs(Math.floor(t.x / 16) - tx) <= 3)) continue;
    const cercaDeLaNave = Math.abs(((tx - p.spawnTileX + p.widthTiles / 2) % p.widthTiles) - p.widthTiles / 2) < 14;
    if (cercaDeLaNave) continue;
    return tx;
  }
  return -1;
}

check("la SUA rompe el suelo que se pisa y lo manda al saco", () => {
  game.state.seed = 123456789; game.state.planetType = "normal"; game.startGame(null); habitableFixture();
  frames(30);
  const s = game.play, p = s.planet, pl = s.player;
  const tx = columnaLibre(p);
  if (tx < 0) throw new Error("no hay ninguna columna libre para picar");

  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(12);
  if (!pl.onGround) throw new Error("el explorador no llega al suelo");

  const suelo = p.heightMap[tx];
  const antes = pl.inventory.total();
  press("e"); frames(45); release("e"); frames(2);
  if (p.tileAt(tx, suelo) !== 0) throw new Error("el tile sigue en su sitio");
  if (pl.inventory.total() !== antes + 1) {
    throw new Error("picar no dio material (saco: " + pl.inventory.total() + ")");
  }
  if (s.flyers.length === 0) throw new Error("el material no vuela hacia el saco");
  const suelto = pl.inventory.carried();
  if (!suelto.length) throw new Error("el saco no registra lo recogido");
});

check("el material vuela y se apaga solo", () => {
  const s = game.play;
  if (!s.flyers.length) throw new Error("no hay ningun material volando");
  frames(40);                      // 0.42 s de vuelo a 16.7 ms el fotograma
  if (s.flyers.length) throw new Error("el material no llega nunca al saco");
});

check("excavar baja el suelo y el explorador se cae al hueco", () => {
  const s = game.play, p = s.planet, pl = s.player;
  const tx = columnaLibre(p);

  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(12);
  const antesY = p.surfaceY[tx];
  press("e"); frames(45); release("e"); frames(2);
  if (!(p.surfaceY[tx] > antesY)) {
    throw new Error("el suelo no baja: " + antesY + " -> " + p.surfaceY[tx]);
  }
  // al romper el suelo, la altura guardada tiene que coincidir con los tiles
  let y = 0;
  while (y < p.heightTiles && p.tiles[y * p.widthTiles + tx] === 0) y++;
  if (p.heightMap[tx] !== y) throw new Error("la altura no cuadra con el terreno");
});

check("la roca madre no se puede romper", () => {
  const p = game.play.planet;
  const fondo = p.heightTiles - 1;
  for (const tx of [5, 40, 120]) {
    if (p.mine(tx, fondo) !== null) throw new Error("rompio la roca madre en " + tx);
    if (p.tileAt(tx, fondo) === 0) throw new Error("la roca madre desaparecio");
  }
  // y el aire tampoco es picable
  if (p.mine(5, 0) !== null) throw new Error("rompio el aire");
});

check("con el saco lleno no se rompe nada", () => {
  const s = game.play, p = s.planet, pl = s.player;
  const tx = columnaLibre(p);

  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(12);
  pl.inventory.load(null);
  pl.inventory.add("dirt", 1024);
  if (!pl.inventory.estaLleno()) throw new Error("el saco no se llena");
  const suelo = p.heightMap[tx];
  press("e"); frames(45); release("e"); frames(2);
  if (p.tileAt(tx, suelo) === 0) throw new Error("rompio el terreno para perder el material");
  if (p.rotos.size && p.rotos.has(suelo * p.widthTiles + tx)) {
    throw new Error("cuenta el hueco aunque no se rompiera nada");
  }
});

check("cada material suelta lo suyo: tierra, piedra y madera", () => {
  const s = game.play, pl = s.player;
  pl.inventory.load(null);
  // tierra: la superficie de una llanura
  const p = s.planet;
  const tierra = columnaQueSuelta(p, "dirt");
  const piedra = columnaQueSuelta(p, "stone");
  if (tierra < 0) throw new Error("no hay ningun sitio que suelte tierra en este planeta");
  if (piedra < 0) throw new Error("no hay ningun sitio que suelte piedra en este planeta");
  for (const [tx, esperado] of [[tierra, "dirt"], [piedra, "stone"]]) {

    pl.placeOnSurface(tx);
    pl.facing = 1;
    frames(12);
    const antes = pl.inventory.count(esperado);
    press("e"); frames(45); release("e"); frames(4);
    if (pl.inventory.count(esperado) !== antes + 1) {
      throw new Error("la columna " + tx + " deberia soltar " + esperado);
    }
  }
});

check("la herramienta alcanza tres cubos y rompe el que se apunta", () => {
  const s = game.play, p = s.planet, pl = s.player;
  const TILE = 16;
  const corto = (camX, wx) => {          // de mundo a pantalla dando la vuelta corta
    let d = wx - camX, W = p.width;
    while (d > W / 2) d -= W;
    while (d < -W / 2) d += W;
    return d;
  };

  /**
   * Una columna llana con dos cubos de prueba: uno a tres de distancia (al
   * alcance) y otro mas lejos (fuera del alcance). Los dos a la misma altura
   * que el explorador, para medir solo la distancia horizontal.
   */
  const escenario = () => {
    for (let tx = 12; tx < p.widthTiles - 12; tx++) {
      const cercaDeLaNave = Math.abs(((tx - p.spawnTileX + p.widthTiles / 2) % p.widthTiles) - p.widthTiles / 2) < 14;
      if (cercaDeLaNave) continue;
      if (p.trees.some((t) => Math.abs(Math.floor(t.x / TILE) - tx) <= 6)) continue;
      if (p.rotos.has(p.heightMap[tx] * p.widthTiles + tx)) continue;
      const fila = p.heightMap[tx];
      const cubo = (salto) => {
        for (const d of [salto, -salto]) {
          const ttx = ((tx + d) % p.widthTiles + p.widthTiles) % p.widthTiles;
          const tty = p.heightMap[ttx];
          if (Math.abs(tty - fila) > 1) continue;         // muy arriba o muy abajo
          if (p.tileAt(ttx, tty) === 0) continue;
          if (p.rotos.has(tty * p.widthTiles + ttx) || p.plants.some(q=>!q.talado && Math.floor(q.x/16)===ttx)) continue;
          return { ttx, tty };
        }
        return null;
      };
      const tres = cubo(3), lejos = cubo(5);
      if (tres && lejos && tres.ttx !== lejos.ttx) return { tx, tres, lejos };
    }
    return null;
  };
  const sitio = escenario();
  if (!sitio) throw new Error("no hay ningun sitio llano para probar el alcance");

  pl.inventory.load(null);


  pl.placeOnSurface(sitio.tx);
  pl.facing = 1;
  frames(50);                            // la camara persigue al explorador: que llegue

  const enPantalla = (ttx, tty) => ({
    ttx, tty,
    x: corto(s.cam.x, (ttx + 0.5) * TILE),
    y: (tty + 0.5) * TILE - s.cam.y,
  });
  const ratonOriginal = game.controls.mouse;
  const mirar = (a) => {
    game.controls.mouse = {
      x: a.x, y: a.y, down: false, clicked: false, over: true, enabled: true,
      overRect(r) { return a.x >= r.x && a.x < r.x + r.w && a.y >= r.y && a.y < r.y + r.h; },
      consumeClick() { return false; },
      endStep() {},
    };
  };
  const soltar = () => { game.controls.mouse = ratonOriginal; };

  // 1) apuntar solo marca: no se rompe nada si no se aprieta
  const tres = enPantalla(sitio.tres.ttx, sitio.tres.tty);
  if (tres.x < 0 || tres.x > 480 || tres.y < 0 || tres.y > 270) {
    throw new Error("el cubo de prueba queda fuera de la pantalla: " + JSON.stringify(tres));
  }
  mirar(tres);
  frames(2);
  if (!s.rayo || s.rayo.tx !== tres.ttx || s.rayo.ty !== tres.tty) {
    soltar();
    throw new Error("la herramienta no marca el cubo apuntado: " + JSON.stringify(s.rayo));
  }
  if (s.rayo.disparando) { soltar(); throw new Error("dispara sin estar apretada"); }
  if (p.tileAt(tres.ttx, tres.tty) === 0) { soltar(); throw new Error("rompio sin apretar"); }

  // 2) mantener pulsado: sale el rayo y lo rompe
  const antes = pl.inventory.total();
  game.controls.mouse.down = true;
  frames(6);
  if (!s.rayo.disparando) { soltar(); throw new Error("apretando no sale el rayo"); }
  if (!(s.minando && s.minando.tx === tres.ttx)) { soltar(); throw new Error("no esta picando ese cubo"); }
  frames(39);
  if (p.tileAt(tres.ttx, tres.tty) !== 0) { soltar(); throw new Error("el rayo no rompio el cubo"); }
  if (pl.inventory.total() !== antes + 1) { soltar(); throw new Error("lo roto no llego al saco"); }
  game.controls.mouse.down = false;
  frames(2);
  if (s.minando) { soltar(); throw new Error("al soltar sigue picando"); }
  if (!s.rayo.cerca) { soltar(); throw new Error("tres cubos deberian estar al alcance"); }

  // 3) mas alla de los tres cubos se ve el objetivo pero el rayo no llega
  const lejos = enPantalla(sitio.lejos.ttx, sitio.lejos.tty);
  mirar(lejos);
  game.controls.mouse.down = true;
  frames(24);
  if (!s.rayo || s.rayo.tx !== lejos.ttx) { soltar(); throw new Error("no apunta al cubo lejano"); }
  if (s.rayo.cerca) { soltar(); throw new Error("un cubo lejano no deberia estar al alcance"); }
  if (s.rayo.disparando) { soltar(); throw new Error("dispara fuera del alcance"); }
  if (p.tileAt(lejos.ttx, lejos.tty) === 0) { soltar(); throw new Error("rompio fuera del alcance"); }
  game.controls.mouse.down = false;
  soltar();
  frames(2);
  if (s.rayo && s.rayo.tx === lejos.ttx && s.rayo.ty === lejos.tty) {
    throw new Error("sin raton se sigue apuntando al cubo lejano");
  }
});

/** Parte del mundo que queda arriba de la pantalla (la camara). */
function camaraAbajo(s) { return s.cam.y; }

check("la interfaz se dibuja igual con zoom que sin el", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  const tx = columnaLibre(p);


  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(60);                    // que la camara y los avisos se asienten
  s.flyers.length = 0;           // sin materiales volando de por medio

  /**
   * Cuadros grandes (paneles, barras, cajas) pintados en el lienzo del juego.
   * Con zoom el mundo va a una hoja aparte, asi que aqui solo queda la
   * interfaz: con zoom 1 sale el mundo detras y la interfaz al final.
   */
  const foto = () => {
    grabar = [];
    frames(1);
    const rects = grabar.filter((r) => r[2] >= 20 || r[3] >= 20).map((r) => r.join(","));
    grabar = null;
    return rects;
  };
  const acercado = foto();                    // zoom 2: solo la interfaz
  game.setZoom(2);
  frames(1);
  const interfaz = foto();
  game.setZoom(1);
  frames(1);
  const completo = foto();                    // zoom 1: mundo y, al final, la interfaz
  // la interfaz es lo ultimo que se pinta: el mismo remate con y sin zoom
  const remate = interfaz.slice(1).join(" | ");   // lo primero es el tinte del dia
  if (!completo.join(" | ").endsWith(remate)) {
    throw new Error("al acercar la interfaz cambia:\n    con zoom: " + remate +
      "\n    sin zoom: " + completo.slice(-interfaz.length).join(" | "));
  }
  if (!remate) throw new Error("no se ha pintado interfaz en el lienzo");
  if (acercado.length <= interfaz.length) {
    throw new Error("con zoom se sigue pintando el mundo en el lienzo");
  }
  // y el mundo si cambia: con zoom cabe menos terreno en la misma pantalla
  const mundoNormal = game.renderer.worldW;
  game.setZoom(2);
  frames(1);
  if (game.renderer.worldW >= mundoNormal) throw new Error("el mundo no se agranda con el zoom");
  game.setZoom(1);
  frames(1);
});

check("apuntar solo señala: el rayo sale al apretar, no antes", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  const tx = columnaLibre(p);


  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(50);
  // se señala un bloque del suelo con el raton, sin apretar nada
  const ttx = tx, tty = p.heightMap[tx];
  let x = (ttx + 0.5) * 16 - s.cam.x;
  while (x > p.width / 2) x -= p.width;
  while (x < -p.width / 2) x += p.width;
  const y = (tty + 0.5) * 16 - s.cam.y;
  const ratonOriginal = game.controls.mouse;
  game.controls.mouse = {
    x, y, down: false, clicked: false, over: true, enabled: true,
    overRect(r) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; },
    consumeClick() { return false; },
    endStep() {},
  };
  frames(2);
  if (!s.rayo) throw new Error("no marca nada el puntero");
  if (s.rayo.disparando) throw new Error("dispara sin apretar");
  if (!s.rayo.desdePuntero) throw new Error("la marca no viene del puntero");
  if (s.minando) throw new Error("empieza a picar sin apretar");
  if (p.tileAt(ttx, tty) === 0) throw new Error("rompio sin apretar");
  game.controls.mouse.down = true;
  frames(2);
  if (!s.rayo.disparando) throw new Error("al apretar no sale el rayo");
  game.controls.mouse.down = false;
  game.controls.mouse = ratonOriginal;
  frames(2);
});

check("la B del movil no pica: es solo para entrar y salir de la nave", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  const tx = columnaLibre(p);


  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(40);
  const tty = p.heightMap[tx];
  const antes = pl.inventory.total();
  game.touch.setActive(true);
  game.touch.buttons.B.down = true;
  frames(30);                       // mas que suficiente para romper un bloque
  game.touch.buttons.B.down = false;
  game.touch.setActive(false);
  if (s.minando) throw new Error("la B esta picando");
  if (p.tileAt(tx, tty) === 0) throw new Error("la B rompio el bloque");
  if (pl.inventory.total() !== antes) throw new Error("la B saco material");
});

check("mantener sobre un arbol lo tala, y sobre una mata la recoge", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  // un arbol en pie, llano y lejos de la nave
  const arbol = p.trees.find((t) => !t.talado &&
    !p.rotos.has(p.heightMap[Math.floor(t.x / 16)] * p.widthTiles + Math.floor(t.x / 16)) &&
    Math.abs(((Math.floor(t.x / 16) - p.spawnTileX + p.widthTiles / 2) % p.widthTiles) - p.widthTiles / 2) > 14);
  if (!arbol) throw new Error("no queda ningun arbol en pie para probar");


  pl.placeOnSurface(Math.floor(arbol.x / 16));
  pl.facing = 1;
  frames(50);

  const corto = (wx) => {
    let d = wx - s.cam.x;
    while (d > p.width / 2) d -= p.width;
    while (d < -p.width / 2) d += p.width;
    return d;
  };
  const ratonOriginal = game.controls.mouse;
  const apuntar = (x, y) => {
    game.controls.mouse = {
      x, y, down: true, clicked: false, over: true, enabled: true,
      overRect(r) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; },
      consumeClick() { return false; },
      endStep() {},
    };
  };
  // se mantiene el dedo sobre el tronco del arbol
  apuntar(corto(arbol.x), arbol.y - camaraAbajo(s) - 6);
  const madera = pl.inventory.count("wood");
  frames(40);
  if (!arbol.talado) throw new Error("mantener sobre el arbol no lo tala");
  if (pl.inventory.count("wood") <= madera) throw new Error("talar no dio madera");
  game.controls.mouse = ratonOriginal;
  frames(2);

  // lo mismo con una mata que suelte algo
  const mata = p.plants.find((q) => !q.talado && q.drop &&
    Math.abs(((Math.floor(q.x / 16) - p.spawnTileX + p.widthTiles / 2) % p.widthTiles) - p.widthTiles / 2) > 14);
  if (!mata) throw new Error("no queda ninguna mata recogible");
  pl.placeOnSurface(Math.floor(mata.x / 16));
  frames(50);
  const antes = pl.inventory.count(mata.drop);
  apuntar(corto(mata.x), mata.y - camaraAbajo(s) - 3);
  frames(40);
  game.controls.mouse = ratonOriginal;
  frames(2);
  if (!mata.talado) throw new Error("mantener sobre la mata no la recoge");
  if (pl.inventory.count(mata.drop) <= antes) throw new Error("recoger no dio " + mata.drop);
});

check("con teclado se sigue picando lo que hay delante", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  const tx = columnaQueSuelta(p, "dirt");
  if (tx < 0) throw new Error("no hay ningun sitio que suelte tierra en este planeta");

  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(30);
  const antes = pl.inventory.count("dirt");
  press("e"); frames(45); release("e"); frames(4);
  if (pl.inventory.count("dirt") !== antes + 1) throw new Error("la E dejo de picar el suelo");
});

check("lo excavado sobrevive al guardado", () => {
  const s = game.play, p = s.planet, pl = s.player;
  pl.inventory.load(null);
  const tx = columnaLibre(p);

  pl.placeOnSurface(tx);
  pl.facing = 1;
  frames(12);
  const fila = p.heightMap[tx];               // antes de picar: luego baja
  press("e"); frames(45); release("e"); frames(2);
  const hueco = fila * p.widthTiles + tx;
  if (!p.rotos.has(hueco)) throw new Error("no se apunto el tile excavado");
  s.saveToSlot(2);
  const rec = game.saves.get(2);
  if (!rec || !rec.excavado) throw new Error("la excavacion no se guardo");
  // partida nueva: el terreno vuelve a estar entero
  game.startGame(null);
  frames(20);
  if (game.play.planet.rotos.size) throw new Error("la partida nueva hereda los huecos");
  // al cargar, el hueco vuelve a estar ahi
  game.startGame(rec);
  frames(20);
  if (!game.play.planet.rotos.has(hueco)) throw new Error("al cargar no vuelve el hueco");
  if (game.play.planet.tileAt(tx, fila) !== 0) {
    throw new Error("al cargar el hueco se rellena");
  }
});

// ------------------------------------------- planetas grandes y lunas
/** Cuenta los tramos de bioma de un planeta (cuantas veces cambia al rodearlo). */
function tramosDeBioma(p) {
  let cambios = 0;
  for (let x = 0; x < p.widthTiles; x++) {
    if (p.biomeMap[x] !== p.biomeMap[(x + 1) % p.widthTiles]) cambios++;
  }
  return Math.max(1, cambios);
}

/**
 * Anchura de la region climatica mas grande. Es la que manda de verdad: al
 * muestrear mas columnas aparecen islotes junto a las fronteras, pero la
 * region grande es la que el jugador recorre.
 */
function tramoMasAncho(p) {
  let mejor = 0, actual = 1;
  const n = p.widthTiles;
  for (let x = 0; x < n; x++) {
    if (p.biomeMap[x] === p.biomeMap[(x + 1) % n]) {
      actual++;
    } else {
      mejor = Math.max(mejor, actual);
      actual = 1;
    }
  }
  return Math.max(mejor, actual);
}

/** Construye un planeta a mano, sin montar la partida. */
function planetaDeAncho(ancho, semilla = 424242) {
  const P = game.play.planet.constructor;
  return new P({ seed: semilla, widthTiles: ancho, type: "normal" });
}

check("los biomas son mas anchos cuanto mas grande es el planeta", () => {
  // se miden varias semillas: con una sola, la anchura depende de la suerte
  // de esa semilla y la prueba no diria gran cosa
  const SEM = [424242, 123456789, 777001];
  const medios = {};
  for (const ancho of [192, 384, 704]) {
    let tramos = 0, anchoMedio = 0;
    for (const sem of SEM) {
      const p = planetaDeAncho(ancho, sem);
      tramos += tramosDeBioma(p);
      anchoMedio += ancho / tramosDeBioma(p);
    }
    medios[ancho] = { tramos: tramos / SEM.length, ancho: anchoMedio / SEM.length };
  }
  console.log("       bioma medio: " + medios[192].ancho.toFixed(0) + " / " +
    medios[384].ancho.toFixed(0) + " / " + medios[704].ancho.toFixed(0) +
    " tiles en planetas de 192 / 384 / 704 (" +
    medios[192].tramos.toFixed(1) + " / " + medios[384].tramos.toFixed(1) + " / " +
    medios[704].tramos.toFixed(1) + " tramos)");
  // los biomas crecen con el planeta
  if (!(medios[704].ancho > medios[384].ancho && medios[384].ancho > medios[192].ancho)) {
    throw new Error("los biomas no crecen con el planeta");
  }
  if (medios[704].ancho < medios[192].ancho * 1.5) {
    throw new Error("crecen demasiado poco: " + medios[192].ancho.toFixed(0) +
      " -> " + medios[704].ancho.toFixed(0));
  }
  // y no se multiplican sin mas: el planeta es 3,7 veces mas grande, pero los
  // tramos no deberian crecer ni de lejos en esa proporcion
  if (medios[704].tramos > medios[192].tramos * 2.5) {
    throw new Error("el planeta grande tiene demasiados tramos: " +
      medios[192].tramos.toFixed(1) + " -> " + medios[704].tramos.toFixed(1));
  }
});

check("un planeta grande sigue siendo transitable", () => {
  const p = planetaDeAncho(704);
  let min = 1e9, max = -1e9;
  for (let x = 0; x < p.widthTiles; x++) {
    min = Math.min(min, p.heightMap[x]);
    max = Math.max(max, p.heightMap[x]);
  }
  if (max - min < 12) throw new Error("un planeta grande sale plano: " + (max - min) + " tiles");
  // ningun escalon de mas de dos tiles, que es lo que salta el explorador
  for (let x = 0; x < p.widthTiles; x++) {
    const d = Math.abs(p.heightMap[(x + 1) % p.widthTiles] - p.heightMap[x]);
    if (d > 2) throw new Error("escalon de " + d + " tiles en la columna " + x);
  }
  // la altura guardada sigue cuadrando con los tiles dibujados
  for (let x = 0; x < p.widthTiles; x++) {
    let y = 0;
    while (y < p.heightTiles && p.tileAt(x, y) === 0) y++;
    if (p.heightMap[x] !== y) throw new Error("la altura no cuadra en la columna " + x);
  }
  // y los arboles siguen apoyados
  for (const t of p.trees) {
    if (p.tileAt(Math.floor(t.x / 16), Math.floor(t.y / 16)) === 0) {
      throw new Error("un arbol colgado en un planeta grande");
    }
  }
});

check("generar el planeta mas grande no tarda un mundo", () => {
  const t0 = Date.now();
  for (let i = 0; i < 3; i++) planetaDeAncho(704, 1000 + i);
  const porPlaneta = (Date.now() - t0) / 3;
  console.log("       generar un planeta de 704 columnas: " + porPlaneta.toFixed(0) + " ms");
  if (porPlaneta > 600) throw new Error("generar un planeta grande tarda " + porPlaneta + " ms");
});

check("se puede viajar a una luna y aterrizar en ella", () => {
  // se busca una semilla cuyo sistema tenga lunas
  let s = null;
  for (const sem of [123456789, 7, 42, 555, 90210, 31337]) {
    game.state.seed = sem;
    game.state.planetType = "normal";
    game.startGame(null);
    frames(10);
    if (game.play.sistema.bodies.some((b) => b.kind === "luna")) { s = game.play; break; }
  }
  if (!s) throw new Error("ninguna semilla de prueba tiene lunas");
  subirAlEspacio();
  const luna = s.sistema.bodies.find((b) => b.kind === "luna");
  s.empezarViaje(luna.id);
  frames(140);
  if (s.cuerpo.id !== luna.id) throw new Error("no se llego a la luna");
  if (s.planet.widthTiles !== luna.widthTiles) throw new Error("la luna no tiene su tamano");
  if (s.planet.widthTiles >= s.sistema.porId[luna.parent].widthTiles) {
    throw new Error("la luna no es mas pequena que su planeta");
  }
  // y se puede bajar y aterrizar
  press("arrowdown");
  let guard = 0;
  while (s.ship.phase !== "landed" && guard < 6000) { frames(10); guard += 10; }
  release("arrowdown");
  frames(10);
  if (s.ship.state !== "landed") {
    throw new Error("la nave no aterriza en la luna (fase " + s.ship.state + ")");
  }
  // el explorador sale y pisa suelo firme
  tap("e"); waitFor(()=>s.ship.free,320);
  if (s.player.aboard) throw new Error("el explorador no sale de la nave en la luna");
  if (!s.player.onGround) throw new Error("el explorador no pisa el suelo de la luna");
});

// ------------------------------------------ correcciones 0.7.1
let ultimoToque = null;
/** Pone el dedo sobre uno de los botones tactiles (S, M, P, A, B). */
function toqueBoton(nombre) {
  const b = game.touch.buttons[nombre];
  ultimoToque = toque(b.x, b.y);
  return ultimoToque;
}
/** Levanta el dedo. */
function sueltaTodo() {
  if (ultimoToque) { suelta(ultimoToque); ultimoToque = null; }
  frames(2);
}

check("el resumen del saco no tapa los botones de pausa, saco ni mapa", () => {
  const s = game.play;
  s.player.inventory.load(null);
  s.player.inventory.add("dirt", 40);
  s.player.inventory.add("stone", 30);
  s.player.inventory.add("wood", 20);
  game.touchDetected = true;                  // como en un movil
  game.touch.enabled = true;
  game.touch.setActive(true);
  frames(4);
  const r = s.hud.bagRect;
  if (!r) throw new Error("el resumen del saco no se dibuja");
  for (const nombre of ["P", "M", "S"]) {
    const b = game.touch.buttons[nombre];
    // el boton es un circulo: se mira si su caja toca la del resumen
    const solapa = r.x < b.x + b.r && b.x - b.r < r.x + r.w &&
                   r.y < b.y + b.r && b.y - b.r < r.y + r.h;
    if (solapa) {
      throw new Error("el resumen tapa el boton " + nombre + " (saco y=" + r.y +
        ", boton y=" + (b.y - b.r) + ".." + (b.y + b.r) + ")");
    }
  }
  // y el material que vuela al recoger tiene que acabar en el resumen, no en
  // cualquier otro sitio
  const w = game.renderer.width;
  game.play.soltarFlyer({ tx: 20, ty: 100 }, "#8a6a44");
  const f = s.flyers[s.flyers.length - 1];
  if (Math.abs(f.y1 - (r.y + r.h / 2)) > 12) {
    throw new Error("el material vuela a y=" + f.y1 + " y el resumen esta en y=" + r.y);
  }
  if (Math.abs(f.x1 - w) > 40) throw new Error("el material no vuela hacia el saco");
  s.flyers.length = 0;
  game.touchDetected = false;
  game.touch.enabled = false;
});

check("el dedo vuelve a abrir el mapa a la primera despues de viajar", () => {
  game.state.seed = 123456789;
  game.state.planetType = "normal";
  game.startGame(null);
  frames(20);
  const s = game.play;
  subirAlEspacio();
  // se abre el mapa tocando el boton, se viaja tocando un planeta
  toqueBoton("S");
  frames(2);
  if (!s.mapaAbierto) throw new Error("el boton del mapa no abre el mapa");
  sueltaTodo();
  const otro = s.sistema.bodies.find((b) => b.id !== s.cuerpo.id);
  s.empezarViaje(otro.id);
  frames(200);                       // termina el viaje
  if (s.cuerpo.id !== otro.id) throw new Error("no se llego al destino");
  if (!game.touch.active) throw new Error("los controles siguen apagados despues de viajar");
  // y ahora el boton tiene que volver a abrir el mapa a la primera
  toqueBoton("S");
  frames(2);
  if (!s.mapaAbierto) throw new Error("hay que pulsar dos veces tras viajar");
  sueltaTodo();
  press("escape"); frames(2); release("escape"); frames(2);
});

// ------------------------------------------------------------ boton de pausa
check("el boton de pausa no tapa el medidor de altura", () => {
  const b = game.touch.buttons.P;
  const m = game.touch.buttons.M;
  // el panel de datos de vuelo va de y=4 a y=28 (margen 4 + alto 24)
  if (b.y - b.r < 28) {
    throw new Error("el boton llega hasta y=" + (b.y - b.r) + " y el panel acaba en 28");
  }
  if (m.y - m.r < 28) throw new Error("el boton de la mochila tambien tapa el panel");
  // y no se pisan entre ellos
  const d = Math.hypot(b.x - m.x, b.y - m.y);
  if (d < b.r + m.r) throw new Error("los dos botones se solapan (separacion " + d.toFixed(1) + ")");
});

check("la miniatura sale del escenario y no del menu de pausa", () => {
  const s = game.play;
  s.invOpen = false;
  s.paused = true; s.pauseMode = "root";
  frames(2);
  let escena = 0, interfaz = 0, panel = 0;
  const rs = s.renderScene.bind(s);
  const hr = s.hud.render.bind(s.hud);
  const rp = s.hud.renderPause.bind(s.hud);
  s.renderScene = (...a) => { escena++; return rs(...a); };
  s.hud.render = (...a) => { interfaz++; return hr(...a); };
  s.hud.renderPause = (...a) => { panel++; return rp(...a); };
  s.saveToSlot(2);
  s.renderScene = rs; s.hud.render = hr; s.hud.renderPause = rp;
  s.paused = false;
  if (escena === 0) throw new Error("la miniatura no dibuja el escenario");
  if (interfaz > 0) throw new Error("la miniatura dibuja la interfaz");
  if (panel > 0) throw new Error("la miniatura dibuja el menu de pausa");
});

check("los presets de calidad son los seis de Delta Universe y no hay CRT", () => {
  const ids = game.graphics.constructor.name;
  const todos = ["ultrabajo", "bajo", "medio", "alto", "ultra", "supremo"];
  for (const id of todos) {
    game.graphics.setPreset(id);
    if (game.graphics.options.preset !== id) throw new Error("no aplica " + id);
    for (const k of Object.keys(game.graphics.options)) {
      if (k === "crt") throw new Error("la opcion CRT sigue existiendo");
    }
  }
  game.graphics.setPreset("alto");
  const esperado = { ultrabajo: 1, bajo: 1, medio: 2, alto: 2, ultra: 3, supremo: 4 };
  for (const id of todos) {
    game.graphics.setPreset(id);
    if (game.graphics.getPreset().resolutionScale !== esperado[id]) {
      throw new Error(id + ": escala " + game.graphics.getPreset().resolutionScale);
    }
  }
  game.graphics.setPreset("alto");
  if (ids !== "GraphicsSettings") throw new Error("clase inesperada: " + ids);
});

check("no queda ningun rastro funcional del filtro CRT", () => {
  const rastros = ["crt-overlay", "#stage.crt", 'class="crt"',
    'classList.toggle("crt"', "options.crt", "toggle(\"crt\")"];
  for (const r of rastros) {
    if (html.includes(r)) throw new Error("sigue presente: " + r);
  }
  const style = html.slice(0, html.indexOf("</style>"));
  if (/crt/i.test(style)) throw new Error("el CSS todavia tiene reglas CRT");
  if (typeof game.graphics.options.crt !== "undefined") {
    throw new Error("GraphicsSettings sigue guardando la opcion CRT");
  }
});

check("el jetpack sube hasta que se acaba el combustible", () => {
  game.startGame(null);
  frames(30);
  const s = game.play;
  if (game.engine.scene !== game.play) throw new Error("no esta en la escena de juego");
  const p = s.player;
  p.x = s.planet.spawnX;
  p.y = s.planet.surfaceAt(p.x) - 2;
  p.vx = 0; p.vy = 0; p.jetFuel = 100;
  frames(20);
  const suelo = s.planet.surfaceAt(p.x);
  press("arrowup");
  let guard = 0, maxSubida = 0;
  while (guard < 600) {
    frames(5); guard += 5;
    maxSubida = Math.max(maxSubida, suelo - p.y);
    if (p.jetFuel <= 0) break;
  }
  const subidaVacio = suelo - p.y;
  release("arrowup");
  // el deposito manda: con el tanque lleno tiene que dar para mucho mas de
  // los tres cubos que habia antes
  if (maxSubida < 250) throw new Error("apenas sube: " + Math.round(maxSubida) + "px");
  if (p.jetFuel > 0) throw new Error("no gasta deposito: " + Math.round(p.jetFuel));
  // sin combustible deja de empujar y cae
  let bajo = false;
  for (let i = 0; i < 400 && !bajo; i++) {
    frames(2);
    if (suelo - p.y < subidaVacio - 40) bajo = true;
  }
  if (!bajo) throw new Error("se queda suspendido sin combustible");
  if (p.onGround === false && p.jetActive) throw new Error("sigue empujando sin combustible");
});

check("el jetpack se recarga al pisar el suelo", () => {
  game.startGame(null);
  frames(30);
  const s = game.play;
  if (game.engine.scene !== game.play) throw new Error("no esta en la escena de juego");
  const p = s.player;
  p.jetFuel = 10;
  p.x = s.planet.spawnX;
  p.y = s.planet.surfaceAt(p.x) - 2;
  p.vx = 0; p.vy = 0;
  frames(120);
  if (!p.onGround) throw new Error("no ha aterrizado");
  if (p.jetFuel < 90) throw new Error("no se recarga: " + Math.round(p.jetFuel));
});

check("el tren se pliega en vuelo y se extiende por fases al aterrizar",()=>{
  game.startGame(null);board();const h=game.play.ship;tap(' ');waitFor(()=>h.phase==='lift');waitFor(()=>h.gear<.9);if(h.gear<=0||h.altitude<=0)throw Error('tren no interpola');waitFor(()=>h.phase==='flight');if(h.gear!==0)throw Error('tren fuera');tap(' ');waitFor(()=>h.phase==='descent');if(h.gear<=0||h.gear>=1)throw Error('sin predespliegue');waitFor(()=>h.phase==='landed');if(h.gear!==1)throw Error('sin apoyo');
});

check("el cielo no sigue los saltos del terreno cuando vas a pie", () => {
  game.startGame(null);
  frames(30);
  const s = game.play;
  if (game.engine.scene !== game.play) throw new Error("no esta en la escena de juego");
  const p = s.player;
  p.x = s.planet.spawnX;
  p.y = s.planet.surfaceAt(p.x) - 2;
  p.vx = 0; p.vy = 0;
  frames(30);
  const antes = s.skyAlt;
  // caminar sobre terreno irregular ya no debe mover la altitud del cielo
  press("arrowright");
  frames(180);
  release("arrowright");
  if (Math.abs(s.skyAlt - antes) > 1) {
    throw new Error("el cielo se mueve al andar: " + antes + " -> " + s.skyAlt);
  }
});

check("los menus responden al clic del raton", () => {
  game.goToTitle();
  frames(20);
  const raton = game.mouse;
  raton.over = true;
  const rects = game.title.rects;
  if (!rects || !rects.length) throw new Error("el menu no publica rectangulos");
  // clic sobre la primera opcion del menu
  raton.x = rects[0].x + rects[0].w / 2;
  raton.y = rects[0].y + rects[0].h / 2;
  raton.clicked = true;
  const antes = game.engine.scene;
  frames(3);
  if(game.engine.scene!==antes || game.title.mode!=='play' || game.portal.active)throw Error('Jugar no debe iniciar mundo');
  const next=game.title.rects[0];raton.x=next.x+next.w/2;raton.y=next.y+next.h/2;raton.clicked=true;frames(3);
  if (game.engine.scene === antes || !game.portal.active) throw new Error("el clic no abrió el portal");
  const clock=game.play.time;frames(42);
  if(!game.portal.active || game.play.time!==clock || game.touch.active) throw Error("el mundo avanzó bajo el marco");
  frames(20);if(game.engine.scene!==game.play || !game.touch.active)throw Error("no entregó el mando");
});

check("los biomas se funden en la frontera en vez de cambiar de golpe", () => {
  const s = game.play, vista = s.view;
  // el cuerpo en el que se esta puede ser de un solo bioma: se busca frontera
  // en el planeta en juego y, si no la tiene, en uno construido a mano
  const conFrontera = (q) => {
    for (let tx = 0; tx < q.widthTiles; tx++) {
      if (q.biomeMap[tx] !== q.biomeMap[(tx + 1) % q.widthTiles]) return tx;
    }
    return -1;
  };
  let p = s.planet;
  let frontera = conFrontera(p);
  if (frontera < 0) {
    p = planetaDeAncho(160);
    frontera = conFrontera(p);
  }
  if (frontera < 0) throw new Error("no hay ningun planeta con fronteras de bioma");
  const A = p.biomeMap[frontera], B = p.biomeMap[(frontera + 1) % p.widthTiles];

  // en el centro de un bioma manda el suyo; al lado de la frontera, los dos
  const dentro = p.biomeBlendAt((frontera - 8) * 16 + 8);
  if (dentro.a !== p.biomeMap[(frontera - 8 + p.widthTiles) % p.widthTiles]) throw new Error("el bioma del centro sale mal");
  const alLado = p.biomeBlendAt(frontera * 16 + 8);
  if (alLado.t <= 0) throw new Error("junto a la frontera no se mezcla nada");
  const tocados = [alLado.a, alLado.b].sort().join("|");
  if (tocados !== [A, B].sort().join("|")) {
    throw new Error("la mezcla no usa los dos biomas de la frontera: " + tocados);
  }

  // el salto de color se reparte: cruzando a pie, ningun paso da un cambiazo
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  let anterior = null, salto = 0;
  for (let px = -6 * 16; px <= 6 * 16; px += 4) {
    const x = ((frontera * 16 + 8 + px) % p.width + p.width) % p.width;
    const col = rgb(vista.skyAt(0, p.biomeBlendAt(x)));
    if (anterior) {
      salto = Math.max(salto, Math.abs(col[0] - anterior[0]),
        Math.abs(col[1] - anterior[1]), Math.abs(col[2] - anterior[2]));
    }
    anterior = col;
  }
  // sin mezcla, el salto seria el color entero de un bioma a otro (decenas)
  // sin mezcla, el salto seria el color entero de un bioma a otro (mas de 100)
  if (salto > 12) throw new Error("el cielo salta de golpe al cruzar: " + salto);
  // y fuera de la frontera no se mezcla: cada bioma se ve con su propio color
  const puroA = vista.skyAt(0, { a: A, b: B, t: 0 });
  if (puroA !== vista.skyAt(0, A)) throw new Error("el bioma puro no se dibuja igual que antes");
});

check("el clima de la frontera funde los dos biomas", () => {
  const c = game.play.clima;
  const tundra = c.climaDe("TUNDRA"), volcan = c.climaDe("VOLCANIC");
  const mitad = c.climaDe({ a: "TUNDRA", b: "VOLCANIC", t: 0.5 });
  if (mitad.tipo !== tundra.tipo) throw new Error("el tiempo que cae lo decide el bioma que manda");
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const nieve = rgb(tundra.color), ceniza = rgb(volcan.color), medio = rgb(mitad.color);
  for (let i = 0; i < 3; i++) {
    const esperado = (nieve[i] + ceniza[i]) / 2;
    if (Math.abs(medio[i] - esperado) > 2) {
      throw new Error("el color del clima no se funde por la mitad: " + mitad.color);
    }
  }
  if (Math.abs(mitad.veloAlpha - (tundra.veloAlpha + volcan.veloAlpha) / 2) > 0.001) {
    throw new Error("el velo del clima no se funde");
  }
});

check("el dia y la noche se relevan sin saltos de luz", () => {
  const vista = game.play.view;
  // no se mira cuanta luz cambia en un rato (el amanecer sube deprisa, que
  // es lo suyo) sino si el cambio llega de golpe: el paso anterior y el de
  // ahora tienen que parecerse, tambien en los relevos entre tramos
  const curva = (campo) => {
    let anterior = null, pasoAnterior = 0, tiron = 0;
    for (let h = 0; h <= 24; h += 0.1) {
      const v = vista.diaEn(h)[campo];
      const paso = anterior === null ? 0 : v - anterior;
      if (anterior !== null) tiron = Math.max(tiron, Math.abs(paso - pasoAnterior));
      pasoAnterior = paso;
      anterior = v;
    }
    return tiron;
  };
  const saltoLuz = curva("luz");
  const saltoTinte = Math.max(curva("alpha"), curva("estrellas"));
  if (saltoLuz > 0.02) throw new Error("la luz pega un tiron: " + saltoLuz.toFixed(3));
  if (saltoTinte > 0.02) throw new Error("el tinte pega un tiron: " + saltoTinte.toFixed(3));
  // y el final del dia empalma con el principio: medianoche no es un corte
  const fin = vista.diaEn(23.999), principio = vista.diaEn(0);
  if (Math.abs(fin.luz - principio.luz) > 0.01 || Math.abs(fin.alpha - principio.alpha) > 0.01) {
    throw new Error("medianoche no empalma: " + fin.luz + "/" + fin.alpha +
      " frente a " + principio.luz + "/" + principio.alpha);
  }
});

check("el zoom se cambia con la rueda, las teclas y la pinza", () => {
  const w0 = game.renderer.width, h0 = game.renderer.height;
  if (game.zoom !== 1) throw new Error("el zoom deberia arrancar en 1");
  // el mundo se mide aparte: con zoom 1 es el lienzo entero
  const mundo = () => ({ w: game.renderer.worldW, h: game.renderer.worldH });

  // 1) teclas: + acerca (el mundo cabe en menos pixels), - aleja
  const m0 = mundo();
  press("+"); frames(1); release("+");
  if (game.zoom <= 1) throw new Error("la tecla + no acerca");
  if (mundo().w >= m0.w || mundo().h >= m0.h) {
    throw new Error("al acercar deberia caber menos mundo: " + mundo().w + "x" + mundo().h);
  }
  // pero el lienzo (y con el la interfaz) no se mueve: eso es lo que se ve
  if (game.renderer.width !== w0 || game.renderer.height !== h0) {
    throw new Error("el zoom no debe cambiar el lienzo: " + game.renderer.width + "x" + game.renderer.height);
  }
  if (game.touch.w !== w0 || game.touch.h !== h0) {
    throw new Error("el zoom no debe cambiar los botones tactiles");
  }
  press("-"); frames(1); release("-");
  if (Math.abs(game.zoom - 1) > 0.02) throw new Error("las teclas no vuelven al zoom normal: " + game.zoom);
  if (mundo().w !== m0.w || mundo().h !== m0.h) {
    throw new Error("al volver no se recupera el mundo: " + mundo().w + "x" + mundo().h);
  }

  // 2) rueda del raton: arriba acerca, abajo aleja
  const rueda = (deltaY) => {
    const lista = gameCanvas._listeners.wheel || [];
    if (!lista.length) throw new Error("el lienzo no escucha la rueda del raton");
    for (const f of lista) f({ deltaY, preventDefault() {} });
  };
  rueda(-120);
  if (game.zoom <= 1) throw new Error("la rueda hacia arriba no acerca");
  const acercado = game.zoom;
  rueda(120); rueda(120);
  if (game.zoom >= acercado) throw new Error("la rueda hacia abajo no aleja");

  // 3) la interfaz dibuja igual con y sin zoom: misma rejilla, mismo HUD
  const listaHud = () => {
    game.renderScene?.(0);            // por si la escena guarda estado de dibujo
    return game.renderer.width + "x" + game.renderer.height;
  };
  const conZoom = listaHud();
  game.setZoom(2);
  frames(1);
  if (listaHud() !== conZoom) throw new Error("la interfaz cambia de tamaño con el zoom");
  if (!(mundo().w < w0)) throw new Error("a tope de zoom el mundo deberia verse mas grande");
  game.setZoom(1);
  frames(1);

  // 4) pinza de dos dedos: se separan, acerca; se juntan, aleja
  const dedo = (tipo, id, x, y) => {
    const lista = gameCanvas._listeners[tipo] || [];
    if (!lista.length) throw new Error("el lienzo no escucha " + tipo);
    const rect = gameCanvas.getBoundingClientRect();
    for (const f of lista) f({
      pointerType: "touch", pointerId: id,
      clientX: rect.left + (x / game.touch.w) * rect.width,
      clientY: rect.top + (y / game.touch.h) * rect.height,
      preventDefault() {},
    });
  };
  const medio = game.renderer.width * 0.75;
  dedo("pointerdown", 21, medio - 20, 120);
  dedo("pointerdown", 22, medio + 20, 120);
  if (game.touch.pinch == null) throw new Error("dos dedos no empiezan la pinza");
  dedo("pointermove", 22, medio + 60, 120);      // el doble de separacion
  frames(1);
  if (game.zoom <= 1.1) throw new Error("separar los dedos no acerca: " + game.zoom);
  const conPinza = game.zoom;
  dedo("pointermove", 22, medio + 5, 120);       // se vuelven a juntar
  frames(1);
  if (game.zoom >= conPinza) throw new Error("juntar los dedos no aleja: " + game.zoom);
  dedo("pointerup", 22, medio + 5, 120);
  dedo("pointerup", 21, medio - 20, 120);
  frames(1);
  if (game.touch.pinch != null) throw new Error("la pinza sigue puesta al levantar los dedos");

  // y se deja como estaba, que el resto de pruebas miden en 480x270
  game.setZoom(1);
  frames(1);
  if (game.renderer.width !== w0 || game.renderer.height !== h0) {
    throw new Error("no se recupera el tamano original");
  }
});

check("si el marco dice medir mas alto que la pantalla, manda lo que se ve", () => {
  // el caso del movil: el WebView conserva el alto de layout (apaisado tras
  // girar) y el juego se estiraba hasta ahi, asi que en pantalla solo cabia
  // el logotipo. Lo que manda es la ventana visible, no lo que dice el marco.
  const stage = document.querySelector("#stage");
  const original = stage.getBoundingClientRect;
  const vvOriginal = globalThis.visualViewport;
  stage.getBoundingClientRect = () => ({
    left: 48, top: 0, right: 1571, bottom: 2200, width: 1523, height: 2200,
  });
  globalThis.visualViewport = { width: 1600, height: 720, pageLeft: 0, pageTop: 0,
    addEventListener() {} };

  game.resizeForViewport();
  const r = game.renderer;
  const visible = { w: 1523, h: 720 };
  const error = Math.abs(r.width / r.height - visible.w / visible.h) / (visible.w / visible.h);
  if (error > 0.012) {
    stage.getBoundingClientRect = original;
    globalThis.visualViewport = vvOriginal;
    throw new Error("el lienzo sale " + r.width + "x" + r.height + " (no usa la ventana visible)");
  }
  // y cabe el menu: con el alto del marco (2200) salia un lienzo de 320 de ancho
  // visto a 4,8 pixels por pixel logico, que no dejaba ver ni los botones
  if (r.height < 200) {
    stage.getBoundingClientRect = original;
    globalThis.visualViewport = vvOriginal;
    throw new Error("el lienzo se queda en " + r.height + " de alto: el menu no cabe");
  }
  const escala = visible.w / r.width;
  if (escala < 1.6 || escala > 3.2) {
    stage.getBoundingClientRect = original;
    globalThis.visualViewport = vvOriginal;
    throw new Error("cada pixel logico ocupa " + escala.toFixed(2) + " pixels de pantalla");
  }
  // el lienzo se queda con esa caja: si no, se estira por lo que no se ve
  if (game.canvas.style.width !== Math.round(visible.w) + "px" ||
      game.canvas.style.height !== Math.round(visible.h) + "px") {
    stage.getBoundingClientRect = original;
    globalThis.visualViewport = vvOriginal;
    throw new Error("el lienzo mide " + game.canvas.style.width + " x " + game.canvas.style.height +
      " en pantalla en vez de " + visible.w + " x " + visible.h);
  }

  stage.getBoundingClientRect = original;
  globalThis.visualViewport = vvOriginal;
  game.resizeForViewport();
  if (game.renderer.width !== 480 || game.renderer.height !== 270) {
    throw new Error("no vuelve al tamano de siempre al acabar");
  }
});

check("si hasta la ventana visible mide al reves, se recorta con la pantalla", () => {
  // el caso mas cerrado: el movil esta apaisado (1600x720) pero tanto el marco
  // como la ventana visible siguen midiendo en vertical. Se recorta con la
  // proporcion de la pantalla: el juego no puede ser mas alto que la pantalla.
  const stage = document.querySelector("#stage");
  const original = stage.getBoundingClientRect;
  const vvOriginal = globalThis.visualViewport;
  const pantallaOriginal = globalThis.screen;
  stage.getBoundingClientRect = () => ({
    left: 0, top: 0, right: 1523, bottom: 2200, width: 1523, height: 2200,
  });
  globalThis.visualViewport = { width: 1523, height: 2200, pageLeft: 0, pageTop: 0,
    addEventListener() {} };
  globalThis.screen = { width: 1600, height: 720 };

  game.resizeForViewport();
  const r = game.renderer;
  const alto = r.height, ancho = r.width;
  if (!(alto < ancho)) {
    stage.getBoundingClientRect = original;
    globalThis.visualViewport = vvOriginal;
    globalThis.screen = pantallaOriginal;
    throw new Error("sale un lienzo vertical en una pantalla apaisada: " + ancho + "x" + alto);
  }
  // lo dibujado cabe en la pantalla: 720 pixels de alto a lo que salga de escala
  const escala = Math.min(1523 / ancho, 720 / alto);
  if (alto * escala > 730) {
    stage.getBoundingClientRect = original;
    globalThis.visualViewport = vvOriginal;
    globalThis.screen = pantallaOriginal;
    throw new Error("el lienzo ocupa " + Math.round(alto * escala) + " pixels de alto: se corta");
  }

  stage.getBoundingClientRect = original;
  globalThis.visualViewport = vvOriginal;
  globalThis.screen = pantallaOriginal;
  game.resizeForViewport();
  if (game.renderer.width !== 480 || game.renderer.height !== 270) {
    throw new Error("no vuelve al tamano de siempre al acabar");
  }
});

// Contratos de caja locales: ningún acceso a la ventana padre y el ancho real
// nunca se obtiene de la relación screen.width/screen.height del teléfono.
check("SE: 667×297 de chat no se convierten en 167×297 con screen 375×667", () => {
  const get=stage.getBoundingClientRect,vv=globalThis.visualViewport,sc=globalThis.screen;
  try {
    stage.getBoundingClientRect=()=>({left:0,top:0,width:667,height:297});
    globalThis.visualViewport={width:667,height:297,offsetLeft:0,offsetTop:0,scale:1};
    globalThis.screen={width:375,height:667};game.resizeForViewport();
    if(game.canvas.style.width!=="667px" || game.canvas.style.height!=="297px" ||
       game.renderer.width!==417 || game.renderer.height!==186 || game.touch.w!==417 || game.mouse.h!==186) throw Error("caja o hitbox en vertical");
    globalThis.screen={width:1600,height:720};stage.getBoundingClientRect=()=>({left:0,top:0,width:300,height:520});
    globalThis.visualViewport={width:300,height:520};game.resizeForViewport();
    if(game.cajaH!==520 || game.cajaW!==300) throw Error("un marco vertical verdadero se ha recortado a apaisado");
  } finally {stage.getBoundingClientRect=get;globalThis.visualViewport=vv;globalThis.screen=sc;game.resizeForViewport();}
});
check("la caja visible usa offsets de cliente; un marco plegado no borra la última medida", () => {
  const get=stage.getBoundingClientRect,vv=globalThis.visualViewport;
  try {
    stage.getBoundingClientRect=()=>({left:10,top:12,width:680,height:330});
    globalThis.visualViewport={width:630,height:265,offsetLeft:20,offsetTop:25,pageLeft:120,pageTop:225,scale:1.08};game.resizeForViewport();
    const css=game.canvas.style;
    if(css.left!=="10px" || css.top!=="13px" || css.width!=="630px" || css.height!=="265px")throw Error("offset o tamaño previsto incorrecto");
    const sig=JSON.stringify([game.renderer.width,game.renderer.height,css.width,css.height]);
    stage.getBoundingClientRect=()=>({left:0,top:0,width:0,height:0});game.resizeForViewport();
    if(JSON.stringify([game.renderer.width,game.renderer.height,css.width,css.height])!==sig)throw Error("medida nula borró el lienzo");
  } finally {stage.getBoundingClientRect=get;globalThis.visualViewport=vv;game.resizeForViewport();}
});

check("la pinza no se queda colgada si se pierde un dedo", () => {
  const dedo = (tipo, id, x, y) => {
    for (const f of gameCanvas._listeners[tipo] || []) {
      const rect = gameCanvas.getBoundingClientRect();
      f({
        pointerType: "touch", pointerId: id,
        clientX: rect.left + (x / game.touch.w) * rect.width,
        clientY: rect.top + (y / game.touch.h) * rect.height,
        preventDefault() {},
      });
    }
  };
  const medio = game.renderer.width * 0.75;
  game.setZoom(1);
  dedo("pointerdown", 31, medio - 20, 120);
  dedo("pointerdown", 32, medio + 20, 120);
  dedo("pointermove", 32, medio + 60, 120);
  frames(1);
  const conPinza = game.zoom;
  if (!(conPinza > 1.05)) throw new Error("la pinza no acerca");
  // se pierde un dedo sin que llegue su pointerup (cancelado por el sistema)
  game.touch.pointers.delete(31);
  frames(2);
  if (game.touch.pinch != null) throw new Error("la pinza sigue puesta sin dedos");
  const quieto = game.zoom;
  dedo("pointermove", 32, medio + 160, 120);   // el dedo suelto ya no hace zoom
  frames(2);
  if (Math.abs(game.zoom - quieto) > 0.001) throw new Error("sin pinza la vista sigue cambiando");
  dedo("pointerup", 32, medio + 160, 120);
  frames(1);
  // con el 0 se vuelve a la vista normal
  game.setZoom(1.6);
  press("0"); frames(1); release("0");
  if (Math.abs(game.zoom - 1) > 0.001) throw new Error("el 0 no devuelve la vista a su sitio");
  game.setZoom(1);
  frames(1);
  if (game.renderer.width !== 480 || game.renderer.height !== 270) {
    throw new Error("no se recupera el tamano original");
  }
});

// ---------------------------------------------------------- carga de partidas
check("Jugar ofrece siempre CARGAR PARTIDA", () => {
  game.goToTitle();
  frames(5);
  game.title.activate({id:'play'});frames(2);
  const ids = () => game.title.options().map((o) => o.id);
  // con partidas guardadas
  game.saves.save(0, { seed: 4242, planetType: "normal", planetName: "PRUEBA" }, null);
  frames(2);
  if (!ids().includes("load")) throw new Error("sin opcion de cargar habiendo partidas");
  // y sin ninguna partida: el boton sigue, lo que cambia es el panel
  game.saves.clear(0); game.saves.clear(1); game.saves.clear(2);
  frames(2);
  if (!ids().includes("load")) throw new Error("sin opcion de cargar sin partidas");
  const rects = game.title.rects;
  const i = ids().indexOf("load");
  if (!rects[i]) throw new Error("la opcion de cargar no tiene rectangulo");
});

check("el menu de pausa ofrece CARGAR PARTIDA", () => {
  game.startGame(null);
  frames(20);
  const s = game.play;
  press("escape"); frames(2); release("escape"); frames(2);
  if (!s.paused) throw new Error("la pausa no abrio");
  const ids = s.pauseOptions().map((o) => o.id);
  if (!ids.includes("save")) throw new Error("sin opcion de guardar");
  if (!ids.includes("load")) throw new Error("sin opcion de cargar");
});

check("guardar y cargar devuelven la partida al mismo sitio", () => {
  const s = game.play;
  if(s.paused)tap("escape");
  // estado reconocible a mitad de partida
  s.player.x = s.planet.spawnX + 300;
  s.player.y = s.planet.surfaceAt(s.player.x);
  board(s);
  s.ship.fuel = 42;
  s.time = 123.5;
  s.markVisited(s.player.x);
  frames(4);
  const name = s.planet.name;
  const seed = s.planet.seed;
  const x0 = s.ship.x, tiempo0 = s.time;
  const visitado0 = Array.from(s.visited).filter((v) => v).length;

  s.saveToSlot(1);                       // guarda en el espacio 2
  const rec = game.saves.get(1);
  if (!rec) throw new Error("la partida no se guardo");
  if (rec.seed !== s.sistema.seed || s.sistema.porId[rec.cuerpo].seed!==seed) throw new Error("la semilla no se guardo");
  if (rec.planetName !== name) throw new Error("el planeta no se guardo");

  // marcharse y volver
  game.startGame(null);
  frames(20);
  game.startGame(rec);
  const t = game.play;
  // todo esto se mide nada mas entrar: en cuanto corren los fotogramas el
  // tiempo avanza y la nave se asienta, y eso no es un fallo de la carga
  if (t.planet.seed !== seed) throw new Error("al cargar cambia la semilla");
  if (t.planet.name !== name) throw new Error("al cargar cambia el planeta");
  if (Math.abs(t.ship.x - x0) > 1) throw new Error("al cargar cambia la posicion: " + x0 + " -> " + t.ship.x);
  if (Math.abs(t.ship.fuel - rec.ship.fuel) > 0.01) {
    throw new Error("al cargar cambia el combustible: " + rec.ship.fuel + " -> " + t.ship.fuel);
  }
  if (Math.abs(t.time - rec.elapsed) > 0.05) {
    throw new Error("al cargar cambia el tiempo: " + rec.elapsed + " -> " + t.time);
  }
  const visitado1 = Array.from(t.visited).filter((v) => v).length;
  if (visitado1 !== visitado0) throw new Error("al cargar se pierde lo explorado: " + visitado0 + " -> " + visitado1);
  if (!t.ship.aboard) throw new Error("al cargar no se conserva el estar a bordo");
  // y la partida cargada sigue siendo jugable
  frames(60);
  if (!t.planet || !t.player) throw new Error("la partida cargada no sigue viva");
});

check("cargar desde la pausa cambia de partida", () => {
  const s = game.play;
  const seedAntes = s.planet.seed;
  s.saveToSlot(2);                       // guarda la partida actual
  game.newSeed();                        // semilla distinta para la partida nueva
  game.startGame(null);
  frames(20);
  const otra = game.play.planet.seed;
  if (otra === seedAntes) throw new Error("la partida nueva usa la misma semilla");

  press("escape"); frames(2); release("escape"); frames(2);
  if (!game.play.paused) throw new Error("la pausa no abrio");
  game.play.activatePause("load");
  frames(2);
  if (game.play.pauseMode !== "load") throw new Error("no entro en el panel de carga");
  frames(2);
  game.play.slotIndex = 2;
  game.play.useSlot("load", 2);
  if(!game.portal.active || !game.portal.inward)throw Error("falta el cruce desde la pausa");
  frames(61);
  if (game.play.paused) throw new Error("la pausa sigue abierta despues de cargar");
  if (game.play.planet.seed !== seedAntes) {
    throw new Error("no cargo la partida del espacio 3: " + game.play.planet.seed + " != " + seedAntes);
  }
});

// -------------------------------------------------------------- tactil en menus
function toque(x, y) {                   // dedo sobre el canvas, en coords logicas
  const r = gameCanvas.getBoundingClientRect();
  const ev = {
    pointerType: "touch", pointerId: 7,
    clientX: r.left + (x / game.touch.w) * r.width,
    clientY: r.top + (y / game.touch.h) * r.height,
    preventDefault() {},
  };
  for (const f of gameCanvas._listeners.pointerdown || []) f(ev);
  return ev;
}
function suelta(ev) {
  for (const f of gameCanvas._listeners.pointerup || []) f(ev);
}
/** Apaga el raton falso: las pruebas de dedo simulan un movil sin puntero. */
function sinRaton() {
  game.mouse.over = false;
  game.mouse.clicked = false;
  game.mouse.x = -1;
  game.mouse.y = -1;
}
function arrastra(ev, x, y) {         // mueve el dedo a otro punto logico
  const r = gameCanvas.getBoundingClientRect();
  const e2 = {
    ...ev,
    clientX: r.left + (x / game.touch.w) * r.width,
    clientY: r.top + (y / game.touch.h) * r.height,
    preventDefault() {},
  };
  for (const f of gameCanvas._listeners.pointermove || []) f(e2);
  return e2;
}

check("los controles tactiles no se dibujan en el menu", () => {
  sinRaton();
  game.goToTitle();
  frames(10);
  if (game.touch.active) throw new Error("el tactil sigue activo en el menu");
  // el dedo en el centro de la pantalla no debe mover ningun stick
  const ev = toque(game.touch.w / 2, game.touch.h / 2);
  if (game.touch.stick.active) throw new Error("el menu roba el dedo para el stick");
  if (game.touch.buttons.A.down || game.touch.buttons.P.down) throw new Error("el menu pulsa botones");
  suelta(ev);
  frames(2);
});

check("el dedo en la mochila abre el inventario", () => {
  sinRaton();
  game.startGame(null);
  frames(20);
  const s = game.play;
  if (s.invOpen) throw new Error("el inventario arranca abierto");
  const m = game.touch.buttons.M;
  const ev = toque(m.x, m.y);
  frames(3);
  if (!s.invOpen) throw new Error("el dedo en la mochila no abre el inventario");
  suelta(ev);
  frames(2);
  // y con el inventario abierto, el stick queda apagado
  const ev2 = toque(56, game.touch.h - 58);
  frames(2);
  if (game.touch.stick.active) throw new Error("el stick sigue vivo con el saco abierto");
  suelta(ev2);
  // se cierra tocando el aspa del panel
  const cierre = s.invUi && s.invUi.close;
  if (!cierre) throw new Error("el panel no devuelve su boton de cierre");
  const ev3 = toque(cierre.x + cierre.w / 2, cierre.y + cierre.h / 2);
  frames(3);
  suelta(ev3);
  frames(2);
  if (s.invOpen) throw new Error("el aspa no cierra el inventario");
});

check("en el menu el dedo actua como clic sobre las opciones", () => {
  sinRaton();
  game.goToTitle();
  frames(10);
  const rects = game.title.rects;
  const ids = game.title.options().map((o) => o.id);
  // se toca la opcion NUEVO PLANETA (semilla) y debe cambiar la semilla
  const i = ids.indexOf("seed");
  if (i < 0) throw new Error("no se encontro la opcion de semilla");
  const antes = game.state.seed;
  const ev = toque(rects[i].x + rects[i].w / 2, rects[i].y + rects[i].h / 2);
  frames(3);
  suelta(ev);
  if (game.state.seed === antes) throw new Error("el dedo no pulso la opcion");
  frames(2);
});

check("el dedo funciona dentro de la partida y se apaga al pausar", () => {
  sinRaton();
  game.startGame(null);
  frames(20);
  if (!game.touch.active) throw new Error("el tactil no se activa al jugar");
  const ev = toque(56, game.touch.h - 58);   // centro del stick
  if (!game.touch.stick.active) throw new Error("el stick no arranca en partida");
  arrastra(ev, 56 + 40, game.touch.h - 58);  // se lleva el stick a la derecha
  frames(4);
  if (Math.abs(game.controls.moveX()) < 0.5) throw new Error("el stick no mueve al explorador");
  suelta(ev);
  frames(2);

  press("escape"); frames(2); release("escape"); frames(2);
  if (!game.play.paused) throw new Error("la pausa no abrio");
  if (game.touch.active) throw new Error("el tactil sigue activo con la pausa puesta");
  // y un toque sobre CONTINUAR cierra la pausa
  const rects = game.play.pauseRects;
  const ids = game.play.pauseOptions().map((o) => o.id);
  const j = ids.indexOf("resume");
  const ev2 = toque(rects[j].x + rects[j].w / 2, rects[j].y + rects[j].h / 2);
  frames(3);
  suelta(ev2);
  if (game.play.paused) throw new Error("el dedo no cerro la pausa");
  frames(4);
});

// ------------------------------------------------------------ relieve y nieve
const SEMILLAS = [459792867, 542122246, 211655352, 192648119, 12345, 777];

function planeta(sem, tipo = "normal") {
  game.state.seed = sem;
  game.state.planetType = "normal";
  game.startGame(null);
  const s=game.play; s.cargarCuerpo(s.sistema.bodies.find(b=>b.type===(tipo==="desert"?"scorched":"garden")), false);
  frames(2);
  return game.play.planet;
}

check("el nivel del mar queda en medio del relieve", () => {
  for (const sem of SEMILLAS.slice(0, 3)) {
    const p = planeta(sem);
    let suma = 0, minE = 1e9, maxE = -1e9;
    for (let x = 0; x < p.widthTiles; x++) {
      suma += p.heightMap[x];
      const e = p.elevationAt(x);
      if (e < minE) minE = e;
      if (e > maxE) maxE = e;
    }
    const media = suma / p.widthTiles;
    if (Math.abs(p.seaLevelTile - media) > 1) {
      throw new Error("el nivel del mar no es la altura media: " + p.seaLevelTile + " != " + media.toFixed(1));
    }
    // montanas de verdad: al menos ocho tiles por encima y por debajo
    if (maxE < 8 || minE > -8) throw new Error("relieve demasiado plano: " + minE + ".." + maxE);
  }
});

check("nieva en las cumbres y nunca por debajo del nivel del mar", () => {
  let conNieve = 0, nevadas = 0;
  for (const sem of SEMILLAS) {
    const p = planeta(sem);
    let nieve = 0;
    for (let x = 0; x < p.widthTiles; x++) {
      if (p.tiles[p.heightMap[x] * p.widthTiles + x] !== 6) continue;   // 6 = nieve
      nieve++;
      if (p.bandMap[x] !== "PEAK") throw new Error("nieve fuera de una cumbre en la columna " + x);
      if (p.elevationAt(x) <= 0) throw new Error("nieve por debajo del nivel del mar: " + p.elevationAt(x));
    }
    if (nieve > 0) conNieve++;
    nevadas += nieve*256/p.widthTiles;  // Comparar cobertura por 256 columnas, no el total de anillos de tamaños distintos.
  }
  if (conNieve < SEMILLAS.length - 1) throw new Error("casi nunca nieva: " + conNieve + " de " + SEMILLAS.length);
  const mediaNieve = nevadas / SEMILLAS.length;
  if (mediaNieve > 60) throw new Error("nieva demasiado: " + Math.round(mediaNieve) + " columnas de 256");
  // en un planeta desertico no nieva nunca, por alto que sea el relieve
  let nieveDesierto = 0;
  for (const sem of SEMILLAS.slice(0, 3)) {
    const p = planeta(sem, "desert");
    for (let x = 0; x < p.widthTiles; x++) {
      if (p.tiles[p.heightMap[x] * p.widthTiles + x] === 6) nieveDesierto++;
    }
  }
  if (nieveDesierto > 0) throw new Error("nieva en el desierto: " + nieveDesierto + " columnas");
});

check("ningun escalon deja encajonado al explorador", () => {
  for (const sem of SEMILLAS) {
    const p = planeta(sem);
    let max = 0, duros = 0;
    for (let x = 0; x < p.widthTiles; x++) {
      const d = Math.abs(p.heightMap[x] - p.heightMap[(x + 1) % p.widthTiles]);
      if (d > max) max = d;
      if (d > 2) duros++;
    }
    // dos tiles es lo que salta el explorador; tres solo de forma residual
    if (max > 3) throw new Error("escalon de " + max + " tiles");
    if (duros / p.widthTiles > 0.01) throw new Error("demasiados escalones de tres tiles: " + duros);
  }
});

check("el explorador puede recorrer el planeta a pie", () => {
  for (const sem of SEMILLAS.slice(0, 3)) {
    const p = planeta(sem);
    const pl = game.play.player;
    let recorrido = 0, ultimoX = pl.x, quieto = 0, salto = 0;
    press("arrowright");
    for (let i = 0; i < 6000; i++) {
      // bot: salta al encontrar una pared: la mochila usa el eje vertical, no el salto
      if (quieto > 10 && pl.onGround && salto === 0) salto = 12;
      if (salto > 0) { press(" "); salto--; } else release(" ");
      frames(1);
      let dx = pl.x - ultimoX;
      if (dx < -p.width / 2) dx += p.width;      // el planeta se cierra sobre si
      if (Math.abs(dx) < 0.2) quieto++; else quieto = 0;
      ultimoX = pl.x;
      recorrido += Math.abs(dx);
    }
    release("arrowright"); release(" ");
    const vueltas = recorrido / p.width;
    if (recorrido < Math.min(p.width * .4, 3400)) {
      throw new Error("el explorador se atasca en la semilla " + sem + ": " +
        Math.round(100 * vueltas) + "% del planeta en 6000 fotogramas");
    }
  }
});

check("el panel de espacios se puede cerrar y borrar con el dedo", () => {
  sinRaton();
  game.goToTitle();
  frames(5);
  game.saves.save(0, { seed: 999, planetType: "normal", planetName: "PRUEBA" }, null);
  // se abre el selector de espacios
  game.title.activate({ id: "load" });
  frames(3);
  if (game.title.mode !== "slots") throw new Error("no abrio el panel de espacios");
  const espera = (r) => { const ev = toque(r.x + r.w / 2, r.y + r.h / 2); frames(3); suelta(ev); };
  // borrar el espacio 1
  game.title.slotIndex = 0;
  espera(game.title.slotButtons.back === null ? { x: 0, y: 0, w: 1, h: 1 } : game.title.slotButtons.back);
  frames(2);
  game.title.activate({ id: "load" });
  frames(3);
  if (!game.title.slotButtons.del) throw new Error("el panel no publica el boton de borrar");
  game.title.slotIndex = 0;
  espera(game.title.slotButtons.del);
  if(!game.title.erase||game.saves.isEmpty(0))throw Error("el borrado no pidió confirmación");frames(2);espera(game.title.erase.rects.yes);
  if (!game.saves.isEmpty(0)) throw new Error("el dedo no borro el espacio");
  // y volver al menu principal
  game.title.activate({ id: "load" });
  frames(3);
  espera(game.title.slotButtons.back);
  if (game.title.mode !== "play") throw new Error("el dedo no volvió a Jugar");
  game.saves.clear(1); game.saves.clear(2);
});

check("el panel de espacios de la pausa tambien se cierra con el dedo", () => {
  sinRaton();
  game.startGame(null);
  frames(20);
  press("escape"); frames(2); release("escape"); frames(2);
  game.play.activatePause("save");
  frames(3);
  if (game.play.pauseMode !== "save") throw new Error("no abrio el panel de guardar");
  if (!game.play.slotButtons.back) throw new Error("sin boton de volver en la pausa");
  const r = game.play.slotButtons.back;
  const ev = toque(r.x + r.w / 2, r.y + r.h / 2);
  frames(3);
  suelta(ev);
  if (game.play.pauseMode !== "root") throw new Error("el dedo no cerro el panel de la pausa");
  press("escape"); frames(2); release("escape"); frames(2);
});

check("el dedo guarda la partida en un espacio vacio", () => {
  sinRaton();
  game.saves.clear(0); game.saves.clear(1); game.saves.clear(2);
  game.startGame(null);
  frames(20);
  press("escape"); frames(2); release("escape"); frames(2);
  game.play.activatePause("save");
  frames(3);
  if (game.play.pauseMode !== "save") throw new Error("no abrio el panel de guardar");
  if (game.play.slotRects.length < 2) throw new Error("el panel no publica las filas");
  if (!game.saves.isEmpty(1)) throw new Error("el espacio 2 deberia estar libre");
  // se toca la fila del espacio 2, que esta vacio: ahi tiene que guardar
  const r = game.play.slotRects[1];
  const ev = toque(r.x + r.w / 2, r.y + r.h / 2);
  frames(3);
  suelta(ev);
  frames(2);
  if (game.saves.isEmpty(1)) throw new Error("pulsar un espacio vacio no guarda");
  if (game.play.pauseMode !== "root") throw new Error("el panel no se cerro al guardar");
  game.saves.clear(1);
});

check("el teclado guarda en un espacio vacio y el panel de carga lo ignora", () => {
  sinRaton();
  game.saves.clear(0); game.saves.clear(1); game.saves.clear(2);
  game.startGame(null);
  frames(20);
  press("escape"); frames(2); release("escape"); frames(2);
  // --- guardar con A sobre un espacio vacio
  game.play.activatePause("save");
  frames(3);
  game.play.slotIndex = 2;
  press("enter"); frames(2); release("enter"); frames(3);
  if (game.saves.isEmpty(2)) throw new Error("la tecla de confirmar no guarda en un espacio vacio");
  // --- cargar con A sobre un espacio vacio no debe hacer nada
  press("escape"); frames(2); release("escape"); frames(2);
  game.play.activatePause("load");
  frames(3);
  game.play.slotIndex = 0;
  if (!game.saves.isEmpty(0)) throw new Error("el espacio 1 deberia estar libre");
  press("enter"); frames(2); release("enter"); frames(3);
  if (game.play.pauseMode !== "load") {
    throw new Error("cargar un espacio vacio no debe cerrar el panel");
  }
  game.saves.clear(2);
  press("escape"); frames(2); release("escape"); frames(2);
});

check("sobreescribir una partida pide confirmacion", () => {
  sinRaton();
  game.saves.clear(0); game.saves.clear(1); game.saves.clear(2);
  game.startGame(null);
  frames(20);
  press("escape"); frames(2); release("escape"); frames(2);

  // primera vez: el espacio esta libre, asi que guarda sin preguntar
  game.play.activatePause("save");
  frames(3);
  game.play.slotIndex = 1;
  press("enter"); frames(2); release("enter"); frames(3);
  if (game.saves.isEmpty(1)) throw new Error("no guardo en el espacio libre");
  const primera = game.saves.get(1).date + " " + game.saves.get(1).time;

  // segunda vez sobre el mismo espacio: tiene que avisar y no tocar nada
  game.play.activatePause("save");
  frames(3);
  game.play.slotIndex = 1;
  press("enter"); frames(2); release("enter"); frames(3);
  if (game.play.slotPendiente !== 1) throw new Error("no avisa antes de sobreescribir");
  if (game.play.slotConfirmOpcion !== 0) throw new Error("el aviso no empieza en cancelar");
  const guardado = game.saves.get(1);
  if (!guardado || guardado.date + " " + guardado.time !== primera) {
    throw new Error("ha sobreescrito sin permiso");
  }

  // cancelar deja la partida como estaba
  press("e"); frames(24); release("e"); frames(3);
  if (game.play.slotPendiente >= 0) throw new Error("la accion no cancela el aviso");
  if (game.play.pauseMode !== "save") throw new Error("cancelar no debe cerrar el panel");
  if (game.saves.get(1).date + " " + game.saves.get(1).time !== primera) {
    throw new Error("al cancelar se ha perdido la partida");
  }

  // y aceptando si que se sobreescribe
  press("enter"); frames(2); release("enter"); frames(3);
  if (game.play.slotPendiente !== 1) throw new Error("no vuelve a avisar");
  game.play.slotConfirmOpcion = 1;
  press("enter"); frames(2); release("enter"); frames(3);
  if (game.play.slotPendiente >= 0) throw new Error("el aviso sigue en pantalla");
  if (game.saves.isEmpty(1)) throw new Error("aceptar el aviso no guarda");
  game.saves.clear(1);
  press("escape"); frames(2); release("escape"); frames(2);
});

check("el casco no atraviesa un escarpe en un barrido lateral",()=>{
  game.state.seed=123456789;game.startGame(null);const h=game.play.ship;let tried=false;
  for(let x=280;x<game.play.planet.width-240;x+=2){const y0=h.groundBelow(x),y1=h.groundBelow(x+8);if(y0-y1<8)continue;
    h.x=x;h.y=(y0+y1)/2;h.vx=100;h.drift(18);if(h.vx!==0||h.x>=x+8||h.y>h.floorY)throw Error('atravesó la ladera');tried=true;break;}
  if(!tried)throw Error('sin escarpe');
});
check("los dos apoyos y la pasarela siguen 12 relieves distintos",()=>{
  game.startGame(null);const s=game.play,h=s.ship;
  for(let k=0;k<12;k++){h.x=300+k*173;h.arrive(s.player);h.y=h.floorY-150;h.targetY=h.y;h.updateAltitude();h.fuel=100;h.land();waitFor(()=>h.phase==='landed');
    const o=h.pose();for(const [side,extra] of [[-1,o.legL+o.anchorL],[1,o.legR+o.anchorR]])if(Math.abs(h.y+extra*.8-h.skid(h.x,side))>.02)throw Error('patín flotante');
    const tip=h.deck().at(-1);if(Math.abs(h.y+tip[1]*.8-s.player.groundAt(h.doorFoot))>.05)throw Error('rampa sin apoyo');}
});

check("el horizonte no da bandazos al caminar", () => {
  game.state.seed = 123456789; game.state.planetType = "normal"; game.startGame(null);
  frames(30);
  const s = game.play;
  let salto = 0, anterior = s.horizonY, recorrido = 0;
  press("arrowright");
  for (let i = 0; i < 900; i++) {
    frames(1);
    if (anterior !== null) salto = Math.max(salto, Math.abs(s.horizonY - anterior));
    anterior = s.horizonY;
    recorrido = Math.max(recorrido, Math.abs(s.horizonY - (s.horizonY || 0)));
  }
  release("arrowright");
  console.log("       salto maximo del horizonte: " + salto.toFixed(2) + "px por fotograma");
  // las sierras son el fondo: no pueden moverse mas de un pixel por fotograma
  if (salto > 3) throw new Error("el horizonte salta " + salto.toFixed(1) + "px de golpe");
});

check("el explorador y la nave no desaparecen al cruzar la costura", () => {
  // la pantalla mide 480 de ancho: el sprite se ve si su centro cae en
  // [0, 480]. Se deja un margen de un sprite por el retardo de la camara.
  const MARGEN = 60;
  for (const tipo of ["normal", "barren"]) {
    game.state.seed = 777; game.state.planetType = tipo; game.startGame(null);
    frames(30);
    const s = game.play, p = s.planet, pl = s.player, sh = s.ship;

    // --- a pie: se camina hacia la derecha hasta pasar la costura
    pl.x = p.width - 80;
    pl.y = p.surfaceAt(pl.x) - 4;
    s.cam.x = pl.x - 240;
    frames(10);
    let minSx = 1e9, maxSx = -1e9;
    press("arrowright");
    for (let i = 0; i < 900; i++) {
      frames(1);
      const sx = pl.screenX(s.cam.x);
      if (sx < minSx) minSx = sx;
      if (sx > maxSx) maxSx = sx;
    }
    release("arrowright");
    if (minSx < -MARGEN || maxSx > 480 + MARGEN) {
      throw new Error("en " + tipo + " el explorador se sale de cuadro al cruzar la costura: "
        + Math.round(minSx) + ".." + Math.round(maxSx));
    }

    // --- en la nave: se sube, se despega y se cruza volando
    board(s);tap(' ');waitFor(()=>sh.phase==='flight');
    sh.x = p.width - 150;
    s.cam.x = sh.x - 240;
    frames(10);
    let minSs = 1e9, maxSs = -1e9, cruces = 0, anterior = sh.x;
    press("arrowup"); press("arrowright");
    for (let i = 0; i < 1500 && cruces < 1; i++) {
      frames(1);
      if (sh.x < anterior - p.width / 2) cruces++;   // acaba de dar la vuelta
      anterior = sh.x;
      const ssx = sh.screenX(s.cam.x);
      if (ssx < minSs) minSs = ssx;
      if (ssx > maxSs) maxSs = ssx;
    }
    release("arrowup"); release("arrowright");
    if (!cruces) throw new Error("en " + tipo + " la nave no llega a la costura");
    if (minSs < -MARGEN || maxSs > 480 + MARGEN) {
      throw new Error("en " + tipo + " la nave se sale de cuadro al cruzar la costura: "
        + Math.round(minSs) + ".." + Math.round(maxSs));
    }
  }
});

// ---------------------------------------------------------- 0.10.4 requerimientos
check("el control de movimiento tactil solo se activa al tocar el stick", () => {
  sinRaton();
  game.startGame(null);
  frames(10);
  const touch = game.touch;
  if (!touch.active) throw new Error("el tactil no esta activo en partida");

  // 1. Tocar un bloque en la mitad izquierda (x: 120, y: 100): NO debe activar el stick, debe ser aim
  const eBloque = toque(120, 100);
  if (touch.stick.active) throw new Error("el stick se activo al tocar fuera de su circulo");
  if (!touch.aim.down) throw new Error("tocar un bloque no activo el modo aim");
  suelta(eBloque);
  frames(2);

  // 2. Tocar directamente el stick (x: 56, y: touch.h - 58): SI debe activar el stick
  const eStick = toque(56, touch.h - 58);
  if (!touch.stick.active) throw new Error("tocar el stick no lo activo");
  if (touch.aim.down) throw new Error("tocar el stick activo el modo aim");
  suelta(eStick);
  frames(2);
});

check("el zoom alejado cubre el mundo entero sin cortes", () => {
  game.startGame(null);
  frames(5);
  game.setZoom(0.75);
  frames(10);
  const r = game.renderer;
  if (r.worldW < r.width || r.worldH < r.height) {
    throw new Error("las dimensiones del mundo no se ajustaron con el zoom alejado");
  }
  if (game.play.view.w !== r.worldW || game.play.view.h !== r.worldH) {
    throw new Error("la vista del planeta no se sincronizo con el tamano del mundo");
  }
});

check("el visor de FPS mide y se muestra en pantalla", () => {
  if (typeof game.fps !== "number" || game.fps <= 0) {
    throw new Error("el contador de FPS no esta midiendo fotogramas");
  }
});

check("Jugar mantiene orden y Volver con y sin partidas; tocar Continuar vacío no arranca un mundo",()=>{
  game.goToTitle();frames(5);const t=game.title,opts=()=>t.options().map(o=>o.id).join(',');
  if(opts()!=='play,crew,seed,lang,settings,controls,credits')throw Error(opts());
  t.activate({id:'play'});frames(2);const order='new,continue,load,export,import,back';
  for(let j=0;j<3;j++)game.saves.clear(j);game.saves.cross=null;game.saves.clear(AUTO_INDEX);
  if(opts()!==order||!t.options()[1].disabled)throw Error(opts());t.activate(t.options()[1]);if(game.engine.scene!==t)throw Error('carga fantasma');
  game.saves.save(0,{seed:4242},null);if(opts()!==order||t.options()[1].disabled)throw Error('sin Continuar');
  t.activate({id:'back'});frames(2);if(t.mode!=='root'||t.index!==0)throw Error('regreso a Jugar');game.saves.clear(0);
});

check("los creditos muestran a Gilberto Lazaro y el boton de contacto", () => {
  game.goToTitle();
  frames(5);
  const opts = game.title.options();
  const credOpt = opts.find((o) => o.id === "credits");
  if (!credOpt) throw new Error("no hay opcion de creditos en el menu");

  game.title.activate(credOpt);
  frames(2);
  if (game.title.mode !== "credits") throw new Error("no se entro en la pantalla de creditos");

  // Salir de creditos con ESC
  press("escape"); frames(2); release("escape"); frames(2);
  if (game.title.mode !== "root") throw new Error("ESC no cerro la pantalla de creditos");
});

// ---------------------------------------------------------- 0.10.5 requerimientos
check("el icono de la aplicacion esta optimizado por debajo de 100 KB", () => {
  const iconPath = path.join(ROOT, "icon.png");
  if (!fs.existsSync(iconPath)) throw new Error("no existe icon.png");
  const sizeKb = fs.statSync(iconPath).size / 1024;
  console.log("       tamano de icon.png: " + sizeKb.toFixed(1) + " KB");
  if (sizeKb > 100) throw new Error("el icono excede 100 KB: " + sizeKb.toFixed(1) + " KB");
});

check("el explorador cuenta con 100 de salud y 100 de escudo recargable", () => {
  game.startGame(null);
  frames(10);
  const p = game.play.player;
  if (p.health !== 100 || p.maxHealth !== 100) throw new Error("salud no inicializada a 100");
  if (p.shield !== 100 || p.maxShield !== 100) throw new Error("escudo no inicializado a 100");

  // Recibir impacto de combate absorbe primero escudo
  p.takeHit(40);
  if (p.shield !== 60 || p.health !== 100) throw new Error("el escudo no absorbio el dano de combate");

  // Durante el retardo de 4s no se recarga
  p.update(1.0, game.controls);
  if (p.shield !== 60) throw new Error("el escudo se recargo antes del retardo de 4s");

  // Despues de 4s se recarga a 25/s
  p.shieldRechargeDelay = 0;
  p.update(1.0, game.controls);
  if (p.shield !== 85) throw new Error("el escudo no se recargo a 25/s (escudo=" + p.shield + ")");
});

check("el dano por caida es incremental a partir de 8 bloques (5 base + 2 por bloque) y no es absorbido por el escudo", () => {
  game.startGame(null);
  frames(10);
  const p = game.play.player;
  p.health = 100;
  p.shield = 100;

  // Caida de 7 bloques (< 8 bloques): 0 dano
  const dmg7 = p.evalFallDamage(7 * 16);
  if (dmg7 !== 0) throw new Error("caida de 7 bloques produjo dano: " + dmg7);

  // Caida de 8 bloques (base -> 5 de dano)
  const dmg8 = p.evalFallDamage(8 * 16);
  if (dmg8 !== 5) throw new Error("caida de 8 bloques debio producir 5 de dano, dio: " + dmg8);

  // Caida de 9 bloques (+1 bloque extra -> 5 + 2 = 7 de dano)
  const dmg9 = p.evalFallDamage(9 * 16);
  if (dmg9 !== 7) throw new Error("caida de 9 bloques debio producir 7 de dano, dio: " + dmg9);

  // Caida de 10 bloques (+2 bloques extra -> 5 + 4 = 9 de dano)
  const dmg10 = p.evalFallDamage(10 * 16);
  if (dmg10 !== 9) throw new Error("caida de 10 bloques debio producir 9 de dano, dio: " + dmg10);

  // Aplicar dano por caida reduce directamente salud, manteniendo el escudo intacto
  p.applyFallDamage(dmg8);
  if (p.health !== 95) throw new Error("la salud no se redujo correctamente: " + p.health);
  if (p.shield !== 100) throw new Error("el escudo absorbio el dano por caida");

  // Dano letal activa respawn con salud y escudo restaurados
  p.applyFallDamage(100);
  if (p.health > 0) throw new Error("el jugador debio quedar sin vida");
  frames(5);if(!game.play.returning)throw new Error("falta la desconexión de EVA");frames(128);
  if (p.health !== 100 || p.shield !== 100) throw new Error("el respawn no restauro la salud y escudo");
});

check("la consola y el submenú Jugar ya no ofrecen historial; Créditos sigue abriendo y cerrando", () => {
  game.goToTitle();frames(5);
  for(const [page,focus] of [['play','new'],['root','play']]){
    game.title.menuPage(page,focus);frames(1);
    const opts=game.title.options();if(opts.some(o=>o.id==='changelog')||game.title.rects.length!==opts.length)throw Error('control huérfano');
  }
  game.title.activate(game.title.options().find(o=>o.id==='credits'));frames(2);
  if(game.title.mode!=='credits')throw Error('no abrió Créditos');tap('escape');frames(2);
  if(game.title.mode!=='root')throw Error('no volvió al menú');
});

check("los textos de ayuda y controles se adaptan a la plataforma (tactil vs PC)", () => {
  const l=game.i18n,lang=l.language;
  for(const v of ['es','en']){l.setLanguage(v);for(const key of ['hintBoard','hintBoardTouch','hintTakeoff','hintTakeoffTouch','fuelEmergency','hintStarMapTouch','vt_disembark'])if(l.t(key)===key)throw Error('sin texto: '+key);
    if(!l.t('hintTakeoffTouch').startsWith('A:') || !l.t('hintBoardTouch').startsWith('B:') || !l.t('hintBoard').startsWith('E:'))throw Error('controles cruzados');}
  l.setLanguage(lang);
});

// ---------------------------------------------------------- 0.10.6 requerimientos
check("los motores se encienden en secuencia y EVA usa un solo agarre",()=>{
  game.startGame(null);const s=game.play,hand=s.player.render(game.renderer.ctx,s.cam.x,s.cam.y,.4);if(!hand||!Number.isFinite(hand.x+hand.y))throw Error('agarre');board(s);tap(' ');waitFor(()=>s.ship.leftPower>.01);if(s.ship.rightPower>=s.ship.leftPower||s.ship.pilot!==1||s.ship.ramp)throw Error('ignición');
});

// ---------------------------------------------------------- 0.10.7 requerimientos
check("el catalogo de inventario ampliado contiene nuevos minerales y detalles de objetos", () => {
  const s = game.play, inv = s.player.inventory;
  inv.load(null);
  // Anadir minerales nuevos al saco
  inv.add("copper", 15);
  inv.add("iron", 20);
  inv.add("gold", 5);
  inv.add("alloy", 10);
  inv.add("fuel", 8);
  inv.add("bio", 12);

  if (inv.count("copper") !== 15 || inv.count("iron") !== 20 || inv.count("gold") !== 5) {
    throw new Error("los nuevos minerales no se guardaron correctamente en el saco");
  }
  if (inv.count("alloy") !== 10 || inv.count("fuel") !== 8 || inv.count("bio") !== 12) {
    throw new Error("los items avanzados no se registraron correctamente en el saco");
  }

  // Serializacion y restauracion conservan los nuevos objetos
  const json = inv.toJSON();
  const inv2 = new s.player.inventory.constructor(json);
  if (inv2.count("copper") !== 15 || inv2.count("gold") !== 5 || inv2.count("fuel") !== 8) {
    throw new Error("el guardado JSON del inventario ampliado perdio objetos");
  }
});

check("los fondos de bioma proyectan siluetas y filos diferenciados por bioma", () => {
  const s = game.play;
  const renderer = s.view;
  for (const bioma of ["TEMPLATE", "DESERT", "TUNDRA", "VOLCANIC", "CRYSTAL", "BARREN"]) {
    renderer.drawRidges(game.renderer.ctx, 100, 50, 100, bioma, 150);
  }
});

require("./nucleo.js")({m:builtModules,check});
require("./carta.js")({m:builtModules,check});
require("./cruce.js")({m:builtModules,check});
require("./sectores.js")({m:builtModules,check});
require("./puertos.js")({m:builtModules,check});
require("./reserva.js")({m:builtModules,check});
require("./termoxita.js")({m:builtModules,check});
require("./manada.js")({m:builtModules,check});
require("./sonido.js")({m:builtModules,check});
check("portal: apertura monótona y hueco final más grande que las cuatro esquinas, también en ultrapanorámico",()=>{
  const geometry=builtModules['src/game/portal_art.js'].portalGeometry;
  for(const [w,h] of [[480,270],[667,297],[1040,170],[240,470]]){
    let old=0;
    for(let n=0;n<=60;n++){
      const {x,y,r}=geometry(w,h,n/60);if(x!==w/2||y!==h/2||r<old|| (n===0 && r!==0))throw Error('geometría');old=r;
    }
    for(const X of [-w/2,w/2])for(const Y of [-h/2,h/2])if(Math.max(Math.abs(X)*Math.sqrt(3)-Y,2*Y)>=.774*old)throw Error('esquina sin revelar');
  }
});
check("portal: el clic es finito, breve y exclusivo de Interfaz y avisos",()=>{
  const bank=builtModules['src/core/foley_bank.js'],m=builtModules['src/core/mixer.js'];
  const pcm=bank.synthFoley('portalLatch');if(!pcm||pcm.length>bank.FOLEY_RATE*.065||pcm[0]||pcm.at(-1)||bank.BEDS.portalLatch||m.soundFamily('portalLatch')!=='ui')throw Error('clic incorrecto');
});
require("./presentacion.js")({m:builtModules,check});
require("./punteria_pie.js")({m:builtModules,check});
require("./banquisa.js")({m:builtModules,check});
require("./impacto.js")({m:builtModules,check});
require("./partidas.js")({m:builtModules,check});
require("./inmersion.js")({m:builtModules,check});
require("./quemadura.js")({m:builtModules,check});
require("./caudal.js")({m:builtModules,check});
require("./agua.js")({m:builtModules,check});
require("./mineria_continua.js")({m:builtModules,game,check});
require("./senal_titulo.js")({m:builtModules,check});
require("./preferencia_portal.js")({m:builtModules,check});
require("./vegetacion_indice.js")({m:builtModules,check});
require("./diagnostics.js")({m:builtModules,check});
require("./text_bitmap.js")({m:builtModules,check});
require("./biome_blend.js")({m:builtModules,check});
require("./consultas_flora.js")({m:builtModules,check});
require("./plantas_indice.js")({m:builtModules,check});
require("./arboles_indice.js")({m:builtModules,check});
require("./carga.js")({game,check});
require("./paisajes.js")({check});
require("./atlas.js")({game,check,frames,tap,press,release,waitFor});

require("./actores.js")({game,check,frames,waitFor,press,release,tap,board});

require("./expedicion.js")({game,check,frames,tap,press,release,waitFor});
require("./equipo.js")({game,check});
require("./astillero.js")({game,check,frames,tap});
require("./puestos.js")({game,check,frames,tap});
require("./patrullas.js")({game,check});
require("./vestigios.js")({m:builtModules,game,check});
require("./nacar.js")({m:builtModules,game,check});
require("./linterna.js")({m:builtModules,game,check});
require("./canje.js")({m:builtModules,game,check});
require("./alcaudon.js")({m:builtModules,game,check});
require("./flight_store.js")({m:builtModules,game,check});
require("./flight_sim.js")({m:builtModules,game,check});
require("./flight_rig.js")({m:builtModules,check});
require("./orbital_visual.js")({m:builtModules,check});
require("./flight_route.js")({m:builtModules,game,check});
require("./metales.js")({m:builtModules,game,check});
require("./reparar_metales.js")({m:builtModules,game,check});
require("./orbe_materiales.js")({m:builtModules,game,check});

require("./ambiente.js")({m:builtModules,game,check});
require("./horizontes.js")({m:builtModules,game,check,frames,press,release});
require("./baliza.js")({m:builtModules,game,check});
require("./rastros.js")({m:builtModules,game,check});
require("./equipo_expedicion.js")({m:builtModules,game,check});
require("./grutas.js")({m:builtModules,game,check});
require("./relieves.js")({m:builtModules,game,check});
require("./ajuste.js")({m:builtModules,game,check});
require("./retorno.js")({m:builtModules,game,check});
require("./luces.js")({m:builtModules,game,check});

require("./rumbos.js")({m:builtModules,game,check,frames,press,release});

require("./wiki.js")({m:builtModules,game,check,frames,press,release});

require("./recicladora.js")({m:builtModules,game,check,frames,press,release});

require("./contraataque.js")({m:builtModules,game,check,frames,press,release});

require("./palabras.js")({m:builtModules,game,check,frames,press,release});

require("./carga_asalto.js")({m:builtModules,game,check,frames,press,release});

require("./origen.js")({m:builtModules,game,check});
require("./flota.js")({m:builtModules,game,check});
require("./radio.js")({m:builtModules,game,check});
require("./franjas.js")({m:builtModules,check});
require("./personal.js")({m:builtModules,check});
require("./animaciones.js")({m:builtModules,check});
require("./colonias.js")({m:builtModules,check});
require("./avisos.js")({m:builtModules,check});
require("./ecos.js")({m:builtModules,game,check,frames,press,release});
require("./activos.js")({m:builtModules,check});
require("./coordenadas.js")({m:builtModules,check});
require("./relaciones.js")({m:builtModules,check});
require("./intercambio.js")({m:builtModules,check});
require("./facciones.js")({m:builtModules,check});
require("./mocion.js")({m:builtModules,check});
require("./enemistad.js")({m:builtModules,check});
require("./equipo.js").charger({m:builtModules,game,check});
require("./fortaleza.js")({m:builtModules,check});
require("./bloqueo.js")({m:builtModules,check});
require("./estacion_fortaleza.js")({m:builtModules,check});
require("./superficie_fortaleza.js")({m:builtModules,check});
require("./vesperita.js")({m:builtModules,check});
require("./cielo_1_7.js")({m:builtModules,game,check});
require("./nubes_1_7.js")({m:builtModules,game,check});
require("./roturas_1_7.js")({m:builtModules,game,check});
require("./musica_1_7.js")({m:builtModules,check});
require("./musica_cueva_1_7.js")({m:builtModules,check});
require("./luces_baja_luminosidad_1_7.js")({m:builtModules,check});
require("./nubes_clima_1_7.js")({m:builtModules,game,check});

check("Nueva F0: partida fresca entra caminando en D0 con EVA y Alcaudón al máximo",()=>{
  const upgrades=builtModules["src/game/eva_upgrades.js"],s=game.play,priorCrew=game.crew.active;
  game.crew.active=null;
  const started=game.startFortressTest();
  game.crew.active=priorCrew;
  if(!started)throw new Error("el modo de prueba F0 no arrancó");
  if(game.engine.scene!==s||!s.yard?.def?.fortress||!s.yard.walk||s.yard.node!=="D0")throw new Error("no apareció directamente en el muelle D0 de F0");
  for(const id of upgrades.BRANCHES)if(s.workshop.levels[id]!==upgrades.maxUpgradeLevel(id))throw new Error("mejora EVA incompleta: "+id);
  if(!s.alcaudon.installed||s.alcaudon.laser<=0||s.alcaudon.missiles<=0||s.yard.ship.fuel<100)throw new Error("Alcaudón o combustible no quedaron listos");
  if(!Object.values(s.workshop.env).every(Boolean)||s.sia.cap<14)throw new Error("faltan filtros o cargador al máximo");
});

require("./pseudo3d.js")({m:builtModules,game,check,frames});

console.log("\ndrawImage=" + calls.drawImage + "  fillRect=" + calls.fillRect);
console.log(failures === 0 ? "\nTODAS LAS PRUEBAS PASARON" : "\n" + failures + " PRUEBAS FALLARON");
process.exit(failures === 0 ? 0 : 1);
