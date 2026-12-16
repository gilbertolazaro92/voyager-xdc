#!/usr/bin/env python3
"""Compara capas RGBA y dos ediciones del XDC en una cuenca real, desde el menú.
Sin teletransportar a EVA, equiparla, mover el nivel del líquido ni dibujar otro personaje.
Las lecturas de píxeles son de este arnés, no del bucle de render del juego.
"""
import argparse, base64, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from lava_web import CONT
from inmersion_web import HELP, route, axes, TRACE

PIX='''()=>{const M=__modules['src/game/eva_model.js'].SpriteEVA,F=__modules['src/game/scorch_art.js'],S=__modules['src/game/scorch.js'],draw=__modules['src/game/tool.js'].drawTool,ww=128,hh=112;
 const cx=Math.round(t.x)-64,cy=Math.round(t.y)-84,x=t.screenX(cx),y=t.y-cy,tool=s.swing,o=t.pose(tool),rig=M.plates(o),roots=S.flameRoots(t,rig);o.lamp=null;
 function patch(){let c=document.createElement('canvas');c.width=ww;c.height=hh;return c.getContext('2d');}
 function player(a,held=true){const c=patch();let tip;
   a.render(c,cx,cy,tool,null,held?(d,h,dx,dy)=>{const pt=draw(d,h,a.facing,tool,s.time,s.sia);tip=[pt.x+dx,pt.y+dy];}:null);return [c,tip];}
 const base=Object.assign(Object.create(t),{scorch:null,medium:{}}),[A,tip0]=player(base),[B,tip1]=player(t);
 if(tip0[0]!==tip1[0]||tip0[1]!==tip1[1])throw Error('Punta desplazada');
 const C=patch(),D=patch();F.paintFlames(C,t,x,y,o,rig);draw(D,M.grip(x,y,o),t.facing,tool,s.time,s.sia);
 const [a,b,f,d]=[A,B,C,D].map(c=>c.getImageData(0,0,ww,hh).data);
 let marks=0,soot=0,bright=0,fire=0,buried=0,unbound=0,leak=0,toolBad=0,seen=0,toolpx=0,split=false,peak=0;
 for(let row=0;row<hh;row++){let runs=0,inRun=false;for(let col=0;col<ww;col++){
  const k=4*(row*ww+col),wx=cx+col+.5,wy=cy+row+.5,delta=Math.max(...[0,1,2,3].map(j=>Math.abs(a[k+j]-b[k+j])));
  if(f[k+3]){if(!inRun)runs++;inRun=true;fire++;if(!S.airForFlame(s.planet,wx,wy))buried++;if(delta>5)seen++;}
  else{inRun=false;if(Math.abs(a[k+3]-b[k+3])>1||(!a[k+3]&&b[k+3]))leak++;}
  if(d[k+3]===255){toolpx++;if(delta>1)toolBad++;}
  if(f[k+3]||d[k+3]===255||a[k+3]<200||delta<=3)continue;
  marks++;peak=Math.max(peak,delta);const dr=b[k]-a[k],dg=b[k+1]-a[k+1];if(dr+dg< -32)soot++;if(b[k]>175&&b[k+1]>77&&dr+dg>32)bright++;
  if(!rig.some((q,i)=>t.scorch?.[i]>0&&Math.abs(col+.5-x-q.x)<=q.rx+2&&Math.abs(row+.5-y-q.y)<=q.ry+2))unbound++;
 }split=split||runs>=2;}
 return {roots:roots.length,fire,buried,split,seen,marks,soot,bright,peak,unbound,leak,toolpx,toolBad,dir:t.facing,swim:o.swim,which:t.scorch?.map((v,i)=>v>0?i:-1).filter(i=>i>=0)||[]};}'''
CROP='''()=>{const r=g.renderer,src=r.canvas,sx=src.width/r.worldW,sy=src.height/r.worldH;
 const w=Math.round(112*sx),h=Math.round(80*sy),ax=t.screenX(s.cam.x),ay=t.y-s.cam.y;
 const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(src,Math.round((ax-56)*sx),Math.round((ay-64)*sy),w,h,0,0,w,h);return c.toDataURL('image/png').split(',')[1];}'''

def audit(q,stage):
    r=q.r;before=r('t.snapshot()');z=r(PIX);assert r('t.snapshot()')==before
    assert z['unbound']==z['buried']==z['leak']==z['toolBad']==0 and z['toolpx']>40,(stage,z)
    if stage in ('bota','vadeo','regreso'):
        assert z['roots']==2 and z['split'] and z['fire']>8 and z['seen']>3,(stage,z)
    else:assert not z['roots'] and not z['fire'],(stage,z)
    if stage=='bota':assert z['which'] and all(k<2 for k in z['which']) and z['marks']>3,(stage,z)
    elif stage in ('vadeo','nado','regreso'):assert z['soot']>5 and z['bright']>2 and z['marks']>30 and (z['swim']==(stage=='nado')),(stage,z)
    elif stage in ('salida','residuo'):assert z['soot']>1 and z['marks']>3,(stage,z)
    else:assert z['marks']==0 and not z['which'],(stage,z)
    if q.shots and stage in ('bota','vadeo','nado','salida','residuo'):
        name=stage+'-'+q.mode;q.photo('brasa-'+name);(q.shots/('detalle-'+name+'.png')).write_bytes(base64.b64decode(r(CROP)))
    return z

def hot_route(q):
    r=q.r;route(q,'V1-12L-G00');r(HELP);q.ok("s.cuerpo.name==='ZYXOSS-843' && !s.inventario.total() && !sample().hot");audit(q,'seco');axes(q,1)
    r('bounded(()=>sample().hot,1600)');first=audit(q,'bota');hp=r('t.health');assert 1<=100-hp<1.1
    r('bounded(()=>sample().depth>=22,720)');waist=audit(q,'vadeo')
    r('bounded(()=>sample().deep && t.x>=86.9*16,1250)');axes(q);q.tick(20);q.ok('t.health>35 && t.jetFuel===t.maxJet && !t.jetActive');r('s.saveToSlot(2)');mid=r('t.snapshot()')
    # A tres bloques ya se nada, pero según la brazada aún asoma un borde del casco.
    # Llegar al fondo de cuatro bloques, sin teletransporte, para exigir cero llamas.
    axes(q,1,1);r('bounded(()=>sample().lava>.9999 && t.y>157*16+54,900)');deep=audit(q,'nado');assert len(deep['which'])>10
    q.p.reload();r(INIT);r(CONT);r(HELP);assert r('t.snapshot()')==mid
    axes(q,-1,-1);r('bounded(()=>sample().hot && sample().depth>=10 && sample().depth<30 && t.facing===-1,1200)');back=audit(q,'regreso')
    r('bounded(()=>!sample().hot && t.x<84*16,1700)');axes(q,-1,0);a=audit(q,'salida');health=r('t.health');q.tick(18);axes(q);q.tick(12);q.ok('!sample().hot && t.health==='+str(health));q.ok('t.scorch.some(n=>n>0)');
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('s.paused');paused=r('t.snapshot()');q.tick(144);assert r('t.snapshot()')==paused
    q.p.keyboard.down('Escape');q.tick(1);q.p.keyboard.up('Escape');q.ok('!s.paused');r('s.saveToSlot(0)');saved=r('t.snapshot()');assert 'burn' not in saved and 'scorch' in saved
    before=r(TRACE,150);assert 'scorch' not in before[-1] and all(v['health']==health for v in before)
    q.p.reload();r(INIT);r(CONT);r(HELP);assert r('t.snapshot()')==saved;replay=r(TRACE,44);assert replay==before[:44]
    z=audit(q,'residuo');q.ok('Math.max(...t.scorch)<1.251');assert r(TRACE,106)==before[44:];audit(q,'limpio')
    print(q.mode,'· ida y vuelta por ZYXOSS-843: fuego al aire y bifurcado desde la tangencia, en vadeo y al girar; píxeles de llama',first['fire'],waist['fire'],back['fire'],'; nado sumergido',deep['fire'],'. Píxeles del hollín en tierra',z['soot'],'; al enfriarse, 0 píxeles distintos. Puntas, herramienta y contorno fuera del fuego intactos. Pausa y 150 pasos de secado reproducibles; sin daño fuera.',flush=True)

def cross(q,file,new):
    r=q.r;assert r('g.version')=='0.53.7';route(q,'V1-12L-G00');r(HELP);axes(q,1);r('bounded(()=>sample().depth>=18,2000)');axes(q);q.tick(24);r('bounded(()=>t.onGround && sample().hot,220)');q.ok('t.inLava && t.onGround');r('s.saveToSlot(1)');old=r('t.snapshot()');base_key,stash = r("[g.saves.key,localStorage.getItem(g.saves.key)]");mass=r('s.planet.lava.snapshot()');tr=r(TRACE,120)
    file.write_bytes(new);q.p.reload();r(INIT);r(CONT);r(HELP);q.ok('t.inLava && !!t.scorch');z=r('t.snapshot()');assert z.pop('scorch')['v']==1 and z==old;assert r("k=>localStorage.getItem(k)",base_key)==stash and r('s.planet.lava.snapshot()')==mass
    now=r(TRACE,120)
    for f in now:del f['scorch']
    assert now==tr,'daño, movimiento o escudo cambiaron al migrar desde .7';print(q.mode,'· guardado caliente .7 → .8: sin escribir en la ranura original, 120 pasos idénticos de vida, escudo, combustible y movimiento; sin segundo golpe de entrada.',flush=True)

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--base',type=Path,required=True);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--shots',type=Path);v=a.parse_args();err=[]
    if v.shots:v.shots.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        f=Path(td)/'index.html';f.with_name('webxdc.js').touch();old=raw(v.base);new=raw(v.xdc)
        for eng,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            f.write_bytes(new);b=eng.launch();q=Run(b,f,mode,err,v.shots,stable_origin=True);hot_route(q);q.ctx.close();b.close()
            f.write_bytes(old);b=eng.launch();q=Run(b,f,mode,err,None,stable_origin=True);cross(q,f,new);q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
