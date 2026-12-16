#!/usr/bin/env python3
"""Mismo planeta, misma cantera: dos depósitos activos en ambas ediciones. Sólo la candidata añade la fase fría."""
import argparse,json,statistics,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from agua_web import raw
from agua_coste_web import pct
from caudal_coste_web import SETUP,SAMPLE
COLD=SETUP.replace('p.water=p.lava=null;','p.water=p.lava=p.sheet=null;').replace('const a=p.water=',"for(let i=-35;i<=-4;i++)p.biomeMap[(i+ox+w)%w]='TUNDRA';const a=p.water=").replace('s.player.putOnSurface',"const ice=__modules['src/game/ice_sheet.js'];p.sheet=ice?ice.attachSheet(p,null,false):null;window.icePeak=0;if(p.sheet){const original=p.sheet.step;p.sheet.step=function(e){const n=original.call(this,e);icePeak=Math.max(icePeak,n);return n;}}s.player.putOnSurface")
def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);a.add_argument('--n',type=int,default=240);v=a.parse_args();err=[]
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';f.with_name('webxdc.js').touch();b=pw.chromium.launch();print('Chromium',b.version,flush=True)
        for rate in [1,4]:
            meta=[];tm=[[],[]];idle=[[],[]];solver=[[],[]];peaks=[0,0];both=0
            for ix in [0,1,1,0]:
                f.write_bytes(raw((v.base,v.xdc)[ix]));q=Run(b,f,'touch',err,None);r=q.r;cdp=q.ctx.new_cdp_session(q.p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate});meta.append(r(COLD));assert meta[-1][-1];assert r('p.sheet?.locked.size||0')==(32 if ix else 0);idle[ix]+=r(SAMPLE,45);q.ok('!spent.length && !peak && !icePeak');r('drain()');tm[ix]+=r(SAMPLE,v.n);data,water,lava,wa,la,cap,co,thermal=r('[spent,p.water.snapshot().mass,p.lava.snapshot().mass,p.water.active.size,p.lava.active.size,peak,coincident,icePeak]');assert water==lava==7680 and wa and la and cap<=48 and co and thermal<=4;solver[ix]+=data;peaks[ix]=max(peaks[ix],cap);both+=co;q.ctx.close()
            assert meta==[meta[0]]*4 and not err,(meta,err);p95=lambda a:pct(a,.95);pair=lambda a,fn:[round(fn(x),2) for x in a];out={'cpu':rate,'base':'0.53.1','resolucion':meta[0][-3:-1],'pasosPorVersion':len(tm[0]),'medianaReposo':pair(idle,statistics.median),'medianaMs':pair(tm,statistics.median),'p95Ms':pair(tm,p95),'ticActivoP95Ms':pair(solver,p95),'visitasMax':peaks,'ticsCoincidentesTotal':both};print(json.dumps(out),flush=True)
            assert p95(solver[1])<=(2 if rate==1 else 4) and p95(tm[1])<=1.25*p95(tm[0])+1 and statistics.median(tm[1])<=1.2*statistics.median(tm[0])+1,out
        b.close()
if __name__=='__main__':main()
