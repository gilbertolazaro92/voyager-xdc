#!/usr/bin/env python3
"""A/B de dos ediciones en la misma cuenca caliente de noche. El arnés coloca a EVA en el fondo sólo para medir; no entra en el juego."""
import argparse,statistics,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from agua_web import raw
from agua_coste_web import SAMPLE,pct
SET='''()=>{g.state.seed=1389;g.startGame();steps(4);const p=s.planet,f=p.lava;s.player.putOnSurface(87.5*16);s.hora=23;steps(90);window.peak=0;window.activeTimes=[];
 const orig=f.tick;f.tick=function(cap){const t=performance.now(),n=orig.call(this,cap);peak=Math.max(peak,n);activeTimes.push(performance.now()-t);return n;};return [g.renderer.canvas.width,g.renderer.canvas.height,Math.round(s.player.x),Math.round(s.player.y),f.snapshot().mass];}'''
def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);a.add_argument('--n',type=int,default=144);v=a.parse_args();err=[]
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();b=pw.chromium.launch()
        for rate in (1,4):
            groups=[[],[]];active=[[],[]];peaks=[0,0];metadata=[];versions={}
            for ix in (0,1,1,0):
                f.write_bytes(raw((v.base,v.xdc)[ix]));q=Run(b,f,'touch',err,None);cdp=q.ctx.new_cdp_session(q.p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate});versions[ix]=q.r('g.version');metadata.append(q.r(SET));q.r('s.planet.mine(83,158)');groups[ix]+=q.r(SAMPLE,v.n);ms,cap,mass=q.r('[activeTimes,peak,s.planet.lava.snapshot().mass]');assert ms and 0<cap<=48 and mass==metadata[-1][-1];peaks[ix]=max(peaks[ix],cap);active[ix]+=ms;q.ctx.close()
            assert metadata==[metadata[0]]*4 and not err,(metadata,err);med=[round(statistics.median(z),2) for z in groups];p95=[round(pct(z,.95),2) for z in groups];solver=[round(pct(z,.95),2) for z in active];print(f'CPU {rate}× · {2*v.n} pasos/edición · {versions[0]} → {versions[1]} · mediana {med} ms · p95 {p95} ms · p95 solver {solver} ms · máximos {peaks} visitas · bitmap {metadata[0][:2]}',flush=True)
            assert med[1]<=med[0]*1.30+1 and p95[1]<=p95[0]*1.35+2 and solver[1]<=(2 if rate==1 else 4)
        b.close()
if __name__=='__main__':main()
