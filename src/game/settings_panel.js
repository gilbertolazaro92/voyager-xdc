/** Consola de ajustes común a portada y pausa. Los controles son nativos y no atraviesan el lienzo. */
import { GRAPHICS_PRESET_IDS } from "../core/effects.js";
import { MIX_DEFAULTS } from "../core/mixer.js";
const NAMES = {
  master: ["Volumen general","Master volume"], wind: ["Viento","Wind"],
  weather: ["Lluvia y tormentas","Rain & storms"], ship: ["Nave","Ship"], jet: ["Mochila cohete","Jetpack"],
  life: ["Pasos y fauna","Footsteps & wildlife"], field: ["Herramientas y combate","Tools & combat"],
  ui: ["Interfaz y avisos","Interface & alerts"], music: ["Música","Music"], zoom: ["Zoom de la vista","World zoom"],
  resolutionScale: ["Resolución interna","Internal resolution"], cloudLayers: ["Capas de nubes","Cloud layers"],
  ridgeLayers: ["Capas del horizonte","Horizon layers"], starCount: ["Estrellas","Stars"],
  maxParticles: ["Partículas ambientales","Ambient particles"], tileVariants: ["Variantes del terreno","Terrain variants"],
};
const el = (tag, cls, text) => {
  const n=document.createElement(tag); if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
};
export class SettingsPanel {
  constructor(game) {
    this.g=game;this.root=globalThis.document?.getElementById?.("settingsPanel");this.page=null;
    if(!this.root)return;
    // Android puede sintetizar el clic del lienzo DESPUÉS de abrir el panel y retargetearlo al botón de debajo.
    // Exigir un nuevo pointerdown en esta página; los clics de teclado, mando y lectores (detail=0) sí se admiten.
    this.root.addEventListener("pointerdown",()=>{this.pressedHere=true;},true);
    this.root.addEventListener("pointercancel",()=>{this.pressedHere=false;},true);
    this.root.addEventListener("click",e=>{
      if(e.detail>0 && !this.pressedHere){e.preventDefault();e.stopImmediatePropagation();}
      this.pressedHere=false;
    },true);
    this.root.addEventListener("keydown",e=>this.key(e));
    this.root.addEventListener("keyup",e=>e.stopPropagation());
    this.root.addEventListener("wheel",e=>e.stopPropagation(),{passive:true});
  }
  get active() {return this.page!==null;}
  text(es,en) {return this.g.i18n.language==="en"?en:es;}
  fit() {
    if (!this.active || !this.root) return;
    const a=this.g.canvas.style, b=this.root.style;
    for (const k of ["top","left","width","height"]) if(a[k] && b[k]!==a[k]) b[k]=a[k];
  }
  open() {
    if(!this.root || this.active)return;
    this.g.title.access.hide();
    this.g.cancelHeld();this.g.mouse.endStep();this.g.audio.setWorld(false);
    this.g.canvas.inert=true;this.g.canvas.setAttribute("aria-hidden","true");
    this.root.hidden=false;this.show("home");this.fit();
  }
  close() {
    if (!this.active) return;
    this.g.audio.stopPreview();this.page=null;this.root.hidden=true;this.root.replaceChildren();
    this.g.canvas.inert=false;this.g.canvas.removeAttribute("aria-hidden");this.g.cancelHeld();this.g.mouse.endStep();
    this.g.canvas.focus({preventScroll:true});
  }
  back() {if(this.page==='home')this.close();else if(this.active)this.show('home',this.page);}
  button(text,fn,cls="set-button") {
    const b=el("button",cls,text);b.type="button";b.addEventListener("click",fn);return b;
  }
  show(page,preferred=null) {
    this.g.audio.stopPreview();this.page=page;this.pressedHere=false;this.rows={};this.presets={};
    const T=(es,en)=>this.text(es,en), name={home:T("Ajustes","Settings"),audio:"Audio",graphics:T("Gráficos","Graphics")}[page];
    this.root.replaceChildren();this.root.lang=this.g.i18n.language;
    const shell=el("div","set-shell"), head=el("header","set-header"), titles=el("div","set-titles");
    const eyebrow=el("div","set-eyebrow",page==='home' ? 'VT–02  /  ALONDRA' : 'VT–02  /  '+T('AJUSTES','SETTINGS'));
    const heading=el("h2",null,name);heading.id="settingTitle";titles.append(eyebrow,heading);
    const back=this.button('‹  '+T('Volver','Back'),()=>this.back());back.dataset.back="";head.append(titles,back);
    const body=el("div","set-scroll"), foot=el("footer","set-foot");this.notice=el("span",null,T("Los cambios se aplican al instante.","Changes take effect immediately."));
    this.notice.setAttribute("role","status");foot.append(this.notice,el("span","set-edition","V"+this.g.version));
    shell.append(head,body,foot);this.root.append(shell);
    if(page==='home'){
      const cards=el("div","set-cards");
      for(const [id,title,detail,symbol,idx] of [
        ['audio','Audio',T('Volumen, viento y efectos','Volume, wind and effects'),'▥','01'],
        ['graphics',T('Gráficos','Graphics'),T('Calidad, zoom y vista 2D/3D','Quality, zoom and 2D/3D view'),'▦','02'],
      ]) {
        const b=this.button(null,()=>this.show(id),'set-card');b.dataset.go=id;
        const code=el('span','set-card-code',idx+'  /  VT–02');
        const icon=el('span','set-symbol',symbol);icon.setAttribute('aria-hidden','true');code.append(icon);
        b.append(code,el('strong',null,title),el('span','set-detail',detail));cards.append(b);
      }
      body.append(cards);this.focus(this.root.querySelector('[data-go="'+(preferred||'audio')+'"]'));
    } else if(page==='audio'){
      const bus=this.g.audio,strip=el('div','set-strip');
      this.mute=this.button('',()=>{const off=bus.toggleMute();this.syncMute();if(!off)bus.play('switchOn',.59);});
      this.mute.dataset.mute='';this.syncMute();
      const test=this.button(T('▷  Probar viento','▷  Test wind'),async()=>{
        const note=this.notice;
        if(!bus.hasLevel('wind')) {note.textContent=T('Viento en silencio. Revisa Viento, General y Silenciar.','Wind is silent. Check Wind, Master and Mute.');return;}
        const ok=await bus.previewWind();if(this.notice!==note || this.page!=='audio')return;
        note.textContent=ok?T('Una ráfaga, al nivel elegido.','One gust at the selected level.'):T('No se pudo reproducir la muestra.','The sample could not be played.');
      });test.dataset.preview='';strip.append(this.mute,test);body.append(strip);
      const grid=el('div','set-levels');
      for(const k of Object.keys(MIX_DEFAULTS))grid.append(this.slider(k,0,100,bus.level(k),v=>bus.setLevel(k,v)));
      body.append(grid);
      const reset=this.button(T('Restablecer niveles','Reset levels'),()=>{
        bus.resetLevels();for(const k of Object.keys(MIX_DEFAULTS))this.refresh(k,bus.level(k));
        this.notice.textContent=T('Niveles de fábrica: viento al 25 %.','Default levels: wind at 25%.');
      },'set-link');reset.dataset.reset='';body.append(reset);this.focus(this.mute);
    } else {
      const gfx=this.g.graphics;
      const viewLabel=T('Vista del mundo','World view'), viewChoices=el('div','set-presets');
      viewChoices.setAttribute('role','group');viewChoices.setAttribute('aria-label',viewLabel);
      this.viewButtons={};
      for(const [key,name] of [['2d',T('2D actual','Current 2D')],['3d',T('3D · prototipo','3D · prototype')]]){
        const b=this.button(name,()=>{gfx.setViewMode(key);this.syncView();},'set-button');
        b.dataset.viewMode=key;viewChoices.append(b);this.viewButtons[key]=b;
      }
      this.viewNote=el('p','set-spec');
      body.append(el('h3','set-cap',viewLabel),viewChoices,this.viewNote);
      const grid=el('div','set-presets'), cap=el('h3','set-cap',T('Calidad gráfica','Graphics quality'));
      grid.setAttribute('role','group');grid.setAttribute('aria-label',cap.textContent);body.append(cap,grid);
      for(const id of GRAPHICS_PRESET_IDS){
        const b=this.button(this.g.i18n.t('q_'+id),()=>{gfx.setPreset(id);this.syncGraphics();});b.dataset.preset=id;
        this.presets[id]=b;grid.append(b);
      }
      this.spec=el('p','set-spec');body.append(this.spec);
      const customHead=el('h3','set-cap',T('Ajuste personalizado','Custom tuning'));body.append(customHead);
      this.customBadge=this.button(T('Personalizado','Custom'),()=>{gfx.setCustomOption('resolutionScale',gfx.basePreset().resolutionScale);this.syncGraphics();},'set-link');
      body.append(this.customBadge);
      const base=gfx.basePreset();
      const sliders=el('div','set-levels');
      const specs={
        resolutionScale:[.5,4,.25,v=>T('×'+Number(v).toFixed(2).replace(/\.?0+$/,''),'×'+Number(v).toFixed(2).replace(/\.?0+$/,''))],
        cloudLayers:[0,3,1,v=>String(v)],ridgeLayers:[0,3,1,v=>String(v)],starCount:[0,150,1,v=>String(v)],
        maxParticles:[0,220,1,v=>String(v)],tileVariants:[1,3,1,v=>String(v)],
      };
      this.qualityRows={};
      for(const [id,[min,max,step,format]] of Object.entries(specs)){
        const row=this.slider(id,min,max,base[id],v=>{gfx.setCustomOption(id,v);this.syncGraphics();},{step,format});
        this.qualityRows[id]=row;sliders.append(row);
      }
      body.append(sliders);
      this.visualButtons={};const toggles=el('div','set-presets');
      for(const [key,label] of [['glow',T('Realce de color','Color enhancement')],['sunHalo',T('Halo solar','Sun halo')],['blend',T('Mezcla de capas','Layer blending')],['wind',T('Movimiento decorativo','Decorative motion')]]){
        const b=this.button(label,()=>{gfx.setCustomOption(key,!gfx.basePreset()[key]);this.syncGraphics();});
        this.visualButtons[key]=b;toggles.append(b);
      }
      body.append(toggles);
      this.adaptiveButton=this.button('',()=>{gfx.setAdaptive(!gfx.options.adaptive);this.syncGraphics();});
      body.append(this.adaptiveButton);
      this.targetButtons={};const targets=el('div','set-presets');targets.setAttribute('role','group');targets.setAttribute('aria-label',T('Objetivo adaptativo','Adaptive target'));
      for(const fps of [30,45,60]){const b=this.button(fps+' FPS',()=>{gfx.setAdaptiveTarget(fps);this.syncGraphics();});this.targetButtons[fps]=b;targets.append(b);}
      body.append(el('h3','set-cap',T('Objetivo del modo adaptativo','Adaptive target')),targets);
      this.capButtons={};const caps=el('div','set-presets');caps.setAttribute('role','group');caps.setAttribute('aria-label',T('Límite de presentación','Frame-rate cap'));
      for(const [fps,label] of [[0,T('Sin límite','Unlimited')],[30,'30 FPS'],[45,'45 FPS'],[60,'60 FPS']]){const b=this.button(label,()=>{gfx.setFpsCap(fps);this.syncGraphics();});this.capButtons[fps]=b;caps.append(b);}
      body.append(el('h3','set-cap',T('Límite de FPS','FPS cap')),caps);
      this.measureNote=el('p','set-spec');body.append(this.measureNote);
      gfx.onMeasure=()=>{if(this.page==='graphics')this.syncPerformanceNote();};
      const reset=this.button(T('Restaurar calidad del preset','Restore preset quality'),()=>{gfx.resetCustom();this.syncGraphics();},'set-link');body.append(reset);
      body.append(this.slider('zoom',75,180,Math.round(this.g.zoom*100),v=>this.g.setZoom(v/100)));
      const label=T('Portal','Portal'), choices=el('div','set-presets');choices.setAttribute('role','group');choices.setAttribute('aria-label',label);
      this.motionButtons={};this.motionNote=el('p','set-spec');
      for(const [key,name] of [['system',T('Automático','Automatic')],['full',T('Animado (1 s)','Animated (1 s)')],['reduce',T('Sin zoom','No zoom')]]){
        const b=this.button(name,()=>{gfx.setPortalMotion(key);this.syncMotion();});b.dataset.motion=key;
        choices.append(b);this.motionButtons[key]=b;
      }
      body.append(el('h3','set-cap',label),choices,this.motionNote);
      this.syncView();this.syncMotion();this.syncGraphics();this.focus(this.presets[gfx.options.preset]);
    }
  }
  syncView() {
    if(!this.viewButtons)return;
    const mode=this.g.graphics.options.viewMode,T=(a,b)=>this.text(a,b);
    for(const [id,b] of Object.entries(this.viewButtons))b.setAttribute('aria-pressed',String(id===mode));
    this.viewNote.textContent=mode==='3d'
      ? T('Prototipo pseudo-3D en superficie planetaria. Órbita, interiores y astilleros conservan el 2D; la simulación y los guardados no cambian.','Pseudo-3D prototype on planetary surfaces. Orbit, interiors and shipyards keep 2D; simulation and saves do not change.')
      : T('Vista 2D actual. Puedes activar el prototipo 3D cuando quieras; la preferencia se recuerda en este dispositivo.','Current 2D view. You can enable the 3D prototype at any time; the preference is remembered on this device.');
  }
  syncMotion() {
    const mode=this.g.graphics.options.portalMotion, p=this.g.portal, T=(a,b)=>this.text(a,b);
    for(const [id,b] of Object.entries(this.motionButtons))b.setAttribute('aria-pressed',String(id===mode));
    const reduced=mode==='reduce' || (mode==='system' && p.systemReduced());
    const effect=reduced?T('Fundido sin zoom.','Dissolve without zoom.'):T('Marco triangular de un segundo.','One-second triangular frame.');
    const info=mode==='system' && p.systemReduced()?T('El sistema pide reducir movimiento. ','Your system requests reduced motion. '):'';
    const x=p.last;
    this.motionNote.textContent=info+effect+(x?' '+T('Último cruce: ','Last crossing: ')+
      (x.reduced?T('fundido','dissolve'):T('triángulo','triangle'))+' · '+(x.direct?T('dibujo directo','direct drawing'):T('capturas','snapshots'))+' · '+
      x.frames+T(' fotogramas',' frames')+' · '+(x.sound==='sent'?T('clic enviado','click sent'):x.sound==='muted'?T('en silencio','muted'):T('audio no listo','audio not ready'))+'.':'');
  }
  syncMute() {
    const off=this.g.audio.muted;this.mute.setAttribute('aria-pressed',String(off));
    this.mute.textContent=off?this.text('Silencio: sí','Mute: on'):this.text('Silencio: no','Mute: off');
  }
  syncGraphics() {
    const gfx=this.g.graphics,p=gfx.basePreset(),T=(a,b)=>this.text(a,b);
    for(const [id,b] of Object.entries(this.presets))b.setAttribute('aria-pressed',String(!gfx.options.custom&&gfx.options.preset===id));
    this.customBadge.setAttribute('aria-pressed',String(gfx.options.custom));
    for(const [id,row] of Object.entries(this.qualityRows))this.refresh(id,p[id]);
    const labels={glow:T('Realce de color','Color enhancement'),sunHalo:T('Halo solar','Sun halo'),blend:T('Mezcla de capas','Layer blending'),wind:T('Movimiento decorativo','Decorative motion')};
    for(const [id,b] of Object.entries(this.visualButtons)){b.setAttribute('aria-pressed',String(!!p[id]));b.textContent=labels[id]+': '+(p[id]?T('Sí','On'):T('No','Off'));}
    this.spec.textContent=T(`Escala ×${p.resolutionScale} · Nubes ${p.cloudLayers} · Horizonte ${p.ridgeLayers} · Partículas ${p.maxParticles}`,`Scale ×${p.resolutionScale} · Clouds ${p.cloudLayers} · Horizon ${p.ridgeLayers} · Particles ${p.maxParticles}`);
    this.adaptiveButton.setAttribute('aria-pressed',String(gfx.options.adaptive));
    this.adaptiveButton.textContent=T('Calidad adaptativa: ','Adaptive quality: ')+(gfx.options.adaptive?T('activada','on'):T('desactivada','off'));
    for(const [fps,b] of Object.entries(this.targetButtons))b.setAttribute('aria-pressed',String(+fps===gfx.options.adaptiveTarget));
    for(const [fps,b] of Object.entries(this.capButtons))b.setAttribute('aria-pressed',String(+fps===gfx.options.fpsCap));
    this.syncPerformanceNote();
  }
  syncPerformanceNote() {
    if(!this.measureNote)return;
    const g=this.g.graphics,T=(a,b)=>this.text(a,b),fps=g.fps?Math.round(g.fps):'—';
    const level=g.options.adaptive?T(` · ajuste automático ${g.performanceLevel}/4`,` · adaptive level ${g.performanceLevel}/4`):'';
    this.measureNote.textContent=T(`FPS dibujados: ${fps} · El límite solo reduce el dibujo; la simulación sigue a 60 Hz${level}`,`Rendered FPS: ${fps} · The cap limits drawing only; simulation remains at 60 Hz${level}`);
  }
  slider(id,min,max,value,change,options={}) {
    const wrap=el('div','set-row'),head=el('div','set-label'),label=el('label',null,this.text(...NAMES[id])),
      input=el('input'),out=el('span','set-number');input.type='range';input.id='setting-'+id;label.htmlFor=input.id;
    input.min=min;input.max=max;input.step=options.step??1;input.dataset.level=id;out.setAttribute('aria-hidden','true');
    if(id==='master'||id==='zoom'||id==='resolutionScale')wrap.classList.add('set-wide');if(id==='wind')wrap.classList.add('set-wind');
    this.rows[id]={input,out,format:options.format||(x=>x+' %')};input.addEventListener('input',()=>{change(+input.value);this.refresh(id,+input.value);});
    head.append(label,out);wrap.append(head,input);this.refresh(id,value);return wrap;
  }
  refresh(id,v) {
    const {input,out,format}=this.rows[id];input.value=v;out.textContent=format(v);input.setAttribute('aria-valuetext',format(v));
    input.style.setProperty('--pct',100*(v-input.min)/(input.max-input.min)+'%');
  }
  focus(b) { if(!b)return;b.focus({preventScroll:true});b.scrollIntoView?.({block:'nearest',inline:'nearest'}); }
  controls() {return [...this.root.querySelectorAll('button:not(:disabled), input[type=range]')];}
  move(n) {const bs=this.controls(),i=bs.indexOf(document.activeElement);this.focus(bs[(i+n+bs.length)%bs.length]);}
  adjust(d) {
    const b=document.activeElement;
    if(!b?.matches('input[type=range]'))return false;
    b.value=Math.min(+b.max,Math.max(+b.min,+b.value+5*d));b.dispatchEvent(new Event('input',{bubbles:true}));return true;
  }
  key(e) {
    e.stopPropagation();const k=e.key;
    if(k==='Escape'||k==='Backspace'){e.preventDefault();if(!e.repeat)this.back();return;}
    if(k==='Tab'){e.preventDefault();this.move(e.shiftKey?-1:1);return;}
    if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();this.move(k==='ArrowUp'?-1:1);return;}
    if((k==='ArrowLeft'||k==='ArrowRight')&&!e.target.matches('input[type=range]')){e.preventDefault();this.move(k==='ArrowLeft'?-1:1);}
    // ←/→, Inicio y Fin nativos en las barras; Enter y Espacio nativos en botones.
  }
  pad(c) {
    if(c.padBack()||c.padEdge(9)){this.back();return;}
    if(c.nav==='up'||c.nav==='down')this.move(c.nav==='up'?-1:1);
    if(c.nav==='left'||c.nav==='right'){const d=c.nav==='left'?-1:1;if(!this.adjust(d))this.move(d);}
    if(c.padEdge(0) && document.activeElement?.matches('button') && this.root.contains(document.activeElement))document.activeElement.click();
  }
}
