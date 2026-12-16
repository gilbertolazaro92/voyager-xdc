#!/usr/bin/env python3
"""Cruza el portal del XDC sin red. Prueba los píxeles de las dos escenas, el reloj de juego,
los gestos retenidos, las ranuras y el clic que llega a Web Audio. --video guarda un recorrido
adicional, a velocidad real y con el audio que sale de General, sin normalizar ni usar micrófono.
"""
import argparse
import base64
import tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from equipo_web import CLOCK
from veterano import VETERAN

INIT = '''()=>{
 const g=window.g=VOYAGER,s=window.s=g.play,a=window.a=g.audio,P=window.P=g.portal;
 window.xy=q=>{const b=g.canvas.getBoundingClientRect();return [b.x+(q.x+(q.w||0)/2)*b.width/g.renderer.width,b.y+(q.y+(q.h||0)/2)*b.height/g.renderer.height]};
 window.actor=()=>JSON.stringify([s.time,s.hora,s.cuerpo.id,s.player.x,s.player.y,s.player.jetFuel,s.ship.x,s.ship.y,s.ship.fuel,s.clima?.t,s.ship.phase,s.reactor.charge]);
 window.menuPixels=()=>{const img=document.createElement('canvas');img.width=g.renderer.width;img.height=g.renderer.height;const ctx=img.getContext('2d',{alpha:false});ctx.imageSmoothingEnabled=false;ctx.drawImage(g.canvas,0,0,img.width,img.height);return img.toDataURL()};
 window.writes=[];const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith(g.saves.key))writes.push(k);return write.call(this,k,v)};
 window.notes=[];const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){
   const result=start.apply(this,args);if(this.buffer===a.cache.get('portalLatch')){
     const v=[...a.voices].find(v=>v.src===this);notes.push([v?.family,this.loop,this.buffer.duration]);}return result;};
 g.state.seed=123456789;
}'''
# Leer la salida empacada: las muestras interiores/exteriores han de coincidir con las vistas reales.
MASK = '''()=>{
 const dst=g.canvas,imgs=[dst,P.outside,P.inside],data=imgs.map(im=>im.getContext('2d').getImageData(0,0,im.width,im.height).data);
 const sample=(k,x,y)=>{const im=imgs[k],i=4*(Math.floor(y*im.height)*im.width+Math.floor(x*im.width));return data[k][i]+256*data[k][i+1]+65536*data[k][i+2]};
 const w=g.renderer.width,h=g.renderer.height,t=P.inward?P.elapsed/P.duration:1-P.elapsed/P.duration;
 const r=__modules['src/game/portal_art.js'].portalGeometry(w,h,t).r;
 const ok=[0,0],bad=[0,0];for(let j=0;j<35;j++)for(let i=0;i<61;i++){
   // Probar centros de píxeles lógicos, lejos del canto suavizado. No puntúan colores comunes a ambas vistas.
   const x=(Math.floor((i+.5)/61*w)+.5)/w,y=(Math.floor((j+.5)/35*h)+.5)/h,dy=(y-.5)*h;
   const d=Math.max(2*dy,Math.sqrt(3)*Math.abs((x-.5)*w)-dy);
   const region=d>r+5?0:d<r*.77-5?1:-1;if(region<0||sample(1,x,y)===sample(2,x,y))continue;
   (sample(0,x,y)===sample(region+1,x,y)?ok:bad)[region]++;
 }return {ok,bad};
}'''

def setup(browser, f, errors, *, mobile=True, reduced=False, clock=True, stored_motion=None):
    c=browser.new_context(offline=True, viewport={'width':820 if mobile else 960,'height':390 if mobile else 540},
                          is_mobile=mobile,has_touch=mobile,reduced_motion='reduce' if reduced else 'no-preference')
    pref="" if stored_motion is None else ("localStorage.setItem('voyager.graphics',JSON.stringify({portalMotion:'"+stored_motion+"'}));")
    c.add_init_script(VETERAN+pref+(CLOCK if clock else ''))
    c.on('request',lambda req: errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
    p=c.new_page();p.on('pageerror',lambda e: errors.append(str(e)));p.goto(f.as_uri());p.evaluate(INIT)
    if clock:p.evaluate('steps(3)')
    p.wait_for_function("__modules['src/game/assets.js'].logoReady()",polling=25)
    if clock:p.evaluate('steps(8)')
    return c,p

PLAY_IDS = ("new", "continue", "load", "export", "import")
def title(id):
    # 1.6.7 · El menú tiene dos páginas: la raíz (jugar solo, tripulación, semilla…)
    # y la de partidas (nueva, continuar, cargar, exportar, importar). Cambiar de
    # página hay que hacerlo con menuPage: poner el modo a mano deja los rectángulos
    # de la página anterior y el clic cae en otra tecla. Sin este salto, la tecla
    # buscada queda en -1 y `rects[-1]` es undefined: el fallo salía como TypeError.
    where = "play" if id in PLAY_IDS else "root"
    focus = "play" if where == "play" else "play"
    return ("(()=>{const t=g.title;"
            f"if(!t.options().some(o=>o.id==='{id}') && t.mode!=='{where}'){{"
            f"t.menuPage('{where}','{focus}');steps(3);}}"
            f"return t.rects[t.options().findIndex(o=>o.id==='{id}')]}})()")
def pause(id):return f"s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='{id}')]"

def route(browser,f,errors,shots):
    c,p=setup(browser,f,errors);r=p.evaluate
    def tick(n):r('n=>steps(n)',n)
    def hit(expr):p.touchscreen.tap(*r('xy('+expr+')'));tick(1)
    def key(k):p.keyboard.down(k);tick(1);p.keyboard.up(k);tick(1)
    def pic(stem):
        if shots:
            shots.mkdir(parents=True,exist_ok=True);p.locator('#game').screenshot(path=str(shots/(stem+'.png')))
    def verify(inward, audible=True, interrupt=False, shot=None):
        assert r('P.active && !document.hidden && g.worldVisible && !a.world && !g.touch.active && document.querySelector("#titleActions").hidden')
        assert r('[P.inward,P.duration,P.elapsed]')==[inward,1,0]
        old_actor=r('actor()');old_clicks=r('notes.length');old_writes=r('writes.length')
        tick(24 if inward else 36)
        mask=r(MASK);assert min(mask['ok'])>40 and max(mask['bad'])<=2,mask
        assert r('notes.length')==old_clicks+int(audible and not inward)
        if shot:pic(shot)
        if interrupt:
            # Girar el chat a vertical a medio cruce, después volver a la misma apertura.
            pos=r('P.elapsed');p.set_viewport_size({'width':390,'height':820});r('g.resizeForViewport()');tick(45)
            assert r('!g.worldVisible && P.active') and r('P.elapsed')==pos
            p.set_viewport_size({'width':820,'height':390});r('g.resizeForViewport()');assert r('g.worldVisible')
            r("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));steps(37)");assert r('P.active && !a.visible') and r('P.elapsed')==pos
            r("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");assert r('g.worldVisible')
            p.keyboard.down('ArrowUp');p.keyboard.down('=');p.mouse.down();p.touchscreen.tap(*r('xy(g.touch.buttons.P)'))
            r("window.pad={id:'Portal',mapping:'standard',index:0,connected:true,axes:[0,-1],buttons:Array.from({length:17},(_,i)=>({value:+(i===0||i===7),pressed:i===0||i===7}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});void 0")
        tick(35 if inward else 23)
        assert r('P.active && !a.world') and r('actor()')==old_actor
        assert r('notes.length')==old_clicks+int(audible),r('notes');assert r('writes.length')==old_writes
        tick(1);assert r('!P.active && !g.engine.covered && !P.inside && !P.outside')
        assert r('g.engine.scene===s')==inward and r('g.touch.active')==inward and r('actor()')==old_actor
        if interrupt:
            tick(46);assert r('g.zoom===1 && !s.paused && s.ship.free && s.player.jetFuel===100 && !s.player.power && !a.jetRun && !s.sia.heat && !s.minando')
            p.keyboard.up('=');p.keyboard.up('ArrowUp');p.mouse.up();r('pad.axes[1]=0;for(const b of pad.buttons){b.pressed=false;b.value=0};steps(2)')
        print(('Apertura' if inward else 'Cierre')+': 60 pasos, mundo inmóvil, píxeles exterior/interior '+str(mask['ok'])+', clics '+str(int(audible))+'.',flush=True)

    hit(title('new'));verify(True,interrupt=True,shot='01-apertura');tick(2)
    # La pausa normal y un espacio vacío no disparan la transición. Preparar una ranura real distinta de P0.
    key('Escape');assert r('s.paused && !P.active');hit(pause('resume'));tick(2);assert r('!s.paused && !P.active')
    r("s.cargarCuerpo(s.sistema.porId[s.sistema.seleneId],true);s.ship.fuel=43;s.inventario.add('crystal',3);s.saveToSlot(1);window.luna=s.cuerpo.id;s.cargarCuerpo(s.sistema.porId[s.sistema.inicio],false);steps(4)")
    manual=r('localStorage.getItem(g.saves.key)');assert r('!g.saves.cross && s.cuerpo.id!==luna')
    key('Escape');hit(pause('load'));hit('s.slotRects[0]');assert r('s.paused && s.pauseMode==="load" && !P.active')
    panel=r('menuPixels()');r('a.setLevel("ui",0)');hit('s.slotRects[1]');assert r('P.outside.toDataURL()')==panel,'El exterior no es el selector de pausa';verify(True,False,shot='03-desde-pausa')
    assert r('s.cuerpo.id===luna && s.ship.inOrbit && s.inventario.count("crystal")===3 && s.ship.fuel===43')
    assert r('localStorage.getItem(g.saves.key)')==manual
    r('a.setLevel("ui",100)');key('Escape');hit(pause('menu'));verify(False,shot='02-cierre');assert r('!document.querySelector("#titleActions").hidden')
    hit(title('load'));hit('g.title.slotRects[0]');assert r('g.title.mode==="slots" && !P.active')
    r('a.setLevel("master",0)');hit('g.title.slotRects[1]');verify(True,False);assert r('s.cuerpo.id===luna && s.ship.inOrbit')
    r('a.setLevel("master",100)');key('Escape');hit(pause('menu'));verify(False)
    hit(title('continue'));verify(True);assert r('s.cuerpo.id===luna && s.inventario.count("crystal")===3 && s.ship.fuel===43')
    assert r('localStorage.getItem(g.saves.key)')==manual and r('!g.saves.cross && notes.every(v=>v[0]==="ui" && !v[1] && v[2]<.065)')
    c.close();print('Nueva, Continuar, ranura de portada y de pausa. Sin crear ni reescribir ranuras al cruzar.',flush=True)

def reduced(browser,f,errors):
    c,p=setup(browser,f,errors,reduced=True,mobile=False,stored_motion="system");r=p.evaluate
    p.keyboard.down('Enter');r('steps(1)');p.keyboard.up('Enter');assert r('P.active && P.reduced && P.duration===.15')
    r('steps(8)');assert r('P.active && !a.world && !s.time');r('steps(1)');assert r('g.engine.scene===s && !s.time && !P.active')
    r('a.toggleMute()');p.keyboard.down('Escape');r('steps(1)');p.keyboard.up('Escape');r('steps(2)')
    count=r('notes.length');p.mouse.click(*r('xy('+pause('menu')+')'));r('steps(1)');assert r('P.active && !P.inward && P.reduced');r('steps(9)');assert r('g.engine.scene===g.title && !P.active && a.muted') and r('notes.length')==count
    c.close();print('Movimiento reducido del sistema: paso breve sin zoom. Teclado, sin entrada residual.',flush=True)

RECORD = '''()=>{const c=a.context,stream=g.canvas.captureStream(30),sound=c.createMediaStreamDestination();
 a.finalOutput().connect(sound);stream.addTrack(sound.stream.getAudioTracks()[0]);
 const type=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
 const rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2200000}),chunks=[];
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 window.endClip=()=>new Promise(resolve=>{rec.onstop=async()=>{a.finalOutput().disconnect(sound);stream.getTracks().forEach(t=>t.stop());
   const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));resolve(btoa(s));};rec.stop();});rec.start();
}'''

def clip(browser,f,errors,path):
    c,p=setup(browser,f,errors,mobile=False,clock=False);r=p.evaluate
    p.keyboard.press('Shift');p.wait_for_function("a.context?.state==='running' && g.title.rects.length");r(RECORD);p.wait_for_timeout(420)
    p.mouse.click(*r('xy('+title('new')+')'));p.wait_for_function('P.active');p.wait_for_function('g.engine.scene===s && s.player.onGround');p.wait_for_timeout(550)
    p.keyboard.press('Escape');p.wait_for_function('s.paused && s.pauseRects.length===s.pauseOptions().length');p.wait_for_timeout(330)
    p.mouse.click(*r('xy('+pause('menu')+')'));p.wait_for_function('P.active');p.wait_for_function('g.engine.scene===g.title');p.wait_for_timeout(520)
    raw=base64.b64decode(r('endClip()'));assert raw.startswith(b'\x1aE\xdf\xa3') and r('notes.length')==2
    path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw);c.close();print('Vídeo del lienzo y salida estéreo de General:',len(raw),'bytes.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);ap.add_argument('--video',type=Path)
    opts=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as tmp,ZipFile(opts.xdc) as z,sync_playwright() as pw:
        assert z.testzip() is None;f=Path(tmp)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').touch()
        for engine in [pw.chromium,pw.webkit]:
            b=engine.launch();print(engine.name,b.version,flush=True);route(b,f,errors,opts.shots if engine==pw.chromium else None);reduced(b,f,errors)
            if engine==pw.chromium and opts.video:clip(b,f,errors,opts.video)
            b.close()
    assert not errors,errors;print('Sin red ni excepciones JS. Pruebas de navegador; no un Delta Chat físico.',flush=True)
if __name__=='__main__':main()
