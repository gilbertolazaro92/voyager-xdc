#!/usr/bin/env python3
"""Comprueba enlaces, bytes e independencia de las dos visitas en el servidor de probar_manada.py."""
import argparse, hashlib
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT


def main():
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('--url',default='http://127.0.0.1:8105');cli.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');cli.add_argument('--shots',type=Path);a=cli.parse_args();base=a.url.rstrip('/');origin=urlsplit(base).netloc
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    def get(s):
        with urlopen(base+'/'+s,timeout=8) as r:return r.read()
    raw=a.xdc.read_bytes();assert get('voyager-0.41.0.xdc')==raw
    with ZipFile(a.xdc) as z:assert get('juego.html')==z.read('index.html')
    with sync_playwright() as pw:
        errors=[]
        for browser,mobile,lang in [(pw.chromium,False,'es'),(pw.webkit,True,'en')]:
            b=browser.launch();ctx=b.new_context(viewport={'width':667 if mobile else 1200,'height':297 if mobile else 800},has_touch=mobile,is_mobile=mobile,device_scale_factor=1)
            ctx.on('request',lambda req:errors.append(req.url) if urlsplit(req.url).netloc not in ('',origin) else None)
            p=ctx.new_page();p.on('pageerror',lambda err:errors.append(str(err)));r=p.evaluate;p.goto(base+'/juego.html');assert r('VOYAGER.engine.scene===VOYAGER.intro');r("VOYAGER.i18n.setLanguage('es');VOYAGER.startGame();const s=VOYAGER.play;s.inventario.add('stone',3);s.saveToSlot(0);void 0");before=r("JSON.stringify(Object.entries(localStorage).sort())");assert r('VOYAGER.saves.hasAny()')
            for name,body in [('pasto','NOXLER-559'),('ronda','HELAXI-723')]:
                p.goto(base+'/');
                if lang=='en':p.get_by_role('link',name='EN',exact=True).click()
                assert p.locator('html').get_attribute('lang')==lang and r('document.documentElement.scrollWidth<=innerWidth')
                if a.shots and name=='pasto':p.screenshot(path=str(a.shots/('cuaderno-'+lang+'.png')),full_page=True)
                p.locator('a#'+name).click();p.wait_for_function('window.VOYAGER?.play?.fauna?.groups?.some(g=>g.active)',polling=40,timeout=10000);assert r('window.fieldVisitIsolated&&VOYAGER.engine.scene===VOYAGER.play&&!VOYAGER.saves.hasAny()') and r('VOYAGER.play.planet.name')==body and r('VOYAGER.i18n.language')==lang
                # Una partida incluso guardada adrede dentro de la visita no reemplaza la del juego normal.
                p.wait_for_function("task=>VOYAGER.play.fauna.groups.some(g=>g.active&&g.herd.length===3&&g.herd[2].task===task)",arg='comer' if name=='pasto' else 'retirada',polling=35,timeout=18000)
                r('VOYAGER.play.saveToSlot(0)');p.goto(base+'/juego.html');assert r('VOYAGER.engine.scene===VOYAGER.title') and r('JSON.stringify(Object.entries(localStorage).sort())')==before
            print(browser.name,b.version,lang,': dos enlaces jugables, perfil temporal y ranura del juego completo intacta.',flush=True);ctx.close();b.close()
        assert not errors,errors
    print('HTML y XDC exactos; SHA-256',hashlib.sha256(raw).hexdigest(),flush=True)
if __name__=='__main__':main()
