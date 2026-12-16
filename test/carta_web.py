#!/usr/bin/env python3
"""Carta offline sobre el XDC real: migra una ranura del último astillero sin regalar carga ni llenar huecos."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from pradera_web import unpack

def run(a):
    errors=[]
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';f.with_name('webxdc.js').write_text('');unpack(a.base or a.xdc,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots);r=q.r;rec=json.loads((ROOT/'test/fixtures/ruta/45.json').read_text());r('v=>{g.startGame(v);s.saveToSlot(1)}',rec)
        sig='[s.sistema,s.cuerpo.id,s.yard.stage,s.player.x,s.player.y,s.ship.fuel,s.reactor,s.inventario.toJSON(),s.bodega.toJSON(),s.progreso.P0.excavado]';orig=r(sig);slots=r("localStorage.getItem('voyager.atlas.saves.v1')");unpack(a.xdc,f);q.p.goto('about:blank');q.p.goto(f.as_uri());r(INIT);r('g.startGame(g.saves.get(1))');assert orig==r(sig);q.ok("s.starId==='G00' && s.reactor.charge===37");q.act('A');q.wait('s.ship.canNavigate');before=r('[s.ship.fuel,s.reactor,s.inventario.toJSON(),s.bodega.toJSON(),s.progreso]');snap=r('s.captureState()');q.act('S');q.key('g');q.ok('s.chartUi.stars.length===32');q.key('ArrowRight');q.ok('s.galView.index===1');q.photo('46-carta');q.key('Enter');q.ok("s.galView.detail.id==='G01' && !s.viaje");q.photo('46-ficha');q.key('Escape');q.key('Escape');q.ok('!s.galView && s.mapaAbierto');q.key('Escape');assert r('[s.ship.fuel,s.reactor,s.inventario.toJSON(),s.bodega.toJSON(),s.progreso]')==before;assert slots==r("localStorage.getItem('voyager.atlas.saves.v1')");q.ctx.close();b.close()
        for engine,mode in [(pw.chromium,'pad'),(pw.webkit,'touch')]:
            b=engine.launch();q=Run(b,f,mode,errors,None);r=q.r;r('v=>g.startGame(v)',snap);r("g.i18n.setLanguage('en');steps(5)");q.act('S');(q.pad(5) if mode=='pad' else q.hit('s.chartUi.galaxy'));q.ok('s.galView.index===0');(q.pad(15) if mode=='pad' else q.hit('s.chartUi.next'));(q.pad(0) if mode=='pad' else q.hit('s.chartUi.detail'));q.ok("s.galView.detail.id==='G01'");(q.pad(1) if mode=='pad' else q.hit('s.chartUi.back'));q.ok('!s.galView.detail && s.reactor.charge===37');q.ctx.close();b.close()
        if a.visita:a.visita.write_text(json.dumps(snap,separators=(',',':'))+'\n')
    assert not errors,errors;print('Origen 0.45, astillero, posición, carga 37, mochila, bodega, huecos y ranuras intactos. 32 puntos y ficha por teclado, mando y WebKit táctil. 0 conexiones externas.')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');p.add_argument('--base',type=Path);p.add_argument('--shots',type=Path);p.add_argument('--visita',type=Path);a=p.parse_args();run(a)
