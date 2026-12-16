#!/usr/bin/env python3
"""La misma cantera grande del banco de coste, abierta esta vez con la broca real y no con la llamada de geometría."""
import argparse,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from agua_web import raw
from caudal_coste_web import SETUP

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');v=a.parse_args();err=[]
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.write_bytes(raw(v.xdc));f.with_name('webxdc.js').touch()
        for engine,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            b=engine.launch();q=Run(b,f,mode,err,None);r=q.r;r(SETUP);r('''()=>{window.row=p.airTiles+5;window.see=x=>{const z=g.renderer,r=g.canvas.getBoundingClientRect();return [r.x+__modules['src/game/util.js'].wrapDelta(s.cam.x,(x+.5)*16,p.width)*r.width/z.worldW,r.y+((row+.5)*16-s.cam.y)*r.height/z.worldH]};window.hand=(a,tp)=>g.canvas.dispatchEvent(new PointerEvent(tp,{pointerType:'touch',pointerId:9,isPrimary:true,button:0,buttons:tp==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:a[0],clientY:a[1]}));window.below=f=>{let sum=0;for(const [k,n] of f.cells)if(Math.floor(k/p.widthTiles)>row)sum+=n;return sum;};}''')
            for n,(x,stand,kind) in enumerate([(13,15,'water'),(20,18,'lava')]):
                r('x=>s.player.putOnSurface((x+.5)*16)',stand);q.tick(74);q.ok(f"s.planet.tileAt({x},row)===3 && !below(p.{kind}) && p.{kind}.snapshot().mass===7680");point=r('x=>see(x)',x)
                if mode=='touch':r("a=>hand(a,'pointerdown')",point)
                else:q.p.mouse.move(*point);q.p.mouse.down()
                q.tick(40);q.ok(f"s.minando?.tx==={x} && s.minando.ty===row && s.minando.progreso>.97 && s.planet.tileAt({x},row)===3 && s.inventario.count('stone')==={n}");q.tick(1);q.ok(f"!p.tileAt({x},row) && s.inventario.count('stone')==={n+1}")
                if mode=='touch':r("a=>hand(a,'pointerup')",point)
                else:q.p.mouse.up()
                q.tick(35);q.ok(f'below(p.{kind})>0 && p.{kind}.active.size>0')
            q.tick(80);counts=r('[below(p.water),below(p.lava),p.water.snapshot().mass,p.lava.snapshot().mass]');assert counts[0]>counts[1]>0 and counts[2:]==[7680,7680],counts;q.ok("p.rotos.size===2 && s.inventario.total()===2 && !s.drillRun");print(engine.name,mode,'· dos depósitos de 480 bloques perforados con la broca: 2 piedras, 2 huecos, volumen íntegro. Unidades en el vaso inferior al medir:',counts[:2],flush=True);q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
