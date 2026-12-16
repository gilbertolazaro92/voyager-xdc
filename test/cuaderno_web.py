#!/usr/bin/env python3
"""El mismo origen carga una ranura del XDC inmediatamente anterior; nunca se reescribe la original."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from partidas_web import play,press,settle,home
from rumbos_web import html

def prepare(q,f,now):
    r=q.r;rec=json.loads((ROOT/'test/fixtures/ruta/46.json').read_text());r('v=>{g.startGame(v);steps(4);s.saveToSlot(0)}',rec);old=r('g.saves.get(0)');f.write_bytes(now);q.p.reload();r(INIT)
    if q.mode=='pad':q.bind_pad()
    play(q,'continue');press(q,'accept');settle(q);q.ok('s.ship.canNavigate');return old

def wiki(q):
    r=q.r;r("window.M=n=>__modules['src/game/'+n+'.js'];window.ids=M('inventory').ITEM_IDS;window.fresh=ids.find(id=>!s.book.known.includes(id));s.inventario.add(fresh,1);steps(2)");q.ok('s.book.unread.includes(fresh)&&s.bookRect.w>0');(q.key('k') if q.mode=='keys' else q.pad(10) if q.mode=='pad' else q.hit('s.bookRect'));q.ok("s.supplyModal.kind==='wiki' && !s.supplyModal.sheet");(q.key('Enter') if q.mode=='keys' else q.pad(0) if q.mode=='pad' else q.hit("s.supplyModal.rects.find(r=>r.key==='item:'+fresh)"));q.ok('s.supplyModal.sheet===fresh&&!s.book.unread.includes(fresh)');q.hit("s.supplyModal.rects.find(r=>r.key==='back')");q.hit("s.supplyModal.rects.find(r=>r.key==='back')");r('s.saveToSlot(1);g.startGame(g.saves.get(1));steps(3)');q.ok('s.book.known.includes(fresh)&&!s.book.unread.includes(fresh)')

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);v=a.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        f=Path(td)/'index.html';f.with_name('webxdc.js').touch()
        for eng,mode in [(pw.chromium,'keys'),(pw.chromium,'pad'),(pw.webkit,'touch')]:
            f.write_bytes(html(v.base));b=eng.launch();q=Run(b,f,mode,errors,None,stable_origin=True);old=prepare(q,f,html(v.xdc));q.r('g.i18n.setLanguage('+repr('en' if mode=='pad' else 'es')+')');wiki(q);assert q.r('g.saves.get(0)')==old;print(mode,old['version'],'→',q.r('g.version'),': libro, lectura y ranuras verificados.',flush=True);q.ctx.close();b.close()
    assert not errors,errors
if __name__=='__main__':main()
