#!/usr/bin/env python3
"""Partidas reales del XDC anterior y excursión a pie en el XDC nuevo; no se inyecta ninguna visita en el cliente."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from agua_web import raw

CONT="if(g.title.access.buttons.has('play')){g.title.access.buttons.get('play').click();steps(1);}g.title.access.buttons.get('continue').click();if(g.desk?.active){const a=document.querySelector('#saveDesk [data-task=accept]');if(!a)throw Error('Carga bloqueada');a.click();}for(let i=0;i<65&&g.portal.active;i++)steps(1);if(g.portal.active)throw Error('Portal detenido')"
TRACE="""([kind,n])=>{const result=[];for(let i=0;i<n;i++){steps(1);if(i<48 || i%9===0)result.push(s.planet[kind].snapshot());}return result;}"""
HOME="""()=>{let id=s.cuerpo.id,other=s.sistema.bodies.find(b=>b.kind==='luna'&&b.id!==id);s.ship.arrive(s.player);s.empezarViaje(other.id);until(()=>!s.viaje);if(s.cuerpo.id!==other.id)throw Error('No llegó a la luna');s.empezarViaje(id);until(()=>!s.viaje);if(s.cuerpo.id!==id)throw Error('Sin regreso');}"""

def migration(q,html,new):
    original=q.r('g.saves.key');r=q.r;q.ok("g.version==='0.53.0'")
    r("g.state.seed=74;g.startGame();steps(7);s.planet.mine(381,158);s.inventario.add('wood',3);s.saveToSlot(1)");q.ok("s.cuerpo.name==='TARIRA-119'&&!s.planet.tileAt(381,158)")
    r("g.state.seed=141;g.startGame();steps(7);s.planet.mine(179,166);steps(5);s.saveToSlot(2)");q.ok('s.planet.water.active.size>0 && s.planet.water.phase>0');mid=r('s.planet.water.snapshot()');old=r('localStorage.getItem(g.saves.key)');expect=r(TRACE,['water',160]);html.write_bytes(new);q.p.reload();r(INIT);r(CONT);q.ok("['0.53.8','0.54.0'].includes(g.version) && s.cuerpo.name==='ORBEDA-911' && !s.planet.lava && !s.planet.tileAt(179,166)");assert r('s.planet.water.snapshot()')==mid and r(TRACE,['water',160])==expect
    r('g.startGame(g.saves.get(1))');q.ok("s.cuerpo.name==='TARIRA-119' && !s.planet.water && !s.planet.lava && !s.planet.tileAt(381,158) && s.inventario.count('wood')===3");r(HOME);q.ok("s.cuerpo.name==='TARIRA-119' && !s.planet.lava && !s.planet.tileAt(381,158)");assert r('k=>localStorage.getItem(k)',original)==old
    print('  0.53.0 → '+r('g.version')+': 160 pasos del agua idénticos, incluidas cola y fase; ni lava nueva en el planeta caliente ya visitado ni cambios en las ranuras manuales.',flush=True)
    return old

def natural(q,mode):
    r=q.r;__import__('partidas_web').play(q,'load');q.hit('g.title.bearingRect');q.p.locator('#bearingValue').fill('V1-22-G00');q.p.locator('#bearingOK').click();q.tick(84)
    q.ok("s.cuerpo.name==='TARIRA-119' && !s.planet.water && s.planet.lava?.cells.size===73 && !s.planet.lava.active.size && !s.alcaudon.installed && !s.inventario.total()")
    r('''()=>{window.world=(x,y)=>{const v=g.renderer,b=g.canvas.getBoundingClientRect(),d=__modules['src/game/util.js'].wrapDelta(s.cam.x,x,s.planet.width);return [b.x+d*b.width/v.worldW,b.y+(y-s.cam.y)*b.height/v.worldH]};window.finger=(a,type,id)=>g.canvas.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:id,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:a[0],clientY:a[1]}));window.stick=()=>xy({x:g.touch.stickBase.x-30,y:g.touch.stickBase.y});}''')
    if mode=='touch':r("finger(stick(),'pointerdown',5)")
    else:q.p.keyboard.down('ArrowLeft')
    r('until(()=>s.player.x<=383.0*16,670)')
    if mode=='touch':r("finger(stick(),'pointerup',5)")
    else:q.p.keyboard.up('ArrowLeft')
    q.tick(36);q.ok('Math.abs(s.player.x/16-382)<2');q.photo('01-ribera-'+mode)
    pre=r('s.planet.lava.snapshot()');pt=r('world(381.5*16,158.5*16)');q.ok('s.planet.lava.at(157*s.planet.widthTiles+381)===16 && s.planet.tileAt(381,158)===4')
    if mode=='touch':r("a=>finger(a,'pointerdown',2)",pt)
    else:q.p.mouse.move(*pt);q.p.mouse.down()
    q.tick(2);q.ok("s.minando?.tx===381 && s.minando.ty===158");r('until(()=>!s.planet.tileAt(381,158),80)');
    if mode=='touch':r("a=>finger(a,'pointerup',2)",pt)
    else:q.p.mouse.up()
    r('until(()=>s.planet.lava.at(158*s.planet.widthTiles+381)>0,80)');q.tick(2);mid=r('s.planet.lava.snapshot()');assert mid['mass']==pre['mass']==1168 and mid['c']!=pre['c'] and mid['t']>0 and mid['q'],mid
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.tick(60);q.ok('s.paused');assert r('s.planet.lava.snapshot()')==mid
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('!s.paused');mid=r('s.planet.lava.snapshot()');r('s.saveToSlot(0)');q.ok('s.inventario.total()===1');assert r('g.saves.get(0).progreso[s.cuerpo.id].lava')==mid;q.photo('02-brecha-'+mode)
    trace=r(TRACE,['lava',360]);q.p.reload();r(INIT);r(CONT);assert r('s.planet.lava.snapshot()')==mid and r(TRACE,['lava',360])==trace;q.ok('s.inventario.total()===1 && !s.planet.tileAt(381,158)');q.ok('s.planet.lava.snapshot().mass===1168');r('until(()=>!s.planet.lava.active.size,7200)');end=r('s.planet.lava.snapshot()');assert not end['q'] and end['mass']==1168,end
    r(HOME);assert r('s.planet.lava.snapshot()')==end;print(' ',mode,'· V1-22-G00: ribera a 13 bloques al oeste, una extracción, 1.168 unidades. Pausa inmóvil, ranura de',len(json.dumps(mid,separators=(',',':'))),'caracteres de lava, 360 pasos idénticos y regreso sin rellenar.',flush=True)

def both(q):
    # Sólo el arnés: dos columnas SOBRE una cuenca real, sin cambiar tiles ni el generador de expediciones.
    r=q.r;r('g.startGame(g.saves.get(0));');r("""()=>{const p=s.planet,w=p.widthTiles,spring=p.lava;const {WaterFlow:F}=__modules['src/game/water_flow.js'];const f=p.water=new F(p);spring.other=f;f.other=spring;for(let i=0;i<8;i++){const k=(143+i)*w+380;f.put(k,16);f.wake(k);}steps(5);s.saveToSlot(0)}""");q.ok('s.planet.water.active.size && s.planet.lava.active.size');
    def snap():return r('[s.planet.water.snapshot(),s.planet.lava.snapshot()]')
    def series():return r("""()=>{const p=s.planet,trace=[];for(let i=0;i<270;i++){steps(1);if(i<24||!(i%7))trace.push([p.water.snapshot(),p.lava.snapshot()]);if([...p.water.cells.keys()].some(k=>p.lava.at(k)))throw Error('Solape');}return trace;}""")
    mid=snap();trace=series();q.p.reload();r(INIT);r(CONT);assert snap()==mid and series()==trace;assert all([x['mass'] for x in s]==[128,1168] for s in trace);print('  Ensayo conjunto (sólo banco): recarga real con las dos colas activas; 128 de agua y 1.168 de lava, 270 pasos idénticos y ninguna celda compartida.',flush=True)

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);a.add_argument('--shots',type=Path);v=a.parse_args();err=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();prior=raw(v.base);new=raw(v.xdc)
        for browser,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            # Perfiles aislados para no acumular superficies de Canvas entre expediciones de prueba en WebKit.
            print(browser.name,flush=True);b=browser.launch();f.write_bytes(prior);q=Run(b,f,mode,err,None,stable_origin=True);old=migration(q,f,new);q.ctx.close();b.close()
            b=browser.launch();q=Run(b,f,mode,err,v.shots,stable_origin=True);r=q.r;r('v=>localStorage.setItem(g.saves.key,v)',old);q.p.reload();r(INIT);natural(q,mode);assert [r('g.saves.get(1)'),r('g.saves.get(2)')]==json.loads(old)[1:3];bank=r('localStorage.getItem(g.saves.key)');q.ctx.close();b.close()
            b=browser.launch();q=Run(b,f,mode,err,None,stable_origin=True);r=q.r;r('v=>localStorage.setItem(g.saves.key,v)',bank);q.p.reload();r(INIT);both(q);assert [r('g.saves.get(1)'),r('g.saves.get(2)')]==json.loads(old)[1:3];q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
