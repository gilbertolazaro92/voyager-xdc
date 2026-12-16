#!/usr/bin/env python3
"""Misma caída jugada sobre una placa natural en 0.53.2 y 0.53.3. Registro de vuelo de las botas, no una animación forzada."""
import argparse,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from agua_web import raw
from hielo_web import route,direction,SCRIPTS,CONT

def lift(q,mode):
    direction(q,mode,0,-1,True);q.r('until(()=>s.player.y<topI-5.1*16,550)');direction(q,mode,0,-1,False)
    return q.r('''()=>{let peak=s.player.y;for(let j=0;j<200;j++){steps(1);peak=Math.min(peak,s.player.y);if(s.player.vy>5)return (topI-peak)/16;}throw Error('Jet no pasó el ápice');}''')

def through(q,mode,shots=False):
    r=q.r;r('''()=>{window.audit=[];window.one=()=>{steps(1);const p=s.player;window.audit.push([p.x,p.y,p.vy,p.health,p.onGround,s.planet.sheet.flash?.t??-1,s.planet.sheet.snapshot(),s.planet.water.snapshot()]);};for(let j=0;j<200&&!s.planet.sheet.flash;j++)one();}''');q.ok('s.planet.sheet.flash && !s.player.onGround && s.player.vy>0 && s.planet.sheet.locked.size===2');r('for(let j=0;j<10;j++)one()');
    if shots:q.photo('03-fractura-'+mode)
    r('while(audit.length<300)one()');q.ok('s.player.onGround && s.player.y>topI+31 && s.planet.sheet.locked.size===2 && s.planet.water.snapshot().mass===224 && !s.inventario.total()');return r('audit')

def flight(q,mode,html,new):
    original=q.r('g.saves.key');r=q.r;route(q,mode,False);q.ok("g.version==='0.53.2'");r('s.saveToSlot(2)');safe=r('g.saves.get(2)');peak=lift(q,mode);assert peak>5,peak;r('s.saveToSlot(0)');oldbank=r('localStorage.getItem(g.saves.key)');q.ok("!g.saves.get(0).player.onGround");q.wait('s.player.onGround');q.ok('s.planet.sheet.locked.size===4&&Math.abs(s.player.y-topI)<.03');
    html.write_bytes(new);q.p.reload();r(INIT);r(CONT);r(SCRIPTS);q.ok("g.version===window.VOYAGER_VERSION&&!s.player.onGround&&s.planet.sheet.locked.size===4");assert r('k=>localStorage.getItem(k)',original)==oldbank;q.tick(2);r('s.saveToSlot(0)');mid=r('g.saves.get(0).player');assert isinstance(mid.get('iceApex'),(int,float)) and not mid['onGround'];a=through(q,mode)
    q.p.reload();r(INIT);r(CONT);r(SCRIPTS);assert r('s.player.iceApex')==mid['iceApex'];assert through(q,mode,True)==a
    # En el agua, las dos columnas de apoyo se mantienen abiertas más tiempo que la espera térmica.
    q.ok('!s.planet.sheet.locked.has(163*s.planet.widthTiles+135) && !s.planet.sheet.locked.has(163*s.planet.widthTiles+136)');q.photo('04-brecha-'+mode);r('s.saveToSlot(1)');hole=r('iceState()');q.p.reload();r(INIT);r(CONT);r(SCRIPTS);assert r('iceState()')==hole;q.tick(150);q.ok('s.planet.sheet.locked.size===2');
    direction(q,mode,0,-1,True);r('until(()=>s.player.y<topI-3.1*16,580)');direction(q,mode,0,-1,False);direction(q,mode,1,0,True);r('until(()=>s.player.x/16>=139.15,410)');direction(q,mode,1,0,False);q.tick(245);q.ok('s.planet.sheet.locked.size===4 && s.planet.water.snapshot().mass===224&&s.inventario.total()===0&&s.planet.rotos.size===0');q.photo('05-rehielo-'+mode);assert r('g.saves.get(2)')==safe
    # Banco de cotas: colocar sólo al actor en alturas medidas. El contacto, la máscara y el paso de física son del XDC.
    r('g.startGame(g.saves.get(2));steps(5)');r(SCRIPTS);res=r('''()=>{const e=s.player,p=s.planet,out=[];for(const h of [4.99,5,5+1/1024]){e.x=135.5*16;e.y=topI-h*16;e.vx=e.vy=0;e.iceApex=null;e.fallStartY=e.y;e.onGround=false;e.prep=e.power=e.buffer=0;for(let i=0;i<400&&!e.onGround;i++)steps(1);out.push([h,p.sheet.locked.size,Math.abs(e.y-topI)<.025,p.water.snapshot().mass]);}return out;}''');assert [v[1:] for v in res]==[[4,True,224],[4,True,224],[3,False,224]],res
    print(' ',mode,'· misma caída de %.3f bloques:'%peak,'0.53.2 sostiene; 0.53.3 abre sólo 135/136, sigue hasta el fondo y no da recursos. 300 pasos reproducibles tras guardar en el aire. Brecha abierta con EVA dentro y cuatro tapas al salir.',flush=True);print('  Frontera real del XDC (bloques, tapas, sobre la superficie, masa):',res,flush=True)

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);a.add_argument('--shots',type=Path);v=a.parse_args();err=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();prior=raw(v.base);new=raw(v.xdc)
        for e,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            print(e.name,flush=True);f.write_bytes(prior);b=e.launch();q=Run(b,f,mode,err,v.shots,stable_origin=True);flight(q,mode,f,new);q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
