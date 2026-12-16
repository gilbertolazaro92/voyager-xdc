#!/usr/bin/env python3
"""Prueba el XDC real sin red. Entradas de navegador; únicamente la semilla, los sitios de ensayo y el reloj se fijan como fixture."""
import argparse, base64, io, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
CLOCK="""(()=>{let q=[],t=1000;window.requestAnimationFrame=f=>(q.push(f),q.length);window.steps=n=>{while(n-->0){t+=1000/60+.000001;let a=q;q=[];a.forEach(f=>f(t));}};let z=3709;Math.random=()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296;}})()"""
INIT="""()=>{window.g=VOYAGER;window.s=g.play;steps(3);g.state.seed=123456789;g.state.planetType='normal';g.startGame();g.i18n.setLanguage('es');window.visit=k=>s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='planeta'&&b.type===k&&(k==='garden'||b.danger===2)),false);visit('garden');steps(90);
window.trace=()=>{window.shots=[];window.pulses=[];let old=s.field.shoot.bind(s.field);s.field.shoot=(sc,h,t,a)=>{shots.push({h,t,a,side:sc.player.facing,heat:sc.sia.heat});old(sc,h,t,a);};let add=s.field.add.bind(s.field);s.field.add=(x,y,vx,vy,k,l)=>{if(k)pulses.push([x,y,vx,vy]);add(x,y,vx,vy,k,l);};};window.until=(fn,max=240)=>{for(let i=0;i<max;i++){steps(1);if(fn())return i+1;}throw Error('No se alcanzó: '+fn);};
window.screen=(x,y)=>{let r=g.canvas.getBoundingClientRect();return [r.x+x*r.width/g.renderer.width,r.y+y*r.height/g.renderer.height]};window.aimWorld=(x,y)=>{let r=g.renderer,d=__modules['src/game/util.js'].wrapDelta(s.cam.x,x,s.planet.width);return screen(d*r.width/r.worldW,(y-s.cam.y)*r.height/r.worldH);};trace();}"""

def key(p,k):
    p.keyboard.down(k);p.evaluate('steps(1)');p.keyboard.up(k);p.evaluate('steps(1)')

def require(p,expr):
    assert p.evaluate(expr),expr

def shot(p,path,name):
    if path:p.locator('#game').screenshot(path=str(path/(name+'.png')))

def art(p,ref):
    frame=p.evaluate("""()=>{s.hora=10+52/60;s.hud.toasts.length=0;s.cam.x=Math.round(s.cam.x)-25;s.cam.y=Math.round(s.cam.y)-10;s.horizonY=null;s.updateHorizon(1,g.renderer.worldW);let tx=Math.floor((s.player.x-22)/16),ty=s.planet.heightMap[tx];g.mouse.x=(tx+.5)*16-s.cam.x;g.mouse.y=(ty+.55)*16-s.cam.y;s.updateTool(g.controls,0,s.player);const a=document.createElement('canvas');a.width=480;a.height=270;let c=a.getContext('2d');c.imageSmoothingEnabled=false;s.renderScene(c,480,270);return a.toDataURL().split(',')[1];}""")
    if ref:
        pic=Image.open(io.BytesIO(base64.b64decode(frame))).convert('RGB');target=Image.open(ref).convert('RGB').resize(pic.size,Image.Resampling.NEAREST)
        delta=ImageChops.difference(target,pic)
        if delta.getbbox():
            where=p.evaluate('[g.renderer.worldW,g.renderer.worldH,s.time,s.cam.x,s.cam.y,s.player.x,s.player.y,s.sia.mode]')
            raise AssertionError(f'El fotograma no reproduce el estudio. BBox={delta.getbbox()}, canales={delta.getextrema()}, estado={where}')
        print('Broca en mano: fotograma de producción 480×270 idéntico a la propuesta.')
    require(p,"""(()=>{let t=__modules['src/game/tool.js'],b=new Set(),pix=im=>{let a=im.getContext('2d').getImageData(0,0,im.width,im.height).data;return Array.from(a).filter((_,i)=>i%4===3).join(',');};for(let [m,h] of [['broca',0],['fuego',0],['fuego',8]])b.add(pix(t.toolFrame(m,h,0).im));return b.size===3&&s.post===null;})()""")

def thermal(p,shots):
    run=p.evaluate;key(p,'v');require(p,"s.sia.mode==='fuego'");p.mouse.move(*run('aimWorld(s.player.x+130,s.player.y-75)'));p.mouse.down()
    run('until(()=>s.sia.lock>0,110)');require(p,'shots.length===8 && s.sia.lock===2 && s.sia.bars===8');shot(p,shots,'02-enfriando');run('steps(119)');require(p,'shots.length===8 && s.sia.lock>0');run('steps(1)');require(p,'shots.length===9 && s.sia.lock===0');p.mouse.up();print('Octavo tiro y desbloqueo exacto verificados.',flush=True);run('steps(65)');require(p,'s.sia.heat===0');
    p.mouse.down();run('steps(24)');p.mouse.up();run('steps(24)');require(p,'s.sia.heat>0 && s.sia.heat<3 && !s.sia.lock');run('steps(120)');
    # Disparo repetido a una roca real al alcance. Nunca se invoca minería ni se cosecha nada.
    run("window.mark=()=>JSON.stringify([s.encodeExcavated(),s.encodePicked(),s.encodeChopped(),s.inventario.toJSON(),s.bodega.toJSON()]);window.before=mark();window.contacts=0;let impact=s.field.spark.bind(s.field);s.field.spark=(...v)=>{contacts++;impact(...v)};void 0")
    target=run("()=>{let tx=Math.floor((s.player.x+24)/16),ty=s.planet.heightMap[tx];return aimWorld((tx+.5)*16,(ty+.5)*16)}");p.mouse.move(*target);p.mouse.down();run('until(()=>s.sia.lock>0,100)');p.mouse.up();run('steps(4)');require(p,'contacts>0 && mark()===before && s.minando===null');
    run("s.inventario.add('seeds',4);s.bodega.add('wood',9);s.saveToSlot(1);window.snap=g.saves.get(1);window.heat0=JSON.stringify(s.sia.save());g.startGame(snap);trace()");require(p,"JSON.stringify(s.sia.save())===heat0 && s.sia.mode==='fuego' && s.bodega.count('wood')===9 && s.inventario.count('seeds')===4");
    key(p,'v');require(p,"s.sia.mode==='broca' && s.sia.lock>0");p.mouse.move(*run("()=>{let tx=Math.floor((s.player.x+18)/16);return aimWorld((tx+.5)*16,(s.planet.heightMap[tx]+.5)*16)}"));p.mouse.down();run('steps(4)');require(p,'s.sia.lock>0 && s.minando?.progreso>0');p.mouse.up();run('steps(135)');
    key(p,'v');p.mouse.down();run('steps(2)');key(p,'Escape');n=run('shots.length');lock0=run('s.sia.save()');run('steps(35)');assert lock0==run('s.sia.save()');key(p,'Escape');run('steps(27)');assert n==run('shots.length');p.mouse.up();run('steps(2)');p.mouse.down();run('steps(2)');assert run('shots.length')==n+1;p.mouse.up();run('steps(42)');
    print('8 tiros + bloqueo de 120 pasos; disipación parcial; roca intacta; broca útil durante bloqueo; calor, saco y bodega al cargar; pausa sin tiro residual.')

def encounters(p,shots):
    r=p.evaluate;r("visit('scorched');trace();steps(2);window.hot=s.cuerpo.id;window.u=__modules['src/game/util.js'];window.postX=s.post.base");require(p,'Math.abs(u.wrapDelta(s.ship.doorFoot,s.post.base,s.planet.width))>=44*16');
    r("s.player.putOnSurface(s.post.base-5*16);s.cam.x=u.wrap(s.player.x-g.renderer.worldW*.38,s.planet.width);s.cam.y=s.player.y-g.renderer.worldH*.6;s.hora=9.75;steps(2);window.z0=s.post.y;");r('until(()=>s.post.state===\'aviso\',160)');require(p,'pulses.length===0 && Math.abs(s.post.y-z0)>1');shot(p,shots,'03-sonda-aviso');r('steps(40)');require(p,"s.post.state==='aviso' && pulses.length===0");r('until(()=>pulses.length>0,30)');r('until(()=>s.player.shield<100,80)');require(p,'s.player.health===100');
    # Más de una distancia del puesto: sin persecución ni proyectiles hostiles fuera de la zona.
    r('s.player.putOnSurface(s.post.base+24*16);steps(100);window.np=pulses.length;steps(100)');require(p,"pulses.length===np && Math.abs(u.wrapDelta(s.post.base,s.post.x,s.planet.width))<14*16 && !s.field.bolts.some(v=>v.pulse)");
    # Acercamiento natural a una distancia corta. El puntero persigue la posición visible, no invoca hit().
    r("s.player.putOnSurface(s.post.base-3*16);s.cam.x=u.wrap(s.player.x-g.renderer.worldW/2,s.planet.width);s.cam.y=s.player.y-19-g.renderer.worldH/2;steps(3);window.bag0=JSON.stringify([s.inventario.toJSON(),s.bodega.toJSON()]);");
    for i in range(250):
        pos=r('aimWorld(s.post.x,s.post.y)');p.mouse.move(*pos)
        if i==0:p.mouse.down()
        r('steps(2)')
        if i==4:shot(p,shots,'05-fuego-en-yermo')
        if r("s.post.state==='inactiva'"):break
    p.mouse.up();require(p,"s.post.state==='inactiva' && s.post.hp===0 && shots.length>=5 && JSON.stringify([s.inventario.toJSON(),s.bodega.toJSON()])===bag0");r("s.saveToSlot(2);g.startGame(g.saves.get(2));steps(3)");require(p,"s.post.state==='inactiva' && s.post.base===postX");r("s.player.putOnSurface(s.post.base-28);steps(2)");key(p,'e');require(p,"s.post.state==='inactiva'");
    r("s.ship.arrive(s.player);s.empezarViaje(s.sistema.bodies.find(b=>b.kind==='planeta'&&b.type==='frozen').id);steps(113)");require(p,"s.ship.aboard && s.cuerpo.type==='frozen' && s.post && s.post.hp===15 && s.field.bolts.length===0");key(p,'v');require(p,"s.sia.mode==='fuego'");r('s.empezarViaje(hot);steps(113)');require(p,"s.post.state==='inactiva' && s.post.base===postX");
    r("s.cargarCuerpo(s.cuerpo,false);s.player.putOnSurface(s.post.base-19);s.cam.x=u.wrap(s.player.x-g.renderer.worldW/2,s.planet.width);s.cam.y=s.player.y-19-g.renderer.worldH/2;steps(4)");require(p,'s.post.atPost(s.ship,s.player)');shot(p,shots,'04-sonda-desactivada');key(p,'e');require(p,"s.post.hp===15&&s.post.state==='patrulla'&&s.ship.free");
    r("s.ship.arrive(s.player);s.empezarViaje(s.sistema.bodies.find(b=>b.type==='frozen').id);steps(112);s.saveToSlot(0);");require(p,"g.saves.get(2).progreso[hot].sonda.off===true && g.saves.get(0).progreso[hot].sonda.off===false");p.reload();r("window.g=VOYAGER;window.s=g.play;steps(3);g.startGame(g.saves.get(2));steps(2);window.visit=k=>s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='planeta'&&b.type===k&&(k==='garden'||b.danger===2)),false);void 0");require(p,"s.post.state==='inactiva' && s.post.hp===0")
    r("g.startGame(g.saves.get(1));visit('scorched');steps(2)");require(p,"s.post.hp===15 && s.post.state==='patrulla'");r("s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='luna'),false);steps(1)");require(p,'!s.post');r("visit('garden');steps(1)");require(p,'!s.post');print('Sonda: anuncia, pulsa, daña escudo, abandona persecución, recibe disparos, persiste apagada tras viaje/recarga, sólo rearme manual y sin abono remoto en la mochila. Sin sondas en pradera/luna.')

def controller(p):
    p.evaluate(INIT)
    r=p.evaluate;r("g.startGame();steps(3);trace();window.pad={connected:true,mapping:'standard',index:0,id:'QA',buttons:Array.from({length:17},()=>({pressed:false})),axes:[0,0,0,0]};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});steps(2);window.bt=(i)=>{pad.buttons[i].pressed=true;steps(1);pad.buttons[i].pressed=false;steps(2)};bt(6);pad.axes[2]=-1;pad.axes[3]=-.15;steps(2);pad.buttons[7].pressed=true;steps(14)");require(p,"s.sia.mode==='fuego'&&shots.length===2&&s.player.facing===-1&&s.field.bolts.every(b=>b.vx<0)");r('pad.buttons[7].pressed=false;steps(1);bt(8);bt(6);bt(7)');require(p,"s.invOpen&&s.sia.mode==='fuego'&&shots.length===2");r('bt(8)');print('Mando emulado: LT conmuta, stick derecho apunta a izquierda y RT repite; LT/RT de inventario no disparan ni conmutan.')

def mobile(p,ctx,shots):
    r=p.evaluate;cdp=ctx.new_cdp_session(p)
    def dispatch(k,pts):cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':xy[0],'y':xy[1],'id':i+1} for i,xy in enumerate(pts)]});r('steps(2)')
    xy=r('screen(s.hud.toolRect.x+62,s.hud.toolRect.y+9)');dispatch('touchStart',[xy]);dispatch('touchEnd',[]);require(p,"s.sia.mode==='fuego'&&shots.length===0");stick=r('screen(g.touch.stickBase.x+18,g.touch.stickBase.y)');aim=r('screen(g.renderer.width*.70,g.renderer.height*.4)');x=r('s.player.x');dispatch('touchStart',[stick]);dispatch('touchStart',[stick,aim]);r('steps(15)');require(p,'g.touch.pinch===null && g.touch.stick.active && g.touch.aim.down && shots.length>=2');assert r('s.player.x')!=x;shot(p,shots,'01-equipo-tactil');dispatch('touchEnd',[]);require(p,'!g.touch.aim.down');print('Táctil: selector separado de B y disparo sostenido mientras el stick mueve a EVA.')

def cargo_migration(browser,root,base,current,net,errors):
    # Un solo origen de prueba. No se extrapola el almacenamiento entre distintos adjuntos de un mensajero.
    ctx=browser.new_context(offline=True);ctx.add_init_script('window.requestAnimationFrame=()=>0;');p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));ctx.on('request',lambda r:net.append(r.url) if r.url.startswith(('https:','http:')) else None)
    path=root/'transicion.html'
    def opened(xdc):
        with ZipFile(xdc) as z:path.write_bytes(z.read('index.html'))
        p.goto('about:blank');p.goto(path.as_uri());p.evaluate('window.g=VOYAGER;window.s=g.play;void 0')
    opened(base);q=p.evaluate;q("g.state.seed=123456789;g.startGame();s.inventario.load({slots:[null,'wood:33',null,'crystal:4']});s.inventario.favorite(3);s.bodega.slots[29]={id:'stone',n:47,fav:true};s.saveToSlot(0);g.startGame();s.inventario.add('seeds',6);s.saveToSlot(1)");state=lambda:q('[s.inventario.toJSON(),s.bodega.toJSON()]');old1=state();q('g.startGame(g.saves.get(0))');old0=state()
    opened(current);q('g.startGame(g.saves.get(0))');assert state()==old0 and q("s.sia.mode==='broca'&&s.sia.heat===0&&s.ship.cargo===s.bodega");q('g.startGame(g.saves.get(1))');assert state()==old1 and q('s.bodega.total()===0');ctx.close();print('Guardado 0.26 → 0.27: mismas pilas, huecos y favoritos del saco y de la bodega en dos ranuras; equipo inicial frío.')

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--referencia',type=Path);a.add_argument('--base',type=Path);a.add_argument('--shots',type=Path);a=a.parse_args()
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        root=Path(d)
        with ZipFile(a.xdc) as z:
            assert z.testzip() is None and set(z.namelist())=={'index.html','icon.png','manifest.toml'};vers=tomllib.loads(z.read('manifest.toml').decode())['version'];(root/'index.html').write_bytes(z.read('index.html'))
        (root/'webxdc.js').write_text('/* sin puente */');b=pw.chromium.launch();net=[];errors=[]
        def page(w,h,touch=False):
            ctx=b.new_context(offline=True,viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=1);ctx.add_init_script(CLOCK);ctx.on('request',lambda req:net.append(req.url) if req.url.startswith(('http:','https:')) else None);p=ctx.new_page();p.on('pageerror',lambda err:errors.append(str(err)));p.goto((root/'index.html').as_uri());p.evaluate(INIT);assert p.evaluate('g.version')==vers;return ctx,p
        c,p=page(1440,810);art(p,a.referencia);thermal(p,a.shots);encounters(p,a.shots);controller(p);c.close()
        for w,h in [(844,390),(480,255)]:
            c,p=page(w,h,True);mobile(p,c,a.shots if w==844 else None);c.close()
        if a.base:cargo_migration(b,root,a.base,a.xdc,net,errors)
        assert not net and not errors,(net,errors);print('XDC',vers,'Chromium',b.version,'sin red ni excepciones JavaScript');b.close()
if __name__=='__main__':main()
