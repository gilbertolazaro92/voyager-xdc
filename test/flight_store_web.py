#!/usr/bin/env python3
"""Mostradores reales M-02/M-01 y migración de una ranura escrita por la edición anterior, sin red."""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import Run, ROOT
from reactor_web import dialog
from vestigios_web import raw
from canje_web import save, load

def shop(b,f,errors,pics,mode,lang):
    q=Run(b,f,mode,errors,pics,stable_origin=True);r=q.r
    if mode=='touch':q.p.set_viewport_size({'width':480,'height':255});r('g.resizeForViewport()')
    r('v=>{g.startGame(v);steps(3)}',json.loads((ROOT/'test/fixtures/alcaudon/armeria.json').read_text()));r('l=>g.setLanguage(l)',lang);q.tick(3)
    q.ok("s.yard.near().to==='magazine'");q.act('B');q.ok("s.supplyModal.kind==='armory'");q.photo('armeria-'+lang)
    if mode=='touch':dialog(q,'one');dialog(q,'missiles');dialog(q,'one')
    elif mode=='pad':q.pad(15);q.pad(0);q.pad(13);q.pad(0)
    else:q.key('ArrowRight');q.key('Enter');q.key('ArrowDown');q.key('Enter')
    assert r('[s.alcaudon.laser,s.alcaudon.missiles,s.workshop.credits]')==[21,4,10]
    if mode=='touch':dialog(q,'back')
    elif mode=='pad':q.pad(1)
    else:q.key('Escape')
    q.door('D0');q.door('M-01');q.advance("s.yard.cell.anchors[1].x-10");q.act('B');q.ok("s.supplyModal.kind==='shipyard'")
    if mode=='touch':dialog(q,'page:shrike');dialog(q,'repair')
    elif mode=='pad':q.pad(13);q.pad(0)
    else:q.key('ArrowDown');q.key('Enter')
    q.ok("s.supplyModal.kind==='repair'&&s.alcaudon.hull===76&&s.workshop.credits===10");q.photo('presupuesto-'+lang)
    if mode=='touch':dialog(q,'all')
    elif mode=='pad':q.pad(14);q.pad(0)
    else:q.key('ArrowLeft');q.key('Enter')
    q.ok('s.alcaudon.hull===76&&s.workshop.credits===10&&!s.supplyModal.receipt');dialog(q,'one');q.ok("s.alcaudon.hull===76&&s.workshop.credits===10&&s.inventario.count('iron')===1&&s.inventario.count('copper')===2");dialog(q,'back');q.ok("s.supplyModal.kind==='shipyard'&&s.supplyModal.page==='shrike'");dialog(q,'page:reactor');q.ok("s.supplyModal.page==='reactor'");q.ctx.close();print(b.browser_type.name,mode,lang,'M-02 → M-01: 2 lotes por 2 CR, faltan metales no favoritos, no se cobra; vuelta a RI-01.',flush=True)

def migrate(b,f,errors,current,base):
    f.write_bytes(raw(base));q=Run(b,f,'keys',errors,None,stable_origin=True);r=q.r;r('v=>{g.startGame(v);steps(4)}',json.loads((ROOT/'test/fixtures/alcaudon/cabina.json').read_text()));old=r("JSON.stringify(s.yard.cell.doors)");save(q,0);slots=r('localStorage.getItem(g.saves.key)');prior=json.loads(slots)[0];f.write_bytes(current);q.p.goto('about:blank');q.p.goto(q.url);load(q);now=r('s.captureState()');assert all(prior[k]==now[k] for k in ['inventory','cargo','reactor','alcaudon','workshop','cuerpo','galaxy']);assert slots==r('localStorage.getItem(g.saves.key)');assert all(x in r('s.yard.cell.doors') for x in json.loads(old));q.ctx.close();print('Ranura anterior: puertas históricas, carga, AC-01 y RI-01 intactos; sin reescritura.',flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');p.add_argument('--base',type=Path);p.add_argument('--shots',type=Path);p.add_argument('--motor',choices=['ambos','chromium','webkit'],default='ambos');a=p.parse_args();errors=[];cur=raw(a.xdc)
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        f=Path(td)/'index.html';f.with_name('webxdc.js').touch()
        for name in (['chromium','webkit'] if a.motor=='ambos' else [a.motor]):
            f.write_bytes(cur);b=getattr(pw,name).launch();
            for mode,lang in ([('keys','es'),('pad','en')] if name=='chromium' else [('touch','en')]):shop(b,f,errors,a.shots,mode,lang)
            if a.base and name=='chromium':migrate(b,f,errors,cur,a.base)
            b.close()
    assert not errors,errors;print('Sin red ni excepciones JavaScript.')
if __name__=='__main__':main()
