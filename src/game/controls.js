/**
 * Capa de control unificada: teclado, mando (Gamepad API) y tactil.
 * El juego solo lee moveX / moveY / held / pressed, nunca eventos crudos.
 */

import { touchDeck } from './panel_ink.js';
import { PadSampler, menuAxis } from "./standard_pad.js";

const KEY_LEFT = ["arrowleft", "a", "q"];
const KEY_RIGHT = ["arrowright", "d"];
const KEY_UP = ["arrowup", "w", "z"];
const KEY_DOWN = ["arrowdown", "s"];
const KEY_JUMP = [" ", "spacebar", "j"];
const KEY_ACT = ["e", "enter", "k"];
const KEY_FIRE = ["x", "l"];
const KEY_INV = ["i", "tab"];
const KEY_MAP = ["m"];
// Sólo para el propulsor analógico de EVA. moveY() sigue siendo inmediato en la nave y los menús.
const JET_WAIT = 0.5, JET_ARM = 0.28, JET_RELEASE = 0.18;

/**
 * Alto del panel de datos de vuelo del HUD, margen incluido. Los botones
 * redondos de la esquina tienen que empezar por debajo de esta fila o se
 * solapan con el medidor de altura.
 */
export const PANEL_ALTO = 4 + 24;

export class TouchControls {
  /** Zonas tactiles: stick a la izquierda, dos botones a la derecha. */
  constructor(canvas, logicalW, logicalH) {
    this.canvas = canvas;
    this.w = logicalW;
    this.h = logicalH;
    this.pointers = new Map();
    this.buttonEdges = new Set();
    this.stickBase = { x: 56, y: logicalH - 58, r: 34 };
    this.stick = {
      active: false,
      id: null,
      cx: 56,
      cy: logicalH - 58,
      x: 56,
      y: logicalH - 58,
      dx: 0,
      dy: 0,
    };
    this.buttons = {
      A: { x: logicalW - 44, y: logicalH - 52, r: 20, down: false, id: null },
      B: { x: logicalW - 92, y: logicalH - 34, r: 17, down: false, id: null },
      // pausa y mochila, arriba a la derecha pero DEBAJO del panel de datos
      // de vuelo, que ocupa 24 px desde el margen: si se quedan dentro, el
      // boton tapa el medidor de altura. Sin el de pausa no hay forma de
      // abrir el menu (y por tanto de guardar) en un movil.
      P: { x: logicalW - 18, y: PANEL_ALTO + 14, r: 10, down: false, id: null },
      M: { x: logicalW - 50, y: PANEL_ALTO + 14, r: 10, down: false, id: null },
      // mapa estelar: solo se dibuja cuando se esta en orbita
      W: { down:false, id:null }, // libro de cabina
      H: { down:false, id:null }, // pulsador rectangular de la linterna
      T: { down:false, id:null }, // selector rectangular dibujado en el HUD, sólo en EVA
      S: { x: logicalW - 82, y: PANEL_ALTO + 14, r: 10, down: false, id: null },
    };
    this.enabled = false;
    this.anyPress = false;
    /** El boton del mapa estelar solo aparece en orbita. */
    this.mapaVisible = false;
    /** Icono del boton de accion: "letra" o "nave" (cuando se puede subir). */
    this.iconoB = "letra";
    /**
     * Los controles solo estan vivos durante la partida. En los menus (titulo,
     * pausa, espacios, ayuda) el dedo vale como un clic de raton: si no, el
     * stick y los botones se dibujan encima del menu y se quedan con el toque.
     */
    this.active = false;
    this.tap = { x: -1, y: -1, down: false, fresh: false };
    /**
     * Apuntar: el dedo que cae en la mitad derecha sin tocar un boton se
     * queda apuntando ahi, y mientras este puesto la herramienta dispara.
     * Es la forma de "mantener pulsado sobre un bloque" en el movil.
     */
    this.aim = { x: -1, y: -1, down: false, id: null };
    /**
     * Pinza de dos dedos para acercar o alejar la vista. Vale null si no hay
     * pinza; si la hay, es la escala respecto al principio del gesto (1 = tal
     * como estaba al empezar). main.js la lee cada fotograma.
     */
    this.pinch = null;
    this.pinchIds = [];
    this.pinchD0 = 0;

    this.onDown = (e) => {
      if (e.pointerType === "mouse") return;
      this.enabled = true;
      this.anyPress = true;
      const p = this.toLogical(e);
      if (!this.active) {
        // menu: el dedo es un clic
        this.tap.x = p.x;
        this.tap.y = p.y;
        this.tap.down = true;
        this.tap.fresh = true;
        this.pointers.set(e.pointerId, { type: "tap" });
        e.preventDefault();
        return;
      }
      const btn = this.hitButton(p.x, p.y);
      if (btn) {
        if(btn==='T')this.modeTap=true;
        else if(!this.buttons[btn].down)this.buttonEdges.add(btn);
        this.buttons[btn].down = true;
        this.buttons[btn].id = e.pointerId;
        this.pointers.set(e.pointerId, { type: "button", name: btn, x: p.x, y: p.y });
      } else if (this.empezarPinza(p, e.pointerId)) {
        this.pointers.set(e.pointerId, { type: "pinch", x: p.x, y: p.y });
      } else if (this.hitStick(p.x, p.y)) {
        this.dropStick();
        // Captura explícita además de la implícita de Android: también llega la suelta fuera del lienzo.
        try { canvas.setPointerCapture?.(e.pointerId); } catch {}
        this.stick.active = true;
        this.stick.id = e.pointerId;
        this.stick.cx = this.stickBase.x;
        this.stick.cy = this.stickBase.y;
        this.stick.x = p.x;
        this.stick.y = p.y;
        const dx = p.x - this.stick.cx,
          dy = p.y - this.stick.cy;
        const len = Math.hypot(dx, dy) || 1;
        const max = 34;
        const clamped = Math.min(1, len / max);
        this.stick.dx = (dx / len) * clamped;
        this.stick.dy = (dy / len) * clamped;
        this.pointers.set(e.pointerId, { type: "stick", x: p.x, y: p.y });
      } else {
        this.pointers.set(e.pointerId, { type: "aim", x: p.x, y: p.y });
        this.aim.x = p.x;
        this.aim.y = p.y;
        this.aim.down = true;
        this.aim.id = e.pointerId;
      }
      e.preventDefault();
    };
    /**
     * Segundo dedo en pantalla: se arma la pinza. El dedo que ya estaba
     * puesto (apuntando o en el stick) deja de mandar mientras dure el gesto,
     * asi que acercar la vista no mueve al explorador ni dispara el rayo.
     */
    const empezarPinza = (p, id) => {
      // En combate se puede esquivar con el stick y apuntar con otro dedo. Dos dedos de mira sí hacen zoom.
      if(this.fireTouch && ((this.stick.active&&!this.hitStick(p.x,p.y))||(this.aim.down&&this.hitStick(p.x,p.y))))return false;
      let fijo = null;
      if (this.aim.down && this.aim.id != null && this.aim.id !== id) {
        fijo = { id: this.aim.id, x: this.aim.x, y: this.aim.y };
      } else if (this.stick.active && this.stick.id != null && this.stick.id !== id) {
        fijo = { id: this.stick.id, x: this.stick.x, y: this.stick.y };
      }
      const first = fijo && this.pointers.get(fijo.id);
      if (!first) return false;
      // Los dos dedos pasan a la pinza. El primero ya no es dueño del eje del jet.
      first.type = "pinch";
      this.aim.down = false;
      this.dropStick();
      this.pinchIds = [fijo.id, id];
      this.pinchD0 = Math.max(14, Math.hypot(p.x - fijo.x, p.y - fijo.y));
      this.pinch = 1;
      return true;
    };
    this.empezarPinza = empezarPinza;

    this.onMove = (e) => {
      const p = this.toLogical(e);
      const rec = this.pointers.get(e.pointerId);
      if (!rec) return;
      if (e.pointerType === "mouse") return;
      rec.x = p.x;
      rec.y = p.y;
      if (rec.type === "tap") {
        this.tap.x = p.x;
        this.tap.y = p.y;
      }
      if (rec.type === "aim" && this.aim.id === e.pointerId) {
        this.aim.x = p.x;
        this.aim.y = p.y;
      }
      if (rec.type === "pinch") {
        const a = this.pointers.get(this.pinchIds[0]);
        const b = this.pointers.get(this.pinchIds[1]);
        if (a && b) this.pinch = Math.hypot(a.x - b.x, a.y - b.y) / this.pinchD0;
      }
      if (rec.type === "stick" && this.stick.active && this.stick.id === e.pointerId) {
        this.stick.x = p.x;
        this.stick.y = p.y;
        const dx = p.x - this.stick.cx,
          dy = p.y - this.stick.cy;
        const len = Math.hypot(dx, dy) || 1;
        const max = 34;
        const clamped = Math.min(1, len / max);
        this.stick.dx = (dx / len) * clamped;
        this.stick.dy = (dy / len) * clamped;
        this.onStickAxis?.(-this.stick.dy, true);
      }
      e.preventDefault();
    };
    this.onUp = (e) => {
      const rec = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (!rec) return;
      if(e.type==='pointercancel'||e.type==='lostpointercapture'){
        if(rec.type==='tap')this.tap.fresh=false;
        if(rec.type==='button'){this.buttonEdges.delete(rec.name);if(rec.name==='T')this.modeTap=false;}
      }
      if (rec.type === "tap" && !this.pointers.size) this.tap.down = false;
      if (rec.type === "stick" && this.stick.id === e.pointerId) {
        this.dropStick(e.type === "pointerup");
      }
      if (rec.type === "button") {
        this.buttons[rec.name].down = false;
        this.buttons[rec.name].id = null;
      }
      if (rec.type === "aim" && this.aim.id === e.pointerId) {
        this.aim.down = false;
        this.aim.id = null;
        this.aim.x = -1;
        this.aim.y = -1;
      }
      if (rec.type === "pinch") {
        this.pinch = null;
        this.pinchIds = [];
      }
      // sin dedos en pantalla no queda ningun gesto a medias
      if (!this.pointers.size) {
        this.pinch = null;
        this.pinchIds = [];
        this.aim.down = false;
        this.aim.id = null;
        this.dropStick();
      }
    };

    canvas.addEventListener("pointerdown", this.onDown, { passive: false });
    canvas.addEventListener("pointermove", this.onMove, { passive: false });
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", this.onUp);
    canvas.addEventListener("lostpointercapture", this.onUp);
    // y tambien en la ventana: si el dedo se levanta fuera del lienzo (o el
    // sistema cancela el gesto) el canvas no se enteraria y la pinza, o el
    // stick, se quedarian pulsados para siempre
    this.onUpVentana = (e) => {
      if (this.pointers.has(e.pointerId)) this.onUp(e);
    };
    this.onCancelVentana = (e) => {
      this.onUp(e);
    };
    window.addEventListener("pointerup", this.onUpVentana, { passive: true });
    window.addEventListener("pointercancel", this.onCancelVentana, { passive: true });
    // Respaldo de WebView: el último TouchEvent confirma que ya no hay dedos aunque falte pointerup.
    // Los id de Touch y Pointer no son intercambiables; nunca revocar un dedo si aún queda otro.
    this.touchEnded = e => {
      if (e.touches?.length === 0 && this.stick.active)
        this.onUp({ pointerId: this.stick.id, type: e.type === "touchend" ? "pointerup" : "pointercancel" });
    };
    window.addEventListener("touchend", this.touchEnded, {capture:true, passive:true});
    window.addEventListener("touchcancel", this.touchEnded, {capture:true, passive:true});
    canvas.style.touchAction = "none";
  }

  toLogical(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.w,
      y: ((e.clientY - rect.top) / rect.height) * this.h,
    };
  }

  /** Enciende o apaga el stick y los botones (se apagan en cualquier menu). */
  setActive(v) {
    if (v === this.active) return;
    this.active = v;
    if (!v) this.releaseAll();
  }

  dropStick(normal = false) {
    if (this.stick.active) this.onStickAxis?.(0, normal);
    this.stick.active = false;
    this.stick.id = null;
    this.stick.dx = this.stick.dy = 0;
  }

  /** Suelta stick y botones: al entrar en un menu nada debe quedarse pulsado. */
  releaseAll() {
    this.dropStick();
    // se recorren TODOS los botones, no una lista a mano: al anadir la mochila
    // y el mapa se quedo fuera de esta lista y el boton se quedaba pegado
    // (al apagarse el panel tactil suelta el dedo, pero el dedo ya no llega,
    // asi que el boton seguia pulsado y la siguiente vez habia que tocar dos)
    for (const b of Object.values(this.buttons)) {
      b.down = false;
      b.id = null;
    }
    this.pointers.clear();this.buttonEdges.clear();this.modeTap=false;this.aim.down=false;this.aim.id=null;this.pinch=null;this.pinchIds=[];
    this.tap.down = false;
    this.tap.fresh = false;
  }

  /** ¿Esta el dedo (en modo menu) dentro de este rectangulo logico? */
  overTap(rect) {
    if (!this.tap.down) return false;
    return (
      this.tap.x >= rect.x &&
      this.tap.x <= rect.x + rect.w &&
      this.tap.y >= rect.y &&
      this.tap.y <= rect.y + rect.h
    );
  }

  /** Un toque se consume una sola vez, igual que un clic de raton. */
  consumeTap(rect) {
    // Entre dos pasos puede caber un toque completo. Consumir su flanco, no exigir que el dedo siga abajo.
    const p=this.tap;
    if(!p.fresh || p.x<rect.x || p.x>=rect.x+rect.w || p.y<rect.y || p.y>=rect.y+rect.h) return false;
    this.tap.fresh = false;
    return true;
  }

  /** Llamar al final de cada paso: el toque caduca si nadie lo ha consumido. */
  endStep() {
    this.tap.fresh = false;this.modeTap=false;this.buttonEdges.clear();
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.stickBase.y = h - 58;
    this.stick.cx = this.stickBase.x;
    this.stick.cy = this.stickBase.y;
    this.buttons.A.x = w - 44;
    this.buttons.A.y = h - 52;
    this.buttons.B.x = w - 92;
    this.buttons.B.y = h - 34;
    this.buttons.P.x = w - 18;
    this.buttons.P.y = PANEL_ALTO + 14;
    this.buttons.M.x = w - 50;
    this.buttons.M.y = PANEL_ALTO + 14;
    this.buttons.S.x = w - 82;
    this.buttons.S.y = PANEL_ALTO + 14;
  }

  hitStick(x, y) {
    return Math.hypot(x - this.stickBase.x, y - this.stickBase.y) <= this.stickBase.r * 1.45;
  }

  hitButton(x, y) {
    for(const q of this.yardKeys||[])if(x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h)return q.key;
    const b=this.wikiRect;if(b&&x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)return 'W';
    const l=this.lampRect;if(l && x>=l.x && x<l.x+l.w && y>=l.y && y<l.y+l.h)return 'H';
    const t=this.siaRect;if(t && x>=t.x && x<t.x+t.w && y>=t.y && y<t.y+t.h)return "T";
    for (const name of this.botonesActivos()) {
      const b = this.buttons[name];
      if (Math.hypot(x - b.x, y - b.y) <= b.r * 1.35) return name;
    }
    return null;
  }

  /** Cambia el dibujo del boton de accion: esclusa al alcance o letra B. */
  setActionIcon(icono) {
    this.iconoB = icono;
  }

  /** El boton del mapa estelar solo se ve en orbita. */
  setMapaVisible(visible) {
    this.mapaVisible = !!visible;
  }

  /** Botones que se dibujan y responden: el del mapa solo en orbita. */
  botonesActivos() {
    if(this.yardButtons)return this.yardButtons;
    return this.mapaVisible ? ["A", "B", "P", "M", "S"] : ["A", "B", "P", "M"];
  }

  /** Dibuja el stick y los botones: solo con pantalla tactil y solo en partida. */
  render(ctx) {
    if (!this.enabled || !this.active || this.hideForPad) return;
    touchDeck(ctx,this);
  }

  destroy() {
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerup", this.onUp);
    this.canvas.removeEventListener("pointercancel", this.onUp);
    this.canvas.removeEventListener("lostpointercapture", this.onUp);
    window.removeEventListener("touchend", this.touchEnded, true);
    window.removeEventListener("touchcancel", this.touchEnded, true);
    window.removeEventListener("pointerup", this.onUpVentana);
    window.removeEventListener("pointercancel", this.onCancelVentana);
  }
}

/** Fusiona teclado, mando y tactil en una unica interfaz. */
export class Controls {
  constructor(input, touch, mouse = null) {
    this.input = input;
    this.touch = touch;
    this.mouse = mouse;
    if (mouse) mouse.lampTarget = () => touch?.active ? touch.lampRect : null;
    this.resetJetHold();
    if (touch) touch.onStickAxis = (up, normal) => {
      // El dedo puede salir y volver entre dos pasos de física: no conservar una espera ni un sonido.
      if (this.jetSource === "touch" && up <= this.jetThreshold()) {
        this.resetJetHold();
        this.onJetCut?.(normal);
      }
    };
    this.sampler = new PadSampler();
    this.sampled = false;
    this.prevButtons = [];
    this.menuDir = "";
    this.nav = "";
    this.repeat = 0;
  }
  pad() {
    return this.sampled ? this.sample : this.sampler.read();
  }
  get usingPad() {
    return this.sampler.mode === "pad";
  }
  padEdge(i) {
    return !!this.pad()?.buttons[i]?.pressed && !this.prevButtons[i];
  }
  beginStep(dt) {
    this.sample = this.sampler.take(this.prevButtons, this.touch);
    this.sampled = true;
    const dir = menuAxis(this.sample);
    this.nav = "";
    if (dir !== this.menuDir) {
      this.nav = dir;
      this.repeat = 0.38;
    } else if (dir && (this.repeat -= dt) <= 0) {
      this.nav = dir;
      this.repeat = 0.15;
    }
    this.menuDir = dir;
    if (this.touch) this.touch.hideForPad = this.usingPad;
  }

  anyHeld(list) {
    return list.some((k) => this.input.isDown(k));
  }
  anyPressed(list) {
    return list.some((k) => this.input.wasPressed(k));
  }

  /** Eje horizontal en [-1,1]. */
  moveX() {
    let v = (this.anyHeld(KEY_RIGHT) ? 1 : 0) - (this.anyHeld(KEY_LEFT) ? 1 : 0);
    const p = this.pad();
    if (p) {
      const ax = p.axes[0] || 0;
      if (Math.abs(ax) > 0.28) v += ax;
      if (p.buttons[15]?.pressed) v += 1;
      if (p.buttons[14]?.pressed) v -= 1;
    }
    if (this.touch?.active && this.touch.stick.active) v += this.touch.stick.dx;
    return Math.max(-1, Math.min(1, v));
  }

  /** Eje vertical en [-1,1] (negativo = arriba). */
  moveY() {
    let v = (this.anyHeld(KEY_DOWN) ? 1 : 0) - (this.anyHeld(KEY_UP) ? 1 : 0);
    const p = this.pad();
    if (p) {
      const ay = p.axes[1] || 0;
      if (Math.abs(ay) > 0.28) v += ay;
      if (p.buttons[13]?.pressed) v += 1;
      if (p.buttons[12]?.pressed) v -= 1;
    }
    if (this.touch?.active && this.touch.stick.active) v += this.touch.stick.dy;
    return Math.max(-1, Math.min(1, v));
  }

  resetJetHold() {
    this.jetHeld = 0;
    this.jetSource = null;
  }
  jetThreshold() {
    return this.jetHeld >= JET_WAIT ? JET_RELEASE : JET_ARM;
  }
  /** Empuje del traje, muestreado una sola vez por paso a pie. No se guarda ni cuenta tiempo en pausa. */
  evaThrust(dt) {
    const p = this.pad();
    const upKey = this.anyHeld(KEY_UP) || p?.buttons[12]?.pressed;
    const downKey = this.anyHeld(KEY_DOWN) || p?.buttons[13]?.pressed;
    if (upKey || downKey) {
      this.resetJetHold();
      return upKey && !downKey ? 1 : 0; // teclado y cruceta siguen siendo órdenes explícitas
    }
    const stick = this.touch?.active && this.touch.stick.active ? this.touch.stick : null;
    const up = -(stick ? stick.dy : p?.axes[1] || 0);
    const source = stick ? "touch" : this.sampler.device;
    if (source !== this.jetSource) this.resetJetHold();
    if (!source || up <= this.jetThreshold()) { this.resetJetHold(); return 0; }
    this.jetSource = source;
    const left = JET_WAIT - this.jetHeld;
    this.jetHeld = left <= dt + 1e-8 ? JET_WAIT : this.jetHeld + dt;
    // Incluso el paso que cruza el umbral sólo cobra por la fracción posterior a los 500 ms.
    return dt > left + 1e-8 ? up * (1 - left / dt) : 0;
  }

  /** Flanco A/espacio: salto en EVA; despegue o aterrizaje en cabina. */
  jumpPressed() {
    const p = this.pad();
    const gp = p?.buttons[0]?.pressed && !this.prevButtons[0];
    return this.anyPressed(KEY_JUMP) || gp || (this.touch?.buttonEdges?.has("A") || (this.touch?.buttons.A.down && !this.prevTouchA));
  }

  /**
   * Boton de contexto: entrar y salir de la nave (y confirmar en los menus).
   * En una zona oscura la B libre sirve de atajo al faro. Nunca sirve para
   * extraer material: esa acción es del dedo que apunta al bloque.
   */
  contextHeld() {
    return this.anyHeld(KEY_ACT) || !!this.pad()?.buttons[2]?.pressed || !!this.touch?.buttons.B.down;
  }
  actionPressed() {
    const p = this.pad();
    const gp = p?.buttons[2]?.pressed && !this.prevButtons[2];
    return this.anyPressed(KEY_ACT) || gp || (this.touch?.buttonEdges?.has("B") || (this.touch?.buttons.B.down && !this.prevTouchB));
  }

  /** Un toque de la herramienta con teclado o mando (sin contar la B tactil). */
  toolTapPressed() {
    return this.anyPressed(KEY_ACT);
  }

  lampAction(){return this.padEdge(2)||!!this.touch?.buttonEdges?.has('B');} // E sigue siendo la broca, no un interruptor.
  lampPressed(){return !!this.mouse?.lampTap || !!this.touch?.buttonEdges?.has('H') || this.input.wasPressed('t') || this.padEdge(11);}
  modePressed(rect){return this.input.wasPressed('v')||this.padEdge(6)||!!this.touch?.modeTap||!!(rect && this.mouse?.consumeClick(rect));}
  shotHeld(){return this.fireHeld()||!!(this.mouse?.down&&!this.mouse.lampGrip)||!!(this.touch?.active&&this.touch.aim?.down&&this.touch.pinch==null);}
  fireHeld() {
    return this.anyHeld(KEY_FIRE) || !!this.pad()?.buttons[7]?.pressed;
  }

  /**
   * Punto al que apunta el jugador, en coordenadas logicas, o null si no esta
   * apuntando con nada. El raton gana: si esta encima del lienzo, manda el.
   */
  aim() {
    if (
      this.touch?.pinch != null ||
      this.usingPad ||
      (this.sampler.mode === "keys" && this.anyHeld(KEY_ACT) && !this.mouse?.down)
    )
      return null;
    if (this.sampler.mode === "touch" && this.touch?.aim?.down)
      return { x: this.touch.aim.x, y: this.touch.aim.y };
    if (this.mouse?.over && this.mouse.enabled) {
      const r=this.mouse.lampTarget?.();
      if(this.mouse.lampGrip || (r && this.mouse.overRect(r)))return null;
      return {x:this.mouse.x,y:this.mouse.y};
    }
    if (this.touch?.active && this.touch.aim?.down) {
      return { x: this.touch.aim.x, y: this.touch.aim.y };
    }
    return null;
  }

  /**
   * ¿Se esta apretando para usar la herramienta? Vale el boton del raton, el
   * dedo apuntando, la tecla de accion, el boton B del movil o el mando.
   */
  aimHeld() {
    // la B del movil no cuenta: apuntar y disparar es cosa del dedo sobre el
    // bloque (o del raton, o de la E en el PC), nunca del boton de la nave
    return (
      !!(this.mouse?.down&&!this.mouse.lampGrip) ||
      !!(this.touch?.active && this.touch.aim?.down) ||
      this.anyHeld(KEY_ACT) ||
      !!this.pad()?.buttons[7]?.pressed
    );
  }

  /** Abrir y cerrar el inventario: tecla I, boton select del mando o mochila. */
  inventoryPressed() {
    return (
      this.anyPressed(KEY_INV) ||
      (this.pad()?.buttons[8]?.pressed && !this.prevButtons[8]) ||
      (this.touch?.buttonEdges?.has("M") || (this.touch?.buttons.M.down && !this.prevTouchM))
    );
  }

  /** Abrir y cerrar el mapa estelar: tecla M, boton Y del mando o la estrella. */
  padBack() {
    return !!this.pad()?.buttons[1]?.pressed && !this.prevButtons[1];
  }
  inspectPressed() {
    return this.input.wasPressed("f") || (!!this.pad()?.buttons[2]?.pressed && !this.prevButtons[2]);
  }
  mapPadStep() {
    return this.nav === "left" || this.nav === "up" ? -1 : this.nav ? 1 : 0;
  }
  starMapPressed() {
    return (
      this.anyPressed(KEY_MAP) ||
      (this.pad()?.buttons[3]?.pressed && !this.prevButtons[3]) ||
      (this.touch?.buttonEdges?.has("S") || (this.touch?.buttons.S.down && !this.prevTouchS))
    );
  }

  menuPressed() {
    return (
      this.input.wasPressed("escape") ||
      this.input.wasPressed("p") ||
      (this.pad()?.buttons[9]?.pressed && !this.prevButtons[9]) ||
      (this.touch?.buttonEdges?.has("P") || (this.touch?.buttons.P.down && !this.prevTouchP))
    );
  }

  /** Clic de raton dentro de un rectangulo logico (una sola vez por clic). */
  clicked(rect) {
    return !!this.mouse?.consumeClick(rect) || !!this.touch?.consumeTap(rect);
  }

  /** ¿Esta el raton encima de este rectangulo? */
  hovering(rect) {
    return !this.usingPad && (!!this.mouse?.overRect(rect) || !!this.touch?.overTap(rect));
  }

  /**
   * ¿Hay un dedo o el botón del ratón **apoyado** sobre este rectángulo?
   * Sirve para los gestos largos (mantener pulsado): a diferencia de
   * `hovering`, exige que se esté pulsando, no sólo pasar por encima, y no
   * depende de `clicked`, que se gasta en la primera lectura.
   */
  pointerOn(rect) {
    if (!rect) return false;
    return !!(
      this.mouse?.overRect?.(rect) && this.mouse?.down ||
      this.touch?.overTap?.(rect) && this.touch?.tap?.down ||
      this.touch?.overTap?.(rect) && this.touch?.aim?.down
    );
  }

  confirmPressed() {
    return (
      this.input.wasPressed("enter") ||
      this.input.wasPressed(" ") ||
      (this.pad()?.buttons[0]?.pressed && !this.prevButtons[0]) ||
      (this.touch?.buttonEdges?.has("A") || (this.touch?.buttons.A.down && !this.prevTouchA))
    );
  }

  /** Debe llamarse al final de cada paso de simulacion. */
  endStep() {
    const p = this.pad();
    this.prevButtons = p ? p.buttons.map((b) => b.pressed) : [];
    this.prevTouchA = !!this.touch?.buttons.A.down;
    this.prevTouchB = !!this.touch?.buttons.B.down;
    this.prevTouchP = !!this.touch?.buttons.P.down;
    this.prevTouchM = !!this.touch?.buttons.M.down;
    this.prevTouchS = !!this.touch?.buttons.S.down;
    this.sampled = false;
  }
}

/**
 * Puntero de raton en coordenadas logicas. Solo ofrece posicion y un clic
 * consumible por fotograma; las escenas deciden que rectangulo responde, asi
 * que el menu funciona igual con raton que con teclado o mando.
 */
/** Pasos que un clic espera a que una escena lo recoja antes de caducar. */
const CLICK_LIFE = 6;

export class MouseControls {
  constructor(canvas, logicalW, logicalH) {
    this.canvas = canvas;
    this.w = logicalW;
    this.h = logicalH;
    this.x = -1;
    this.y = -1;
    this.over = false;
    this.clicked = false;
    this.clickAt = null;
    this.clickLeft = 0;
    this.down = false;
    this.enabled = false;

    const toLogical = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.w,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.h,
      };
    };
    this.onMove = (e) => {
      if (e.pointerType === "touch") return;
      const p = toLogical(e);
      this.x = p.x;
      this.y = p.y;
      this.over = true;
      this.enabled = true;
    };
    this.onDown = (e) => {
      if (e.pointerType === "touch" || (e.button!=null && e.button!==0)) return;
      const p = toLogical(e);
      this.x = p.x;
      this.y = p.y;
      this.over = true;
      this.enabled = true;
      // Capturar en pointerdown y no en la posición del siguiente paso: un arrastre rápido nunca pasa del faro a la broca.
      const r=this.lampTarget?.();this.lampGrip=!!(r&&this.overRect(r));this.lampTap=this.lampGrip;
      this.clicked = !this.lampGrip;
      this.clickAt = { x: p.x, y: p.y };
      // Un clic espera unos pasos a que alguien lo recoja: si el fotograma que
      // lo recibe no es de un panel, el siguiente sí. Se entrega una sola vez.
      this.clickLeft = CLICK_LIFE;
      this.down = true;
    };
    this.onUp = (e) => {
      if(e?.type!=="pointerup")this.lampTap=false;
      this.down = false;this.lampGrip=false;
    };
    this.onLeave = () => {
      this.over = false;
      this.x = -1;
      this.y = -1;
    };

    canvas.addEventListener("pointermove", this.onMove, { passive: true });
    canvas.addEventListener("pointerdown", this.onDown, { passive: true });
    canvas.addEventListener("pointerleave", this.onLeave, { passive: true });
    window.addEventListener("pointerup", this.onUp, { passive: true });
    window.addEventListener("pointercancel", this.onUp, { passive:true });
    window.addEventListener("blur", this.onUp);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
  }

  /** ¿Esta el raton dentro de este rectangulo logico? */
  overRect(rect) {
    if (!this.over) return false;
    return this.x >= rect.x && this.x <= rect.x + rect.w && this.y >= rect.y && this.y <= rect.y + rect.h;
  }

  /**
   * Devuelve true una sola vez por clic, para que no se dispare dos veces.
   *
   * La escena pregunta rectángulo a rectángulo y el puntero puede cambiar de
   * sitio entre una pregunta y la siguiente —un desplazamiento de un píxel, un
   * fotograma de más—: si con cada pregunta se volviera a exigir que el ratón
   * siga dentro, un clic legítimo se quedaría sin entregar y el panel se vería
   * sordo. Por eso manda **el punto donde se pulsó**, que no se mueve.
   */
  consumeClick(rect) {
    if (!this.clicked) return false;
    const p = this.clickAt;
    if (rect && p ? p.x < rect.x || p.x > rect.x + rect.w || p.y < rect.y || p.y > rect.y + rect.h
        : rect && !this.overRect(rect)) return false;
    this.clicked = false;
    this.clickLeft = 0;
    return true;
  }

  endStep() {
    this.lampTap = false;
    if (this.clicked && --this.clickLeft <= 0) {
      this.clicked = false;
      this.clickAt = null;
    }
  }
}
