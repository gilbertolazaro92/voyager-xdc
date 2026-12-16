#!/usr/bin/env python3
"""Lee los píxeles de todas las cabeceras del historial en los dos idiomas. Los rótulos no pueden llevar fecha ni paréntesis. No altera el módulo de historial."""
import argparse,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run

CHECK=r'''()=>{const m=n=>__modules['src/game/'+n+'.js'],entries=m('changelog').CHANGELOG,{drawText,makeCanvas}=m('assets'),mint=m('panel_ink').U.mint;
const w=422,h=220,canvas=makeCanvas(w,h),c=canvas.getContext('2d'),title=g.title,lang=g.i18n.language;
// Las cabeceras comparten color, fuente y margen; cualquier texto añadido al número da píxeles de más.
const pw=Math.min(w-20,440),ph=Math.min(h-20,246),top=Math.round((h-ph)/2)+26,left=Math.round((w-pw)/2)+14,max=pw-38-14;
let offset=0;const found=[];for(const e of entries){title.changelogScroll=offset;title.renderChangelogPanel(c,w,h);
 const a=c.getImageData(left,top,pw-32,7).data,expected=makeCanvas(pw-32,7),ec=expected.getContext('2d');drawText(ec,'VER '+e.version,0,0,mint,1);const template=ec.getImageData(0,0,pw-32,7).data;
 for(let j=0;j<a.length;j+=4){const hit=a[j]===parseInt(mint.slice(1,3),16)&&a[j+1]===parseInt(mint.slice(3,5),16)&&a[j+2]===parseInt(mint.slice(5,7),16);if(hit!==(template[j+3]>0))throw Error('Cabecera distinta de VER '+e.version+' / '+lang);}
 let extra=13;for(const s of e.changes[lang]){let line='',n=1;for(const unit of s.split(' ')){const trial=line?line+' '+unit:unit;if(6*trial.length-1<=max)line=trial;else{if(line)n++;line=unit;}}extra+=n*10+2;}offset+=extra+8;found.push(e.version);
}title.changelogScroll=0;return found;}'''

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);args=ap.parse_args();errors=[]
 if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
  f=Path(t)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */');
  with ZipFile(args.xdc) as z:f.write_bytes(z.read('index.html'))
  b=pw.chromium.launch();q=Run(b,f,'keys',errors,args.shots)
  archived=q.r("!!__modules['src/game/changelog.js']")
  for lang in ['es','en']:
   if not archived:
    q.r('l=>g.setLanguage(l)',lang);q.tick(2);q.ok("g.title.mode==='root' && g.title.options().length===7 && g.title.options().map(o=>o.id).join()==='play,crew,seed,lang,settings,controls,credits' && !document.querySelector('[data-action=changelog]')");print('Sin historial ni tecla invisible en',lang);continue
   q.r('l=>g.i18n.setLanguage(l)',lang);q.tick(2);q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='changelog')]");q.ok("g.title.mode==='changelog'");versions=q.r(CHECK);assert versions[0]==q.r('g.version') and len(versions)>20;q.tick(3);q.photo('historial-'+lang);q.key('PageDown');q.ok('g.title.changelogScroll>0');q.key('Escape');q.ok("g.title.mode==='root'");print(len(versions),'cabeceras sin fecha en',lang)
  from partidas_web import play
  play(q,'new');q.wait('s.ship?.free');q.r('s.saveToSlot(1)');q.ok("/^\\d{4}-\\d{2}-\\d{2}$/.test(g.saves.get(1).date)&&/^\\d{2}:\\d{2}$/.test(g.saves.get(1).time)");q.ctx.close();b.close();assert not errors,errors;print('Ranuras fechadas, con o sin historial en portada.')
if __name__=='__main__':main()
