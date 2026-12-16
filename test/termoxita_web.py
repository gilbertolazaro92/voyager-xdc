#!/usr/bin/env python3
"""Broca sobre el XDC: vena expuesta y bolsa somera. El arnés sólo prepara el punto de EVA y las pruebas de espacio libre."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from pradera_web import unpack

P="""()=>{window.mod=n=>__modules['src/game/'+n+'.js'];window.dx=(a,b)=>mod('util').wrapDelta(a,b,s.planet.width);window.stand=q=>{s.player.putOnSurface(q.x-18);s.player.facing=1;const k=g.renderer.worldSizeAt(g.zoom);s.cam.x=mod('util').wrap(s.player.x-k.w/2,s.planet.width);s.cam.y=s.player.y-19-k.h/2;s.horizonY=null;};window.point=(wx,wy)=>xy({x:dx(s.cam.x,wx)*g.renderer.width/g.renderer.worldW,y:(wy-s.cam.y)*g.renderer.height/g.renderer.worldH});window.surf=s.heatVeins?.find(v=>v.ty===v.top);window.deep=s.heatVeins?.find(v=>v.ty===v.top+1)}"""

def drill(q, wx, wy, ticks=None):
    q.p.mouse.move(*q.r(f'point({wx},{wy})'));q.tick(2);ticks=ticks or q.r("Math.ceil(60*__modules['src/game/mining.js'].tiempoPicado(s.rayo.item))+2");q.p.mouse.down();q.tick(ticks);q.p.mouse.up();q.tick(3)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);ap.add_argument('--visita',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'red.html';f.with_name('webxdc.js').write_text('');print('XDC',unpack(a.xdc,f),flush=True);b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots);r=q.r;r("g.state.seed=123456789;g.startGame();g.setZoom(1);s.hora=13");r(P);q.ok('s.heatVeins.length===24&&s.cuerpo.id===\'P0\'&&!!deep');r('stand(surf);s.hud.toasts.length=0');q.tick(3);rec=r('s.captureState()');target=r('[surf.tx,surf.ty]');pt=r('point(surf.x,surf.ty*16-6)');q.p.mouse.move(*pt);q.tick(3);q.ok("s.rayo?.cerca&&s.rayo.item==='termoxita'");q.photo('43-veta')
        r("s.inventario.load({slots:Array(s.inventario.size-1).fill('stone:64').concat('termoxita:62')})");drill(q,'surf.x','surf.ty*16-6');q.ok("s.inventario.count('termoxita')===62&&s.planet.tileAt(surf.tx,surf.ty)===15");r('s.inventario.load(null)');drill(q,'surf.x','surf.ty*16-6');q.ok("s.inventario.count('termoxita')===5&&s.planet.tileAt(surf.tx,surf.ty)===0&&!s.inventario.count('iolite')&&!s.inventario.count('crystal')");r('stand(deep)');q.tick(3);drill(q,'deep.x','deep.top*16+5');q.ok("s.planet.tileAt(deep.tx,deep.top)===0&&s.planet.tileAt(deep.tx,deep.ty)===15");drill(q,'deep.x','deep.ty*16-5');q.ok("s.inventario.count('termoxita')===10&&s.planet.tileAt(deep.tx,deep.ty)===0");r('s.saveToSlot(2)');q.p.reload();r(INIT);r('g.startGame(g.saves.get(2))');r(P);q.ok("s.inventario.count('termoxita')===10&&s.planet.tileAt(deep.tx,deep.ty)===0&&s.planet.tileAt(surf.tx,surf.ty)===0");r('s.ship.arrive(s.player);steps(4)');q.key('m');q.travel('P0L0');q.ok("s.cuerpo.zone==='hot'&&s.cuerpo.kind==='luna'&&!s.heatVeins.length");q.key('m');q.travel('P0');q.ok(f"!s.planet.tileAt({target[0]},{target[1]})&&s.inventario.count('termoxita')===10");print('Broca: dos extracciones de cinco, rechazo íntegro con sólo dos huecos de pila, ninguna duplicación tras carga y regreso; luna caliente sin mineral.',flush=True);q.ctx.close()
        if a.base:
            old=f.with_name('anterior.html');unpack(a.base,old);q=Run(b,old,'keys',errors,None);r=q.r;r('g.state.seed=123456789;g.startGame();');r(P);r('t=>stand({x:(t+.5)*16})',target[0]);q.tick(4);drill(q,str((target[0]+.5)*16),str(target[1]*16+4));q.ok(f'!s.planet.tileAt({target[0]},{target[1]})');oldrec=r('s.captureState()');q.ctx.close();q=Run(b,f,'keys',errors,None);q.r('v=>g.startGame(v)',oldrec);q.ok(f"!s.planet.tileAt({target[0]},{target[1]})&&!s.inventario.count('termoxita')");q.ctx.close();print('Un hueco hecho antes de 0.43 no se rellena al actualizar.',flush=True)
        b.close();b=pw.webkit.launch();q=Run(b,f,'touch',errors,None);r=q.r;r('o=>g.startGame(o)',rec);r("g.i18n.setLanguage('en');s.ship.arrive(s.player);steps(4);window.keysSeen=[];const t=g.i18n.t.bind(g.i18n);g.i18n.t=(k,...args)=>{keysSeen.push(k);return t(k,...args)}");q.act('S');q.choose('P0');q.hit('s.chartUi.inspect');q.ok("keysSeen.includes('heatSignal')&&keysSeen.includes('ioRich')");q.ctx.close();b.close();assert not errors,errors
        if a.visita:a.visita.write_text(json.dumps(rec,separators=(',',':'))+'\n')
if __name__=='__main__':main()
