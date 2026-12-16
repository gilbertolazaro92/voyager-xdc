#!/usr/bin/env python3
"""Entrar andando en una cuenca natural. Se comparan píxeles del traje y se recarga un nado en curso. Sin terreno ni regalos inyectados."""
import argparse,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from agua_web import raw
from lava_web import CONT as _CONT
from partidas_web import play

# 1.6.7 · El autoguardado se escribe al cerrar y queda más reciente que la ranura
# manual, así que «Continuar» reanudaría el automático. Esta prueba mide una ranura
# concreta: se descarta el automático antes de continuar, que es lo que hace un
# jugador al elegir «Continuar» después de guardar a mano.
CONT = _CONT.replace(
    "if(g.title.access.buttons.has('play'))",
    "try{g.saves.clear(6)}catch{};"
    "if(g.title.access.buttons.has('play'))",
)


def route(q,code):
    play(q,'load');q.hit('g.title.bearingRect');q.p.locator('#bearingValue').fill(code);q.p.locator('#bearingOK').click();q.tick(84)

def axes(q,dx=0,dy=0):
    if q.mode=='keys':
        for k,v in [('ArrowRight',dx>0),('ArrowLeft',dx<0),('ArrowDown',dy>0),('ArrowUp',dy<0)]:
            (q.p.keyboard.down if v else q.p.keyboard.up)(k)
    elif q.mode=='pad':q.r('v=>{pad.axes[0]=v[0];pad.axes[1]=v[1]}',[dx,dy])
    else:q.r('v=>waterStick(...v)',[dx,dy])

HELP="""()=>{window.t=s.player;window.sample=()=>({...__modules['src/game/liquid_suit.js'].readMedium(t)});
 window.bounded=(fn,n)=>{for(let i=0;i<n;i++){if(fn())return i;steps(1);}throw Error('No se llegó: '+fn+'; '+JSON.stringify([t.x/16,t.y/16,t.onGround,sample(),t.health,t.shield]));};
 window.ptr=false;window.waterStick=(dx,dy)=>{const b=g.touch.stickBase,who=981,ev=(name,dx,dy)=>{const [cx,cy]=xy({x:b.x+dx*36,y:b.y+dy*36});g.canvas.dispatchEvent(new PointerEvent(name,{pointerType:'touch',pointerId:who,button:0,buttons:name==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:cx,clientY:cy}));};if(ptr){ev('pointerup',0,0);ptr=false;}if(dx||dy){ev('pointerdown',0,0);ev('pointermove',dx,dy);ptr=true;}};}"""
PIXELS="""kind=>{const a=s.player,f=s.planet[kind],M=__modules['src/game/eva_model.js'].SpriteEVA;
 const cx=Math.round(a.x)-56,cy=Math.round(a.y)-82,x=a.screenX(cx),y=a.y-cy,ose=a.pose(0);ose.lamp=null;
 const patch=()=>{let b=document.createElement('canvas');b.width=112;b.height=108;return b.getContext('2d');};const A=patch(),B=patch();M.draw(A,x,y,ose);const draw=__modules['src/game/tool.js'].drawTool;const ref=draw(A,M.grip(x,y,ose),a.facing,0,s.time,s.sia);let tip=null;
 // Esta prueba mide el tinte preexistente, no el hollín ni las llamas que
 // intencionadamente cambian la silueta. En agua se mide el actor real entero.
 const actor=kind==='lava'&&a.scorch?Object.assign(Object.create(a),{scorch:null,medium:{}}):a;
 actor.render(B,cx,cy,0,null,(dst,hand,dx,dy)=>{const pt=draw(dst,hand,a.facing,0,s.time,s.sia);tip={x:pt.x+dx,y:pt.y+dy};});if(ref.x!==tip.x||ref.y!==tip.y)throw Error('punta desplazada');const u=A.getImageData(0,0,112,108).data,v=B.getImageData(0,0,112,108).data;let dry=0,bad=0,wet=0,changed=0,shift=0,alpha=0;for(let j=0;j<108;j++)for(let i=0;i<112;i++){const o=4*(j*112+i);if(Math.abs(u[o+3]-v[o+3])>1)alpha++;if(u[o+3]!==255)continue;const row=Math.floor((cy+j+.5)/16),col=(Math.floor((cx+i+.5)/16)%f.w+f.w)%f.w,k=row*f.w+col,n=f.at(k),on=n&&!f.sheet?.locked.has(k)&&cy+j+.5>=(row+1)*16-n;const diff=u[o]!==v[o]||u[o+1]!==v[o+1]||u[o+2]!==v[o+2];if(on){wet++;changed+=+diff;shift+=(v[o+2]-v[o])-(u[o+2]-u[o]);}else{dry++;bad+=+diff;}}return {dry,bad,wet,changed,shift:shift/Math.max(1,wet),alpha};}"""
TRACE='''n=>{const a=[];for(let i=0;i<n;i++){steps(1);a.push(s.player.snapshot());}return a;}'''

def audit(q,k):
    m=q.r(PIXELS,k);assert m['wet']>24 and m['dry']>45 and m['bad']==0 and m['alpha']==0 and m['changed']>=m['wet']*.97 and (m['shift'] if k=='water' else -m['shift'])>25,m;return m

def water(q):
    r=q.r; route(q,'V1-FV-G00'); r(HELP)
    q.ok("s.cuerpo.name==='ORBUMA-835' && s.planet.water?.cells.size>0 && !sample().fill")
    vol=r('s.planet.water.snapshot()'); axes(q,1)
    r('bounded(()=>sample().depth>=9 && sample().depth<34,1500)'); m=audit(q,'water'); q.ok("!t.scorch && !t.inLava"); q.photo('01-vadeo-'+q.mode)
    r('bounded(()=>t.x>=376.95*16,600)'); axes(q); r('bounded(()=>sample().deep,250)'); q.tick(11)
    q.ok("t.pose().swim && !t.jetActive && t.health===t.maxHealth && __modules['src/game/hud.js'].phaseLabel(s.ship,g.i18n,t)===g.i18n.t('evaSwim')"); q.photo('02-brazada-'+q.mode)
    fuel=r('t.jetFuel'); axes(q,0,1); q.tick(10); axes(q,0,-1); q.tick(15); q.ok('t.vy<0&&!t.jetActive'); assert r('t.jetFuel')==fuel
    axes(q);q.tick(1);r('s.saveToSlot(0)');save=r('g.saves.get(0).player');assert save['swim']['v']==1
    tr=r(TRACE,95)
    if q.mode=='pad':q.ctx.add_init_script("window.pad={id:'Astillero QA',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})")
    q.p.reload();r(INIT);r(CONT);r(HELP)
    loaded=r('t.snapshot()'); assert loaded==save,[(k,v,loaded.get(k)) for k,v in save.items() if v!=loaded.get(k)]
    replay=r(TRACE,95); assert replay==tr,next((i for i,z in enumerate(zip(replay,tr)) if z[0]!=z[1]),None)
    assert r('s.planet.water.snapshot()')==vol
    axes(q,0,-1);y=r('t.y');q.tick(85);q.ok('!t.jetActive'); assert r('t.y')<y-16 and r('t.jetFuel')==fuel,(q.mode,y,r('[t.y,t.jetFuel,t.vy,sample(),t.swimCarry,g.controls.moveY()]'),fuel)
    axes(q,0,1);q.tick(110);axes(q);q.ok('sample().deep && t.pose().swim')
    print(q.mode,'· V1-FV-G00: arriba/abajo sin jet, 95 pasos de brazada idénticos tras Continuar. Píxeles del vadeo:',m,flush=True)

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--shots',type=Path);v=a.parse_args();err=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        f=Path(td)/'index.html';f.write_bytes(raw(v.xdc));f.with_name('webxdc.js').touch()
        for e,mode in [(pw.chromium,'keys'),(pw.chromium,'pad'),(pw.webkit,'touch')]:
            b=e.launch();q=Run(b,f,mode,err,v.shots,stable_origin=True);water(q);q.ctx.close();b.close()
    assert not err,err
if __name__=='__main__':main()
