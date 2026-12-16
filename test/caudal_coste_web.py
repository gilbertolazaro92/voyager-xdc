#!/usr/bin/env python3
"""Coste incremental .53.0 (agua activa) → .53.1 (agua Y lava activas) en dos cubetas grandes contiguas. Sólo banco, no se distribuye en el XDC."""
import argparse,json,statistics,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from agua_coste_web import pct
from agua_web import raw
SETUP='''()=>{g.state.seed=141;g.startGame();steps(7);const p=s.planet,w=p.widthTiles,top=p.airTiles-20,ox=17,I=(x,y)=>(top+y)*w+(x+ox+w)%w;window.p=p;p.water=p.lava=null;
const hot=typeof __modules['src/game/lava_art.js']!=='undefined';const {WaterFlow:F}=__modules['src/game/water_flow.js'];
for(let x=-38;x<=37;x++){const lake=(x>=-35&&x<=-4)||(x>=3&&x<=34),walk=x>=-2&&x<=1;
 for(let y=0;y<=61;y++){const air=y<10||lake&&((y>=10&&y<25)||(y>=26&&y<=60))||walk&&y<24;p.setTile(x+ox,top+y,air?0:3);}p.refreshColumn((x+ox+w)%w);}
const a=p.water=new F(p),b=hot?(p.lava=new F(p,true)):null;if(b){a.other=b;b.other=a;}
for(let y=10;y<25;y++)for(let x=0;x<32;x++){a.put(I(x-35,y),16);if(b)b.put(I(x+3,y),16);}
s.player.putOnSurface((ox+.5)*16);s.player.vx=s.player.vy=0;window.drain=()=>{for(const x of [-6,5])if(p.mine(x+ox,top+25)===null)throw Error('Tapón sólido sin abrir');};
window.simMs=0;window.calls=window.visits=0;window.spent=[];window.peak=window.coincident=0;
for(const f of [a,b])if(f){const old=f.tick;f.tick=function(cap){const start=performance.now(),n=old.call(f,cap);simMs+=performance.now()-start;visits+=n;calls++;return n;};}
steps(80);g.renderer.ctx.getImageData(0,0,1,1);
const screen=g.renderer,d=p.tiles.reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261);return [d,p.widthTiles,s.player.x,s.player.y,screen.width,screen.height,hot];}'''
SAMPLE='''n=>{const times=[];for(let j=0;j<n;j++){const t=performance.now();calls=visits=simMs=0;steps(1);g.renderer.ctx.getImageData(0,0,1,1);times.push(performance.now()-t);if(calls)spent.push(simMs);if(calls===2)coincident++;peak=Math.max(peak,visits);}return times;}'''
def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path,required=True);ap.add_argument('--n',type=int,default=240);args=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();b=pw.chromium.launch();print('Chromium',b.version,flush=True)
        for rate in [1,4]:
            times=[[],[]];idle=[[],[]];cost=[[],[]];peaks=[0,0];both=0;meta=[]
            for ix in [0,1,1,0]:
                f.write_bytes(raw((args.base,args.xdc)[ix]));q=Run(b,f,'touch',errors,None);r=q.r;cdp=q.ctx.new_cdp_session(q.p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate});desc=r(SETUP);meta.append(desc[:-1]);assert desc[-1]==bool(ix)
                idle[ix]+=r(SAMPLE,60);q.ok('!spent.length && !peak');r('drain()');times[ix]+=r(SAMPLE,args.n)
                a,l,waiting,slow,measured,co,peak=r('[p.water.snapshot().mass,p.lava?.snapshot().mass||0,p.water.active.size,p.lava?.active.size||0,spent,coincident,peak]');assert a==7680 and waiting and l==7680*ix and bool(slow)==bool(ix) and 0<peak<=48 and bool(co)==bool(ix)
                cost[ix]+=measured;peaks[ix]=max(peak,peaks[ix]);both+=co;q.ctx.close()
            assert meta==[meta[0]]*len(meta) and not errors,(meta,errors)
            pair=lambda a,fn:[round(fn(t),2) for t in a];p95=lambda t:pct(t,.95);out={'CPU':rate,'pares':['0.53.0 agua','candidata agua+lava'],'resolucion':meta[0][-2:],'pasosPorVersion':len(times[0]),'reposoMedianaMs':pair(idle,statistics.median),'medianaMs':pair(times,statistics.median),'p95Ms':pair(times,p95),'simActivoP95Ms':pair(cost,p95),'maxVisitasPorPaso':peaks,'pasosConAmbosTics':both};print(json.dumps(out,ensure_ascii=False),flush=True)
            assert p95(cost[1])<=(2 if rate==1 else 4) and p95(times[1])<=p95(times[0])*1.25+1 and statistics.median(times[1])<=statistics.median(times[0])*1.2+1,out
        b.close()
if __name__=='__main__':main()
