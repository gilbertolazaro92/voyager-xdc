/** Menu principal: logotipo VOYAGER, planeta de fondo, partidas y opciones. */
import { drawText, drawTextShadow } from "./assets.js";
import { clamp } from "./util.js";
import { U, plate, actionKey } from './panel_ink.js';
import { TitleAccess } from './title_access.js';
import { TitleBackdrop, flightMenu } from './flight_console.js';
import { SLOT_COUNT, AUTO_INDEX } from "./saves.js";
import { padHelp } from "./pad_guide.js";
import { switchBank,renderSlotConfirm, eraseDialog, renderSlotPicker } from "./slots_ui.js";
import { codePanel } from "./bearings.js";
import {chartButton} from "./atlas_chart.js";
import { SWITCHES, bancoFlags, toggleBanco, clearBanco, renderBanco, bancoRowKind } from "./banco.js";

const GOLD = U.sun;
const INK = U.type;

const CONTACT_URL = "https://i.delta.chat/#9FBD99ABD744B77D2B04AE4E7DF74D84622033F8&v=3&i=94Bo_LVVOPK&s=VERpqSzcG0zrEJXpwvjmPaJM&a=5lm7qezvh%40nine.testrun.org&n=Gilberto+L%C3%A1zaro";

export class TitleScene {
  constructor(game) {
    this.game = game;this.access=new TitleAccess(this);
    this.index = 0;
    this.slotIndex = 0;
    this.mode = "root";   // root | slots | controls | credits | play
    this.slotsMode = "load";
    this.creditsFocus = 0; // contacto, repetir presentación, volver
    this.creditsRects = { contact: null, replay: null, back: null };
    this.time = 0;
    this.backdrop = null;
    this.signalTime = 0;
    this.motionQuery = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
    this.rects = [];      // rectangulos de las opciones, para el raton
    // Acceso secreto al banco desde la nave de la portada.
    this.shipTapCount = 0;
    this.shipTapStart = 0;
    this.shipRect = null;
    this.banco = null;
    this.bancoRects = [];
    this.slotButtons = { back: null, del: null };
    this.slotRects = [];
  }

  enter() {
    const r = this.game.renderer;
    if (!this.backdrop) this.backdrop = new TitleBackdrop(r.width, r.height);
    else { this.backdrop.w = r.width; this.backdrop.h = r.height; }
    this.feedback=0;this.activeKey=null;this.hoverX=null;this.hoverY=null;
    this.mode = "root";this.erase=null;this.helpBack=null;
    this.index = 0;
    // en el menu el dedo actua como clic: los botones tactiles estorbarían
    this.game.touch.setActive(false);
    const latest = this.game.saves.latest();
    this.slotIndex = latest >= 0 ? latest : 0;
    this.time = this.signalTime = 0;
    this.shipTapCount = 0; this.shipTapStart = 0;
    this.syncContactLink(null);
  }

  exit() {
    this.game.settings?.close();this.access.hide();this.closeCredits();
    this.banco = null;
    this.shipTapCount = 0; this.shipTapStart = 0;
  }

  resize(w, h) {
    if (this.backdrop) { this.backdrop.w = w; this.backdrop.h = h; }
  }

  /** Opciones del menu, reconstruidas en cada frame para reflejar el estado. */
  options() {
    const { i18n, saves } = this.game;
    if(this.mode==='play')return [
      {id:'new',label:i18n.t('newGame')},
      {id:'continue',label:i18n.t('continueGame'),disabled:!saves.resumeRecord()},
      {id:'load',label:i18n.t('loadGame')},
      {id:'export',label:i18n.t('exportGames')},
      {id:'import',label:i18n.t('importGames')},
      {id:'back',label:i18n.t('back')}
    ];
    const opts=[{id:'play',label:i18n.t('soloMenu')},{id:'crew',label:i18n.t('crewMenu')}];
    opts.push({ id: "seed", label: i18n.t("soloSeed") });
    const lang=i18n.language.toUpperCase();
    opts.push({ id:"lang",name:i18n.t("language"),value:lang,label:i18n.t("language")+": "+lang });
    opts.push({ id:"settings",label:i18n.t("settings") });
    opts.push({ id: "controls", label: i18n.t("controls") });
    opts.push({ id: "credits", label: i18n.t("credits") });
    return opts;
  }

  menuPage(where,focus){
    const semantic=this.access.nav?.contains?.(globalThis.document.activeElement);
    this.mode=where;this.index=Math.max(0,this.options().findIndex(o=>o.id===focus));
    this.hoverX=this.game.mouse?.x;this.hoverY=this.game.mouse?.y;this.rects=[];
    this.access.sync(this.options());if(semantic)this.access.buttons.get(focus)?.focus();
  }

  activate(opt) {
    const g = this.game;
    if(opt.disabled||opt.id==='continue'&&!g.saves.resumeRecord()){this.access.notice(g.i18n.t('noSaves'));return;}
    this.activeKey=opt.id;this.feedback=.62;
    if(!["seed","lang","new","continue"].includes(opt.id))g.audio.play("panel",.63);
    switch (opt.id) {
      case 'crew':g.crewPanel.open();break;
      case 'play':this.menuPage('play','new');break;
      case 'back':this.menuPage('root','play');break;
      case 'export':case 'import':g.desk.open(opt.id);break;
      case "continue": g.enterExpedition(g.saves.resumeRecord()); break;
      case "new": g.enterExpedition(null); break;
      case "load": this.slotMouseX=g.mouse.x;this.slotMouseY=g.mouse.y;this.mode = "slots"; this.slotsMode = "load"; break;
      case "seed": g.newSeed();this.access.notice(g.i18n.t("seedDone"));break;
      case "lang": g.setLanguage(g.i18n.language === "es" ? "en" : "es"); break;
      case "settings": g.settings.open(); break;
      case "controls": g.toggleControlsPanel(); this.mode = "controls"; break;
      case "credits": this.mode = "credits"; this.creditsFocus = 0; break;
    }
  }

  adjust(opt,direction){
    if(opt.id==='seed'||opt.id==='lang'){this.activate(opt);return;}
  }

  update(dt, input) {
    const g = this.game;
    this.time += dt;this.feedback=Math.max(0,this.feedback-dt);
    this.backdrop.update(dt);
    const c = g.controls;

    if(g.crewPanel?.active){g.crewPanel.pad(c);return;}
    if(g.desk?.active){g.desk.pad(c);return;}
    if(g.settings.active){g.settings.pad(c);return;}
    if(g.bearingPanel){if(c.padBack())g.bearingPanel.close();else if(c.padEdge(0))g.bearingPanel.commit();return;}
    if(eraseDialog(this,c))return;
    // El banco de pruebas manda mientras esté abierto: sólo contesta a sus
    // propias teclas.
    if (this.banco) {
      this.updateBanco(c);
      return;
    }
    if (this.mode === "controls") {
      if (c.padBack() || (this.helpBack&&c.clicked(this.helpBack)) || c.input.wasPressed("escape") || c.input.wasPressed("backspace") || c.actionPressed()) {
        g.hideControlsPanel();
        this.mode = "root";
      }
      return;
    }

    if (this.mode === "slots") {
      this.updateSlots(c);
      return;
    }

    if (this.mode === "credits") {
      this.updateCredits(c);
      return;
    }

    // Entrada secreta: cinco toques/clics sobre la nave, sólo en la portada,
    // dentro de tres segundos. Se descarta el conteo al entrar en submenús.
    if (this.mode === "root") {
      if (this.shipTapCount && this.time - this.shipTapStart > 3) {
        this.shipTapCount = 0; this.shipTapStart = 0;
      }
      if (this.shipRect && c.clicked(this.shipRect)) {
        if (!this.shipTapCount) this.shipTapStart = this.time;
        this.shipTapCount++;
        if (this.shipTapCount >= 5 && this.time - this.shipTapStart <= 3) {
          this.shipTapCount = 0; this.shipTapStart = 0;
          this.openBanco();
          return;
        }
      }
    } else {
      this.shipTapCount = 0; this.shipTapStart = 0;
    }

    if(this.mode==='play'&&(c.padBack()||c.input.wasPressed('escape')||c.input.wasPressed('backspace'))){this.menuPage('root','play');return;}
    if (g.worldVisible && this.mode==='root') this.signalTime += dt; // Sólo tiempo visible en la raíz; los paneles no consumen el ciclo.
    const opts = this.options();this.index=clamp(this.index,0,opts.length-1);const prior=this.index;
    if (c.nav==='up' || c.input.wasPressed("arrowup") || c.input.wasPressed("w")) this.index = (this.index + opts.length - 1) % opts.length;
    if (c.nav==='down' || c.input.wasPressed("arrowdown") || c.input.wasPressed("s")) this.index = (this.index + 1) % opts.length;

    if(prior!==this.index)g.audio.play("detent",.59);
    const left = c.nav==='left' || c.input.wasPressed("arrowleft") || c.input.wasPressed("a");
    const right = c.nav==='right' || c.input.wasPressed("arrowright") || c.input.wasPressed("d");
    const opt = opts[this.index];

    if(left||right)this.adjust(opt,right?1:-1);

    // El ratón quieto no se apropia del foco cuando se usa el teclado.
    const moved=c.mouse && (c.mouse.x!==this.hoverX || c.mouse.y!==this.hoverY);
    this.hoverX=c.mouse?.x;this.hoverY=c.mouse?.y;
    for(let i=0;i<opts.length&&i<this.rects.length;i++){
      if((moved || c.touch?.tap?.down) && c.hovering(this.rects[i])) this.index=i;
      if(c.clicked(this.rects[i])){this.index=i;this.activate(opts[i]);return;}
    }
    if (c.confirmPressed()) this.activate(opts[this.index]);
  }

  /**
   * Abre el banco de pruebas. Sólo se abre **desde el menú principal**: es un
   * taller, no una tecla del juego, y una expedición en marcha no lo ve nunca.
   */
  openBanco() {
    if (this.mode !== "root" || this.game.engine.scene !== this) return false;
    this.shipTapCount = 0; this.shipTapStart = 0;
    this.banco = { index: 0, flags: bancoFlags() };
    this.bancoRects = [];
    this.game.audio?.play?.("panel", .6);
    return true;
  }

  /** Teclas del banco de pruebas: interruptores, «Quitar todo» y «Listo». */
  updateBanco(c) {
    const g = this.game,
      rows = this.bancoRects,
      total = rows.length;
    if (!total) return;
    if (c.padBack() || c.input.wasPressed("escape") || c.input.wasPressed("backspace") ||
        c.actionPressed()) {
      this.banco = null;
      return;
    }
    if (c.nav === "up" || c.input.wasPressed("arrowup") || c.input.wasPressed("w"))
      this.banco.index = (this.banco.index + total - 1) % total;
    if (c.nav === "down" || c.input.wasPressed("arrowdown") || c.input.wasPressed("s"))
      this.banco.index = (this.banco.index + 1) % total;
    const moved = c.mouse && (c.mouse.x !== this.hoverX || c.mouse.y !== this.hoverY);
    this.hoverX = c.mouse?.x;
    this.hoverY = c.mouse?.y;
    for (let i = 0; i < total; i++) {
      if ((moved || c.touch?.tap?.down) && c.hovering(rows[i])) this.banco.index = i;
      if (c.clicked(rows[i])) {
        this.banco.index = i;
        this.runBanco(rows[i].actionIndex);
        return;
      }
    }
    if (c.confirmPressed()) this.runBanco(rows[this.banco.index]?.actionIndex);
  }

  runBanco(i) {
    const g = this.game,
      kind = bancoRowKind(i),
      sw = SWITCHES[i];
    if (kind === "switch" && sw) {
      this.banco.flags = toggleBanco(sw.id);
      g.audio.tone(this.banco.flags[sw.id] ? 720 : 420, .05, "square", .12, "ui", "ui", "uiTick");
    } else if (kind === "done") {
      this.banco = null;
      g.audio.play("panel", .6);
    } else if (kind === "clear") {
      this.banco.flags = clearBanco();
      g.audio.tone(360, .08, "square", .12, "ui", "ui", "uiCancel");
    } else if (kind === "fortress") {
      this.banco = null;
      g.startFortressTest?.();
    }
  }

  updateSlots(c) {
    const g = this.game;
    if(switchBank(this,c))return;
    if(c.padBack()){this.menuPage('play','load');return;}
    if(c.input.wasPressed("c")||c.padEdge(5)||(this.bearingRect&&c.clicked(this.bearingRect))){codePanel(g);return;}
    const base=this.slotIndex>=3?3:0,rows=this.slotsMode==='save'?3:4;
    if(c.padEdge(3)&&(this.slotIndex===AUTO_INDEX?!!g.saves.autoRecord():!g.saves.isEmpty(this.slotIndex))){this.erase={index:this.slotIndex,yes:false};return;}
    const idx=()=>this.slotIndex===AUTO_INDEX?base:(this.slotIndex-base+3)%3;
    if (c.nav==='up' || c.input.wasPressed("arrowup") || c.input.wasPressed("w")) this.slotIndex=rows===4&&this.slotIndex===AUTO_INDEX?base+2:base+(idx()+2)%3;
    if (c.nav==='down' || c.input.wasPressed("arrowdown") || c.input.wasPressed("s")) this.slotIndex=rows===4&&this.slotIndex===AUTO_INDEX?base:(this.slotIndex===base+2&&rows===4?AUTO_INDEX:base+(idx()+1)%3);

    // raton sobre los espacios
    const moved=this.slotMouseX!==g.mouse.x||this.slotMouseY!==g.mouse.y;this.slotMouseX=g.mouse.x;this.slotMouseY=g.mouse.y;
    for (let i = 0; i < this.slotRects.length; i++) {
      // El cuarto renglón es siempre el autoguardado, también en el banco
      // importado: si se mapeara a 3 chocaría con la primera partida traída.
      const pick=i>=3?AUTO_INDEX:base+i;
      if (moved && c.hovering(this.slotRects[i])) this.slotIndex = pick;
      if (c.clicked(this.slotRects[i])) {
        if (pick===AUTO_INDEX?!!g.saves.autoRecord():!g.saves.isEmpty(pick)) { g.enterExpedition(g.saves.get(pick)); return; }
      }
    }

    // volver y borrar: raton y dedo
    const botones = this.slotButtons;
    if (botones.back && c.clicked(botones.back)) {
      this.menuPage('play','load');
      return;
    }
    const filled=(i)=>i===AUTO_INDEX?!!g.saves.autoRecord():!g.saves.isEmpty(i);
    if (botones.del && c.clicked(botones.del) && filled(this.slotIndex)) {
      this.erase={index:this.slotIndex,yes:false};
      return;
    }

    if (c.confirmPressed() && filled(this.slotIndex)) {
      g.enterExpedition(g.saves.get(this.slotIndex));
      return;
    }
    if (c.actionPressed() && !c.padEdge(2)) {
      if (!filled(this.slotIndex)) {
        this.menuPage('play','load'); // sin ESC en tactil: B sobre un espacio libre vuelve
      } else {
        this.erase={index:this.slotIndex,yes:false};
      }
    }
    if (c.input.wasPressed("escape") || c.input.wasPressed("backspace")) {
      this.menuPage('play','load');
    }
  }

  updateCredits(c) {
    const cr=this.creditsRects, ids=['contact','replay','back'];
    const prev=c.nav==='up'||c.nav==='left'||c.anyPressed(['arrowup','w','arrowleft']);
    const next=c.nav==='down'||c.nav==='right'||c.anyPressed(['arrowdown','s','arrowright','tab']);
    if(prev||next)this.creditsFocus=(this.creditsFocus+(prev?2:1))%3;
    const run=id=>{if(id==='contact')this.openContact();else if(id==='replay')this.game.intro.replay();else this.closeCredits();};
    const moved=this.hoverX!==c.mouse.x||this.hoverY!==c.mouse.y;this.hoverX=c.mouse.x;this.hoverY=c.mouse.y;
    for(let j=0;j<ids.length;j++){const id=ids[j],r=cr[id];if(!r)continue;
      if(moved&&c.hovering(r))this.creditsFocus=j;if(c.clicked(r)){run(id);return;}}
    if(c.confirmPressed()){run(ids[this.creditsFocus]);return;}
    if(c.padBack()||c.anyPressed(['escape','backspace'])||c.actionPressed())this.closeCredits();
  }

  openContact() {
    const link = globalThis.document?.getElementById?.("contactLink");
    if (link && typeof link.click === "function") {
      link.href = CONTACT_URL;
      link.click();
    } else {
      try { window.open(CONTACT_URL, "_blank", "noopener,noreferrer"); } catch {}
    }
  }

  closeCredits() {
    this.mode = "root";
    const link = globalThis.document?.getElementById?.("contactLink");
    if (link && link.style) {
      link.style.display = "none";
      link.tabIndex = -1;
    }
  }

  syncContactLink(rect) {
    const link = globalThis.document?.getElementById?.("contactLink");
    if (!link || !link.style) return;
    if (this.mode !== "credits" || !rect) {
      link.style.display = "none";
      link.tabIndex = -1;
      return;
    }
    const canvas = this.game.canvas;
    const stage = this.game.stage;
    if (!canvas?.getBoundingClientRect || !stage?.getBoundingClientRect) return;
    const canvasRect = canvas.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const sx = (canvasRect.width || this.game.renderer.width) / this.game.renderer.width;
    const sy = (canvasRect.height || this.game.renderer.height) / this.game.renderer.height;
    link.href = CONTACT_URL;
    link.style.display = "block";
    link.style.left = Math.round(canvasRect.left - stageRect.left + rect.x * sx) + "px";
    link.style.top = Math.round(canvasRect.top - stageRect.top + rect.y * sy) + "px";
    link.style.width = Math.round(rect.w * sx) + "px";
    link.style.height = Math.round(rect.h * sy) + "px";
    link.tabIndex = this.creditsFocus === 0 ? 0 : -1;
  }

  render(renderer) {
    const ctx = renderer.ctx;
    const w = renderer.width, h = renderer.height;
    this.backdrop.render(ctx);
    if(!["root","play"].includes(this.mode))this.access.hide();

    if (this.mode === "slots") {
      this.syncContactLink(null);
      const ui = renderSlotPicker(ctx, w, h, this.game.saves, this.slotIndex,
        this.game.i18n, this.slotsMode, this.game.i18n.t("loadGame"),this.game.controls.usingPad,true,'bearing');
      this.bearingRect=ui.keys.bearing;
      if(this.erase){const q=this.erase;q.rects=renderSlotConfirm(ctx,w,h,this.game.saves,q.index,+q.yes,this.game.i18n,true,true);}
      this.slotRects = ui.rows;
      this.slotButtons = { back: ui.back, del: ui.del, keys:ui.keys };
      if (h>=215 && !this.game.saves.hasAny() && this.game.saves.available) {
        drawText(ctx, this.game.i18n.t("noSaves"), w / 2, h<205?32:h-40, INK, 1, "center");
      }
      this.game.touch.render(ctx);
      return;
    }
    if (this.mode === "controls") {
      this.syncContactLink(null);
      this.renderControlsPanel(ctx, w, h);
      this.game.touch.render(ctx);
      return;
    }
    if (this.mode === "credits") {
      this.renderCreditsPanel(ctx, w, h);
      this.game.touch.render(ctx);
      return;
    }

    this.syncContactLink(null);
    const opts=this.options();this.index=clamp(this.index,0,opts.length-1);
    this.rects=flightMenu(ctx,this,opts);
    if (this.banco) {
      this.bancoRects = renderBanco(ctx, w, h, this.banco.flags, this.banco.index, this.game.i18n);
      this.game.touch.render(ctx);
      return;
    }if(!this.game.crewPanel?.active && !this.game.desk.active && !this.game.settings.active && !this.game.portal.active)this.access.sync(opts);
    this.game.touch.render(ctx);
  }

  renderCreditsPanel(ctx, w, h) {
    const i18n = this.game.i18n;
    ctx.fillStyle = "rgba(6,8,18,0.92)";
    const panelW = Math.min(w - 32, 280);
    const panelH = Math.min(h-8,164);
    const x = Math.round((w - panelW) / 2);
    const y = Math.round((h - panelH) / 2);

    plate(ctx,{x,y,w:panelW,h:panelH},U.case,U.shade);
    drawTextShadow(ctx,i18n.t('credits'),w/2,y+13,GOLD,2,'center');
    drawText(ctx,i18n.t('community'),w/2,y+41,U.dim,1,'center');
    drawText(ctx,i18n.t('authorName'),w/2,y+55,U.type,1,'center');
    const cr=this.creditsRects;
    const keyX=Math.round((w-186)/2),top=y+panelH-82;
    cr.contact={x:keyX,y:top,w:186,h:22};cr.replay={x:keyX,y:top+25,w:186,h:22};cr.back={x:keyX,y:top+50,w:186,h:22};
    const back=this.game.controls.usingPad?'B: '+i18n.t('back'):i18n.t(this.game.touchDetected?'backTouch':'backPC');
    actionKey(ctx,cr.contact,{id:'contact',label:i18n.t('contact')},this.creditsFocus===0);
    actionKey(ctx,cr.replay,{id:'resume',label:i18n.t('replayFilm')},this.creditsFocus===1);
    actionKey(ctx,cr.back,{id:'back',label:back},this.creditsFocus===2);this.syncContactLink(cr.contact);
  }

  renderControlsPanel(ctx, w, h) {
    if(this.game.controls.usingPad){this.helpBack=padHelp(ctx,w,h,this.game.i18n);return;}
    const pw=Math.min(358,w-14),ph=Math.min(202,h-8),x=(w-pw)>>1,y=(h-ph)>>1;
    plate(ctx,{x,y,w:pw,h:ph},U.case,U.shade);this.helpBack={x:(w-132)>>1,y:y+ph-23,w:132,h:19};
    drawTextShadow(ctx,this.game.i18n.t('controls'),w/2,y+7,GOLD,1,'center');
    const es=this.game.i18n.language==='es';
    const lines=this.game.touchDetected ? (es ? ["EVA-01", "STICK: CAMINAR   ARRIBA 0,5 S: JET", "A: SALTAR   B: EMBARCAR", "FARO EN CUEVAS/RUINAS: ICONO O B LIBRE", "TOCA BROCA / FUEGO PARA CAMBIAR", "MANTÉN EL OBJETIVO PARA USARLA", "ALONDRA VT-02", "A: DESPEGAR / ATERRIZAR", "STICK: MOVER Y CAMBIAR ALTURA", "SUELTA EL STICK: MANTENER NIVEL", "B: SALIR EN TIERRA   S: MAPA EN ÓRBITA", "DOS DEDOS: ZOOM   P: PAUSA"] : ["EVA-01", "STICK: WALK   HOLD UP 0.5 S: JET", "A: JUMP   B: BOARD", "CAVES/RUINS: TAP LAMP OR UNUSED B", "TAP DRILL / FIRE TO SWITCH", "HOLD THE TARGET TO USE TOOL", "ALONDRA VT-02", "A: TAKE OFF / LAND", "STICK: MOVE AND CHANGE ALTITUDE", "RELEASE STICK: HOLD LEVEL", "B: EXIT ON GROUND   S: ORBIT MAP", "PINCH: ZOOM   P: PAUSE"]) : (es ? ["EVA-01", "A/D: CAMINAR   W: JETPACK   ESPACIO: SALTO", "E: EMBARCAR   CLIC: USAR HERRAMIENTA", "V: BROCA / FUEGO   X: DISPARAR", "T: LINTERNA EN CUEVAS Y RUINAS", "ALONDRA VT-02", "ESPACIO: DESPEGAR / ATERRIZAR", "FLECHAS O WASD: MOVER Y CAMBIAR ALTURA", "SUELTA ARRIBA/ABAJO: MANTENER NIVEL", "E: SALIR EN TIERRA   M: MAPA EN ÓRBITA", "I: SACO   ESC: PAUSA   RUEDA: ZOOM", "MANDO: STICK / A / X / Y / START"] : ["EVA-01", "A/D: WALK   W: JETPACK   SPACE: JUMP", "E: BOARD   CLICK: USE TOOL", "V: DRILL / FIRE   X: FIRE", "T: HEADLAMP IN CAVES AND RUINS", "ALONDRA VT-02", "SPACE: TAKE OFF / LAND", "ARROWS OR WASD: MOVE AND CHANGE ALTITUDE", "RELEASE UP/DOWN: HOLD LEVEL", "E: EXIT ON GROUND   M: ORBIT MAP", "I: BAG   ESC: PAUSE   WHEEL: ZOOM", "GAMEPAD: STICK / A / X / Y / START"]);
    const gap=Math.min(13,Math.floor((ph-50)/lines.length));
    lines.forEach((l,i)=>drawText(ctx,l,x+12,y+23+i*gap,l==='EVA-01'||l==='ALONDRA VT-02'?U.warm:INK));
    const backTxt = this.game.controls.usingPad ? "B: "+this.game.i18n.t("back") : this.game.touchDetected ? this.game.i18n.t("backTouch") : this.game.i18n.t("backPC");
    actionKey(ctx,this.helpBack,{id:'back',label:backTxt},true);
  }
}
