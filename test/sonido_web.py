#!/usr/bin/env python3
"""Prueba el mezclador y los disparadores del XDC sin red. El vuelo usa reloj, teclado y AudioContext
reales. --wav graba la salida estéreo del juego (no usa micrófono ni monta una pista aparte).
Las rutas de campo usan partidas conocidas y el mismo paso fijo de producción."""
import argparse, base64, json, tempfile, tomllib, wave
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from veterano import VETERAN
from pradera_web import PROBE
from puestos_web import desktop as supply_walk
from sonido_bordes import field_edges, shared_switch

TRACE="""()=>{window.g=VOYAGER;window.s=g.play;window.a=g.audio;window.events=[];
const run=a.play.bind(a);a.play=(id,volume=1,pan=0,pitch=1)=>{const ok=run(id,volume,pan,pitch);events.push({id,ok,vol:volume,pan,t:s.time,phase:s.ship?.phase});return ok;};window.logged=id=>events.some(e=>e.id===id&&e.ok);window.req=id=>events.some(e=>e.id===id);window.alive=()=>[a.voices.size,a.loops.size,a.tails.size];}"""
LISTEN="""keep=>{const c=a.context,d=a.finalOutput?.()||a.limiter||a.output(),ana=c.createAnalyser();ana.fftSize=2048;d.connect(ana);
window.rms=()=>{let z=new Float32Array(ana.fftSize);ana.getFloatTimeDomainData(z);return Math.sqrt(z.reduce((q,v)=>q+v*v,0)/z.length)};
if(!keep)return;const proc=c.createScriptProcessor(2048,2,2),zero=c.createGain();zero.gain.value=0;d.connect(proc);proc.connect(zero);zero.connect(c.destination);
const packets=[];proc.onaudioprocess=e=>{const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1),p=new Int16Array(l.length*2);for(let i=0;i<l.length;i++){p[2*i]=Math.round(Math.max(-1,Math.min(1,l[i]))*32767);p[2*i+1]=Math.round(Math.max(-1,Math.min(1,r[i]))*32767)}packets.push(p);};
window.recording=()=>{proc.onaudioprocess=null;proc.disconnect();zero.disconnect();d.disconnect(proc);let size=packets.reduce((n,x)=>n+x.byteLength,0),bytes=new Uint8Array(size);let offset=0;for(const p of packets){bytes.set(new Uint8Array(p.buffer),offset);offset+=p.byteLength;}let raw='';for(let i=0;i<size;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return [c.sampleRate,btoa(raw)];};}"""

def wait(p,expr,ms=8500):p.wait_for_function(expr,timeout=ms)
def ok(p,expr):assert p.evaluate(expr),expr
def traced(q,ids,accepted=False):
    rows=q.r('events');have={v['id'] for v in rows if not accepted or v['ok']};assert not (set(ids)-have),(set(ids)-have,sorted(have))
def file_context(b,f,errors,mobile=False):
    c=b.new_context(offline=True,viewport={'width':667 if mobile else 960,'height':297 if mobile else 540},is_mobile=mobile,has_touch=mobile);c.add_init_script(VETERAN);c.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f.as_uri());return c,p

def flight(b,f,errors,wav):
    c,p=file_context(b,f,errors);r=p.evaluate;r(TRACE);r("g.state.seed=123456789;g.state.planetType='normal'");ok(p,'!a.context');p.keyboard.press('Enter');wait(p,"g.engine.scene===s&&a.usable('world')&&s.player.onGround&&!a.loops.has('air')");r(LISTEN,bool(wav));key=p.keyboard
    def hold(k,ms):key.down(k);p.wait_for_timeout(ms);key.up(k)
    hold('ArrowLeft',660);hold('ArrowRight',360);wait(p,"events.some(e=>e.id.startsWith('boot')&&e.ok)");key.press('Space');wait(p,"logged('jump')&&!s.player.onGround");wait(p,"s.player.onGround&&logged('land')");hold('ArrowUp',660);wait(p,"logged('jetOn')&&logged('jetOff')&&s.player.onGround");key.press('e');wait(p,"s.ship.phase==='ready'&&logged('hatchSeal')",14000);key.press('Space');wait(p,"s.ship.phase==='flight'&&a.loops.has('motorL')&&a.loops.has('motorR')",13000);wait(p,'rms()>.012');print('Vuelo real: nivel RMS en cabina',round(r('rms()'),4),flush=True)
    ok(p,"events.filter(e=>e.id==='ignition'&&e.ok).map(e=>Math.sign(e.pan)).join(',')==='-1,1'");key.press('Space');wait(p,"s.ship.phase==='landed'&&logged('skids')",15000);key.press('e');wait(p,'s.ship.free',7000);p.wait_for_timeout(250)
    got=r("[...new Set(events.filter(e=>e.ok).map(e=>e.id))]");assert set(['bootMetal','jump','land','jetOn','jetOff','hatchOpen','rampMove','hatchSeal','ignition','gearUp','gearDown','skids'])<=set(got),got
    if wav:
        sr,data=r('recording()');raw=base64.b64decode(data);wav.parent.mkdir(parents=True,exist_ok=True)
        with wave.open(str(wav),'wb') as w:w.setparams((2,2,sr,0,'NONE','not compressed'));w.writeframes(raw)
        print('Toma directa,',round(len(raw)/(4*sr),2),'s,',sr,'Hz estéreo.',flush=True)
    print('A pie → cabina → vuelo → patines → salida. Disparos audibles:',', '.join(got),flush=True)
    # Volver al vuelo para que silenciar durante un sonido sostenido sea una comprobación real.
    key.press('e');wait(p,"s.ship.phase==='ready'",13000);key.press('Space');wait(p,"s.ship.phase==='flight'",13000);wait(p,'rms()>.012');key.press('Escape');wait(p,'s.paused&&a.loops.size===0');wait(p,'rms()<.00002');
    row="s.pauseOptions().findIndex(o=>o.id==='settings')";ix=r(row);assert ix>=0
    for _ in range(ix):key.press('ArrowDown');p.wait_for_timeout(45)
    ok(p,'s.pauseIndex==='+row);key.press('Enter');wait(p,"g.settings.page==='home'");key.press('Enter');wait(p,"g.settings.page==='audio'");key.press('Enter');wait(p,"a.muted&&localStorage.getItem('voyager.sound.v1')==='off'")
    def leave_settings():
        key.press('Escape');wait(p,"g.settings.page==='home'");key.press('Escape');wait(p,'!g.settings.active && s.paused');key.press('Escape');wait(p,'!s.paused')
    leave_settings();p.wait_for_timeout(250);ok(p,"a.loops.size===0&&rms()<.00002&&!g.saves.hasAny()");p.reload();r(TRACE);ok(p,"a.muted&&!a.context&&g.engine.scene===g.title");key.down('Enter');wait(p,'g.engine.scene===s');key.up('Enter');key.press('Escape');wait(p,'s.paused && s.pauseRects.length===s.pauseOptions().length');pt=r("()=>{const b=g.canvas.getBoundingClientRect(),q=s.pauseRects["+row+"];return [b.x+(q.x+q.w/2)*b.width/g.renderer.width,b.y+(q.y+q.h/2)*b.height/g.renderer.height]}");p.mouse.click(*pt);p.locator('[data-go=audio]').click();p.locator('[data-mute]').click();wait(p,"!a.muted&&a.context?.state==='running'&&localStorage.getItem('voyager.sound.v1')==='on'");leave_settings();wait(p,'a.world && s.player.onGround');key.down('ArrowLeft');wait(p,"events.some(e=>e.id.startsWith('boot')&&e.ok)");key.up('ArrowLeft');
    r("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))");ok(p,'alive().every(n=>n===0)');r("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");wait(p,'a.usable("world")');r('g.goToTitle()');ok(p,'alive().every(n=>n===0)');print('Pausa durante empuje: silencio medido; recarga conserva el ajuste, ratón lo reactiva. Ocultar/salir corta nodos y colas.',flush=True);c.close()

def field(b,f,errors):
    q=Run(b,f,'keys',errors,None);r=q.r;r(TRACE);q.key('Enter');q.p.wait_for_function("VOYAGER.audio.context?.state==='running'");root=ROOT/'test/fixtures';saves=json.loads((root/'iniciativa/encuentros.json').read_text());r('o=>{g.startGame(o);}',saves['rueda']['save']);q.tick(64);traced(q,['shieldHit'],True)
    # Mismo rayo y ventana de aviso con dos reservas de escudo. No se llama a takeHit desde la prueba.
    for v,cue in [(5,'shieldBreak'),(0,'suitHit')]:
        r('o=>g.startGame(o)',saves['rueda']['save']);r('v=>s.player.shield=v',v);r('s.player.shieldRechargeDelay=4');q.tick(64);traced(q,[cue],True)
    # Caso de pared y enfriamiento disparando con el puntero sobre el suelo desde un sitio seguro.
    r('g.startGame();steps(2)');q.key('v');pt=r("()=>{const p=s.player,P=s.planet,tx=Math.floor((p.x+20)/16),x=(tx+.5)*16,y=P.surfaceAt(x)+6;return xy({x:(x-s.cam.x)*g.renderer.width/g.renderer.worldW,y:(y-s.cam.y)*g.renderer.height/g.renderer.worldH})}");q.p.mouse.move(*pt);q.p.mouse.down();q.wait('s.sia.lock>0');q.p.mouse.up();q.tick(128);traced(q,['wall','toolReady'],True)
    r('g.startGame();steps(3);s.ship.arrive(s.player);s.ship.fuel=25.16');q.p.keyboard.down('ArrowUp');q.wait('s.ship.fuel<24.95');traced(q,['reserve'],True);r('s.ship.fuel=.01');q.tick(3);q.p.keyboard.up('ArrowUp');traced(q,['dry'],True);q.tick(60);q.ok("events.filter(e=>e.id==='dry').length===1&&events.filter(e=>e.id==='reserve').length===1")
    visit=json.loads((root/'pradera/visita.json').read_text());r('o=>g.startGame(o)',visit['save']);assert r(PROBE);
    if r("!!s.fauna.flock"):r("to(()=>wx.t>4);s.player.putOnSurface(site.site.x-267)")
    r('to(()=>wx.t>23);steps(1)');traced(q,['hoof','wingsRest']);q.ok("logged('windPass')&&!a.loops.has('air')&&!wx.activo");r("window.rainIds=__modules['src/core/foley_bank.js'].PRECIP.lluvia.ids;to(()=>wx.intensidad>.82);steps(2)");q.wait("events.some(e=>rainIds.includes(e.id)&&e.ok&&e.vol>.11)");q.ok("!a.loops.has('weather')");r("to(()=>!wx.activo,6000);to(()=>site.birds.some(b=>b.mode==='planeo'),1000)");traced(q,['wingsUp']);r("s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='luna'),false);events.length=0;steps(420)");q.ok("!events.some(e=>e.id==='windPass'||__modules['src/core/mixer.js'].soundFamily(e.id)==='weather')");q.ok('!g.saves.hasAny()');print('R-1 real, casco/escudo, pared, disipación, reserva y emergencia. NOXLER: pezuñas, posada, ráfaga y lluvia del parte; despegue al escampar. Luna sin viento.',flush=True);cargo(q);q.ctx.close()

def cargo(q):
    r=q.r;r("g.state.seed=123456789;g.startGame();steps(12);s.inventario.load({slots:['stone:12']});s.bodega.load({slots:Array(31).fill('wood:64').concat('stone:62')})");q.key('i')
    def hit(k):q.hit('s.invUi.targets.find(o=>o.key==='+json.dumps(k)+')')
    hit('move');hit('slot:1');q.ok("s.inventario.slots[1]?.n===12");hit('fav');hit('send');q.ok('s.inventario.count("stone")===12');hit('fav');hit('send');q.ok('s.inventario.count("stone")===10');r('s.bodega.load(null)');hit('send');q.ok('s.bodega.count("stone")===10');hit('close');q.key('e');q.wait("s.ship.phase==='ready'");q.key('i');q.key('r');hit('slot:0');hit('withdraw');q.ok('s.inventario.count("stone")===10&&s.bodega.total()===0');hit('close');traced(q,['mark','stack','send','partial','receive','deny','packClose'],True);print('Mochila real: mover, proteger, rechazar, enviar parcialmente, enviar, retirar y cerrar.',flush=True)

def guards(b,f,errors):
    c=b.new_context(offline=True);c.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}});window.AudioContext=undefined;window.webkitAudioContext=undefined;");p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));c.on('request',lambda req:errors.append(req.url) if req.url.startswith(('https:','http:')) else None);p.goto(f.as_uri());r=p.evaluate;r('VOYAGER.startGame();window.g=VOYAGER;window.s=g.play');wait(p,'s.player.onGround');r('window.xbefore=s.player.x');p.keyboard.down('ArrowLeft');wait(p,'s.player.x!==xbefore');p.keyboard.up('ArrowLeft');p.keyboard.press('Escape');wait(p,'s.paused');r("s.activatePause('settings')");p.locator('[data-go=audio]').click();p.locator('[data-mute]').click();ok(p,'g.audio.muted&&!g.audio.context');print('Sin dispositivo ni almacenamiento: EVA camina y el silencio funciona en memoria.',flush=True);c.close()

def supply(b,f,errors):
    q=Run(b,f,'keys',errors,None);q.r(TRACE);before=[]
    # La ruta existente recarga la página después de guardar dentro. Capturar los disparos, sin simularlos.
    q.p.expose_function('heard',lambda ev:before.append(ev));q.r("()=>{const orig=a.play.bind(a);a.play=(id,...args)=>{const ok=orig(id,...args);if(ok)heard(id);return ok;}}")
    supply_walk(q,{});must={'bootMetal','mineIolite','kitMotor','kitDrop','kitLatch','deny','struts','unfold','pressure','habReady'};assert not (must-set(before)),(must-set(before),set(before));print('Puesto y astillero: compra, tambor, caída y entrega; montaje en cuatro fases, pasos metálicos y rechazo sin perder el kit.',flush=True);q.ctx.close()

def radar_pad(b,f,errors):
    q=Run(b,f,'keys',errors,None);r=q.r;r(TRACE);r('g.state.seed=123456789');q.key('Enter');q.p.wait_for_function("VOYAGER.audio.context?.state==='running'",polling=50)
    # Leer el radar natural para escoger dos localizaciones. Ni la lectura ni la sonda se sustituyen.
    r("""()=>{const h=s.ship;h.arrive(s.player);window.pin=x=>{h.x=x;h.targetY=h.y=h.floorY-70;h.vx=h.vy=0;h.updateAltitude()};window.where={};for(let i=0;i<s.planet.widthTiles;i++){pin((i+.5)*16);const k=s.radar.scan(h).state==='rdSafe'?'safe':'risk';where[k]??=h.x;if(where.safe!=null&&where.risk!=null)break;}if(where.safe==null||where.risk==null)throw Error('Sin terrenos de comparación');pin(where.safe);steps(42)}""")
    q.ok("s.radar.reading.state==='rdSafe'&&!req('radarRisk')&&!req('radarSafe')");r('pin(where.risk);steps(150)');traced(q,['radarRisk'],True);q.key('Escape');q.tick(18);q.key('Escape');q.tick(95);q.ok("events.filter(e=>e.id==='radarRisk').length===1");r('pin(where.safe);steps(100)');traced(q,['radarSafe'],True);q.ok("events.filter(e=>e.id==='radarSafe').length===1");q.ctx.close()
    q=Run(b,f,'pad',errors,None);q.pad(0);q.ok('g.engine.scene===s');q.pad(9);q.ok('s.paused');
    for _ in range(q.r("s.pauseOptions().findIndex(o=>o.id==='settings')")):q.pad(13)
    q.pad(0);q.pad(0);q.pad(0);q.ok("g.audio.muted&&localStorage.getItem('voyager.sound.v1')==='off'");q.pad(0);q.ok('!g.audio.muted');q.pad(1);q.pad(1);q.pad(9);q.ok('!s.paused');q.ctx.close();print('Radar real: seguro → riesgo → pausa y reanudación → seguro; sólo dos avisos. Mando estándar emulado: Start, cruceta y A cambian Sonido sin ratón.',flush=True)

def touch(b,f,errors):
    q=Run(b,f,'touch',errors,None);q.r(TRACE);q.hit("g.title.rects[g.title.options().findIndex(k=>k.id==='new')]");q.tick(5);q.p.wait_for_function("VOYAGER.audio.context?.state==='running'",polling=50);q.wait("logged('windPass')");q.ok('!a.loops.has("air")');q.p.set_viewport_size({'width':297,'height':667});q.tick(4);q.ok('!g.worldVisible&&alive().every(n=>!n)');q.p.set_viewport_size({'width':480,'height':255});q.tick(6);q.ok('g.worldVisible&&a.world');q.hit('g.touch.buttons.P');q.ok('s.paused');q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='settings')]");q.p.locator('[data-go=audio]').tap();q.p.locator('[data-mute]').tap();q.ok("a.muted&&s.paused&&alive().every(n=>!n)&&localStorage.getItem('voyager.sound.v1')==='off'");q.p.locator('[data-mute]').tap();q.ok('!a.muted');print('WebKit táctil: giro corta el viento; botón de pausa y Ajustes → Audio a 480×255.',flush=True);q.ctx.close()

def assets(b,f,errors):
    q=Run(b,f,'keys',errors,None,stable_origin=True);q.key('Enter');q.p.wait_for_function("VOYAGER.audio.context?.state==='running'");q.p.wait_for_function("const n=Object.keys(globalThis.VOYAGER_AUDIO_ASSETS||{}).length;return VOYAGER.audio.assetBuffers.size===n && VOYAGER.audio.assetFailures.size===0",timeout=12000);print('Assets locales offline:',q.r('VOYAGER.audio.assetBuffers.size'),'decodificados sin fallos.',flush=True);q.ctx.close()

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--suite',choices=['todo','vuelo','campo','puestos','tacto','radar','bordes','assets'],default='todo');ap.add_argument('--wav',type=Path);args=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw,ZipFile(args.xdc) as z:
        out=Path(tmp).resolve()
        for info in z.infolist():
            dest=(out/info.filename).resolve()
            if not dest.is_relative_to(out):
                raise RuntimeError(f'ruta inválida en xdc: {info.filename}')
            if info.is_dir():
                dest.mkdir(parents=True,exist_ok=True)
            else:
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(z.read(info.filename))
        f=out/'index.html';(out/'webxdc.js').write_text('/* offline */');print('XDC',tomllib.loads(z.read('manifest.toml').decode())['version'],flush=True)
        if args.suite!='tacto':
            b=pw.chromium.launch();print('Chromium',b.version,flush=True)
            if args.suite in ('todo','assets'):assets(b,f,errors)
            if args.suite in ('todo','vuelo'):flight(b,f,errors,args.wav)
            if args.suite in ('todo','campo'):field(b,f,errors);guards(b,f,errors)
            if args.suite in ('todo','radar'):radar_pad(b,f,errors)
            if args.suite in ('todo','bordes'):field_edges(b,f,errors,TRACE);shared_switch(b,f,errors)
            if args.suite in ('todo','puestos'):supply(b,f,errors)
            b.close()
        if args.suite in ('todo','tacto'):
            b=pw.webkit.launch();print('WebKit',b.version,flush=True);touch(b,f,errors);b.close()
    assert not errors,errors;print('Sin peticiones HTTP(S) ni excepciones JavaScript.',flush=True)
if __name__=='__main__':main()
