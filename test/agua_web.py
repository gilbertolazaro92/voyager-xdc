#!/usr/bin/env python3
"""Un rumbo jugable sin preparar inventario: llegar andando, perforar con el control real, guardar en pleno derrame y continuar."""
import argparse,json,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT

def raw(p):
    with ZipFile(p) as z:return z.read('index.html')

def trial(b,html,new,prior,mode,shots,err):
    html.write_bytes(prior or new);q=Run(b,html,mode,err,shots,stable_origin=True);r=q.r
    if prior:
        original=q.r('g.saves.key');old=r('''()=>{g.state.seed=141;g.startGame();steps(5);let p=s.planet;let x=p.spawnTileX,y=p.heightMap[x]+2;p.mine(x,y);s.inventario.add('wood',3);s.saveToSlot(2);return [localStorage.getItem(g.saves.key),s.cuerpo.id,x,y]}''');html.write_bytes(new);q.p.reload();r(INIT)
        r("if(g.title.access.buttons.has('play')){g.title.access.buttons.get('play').click();steps(1);}g.title.access.buttons.get('continue').click();if(g.desk?.active){const a=document.querySelector('#saveDesk [data-task=accept]');if(!a)throw Error('Carga bloqueada');a.click();}for(let i=0;i<65&&g.portal.active;i++)steps(1);if(g.portal.active)throw Error('Portal detenido')");q.ok("!s.planet.water && s.inventario.count('wood')===3");q.ok(f's.cuerpo.id==="{old[1]}" && s.planet.tileAt({old[2]},{old[3]})===0');assert r('k=>localStorage.getItem(k)',original)==old[0];r('g.goToTitle();steps(4)');print('  Ranura previa: misma excavación, mochila y bytes; no se añade agua a ese cuerpo.',flush=True)
    __import__('partidas_web').play(q,'load');q.hit('g.title.bearingRect');q.p.locator('#bearingValue').fill('V1-3X-G00');q.p.locator('#bearingOK').click();q.tick(84)
    q.ok("s.planet.name==='ORBEDA-911' && s.planet.water?.cells.size===16 && !s.planet.water.active.size && !s.alcaudon.installed");q.ok('s.inventario.total()===0');
    if prior:assert r('k=>localStorage.getItem(k)',original)==old[0]
    r('''()=>{window.world=(x,y)=>{const v=g.renderer,b=g.canvas.getBoundingClientRect(),d=__modules['src/game/util.js'].wrapDelta(s.cam.x,x,s.planet.width);return [b.x+d*b.width/v.worldW,b.y+(y-s.cam.y)*b.height/v.worldH]};window.pressAt=(xy,type,id)=>g.canvas.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:id,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:xy[0],clientY:xy[1]}));window.snap=()=>s.planet.water.snapshot();window.stick=()=>xy({x:g.touch.stickBase.x-30,y:g.touch.stickBase.y});}''')
    if mode=='touch':r("pressAt(stick(),'pointerdown',5)")
    else:q.p.keyboard.down('ArrowLeft')
    r('until(()=>s.player.x<=180.7*16,570)');
    if mode=='touch':r("pressAt(stick(),'pointerup',5)")
    else:q.p.keyboard.up('ArrowLeft')
    q.tick(40);q.ok('Math.abs(s.player.x/16-180)<2');q.photo('01-orilla-'+mode)
    pre=r('snap()');q.ok('s.planet.tileAt(179,166)!==0 && s.planet.water.at(165*s.planet.widthTiles+179)===16');pt=r('world(179.5*16,166.5*16)')
    if mode=='touch':r("a=>pressAt(a,'pointerdown',2)",pt)
    else:q.p.mouse.move(*pt);q.p.mouse.down()
    q.tick(2);q.ok('s.minando?.tx===179 && s.minando.ty===166');r('until(()=>!s.planet.tileAt(179,166),60)')
    if mode=='touch':r("a=>pressAt(a,'pointerup',2)",pt)
    else:q.p.mouse.up()
    r('until(()=>s.planet.water.at(166*s.planet.widthTiles+179)>0,80)');q.tick(1);
    paused=r('snap()');q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.tick(64);q.ok('s.paused');assert r('snap()')==paused
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('!s.paused');mid=r('snap()');assert mid['c']!=pre['c'] and mid['q'] and mid['mass']==pre['mass']==256,(mid,pre)
    r('s.saveToSlot(0)');assert r('g.saves.get(0).progreso[s.cuerpo.id].water')==mid;q.photo('02-desague-'+mode);num=r('s.inventario.total()');assert num==1,num
    # Cargar tras recargar el navegador, no sólo clonar el modelo en memoria. No hay salto de fase en el portal.
    def anim():return r('''()=>{let trace=[];for(let i=0;i<160;i++){steps(1);if(i<35||!(i%8))trace.push(s.planet.water.snapshot());}return trace;}''')
    trace=anim();q.p.reload();r(INIT);r("if(g.title.access.buttons.has('play')){g.title.access.buttons.get('play').click();steps(1);}g.title.access.buttons.get('continue').click();if(g.desk?.active){const a=document.querySelector('#saveDesk [data-task=accept]');if(!a)throw Error('Carga bloqueada');a.click();}for(let i=0;i<65&&g.portal.active;i++)steps(1);if(g.portal.active)throw Error('Portal detenido')");assert r('s.planet.water.snapshot()')==mid;assert anim()==trace;q.ok('s.inventario.total()===1 && s.planet.tileAt(179,166)===0');
    end=r('s.planet.water.snapshot()');assert not end['q'] and end['mass']==pre['mass'];
    if prior:assert r('g.saves.get(2)')==json.loads(old[0])[2]
    # Autopista de viaje real, sin contacto ni recompensa. Se coloca solamente la nave en órbita para aislar el regreso.
    r('''()=>{const body=s.cuerpo.id, other=s.sistema.bodies.find(b=>b.id!==body);s.ship.arrive(s.player);s.empezarViaje(other.id);until(()=>!s.viaje);s.empezarViaje(body);until(()=>!s.viaje);if(s.cuerpo.id!==body)throw Error('Regreso fallido');}''');assert r('s.planet.water.snapshot()')==end;q.ctx.close()
    print(b.browser_type.name,mode,'· V1-3X-G00, 11 bloques al oeste por controles normales; una extracción, 256 unidades, instantánea activa de',len(json.dumps(mid,separators=(',',':'))),'caracteres y 160 pasos idénticos tras Continuar. Pausa sin consumir caudal y regreso orbital sin rellenar.',flush=True)

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path);a.add_argument('--shots',type=Path);args=a.parse_args();err=[]
    if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();new=raw(args.xdc);old=args.base and raw(args.base)
        for engine,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            b=engine.launch();trial(b,f,new,old,mode,args.shots,err);b.close()
    assert not err,err
if __name__=='__main__':main()
