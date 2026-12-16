#!/usr/bin/env python3
"""Ranuras de un XDC anterior en la misma URL, nunca un JSON preparado en localStorage."""
import argparse, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

def main():
    a=argparse.ArgumentParser();a.add_argument('base',type=Path);a.add_argument('nuevo',type=Path);args=a.parse_args()
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */'); b=pw.chromium.launch();cx=b.new_context(offline=True);cx.add_init_script('window.requestAnimationFrame=()=>0');p=cx.new_page();r=p.evaluate;errors=[];p.on('pageerror',lambda e:errors.append(str(e)));cx.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
        def install(z):
            with ZipFile(z) as a: assert not a.testzip();f.write_bytes(a.read('index.html'))
            p.goto('about:blank');p.goto(f.as_uri());r('window.g=VOYAGER;window.s=g.play;g.state.seed=123456789;');return r('g.version')
        v=install(args.base);sig="[s.cuerpo.id,s.post.base,s.player.x,s.ship.fuel,s.sia.save(),s.inventario.toJSON(),s.bodega.toJSON()]"
        marks=[]
        for slot,hits in enumerate((0,2,10)):
            r('''([i,n])=>{g.startGame();s.cargarCuerpo(s.sistema.bodies.find(q=>q.kind==='planeta'&&q.type==='scorched'),false);for(let j=0;j<n;j++)s.post.hit();s.inventario.add('iolite',7+i);s.inventario.favorite(0);s.bodega.add('wood',19+i);s.ship.fuel=42+i;s.saveToSlot(i);}''',[slot,hits]);marks.append(r(sig))
        nv=install(args.nuevo)
        for i,hp in enumerate((15,3 if int(v.split('.')[1])<32 else 9,0)):
            r('i=>g.startGame(g.saves.get(i))',i);assert r(sig)==marks[i];assert r('s.post.hp')==hp and r("s.post.state==='inactiva'")==(hp==0);r('s.saveToSlot('+str(i)+')');r('i=>g.startGame(g.saves.get(i))',i);assert r('s.post.hp')==hp
        # Segundo lote: faltaban dos tiros en el modelo de tres. En el de cinco,
        # cuatro aciertos dejan exactamente 3 puntos de casco, NO un casco antiguo intacto.
        install(args.base)
        for i,hits in enumerate((1,4)):
            r("""([i,hits])=>{g.startGame();s.cargarCuerpo(s.sistema.bodies.find(q=>q.kind==='planeta'&&q.type==='scorched'),false);for(let j=0;j<hits;j++)s.post.hit();s.saveToSlot(i);}""",[i,hits])
        install(args.nuevo)
        for i,hp in enumerate((6,0) if int(v.split('.')[1])<32 else (12,3)):
            r('i=>g.startGame(g.saves.get(i))',i);assert r('s.post.hp')==hp;r('s.saveToSlot('+str(i)+')');r('i=>g.startGame(g.saves.get(i))',i);assert r('s.post.hp')==hp
        assert not errors,errors;print(f'{v} → {nv}: cinco casos en tres ranuras reales; casco intacto, herido y apagado, cargas repetidas sin reconversión, munición térmica y pertenencias intactas.');b.close()
if __name__=='__main__':main()
