#!/usr/bin/env python3
"""Actualiza el cliente entre dos disparos. El checkpoint y las ranuras son los nativos del juego."""
import argparse,json,tempfile,tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from flight_contact_web import start,flight,launch,resume,choose

def raw(p):
    with ZipFile(p) as z:return tomllib.loads(z.read('manifest.toml').decode())['version'],z.read('index.html')

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path,required=True,action='append');a=ap.parse_args();ver,new=raw(a.xdc);assert ver in ('0.53.8','0.54.0');errors=[]
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        b=pw.chromium.launch();f=Path(td)/'index.html';f.with_name('webxdc.js').touch();point=json.loads((ROOT/'test/fixtures/alcaudon/contacto.json').read_text())
        for base in a.base:
            prior,old=raw(base);assert prior in ('0.53.8','0.53.7','0.53.6','0.53.5','0.53.4','0.53.3','0.53.2','0.53.1','0.53.0','0.52.15','0.52.14','0.52.13','0.52.12','0.52.11','0.52.10','0.52.7','0.52.8','0.52.9');f.write_bytes(old);q=Run(b,f,'keys',errors,None,stable_origin=True);start(q,'es',point);flight(q);launch(q);snap=q.r('JSON.parse(localStorage.getItem(g.saves.key+".cross.1"))');assert snap['alcaudon']['missiles']==2 and any(o['k']=='m' for o in snap['leg']['air']['bolts']);key=q.r('g.saves.key');slots=q.r('localStorage.getItem(g.saves.key)');f.write_bytes(new);resume(q);q.ok(f"g.version==='{ver}' && s.air.phase==='hold' && s.air.stock.missiles===2 && s.air.bolts.some(o=>o.k==='m')");assert q.r("[s.air.bolts,s.air.clock]")==[snap['leg']['air']['bolts'],snap['leg']['air']['clock']];choose(q,'resume');q.tick(4);launch(q);launch(q);q.wait("s.air.phase==='result'");q.ok("s.air.down===3 && s.air.stock.missiles===0");q.tick(18);choose(q,'finish');q.wait('!s.air && !s.viaje');q.ok("s.cuerpo.id==='P5L0' && s.inventario.count('scrap')===5 && s.inventario.count('iron')===4 && s.inventario.count('copper')===5");resume(q);q.ok("s.cuerpo.id==='P5L0' && !s.air && s.inventario.count('scrap')===5 && s.alcaudon.missiles===0");assert q.r('k=>localStorage.getItem(k)',key)==slots;q.ctx.close();print(prior+' → '+ver+': misil y reloj de vuelo recuperados exactamente, pausa segura, tres bajas y una sola entrega. Ranuras manuales sin cambios.',flush=True)
        b.close();assert not errors,errors
if __name__=='__main__':main()
