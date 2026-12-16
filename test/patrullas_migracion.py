#!/usr/bin/env python3
"""De 0.33 a la actual: mismos drones vivos y dañados al añadir ruedas, botín y taller."""
import argparse,tempfile,tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('xdc',type=Path,nargs='+');a=ap.parse_args();assert len(a.xdc)>=2
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */');b=pw.chromium.launch();cx=b.new_context(offline=True);cx.add_init_script('window.requestAnimationFrame=()=>0');p=cx.new_page();r=p.evaluate;errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('request',lambda req:errs.append(req.url) if req.url.startswith(('http:','https:')) else None)
        for i,src in enumerate(a.xdc):
            with ZipFile(src) as z:f.write_bytes(z.read('index.html'));v=tomllib.loads(z.read('manifest.toml').decode())['version']
            p.goto('about:blank');p.goto(f.as_uri());r('window.g=VOYAGER;window.s=g.play;window.drones=()=>s.field.robots.filter(a=>a.kind===\'drone\').map(a=>a.save());void 0;');assert r('g.version')==v
            if not i:
                r("g.state.seed=123456789;g.startGame();s.cargarCuerpo(s.sistema.bodies.find(a=>a.danger===2),false);const [a,c]=s.field.robots;a.hit();a.hit();while(c.hp)c.hit();s.ship.arrive(s.player);s.saveToSlot(0)");old=r('drones()');assert len(old)==6 and old[0]['hp']==9 and old[1]['hp']==0
            else:
                r('g.startGame(g.saves.get(0));');assert r('drones()')==old;assert r('s.field.wave===0');assert r("s.field.robots.filter(a=>a.kind==='wheel').every(a=>a.hp===15)");assert not r('s.field.loot?.length||0');assert not r('s.workshop?.credits||0');r('s.empezarViaje(s.cuerpo.id);s.saveToSlot(0);g.startGame(g.saves.get(0))');assert r('drones()')==old
            print(v,': órbita con seis drones; casco y posición coincidentes, baja no revivida.')
        r('window.oldBody=s.cuerpo.id;s.empezarViaje(s.sistema.inicio);s.updateViaje(2);s.empezarViaje(oldBody);s.updateViaje(2);');assert r('s.cuerpo.id===oldBody&&s.field.robots.every(a=>a.hp===15)&&s.field.wave===1');assert not errs,errs;b.close();print('El vuelo a otro destino y regreso sí repone la patrulla, exactamente una vez.')
if __name__=='__main__':main()
