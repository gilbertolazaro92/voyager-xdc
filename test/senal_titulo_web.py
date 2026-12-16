#!/usr/bin/env python3
"""Reloj visible, animación, accesibilidad y selección durante la interferencia en el cliente normal sin red."""
import argparse,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from PIL import Image,ImageChops
import io

def run(b,f,errors,mode,shots):
    q=Run(b,f,mode,errors,shots);r=q.r
    r("window.t=g.title;window.phase=()=>__modules['src/game/title_signal.js'].titleSignal(t.signalTime).phase;window.showAt=v=>{t.signalTime=v;t.time=0;t.render(g.renderer)};window.saved=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k.startsWith(g.saves.key));window.loc=k=>t.rects[t.options().findIndex(o=>o.id===k)]")
    q.ok("phase()==='idle' && g.engine.scene===t && !s.ship");q.tick(63);q.ok("phase()==='deploy'");q.tick(62);q.ok("phase()==='show'")
    # Ajustes consume 6 s de pasos sin comerse el ciclo del mostrador.
    q.hit("loc('settings')");q.ok('g.settings.active');v=r('t.signalTime');q.tick(360);assert r('t.signalTime')==v
    q.p.locator('[data-back]').click();q.tick(4);q.ok("!g.settings.active && phase()==='show'")
    def snap(v,name):
        r('v=>showAt(v)',v);p=q.p.locator('#game').screenshot();im=Image.open(io.BytesIO(p)).convert('RGB');
        if shots and mode=='keys':(shots/(name+'.png')).write_bytes(p)
        return im
    still=snap(.5,'01-alondra');half=snap(1.55,'02-despliegue');ac=snap(2.8,'03-ac01');glitch=snap(4.14,'04-retorno');after=snap(4.28,'05-alondra');repeat=snap(26.8,'06-repeticion');diff=lambda a,b:ImageChops.difference(a,b).getbbox(); assert diff(still,half) and diff(half,ac) and diff(ac,glitch) and diff(glitch,still) and not diff(still,after) and not diff(ac,repeat)
    # El panel de acciones, maestro de arriba y pie no contienen píxeles distintos en todo el ciclo.
    w,h=still.size
    for im in [half,ac,glitch]:
        box=diff(still,im);assert box[2]<w*.55 and box[1]>h*.29 and box[3]<h*.95,(w,h,box)
    q.p.emulate_media(reduced_motion='reduce');clean=snap(.2,'07-reducida');assert not diff(clean,snap(1.55,'08-reducida-despliegue'));alt=snap(2.8,'09-reducida-ac01');assert diff(clean,alt);assert not diff(clean,snap(4.18,'10-reducida-retorno'))
    q.p.emulate_media(reduced_motion='no-preference');r('showAt(4.03)');q.ok("phase()==='glitch' && !saved.length && !g.saves.hasAny() && !s.ship");q.hit("loc('new')");q.wait('g.engine.scene===s && !!s.player');q.ok('!s.alcaudon.issued && !s.alcaudon.installed && !g.saves.hasAny()');q.ctx.close();print(b.browser_type.name,mode,'· cuatro fases, ciclo +24 s, pausa en ajustes; retorno exacto, reducción sin bandas y Nueva durante el glitch.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as td, ZipFile(a.xdc) as z,sync_playwright() as pw:
        d=Path(td);f=d/'index.html';f.write_bytes(z.read('index.html'));(d/'webxdc.js').touch()
        for engine,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            b=engine.launch();run(b,f,errors,mode,a.shots);b.close()
    assert not errors,errors
if __name__=='__main__':main()
