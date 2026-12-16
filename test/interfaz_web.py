#!/usr/bin/env python3
"""La consola y el visor sobre el HTML extraído del XDC, sin red. --base añade guardado y fotografía A/B sin mover la cámara."""
import argparse, base64, hashlib, io, tempfile, tomllib
from pathlib import Path
from veterano import VETERAN
from edition_order import edition_order
from zipfile import ZipFile
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from equipo_web import CLOCK

ROOT=Path(__file__).resolve().parents[1]
INIT="""()=>{window.g=VOYAGER;window.s=g.play;window.t=g.title;steps(3);g.state.seed=123456789;g.state.planetType='normal';g.i18n.setLanguage('es');window.row=id=>t.rects[t.options().findIndex(o=>o.id===id)];window.opt=id=>t.options().find(o=>o.id===id);window.focusId=()=>t.options()[t.index]?.id;
window.xy=r=>{const box=g.canvas.getBoundingClientRect();return [box.x+(r.x+(r.w||0)/2)*box.width/g.renderer.width,box.y+(r.y+(r.h||0)/2)*box.height/g.renderer.height];};window.until=(fn,max=480)=>{for(let i=0;i<max;i++){if(fn())return;steps(1);}throw Error('No se alcanzó '+fn);};}"""
# Comparamos máscaras de los glifos de producción, no sólo el objeto options(): sin corte, prefijo ni cifra añadida.
INK="""expected=>{let r=row('seed'),k=t.options().findIndex(o=>o.id==='seed'),active=k===t.index;const {U}=__modules['src/game/panel_ink.js'],{drawText,makeCanvas}=__modules['src/game/assets.js'];const a=makeCanvas(r.w,r.h),c=a.getContext('2d'),yy=Math.floor(r.h/2)-4,ink=active?U.black:U.type;drawText(c,expected,24,yy,ink);const A=c.getImageData(0,0,r.w,r.h).data,B=g.renderer.ctx.getImageData(0,0,g.canvas.width,g.canvas.height).data,q=g.canvas.width/g.renderer.width,num=parseInt(ink.slice(1),16);let glyph=0;
 for(let y=0;y<r.h;y++){for(let x=23;x<r.w-5;x++){let j=(Math.floor((r.x+x+.5)*q)+Math.floor((r.y+y+.5)*q)*g.canvas.width)*4,solid=((B[j]<<16)|(B[j+1]<<8)|B[j+2])===num,target=!!A[(y*r.w+x)*4+3];if(target)glyph++;if(solid!==target)throw Error('Texto cortado o añadido en '+x+','+y+' para '+expected);}}return glyph;}"""
BOUNDS="""()=>{const u=s.hud, rs=Object.entries(u.layout).filter(p=>p[1]);for(const k of ['toolRect','bagRect','packButton','hintRect'])if(u[k])rs.push([k,u[k]]);u.noticeRects.forEach((r,i)=>rs.push(['aviso'+i,r]));if(g.touch.active&&g.touch.enabled&&!g.controls.usingPad){for(const id of g.touch.botonesActivos()){const b=g.touch.buttons[id];rs.push([id,{x:b.x-b.r,y:b.y-b.r,w:b.r*2,h:b.r*2}]);}const b=g.touch.stickBase;rs.push(['stick',{x:b.x-32,y:b.y-32,w:65,h:65}]);}for(let i=0;i<rs.length;i++){const [n,a]=rs[i];if(a.x<0||a.y<0||a.x+a.w>u.w||a.y+a.h>u.h)throw Error(n+' fuera');for(const [m,b] of rs.slice(i+1))if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h)throw Error('Solapamiento '+n+' / '+m+' en '+u.w+'×'+u.h+': '+JSON.stringify([a,b]));}return rs.length;}"""

class Bench:
    def __init__(self,b,path,w,h,mob,log,virtual=None):
        self.ctx=b.new_context(offline=True,viewport={'width':w,'height':h},has_touch=mob,is_mobile=mob,device_scale_factor=1)
        self.ctx.add_init_script(VETERAN+CLOCK)
        allowed={};url=path.as_uri()
        if virtual is not None:
            # Un origen estable en el navegador, materializado enteramente en memoria.
            # Ni tráfico externo ni manipulación del contenido de localStorage.
            base='https://visor.voyager.test/';url=base+'juego.html';allowed={url,base+'webxdc.js'}
            def serve(route):
                if route.request.url==url:route.fulfill(content_type='text/html; charset=utf-8',body=virtual[0])
                elif route.request.url in allowed:route.fulfill(content_type='text/javascript',body='/* webxdc opcional */')
                else:route.abort()
            self.ctx.route(base+'**',serve)
        self.ctx.on('request',lambda r:log.append(r.url) if r.url.startswith(('http:','https:')) and r.url not in allowed else None)
        self.p=self.ctx.new_page();self.p.on('pageerror',lambda e:log.append(str(e)));self.p.set_default_timeout(4500);self.p.goto(url);self.run=self.p.evaluate;self.run(INIT)
        self.p.wait_for_function("__modules['src/game/assets.js'].logoReady()",polling=50);self.tick(2);self.mobile=mob;self.cdp=self.ctx.new_cdp_session(self.p) if mob else None
    def tick(self,n=2):self.run('n=>steps(n)',n)
    def key(self,k):self.p.keyboard.down(k);self.tick(1);self.p.keyboard.up(k);self.tick(2)
    def tap(self,expr,fast=False):
        x,y=self.run('xy('+expr+')');
        if not self.mobile:self.p.mouse.click(x,y);self.tick();return
        if fast:self.p.touchscreen.tap(x,y);self.tick();return
        self.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]});self.tick(1)
        self.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});self.tick()
    def title(self,id,fast=False):
        if id in ('continue','load','new') and self.run("t.mode==='root' && !!opt('play')"):
            self.tap("row('play')",fast)
        self.tap("row('"+id+"')",fast)
        if id in ('continue','new') and self.run('!!g.portal?.active'):self.run('until(()=>!g.portal.active,90)')
    def ok(self,expr):assert self.run(expr),expr
    def shot(self,path,name):
        if path:self.p.locator('#game').screenshot(path=str(path/(name+'.png')))
    def close(self):self.ctx.close()

def menu(q,has_save,lang):
    r=q.run;expected={'es':'SEMILLA INDIVIDUAL','en':'SOLO SEED'}[lang];assert r("opt('seed').label")==expected
    assert q.p.get_by_role('button',name=expected,exact=True).count()==1
    rows=r('t.rects'),r('t.options().map(o=>o.id)');rs,ids=rows
    ver=edition_order(r('g.version'));modern=ver>=(0,53,5)
    # 1.6.7 · El historial no está en el juego (changelog.js queda fuera de SOURCES):
    # la portada ya no lleva el botón y la lista moderna es fija.
    assert ids==(['play','crew','seed','lang','settings','controls','credits'] if modern else (['continue'] if has_save else [])+['new','load','seed','lang','settings','controls','changelog','credits'])
    assert bool(r('!!g.saves.resumeRecord()' if modern else 'g.saves.hasAny()'))==has_save
    w,h,foot=r('[g.renderer.width,g.renderer.height,t.layout.foot]');assert all(0<=a['x']<a['x']+a['w']<=w and 0<=a['y']<a['y']+a['h']<=h-foot for a in rs)
    assert all(a['x']==rs[0]['x'] and a['w']==rs[0]['w'] for a in rs) and all(a['y']+a['h']<b['y'] for a,b in zip(rs,rs[1:]));# 1.6.7 · la etiqueta de semilla es corta (9–18 glifos): el umbral se calcula
    # sobre su longitud en vez de usar el 200 fijo que pedía la etiqueta larga anterior.
    assert r(INK,expected)>=len(expected)*12

def title_actions(q,shots):
    r=q.run;r("window.regens=0;const gen=g.newSeed.bind(g);g.newSeed=()=>{regens++;gen()};void 0")
    for _ in range(r("t.options().findIndex(o=>o.id==='seed')")):q.key('ArrowDown')
    q.ok("focusId()==='seed'");menu(q,False,'es');q.shot(shots,'01-consola')
    seed=r('g.state.seed');q.key('ArrowRight');assert r('regens')==1 and r('g.state.seed')!=seed;q.key('Enter');assert r('regens')==2
    q.title('seed');q.ok("regens===3 && JSON.parse(localStorage.getItem('voyager.state.v1')).seed===g.state.seed");q.key('ArrowDown');q.ok("focusId()==='lang'");q.key('Enter');q.ok("g.i18n.language==='en'");q.tick(40);menu(q,False,'en')
    q.title('settings');q.ok("g.settings.page==='home'");q.p.locator('[data-go=graphics]').click();q.p.locator('[data-preset=alto]').click();q.ok("g.graphics.getPreset().id==='alto' && document.querySelector('[data-preset=alto]').getAttribute('aria-pressed')==='true'");q.p.locator('[data-back]').click();q.p.locator('[data-back]').click();q.tick(2)
    for id,mode in [('load','slots'),('controls','controls'),('changelog','changelog'),('credits','credits')]:
        if id=='changelog' and not r("!!opt('changelog')"):continue
        q.title(id);q.ok(f"t.mode==='{mode}' && document.querySelector('#titleActions').hidden");q.key('Escape')
        if id=='load' and r("t.mode==='play'"):q.key('Escape')
        q.ok("t.mode==='root'")
    # Tab llega a botones nativos; Enter no debe producir dos semillas (DOM + canvas).
    q.p.locator('#game').focus();q.p.keyboard.press('Tab');q.ok("document.activeElement.dataset.action===t.options()[0].id");
    for _ in range(r("t.options().findIndex(o=>o.id==='seed')")):q.p.keyboard.press('ArrowDown')
    q.ok("focusId()==='seed' && document.activeElement.dataset.action==='seed'");n=r('regens');q.p.keyboard.press('Enter');q.tick(3);assert r('regens')==n+1
    q.title('lang');q.ok("g.i18n.language==='es'");q.title('new');r('until(()=>g.engine.scene===s,70)');q.tick(30);q.ok("g.engine.scene===s && document.querySelector('#titleActions').hidden");r("s.inventario.add('crystal',7);s.bodega.add('stone',21);s.saveToSlot(0);void 0");old=r('g.state.seed');q.key('Escape');q.tap("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='menu')]");r('until(()=>g.engine.scene===t,70)');q.ok('g.engine.scene===t');menu(q,True,'es');q.title('seed');assert old!=r('g.state.seed');q.title('continue');r('until(()=>g.engine.scene===s,70)');q.ok("s.inventario.count('crystal')===7 && s.bodega.count('stone')===21");assert old==r('g.state.seed')
    # También al cambiar el marco con una partida ya abierta: HU, selector y puntero se vuelven a anclar.
    q.p.set_viewport_size({'width':480,'height':255});r('g.applySize();steps(2)');q.ok('s.hud.w===320 && s.hud.h===170 && s.hud.w===g.renderer.width');assert r(BOUNDS)>6
    q.tap('s.hud.packButton');q.ok('s.invOpen');q.key('Escape');q.ok('!s.invOpen');print('Menú y píxeles de la etiqueta ES/EN; ratón, flechas, Enter, Tab, calidad, cuatro submenús, cambio de marco y Continuar: OK.',flush=True)

GARDEN="""()=>{g.state.seed=123456789;g.state.planetType='normal';g.startGame();s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='planeta'&&b.type==='garden'),false);g.i18n.setLanguage('es');s.inventario.add('stone',18);s.inventario.add('wood',3);steps(90);s.hora=10+52/60;s.hud.toasts.length=0;g.engine.scene.render(g.renderer);}"""
WORLD="""()=>{const a=document.createElement('canvas');a.width=g.renderer.worldW;a.height=g.renderer.worldH;const c=a.getContext('2d');c.imageSmoothingEnabled=false;s.renderScene(c,a.width,a.height);return a.toDataURL().split(',')[1];}"""
def pair(b,path,old,shots,log,ground_layer=False):
    # Mismo lienzo, entrada, cámara, hora, pose y mochila en ambos XDC; ninguna captura recibe retoques.
    q=Bench(b,path,844,390,True,log);r=q.run;q.title('new');r(GARDEN);q.tap('s.hud.toolRect');q.ok("s.sia.mode==='fuego'");q.shot(shots,'02-eva-anterior' if old else '02-eva');
    state=r('[s.cuerpo.id,s.planet.seed,s.cam.x,s.cam.y,s.player.x,s.player.y,s.ship.x,s.ship.y,s.sia.save(),s.hora,s.time,s.inventario.toJSON(),g.renderer.width,g.renderer.height]');im=Image.open(io.BytesIO(base64.b64decode(r(WORLD)))).convert('RGB');frame=Image.open(io.BytesIO(q.p.locator('#game').screenshot())).convert('RGB');bare=None
    if ground_layer:
        # Una familia de ARCORN-785 asoma por la izquierda. Componer otra vez el mismo
        # fotograma SIN dibujar esa única especie, sin dar otro paso ni ocultar velarias,
        # rocas, robots o HUD. Así también se comprueba el fondo DETRÁS de los animales.
        r("window.layerTest=(s.fauna?.groups||[]).flatMap(g=>g.herd.map(a=>[a,a.hidden]));for(const [a] of layerTest)a.hidden=true;s.render(g.renderer)")
        clean=Image.open(io.BytesIO(base64.b64decode(r(WORLD)))).convert('RGB');overlay=Image.open(io.BytesIO(q.p.locator('#game').screenshot())).convert('RGB');bare=(clean,overlay)
        r('for(const [a,h] of layerTest)a.hidden=h;s.render(g.renderer)')
    q.close();return state,im,frame,bare

def handset(q,shots,full):
    r=q.run;menu(q,False,'es');seed=r('g.state.seed');q.title('seed',True);assert r('g.state.seed')!=seed;q.tick(42);menu(q,False,'es');q.title('new',True);r(GARDEN);q.ok('g.touch.active && g.touchDetected');assert r(BOUNDS)>8
    # Los toques completos entre dos pasos se consumen una vez. Cancelación del sistema no equivale a pulsar.
    q.tap('s.hud.toolRect',True);q.ok("s.sia.mode==='fuego'");q.tap('g.touch.buttons.M',True);q.ok('s.invOpen && !g.touch.active');q.key('Escape');q.tap('g.touch.buttons.P',True);q.ok('s.paused');q.tap("s.pauseRects[0]",True);q.ok('!s.paused');q.tick(3)
    r("for(const id of __modules['src/game/inventory.js'].ITEM_IDS)s.inventario.add(id,8);s.hud.toast('ALONDRA / VT-02');s.hud.toast('PUESTO SELENE DESCUBIERTO');steps(2)");assert r(BOUNDS)>8
    q.tap('g.touch.buttons.B');q.run("until(()=>s.ship.phase==='ready',650)");q.ok('!s.hud.toolRect');assert r(BOUNDS)>8
    q.tap('g.touch.buttons.A');q.run("until(()=>s.ship.phase==='flight' && !!s.radar.reading,550)");assert r(BOUNDS)>8
    if full:q.shot(shots,'03-radar')
    # En órbita vuelve la tecla S; justo debajo de ella siguen el recuento del saco y el aviso.
    r("s.ship.arrive(s.player);steps(3)");q.ok('g.touch.mapaVisible');assert r(BOUNDS)>9;q.tap('g.touch.buttons.S',True);q.ok('s.mapaAbierto');q.key('Escape');q.ok('!s.mapaAbierto')
    r('s.saveToSlot(1);g.goToTitle();steps(3)');q.title('lang',True);q.tick(40);menu(q,True,'en');q.title('lang',True);q.tick(40);menu(q,True,'es')
    if not full:q.shot(shots,'04-menu-minimo')
    x,y=r("xy(row('seed'))");seed=r('g.state.seed');r("window.cancelSeen=false;g.canvas.addEventListener('pointercancel',()=>{cancelSeen=true},{once:true})")
    q.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]});q.cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]})
    # El compositor puede entregar pointercancel DESPUÉS del acuse de CDP. Sólo avanzar
    # el reloj de la simulación cuando el gesto cancelado realmente haya llegado al DOM.
    q.p.wait_for_function('window.cancelSeen',polling=20);q.ok('!g.touch.tap.fresh && !g.touch.tap.down');q.tick(3);assert r('g.state.seed')==seed
    print('Apaisado',r('[g.renderer.width,g.renderer.height]'),'con/sin partida, presión rápida, HUD, mochila completa, pausa, cabina, radar y mapa sin solapes: OK.',flush=True)

def gamepad(q):
    r=q.run;r("window.pad={id:'QA',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});steps(3);window.btn=k=>{pad.buttons[k]={value:1,pressed:true};steps(2);pad.buttons[k]={value:0,pressed:false};steps(2);};void 0");r("for(let i=t.options().findIndex(o=>o.id==='seed');i>0;i--)btn(13)");q.ok("focusId()==='seed' && g.controls.usingPad");seed=r('g.state.seed');r('btn(0)');assert r('g.state.seed')!=seed;seed=r('g.state.seed');r('btn(14)');assert r('g.state.seed')!=seed;r("while(t.index>0)btn(12);btn(0);if(t.mode==='play')btn(0);steps(100);btn(6)");q.ok("g.engine.scene===s && s.sia.mode==='fuego' && g.controls.usingPad && !s.hud.packButton");r('btn(9)');q.ok('s.paused');r('btn(1)');q.ok('!s.paused');print('Mando estándar emulado: foco, regeneración, confirmación, selector LT y pausa: OK.',flush=True)

def migrate(b,old,new,root,log):
    virtual=[old.read_bytes()];q=Bench(b,old,960,540,False,log,virtual);r=q.run;antes=r('g.version')
    r("g.startGame();s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='planeta' && b.type==='scorched'),false);for(let i=0;i<8;i++)s.post.hit();s.sia.mode='fuego';s.sia.heat=8;s.sia.lock=1.25;s.inventario.load({slots:[null,'wood:33',null,'crystal:4']});s.inventario.favorite(3);s.bodega.slots[29]={id:'stone',n:47,fav:true};s.saveToSlot(0);void 0")
    sig="[s.cuerpo.id,s.planet.seed,s.sistema.seed,s.player.x,s.player.y,s.ship.fuel,s.post.save().off,s.post.hp,s.sia.save(),s.inventario.toJSON(),s.bodega.toJSON()]"
    a=r(sig);r('g.startGame();s.inventario.add("seeds",3);s.saveToSlot(1);void 0')
    key,saved=r('[g.saves.key,localStorage.getItem(g.saves.key)]');assert saved and r('g.saves.get(0)&&!!g.saves.get(1)')
    # Recargar la MISMA URL, sin un salto intermedio a about:blank (file:// no
    # garantiza compartir almacenamiento entre orígenes opacos de Chromium).
    virtual[0]=new.read_bytes();q.p.reload();r(INIT);assert r('k=>localStorage.getItem(k)',key)==saved and r('g.saves.get(0)&&!!g.saves.get(1)'), 'Las dos ranuras no llegaron al nuevo documento'
    r('g.startGame(g.saves.get(0));void 0');old_state=r(sig);assert a==old_state,[(i,x,y) for i,(x,y) in enumerate(zip(a,old_state)) if x!=y];r('g.startGame(g.saves.get(1));void 0');q.ok("s.sia.mode==='broca' && s.sia.heat===0 && s.inventario.count('seeds')===3 && s.bodega.total()===0");despues=r('g.version');q.close();print(f'Misma URL de prueba: {antes} → {despues} conserva dos ranuras, calor, sonda y carga sin mezclarlos.',flush=True)

def main():
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');cli.add_argument('--base',type=Path);cli.add_argument('--shots',type=Path);cli.add_argument('--hud',choices=('igual','distinto'),help='Resultado esperado con --base (por omisión: distinto al cruzar la 0.28, igual desde la 0.28).');o=cli.parse_args()
    if o.shots:o.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        root=Path(d);(root/'webxdc.js').write_text('/* puente opcional del anfitrión */');b=pw.chromium.launch();log=[]
        def opened(xdc,name):
            with ZipFile(xdc) as z:
                assert z.testzip() is None and set(z.namelist())=={'index.html','icon.png','manifest.toml'};p=root/name;p.write_bytes(z.read('index.html'));return p,tomllib.loads(z.read('manifest.toml').decode())['version']
        path,version=opened(o.xdc,'actual.html');q=Bench(b,path,1440,810,False,log);q.ok("g.version==='"+version+"'");title_actions(q,o.shots);q.close()
        for w,h in [(844,390),(480,255)]:
            q=Bench(b,path,w,h,True,log);handset(q,o.shots,w==844);q.close()
        q=Bench(b,path,960,540,False,log);gamepad(q);q.close()
        old,ov=opened(o.base,'anterior.html') if o.base else (None,None)
        sem=edition_order;ground=bool(o.base and (0,38,0)<=sem(ov)<(0,41,0)<=sem(version))
        a,im,frame,clean=pair(b,path,False,o.shots,log,ground)
        if o.base:
            q=Bench(b,old,1440,810,False,log)
            q.key('ArrowDown');q.key('ArrowDown');q.shot(o.shots,'01-consola-anterior');q.close()
            aa,ii,ff,bare=pair(b,old,True,o.shots,log,ground)
            assert a==aa,'Cambió la simulación del jugador, la cámara o la mochila'
            if ground:
                changed=ImageChops.difference(im,ii).getbbox()
                im,frame=clean;ii,ff=bare
                print('Trípodes en el fotograma original: diferencia RGB',changed,'. Se comparan todas las capas restantes, píxel a píxel.')
            assert not ImageChops.difference(im,ii).getbbox(),'Cambió el mundo sin HUD fuera de las capas previstas' 
            diff=ImageChops.difference(ff,frame);sem=edition_order
            expected=o.hud or ('distinto' if sem(ov)<(0,28,0)<=sem(version) else 'igual')
            if expected=='igual':
                assert diff.getbbox() is None,'Cambió el HUD en una actualización sin cambios de visor'
            else:
                assert diff.getbbox(),'HUD no cambió';w,h=frame.size
                assert not diff.crop((int(w*.25),int(h*.37),int(w*.76),int(h*.65))).getbbox(),'Cambió la ventana central de EVA'
            migrate(b,old,path,root,log)
            print(f'A/B {ov} → {version}: mundo sin interfaz {"sin trípodes " if ground else ""}idéntico, HUD {expected}. Huella RGB:',hashlib.sha256(im.tobytes()).hexdigest())
        assert not log,log;print('XDC',version,'Chromium',b.version,'sin red ni excepciones JavaScript.');b.close()
if __name__=='__main__':main()
