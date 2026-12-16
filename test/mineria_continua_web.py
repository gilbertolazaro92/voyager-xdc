#!/usr/bin/env python3
"""Una veta de geometría conocida, cliente real. No se sustituye la broca, la física del suelo ni el inventario."""
import argparse,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run

FIX='''()=>{
 g.state.seed=86135;g.startGame();steps(3);window.p=s.planet;window.e=s.player;window.X=p.spawnTileX-22;window.Y=p.heightMap[X]-9;
 window.grid=()=>{s.clearDrill();s.sia.interrupt();e.inventory.load(null);e.facing=1;s.hab=null;s.ruins=[];
 for(let dx=-6;dx<=6;dx++){for(let dy=-4;dy<=2;dy++)p.setTile(X+dx,Y+dy,dy===1?9:0);p.refreshColumn(X+dx)}
 for(const [dx,dy] of [[1,0],[2,0],[3,0],[1,-2]]){p.setTile(X+dx,Y+dy,2);p.refreshColumn(X+dx)}
 p.trees=[];p.plants=[];e.putOnSurface((X+.5)*16);e.vx=e.vy=0;steps(95);return [e.x,e.y,X,Y]};
 window.coords=(dx,dy)=>{const r=g.renderer,b=g.canvas.getBoundingClientRect(),u=__modules['src/game/util.js'];return [b.x+u.wrapDelta(s.cam.x,(X+dx)*16,p.width)*b.width/r.worldW,b.y+((Y+dy)*16-s.cam.y)*b.height/r.worldH]};
 window.ore=i=>p.tileAt(X+i,Y);window.count=()=>e.inventory.count('dirt');grid();
 window.padaim=(dx,dy)=>{pad.axes[2]=.5;steps(1);pad.axes[2]=0;for(let i=0;i<145;i++){const cur=s.padCursor||{x:0,y:0},ax=(X+dx)*16-e.x-cur.x,ay=(Y+dy)*16-e.y-cur.y,n=Math.hypot(ax,ay);if(n<.85)break;pad.axes[2]=ax/n;pad.axes[3]=ay/n;steps(1)}pad.axes[2]=pad.axes[3]=0;steps(2)};
 window.finger=(xy,type,id=2)=>g.canvas.dispatchEvent(new PointerEvent(type,{pointerType:'touch',isPrimary:id===2,pointerId:id,buttons:type==='pointerup'?0:1,button:0,clientX:xy[0],clientY:xy[1],bubbles:true,cancelable:true}));
}'''

def run(b,f,mode,errors):
    q=Run(b,f,mode,errors,None);r=q.r;r(FIX)
    def start(dx,dy):
        pt=r(f'coords({dx},{dy})')
        if mode=='mouse':q.p.mouse.move(*pt);q.p.mouse.down()
        if mode=='keys':q.p.keyboard.down('e')
        if mode=='touch':r("a=>finger(a,'pointerdown')",pt)
        if mode=='pad':r(f'padaim({dx},{dy});btn(7,1)')
        q.tick(2)
    def stop():
        if mode=='mouse':q.p.mouse.up()
        if mode=='keys':q.p.keyboard.up('e')
        if mode=='touch':r("finger(coords(1.5,.5),'pointerup')")
        if mode=='pad':r('btn(7,0)')
        q.tick(2)
    # Táctil / RT empiezan en el aire, justo por encima del bloque; E no necesita cursor.
    start(1.52,-.12 if mode in ('pad','touch') else .5);q.ok('s.minando?.tx===X+1 && s.rayo.disparando && count()===0')
    # Cronómetro del juego, no del CI: el bloque manual cae al paso 27, el vecino al 57 desde el relevo.
    q.tick(12);q.ok('ore(1)===2 && count()===0 && s.minando.progreso>.52 && s.minando.progreso<.54');
    q.tick(12);q.ok('ore(1)===2 && s.minando.progreso>.97 && count()===0');q.tick(1);q.ok('ore(1)===0 && ore(2)===2 && count()===1');
    q.tick(28);q.ok('ore(2)===2 && count()===1 && s.minando.tx===X+2 && s.minando.progreso>.48 && s.minando.progreso<.51');
    q.tick(28);q.ok('ore(2)===2 && s.minando.progreso>.96 && s.minando.progreso<1 && count()===1');
    q.tick(1);q.ok('!ore(2) && count()===2');q.tick(1);q.ok('ore(1)===0 && ore(2)===0 && ore(3)===2 && count()===2 && s.minando?.tx===X+3');stop();q.tick(65);q.ok('ore(3)===2 && count()===2 && !s.minando && !s.drillRun && !s.rayo?.disparando');
    r('grid()');start(2.85,.52);q.tick(155)
    if mode=='keys':q.ok('count()===3 && !ore(1) && !ore(2) && !ore(3)')
    else:q.ok('count()===2 && ore(1)===2 && !ore(2) && !ore(3)')
    q.ok('s.drillRun?.stopped && p.tileAt(X+1,Y-2)===2 && !s.rayo?.disparando');stop()
    # También se cancela un primer bloque empezado; reiniciar no hereda esa fisura.
    r('grid()');start(1.5,.5);q.tick(20);stop();q.ok('ore(1)===2 && count()===0 && !s.minando');start(1.5,.5);q.tick(12);q.ok('ore(1)===2 && count()===0');stop()
    r('grid();for(let i=1;i<=3;i++)p.setTile(X+i,Y,3)');start(1.5,.5);q.tick(38);q.ok("ore(1)===3 && !e.inventory.count('stone')");q.tick(1);q.ok("!ore(1) && e.inventory.count('stone')===1");q.tick(70);q.ok("ore(2)===3 && e.inventory.count('stone')===1");q.tick(1);q.ok("!ore(2) && e.inventory.count('stone')===2");stop()
    if mode=='mouse':
        r('grid()');start(1.5,-.12);q.tick(65);q.ok('count()===0 && ore(1)===2');stop()
        # Un almacén lleno no borra terreno; una zapata de hábitat tampoco.
        r('grid()');start(1.5,.5);protected=r('''()=>{try{s.hab={x:(X+6.5)*16,y:Y*16,feet:[(Y+1)*16],door:(Y+1)*16};for(let i=0;i<100;i++)s.updateTool(g.controls,1/60,e);return [ore(1),ore(2),ore(3),count(),s.drillRun.stopped]}finally{s.hab=null}}''');assert protected==[0,2,2,1,True],protected;stop()
        r("grid();e.inventory.add('wood',100000)");start(1.5,.5);q.tick(75);q.ok('ore(1)===2 && !count() && s.drillRun.stopped');stop()
    if mode=='touch':
        r('grid()');start(1.5,.5);q.ok('!!s.minando');r("finger(coords(3.5,-1),'pointerdown',3);steps(45)");q.ok('g.touch.pinch!=null && !s.minando && !s.rayo?.disparando && !count()');r("finger(coords(3.5,-1),'pointerup',3)");stop()
    if mode=='pad':
        r('grid()');start(1.5,.5);r('btn(9,1);steps(2);btn(9,0);steps(3)');q.ok('s.paused && !s.drillRun');q.pad(9);q.tick(55);q.ok('!s.paused && ore(1)===2 && !count()');stop()
    q.ctx.close();print(b.browser_type.name,mode,'· tierra: 27 pasos iniciales, 57 por relevo, grieta al 50 % sin entrega; corte antes del tercero, sin saltos diagonales.',flush=True)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as td,ZipFile(a.xdc) as z,sync_playwright() as pw:
        f=Path(td)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').touch()
        for engine,modes in [(pw.chromium,['mouse','keys','pad','touch']),(pw.webkit,['touch'])]:
            b=engine.launch();
            for mode in modes:run(b,f,mode,errors)
            b.close()
    assert not errors,errors
if __name__=='__main__':main()
