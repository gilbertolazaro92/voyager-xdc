#!/usr/bin/env python3
"""Dos slots escritos por 0.30.0: tierra excavada donde habrá un filón y la antigua sala A-01. Misma URL/origen, sin red."""
import argparse, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

def main():
    k=argparse.ArgumentParser(description=__doc__);k.add_argument('antiguo',type=Path);k.add_argument('nuevo',type=Path);a=k.parse_args()
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp);f=root/'index.html';(root/'webxdc.js').write_text('/* offline */');b=pw.chromium.launch();cx=b.new_context(offline=True);cx.add_init_script('window.requestAnimationFrame=()=>0');errors=[];cx.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None);p=cx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));r=p.evaluate
        def open_file(file):
            with ZipFile(file) as z:assert not z.testzip();f.write_bytes(z.read('index.html'));ver=tomllib.loads(z.read('manifest.toml').decode())['version']
            p.goto('about:blank');p.goto(f.as_uri());r('window.g=VOYAGER;window.s=g.play;g.state.seed=123456789;g.state.planetType="normal"');return ver
        open_file(a.nuevo);spot=r("()=>{g.startGame();const b=s.sistema.bodies.find(q=>q.kind==='planeta'&&q.type==='frozen');s.cargarCuerpo(b,false);const q=s.veins[0];return {id:b.id,tx:q.tx,ty:q.ty};}");assert open_file(a.antiguo)=='0.30.0'
        before=r("""v=>{g.startGame();s.cargarCuerpo(s.sistema.porId[v.id],false);if(!s.planet.mine(v.tx,v.ty))throw Error('Roca antigua ausente');s.inventario.add('crystal',22);s.inventario.favorite(0);s.bodega.add('stone',17);s.saveToSlot(0);s.progreso=s.todoElProgreso();s.cargarCuerpo(s.sistema.yard,true);const y=s.yard;y.go('walk');y.node='A-01';y.seen.add('A-01');y.eva.x=y.cell.anchors[1].x-20;s.ship.fuel=58;s.saveToSlot(1);return [s.inventario.toJSON(),s.bodega.toJSON(),y.snapshot(),y.cell];}""",spot)
        nv=open_file(a.nuevo);result=r("""v=>{g.startGame(g.saves.get(1));const y=s.yard,mark=[s.inventario.toJSON(),s.bodega.toJSON(),y.snapshot(),y.cell];if(y.near()?.to!=='drum'||s.supplyModal||s.hab||s.inside||s.ship.fuel!==58||s.inventario.has('iolite')||s.inventario.has('habkit'))throw Error('Tienda o recursos inventados');g.startGame(g.saves.get(0));if(s.cuerpo.id!==v.id||!s.planet.rotos.has(v.ty*s.planet.widthTiles+v.tx)||s.planet.tileAt(v.tx,v.ty)!==0||s.hab||s.inside||s.inventario.count('crystal')!==22||!s.inventario.slots[0].fav||s.bodega.count('stone')!==17)throw Error('Se repobló un hueco o se alteraron las pertenencias');g.startGame();s.cargarCuerpo(s.sistema.porId[v.id],false);if(s.planet.tileAt(v.tx,v.ty)!==14)throw Error('El control de semilla nueva no contiene iolita');return mark;}""",spot);assert before==result;assert not errors,errors;print(f'0.30.0 → {nv}: mismo A-01, puertas, anclajes, posición, combustible, mochila favorita y bodega. En la otra ranura se mantiene vacío un futuro filón excavado; en una partida nueva sí existe. OK.');b.close()
if __name__=='__main__':main()
