/** Una cubierta de presentación. Las fotos ahorran dibujo, pero no son necesarias:
 * si el WebView no puede crearlas se compone sobre el mismo renderer que ya usa el juego. */
import { PixelRenderer } from '../core/renderer.js';
import { drawPortal, blitPortalView } from './portal_art.js';
import { renderSlotPicker } from './slots_ui.js';

function surface(g) {
  const img=document.createElement('canvas');img.width=g.renderer.width;img.height=g.renderer.height;return img;
}
function menuSnapshot(g) {
  const img=surface(g),c=img.getContext('2d',{alpha:false});
  if(!c)return null;
  c.imageSmoothingEnabled=false;c.drawImage(g.canvas,0,0,img.width,img.height);return img;
}
function portrait(g, scene) {
  const img=surface(g),r=new PixelRenderer(img,img.width,img.height);
  r.beginFrame();scene.render(r,0,scene===g.play);return img;
}
function optional(take) {
  try {return take();} catch {return null;}
}
function release(img) { if(img){img.width=1;img.height=1;} }

/** Guardar cómo redibujar el EXTERIOR antes de cargar una ranura en el mismo GameScene.
 * Nunca consultamos pauseMode ni slotIndex de la partida nueva para dibujar el selector anterior. */
function menuPainter(g) {
  if(g.engine.scene===g.play){
    const index=g.play.slotIndex, pad=g.controls.usingPad, text=g.i18n.t('loadGame');
    return r=>{r.beginFrame();renderSlotPicker(r.ctx,r.width,r.height,g.saves,index,g.i18n,'load',text,pad);};
  }
  return r=>{r.beginFrame();g.title.render(r);};
}
// Cuando falla el copiado entre lienzos, esta lectura única conserva incluso el paisaje
// oscurecido bajo el selector. Si también falla la lectura, se redibuja el selector real.
function displayedPixels(g, repaint) {
  const w=g.canvas.width,h=g.canvas.height;
  const data=w*h<=2000000 ? optional(()=>g.renderer.ctx.getImageData(0,0,w,h)) : null;
  if(!data)return repaint;
  return r=>{
    if(r.canvas.width===w && r.canvas.height===h){
      try {r.ctx.putImageData(data,0,0);return;} catch { /* rotación, contexto restaurado… */ }
    }
    repaint(r);
  };
}

export class ExpeditionPortal {
  constructor(game) {
    this.g=game;this.elapsed=0;this.last=null;
    this.drawOutside=r=>this.paint('outside',r);this.drawInside=r=>this.paint('inside',r);
  }
  get active() {return this.g.engine?.scene===this;}
  systemReduced() {return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;}
  cross(inward,commit) {
    if(this.active)return false;
    const g=this.g;
    let outside=inward?menuPainter(g):r=>{r.beginFrame();g.title.render(r);};
    // La superficie de la partida de salida sigue existiendo al ir al título, sin simular.
    const inside=r=>{r.beginFrame();g.play.render(r,0,true);};
    const origin=optional(()=>inward?menuSnapshot(g):portrait(g,g.play));
    if(inward && !origin)outside=displayedPixels(g,outside);
    g.audio.unlock();
    commit(); // se genera/restaura exactamente una vez, con o sin fotos
    this.inward=inward;this.elapsed=0;this.clicked=false;this.frames=0;this.sound='waiting';
    const pref=g.graphics.options.portalMotion;
    this.reduced=pref==='reduce' || (pref!=='full' && this.systemReduced());
    this.duration=this.reduced ? .15 : 1;
    this.restoreTouch=g.touch.active;g.engine.cover(this);
    this.outside=inward?origin:optional(()=>portrait(g,g.title));
    this.inside=inward?optional(()=>portrait(g,g.play)):origin;
    this.painters={outside,inside};this.direct=!this.inside || !this.outside;
    g.title.access.hide();g.touch.setActive(false);g.cancelHeld();g.mouse.down=g.mouse.clicked=false;
    g.audio.setWorld(false);
    return true; // no se quita la cubierta si falta una foto: el reloj y el clic siguen activos
  }
  update(dt) {
    const g=this.g;if(!g.worldVisible)return;
    this.elapsed=Math.min(this.duration,this.elapsed+dt);
    if(!this.clicked && this.elapsed>=this.duration/2-1e-8){
      if(!g.audio.hasLevel('ui'))this.sound='muted';
      else if(g.audio.usable('ui') && g.audio.play('portalLatch',.24)){
        this.clicked=true;this.sound='sent';
      }
      // resume() puede resolverse después de la mitad; reintentar sólo aquí, nunca tras el cruce.
    }
    if(this.elapsed>=this.duration-1e-8)g.engine.uncover(this);
  }
  paint(key,r) {
    const img=this[key];
    if(img){
      try {blitPortalView(r,img);return;}
      catch {release(img);this[key]=null;this.direct=true;}
    }
    this.painters[key](r);
  }
  render(r) {
    const t=this.elapsed/this.duration;
    drawPortal(r,this.drawOutside,this.drawInside,this.inward?t:1-t,this.reduced,this.direct);
    if(this.g.worldVisible)this.frames++;
  }
  exit() {
    const g=this.g;g.cancelHeld();g.mouse.down=g.mouse.clicked=false;g.zoomPinza=null;
    g.controls.sampler.requireRelease(g.controls.pad());g.touch.setActive(this.restoreTouch);
    // Lectura local para soporte en el propio teléfono, sin registro de partidas ni telemetría.
    this.last={reduced:this.reduced,direct:this.direct,frames:this.frames,sound:this.sound};
    release(this.inside);release(this.outside);this.painters=this.inside=this.outside=null;
  }
}
