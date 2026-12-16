#!/usr/bin/env python3
"""Comprueba los accesos efímeros del cuaderno al mínimo horizontal y la caja negra en ES/EN."""
import argparse
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from equipo_web import CLOCK, ROOT
from vestigios_web import bind, check, key, tap, walk
sys.path.insert(0,str(ROOT/'scripts'))
from probar_nacar import files


def trial(d,b,lang):
    err=[]
    c=b.new_context(viewport={'width':480,'height':255},is_mobile=True,has_touch=True,offline=True)
    c.add_init_script(CLOCK+";window.realVault=localStorage;realVault.setItem('voyager.atlas.saves.v1','[]');")
    p=c.new_page();p.on('pageerror',lambda e:err.append(str(e)));p.on('request',lambda q:err.append(q.url) if q.url.startswith(('http:','https:')) else None)
    p.goto((d/('en.html' if lang=='en' else 'index.html')).as_uri());assert p.locator('html').get_attribute('lang')==lang
    assert p.locator('img').evaluate_all('a=>a.every(i=>i.complete&&i.naturalWidth>0)')
    paths=p.locator('a[href]').evaluate_all('a=>a.map(e=>e.getAttribute("href").split("?")[0])');assert all((d/x).is_file() for x in paths)
    tracks=['baliza','laboratorio','cupula','registro']
    if (d/'linterna.html').is_file():
        tracks+=['linterna','pozo']
        if (d/('eva-'+lang+'.html')).is_file():p.goto((d/('eva-'+lang+'.html')).as_uri())
        p.locator('[data-p="01-d12-apagada"]').tap();assert p.locator('#plate').get_attribute('src')=='01-d12-apagada.png';p.locator('[data-p="02-d12-encendida"]').tap()
    if (d/'canje.html').is_file():tracks.append('canje')
    for name in tracks:
        p.goto((d/(name+'.html')).as_uri()+'?idioma='+lang);p.evaluate('steps(21)');bind(p);p.evaluate('window.xy=q=>{const v=g.canvas.getBoundingClientRect();return [v.x+(q.x+(q.w||0)/2)*v.width/g.renderer.width,v.y+(q.y+(q.h||0)/2)*v.height/g.renderer.height]};void 0');assert p.evaluate('g.i18n.language')==lang
        check(p,'fieldVisitIsolated && g.engine.scene===s && g.worldVisible')
        if name=='canje':
            check(p,"s.yard?.node==='A-01' && s.yard.near()?.to==='drum' && s.workshop.credits===4");key(p,'e');tap(p,"ch('recycle')");tap(p,"ch('offer:copper')");tap(p,"ch('lot')");check(p,"s.workshop.credits===5 && s.inventario.count('copper')===1 && s.inventario.count('iolite')===4");tap(p,"ch('back')");tap(p,"ch('back')");p.evaluate('s.saveToSlot(1)');check(p,'realVault.getItem(g.saves.key)==="[]" && localStorage.getItem(g.saves.key)!=="[]"');continue
        check(p,'s.cuerpo.name==="HELEDA-580"')
        if name in ['linterna','pozo']:
            check(p,"!s.lampOn&&s.hud.lampRect&&!(s.inside&&m('habitat').insideNear(s.inside))");tap(p,'s.hud.lampRect');check(p,"s.lampOn&&s.hud.lampRect&&g.touch.iconoB==='lamp'");tap(p,'g.touch.buttons.B');check(p,'!s.lampOn');p.evaluate('s.saveToSlot(1)');check(p,'realVault.getItem(g.saves.key)==="[]"')
        elif name=='baliza':
            check(p,'m("orbital_wreck").radioRange(s)');tap(p,'g.touch.buttons.B');check(p,'s.supplyModal.kind==="receiver"');tap(p,"ch('back')")
        elif name=='registro':
            check(p,'s.inside.room==="spool" && !s.wreck.logged');walk(p,155,True);key(p,'e');check(p,'s.supplyModal.kind==="tape"&&s.wreck.logged');check(p,'ch("back").y+ch("back").h<=g.renderer.height');tap(p,"ch('back')");check(p,'!s.supplyModal');p.evaluate('s.saveToSlot(1)');check(p,'realVault.getItem(g.saves.key)==="[]" && localStorage.getItem(g.saves.key)!=="[]"')
        else:
            kind='lab' if name=='laboratorio' else 'dome';assert p.evaluate("m('vestige_sites').ruinNear(s).kind")==kind;tap(p,'g.touch.buttons.B');assert p.evaluate("m('watch_room').guardOf(s).kind")==kind
        assert p.evaluate('realVault.getItem(g.saves.key)')=='[]'
    assert not err,err;print(lang,'480 × 255:',len(tracks),'visitas, receptor, luz, guardianes, cinta y ranura efímera correctos.');c.close()

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');args=a.parse_args()
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        d=Path(tmp);files(args.xdc,d)
        with ZipFile(args.xdc) as z:assert z.read('index.html')==(d/'juego.html').read_bytes()
        b=pw.chromium.launch()
        for l in ['es','en']:trial(d,b,l)
        b.close()
