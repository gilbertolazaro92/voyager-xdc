#!/usr/bin/env python3
"""Prueba la vista previa de probar_iniciativa.py, incluidos los botones externos. No hace falta internet."""
import argparse
import hashlib
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from equipo_web import CLOCK

INIT = '''()=>{window.g=VOYAGER;window.s=g.play;steps(2);window.u=s.field.robots.find(a=>a.id===(location.search.includes('rueda')?'R':'D')+'/surface/0');return u.state==='aviso'&&u.wind===1&&s.sia.mode==='fuego'&&s.player.shield===100&&!g.saves.hasAny();}'''

def go(p,selector):
    with p.expect_navigation(wait_until='load'):
        p.locator(selector).click()

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--url',default='http://127.0.0.1:8101/');ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);a=ap.parse_args();base=a.url.rstrip('/')+'/';errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with ZipFile(a.xdc) as z:assert urlopen(base+'juego.html').read()==z.read('index.html')
    download=urlopen(base+'voyager-0.37.1.xdc').read();assert download==a.xdc.read_bytes();print('Menú y descarga idénticos al XDC. SHA-256',hashlib.sha256(download).hexdigest(),flush=True)
    with sync_playwright() as pw:
        for name,w,h,lang in [('chromium',960,540,'es'),('webkit',667,297,'en'),('webkit',480,255,'es')]:
            mobile=name=='webkit';b=getattr(pw,name).launch();ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,device_scale_factor=1);ctx.add_init_script(CLOCK)
            p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') and urlparse(r.url).netloc!=urlparse(base).netloc else None)
            entrance=base+('en.html' if lang=='en' else '');p.goto(entrance);assert p.locator('h1').is_visible() and p.locator('img').evaluate_all('a=>a.every(i=>i.complete && i.naturalWidth>0)')
            assert p.evaluate("typeof VOYAGER==='undefined' && !localStorage.getItem('voyager.atlas.saves.v1')")
            if a.shots:p.screenshot(path=str(a.shots/f'seleccion-{w}.png'))
            go(p,'#rueda');assert p.evaluate(INIT);assert p.evaluate('g.i18n.language')==lang
            p.evaluate('steps(23)');p.keyboard.down('ArrowUp');p.evaluate('steps(37)');p.keyboard.up('ArrowUp');assert p.evaluate('s.player.shield===100 && !s.player.onGround && u.beam>0'),p.evaluate('[u.state,u.wind,u.beam,s.player.shield,s.player.y,s.player.vy]')
            # El ensayo arranca de nuevo desde pausa sin guardar y sin una baja heredada.
            p.keyboard.down('Escape');p.evaluate('steps(2)');p.keyboard.up('Escape');assert p.locator('#vueltas').is_visible();go(p,'#repetir');assert p.evaluate(INIT);p.evaluate('steps(60)');assert p.evaluate('s.player.shield===82 && u.beam>0')
            p.keyboard.down('Escape');p.evaluate('steps(2)');p.keyboard.up('Escape');go(p,'#elegir');go(p,'#dron');assert p.evaluate(INIT)
            p.evaluate('steps(60)');assert p.evaluate('s.field.bolts.some(v=>v.pulse&&v.owner===u)');p.evaluate('steps(106)');assert p.evaluate("s.player.shield===82 && !g.saves.hasAny() && !localStorage.getItem('voyager.atlas.saves.v1')")
            print(name,w,'×',h,lang,': elegir → esquivar el haz con el jet → pausa / repetir → recibir 18 → pausa / cambiar → pulso real del dron. Cero ranuras.',flush=True);ctx.close();b.close()
    assert not errors,errors
if __name__=='__main__':main()
