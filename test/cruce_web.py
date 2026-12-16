#!/usr/bin/env python3
"""Salto transaccional sobre la edición empaquetada. No injecta energía: migra las existencias reales de la 0.45/46."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from pradera_web import unpack
from partidas_web import play,press,settle
from reactor_web import bag,clickpack,dialog

def chart(q):
    if not q.r('s.mapaAbierto'):q.act('S')
    if not q.r('!!s.galView'):
        if q.mode=='pad':q.pad(5)
        elif q.mode=='touch':q.hit('s.chartUi.galaxy')
        else:q.key('g')
    q.ok('!!s.galView && s.chartUi.stars.length===32')

def select(q,i):
    chart(q)
    if q.mode=='keys' and abs(i-q.r('s.galView.index'))==1:q.key('ArrowRight' if i>q.r('s.galView.index') else 'ArrowLeft')
    elif q.mode=='pad':
        while q.r('s.galView.index')!=i:q.pad(15)
    else:q.hit(f's.chartUi.stars[{i}]')
    if q.mode=='pad':q.pad(0)
    elif q.mode=='keys':q.key('Enter')
    else:q.hit('s.chartUi.detail')
    q.ok(f's.galView.detail.id===s.atlas.stars[{i}].id');q.tick(23)

def jump(q):
    if q.mode=='pad':q.pad(0)
    elif q.mode=='touch':q.hit('s.chartUi.jump')
    else:q.key('Enter')

def dismiss(q):
    (q.pad(1) if q.mode=='pad' else q.hit('s.chartUi.back') if q.mode=='touch' else q.key('Escape'))

def topup(q):
    bag(q);clickpack(q,'tab:ship');clickpack(q,'systems');dialog(q,'charge');dialog(q,'back');clickpack(q,'close')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');p.add_argument('--shots',type=Path);p.add_argument('--visita',type=Path);a=p.parse_args();errors=[]
    rec=json.loads((ROOT/'test/fixtures/ruta/46.json').read_text());
    with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
        f=Path(t)/'game.html';f.with_name('webxdc.js').write_text('');ver=unpack(a.xdc,f)
        for engine,mode in [(pw.chromium,'keys'),(pw.chromium,'pad'),(pw.webkit,'touch')]:
            b=engine.launch();q=Run(b,f,mode,errors,a.shots if mode=='keys' else None);r=q.r;r('v=>{g.startGame(v);steps(5)}',rec);r("l=>g.i18n.setLanguage(l)",'en' if mode=='touch' else 'es');q.ok('s.ship.canNavigate && s.reactor.charge===37');r('s.saveToSlot(0)');manual=r('localStorage.getItem(g.saves.key)');equip=r('[s.inventario.toJSON(),s.bodega.toJSON(),s.workshop,s.sia.save()]');homeholes=r('s.progreso.P0.excavado');start=r('s.captureState()');select(q,1);q.ok('!!s.chartUi.jump');q.photo('47-umbral');dismiss(q);q.ok('s.reactor.charge===37 && !g.saves.cross && !s.viaje');select(q,1)
            if mode=='keys':
                r("window.savedSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.endsWith('.cross.1'))throw Error('quota');savedSet.call(this,k,v)};void 0");jump(q);q.ok("s.galView.detail.error==='storage'&&!s.viaje&&s.starId==='G00'&&s.reactor.charge===37&&!g.saves.cross");r('Storage.prototype.setItem=savedSet;void 0');
            jump(q);q.ok("s.viaje?.interstellar && s.starId==='G01' && s.reactor.charge===17 && s.ship.canNavigate && !s.sistema.yard && !s.sistema.seleneId");q.tick(26);q.photo('47-cruce');assert r('localStorage.getItem(g.saves.key)')==manual;fuel=r('s.ship.fuel');
            if mode=='keys':
                q.key('Enter');q.p.reload();r(INIT);play(q,"continue");
                if q.r("g.desk.active"):press(q,"accept");settle(q)
                q.ok("s.starId==='G01' && s.reactor.charge===17 && !s.viaje && !!s.planet && s.ship.inOrbit");assert abs(r('s.ship.fuel')-fuel)<.3
            else:q.wait('!s.viaje && s.mapaAbierto')
            assert r('[s.inventario.toJSON(),s.bodega.toJSON(),s.workshop,s.sia.save()]')==equip;select(q,0);q.ok('!s.chartUi.jump && s.reactor.charge===17');dismiss(q);dismiss(q);
            if mode=='touch':q.hit('s.chartUi.close')
            elif mode=='pad':q.pad(1)
            else:q.key('Escape')
            topup(q);q.ok("s.reactor.charge===100 && !s.inventario.count('termoxita')");select(q,0);jump(q);q.wait('!s.viaje && s.mapaAbierto');q.ok("s.starId==='G00' && s.reactor.charge===80 && !!s.distant.G01 && !!s.sistema.yard");assert r('s.progreso.P0.excavado')==homeholes;assert r('localStorage.getItem(g.saves.key)')==manual;r('s.saveToSlot(2)');q.ok("g.saves.resumeRecord()===g.saves.get(2)&&g.saves.get(0).reactor.charge===37");q.ctx.close();b.close();print(mode,': 37 → 17; recarga manual +83 → 100; vuelta opcional → 80. Ranura de salida intacta.',flush=True)
            if a.visita and mode=='keys':a.visita.write_text(json.dumps(start,separators=(',',':'))+'\n')
    assert not errors,errors;print(ver,': sin red. Cancelación, cuota, doble confirmación y recarga de página durante el agujero de gusano, sin cobro duplicado.')
if __name__=='__main__':main()
