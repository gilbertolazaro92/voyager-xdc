#!/usr/bin/env python3
"""Ruta real con el código V1-2A-G00: caminar desde la nave, picar el techo de hielo,
entrar, abrir los cofres y volver al mismo umbral. --base añade un N-01 fundado antes del parche.
--visitas escribe puntos temporales de este recorrido, separados de las ranuras del jugador.
"""
import argparse, json, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from portal_web import setup, INIT, title, pause
from equipo_web import ROOT

DRIVE="""()=>{const g=window.g=VOYAGER,s=window.s=g.play;window.m=k=>__modules['src/game/'+k+'.js'];
 window.runUntil=(probe,n=3500)=>{const e=g.engine,dt=e.fixedStep;let i=0;for(;i<n&&!probe();i++){e.beforeStep(dt);e.scene.update(dt,g.input);g.input.endStep();e.onStep();}steps(1);if(i===n&&!probe())throw Error('Ruta agotada: '+probe+' / '+JSON.stringify([s.player.x,s.player.y,s.inside,g.controls.moveX(),s.ship.phase]));return i};
 window.phys=n=>{let count=0;runUntil(()=>count++>=n,n+2)};window.dist=(a,b)=>m('util').wrapDelta(a,b,s.planet.width);
 window.screenWorld=(wx,wy)=>xy({x:dist(s.cam.x,wx)*g.renderer.width/g.renderer.worldW,y:(wy-s.cam.y)*g.renderer.height/g.renderer.worldH});
 window.ruin=k=>s.ruins.find(q=>q.kind===k);window.ch=k=>s.supplyModal.rects.find(q=>q.key===k);}"""

def bind(p):p.evaluate(DRIVE)
def tick(p,n=1):p.evaluate('n=>steps(n)',n)
def key(p,k):p.keyboard.down(k);tick(p);p.keyboard.up(k);tick(p)
def tap(p,expr):p.touchscreen.tap(*p.evaluate('xy('+expr+')'));tick(p,2)
def check(p,expr):assert p.evaluate(expr),expr
def walk(p,x,inside=False):
    # El planeta se recorre en anillo: la distancia se mide con dist() en los dos
    # sentidos. Comparar el objetivo sin envolver hacía que, con la puerta al otro
    # lado de la costura (dorada 217 → 10040), la espera terminara al instante y el
    # recorrido fallara en el acto.
    e=p.evaluate;where='s.inside.x' if inside else 's.player.x'
    span=(lambda: f'({x}-{where})') if inside else (lambda: f'dist({where},{x})')
    dx=e(span());side=1 if dx>0 else -1;k='ArrowRight' if side>0 else 'ArrowLeft'
    p.keyboard.down(k);stop=0 if inside else 5;e(f'runUntil(()=>{side}*{span()}<={stop})');p.keyboard.up(k);e('phys(14)');assert abs(e(span()))<10,(x,e(where))
def snap(p,path,stem):
    if path:path.mkdir(exist_ok=True,parents=True);p.locator('#game').screenshot(path=str(path/(stem+'.png')))
def visit(p,path,stem):
    if path:path.mkdir(exist_ok=True,parents=True);(path/(stem+'.json')).write_text(json.dumps(p.evaluate('s.captureState()'),separators=(',',':'),ensure_ascii=False)+'\n')
def pass_gate(p):
    # El vigía de la puerta pregunta la contraseña desde 1.6.0: sin responder, el
    # traje no camina y el recorrido se queda en la entrada. Se responde la palabra
    # correcta, que es el camino que el manual cuenta (acertar rinde y no exige pelea).
    e=p.evaluate
    e("runUntil(()=>s.supplyModal?.kind==='passcode'&&s.supplyModal.armed)")
    p.keyboard.press(str(e('s.supplyModal.right+1')))
    e("runUntil(()=>s.supplyModal===null)")
    tick(p,3)

def shaft(p):
    e=p.evaluate;w=e("(()=>{const q=ruin('dome');return [q.tx-1,q.ty,q.shaftY/16]})()");u,floor,top=w;broken=0
    for y in range(top,floor):
        for x in (u-1,u+1,u):
            if not e(f's.planet.tileAt({x},{y})'):continue
            check(p,f"m('mining').tileAlAlcance(s.planet,s.player.x,s.player.y,{x},{y})")
            p.mouse.move(*e(f'screenWorld(({x}+.5)*16,({y}+.5)*16)'));p.mouse.down();e(f'runUntil(()=>s.planet.tileAt({x},{y})===0,70)');p.mouse.up();e('phys(30)');broken+=1
    e('runUntil(()=>s.player.onGround,170)');check(p,"Math.abs(s.player.y-ruin('dome').door)<1");return broken

def route(browser,html,shots,visits,err):
    ctx,p=setup(browser,html,err);e=p.evaluate;bind(p);snap(p,shots,'00-portada');tap(p,title('load'));tap(p,'g.title.bearingRect');p.locator('#bearingValue').fill('V1-2A-G00');p.locator('#bearingOK').tap(force=True);tick(p,62)
    # 1.6.7 · HELEDA-580 es un mundo fortaleza (1.6.4): lleva dos mazmorras más que
    # cualquier otro cuerpo, así que este recorrido encuentra cuatro vestigios grandes
    # y no dos. El rumbo no cambió de sitio; cambió cuántos esconde el mundo.
    check(p,"s.cuerpo.name==='HELEDA-580'&&s.ship.free&&s.ruins.length===4&&s.ruins.map(q=>q.kind).join()==='lab,dome,dome,lab'&&!writes.length")
    x,y=e("[ruin('lab').doorX,ruin('dome').doorX]")
    walk(p,x)
    e('phys(65)')
    check(p,"m('vestige_sites').ruinNear(s).kind==='lab'")
    snap(p,shots,'01-laboratorio')
    visit(p,visits,'laboratorio')
    tap(p,'g.touch.buttons.B')
    check(p,"s.inside.room==='lab'")
    pass_gate(p)
    walk(p,145,True)
    snap(p,shots,'02-archivo')
    tap(p,'s.inside.keys.find(q=>q.key===\'B\')')
    check(p,"s.supplyModal.kind==='chest'&&ch('bag')===undefined")
    initial=e("ruin('lab').chests[0].cr")
    snap(p,shots,'03-creditos')
    tap(p,"ch('one')")
    assert e('s.workshop.credits')==1
    tap(p,"ch('stack')")
    tap(p,"ch('stack')")
    assert e('s.workshop.credits')==initial
    tap(p,"ch('back')")
    walk(p,280,True)
    key(p,'e')
    tap(p,"ch('stack')")
    total=e('s.workshop.credits')
    assert total>initial
    tap(p,"ch('back')")
    walk(p,34,True)
    key(p,'e')
    check(p,'!s.inside')
    walk(p,y)
    e('phys(100)')
    snap(p,shots,'04-cable')
    visit(p,visits,'cable')
    n=shaft(p)
    e('phys(160)')
    snap(p,shots,'05-fractura')
    visit(p,visits,'cupula')
    tap(p,'g.touch.buttons.B')
    check(p,"s.inside.room==='dome'")
    pass_gate(p)
    walk(p,137,True)
    snap(p,shots,'06-camara')
    key(p,'e')
    initial=e("ruin('dome').chests[0].bag.count('scrap')")
    taken=e('s.inventario.count("scrap")')
    tap(p,"ch('one')")
    # 1.6.7 · Acertar la contraseña del vigía suelta el triple de chatarra, así que a
    # estas alturas la mochila ya trae chatarra. Lo que se comprueba es lo que entra
    # del cofre: una unidad, ni dos ni ninguna.
    assert e('s.inventario.count("scrap")')==taken+1,(taken,e('s.inventario.count("scrap")'))
    snap(p,shots,'07-recuperacion')
    tap(p,"ch('cell:1')")
    tap(p,"ch('stack')")
    tap(p,"ch('back')")
    expected=e('JSON.stringify([s.inventario.toJSON(),s.workshop.credits,s.progresoActual().vestiges,s.inside.x,s.encodeExcavated()])')
    assert not e('writes.length')
    key(p,'Escape')
    tap(p,pause('save'))
    tap(p,'s.slotRects[0]')
    check(p,'g.saves.get(0).ruinVisit.room===\'dome\'')
    p.reload()
    e(INIT)
    bind(p)
    e('steps(8)')
    tap(p,title('continue'))
    # 1.6.7 · «Continuar» puede tardar más de 63 fotogramas en dejar el mundo listo
    # (autoguardado más reciente que la ranura manual): se espera al estado real.
    p.wait_for_function("()=>{try{return !!(s&&s.inventario&&s.inside&&s.progresoActual)}catch{return false}}",polling=25,timeout=15000)
    tick(p,63)
    assert e('JSON.stringify([s.inventario.toJSON(),s.workshop.credits,s.progresoActual().vestiges,s.inside.x,s.encodeExcavated()])')==expected
    assert e("ruin('dome').chests[0].bag.count('scrap')")==initial-1;check(p,"ruin('lab').chests.every(b=>b.cr===0)");walk(p,36,True);key(p,'e');check(p,"!s.inside&&s.player.onGround&&Math.abs(s.player.y-ruin('dome').door)<1&&Math.abs(s.player.x-ruin('dome').doorX)<1");print(f'{browser.browser_type.name} {browser.version}: rumbo → dos cofres del laboratorio (+{total} CR) → cable → {n} bloques picados con puntero real → cúpula. Ranura interior y salida exacta; botín no reaparece.',flush=True);ctx.close()

def locker(browser,html,base,current,shots,visits,err):
    # Sólo el kit/material inicial y la aproximación al terreno son fixtures. Un N-01 anterior ocupa la banda que usaría el laboratorio en una partida virgen.
    html.write_bytes(base);ctx,p=setup(browser,html,err);e=p.evaluate;bind(p)
    before=e("""()=>{g.state.seed=82;g.startGame();const b=m('habitat'),p=s.player,o=Math.min(93,b.buildRange(s));s.inventario.add('habkit',1);let ok=false;for(let d=0;d<80&&!ok;d+=8)for(const k of [1,-1]){p.putOnSurface(1912+k*d-o);p.facing=1;if(!b.beginPlan(s,0))throw Error('no replanteo');if(b.found(s)){ok=true;break;}s.supplyModal=null;}if(!ok)throw Error('sin huella N-01');s.supplyModal=null;s.hab.name='FARO';s.hab.t=1;p.putOnSurface(s.hab.x+b.HATCH);if(!b.atHab(s))throw Error('esclusa');b.enterHab(s);s.inside.x=229;s.inside.flash=0;b.walkHab(s,.02,0,true);s.inside.x=166;s.inventario.add('copper',9);s.inventario.add('crystal',4);s.inventario.favorite(1);s.bodega.add('iron',55);const x=153,y=s.planet.heightMap[x];s.planet.mine(x,y);s.saveToSlot(2);return [s.hab.x,x,y,localStorage.getItem(g.saves.key)];}""");html.write_bytes(current);p.reload();e(INIT);bind(p);tick(p,7);tap(p,title('continue'));tick(p,64);assert e('localStorage.getItem(g.saves.key)')==before[3];check(p,f"s.hab.x==={before[0]}&&s.hab.name==='FARO'&&s.inside.room==='bunk'&&s.locker.size===8&&s.locker.total()===0&&s.bodega.count('iron')===55&&s.planet.tileAt({before[1]},{before[2]})===0");check(p,"s.ruins.every(q=>Math.abs(dist(q.x,s.hab.x))>=160&&Math.abs(q.tx-153)>4)");walk(p,186,True);visit(p,visits,'puesto');snap(p,shots,'08-camarote');
    # Mando estándar, sin confundir X de abrir con X de transferir; transferencia unitaria, pila y favorito.
    e("""()=>{window.pad={mapping:'standard',id:'Prueba',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});window.edge=i=>{pad.buttons[i]={pressed:true,value:1};steps(2);pad.buttons[i]={pressed:false,value:0};steps(2);};steps(3);}""");e('edge(2)');check(p,"s.supplyModal.kind==='chest'&&s.locker.total()===0");e('edge(5);edge(2)');check(p,"s.locker.count('copper')===1&&s.inventario.count('copper')===8");e('edge(0)');check(p,"s.locker.count('copper')===9&&s.inventario.count('copper')===0");tap(p,"ch('cell:1')");tap(p,"ch('stack')");check(p,"s.inventario.slots[1].fav&&s.inventario.count('crystal')===4");tap(p,"ch('box')");tap(p,"ch('one')");check(p,"s.locker.count('copper')===8&&s.inventario.count('copper')===1");snap(p,shots,'09-cofre-N01');tap(p,"ch('back')");e("s.saveToSlot(1);g.startGame(g.saves.get(1));steps(3)");check(p,"s.inside.room==='bunk'&&s.locker.count('copper')===8&&s.bodega.count('iron')===55");print(f'{browser.browser_type.name}: puesto 0.50.1 migrado sin moverlo ni rellenar su mina; cofre 8 × 64, mando y tacto, favoritos y bodega intactos.',flush=True);ctx.close()

def raw(path):
    with ZipFile(path) as z:assert z.testzip() is None;return z.read('index.html')
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path);a.add_argument('--shots',type=Path);a.add_argument('--visitas',type=Path);a.add_argument('--motor',choices=['chromium','webkit','ambos'],default='ambos');args=a.parse_args();current=raw(args.xdc);err=[]
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        d=Path(tmp);f=d/'index.html';(d/'webxdc.js').write_text('/* anfitrión local */')
        for name in ['chromium','webkit'] if args.motor=='ambos' else [args.motor]:
            f.write_bytes(current);br=getattr(pw,name).launch();route(br,f,args.shots if name=='chromium' else None,args.visitas if name=='chromium' else None,err)
            if args.base:locker(br,f,raw(args.base),current,args.shots if name=='chromium' else None,args.visitas if name=='chromium' else None,err)
            br.close()
    assert not err,err;print('Sin red ni excepciones JS.')
if __name__=='__main__':main()
