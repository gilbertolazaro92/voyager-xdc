#!/usr/bin/env python3
"""Prueba el XDC compilado en un origen virtual offline, con Chromium y eventos reales. --shots guarda PNG."""
import argparse, tempfile
from pathlib import Path
from veterano import VETERAN
from playwright.sync_api import sync_playwright
from selene_web import mission
from chart_web import chart
from pad_web import play_pad
from xdc_web import DEFAULT_ORIGIN, OfflineSite, extract_xdc

ROOT=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(ROOT))
import make
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--pad-only',action='store_true');parser.add_argument('--mission-only',action='store_true');parser.add_argument('--shots',type=Path);parser.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');args=parser.parse_args()
if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
# Solo en la prueba: reloj virtual conducido por el RAF de Voyager, nunca otro integrador físico.
CLOCK='''(()=>{let queue=[],time=1000;window.requestAnimationFrame=f=>(queue.push(f),queue.length);
window.steps=(n=1)=>{while(n>0){const chunk=Math.min(n,1);time+=chunk*1000/60+.000001;const q=queue;queue=[];if(!q.length)throw Error('RAF detenido');q.forEach(f=>f(time));n-=chunk;}};
window.until=(test,max=2200)=>{for(let i=0;i<max;i+=4){if(test())return i;steps(4);}throw Error('Sin alcanzar '+test+' en '+VOYAGER.play.ship.phase+' y '+VOYAGER.play.ship.altitude);};})();'''
BRIDGE='''window.hostEvents=[];window.webxdc={selfName:'QA',setUpdateListener:async()=>{},sendUpdate:(event)=>{hostEvents.push(event);}};'''

def tick(page,n=1):page.evaluate('n=>steps(n)',n)
def until(page,expr,n=2200): return page.evaluate(f'until(()=>{expr},{n})')
def key(page,k,n=1):page.keyboard.down(k);tick(page,n);page.keyboard.up(k);tick(page,2)
def require(page,expr):assert page.evaluate(expr),expr

def shot(page,name):
    if args.shots:page.locator('#game').screenshot(path=str(args.shots/(name+'.png')),timeout=10000)

def desktop(ctx,url):
    pg=ctx.new_page();pg.goto(url);tick(pg,2);pg.evaluate('''window.g=VOYAGER;window.s=g.play;g.state.seed=123456789;g.state.planetType='normal';''');key(pg,'Enter');
    if pg.evaluate("g.title.mode==='play'"):key(pg,'Enter')
    tick(pg,220);require(pg,"g.engine.scene===s && s.ship.free && s.player.onGround");shot(pg,'01-superficie')
    pg.evaluate('window.x0=s.player.x;window.y0=s.player.y');key(pg,'ArrowLeft',22);require(pg,'s.player.x!==x0');until(pg,'s.player.onGround');tick(pg,15);pg.evaluate('y0=s.player.y');key(pg,'Space');tick(pg,28);require(pg,'s.player.y<y0-6 && !s.player.jetActive');shot(pg,'02-salto');until(pg,'s.player.onGround');pg.keyboard.down('ArrowUp');tick(pg,44);require(pg,'s.player.jetActive && s.player.jetFuel<100');shot(pg,'03-jetpack');pg.keyboard.up('ArrowUp');until(pg,'s.player.onGround');
    key(pg,'e');require(pg,"s.ship.phase==='approach'");key(pg,'e');require(pg,'s.ship.free');key(pg,'e');until(pg,"s.ship.phase==='boarding'");tick(pg,43);shot(pg,'04-pasarela');require(pg,'!s.ship.launch() && !s.ship.exit()');until(pg,"s.ship.phase==='ready'");shot(pg,'05-cabina');key(pg,'Space');until(pg,"s.ship.phase==='lift'");tick(pg,64);shot(pg,'06-despegue');until(pg,"s.ship.phase==='flight'");key(pg,'e');require(pg,"s.ship.phase==='flight' && s.radar.reading");shot(pg,'15-radar');key(pg,'Escape');pg.evaluate("s.pauseIndex=s.pauseOptions().findIndex(x=>x.id==='radar')");key(pg,'Enter');require(pg,'!s.radar.enabled');key(pg,'Enter');key(pg,'Escape');tick(pg,8);require(pg,'s.radar.enabled && s.radar.reading');
    pg.keyboard.down('ArrowRight');pg.keyboard.down('ArrowUp');tick(pg,100);pg.keyboard.up('ArrowRight');tick(pg,150);pg.keyboard.up('ArrowUp');tick(pg,200);pg.evaluate('window.heldY=s.ship.y');tick(pg,100);require(pg,'Math.abs(s.ship.y-heldY)<1.3');shot(pg,'07-vuelo');
    pg.keyboard.down('ArrowUp');until(pg,'s.ship.canNavigate');pg.keyboard.up('ArrowUp');tick(pg,14);shot(pg,'08-orbita');require(pg,'hostEvents.length===1 && hostEvents[0].payload.seed===s.planet.seed');key(pg,'m');require(pg,'s.mapaAbierto');shot(pg,'09-mapa');key(pg,'ArrowRight');key(pg,'Enter');require(pg,'!!s.viaje');tick(pg,42);shot(pg,'10-transito');until(pg,'!s.viaje');require(pg,"s.cuerpo.id!==s.sistema.inicio && s.ship.canNavigate && hostEvents.length===2");
    pg.evaluate('window.dst=s.cuerpo.id;window.ds=s.planet.seed;s.player.jetFuel=36;s.saveToSlot(0)');pg.reload();tick(pg,2);pg.evaluate('window.g=VOYAGER;window.s=g.play;window.rec=g.saves.get(0);');require(pg,'!!rec && !!rec.thumb');pg.evaluate('g.startGame(rec)');require(pg,'s.cuerpo.id===rec.cuerpo && s.ship.canNavigate && s.player.jetFuel===36');
    # Reserva escasa como fixture; a partir de aquí solo mandos y simulación de producción.
    pg.evaluate('s.ship.fuel=.3');pg.keyboard.down('ArrowUp');until(pg,'s.ship.emergency',120);pg.keyboard.up('ArrowUp');require(pg,'s.ship.engine===0 && s.ship.fuel===0');key(pg,'m');require(pg,'!s.mapaAbierto');until(pg,"s.reentrada.nivel>.24");shot(pg,'11-reentrada');key(pg,'Escape');pg.evaluate('window.elapsed=s.ship.elapsed');tick(pg,40);require(pg,'s.ship.elapsed===elapsed');key(pg,'Escape');until(pg,"s.ship.phase==='landed'");shot(pg,'12-aterrizada');key(pg,'e');until(pg,'s.ship.free');require(pg,'s.player.onGround && Math.abs(s.player.y-s.player.groundAt(s.player.x))<.05');shot(pg,'13-destino');
    atlas(pg);chart(pg,tick,key,require,shot);trails(pg);skies(pg);mission(pg,tick,key,until,require,shot);print('Teclado/Canvas: superficie → rampa → órbita → mapa → destino → recarga del navegador → emergencia → desembarco. OK.');pg.close()

def atlas(pg):
    pg.evaluate("g.state.seed=123456789;g.startGame();g.i18n.setLanguage('es')")
    for typ in ('scorched','garden','frozen'):
        pg.evaluate('k=>s.cargarCuerpo(s.sistema.bodies.find(b=>!b.parent && b.type===k),false)',typ);tick(pg,70)
        require(pg,'s.planet.sterile ? s.planet.trees.length+s.planet.plants.length===0 : new Set(s.planet.biomeMap).size>=3 && s.planet.trees.length>0')
        shot(pg,'atlas-'+typ)
    pg.evaluate('s.ship.arrive(s.player)');key(pg,'m');require(pg,'s.mapaAbierto');shot(pg,'atlas-franja');print('Atlas: superficies caliente, habitable y fría; mapa de órbitas. OK.')

def trails(pg):
    # Buscar un tramo nevado natural; colocar allí a EVA como fixture y caminar con teclas reales.
    pg.evaluate("""()=>{g.state.seed=123456789;g.state.planetType='normal';g.startGame();let found=false;
      for(const body of s.sistema.bodies){s.cargarCuerpo(body,false);const p=s.planet;
        for(let x=0;x<p.widthTiles;x++){let good=true;for(let j=0;j<8;j++){let a=(x+j)%p.widthTiles,b=(a+1)%p.widthTiles;
          if(p.tileAt(a,p.heightMap[a])!==6 || Math.abs(p.heightMap[b]-p.heightMap[a])>1){good=false;break;}}
          if(good){s.player.putOnSurface((x+.5)*16);found=true;break;}}if(found)break;}
      if(!found) throw Error('Sin pista natural de nieve');s.hud.toasts.length=0;g.i18n.setLanguage('es');}""");tick(pg,90);key(pg,'ArrowRight',155);tick(pg,24);require(pg,'s.player.trail.marks.filter(m=>m.tile===6).length>=4');shot(pg,'16-huellas');print('Huellas sobre nieve natural con entrada real: OK.')

def skies(pg):
    pg.evaluate("""()=>{g.state.seed=123456789;g.startGame();const m=s.sistema.bodies.find(x=>x.kind==='luna'&&s.sistema.porId[x.parent].rings);s.cargarCuerpo(m,false);s.hora=17.8;s.hud.toasts.length=0;}""");tick(pg,70);require(pg,'s.view.parent.id===s.cuerpo.parent && s.view.parent.rings');shot(pg,'17-cielo');
    # Comparar la identidad del lienzo fuente; inspeccionar píxeles del anillo fuera de la esfera.
    require(pg,"""(()=>{let img=null;s.view.drawParent({drawImage(i){img=i;}},0,0);let c=img.getContext('2d'),d=c.getImageData(0,0,img.width,img.height).data;let outside=0;for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++)if(Math.hypot(x-70,y-70)>36 && d[4*(y*img.width+x)+3]>0)outside++;
    let matched=false,ctx=g.renderer.ctx,draw=ctx.drawImage;try{ctx.drawImage=function(i,...a){if(i===img)matched=true;return draw.call(this,i,...a)};s.ship.arrive(s.player);s.abrirMapa();steps(1);}finally{ctx.drawImage=draw;}return matched && outside>200;})()""");shot(pg,'18-mapa');print('Atlas: mismos píxeles fuente en superficie lunar y mapa; anillo fuera del disco. OK.')

def mobile(ctx,url):
    pg=ctx.new_page();pg.goto(url);tick(pg,4);pg.evaluate("window.g=VOYAGER;window.s=g.play;g.state.seed=123456789;g.state.planetType='normal';");cdp=ctx.new_cdp_session(pg)
    def point(expr):return pg.evaluate('''()=>{const el=g.canvas,r=el.getBoundingClientRect(),p='''+expr+''';return {x:r.x+p.x*r.width/g.renderer.width,y:r.y+p.y*r.height/g.renderer.height,id:1};}''')
    def send(kind,*pts):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(pts)})
    def tap(expr):send('touchStart',point(expr));tick(pg,2);send('touchEnd');tick(pg,2)
    tap('({x:g.title.rects[0].x+8,y:g.title.rects[0].y+4})');
    if pg.evaluate("g.title.mode==='play'"):tap('({x:g.title.rects[0].x+8,y:g.title.rects[0].y+4})')
    until(pg,'g.engine.scene===s',75);tick(pg,40);require(pg,'g.engine.scene===s && g.touchDetected');
    # Arriba-derecha en el stick real: caminar y propulsar simultáneamente.
    pg.evaluate('window.sx=s.player.x');stick='({x:g.touch.stickBase.x+22,y:g.touch.stickBase.y-24})';send('touchStart',point(stick));tick(pg,50);require(pg,'s.player.jetActive && s.player.x!==sx');send('touchEnd');tick(pg,3);require(pg,'g.controls.moveX()===0 && g.controls.moveY()===0');until(pg,'s.player.onGround');
    tap('g.touch.buttons.B');until(pg,"s.ship.phase==='ready'");tap('g.touch.buttons.A');until(pg,"s.ship.phase==='flight'");send('touchStart',point(stick));tick(pg,100);require(pg,'s.ship.vx>30 && s.ship.vy<0');send('touchEnd');tick(pg,100);shot(pg,'14-movil');
    tap('g.touch.buttons.A');until(pg,"s.ship.phase==='landed'");tap('g.touch.buttons.B');until(pg,'s.ship.free');require(pg,'s.player.onGround');
    # Prueba táctil enfocada: dos posiciones de partida en la luna, sin suministrar el cristal.
    pg.evaluate("g.startGame();s.cargarCuerpo(s.sistema.porId[s.sistema.seleneId],false);window.ox=(s.site.ore.tx+.5)*16; s.player.putOnSurface(ox+12)");tick(pg,120);
    pos=point('({x:((ox-s.cam.x+s.planet.width)%s.planet.width)*g.renderer.width/g.renderer.worldW,y:(s.site.ore.ty*16-5-s.cam.y)*g.renderer.height/g.renderer.worldH})');send('touchStart',pos);until(pg,'!s.site.hasVein()',96);send('touchEnd');tick(pg,4);require(pg,'s.inventario.has("crystal") && !s.site.hasVein()');
    pg.evaluate('s.player.putOnSurface(s.site.terminalX);s.hora=23');tick(pg,80);tap('g.touch.buttons.B');require(pg,'s.site.online && s.inventario.count("crystal")===0 && s.ship.free');shot(pg,'21-movil-selene');chart(pg,tick,key,require,shot,touch=True);print('Táctil 844×390: vuelo, toma, salida, faceta de cristal con toque sostenido y B en la consola. OK.');pg.close()

def isolated(ctx,url):
    pg=ctx.new_page();pg.set_content('<iframe id="isolated" sandbox="allow-scripts" style="width:850px;height:440px"></iframe>')
    # Cargar por URL, no con srcdoc sobre about:blank: los assets relativos deben
    # resolver contra el XDC. Sin allow-same-origin el origen sigue siendo opaco.
    with pg.expect_event('framenavigated',predicate=lambda frame:frame.url==url) as navigated:
        pg.locator('iframe').evaluate('(el,src)=>el.src=src',url)
    f=navigated.value;f.wait_for_function('!!window.VOYAGER')
    require(f,"fetch('assets/audio/manifest.json').then(r=>r.ok)")
    require(f,"(()=>{try{void localStorage;return false;}catch(e){return e.name==='SecurityError';}})()")
    f.evaluate('''window.g=VOYAGER;g.state.seed=123456789;g.startGame();steps(20);window.s=g.play;window.dispatchEvent(new KeyboardEvent('keydown',{key:'e'}));steps(2);window.dispatchEvent(new KeyboardEvent('keyup',{key:'e'}));until(()=>s.ship.phase==='ready');''');require(f,'s.ship.aboard && !g.webxdc.available && navigator.getGamepads().length===0');print('iframe de origen opaco: asset relativo accesible, almacenamiento bloqueado, sin puente ni mandos; cabina accesible. OK.');pg.close()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    path=Path(tmp);manifest=extract_xdc(args.xdc,path,BRIDGE);assert manifest['version']==make.VERSION
    html=(path/'index.html').read_text();isolated_html=html.replace('<script src="webxdc.js"></script>','');assert isolated_html!=html
    (path/'isolated.html').write_text(isolated_html,encoding='utf-8');url=DEFAULT_ORIGIN+'index.html';isolated_url=DEFAULT_ORIGIN+'isolated.html';errs=[];network=[]
    b=pw.chromium.launch();print('Chromium',b.version,manifest['name'])
    def instrument(c):
        site=OfflineSite(c,path)
        c.add_init_script(VETERAN+CLOCK);c.on('page',lambda p:p.on('pageerror',lambda e:errs.append(str(e))));c.on('request',lambda r:network.append(r.url) if site.is_external(r.url) else None);return c
    desk=instrument(b.new_context(offline=True,viewport={'width':1120,'height':630}))
    if args.pad_only:
        pg=desk.new_page();play_pad(pg,url,tick,until,require,shot);pg.close()
    elif args.mission_only:
        pg=desk.new_page();pg.goto(url);tick(pg,2);pg.evaluate('window.g=VOYAGER;window.s=g.play;');mission(pg,tick,key,until,require,shot);pg.close()
    else:
        desktop(desk,url);isolated(desk,isolated_url)
        pad_ctx=instrument(b.new_context(offline=True,viewport={'width':1120,'height':630}));pg=pad_ctx.new_page();play_pad(pg,url,tick,until,require,shot);pad_ctx.close()
        mob=instrument(b.new_context(offline=True,is_mobile=True,has_touch=True,viewport={'width':844,'height':390},device_scale_factor=1));mobile(mob,url);mob.close()
    desk.close();b.close()
    print('Peticiones HTTP(S) externas:',len(network),'Excepciones JavaScript:',errs);assert not errs and not network
