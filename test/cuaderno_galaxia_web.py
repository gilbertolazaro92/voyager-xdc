#!/usr/bin/env python3
"""Prueba las dos entradas de la portada bilingüe contra el XDC. --url verifica el servidor publicado."""
import argparse, functools, json, sys, tempfile, threading, tomllib
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
sys.path.insert(0,str(ROOT/'scripts'))
from probar_galaxia import setup,Handler


def verify(url,xdc):
    url=url.rstrip('/');origin=urlsplit(url).netloc
    def get(name):
        with urlopen(url+'/'+name,timeout=10) as resp:return resp.read()
    with ZipFile(xdc) as z:
        assert get('juego.html')==z.read('index.html');ver=tomllib.loads(z.read('manifest.toml').decode())['version']
    assert get('voyager-'+ver+'.xdc')==xdc.read_bytes()
    for local,remote in [('48-carta','campo'),('48-mostrador','mostrador')]:
        assert get(remote+'.png')==(ROOT/'test/fixtures/capturas/ruta'/(local+'.png')).read_bytes()
    rec=json.loads((ROOT/'test/fixtures/ruta/48.json').read_text());errors=[]
    with sync_playwright() as pw:
        for engine,touch,lang in [(pw.chromium,False,'es'),(pw.webkit,True,'en')]:
            b=engine.launch();ctx=b.new_context(viewport={'width':480 if touch else 1180,'height':255 if touch else 800},has_touch=touch,is_mobile=touch)
            ctx.on('request',lambda req:errors.append(req.url) if urlsplit(req.url).netloc not in ('',origin) else None);p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));r=p.evaluate
            def hit(expr):
                p.wait_for_function('!!('+expr+')',polling=40);point=r('''a=>{const g=VOYAGER,b=g.canvas.getBoundingClientRect();return [b.left+(a.x+(a.w||0)/2)*b.width/g.renderer.width,b.top+(a.y+(a.h||0)/2)*b.height/g.renderer.height]}''',r(expr));(p.touchscreen.tap if touch else p.mouse.click)(*point)
            def cover():
                p.goto(url+('/en.html' if lang=='en' else '/'));assert r('document.documentElement.lang')==lang and r('document.documentElement.scrollWidth<=innerWidth');p.get_by_role('heading',level=1,name='Four sectors' if touch else 'Cuatro sectores').wait_for()
            def enter(link):
                cover();p.get_by_role('link',name=link).click();p.wait_for_function('window.fieldVisitIsolated && VOYAGER.play.ship && VOYAGER.engine.scene===VOYAGER.play');r('window.g=VOYAGER;window.s=g.play;void 0');assert r('[g.i18n.language,g.saves.hasAny(),!!g.saves.cross]')==[lang,False,False]
            def jump():
                hit('s.chartUi?.detail');p.wait_for_function('s.galView?.detail?.age>=.4');hit('s.chartUi?.jump');p.wait_for_function("g.saves.cross?.galaxy.system==='G01'");assert r('s.reactor.charge===80')
            p.goto(url+'/juego.html');assert r('VOYAGER.engine.scene===VOYAGER.intro');r('v=>{window.g=VOYAGER;g.i18n.setLanguage("es");g.startGame(v);window.s=g.play;s.inventario.add("seeds",3);s.saveToSlot(2);s.abrirMapa();__modules["src/game/galaxy_ui.js"].showGalaxy(s);s.galView.index=1}',rec);jump();before=r('JSON.stringify(Object.entries(localStorage).sort())')
            enter('Open the chart' if touch else 'Abrir la carta');assert r("s.starId==='G00'&&s.galView.index===1&&!s.inventario.has('seeds')");jump();r('s.saveToSlot(2)');assert r("!g.saves.cross.inventory.slots.includes('seeds:3')");p.goto(url+'/juego.html');assert r('JSON.stringify(Object.entries(localStorage).sort())')==before
            enter('Visit the market' if touch else 'Visitar el mercado');assert r("s.starId==='G11'&&s.yard.near().to==='drum'&&s.workshop.credits===10&&s.reactor.charge===0");
            if touch:hit('g.touch.buttons.B')
            else:
                p.keyboard.down('e');p.wait_for_function('!!s.supplyModal');p.keyboard.up('e')
            hit("s.supplyModal?.rects?.find(x=>x.key==='oreLots')");p.wait_for_function("s.supplyModal?.kind==='orbeOre' && s.supplyModal.age>=.4");hit("s.supplyModal.rects.find(x=>x.key==='lotBuy')");p.wait_for_function('s.supplyModal.paid');assert r("s.workshop.credits===0&&s.inventario.count('termoxita')===20&&s.reactor.charge===0");r('s.saveToSlot(2)');p.goto(url+'/juego.html');assert r('VOYAGER.engine.scene===VOYAGER.title');assert r('JSON.stringify(Object.entries(localStorage).sort())')==before
            print(engine.name,lang,'· dos visitas temporales; salto 100→80 y compra en A-01. Ranuras y punto de cruce reales intactos.',flush=True);ctx.close();b.close()
    assert not errors,errors

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');cli.add_argument('--url');a=cli.parse_args()
    if a.url:verify(a.url,a.xdc)
    else:
        with tempfile.TemporaryDirectory() as tmp:
            class Quiet(Handler):
                def log_message(self,*args):pass
            setup(a.xdc,Path(tmp));http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=tmp));threading.Thread(target=http.serve_forever,daemon=True).start()
            try:verify('http://127.0.0.1:'+str(http.server_port),a.xdc)
            finally:http.shutdown();http.server_close()
