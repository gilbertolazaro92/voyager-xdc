#!/usr/bin/env python3
"""Mide la dirección que usa el cañón real y un impacto a un guardián sin llamar a hit() ni crear proyectiles de prueba."""
import argparse,tempfile,math,json
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run

FIELD='''()=>{
 window.mod=n=>__modules['src/game/'+n+'.js'];window.deg=Math.PI/180;
 g.state.seed=123456789;g.startGame();s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='planeta'&&b.type==='scorched'&&b.danger===2),false);
 window.e=s.player;window.p=s.planet;const T=16,X=p.spawnTileX-25,Y=p.heightMap[X]-8;
 for(let x=X-12;x<=X+12;x++){for(let y=Y-7;y<Y;y++)p.setTile(x,y,0);p.setTile(x,Y,9);p.refreshColumn(x)}
 e.putOnSurface((X+.5)*T);e.facing=1;s.sia.mode='fuego';steps(95);
 window.robot=s.field.robots[0] || s.field.post; if(!robot)throw Error('Falta patrulla de prueba');
 for(const a of [...s.field.robots,s.field.post]) if(a){a.state='inactiva';a.hp=0};
 window.aim=v=>mod('field_combat').aimFire(s,g.controls,v);window.angle=()=>s.sia.angle/deg;
 window.h=aim().hand;window.world=(wx,wy)=>xy({x:mod('util').wrapDelta(s.cam.x,wx,p.width)*g.renderer.width/g.renderer.worldW,y:(wy-s.cam.y)*g.renderer.height/g.renderer.worldH});
 window.finger=(a,type)=>g.canvas.dispatchEvent(new PointerEvent(type,{pointerId:13,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:a[0],clientY:a[1],bubbles:true,cancelable:true}));window.dest=world(h.x+76,h.y);window.nshots=()=>s.field.bolts.filter(o=>!o.pulse).length;
}'''
MEASURE='''()=>{
 const h=aim().hand, k=mod('util').wrap;robot.x=k(h.x+76,p.width);robot.y=h.y-11;robot.state='patrulla';robot.sleeping=false;robot.hp=0;
 aim();const base=angle();robot.hp=15;aim();const on=angle();
 const tx=Math.floor((h.x+38)/16),ty=Math.floor((h.y-5.5)/16),old=p.tileAt(tx,ty);p.setTile(tx,ty,3);aim();const blocked=angle();p.setTile(tx,ty,old);
 aim({x:robot.x+20,y:s.cam.y,w:g.renderer.worldW,h:g.renderer.worldH});const offscreen=angle();
 robot.x=k(h.x-76,p.width);aim();const behind=angle();robot.x=k(h.x+76,p.width);robot.y=h.y-66;aim();const outside=angle();
 return {base,on,blocked,offscreen,behind,outside,refuge:s.field.refuge(h.x,h.y),active:g.controls.sampler.mode,shots:nshots()};
}'''
ROOM='''()=>{
 const a=s.inside;if(a.room!=='dome')throw Error('Falta cúpula');a.x=92;a.dir=1;steps(4);
 window.guard=mod('watch_room').guardOf(s);window.shape=mod('watch_room').watchShape(guard,a.watch);window.fr=()=>{const z=g.renderer.worldSizeAt(s.escalaMundo());return [z,mod('watch_room').roomFrame(s,z.w,z.h,mod('habitat').ROOMS[a.room].width)]};
 const hand=mod('eva_model').SpriteEVA.grip(Math.round(a.x),0,mod('watch_room').deckPose(s));const dx=shape.x-hand.x;
 window.perfect=Math.atan2(shape.y-hand.y,dx);window.raw=perfect+8*deg;const wy=hand.y+Math.tan(raw)*dx;const [size,frame]=fr();
 window.target=xy({x:(shape.x-frame.origin)*frame.sc*g.renderer.width/size.w,y:(wy+frame.floor)*frame.sc*g.renderer.height/size.h});
 return [perfect/deg,raw/deg,guard.hp];
}'''

def run(b,f,mode,errors):
    q=Run(b,f,mode,errors,None);r=q.r;r(FIELD)
    if mode=='pad':r('pad.axes[2]=1;steps(2)')
    elif mode=='mouse':q.p.mouse.move(*r('dest'))
    else:r("finger(dest,'pointerdown')")
    m=r(MEASURE);assert m['active']==mode and not m['refuge'] and m['shots']==0,m
    base=m['base'];assert abs(base)<1.1 and all(abs(m[k]-base)<.01 for k in ['blocked','offscreen','behind','outside']),m
    assert (4<=base-m['on']<=6.01 if mode!='mouse' else abs(base-m['on'])<.01),m
    if mode=='touch':r("finger(dest,'pointerup')")
    if mode=='pad':r('pad.axes[2]=0')
    # Entrar de verdad en la sala desde la partida de visita legal; no se cambia el HP del guardián para este ensayo.
    r('q=>{g.startGame(q);steps(30)}',json.loads((ROOT/'test/fixtures/vestigios/cupula.json').read_text()));q.key('e');q.ok("s.inside?.room==='dome'")
    if r("s.sia.mode!=='fuego'"):q.key('v')
    center,raw,hp=r(ROOM);q.ok('!s.sia.waitRelease && !s.inside.watch.bolts.length');
    if mode=='pad':r('pad.axes[2]=Math.cos(raw);pad.axes[3]=Math.sin(raw);steps(2)')
    elif mode=='touch':r("finger(target,'pointerdown');steps(2)")
    else:q.p.mouse.move(*r('target'));q.tick(2)
    actual=r('angle()');assert (abs(actual-raw)<=1.4 if mode=='mouse' else abs(actual-center)+3<abs(raw-center) and abs(actual-raw)<7.3),(mode,center,raw,actual)
    if mode=='touch':r("finger(target,'pointerup')")
    else:
        q.ok('guard.hp==='+str(hp)+' && !s.inside.watch.bolts.length')
        if mode=='pad':r('btn(7,1);steps(2);btn(7,0)')
    q.tick(38)
    if mode!='mouse':q.ok('guard.hp==='+str(hp-3))
    else:q.ok('guard.hp==='+str(hp))
    q.ctx.close();print(f'{b.browser_type.name} {mode}: exterior {base:g}° → {m["on"]:g}°; sin ayuda tras terreno, fuera de vista/cono o detrás. Guardián: eje pedido {raw:.1f}°, cañón {actual:g}°; '+('un impacto de 3.' if mode!='mouse' else 'sin disparo.'),flush=True)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as td,ZipFile(a.xdc) as z,sync_playwright() as pw:
        f=Path(td)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').touch()
        for engine,modes in [(pw.chromium,['mouse','pad','touch']),(pw.webkit,['touch'])]:
            b=engine.launch();
            for mode in modes:run(b,f,mode,errors)
            b.close()
    assert not errors,errors
if __name__=='__main__':main()
