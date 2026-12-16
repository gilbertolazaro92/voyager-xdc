#!/usr/bin/env python3
"""Expedición normal a la tundra, sin módulos prestados. La broca trabaja sobre fondo real, la partida usa ranuras nativas."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from agua_web import raw
from lava_web import CONT,HOME
RUMBO='V1-2X-G00'
SCRIPTS='''()=>{window.topI=163*16;window.iceState=()=>[s.planet.water.snapshot(),s.planet.sheet?.snapshot()||null];window.point=(wx,wy)=>{const r=g.renderer,b=g.canvas.getBoundingClientRect();return [b.x+__modules['src/game/util.js'].wrapDelta(s.cam.x,wx,s.planet.width)*b.width/r.worldW,b.y+(wy-s.cam.y)*b.height/r.worldH]};window.finger=(a,type,id)=>g.canvas.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:id,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:a[0],clientY:a[1]}));window.stick=(dx,dy)=>xy({x:g.touch.stickBase.x+dx*34,y:g.touch.stickBase.y+dy*34});}'''
TRACE="""n=>{const a=[];for(let i=0;i<n;i++){steps(1);if(i<32||!(i%13))a.push(iceState());}return a;}"""

def direction(q,mode,dx,dy,down):
    if mode=='touch':q.r(f"finger(stick({dx},{dy}),'{('pointerdown' if down else 'pointerup')}',7)")
    else:(q.p.keyboard.down if down else q.p.keyboard.up)('ArrowLeft' if dx<0 else 'ArrowRight' if dx>0 else 'ArrowUp')

def route(q,mode,photo=True):
    r=q.r;__import__('partidas_web').play(q,'load');q.hit('g.title.bearingRect');q.p.locator('#bearingValue').fill(RUMBO);q.p.locator('#bearingOK').click();q.tick(84);r(SCRIPTS)
    q.ok("s.cuerpo.name==='NOXAXI-939' && !s.alcaudon.installed && !s.inventario.total() && !s.planet.lava");q.ok('s.planet.sheet.locked.size===4&&s.planet.water.snapshot().mass===224');direction(q,mode,-1,0,True);r('until(()=>s.player.x/16<=136.11,690)');direction(q,mode,-1,0,False);q.tick(46)
    q.ok('s.player.x/16>134.8&&s.player.x/16<136.2 && Math.abs(s.player.y-topI)<.035 && s.player.onGround && s.planet.surfaceAt(s.player.x)>=topI+32');q.ok('s.planet.water.at(164*s.planet.widthTiles+135)===16 && !s.planet.sheet.locked.has(164*s.planet.widthTiles+135)');
    if photo:q.photo('01-placa-'+mode)

def migrate(q,html,new):
    original=q.r('g.saves.key');r=q.r;r("g.state.seed=105;g.startGame();steps(4);s.planet.mine(145,s.planet.heightMap[145]+1);s.inventario.add('wood',3);s.saveToSlot(2)");old=r("[g.version,s.planet.water?.snapshot()||null,s.planet.sheet?.snapshot()||null,s.progresoActual().excavado,localStorage.getItem(g.saves.key)]");html.write_bytes(new);q.p.reload();r(INIT);r(CONT);q.ok("s.cuerpo.name==='NOXAXI-939'&&s.inventario.count('wood')===3");assert r('k=>[s.planet.water?.snapshot()||null,s.planet.sheet?.snapshot()||null,s.progresoActual().excavado,localStorage.getItem(k)]',original)==old[1:];r(HOME);assert r('[s.planet.water?.snapshot()||null,s.planet.sheet?.snapshot()||null]')==old[1:3];assert r('k=>localStorage.getItem(k)',original)==old[4];print(' ',old[0],'→',r('g.version'),': relieve excavado, agua, placa previa (si existía) y bytes de las ranuras intactos; regreso sin resembrar.',flush=True)

def lake(q,mode):
    r=q.r;route(q,mode);initial=r('iceState()');r('s.saveToSlot(0)');q.p.reload();r(INIT);r(CONT);r(SCRIPTS);assert r('iceState()')==initial;q.ok('s.player.onGround && Math.abs(s.player.y-topI)<.035');q.tick(48);
    # Bajo el extremo derecho de la placa, al alcance real de las botas. Un solo bloque, no se mina el hielo superficial.
    pt=r('point(137.5*16,165.5*16)');
    if mode=='touch':r("a=>finger(a,'pointerdown',3)",pt)
    else:q.p.mouse.move(*pt);q.p.mouse.down()
    q.tick(2);assert r('s.minando?.tx===137 && s.minando.ty===165'),r('[s.player.x/16,s.player.y/16,s.rayo,s.minando,s.sia.mode,s.sia.waitRelease,s.paused,s.ship.phase,g.portal.active,g.controls.aimHeld(),g.controls.aim(),g.worldVisible]');r('until(()=>!s.planet.tileAt(137,165),110)');
    if mode=='touch':r("a=>finger(a,'pointerup',3)",pt)
    else:q.p.mouse.up()
    q.tick(1);mid=r('iceState()');assert mid[0]['mass']==224 and mid[0]['q'] and mid[1] and mid[1]['q'],mid;q.ok('!s.planet.sheet.locked.has(163*s.planet.widthTiles+137) && s.inventario.total()===1');q.photo('02-desague-'+mode)
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.tick(65);q.ok('s.paused');assert r('iceState()')==mid;q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('!s.paused');mid=r('iceState()');r('s.saveToSlot(1)');slots=r('localStorage.getItem(g.saves.key)')
    trace=r(TRACE,300);q.p.reload();r(INIT);r(CONT);r(SCRIPTS);assert r('iceState()')==mid and r(TRACE,300)==trace;q.ok('!s.planet.tileAt(137,165) && s.inventario.total()===1');end=r('iceState()');r(HOME);assert r('iceState()')==end and r('localStorage.getItem(g.saves.key)')==slots
    print(' ',mode,'· 13 bloques al oeste, cuatro placas sostenidas por agua, una extracción, 224 unidades. Pausa, recarga a medio desagüe y 300 pasos idénticos; viaje sin reponer el hueco.',flush=True)

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);a.add_argument('--shots',type=Path);v=a.parse_args();err=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();new=raw(v.xdc);prior=raw(v.base)
        for e,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            print(e.name,flush=True);f.write_bytes(prior);b=e.launch();q=Run(b,f,mode,err,None,stable_origin=True);migrate(q,f,new);q.ctx.close();b.close()
            b=e.launch();q=Run(b,f,mode,err,v.shots,stable_origin=True);lake(q,mode);q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
