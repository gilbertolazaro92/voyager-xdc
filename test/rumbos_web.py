#!/usr/bin/env python3
"""De una ranura del XDC anterior a dos tipos de bandera y al trazado de los dos mapas."""
import argparse,json,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from partidas_web import home,play,press,settle
from cruce_web import select,jump

def html(p):
    with ZipFile(p) as z:return z.read('index.html')
def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);v=a.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch()
        for engine,mode in [(pw.chromium,'keys'),(pw.chromium,'pad'),(pw.webkit,'touch')]:
            f.write_bytes(html(v.base));b=engine.launch();q=Run(b,f,mode,errors,None,stable_origin=True);r=q.r
            r('v=>{g.startGame(v);steps(3);s.saveToSlot(0)}',json.loads((ROOT/'test/fixtures/ruta/46.json').read_text()));old=r('g.saves.get(0)');f.write_bytes(html(v.xdc));q.p.reload();r(INIT);
            if mode=='pad':q.bind_pad()
            play(q,'continue');press(q,'accept');settle(q);q.ok('s.ship.canNavigate && !s.course.space.length && !Object.keys(s.course.local).length');origin=r('s.cuerpo.id');target=r('s.sistema.seleneId');q.act('S');q.travel(target);q.ok('s.landfall===1&&s.course.local.G00.length===1');q.act('S');(q.key('v') if mode=='keys' else q.pad(10) if mode=='pad' else q.hit('s.chartUi.route'));q.ok('!s.course.show');(q.key('Escape') if mode=='keys' else q.pad(1) if mode=='pad' else q.hit('s.chartUi.close'));q.act('A');q.wait("s.ship.phase==='landed'");q.ok('s.landfall===2');r('s.saveToSlot(1)');q.ok('g.saves.get(1).course.show===false');assert old==r('g.saves.get(0)')
            r('v=>{g.startGame(v);steps(4)}',old);select(q,1);jump(q);q.ok('s.course.space.length===1&&!Object.keys(s.course.local).length&&s.landfall===1');q.wait('!s.viaje');q.r('g.startGame(g.saves.cross);steps(4)');q.ok('s.course.space.length===1&&s.landfall===1');print(mode, origin,'→',target,'→ toma; G00 → G01; ranura anterior intacta.',flush=True);q.ctx.close();b.close()
    assert not errors,errors
if __name__=='__main__':main()
