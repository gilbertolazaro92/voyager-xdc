#!/usr/bin/env python3
"""Astillero sobre el XDC sin red. La ruta principal parte del menú: no coloca actores, no fuerza fases ni abre puertas desde el arnés."""
import argparse, tempfile
from pathlib import Path
from veterano import VETERAN
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from equipo_web import CLOCK

ROOT=Path(__file__).resolve().parents[1]
INIT="""()=>{window.g=VOYAGER;window.s=g.play;window.xy=r=>{const b=g.canvas.getBoundingClientRect();return [b.left+(r.cx??(r.x+(r.w||0)/2))*b.width/g.renderer.width,b.top+(r.cy??(r.y+(r.h||0)/2))*b.height/g.renderer.height]};window.until=(f,n=2700)=>{for(let i=0;i<n;i+=3){if(f())return;steps(3)}throw Error('No se alcanzó '+f+' en '+(s.yard?.stage||s.ship?.phase))};steps(3)}"""
class Run:
    def __init__(self,b,path,mode,log,shots,stable_origin=False):
        mob=mode=='touch';self.mode=mode;self.shots=shots
        self.ctx=b.new_context(offline=True,viewport={'width':667 if mob else 960,'height':297 if mob else 540},screen={'width':375 if mob else 960,'height':667 if mob else 540},device_scale_factor=2 if mob else 1,is_mobile=mob,has_touch=mob)
        self.ctx.add_init_script(VETERAN+CLOCK)
        # file:// no garantiza una clave de almacenamiento estable entre dos navegaciones.
        # Para probar persistencia, el navegador usa un origen fijo servido por el arnés,
        # sin abrir un socket; localStorage sigue siendo el nativo (no se simulan ranuras).
        self.url=path.as_uri(); local={}
        if stable_origin:
            base='https://voyager.invalid/'
            self.url=base+'index.html'; local={self.url:(path,'text/html; charset=utf-8'),base+'webxdc.js':(path.with_name('webxdc.js'),'application/javascript')}
            audio_root=path.parent/'assets'/'audio'/'runtime'
            if audio_root.is_dir():
                for asset in audio_root.rglob('*'):
                    if asset.is_file():
                        rel=asset.relative_to(path.parent).as_posix()
                        mime='audio/wav' if asset.suffix=='.wav' else 'audio/mpeg' if asset.suffix=='.mp3' else 'audio/ogg' if asset.suffix=='.ogg' else 'application/octet-stream'
                        local[base+rel]=(asset,mime)
            def reply(route):
                asset=local.get(route.request.url)
                if not asset: return route.abort()
                return route.fulfill(body=asset[0].read_bytes(),content_type=asset[1])
            self.ctx.route(base+'**',reply)
        self.ctx.on('request',lambda r:log.append(r.url) if r.url.startswith(('http:','https:')) and r.url not in local else None)
        self.p=self.ctx.new_page();self.p.on('pageerror',lambda exc:log.append(str(exc)));self.p.goto(self.url);self.r=self.p.evaluate;self.r(INIT)
        if mode=='pad':self.bind_pad()
    def bind_pad(self):self.r("window.pad={id:'Astillero QA',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});window.btn=(i,v)=>pad.buttons[i]={pressed:!!v,value:+v};steps(4)")
    def tick(self,n=2):self.r('n=>steps(n)',n)
    def ok(self,expr):assert self.r(expr),expr
    def wait(self,expr):self.r('until(()=>('+expr+'))')
    def settled(self,n):
        self.r('n=>{steps(n);if(g.portal?.active && g.worldVisible){for(let i=0;i<61 && g.portal.active;i++)steps(1);if(g.portal.active)throw Error("Portal atascado");steps(1)}}',n)
    def key(self,k,n=1):self.p.keyboard.down(k);self.tick(n);self.p.keyboard.up(k);self.settled(2)
    def pad(self,i):self.r('i=>{btn(i,1);steps(2);btn(i,0)}',i);self.settled(2)
    def hit(self,rect):
        pt=self.r('xy('+rect+')');(self.p.touchscreen.tap if self.mode=='touch' else self.p.mouse.click)(*pt);self.settled(3)
    def act(self,k):
        if self.mode=='touch':self.hit('g.touch.buttons.'+k)
        elif self.mode=='pad':self.pad({'A':0,'B':2,'S':3}[k])
        else:self.key({'A':'Space','B':'e','S':'m'}[k])
    def photo(self,name):
        if self.shots:self.p.locator('#game').screenshot(path=str(self.shots/(name+'.png')))
    def advance(self,expr):
        x,goal=self.r('[s.player.x,'+expr+']');dx=goal-x
        if abs(dx)>1.8:
            sign=1 if dx>0 else -1
            if self.mode=='touch':
                # Gesto sostenido en el stick. PointerEvents DOM también en WebKit (sin protocolo CDP).
                self.r('''sg=>{const b=g.touch.stickBase, [x,y]=xy({x:b.x+sg*34,y:b.y});window.syntheticStick=type=>g.canvas.dispatchEvent(new PointerEvent(type,{pointerId:37,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));syntheticStick('pointerdown')}''',sign)
            elif self.mode=='pad':self.r('v=>pad.axes[0]=v',sign)
            else:self.p.keyboard.down('ArrowRight' if sign>0 else 'ArrowLeft')
            self.tick(max(1,round(abs(dx)*.6)))
            if self.mode=='touch':self.r("syntheticStick('pointerup')")
            elif self.mode=='pad':self.r('pad.axes[0]=0')
            else:self.p.keyboard.up('ArrowRight' if sign>0 else 'ArrowLeft')
        self.tick(18);assert abs(self.r('s.player.x')-goal)<5,(self.mode,goal,self.r('s.player.x'))
    def door(self,dst):
        self.advance(f"s.yard.cell.doors.find(d=>d.to==='{dst}').x");self.ok(f"s.yard.near()?.to==='{dst}'");self.act('B');self.ok(f"s.yard.node==='{dst}'");self.tick(18)
    def choose(self,id):
        if self.mode=='pad':
            for _ in range(32):
                if self.r('s.chartUi.lista[s.mapIndex].id')==id:break
                self.pad(15)
        else:
            if id=='S0':self.hit('s.chartUi.yardPin')
            else:
                for _ in range(32):
                    if self.r('s.chartUi.lista[s.mapIndex].id')==id:break
                    self.hit('s.chartUi.next')
        self.ok(f"s.chartUi.lista[s.mapIndex].id==='{id}' && !s.viaje");
    def travel(self,id):
        self.choose(id)
        if self.mode=='pad':self.pad(0)
        elif self.mode=='touch':self.hit('s.chartUi.travel')
        else:self.key('Enter')
        self.ok(f"s.viaje?.destino.id==='{id}'");self.wait(f"!s.viaje && s.cuerpo.id==='{id}'")
    def board_again(self):
        self.door('D0');self.advance('s.ship.doorFoot');self.act('B');self.ok("s.yard.stage==='board' && !s.ship.canNavigate");self.wait("s.yard.stage==='berth'");self.act('A');self.ok("s.yard.stage==='release'");self.wait('s.ship.canNavigate')

def desktop(q):
    r=q.r;r("g.state.seed=123456789;g.i18n.setLanguage('es')");q.key('Enter');q.wait('s.ship?.free');orig=r('s.cuerpo.id');q.act('B');q.wait("s.ship.phase==='ready'");q.act('A');q.wait("s.ship.phase==='flight'");q.p.keyboard.down('ArrowUp');q.wait('s.ship.canNavigate');q.p.keyboard.up('ArrowUp');q.tick(4);q.act('S');q.choose('S0');q.ok('!s.yard && !s.survey');q.key('f');q.ok("s.survey.id==='S0' && !s.viaje");q.photo('01-ficha');q.key('Escape');q.travel('S0');q.tick(150);q.ok("s.yard.stage==='hold' && !s.planet && s.ship.aboard");q.photo('02-exterior');q.act('A');q.ok("s.yard.stage==='capture'");q.tick(88);q.photo('03-balizas');q.wait("s.yard.stage==='berth'");q.tick(140);q.ok("s.yard.stage==='berth' && s.ship.aboard");q.act('S');q.ok('!s.mapaAbierto');q.act('B');q.wait('s.yard.walk');q.advance('Math.max(18,s.ship.doorFoot-26)');q.photo('04-muelle');
    if r("!!s.cuerpo.nodes['M-02']"):q.door('M-02');q.door('D0')
    if r("!!s.cuerpo.nodes['M-01']"):q.door('M-01');q.door('D0')
    q.door('H0');q.advance('s.yard.cell.width*.37');q.photo('05-vestibulo');sig=r('JSON.stringify(s.yard.def)');life=r('[s.player.health,s.player.shield,s.player.jetFuel,s.ship.fuel,s.sia.mode]');wings=r('s.yard.def.wings')
    for wing in ['A','B']:
        q.door(wing)
        for room in wings[wing]:
            q.door(room);q.advance('s.yard.cell.width*.42');q.ok('!s.ship.aboard && !s.ship.canNavigate && !s.yard.near()')
            if room==wings['A'][0]:
                q.photo('06-sala');pos=r('s.player.x');q.key('ArrowUp',17);q.key('Space');q.key('v');q.key('x');q.act('S');q.ok('!s.mapaAbierto && !s.viaje && !s.minando && !s.rayo && s.player.y===0');q.key('i');q.ok("s.invOpen && !__modules['src/game/cargo.js'].cargoLink(s).deposit");q.hit('s.invUi.tabs.ship');q.ok("s.pack.bank==='eva'");q.key('Escape');q.key('Escape');q.ok('s.paused');q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]");q.hit('s.slotRects[1]');q.ok("g.saves.get(1)?.yard.node===s.yard.node && !!g.saves.get(1).thumb");q.p.reload();q.r(INIT);q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='continue')]");q.ok(f"s.yard.walk && s.yard.node==='{room}' && s.player.x==={pos}");assert life==r('[s.player.health,s.player.shield,s.player.jetFuel,s.ship.fuel,s.sia.mode]');assert sig==r('JSON.stringify(s.cuerpo)');print('  Guardar en ranura 2 → recargar navegador → Continuar: misma sala, posición, combustible y traje.',flush=True)
            q.door(wing)
        q.door('H0')
    q.ok('s.explored()===1');q.board_again();q.act('S');q.travel(orig);q.ok('!!s.planet && !s.yard && s.ship.canNavigate && s.progreso.S0.seen.length===Object.keys(s.sistema.yard.nodes).length');q.act('S');q.travel('S0');assert sig==r('JSON.stringify(s.cuerpo)');q.ok("s.yard.stage==='hold' && s.explored()===1");print('  Del suelo al Atlas sin atajos; ficha sin viajar, dos confirmaciones, todas las salas, salida y segunda visita por el Atlas.',flush=True)

def other(q,lang):
    # Para aislar cada dispositivo de entrada se prepara sólo la órbita de partida. Ningún estado del astillero es prefabricado.
    seed=93107 if q.mode=='pad' else 34567;q.r(f"g.state.seed={seed};g.startGame();g.i18n.setLanguage('{lang}');s.ship.arrive(s.player);steps(4)");orig=q.r('s.cuerpo.id');q.act('S');q.ok('s.mapaAbierto');q.travel('S0');q.tick(60);q.ok("s.yard.stage==='hold'")
    if q.mode=='touch':
        q.ok('innerWidth===667 && Math.round(g.canvas.getBoundingClientRect().width)===667 && g.renderer.width===417 && g.renderer.height===186');q.hit("s.yard.keys.find(q=>q.key==='A')")
    else:q.act('A')
    q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('H0');q.door('B');q.door('B-01');q.advance('s.yard.cell.width*.55');q.photo(('07-movil' if q.mode=='touch' else '08-mando')+'-'+lang);q.ok('!g.touch.siaRect && s.player.y===0');
    if q.mode=='touch':
        q.ok("!g.touch.botonesActivos().includes('A') && !g.touch.botonesActivos().includes('S')");q.hit('g.touch.buttons.M');q.ok('s.invOpen');q.hit('s.invUi.close');q.hit('g.touch.buttons.P');q.ok('s.paused');q.hit('s.pauseRects[0]')
    else:q.pad(9);q.ok('s.paused');q.pad(1);q.ok('!s.paused')
    q.door('B');q.door('H0');q.board_again();q.act('S');q.travel(orig);q.ok('!!s.planet && !g.touch.yardButtons && !s.yard');print('  '+q.mode+' / '+lang+': Atlas, atraque, pasarela, cuatro puertas, pausa, regreso a Alondra y planeta. OK.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);args=ap.parse_args()
    if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
        root=Path(t);path=root/'index.html';(root/'webxdc.js').write_text('/* offline */')
        with ZipFile(args.xdc) as z:assert z.testzip() is None;path.write_bytes(z.read('index.html'))
        log=[]
        for engine,modes in [('chromium',['keys','pad','touch']),('webkit',['touch'])]:
            b=getattr(pw,engine).launch();print(engine,b.version,flush=True)
            for mode in modes:
                q=Run(b,path,mode,log,args.shots)
                if mode=='keys':desktop(q)
                else:other(q,'en' if engine=='chromium' else 'es')
                q.ctx.close()
            b.close()
        assert not log,log;print('Sin HTTP(S) ni excepciones JavaScript.',flush=True)

if __name__=='__main__':main()
