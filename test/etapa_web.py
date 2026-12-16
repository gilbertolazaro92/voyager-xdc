#!/usr/bin/env python3
"""Cuadernos 0.42–0.45: comprueba el servidor publicado, una ranura nativa y el aislamiento de cada visita."""
import argparse, hashlib, json, tomllib
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--url',required=True);cli.add_argument('--xdc',type=Path,required=True)
    a=cli.parse_args();url=a.url.rstrip('/');origin=urlsplit(url).netloc
    def get(name):
        with urlopen(url+'/'+name,timeout=10) as resp:return resp.read()
    with ZipFile(a.xdc) as z:
        v=tomllib.loads(z.read('manifest.toml').decode())['version'];assert get('juego.html')==z.read('index.html')
    raw=a.xdc.read_bytes();assert get('voyager-'+v+'.xdc')==raw;n=v.split('.')[1]
    rec=json.loads((ROOT/f'test/fixtures/ruta/{n}.json').read_text());book=json.loads((ROOT/f'test/fixtures/ruta/{n}-ficha.json').read_text())
    assert get('campo.png')==(ROOT/'test/fixtures/capturas/ruta'/book['photo']).read_bytes()
    with sync_playwright() as pw:
        errors=[]
        for engine,mob,lang in [(pw.chromium,False,'es'),(pw.webkit,True,'en')]:
            b=engine.launch();ctx=b.new_context(viewport={'width':667 if mob else 1152,'height':297 if mob else 768},is_mobile=mob,has_touch=mob)
            ctx.on('request',lambda req:errors.append(req.url) if urlsplit(req.url).netloc not in ('',origin) else None);p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));r=p.evaluate
            p.goto(url+'/juego.html');assert r('VOYAGER.engine.scene===VOYAGER.intro');r("VOYAGER.i18n.setLanguage('es');VOYAGER.startGame();VOYAGER.play.inventario.add('seeds',3);VOYAGER.play.saveToSlot(0)");before=r('JSON.stringify(Object.entries(localStorage).sort())')
            p.goto(url+'/');
            if lang=='en':p.get_by_role('link',name='English',exact=True).click()
            assert p.locator('html').get_attribute('lang')==lang and r('document.documentElement.scrollWidth<=innerWidth')
            assert p.get_by_role('heading',level=1).inner_text()==book[lang][0];p.get_by_role('link',name=book[lang][3]).click()
            p.wait_for_function('window.fieldVisitIsolated && window.VOYAGER?.play?.ship && VOYAGER.engine.scene===VOYAGER.play',polling=35,timeout=11000)
            assert r('[VOYAGER.version,VOYAGER.i18n.language,VOYAGER.play.cuerpo.id,VOYAGER.saves.hasAny()]')==[v,lang,rec['cuerpo'],False]
            if n=='44':assert r("VOYAGER.play.yard.near()?.to==='coreCradle'&&VOYAGER.play.workshop.credits===20")
            if n=='45':assert r("VOYAGER.play.ship.aboard&&VOYAGER.play.reactor.charge===37&&VOYAGER.play.inventario.count('termoxita')===83")
            r('VOYAGER.play.saveToSlot(0)');p.goto(url+'/juego.html');assert r('VOYAGER.engine.scene===VOYAGER.title');assert r('JSON.stringify(Object.entries(localStorage).sort())')==before
            print(v,engine.name,lang,'portada, visita y espacio de guardado independientes.',flush=True);ctx.close();b.close()
        assert not errors,errors
    print('XDC, HTML de juego y captura idénticos a la edición. SHA-256:',hashlib.sha256(raw).hexdigest(),flush=True)
if __name__=='__main__':main()
