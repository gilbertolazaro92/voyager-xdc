#!/usr/bin/env python3
"""Lava: primer contacto, brazada, daño reproducible, caudal real y luz local. Sin añadir cubetas ni entregar equipo al jugador."""
import argparse,tempfile
from edition_order import edition_order
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from agua_web import raw
from lava_web import CONT,natural,both
from inmersion_web import HELP,route,axes,audit,TRACE

# La referencia sin halo se obtiene ocultando el caudal DESPUÉS de pintar el mundo
# (incluido el magma y el actor), no sustituyendo el terreno ni la iluminación del juego.
LIGHT='''hour=>{const geo=s.planet,f=geo.lava,rr=g.renderer,w=rr.canvas.width,h=rr.canvas.height,old=rr.endWorld;
 s.hora=hour;function frame(off){try{rr.endWorld=function(){old.call(this);if(off)geo.lava=null;};s.render(rr,0,true);return rr.ctx.getImageData(0,0,w,h).data;}finally{rr.endWorld=old;geo.lava=f;}}
 const a=frame(true),b=frame(false),c={count:0,far:0,peak:0,beside:0},ww=rr.worldW,hh=rr.worldH,cs=[];
 for(const [k,n] of f.cells){if(n===16&&f.at(k-f.w))continue;const x=__modules['src/game/util.js'].wrapDelta(s.cam.x,((k%f.w)+.5)*16,geo.width),y=(Math.floor(k/f.w)+1)*16-n+2-s.cam.y;if(x>=-33&&x<=ww+33&&y>=-33&&y<=hh+33)cs.push([Math.round(x),Math.round(y)]);}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=(j*w+i)*4,delta=Math.max(Math.abs(a[o]-b[o]),Math.abs(a[o+1]-b[o+1]),Math.abs(a[o+2]-b[o+2]));if(!delta)continue;
 const x=(i+.5)*ww/w,y=(j+.5)*hh/h;c.count++;c.peak=Math.max(c.peak,delta);if(!cs.some(([u,v])=>(x-u)**2+(y-v)**2<=34**2))c.far++;
 const col=(Math.floor((s.cam.x+x)/16)+f.w)%f.w,row=Math.floor((s.cam.y+y)/16),n=f.at(row*f.w+col);if(!n||s.cam.y+y<(row+1)*16-n)c.beside++;}
 return c;}'''

def immersion(q):
    r=q.r;route(q,'V1-12L-G00');r(HELP);q.ok("s.cuerpo.name==='ZYXOSS-843' && !s.inventario.total() && !s.alcaudon.installed && !sample().hot")
    axes(q,1);r('bounded(()=>sample().hot,1600)');q.ok('t.health<=t.maxHealth-1 && t.shield===t.maxShield && sample().depth<2 && !t.pose().swim');hp=r('t.health');q.photo('03-primer-contacto-'+q.mode)
    r('bounded(()=>sample().depth>=10&&sample().depth<30,420)');pixels=audit(q,'lava');q.photo('04-botas-'+q.mode);q.ok('t.health<'+str(hp))
    day=r(LIGHT,12);night=r(LIGHT,23);assert day['count']==0,day
    assert night['far']==0 and night['beside']>150 and 5<=night['peak']<=62,night
    q.tick(1);q.photo('05-orilla-nocturna-'+q.mode)
    r('bounded(()=>sample().deep&&t.x>=86.9*16,1600)');axes(q);q.tick(16);q.ok('t.pose().swim && !t.jetActive && t.health>30');q.ok("(()=>{let hint;const fn=s.hud.render;s.hud.render=function(c,z,i){hint=z.hint;return fn.call(this,c,z,i);};try{s.render(g.renderer);return hint===g.i18n.t('swimHint');}finally{s.hud.render=fn;}})()");fuel=r('t.jetFuel');phase=r('t.stroke');x=r('t.y');axes(q,0,-1);q.tick(65);q.ok('t.vy<0&&!t.jetActive');assert x-r('t.y')>6 and r('t.jetFuel')==fuel
    y=r('t.y');axes(q,0,1);q.tick(75);assert r('t.y')>y+6;q.ok('sample().deep && t.pose().swim && t.stroke!=='+str(phase));axes(q);q.tick(1);q.photo('06-nado-termico-'+q.mode)
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('s.paused');snap=r('t.snapshot()');q.tick(120);assert r('t.snapshot()')==snap
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('!s.paused');r('s.saveToSlot(0)');record=r('t.snapshot()');assert record['burn']==1
    trace=r(TRACE,90);q.p.reload();r(INIT);r(CONT);r(HELP);assert r('t.snapshot()')==record and r(TRACE,90)==trace
    # Regresa por la orilla más próxima; las botas dejan de quemarse aunque se muevan por el terreno seco.
    axes(q,-1,-1);r('bounded(()=>!sample().hot && t.x<83*16,1650)');h=r('t.health');axes(q,-1);q.tick(35);axes(q);q.tick(20);assert r('t.health')==h and h>0
    print(q.mode,'· V1-12L-G00: daño de entrada',round(100-hp,3),'HP; regresó viva. Tinte aislado: píxeles mojados/secos',pixels['wet'],pixels['dry'],'sin teñir fuera; noche',night,'día',day['count'],'píxeles alterados. Pausa inmóvil; 90 pasos de daño y brazada idénticos.',flush=True)

SERIES='''([k,n])=>{const a=[];for(let j=0;j<n;j++){steps(1);a.push(s.planet[k].snapshot());}return a;}'''

def migration(q,file,old,new):
    for k,seed,x,y,mass in [('water',141,179,166,None),('lava',74,381,158,1168)]:
        file.write_bytes(old);q.p.reload();q.r(INIT);version=q.r('g.version');q.r(f'g.state.seed={seed};g.startGame();steps(4);s.planet.mine({x},{y});steps(5);s.saveToSlot(1)')
        mid=q.r('s.planet.'+k+'.snapshot()');assert mid['q'] and mid['t']>0 and (not mass or mid['mass']==mass);base_key,oldtext = q.r("[g.saves.key,localStorage.getItem(g.saves.key)]");oldseries=q.r(SERIES,[k,150]);file.write_bytes(new);q.p.reload();q.r(INIT);q.r(CONT);assert q.r('s.planet.'+k+'.snapshot()')==mid;assert q.r("k=>localStorage.getItem(k)",base_key)==oldtext
        cur=q.r(SERIES,[k,150]);assert all(v['mass']==mid['mass'] for v in cur)
        if k=='water' or edition_order(version)>=(0,53,7):assert oldseries==cur,(k,version)
        else:
            first=lambda seq: next(i for i,val in enumerate(seq,1) if val['c']!=mid['c']);assert [first(oldseries),first(cur)]==[7,19];assert oldseries!=cur
    print(q.mode,'· actualización desde',version,': 150 pasos completos de agua idénticos. Brecha real de lava: conservó 1.168 unidades, cola, fase y excavación; '+('150 pasos también idénticos.' if edition_order(version)>=(0,53,7) else 'primer cambio tras 19 pasos en lugar de 7.'),flush=True)

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);a.add_argument('--shots',type=Path);v=a.parse_args();err=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();old=raw(v.base);new=raw(v.xdc)
        for e,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            f.write_bytes(new);b=e.launch();q=Run(b,f,mode,err,v.shots,stable_origin=True);immersion(q);q.ctx.close();b.close()
            b=e.launch();q=Run(b,f,mode,err,None,stable_origin=True);migration(q,f,old,new);q.ctx.close();b.close()
            b=e.launch();q=Run(b,f,mode,err,None,stable_origin=True);natural(q,mode);both(q);q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
