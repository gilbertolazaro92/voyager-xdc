#!/usr/bin/env python3
"""RI-01: entradas del juego para recorrer muelle y banco, comprar y volver a bordo. El saldo inicial del recorrido se provisiona como parte de la visita."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from pradera_web import unpack


def bag(q):
    if q.mode=='touch':q.hit('g.touch.buttons.M')
    elif q.mode=='pad':q.pad(8)
    else:q.key('i')
    q.ok('s.invOpen')
def clickpack(q,key):q.hit('s.invUi.targets.find(r=>r.key==='+json.dumps(key)+')')
def dialog(q,key):q.hit('s.supplyModal.rects.find(r=>r.key==='+json.dumps(key)+')')

def bench(q):
    r=q.r;r("g.state.seed=123456789;g.startGame();s.inventario.add('iolite',30);s.workshop.credits=20;s.ship.arrive(s.player);steps(4)");q.act('S');q.travel('S0');q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('M-01');q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-18");return r('s.captureState()')

def without_pointer(q,rec):
    # Ningún clic: retícula D-pad o flechas, X/F abre acciones, R1/R abre Alondra.
    r=q.r;r('v=>g.startGame(v)',rec);q.tick(3)
    def push(key,i):q.pad(i) if q.mode=='pad' else q.key(key)
    def accept():push('Enter',0)
    def bag_toggle():push('i',8)
    q.act('B');accept();q.ok("s.inventario.count('reactorCore')===1&&!s.reactor.installed");push('Escape',1)
    q.door('D0');q.advance('s.ship.doorFoot');q.act('B');q.wait("s.yard.stage==='berth'");bag_toggle();q.ok('s.invOpen')
    i=r("s.inventario.slots.findIndex(a=>a?.id==='reactorCore')");
    for _ in range(i//4):push('ArrowDown',13)
    for _ in range(i%4):push('ArrowRight',15)
    push('f',2);push('ArrowRight',15);accept();q.ok("s.reactor.installed&&!s.inventario.has('reactorCore')");push('r',5);push('f',2);push('ArrowLeft',14);accept();q.ok("s.supplyModal?.kind==='systems'");push('Escape',1);q.ok("s.invOpen&&s.pack.bank==='ship'");bag_toggle();q.ok('!s.invOpen')

def exchange(q,rec,full):
    r=q.r;r('v=>g.startGame(v)',rec);q.tick(3);q.ok("s.yard.node==='M-01'&&s.yard.near().to==='coreCradle'&&!s.reactor.installed");q.act('B');q.ok("s.supplyModal?.kind==='shipyard'");q.photo('44-taller');dialog(q,'buyCore');q.ok("s.workshop.credits===0&&!s.inventario.has('iolite')&&s.inventario.count('reactorCore')===1&&!s.reactor.installed");dialog(q,'buyCore');q.ok("s.inventario.count('reactorCore')===1&&s.supplyModal.msg==='coreOwned'");dialog(q,'back');bag(q);i=r("s.inventario.slots.findIndex(a=>a?.id==='reactorCore')");clickpack(q,'slot:'+str(i));clickpack(q,'install');q.ok("!s.reactor.installed&&!!s.pack.note&&s.inventario.has('reactorCore')");clickpack(q,'close')
    q.door('D0');q.advance('s.ship.doorFoot');q.act('B');q.wait("s.yard.stage==='berth'");bag(q);clickpack(q,'slot:'+str(i));clickpack(q,'install');q.ok("s.reactor.installed&&!s.inventario.has('reactorCore')");clickpack(q,'tab:ship');clickpack(q,'systems');q.ok("s.supplyModal?.kind==='systems'&&s.ship.aboard");q.photo('44-sistemas');dialog(q,'back');q.ok("s.invOpen&&s.pack.bank==='ship'");clickpack(q,'close');fitted=r('s.captureState()')
    if full:
        r('s.saveToSlot(1)');q.p.reload();r(INIT);r('g.startGame(g.saves.get(1));steps(4)');q.ok("s.reactor.installed&&s.ship.aboard&&!s.bodega.has('reactorCore')");q.act('A');q.wait('s.ship.canNavigate');q.act('S');q.travel('P0');q.ok("s.reactor.installed&&!s.yard");r('s.saveToSlot(2);g.startGame(g.saves.get(2))');q.ok('s.reactor.installed');r('g.startGame()');q.ok("!s.reactor.installed&&!s.inventario.has('reactorCore')&&!s.workshop.credits")
    return fitted

def old_room(pw,old,new,d,errors):
    f=d/'old-room.html';unpack(old,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,None);r=q.r
    r("g.state.seed=77881;g.startGame();s.inventario.add('iolite',13);s.workshop.credits=7;s.ship.arrive(s.player);steps(4)");q.act('S');q.travel('S0');q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('H0');q.door('B');q.door('B-01');q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x");q.ok("!s.yard.def.nodes['M-01']&&s.yard.near()?.to==='bench'");r('s.saveToSlot(1)');sig="[s.yard.node,s.player.x,s.player.y,s.yard.cell,s.ship.doorFoot,s.inventario.toJSON(),s.workshop,[...s.yard.seen]]";before=r(sig)
    unpack(new,f);q.p.goto('about:blank');q.p.goto(f.as_uri());r(INIT);r('g.startGame(g.saves.get(1));steps(4)');assert r(sig)==before;q.ok("s.yard.near()?.to==='bench'&&!s.reactor.installed&&!s.inventario.has('reactorCore')");q.door('B');q.door('H0');q.door('D0');q.door('M-01');q.ctx.close();b.close();print('Ranura anterior de B-01: mismas botas, banco, pasarela, iolitas, créditos y exploración. M-01 accesible después de la actualización.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path,help='XDC anterior sin M-01, por ejemplo 0.43');ap.add_argument('--shots',type=Path);ap.add_argument('--visita',type=Path);ap.add_argument('--instalado',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';print('XDC',unpack(a.xdc,f),flush=True);f.with_name('webxdc.js').write_text('');b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots);rec=bench(q);fitted=exchange(q,rec,True);without_pointer(q,rec);q.ctx.close();q=Run(b,f,'pad',errors,None);without_pointer(q,rec);q.ctx.close();b.close();print('Recorrido completo también sólo con teclado y sólo con mando estándar.',flush=True);print('Muelle → M-01 → compra conjunta → instalación rechazada a pie → regreso por la rampa → instalación y ficha Sistemas. Carga en muelle y en órbita, nueva partida independiente.',flush=True);b=pw.webkit.launch();q=Run(b,f,'touch',errors,None);q.r("g.i18n.setLanguage('en')");exchange(q,rec,False);q.ctx.close();b.close();assert not errors,errors;print('WebKit táctil EN: mismo circuito desde el banco, sin teclado ni red.',flush=True)
        if a.base:old_room(pw,a.base,a.xdc,Path(d),errors);assert not errors,errors
        for path,val in [(a.visita,rec),(a.instalado,fitted)]:
            if path:path.write_text(json.dumps(val,separators=(',',':'))+'\n')
if __name__=='__main__':main()
