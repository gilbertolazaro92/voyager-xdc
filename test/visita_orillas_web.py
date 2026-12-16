#!/usr/bin/env python3
"""Opcional: una superficie y un diario de la rama de mantenimiento 0.53.9 no pierden sus anclajes al llegar a 0.54.1."""
from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from inmersion_web import route
from horizontes_web import FIELD
from agua_web import raw
from lava_web import CONT
from cruce_web import select,jump

def main():
 a=ArgumentParser(description=__doc__);a.add_argument('--base',type=Path,required=True);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');v=a.parse_args();errors=[]
 with TemporaryDirectory() as tmp,sync_playwright() as pw:
  d=Path(tmp);f=d/'index.html';(d/'webxdc.js').touch();base=raw(v.base);new=raw(v.xdc)
  for engine,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
   b=engine.launch();f.write_bytes(base);q=Run(b,f,mode,errors,None,stable_origin=True);r=q.r;route(q,'V1-LB-G00');q.ok("g.version==='0.53.9' && s.cuerpo.name==='CINEON-853' && Number.isInteger(s.fauna.pocketTx)");r('s.saveToSlot(1)');before=r(FIELD);site=r('s.fauna.groups[0].site');width=r('s.planet.widthTiles');base_key,orig = r("[g.saves.key,localStorage.getItem(g.saves.key)]");f.write_bytes(new);q.p.reload();r(INIT);r(CONT);assert r(FIELD)==before and r('s.fauna.groups[0].site')==site and r('s.planet.widthTiles')==width;q.ok('s.fauna.groups.length===1 && s.fauna.flock.length===2 && !s.envSince');assert r("k=>localStorage.getItem(k)",base_key)==orig;q.ctx.close();f.write_bytes(base);q=Run(b,f,mode,errors,None,stable_origin=True);r=q.r;r('x=>{g.startGame(x);steps(5)}',json.loads((ROOT/'test/fixtures/ruta/46.json').read_text()));select(q,3);jump(q);q.ok("s.starId==='G03' && s.reactor.charge===17 && s.planet.water.snapshot().mass===80");field=r(FIELD);f.write_bytes(new);q.p.reload();r(INIT);r(CONT);assert r(FIELD)==field;q.ok("s.starId==='G03' && s.reactor.charge===17 && !s.viaje && !s.envSince");q.ctx.close();b.close();print(mode,': CINEON-853 con el mismo claro corto y agua; diario de RADIRA-611 con las mismas 80 unidades y placa, sin repetir el cobro.',flush=True)
 assert not errors,errors
if __name__=='__main__':main()
