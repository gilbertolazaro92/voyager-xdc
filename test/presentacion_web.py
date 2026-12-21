#!/usr/bin/env python3
"""Primera apertura del XDC completo en un origen virtual offline. Tiempo y Web Audio reales.
No se salta a ningún plano ni se llama a begin/finish. Sólo los guardados históricos,
la señal de visibilidad y el mando estándar se suministran como fixtures. El cronómetro
de 32 s empieza con la primera pista activa, sin incluir la carga asíncrona previa.
"""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from xdc_web import OfflineSite, extract_xdc

ROOT=Path(__file__).resolve().parents[1]
KEY='voyager.presentation.v1';LANG='voyager-language';SLOT='voyager.atlas.saves.v1';STATE='voyager.state.v1'
WATCH="""window.writes=[];const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){writes.push(k);return orig.call(this,k,v);};window.oscs=0;
const ac=window.AudioContext||window.webkitAudioContext;if(ac){const f=ac.prototype.createOscillator;ac.prototype.createOscillator=function(){++oscs;return f.call(this);};}"""
BIND="""()=>{window.g=VOYAGER;window.i=g.intro;window.snapshot=JSON.stringify(g.state);
window.noWorld=()=>!g.play.planet&&!g.play.ship&&!g.play.sistema&&snapshot===JSON.stringify(g.state);window.phase=()=>g.engine.scene===i?i.phase:g.engine.scene===g.title?'title':g.engine.scene===g.play?'play':'portal';window.pos=r=>{let a=g.canvas.getBoundingClientRect();return [a.x+(r.x+r.w/2)*a.width/g.renderer.width,a.y+(r.y+r.h/2)*a.height/g.renderer.height]};
window.changeVis=hidden=>{if(hidden)Object.defineProperty(document,'hidden',{configurable:true,value:true});else delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));};}"""
PIXELS="""()=>{window.ev={logos:[],ships:[],menus:[],said:[],start:0,finish:0};const c=g.renderer.ctx,draw=c.drawImage;c.drawImage=function(im,...args){const t=i.t;if(im.src===VOYAGER_ASSETS.logo)ev.logos.push([phase(),t,this.globalAlpha]);if(im===i.film?.menu)ev.menus.push(t);if(im===i.film?.ship?.im)ev.ships.push([t,args[0]]);return draw.call(this,im,...args);};
let previous='';const see=()=>{let q=document.querySelector('#introCaption').textContent;if(q!==previous){ev.said.push([q,i.t]);previous=q;}if(!ev.start&&phase()==='film'&&i.track)ev.start=performance.now();if(!ev.finish&&ev.start&&phase()==='title')ev.finish=performance.now();if(!ev.finish)requestAnimationFrame(see);};see();}"""
MIX="""async()=>{const O=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new O(2,16000*33,16000);__modules['src/game/intro_score.js'].performIntro(c);const b=await c.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1);let rms=[],peak=0,tail=0,st=0;for(let k=0;k<8;k++){let v=0;for(let j=k*64000;j<(k+1)*64000;j++){v+=l[j]*l[j];peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]));st+=Math.abs(r[j]-l[j]);}rms.push(Math.sqrt(v/64000));}for(let j=32.05*16000|0;j<l.length;j++)tail=Math.max(tail,Math.abs(l[j]),Math.abs(r[j]));return {rms,peak,tail,st};}"""
PAD="""window.pad={index:0,id:'Standard QA',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true});window.btn=(k,v)=>pad.buttons[k]={pressed:!!v,value:+v};"""

def check(p,expr):
    assert p.evaluate(expr),expr

def wait(p,expr,ms=4500):
    p.wait_for_function(expr,timeout=ms)

def bound(p):
    p.evaluate(BIND);wait(p,'!!g.engine.scene');return p

def native(p,id):return p.locator('[data-intro="'+id+'"]')

def shot(p,path,name):
    if path:p.screenshot(path=str(path/(name+'.png')))

def setup(b,path,errors,pre='',size=(960,540),touch=False):
    w,h=size;c=b.new_context(offline=True,viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=touch,has_touch=touch);c.add_init_script(pre+'\n;'+WATCH);c.set_default_timeout(4800)
    site=OfflineSite(c,path.parent,page=path.name);c.on('request',lambda r:errors.append(r.url) if site.is_external(r.url) else None);c.on('page',lambda p:p.on('pageerror',lambda e:errors.append(str(e))));p=c.new_page();p.goto(site.url);bound(p);return c,p

def boot_store(d):
    return 'if(location.hostname==="voyager.invalid")for(const [k,v] of Object.entries('+json.dumps(d,ensure_ascii=False)+')){if(localStorage.getItem(k)===null)localStorage.setItem(k,v);};'

def stable(p):check(p,"noWorld() && !writes.includes('voyager.atlas.saves.v1') && !writes.includes('voyager.state.v1')")

def held(p,key='Escape'):
    p.keyboard.down(key);wait(p,"phase()==='title'",2500);p.keyboard.up(key)

def menu_click(p,id):
    # En la interfaz actual nueva/continuar/cargar están en Individual (play),
    # no en la raíz. Esperar la opción y sus rectángulos evita clics obsoletos.
    if id in ('new','continue','load') and p.evaluate("g.title.mode==='root'"):menu_click(p,'play')
    wait(p,f"g.engine.scene===g.title&&g.title.options().some(o=>o.id==='{id}')&&g.title.rects.length===g.title.options().length")
    p.mouse.click(*p.evaluate("id=>pos(g.title.rects[g.title.options().findIndex(o=>o.id===id)])",id))

def whole(b,path,errors,shots):
    c,p=setup(b,path,errors);wait(p,"phase()==='choose'&&!!i.F");p.evaluate(PIXELS);p.wait_for_timeout(240)
    check(p,"oscs===0 && !g.audio.context && !g.title.backdrop && i.t===0 && ev.logos.length===0 && localStorage.getItem('voyager-language')===null");stable(p);shot(p,shots,'00-cabina')
    native(p,'sound').click();check(p,'g.audio.muted && oscs===0');native(p,'sound').click();check(p,'!g.audio.muted && oscs===0');native(p,'es').click();wait(p,"phase()==='film'&&!!i.music.track",15000);check(p,"g.i18n.language==='es'&&localStorage.getItem('voyager.presentation.v1')==='pending:es'");
    for t,text,name in [(0.3,'Bienvenido,',None),(1.7,'Bienvenido, viajero','01-bienvenida'),(5.3,'Aquí comienza el viaje más asombroso de tu vida:','02-juncos'),(10.1,'explora','03-velarias'),(14.6,'combate','04-yermo'),(19.5,'construye','05-puesto'),(22,'encuentra!','06-baliza'),(29,'','07-rotulo'),(31,'','08-cruce')]:
        wait(p,f'i.t>={t}',7000);v=p.evaluate("[i.t,document.querySelector('#introCaption').textContent,i.music.track?.position(),phase()]");assert v[1]==text and v[3]=='film' and 0<=v[2]-v[0]<.19,(t,v);stable(p)
        if t==31:
            # La franja de la izquierda ya es el menú de producción, no negro ni un destello.
            check(p,"""(()=>{const im=i.film.menu,w=im.width,h=im.height,src=im.getContext('2d'),c=g.renderer.ctx,scale=g.canvas.width/w;for(let y=2;y<h-2;y+=7)for(let x=2;x<w*.12;x+=7){let a=src.getImageData(x,y,1,1).data,b=c.getImageData(Math.floor((x+.5)*scale),Math.floor((y+.5)*scale),1,1).data;if(a.some((v,i)=>v!==b[i]))return false;}return true})()""")
        if name:shot(p,shots,name)
    wait(p,"phase()==='title'&&ev.finish>0");check(p,"localStorage.getItem('voyager.presentation.v1')==='done' && !i.music.track && !g.saves.hasAny() && document.getElementById('introActions').hidden");stable(p);shot(p,shots,'09-menu');e=p.evaluate('ev');duration=(e['finish']-e['start'])/1000;assert 31.5<duration<32.65,duration
    filmlogo=[x for x in e['logos'] if x[0]=='film'];assert min(x[1] for x in filmlogo)>=24 and any(x[1]<28.1 and .2<x[2]<.92 for x in filmlogo) and any(28.4<x[1]<29.6 and x[2]==1 for x in filmlogo)
    assert e['menus'] and e['ships'] and min(e['menus'])>=30 and e['ships'][0][0]>=30 and all(a[1]<=b[1] for a,b in zip(e['ships'],e['ships'][1:]));assert len(e['said'])==8 and e['said'][-1][0]=='' and 24<=e['said'][-1][1]<24.4,e['said']
    mix=p.evaluate(MIX);assert min(mix['rms'])>.01 and .05<mix['peak']<.94 and mix['tail']==0 and mix['st']>100,mix
    p.reload();bound(p);check(p,"phase()==='title' && oscs===0 && !g.saves.hasAny()");print(f'ES: {duration:.2f} s reales desde la primera pista activa (carga previa excluida); 8 compases, siete cambios de texto y salida sin texto. RMS {min(mix["rms"]):.3f}–{max(mix["rms"]):.3f}, pico {mix["peak"]:.3f}, silencio final {mix["tail"]}. Logo gradual, pasada 30–32 y menú real detrás de la popa.',flush=True);c.close()

def interrupted(b,path,errors,shots):
    c,p=setup(b,path,errors);wait(p,"phase()==='choose'");native(p,'en').click();wait(p,'i.t>.47',15000);p.reload();bound(p);wait(p,"phase()==='ready' && !!i.F");check(p,"i.t===0 && oscs===0 && !i.music.track && g.i18n.language==='en' && localStorage.getItem('voyager.presentation.v1')==='pending:en'");shot(p,shots,'10-begin')
    native(p,'begin').focus();p.keyboard.down('Enter');wait(p,"phase()==='film' && i.t>.20 && !!i.music.track",15000);p.wait_for_timeout(1060);p.keyboard.up('Enter');check(p,"phase()==='film'&&i.t<2.6&&!i.hold&&i.spoken==='Welcome, traveler'");stable(p)
    # El evento de visibilidad corta incluso sin otro RAF. No hay captura de tiempo persistida.
    stop=p.evaluate('changeVis(true);i.t');p.wait_for_timeout(680);check(p,f'i.t==={stop} && !i.visible&&!i.music.track');p.evaluate('changeVis(false)');wait(p,'!!i.music.track');check(p,f'Math.abs(i.music.track.from-{stop})<.14');
    native(p,'sound').click();wait(p,'g.audio.muted && !i.music.track');t=p.evaluate('i.t');p.wait_for_timeout(165);check(p,f'i.t>{t}');native(p,'sound').click();wait(p,'!!i.music.track');
    # Mantener fuera de la tecla o soltar a los 0,86 s nunca vale como salto.
    r=native(p,'skip').bounding_box();x,y=r['x']+r['width']/2,r['y']+r['height']/2;p.mouse.move(x,y);p.mouse.down();wait(p,'i.hold>.27');p.mouse.move(10,7);p.wait_for_timeout(810);p.mouse.up();check(p,"phase()==='film'&&!i.hold");
    p.mouse.move(x,y);p.mouse.down();wait(p,'i.hold>.84');check(p,"i.hold<1 && phase()==='film'");p.mouse.up();wait(p,'!i.hold');p.mouse.down();wait(p,"phase()==='title'",2400);p.mouse.up();stable(p);p.reload();bound(p);check(p,"phase()==='title'&&g.i18n.language==='en'");print('EN: cierre a medias → Begin a 0:00 → misma pista tras ocultar/mostrar y silenciar. Arrastrar fuera y 0,84 s no saltan; mantener 1 s sí. No se repite al abrir.',flush=True);c.close()

def veterans(b,path,errors,shots):
    for saved in [False,True]:
        rec=json.loads((ROOT/'test/fixtures/pradera/visita.json').read_text())['save'];slots=json.dumps([None,rec,None],ensure_ascii=False,separators=(',',':'));d={SLOT:slots} if saved else {LANG:'en'};c,p=setup(b,path,errors,boot_store(d));check(p,"phase()==='title' && !i.music.track && oscs===0");wait(p,'g.title.rects.length>0 && g.title.rects.length===g.title.options().length');assert p.evaluate('g.saves.hasAny()')==saved
        if saved:
            check(p,"!localStorage.getItem('voyager-language') && g.title.options()[0].id==='play'");menu_click(p,'lang');wait(p,"g.i18n.language==='en'")
        menu_click(p,'credits');wait(p,"g.title.mode==='credits'&&!!g.title.creditsRects.replay");assert not p.evaluate("g.title.options().some(o=>o.id==='replay')");
        if not saved:
            p.keyboard.press('ArrowDown');wait(p,'g.title.creditsFocus===1');shot(p,shots,'11-credits')
            p.evaluate("window.seen=[];const el=document.querySelector('#introCaption');new MutationObserver(()=>seen.push(el.textContent)).observe(el,{childList:true,characterData:true,subtree:true});void 0");p.keyboard.press('Enter')
        else:p.mouse.click(*p.evaluate('pos(g.title.creditsRects.replay)'))
        wait(p,"phase()==='film' && i.repeating && i.t>.1",15000);check(p,"i.spoken==='Welcome,'&&document.querySelector('#contactLink').style.display==='none'")
        if not saved:
            # Registrar cambios en el navegador: no confundir una captura lenta del arnés con un cambio de idioma.
            if shots:
                wait(p,"i.spoken==='discover!' && i.t>21.65",27000);shot(p,shots,'14-discover')
            wait(p,"phase()==='title'",39000);said=p.evaluate('seen.filter((v,k,a)=>k===0||v!==a[k-1])');assert said==['Welcome,','Welcome, traveler','The most amazing journey of your life begins here:','explore','fight','build','discover!',''],said
        else:
            # Abandonar una repetición no crea una primera proyección pendiente.
            p.reload();bound(p);check(p,"phase()==='title' && !localStorage.getItem('voyager.presentation.v1')");menu_click(p,'credits');wait(p,"g.title.mode==='credits'&&!!g.title.creditsRects.replay");p.mouse.click(*p.evaluate('pos(g.title.creditsRects.replay)'));wait(p,"phase()==='film' && i.t>.12",15000);held(p)
        stable(p)
        assert p.evaluate('k=>localStorage.getItem(k)',SLOT)==(slots if saved else None);check(p,"!localStorage.getItem('voyager.presentation.v1') && g.title.mode==='root'");p.reload();bound(p);check(p,"phase()==='title'");c.close()
    print('Perfil con idioma antiguo y perfil sólo con ranura real: ambos al menú. Créditos por flechas y por clic, idioma actual, regreso al menú raíz, ranura idéntica byte a byte.',flush=True)

def pad(b,path,errors):
    c,p=setup(b,path,errors,PAD);wait(p,"phase()==='choose'");p.evaluate('btn(15,1)');wait(p,'i.index===1');p.evaluate('btn(15,0);btn(0,1)');wait(p,"phase()==='film'");wait(p,"!!i.music.track && i.t>.2",15000);p.wait_for_timeout(1140);check(p,"i.spoken==='Welcome, traveler'&&!i.hold");p.evaluate('btn(0,0);btn(1,1)');wait(p,'i.hold>.67');p.evaluate('btn(1,0)');wait(p,'!i.hold');p.evaluate('btn(1,1)');wait(p,"phase()==='title'",2500);p.evaluate('btn(1,0)');stable(p);print('Mando estándar emulado sin tocar: cruceta, A sostenida no salta, B corto cancela y B un segundo termina.',flush=True);c.close()

def mobile(b,path,errors,shots):
    c,p=setup(b,path,errors,size=(480,255),touch=True);wait(p,"phase()==='choose'&&i.F?.keys.length===2");check(p,"""[...document.querySelectorAll('#introActions button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b})""");shot(p,shots,'12-cabina-480');native(p,'es').tap();wait(p,"phase()==='film' && i.t>.7 && !!i.music.track",15000);p.set_viewport_size({'width':375,'height':589});wait(p,"!g.worldVisible && !i.visible && getComputedStyle(document.querySelector('#rotate')).display!=='none'");t=p.evaluate('i.t');p.wait_for_timeout(780);check(p,f'i.t==={t}&&!i.music.track');p.set_viewport_size({'width':667,'height':297});wait(p,"g.worldVisible && i.visible && !!i.music.track && !document.querySelector('#introActions').hidden");check(p,f'Math.abs(i.music.track.from-{t})<.18');wait(p,'i.t>4.3');check(p,"i.spoken==='Aquí comienza el viaje más asombroso de tu vida:'");shot(p,shots,'13-juncos-667');
    # El toque corto es nativo; en WebKit el contacto sostenido se emite sobre el mismo botón DOM.
    native(p,'skip').tap();check(p,"phase()==='film'");e='t=>{const b=document.querySelector(\'[data-intro="skip"]\'),r=b.getBoundingClientRect();b.dispatchEvent(new PointerEvent(t,{pointerType:"touch",pointerId:17,isPrimary:true,button:0,buttons:t==="pointerdown"?1:0,clientX:r.x+10,clientY:r.y+10,bubbles:true}));}'
    p.evaluate(e,'pointerdown');wait(p,'i.hold>.32');p.evaluate(e,'pointercancel');p.wait_for_timeout(800);check(p,"phase()==='film'&&!i.hold");p.evaluate(e,'pointerdown');wait(p,"phase()==='title'",2400);stable(p);p.reload();bound(p);check(p,"phase()==='title'");print('WebKit táctil: botones completos a 480×255. Giro 375×589 pausa imagen y audio; 667×297 reanuda en el mismo pulso. Cancelar toque no consume el salto.',flush=True);c.close()

def denied(b,path,errors):
    c,p=setup(b,path,errors,"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('bloqueado','SecurityError')}});window.AudioContext=undefined;window.webkitAudioContext=undefined;");wait(p,"phase()==='choose'");p.keyboard.press('Enter');wait(p,"phase()==='film'&&i.t>.11");check(p,'!i.music.track && !g.audio.context');held(p);stable(p);wait(p,'g.title.rects.length>0');menu_click(p,'new');wait(p,"phase()==='play'&&!!g.play.player");print('Sin almacenamiento ni Web Audio: la película usa tiempo monótono, el salto funciona y Nueva partida abre EVA.',flush=True);c.close()

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--shots',type=Path);a.add_argument('--suite',choices=['todo','pelicula','rutas','movil'],default='todo');opt=a.parse_args();errors=[]
    if opt.shots:opt.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as temp,sync_playwright() as pw:
        d=Path(temp);manifest=extract_xdc(opt.xdc,d,'/* sin anfitrión */');f=d/'index.html';print('XDC',manifest['version'],flush=True)
        if opt.suite!='movil':
            b=pw.chromium.launch();print('Chromium',b.version,flush=True)
            if opt.suite in ['todo','pelicula']:whole(b,f,errors,opt.shots)
            if opt.suite in ['todo','rutas']:interrupted(b,f,errors,opt.shots);veterans(b,f,errors,opt.shots);pad(b,f,errors);denied(b,f,errors)
            b.close()
        if opt.suite in ['todo','movil']:
            b=pw.webkit.launch();print('WebKit',b.version,flush=True);mobile(b,f,errors,opt.shots);b.close()
    assert not errors,errors;print('0 peticiones HTTP(S) externas, 0 excepciones JavaScript.',flush=True)
if __name__=='__main__':main()
