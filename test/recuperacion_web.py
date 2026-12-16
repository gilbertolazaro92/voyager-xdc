#!/usr/bin/env python3
"""Encuentro R-1 sobre el XDC. EVA se coloca junto a un robot natural; tiro, recogida, viaje y taller usan las entradas del juego."""
import argparse,json,tempfile
from edition_order import edition_order
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import Run,ROOT
from puestos_web import setup,lift,rect
from patrullas_web import NEAR,shoot

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);ap.add_argument('--states',type=Path);a=ap.parse_args();ck={}
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */');
        with ZipFile(a.xdc) as z:f.write_bytes(z.read('index.html'))
        b=pw.chromium.launch();errors=[];q=Run(b,f,'keys',errors,a.shots);r=q.r;setup(q);r("g.state.seed=123456789;g.i18n.setLanguage('es');");q.key('Enter');r("s.cargarCuerpo(s.sistema.bodies.find(q=>q.danger===2),false);window.unit=s.field.robots.find(q=>q.kind==='wheel'&&q.zone==='surface');");assert r('('+NEAR+')(unit)');q.wait("unit.state==='aviso'");q.photo('r1-aviso');ck['rueda']=r('s.captureState()');life=r('s.player.shield');q.wait('unit.beam>0');q.photo('r1-laser');assert r('s.player.shield')<=life-18+.0001;shoot(q,'unit');q.ok('!unit.hp');print('R-1 de superficie: aviso, haz, pérdida real de escudo y baja por puntero.',flush=True)
        if edition_order(r('g.version')) >= (0,35,0):
            q.wait("s.field.loot.some(v=>v.kind==='scrap')");q.photo('restos');pending=r("s.field.loot.find(d=>d.kind==='scrap')");r('s.saveToSlot(0);g.startGame(g.saves.get(0));steps(2)');q.ok("!s.field.robots.find(q=>q.id==='R/surface/0').hp");q.r('x=>hike(x)',pending['x']);q.ok(f"s.inventario.count('scrap')==={pending['n']}")
            if edition_order(r('g.version')) >= (0,52,5):
                for id in ('iron','copper'):
                    if r("k=>!s.inventario.count(k)", id):
                        xx=r("k=>s.field.loot.find(q=>q.kind===k)?.x",id); assert xx is not None
                        r('x=>hike(x)',xx);q.tick(12)
                    q.ok(f"s.inventario.count('{id}')===1")
                print('R-1 desactivado sin AC-01: un hierro y un cobre recuperados tras guardar el suelo.',flush=True)
            q.r('hike(s.ship.doorFoot-8)');lift(q);q.travel('S0');q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('H0');q.door('A');q.door('A-01');q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-24");q.ok("s.yard.near().to==='drum'");ck['mesa']=r('s.captureState()');q.act('B');q.hit(rect('recycle'));q.photo('canje');q.hit(rect('trade'));q.ok(f"s.workshop.credits==={pending['n']}&&!s.inventario.has('scrap')");q.hit(rect('trade'));q.ok(f"s.workshop.credits==={pending['n']}");q.key('Escape');q.key('Escape');r('s.saveToSlot(1)');r('g.startGame(g.saves.get(1));steps(3)');q.ok(f"s.workshop.credits==={pending['n']}");print('Botín guardado en el suelo, marcha hasta los restos, viaje, canje real 1:1 en ORBE; saldo persiste y no hay doble abono.',flush=True)
        if a.states:a.states.write_text(json.dumps(ck,separators=(',',':')))
        q.ctx.close();b.close();assert not errors,errors
if __name__=='__main__':main()
