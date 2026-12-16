/**
 * VOYAGER - composicion de la app sobre Terminator 2D Engine.
 * Registra las escenas, mantiene el estado persistente y traduce los hitos
 * del juego a actualizaciones webxdc (sin depender de red ni del host).
 */
import { CrewLink } from "./game/crew_link.js";
import { CrewDesk } from "./game/crew_desk.js";
import { GameEngine } from "./core/engine.js";
import { InputController } from "./core/input.js";
import { PixelRenderer } from "./core/renderer.js";
import { GraphicsSettings } from "./core/effects.js";
import { AudioBus } from "./core/audio.js";
import { visibleStageBox } from "./core/viewport.js";
import { Localizer } from "./core/i18n.js";
import { Controls, TouchControls, MouseControls } from "./game/controls.js";
import { MESSAGES } from "./game/texts.js";
import { installAssets } from "./game/assets.js";
import { SaveDesk } from './game/save_desk.js';
import { saveAge } from './game/save_file.js';
import { SaveSystem } from "./game/saves.js";
import { IntroScene } from "./game/scene_intro.js";
import { TitleScene } from "./game/scene_title.js";
import { SettingsPanel } from "./game/settings_panel.js";
import { ExpeditionPortal } from './game/portal.js';
import { GameScene } from "./game/scene_game.js";

const STORAGE_KEY = "voyager.state.v1";

/** Rejilla lógica de referencia; los modelos se escalan con vecino más cercano. */
const LOGICAL_WIDTH = 480;
const LOGICAL_HEIGHT = 270;

const AREA = LOGICAL_WIDTH * LOGICAL_HEIGHT;

function clampNum(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/**
 * Zoom de la vista. No es una lupa sobre el bitmap: lo que cambia es cuantos
 * pixels logicos caben en el hueco del chat, asi que al acercar se ve el mundo
 * mas grande (y las letras del HUD tambien), y al alejar se ve mas terreno.
 * Nada de esto toca las hitbox ni la fisica: solo el tamano del lienzo logico.
 */
const ZOOM_MIN = 0.75;   // alejado: terreno amplio y limpio
const ZOOM_MAX = 1.8;    // acercado: detalles de bloques claros
const LOGICAL_MIN = { w: 240, h: 140 };
const LOGICAL_MAX = { w: 1600, h: 900 };

/**
 * Reparte esos pixels logicos segun la proporcion del hueco que le da el chat.
 * Si el hueco es muy ancho se ve mas mundo por los lados; si es muy alto, por
 * arriba y por abajo. Ni barras negras ni deformacion: el tamano del pixel se
 * mantiene (es el mismo area de siempre, repartida de otra manera) y lo que
 * cambia es cuanto mundo se ve.
 */
function logicalSizeForBox(rect) {
  const rw = rect ? rect.w : 0, rh = rect ? rect.h : 0;
  // el hueco del chat aun no esta colocado (o esta plegado): mejor el tamano
  // de siempre que uno calculado con una caja de mentira, que dejaria el
  // juego gigante en cuanto el marco coja su sitio
  if (!rect || rw < 40 || rh < 40) return { w: LOGICAL_WIDTH, h: LOGICAL_HEIGHT };
  const aspect = clampNum(rw / rh, 0.4, 5);
  let area = AREA;
  // cada pixel logico debe ocupar entre 1,6 y 3,2 pixels de pantalla: ni
  // letras enanas en una ventana grande ni un mundo de cuatro bloques en una
  // pequena. Fuera de esa banda se ve mas o menos mundo, pero legible.
  const escala = Math.sqrt((rw * rh) / area);
  if (escala > 3.2) area = (rw * rh) / (3.2 * 3.2);
  else if (escala < 1.6) area = (rw * rh) / (1.6 * 1.6);
  let w = clampNum(Math.round(Math.sqrt(area * aspect)), 320, 1040);
  let h = clampNum(Math.round(w / aspect), 170, 470);
  // si uno de los dos se ha topado con su limite, el otro se rehace para que
  // la proporcion siga siendo la del hueco: si no, saldrian barras o deformeo
  if (Math.abs(Math.round(h * aspect) - w) > 1) w = clampNum(Math.round(h * aspect), 320, 1040);
  return { w, h };
}

/** Estado persistente tolerante a fallos (Webxdc puede denegar localStorage). */
function loadState() {
  const fallback = { seed: (Math.random() * 1e9) | 0, planetType: "normal", visited: [] };
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      seed: Number.isFinite(parsed.seed) ? parsed.seed : fallback.seed,
      planetType: parsed.planetType || "normal",
      visited: Array.isArray(parsed.visited) ? parsed.visited.slice(0, 64) : [],
    };
  } catch {
    return fallback;
  }
}

function saveState(state) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* modo privado o politica del cliente: el juego sigue funcionando */ }
}

/** Puente webxdc: no hace nada si la app no corre dentro de un messenger. */
function createWebxdcBridge(onRemotePlanet, crew) {
  const W = globalThis.webxdc;
  if (!W || typeof W.setUpdateListener !== "function") {
    return { available: false, publish() {}, planets: [] };
  }
  const planets = [];
  let broken=false,running=false,next=0;
  const listener=update=>{
    const p = update?.payload;
    if(crew.receive(p))return;
    if (p && p.type === "planet" && p.name) {
      planets.push({ name: p.name, seed: p.seed, by: p.by || "?" });
      onRemotePlanet(planets);
    }
  };
  const listen=()=>{if(running)return;running=true;const done=ok=>{running=false;broken=!ok;next=Date.now()+7000;crew.ready(ok);};try{Promise.resolve(W.setUpdateListener(listener,0)).then(()=>done(true),()=>done(false));}catch{done(false);}};
  const retry=()=>{if(broken&&!running&&Date.now()>=next)listen();};
  listen();globalThis.addEventListener?.('online',()=>{next=0;retry();});globalThis.addEventListener?.('pageshow',retry);
  return {
    available: true,
    planets,retry,
    publish(planet) {
      try {
        W.sendUpdate({
          payload: { type: "planet", name: planet.name, seed: planet.seed, by: W.selfName || "?" },
          info: (W.selfName || "Alguien") + " alcanzo la orbita de " + planet.name,
          summary: "Planetas: " + (planets.length + 1),
        }, "VOYAGER: orbita alcanzada en " + planet.name);
      } catch { /* el usuario puede no tener permiso de envio */ }
    },
  };
}

class Game {
  constructor() {
    this.version = globalThis.VOYAGER_VERSION || "dev";
    this.devFortressTest = false;
    this.canvas = document.querySelector("#game");
    this.stage = document.querySelector("#stage");
    const tam = logicalSizeForBox(visibleStageBox(this.stage));
    this.renderer = new PixelRenderer(this.canvas, tam.w, tam.h);
    this.input = new InputController(window, this.canvas);
    this.touch = new TouchControls(this.canvas, tam.w, tam.h);
    this.mouse = new MouseControls(this.canvas, tam.w, tam.h);
    this.controls = new Controls(this.input, this.touch, this.mouse);
    let storage=null; try { storage=globalThis.localStorage; } catch {}
    this.graphics = new GraphicsSettings(this.stage, this.canvas,
      storage, "voyager.graphics", this.renderer);
    this.audio = new AudioBus(storage);
    this.i18n = new Localizer({ messages: MESSAGES, language: "es", storageKey: "voyager-language" });
    this.editionTitle();
    this.state = loadState();
    this.saves = new SaveSystem(storage);
    this.showControls = false;
    this.touchDetected = false;
    /** Acercamiento de la vista: 1 es el tamano normal del escenario. */
    this.zoom = this.graphics.options.zoom/100;
    this.zoomPinza = null;

    this.crew = new CrewLink(this,storage,globalThis.webxdc);
    this.crewPanel = new CrewDesk(this);
    this.webxdc = createWebxdcBridge((planets) => {
      const solo=this.crew.solo || this.state;
      solo.visited = planets.map((p) => p.name);
      saveState(solo);
    },this.crew);

    this.title = new TitleScene(this);
    this.intro = new IntroScene(this, storage);
    this.play = new GameScene(this);
    this.settings = new SettingsPanel(this);this.desk=new SaveDesk(this);
    this.engine = new GameEngine({ canvas: this.canvas, input: this.input, renderer: this.renderer, graphics: this.graphics });
    this.portal = new ExpeditionPortal(this);
    this.engine.registerScene("intro", this.intro);
    this.engine.registerScene("title", this.title);
    this.engine.registerScene("play", this.play);

    // Es la misma consulta que controla la cortina «gira el dispositivo» del HTML.
    this.coarsePointer = globalThis.matchMedia?.('(pointer: coarse)');
    this.relojMedida = 0;
    this.revisarCaja = 0;
    const onResize = () => {
      this.revisarCaja = 2; // el evento de giro puede llegar antes del layout definitivo
      this.resizeForViewport();
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onResize, { passive: true });
    // Un chat que quita el foco puede quedarse con el keyup o el fin del gesto.
    this.controls.onJetCut = normal => this.audio.stopJet(normal ? "jetOff" : null);
    this.cancelHeld = () => {
      if (this.play?.drillRun) {this.play.clearDrill();this.play.sia.interrupt();}
      this.controls.resetJetHold(); this.input.cancelHeld(); this.touch.releaseAll(); this.mouse.onUp(); this.audio.stopJet();
    };
    window.addEventListener("blur", this.cancelHeld);
    window.addEventListener("pagehide", () => {this.pageAway=true;this.crew.visibility(false);this.cancelHeld();this.audio.setVisible(false);});
    window.addEventListener("pageshow", () => {this.pageAway=false;this.crew.visibility(!document.hidden);onResize();}, { passive: true });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) onResize(); else this.cancelHeld();this.crew.visibility(this.worldVisible); this.audio.setVisible(this.worldVisible); this.intro.visibility(); });
    globalThis.visualViewport?.addEventListener?.("resize", onResize, { passive: true });
    globalThis.visualViewport?.addEventListener?.("scroll", onResize, { passive: true });
    // dentro del chat el marco cambia de tamano sin disparar ningun evento de
    // la ventana (y a veces despues de cargar): se vigila la caja directamente
    if (globalThis.ResizeObserver && this.stage?.nodeType !== undefined) {
      try {
        new globalThis.ResizeObserver(onResize).observe(this.stage);
      } catch { /* sin ResizeObserver no pasa nada: tambien se remide a mano */ }
    }
    this.applySize(); // también al abrir el adjunto con el teléfono ya girado

    // zoom con la rueda del raton: arriba acerca, abajo aleja (o scroll en menus)
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (this.crew?.chatDesk?.active || this.crewPanel?.active || this.desk?.active || this.settings.active || this.portal.active || this.engine?.scene === this.intro) return;
      this.setZoom(this.zoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18), true);
    }, { passive: false });

    // gesto de usuario para desbloquear WebAudio
    const unlock = () => {if(this.audio.context?.state!=='running')this.audio.unlock();};
    for(const event of ['pointerdown','pointerup','touchend','click','keydown'])window.addEventListener(event,unlock,{capture:true,passive:true});
    this.canvas.tabIndex = 0;
  }

  get worldVisible() {
    return !this.pageAway && !document.hidden && !(this.coarsePointer?.matches && this.cajaH >= this.cajaW);
  }

  /** Recalcula el lienzo logico al cambiar el tamano del escenario. */
  resizeForViewport() {
    this.applySize();
  }

  /**
   * Aplica al lienzo el tamano logico que toca segun el escenario. El zoom no
   * lo cambia: el mundo se dibuja en una hoja aparte (mira PixelRenderer) y la
   * interfaz se queda como esta, que es lo que se ve en pantalla.
   */
  applySize() {
    const box = visibleStageBox(this.stage);
    if (!box) return;
    const base = logicalSizeForBox(box);
    const w = clampNum(base.w, LOGICAL_MIN.w, LOGICAL_MAX.w);
    const h = clampNum(base.h, LOGICAL_MIN.h, LOGICAL_MAX.h);
    const css = this.canvas.style;
    if (box.w !== this.cajaW || box.h !== this.cajaH || box.left !== this.cajaX || box.top !== this.cajaY) {
      this.cajaW = box.w; this.cajaH = box.h; this.cajaX = box.left; this.cajaY = box.top;
      css.left = box.left + "px"; css.top = box.top + "px";
      css.width = box.w + "px"; css.height = box.h + "px";
      const root = document.documentElement;
      if (root?.dataset) root.dataset.vista = box.w > box.h ? "horizontal" : "vertical";
    }
    // Mover la caja CSS no requiere borrar el bitmap ni reiniciar los controles.
    if (this.audio.visible && !this.worldVisible) this.cancelHeld();
    this.audio.setVisible(this.worldVisible);
    this.settings.fit();
    this.intro.visibility();
    if (w === this.renderer.width && h === this.renderer.height) return;
    this.renderer.resize(w, h, this.renderer.resolutionScale);
    this.touch.resize?.(w, h);
    this.mouse.resize(w, h);
    this.title.resize?.(w, h);
    this.play.resize?.(w, h);
  }

  /**
   * Cambia el zoom del mundo. No hay que rehacer nada: la escena consulta el
   * valor en cada dibujo. `avisar` saca un letrero con el porcentaje, para que
   * las teclas y la rueda den una respuesta visible.
   */
  setZoom(z, avisar = false, remember = true) {
    if (!Number.isFinite(z)) return;
    const antes = this.zoom;
    this.zoom = clampNum(z, ZOOM_MIN, ZOOM_MAX);
    if (remember) this.graphics.rememberZoom(this.zoom);
    if (Math.abs(this.zoom - antes) < 0.005) return;
    if (avisar && this.play?.hud) {
      this.play.hud.toast("ZOOM " + Math.round(this.zoom * 100) + "%", "#7ee7ef", 1.1);
    }
  }

  /**
   * El zoom se lee una vez por fotograma: la pinza de dos dedos manda si esta
   * puesta (y recuerda de donde partio), y si no, las teclas + y -.
   */
  updateZoom() {
    let pinza = this.touch?.pinch;
    // un dedo perdido (levantado fuera del lienzo, cancelado por el sistema)
    // dejaria la pinza puesta para siempre: con menos de dos, se acabo
    if (pinza != null && this.touch.pointers && this.touch.pointers.size < 2) {
      this.touch.pinch = null;
      this.touch.pinchIds = [];
      pinza = null;
    }
    if (pinza != null) {
      if (this.zoomPinza == null) this.zoomPinza = this.zoom;
      this.setZoom(this.zoomPinza * pinza, true, false);
      return;
    }
    if(this.zoomPinza!=null) this.graphics.rememberZoom(this.zoom);
    this.zoomPinza = null;
    if (this.input.wasPressed("+") || this.input.wasPressed("=")) this.setZoom(this.zoom * 1.25, true);
    else if (this.input.wasPressed("-") || this.input.wasPressed("_")) this.setZoom(this.zoom / 1.25, true);
    else if (this.input.wasPressed("0")) this.setZoom(1, true);
  }

  start() {
    this.engine.start(this.intro.automatic() ? "intro" : "title");
  }

  /** Nueva partida de desarrollo: sistema nuevo, mejoras al máximo y entrada directa a F0/D0. */
  startFortressTest() {
    if(this.crew.active)return false;
    this.newSeed();
    this.devFortressTest=true;
    const started=this.startGame(null);
    if(!started)this.devFortressTest=false;
    return started;
  }

  /**
   * Empieza o continua una partida.
   * @param {object|null} save registro de guardado a restaurar, o null para nueva
   */
  startGame(save = null) {
    if(this.crew.active)return false;
    if(save&&['future','invalid'].includes(saveAge(save,this.version)))return false;
    this.audio.unlock(); // también intenta el desbloqueo desde la entrada de mando
    if (save) {
      this.state.seed = Number.isFinite(save.seed) ? save.seed : this.state.seed;
      const oldBody = !save.actorSchema && /^P(\d+)(?:L(\d+))?$/.exec(save.cuerpo || "");
      if(oldBody && (Number(oldBody[1]) || oldBody[2]!=null)) {
        // 0.10.x escribía la semilla del cuerpo en vez de la raíz del sistema.
        const i=Number(oldBody[1]), moon=oldBody[2]==null?0:(Number(oldBody[2])+1)*31337;
        this.state.seed=(this.state.seed-(i?i*104729+17:0)-moon)>>>0;
        this.state.planetType=this.state.planetType||"normal";
      } else this.state.planetType = save.planetType || "normal";
    }
    saveState(this.state);
    this.play.pendingSave = save;
    this.engine.setScene("play");
    return true;
  }

  // Sólo las acciones del jugador atraviesan el marco. El salto RI-01 conserva su propio vuelo.
  enterExpedition(save = null) { return this.desk.gate(save, () => this.portal.cross(true, () => this.startGame(save))); }
  leaveExpedition() {
    // 1.6.6 · Antes de salir, el autoguardado: volver al menú no pierde nada.
    if (this.engine.scene === this.play) this.play.autosave?.();
    return this.portal.cross(false, () => this.goToTitle());
  }

  goToTitle() {
    this.crew.leave();
    this.play.pendingSave = null; // el menu elige el espacio de carga
    this.engine.setScene("title");
  }

  newSeed() {
    this.state.seed = (Math.random() * 1e9) | 0;
    saveState(this.state);
    this.audio.tone(660, 0.06, "square", 0.25, "ui", "ui", "uiConfirm");
  }

  editionTitle(){document.title='Voyager: '+this.i18n.t('editionName');if(document.documentElement)document.documentElement.lang=this.i18n.language;}

  setLanguage(lang) {
    this.i18n.setLanguage(lang);this.editionTitle();
    this.audio.tone(520, 0.05, "square", 0.2, "ui", "ui", "uiTick");
  }

  toggleControlsPanel() { this.showControls = !this.showControls; }
  hideControlsPanel() { this.showControls = false; }

  onOrbitReached(planet) {
    this.audio.tone(880, 0.18, "triangle", 0.3, "ui", "ui", "uiConfirm");
    this.state.visited = Array.from(new Set([...this.state.visited, planet.name])).slice(-64);
    if(this.crew?.active) return; // La visita del piloto no es un anuncio de Individual.
    saveState(this.state);
    this.webxdc.publish(planet);
  }
}

installAssets(globalThis.VOYAGER_ASSETS);
const game = new Game();

// bucle de presentacion: detecta el tactil y cierra el paso de entrada
const originalFrame = game.engine.frame.bind(game.engine);
// los mandos cierran su paso con cada paso de simulacion, no con cada
// fotograma: si no, un fotograma largo repetiria la misma pulsacion
game.engine.beforeStep = dt => game.controls.beginStep(dt);
game.engine.onStep = () => {
  game.crew.step();
  game.controls.endStep();
  game.mouse.endStep();
  game.touch.endStep();
};

game.fps = 60;

game.engine.frame = (timestamp) => {
  if (game.touch.enabled) game.touchDetected = true;
  // por si el marco del chat cambio de tamano sin avisar: cada segundo
  // se vuelve a comprobar la caja
  if (game.revisarCaja > 0 || ++game.relojMedida >= 60) {
    if (game.revisarCaja > 0) game.revisarCaja--;
    game.relojMedida = 0;
    game.resizeForViewport();
  }
  if (game.engine.scene !== game.intro && !game.portal.active && !game.desk.active && !game.crewPanel.active && !game.crew.chatDesk.active && !game.settings.active) game.updateZoom();
  originalFrame(timestamp);
  if (game.graphics.fps) game.fps=Math.max(1,Math.round(game.graphics.fps));
};

game.start();
globalThis.VOYAGER = game;

/**
 * 1.6.6 · Cerrar el juego también guarda. Se escuchan los dos avisos que da el
 * navegador al irse (`pagehide` y `beforeunload`) y la pérdida de visibilidad
 * del móvil, que es como se cierra de verdad en Android. El guardado es
 * síncrono y pequeño, y si el almacén no está no pasa nada.
 */
const autosaveOnExit = () => {
  try {
    if (game.engine.scene === game.play) game.play.autosave?.();
  } catch {}
};
globalThis.addEventListener("pagehide", autosaveOnExit);
globalThis.addEventListener("beforeunload", autosaveOnExit);
globalThis.document?.addEventListener?.("visibilitychange", () => {
  if (globalThis.document.visibilityState === "hidden") autosaveOnExit();
});
