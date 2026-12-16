#!/usr/bin/env python3
"""A/B offline sobre XDC reales. Misma cantera cilíndrica, resolución, cámara, controles y semilla; la base no tiene líquido.
CPU sintética de Chromium no equivale a un teléfono. Los tiempos son de proceso de un paso + render con lectura de retorno, no FPS de pantalla.
"""
import argparse,json,math,statistics,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
SETUP='''()=>{g.state.seed=141;g.startGame();steps(7);window.p=s.planet;const w=p.widthTiles,top=p.airTiles-20,I=(x,y)=>(y+top)*w+(x+w)%w;
const mod=__modules['src/game/water_flow.js'];p.water=null;
for(let x=-18;x<=34;x++){for(let y=0;y<=61;y++){const air=y<10 || (x>=-16&&x<16&&y>=10&&y<25) || (x>=-12&&x<33&&y>=26&&y<=60) || (x>=16 && y<23);
 p.setTile(x,y+top,air?0:3);}p.refreshColumn((x+w)%w);}
s.player.putOnSurface(18.5*16);s.player.vx=s.player.vy=0;
if(mod){const f=p.water=new mod.WaterFlow(p);for(let y=10;y<25;y++)for(let x=-16;x<16;x++)f.put(I(x,y),16);}
window.drain=()=>{if(p.mine(9,top+25)===null) throw Error('Tapón sin excavar');};window.cost=[];window.budget=0;
if(p.water){const f=p.water,normal=f.tick.bind(f);f.tick=()=>{const t=performance.now(),n=normal();cost.push(performance.now()-t);budget=Math.max(budget,n);return n;};}
steps(80);g.renderer.ctx.getImageData(0,0,1,1);const digest=p.tiles.reduce((a,v)=>Math.imul(a^v,16777619)>>>0,2166136261);return [digest,p.widthTiles,s.player.x,s.player.y,g.renderer.width,g.renderer.height,!!p.water];}'''
SAMPLE='''n=>{const t=[];for(let j=0;j<n;j++){const a=performance.now();steps(1);g.renderer.ctx.getImageData(0,0,1,1);t.push(performance.now()-a);}return t}'''
def pct(a,q):return sorted(a)[math.ceil(len(a)*q)-1]
def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path,required=True);ap.add_argument('--n',type=int,default=240);a=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        b=pw.chromium.launch();root=Path(tmp);(root/'webxdc.js').touch();print('Chromium',b.version,flush=True);ref=None
        for rate in [1,4]:
            times=[[],[]];idle=[[],[]];ticks=[];peaks=[];meta=[]
            for ix in [0,1,1,0]: # equilibrar calentamiento y orden de compilación
                p=(a.base,a.xdc)[ix];file=root/'index.html';file.write_bytes(ZipFile(p).read('index.html'));q=Run(b,file,'touch',errors,None);cdp=q.ctx.new_cdp_session(q.p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate});desc=q.r(SETUP);meta.append(desc[:-1]);assert desc[-1]==bool(ix)
                idle[ix]+=q.r(SAMPLE,60);q.r('drain()');times[ix]+=q.r(SAMPLE,a.n)
                if ix:
                    stk,peak,mass,left=q.r('[cost,budget,p.water.snapshot().mass,p.water.active.size]');ticks+=stk;peaks.append(peak);assert mass==7680 and left>0 and peak<=48
                q.ctx.close()
            assert all(v==meta[0] for v in meta);assert not errors,errors
            out={'cpu':rate,'framesEach':2*a.n,'viewport':meta[0][-2:],'idleMedianMs':[round(statistics.median(t),2) for t in idle],
                 'medianMs':[round(statistics.median(t),2) for t in times],'p95Ms':[round(pct(t,.95),2) for t in times],
                 'solverP95Ms':round(pct(ticks,.95),2),'cap':max(peaks)};print(json.dumps(out),flush=True)
            # Presupuesto propio y comparación con el juego anterior bajo la MISMA ralentización.
            assert pct(ticks,.95)<=(2 if rate==1 else 4),out
            assert pct(times[1],.95)<=pct(times[0],.95)*1.25+1.0 and statistics.median(times[1])<=statistics.median(times[0])*1.2+1.0,out
        b.close()
if __name__=='__main__':main()
