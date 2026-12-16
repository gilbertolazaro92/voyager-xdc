#!/usr/bin/env python3
"""Compra, cancelación y guardado a pie con tres entradas sobre el XDC, sin red ni saldos prefabricados."""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from pradera_web import unpack
from puestos_web import rect


def run(q, record, lang):
    q.r('v=>{g.startGame(v);steps(5)}', record)
    if q.mode=='touch':q.p.set_viewport_size({'width':480,'height':255})
    q.r('l=>{g.applySize();g.i18n.setLanguage(l);steps(5)}', lang)
    q.ok("s.starId==='G11'&&s.yard.near().to==='drum'&&s.workshop.credits===10&&s.reactor.charge===0")
    pre=q.r('[s.workshop,s.inventario.toJSON(),s.bodega.toJSON(),s.reactor,s.ship.fuel]')
    q.r('s.saveToSlot(0)');q.act('B');q.ok("s.supplyModal.kind==='shop'")
    def accept(key):
        if q.mode=='touch':q.hit(rect(key))
        elif q.mode=='pad':q.pad(0)
        else:q.key('Enter')
    def back():
        if q.mode=='touch':q.hit(rect('back'))
        elif q.mode=='pad':q.pad(1)
        else:q.key('Escape')
    if q.mode!='touch':
        for _ in range(2):
            if q.mode=='pad':q.pad(15)
            else:q.key('ArrowRight')
    accept('oreLots');q.ok("s.supplyModal.kind==='orbeOre'");back()
    assert pre==q.r('[s.workshop,s.inventario.toJSON(),s.bodega.toJSON(),s.reactor,s.ship.fuel]')
    accept('oreLots');q.tick(22);accept('lotBuy')
    ok="s.workshop.credits===0&&s.inventario.count('termoxita')===20&&s.inventario.has('habkit')&&s.reactor.charge===0"
    q.ok('s.supplyModal.paid&&'+ok);back();back();q.ok('!s.supplyModal');q.r('s.saveToSlot(2)');q.p.reload();q.r(INIT)
    q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='continue')]");q.ok(ok+"&&s.yard.node==='A-01'&&s.starId==='G11'&&g.saves.get(0).workshop.credits===10")
    assert pre[2:]==q.r('[s.bodega.toJSON(),s.reactor,s.ship.fuel]');print(q.mode,lang,'· cancelación gratuita, compra por 10, mochila +20, ranura en el mostrador recuperada y carga 0.',flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=p.parse_args();errors=[]
    record=json.loads((ROOT/'test/fixtures/ruta/48-mercado.json').read_text())
    with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
        f=Path(t)/'index.html';f.with_name('webxdc.js').write_text('');unpack(a.xdc,f)
        for engine, mode, lang in [(pw.chromium,'keys','es'),(pw.chromium,'pad','en'),(pw.webkit,'touch','en')]:
            b=engine.launch();q=Run(b,f,mode,errors,None,stable_origin=True);run(q,record,lang);q.ctx.close();b.close()
    assert not errors,errors
