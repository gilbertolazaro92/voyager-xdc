#!/usr/bin/env python3
"""Ejercicio completo con entradas DOM/pad. Sin alterar la pista ni sus proyectiles desde la prueba."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from reactor_web import dialog
from vestigios_web import raw

def run(b,f,mode,lang,pics,errors):
    q=Run(b,f,mode,errors,pics);r=q.r
    if mode=='touch':q.p.set_viewport_size({'width':480,'height':255});r('g.resizeForViewport()')
    r('v=>{g.startGame(v);steps(4)}',json.loads((ROOT/'test/fixtures/alcaudon/armeria.json').read_text()));r('l=>g.setLanguage(l)',lang);q.tick(3)
    sig='JSON.stringify([s.alcaudon,s.inventario.toJSON(),s.bodega.toJSON(),s.workshop,s.reactor,s.cuerpo.id,s.yard.node])';before=r(sig)
    def click(k):q.hit(f"s.air.rects.find(r=>r.key==='{k}')")
    def start():
        if mode=='keys':q.key('ArrowLeft');q.key('Enter')
        elif mode=='pad':q.pad(14);q.pad(0)
        else:dialog(q,'sim')
        q.ok("s.air?.phase==='brief'");q.tick(15)
        if mode=='keys':q.key('Enter')
        elif mode=='pad':q.pad(0)
        else:click('start')
    def ptr(which,down):
        r('''([k,d])=>{const t=g.touch, p=k==='stick'?{x:t.stickBase.x+27,y:t.stickBase.y+7}:t.buttons[k],[x,y]=xy(p);g.canvas.dispatchEvent(new PointerEvent(d?'pointerdown':'pointerup',{pointerId:{A:52,B:53,stick:51}[k],pointerType:'touch',buttons:d?1:0,clientX:x,clientY:y,bubbles:true,cancelable:true}))}''',[which,down])
    def hold(k,d):
        if mode=='keys':(q.p.keyboard.down if d else q.p.keyboard.up)({'A':'Space','B':'x','stick':'ArrowRight'}[k])
        elif mode=='pad':r('v=>pad.axes[0]=v',.9 if d else 0) if k=='stick' else r('([i,d])=>btn(i,d)',[0 if k=='A' else 1,d])
        else:ptr(k,d)
    q.act('B');start()
    if r("s.air.phase==='morph'"):
        hold('A',True);hold('B',True);q.tick(100);q.ok("s.air.phase==='morph'&&!s.rigSeen&&!s.air.foes.length&&!s.air.rects.length");q.photo('transformacion-'+lang);q.wait("s.air.phase==='fly'");q.tick(12);q.ok('s.rigSeen&&s.air.stock.laser===36&&s.air.stock.missiles===4&&s.air.stock.shield===50');hold('A',False);hold('B',False);q.tick(3)
    q.wait("s.air?.phase==='fly'");q.tick(40);hold('stick',True);hold('A',True);q.tick(15);hold('B',True);q.tick(6);hold('stick',False);q.photo('simulador-'+lang);q.tick(59);hold('B',False);hold('A',False);q.tick(3);q.ok("s.air.x>95&&s.air.x<=158&&s.air.stock.laser<34&&s.air.stock.missiles===3&&!s.invOpen&&!s.mapaAbierto");assert r(sig)==before
    if mode=='keys':q.key('Escape')
    elif mode=='pad':q.pad(9)
    else:q.hit('g.touch.buttons.P')
    q.ok("s.air.phase==='hold'");q.tick(14);click('exit');q.ok("!s.air&&s.supplyModal.kind==='armory'&&!g.touch.active");
    if r('!!s.rigSeen'):
        start();q.tick(20);q.ok("s.air.phase==='morph'");click('skip');q.ok("s.air.phase==='fly'&&!s.air.foes.length&&s.air.stock.missiles===4");q.key('Escape');q.tick(16);click('exit')
    dialog(q,'back');q.ok("s.yard.walk&&g.touch.active&&!g.touch.yardButtons.includes('A')");assert r(sig)==before;q.ctx.close();print(b.browser_type.name,mode,lang,': stick y láser simultáneos, misil por flanco, pausa y salida con recursos intactos.',flush=True)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        f=Path(td)/'index.html';f.write_bytes(raw(a.xdc));f.with_name('webxdc.js').touch()
        for engine,modes in [('chromium',[('keys','es'),('pad','en')]),('webkit',[('touch','en')])]:
            b=getattr(pw,engine).launch()
            for mode,lang in modes:run(b,f,mode,lang,a.shots,errors)
            b.close()
    assert not errors,errors;print('Sin red ni excepciones JavaScript.')
if __name__=='__main__':main()
