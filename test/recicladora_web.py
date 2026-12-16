#!/usr/bin/env python3
"""Recicladora física desde la órbita de la estación. No usa la API de intercambio para pulsar el botón."""
import json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from rumbos_web import html

def run(q):
 r=q.r;r('v=>{g.startGame(v);s.inventario.load({dirt:3,stone:5});steps(4);}',json.loads((ROOT/'test/fixtures/ruta/46.json').read_text()));q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');room=r("__modules['src/game/yard_plan.js'].recyclerRoom(s.yard.def)");q.door('H0');q.door(room[0]);q.door(room);q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x");q.act('B');q.ok("s.supplyModal.kind==='mineralMill'&&s.inventario.total()===8");(q.pad(0) if q.mode=='pad' else q.key('Enter') if q.mode=='keys' else q.hit("s.supplyModal.rects.find(r=>r.key==='press')"));q.ok('s.millCount===1&&s.inventario.total()===1&&s.supplyModal.receipt.soil===3&&s.supplyModal.receipt.stone===5&&s.book.known.includes(s.supplyModal.receipt.ore)');ore=r('s.supplyModal.receipt.ore');q.hit("s.supplyModal.rects.find(r=>r.key==='back')");r('s.saveToSlot(1);g.startGame(g.saves.get(1));steps(4)');q.ok('s.millCount===1&&s.inventario.total()===1');print(q.mode,room,'3 + 5 →',ore,flush=True)
if __name__=='__main__':
 errors=[]
 with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
  f=Path(td)/'index.html';f.write_bytes(html(ROOT/'voyager.xdc'));f.with_name('webxdc.js').touch()
  for eng,mode in [(pw.chromium,'keys'),(pw.chromium,'pad'),(pw.webkit,'touch')]:
   b=eng.launch();q=Run(b,f,mode,errors,None);run(q);q.ctx.close();b.close()
 assert not errors,errors
