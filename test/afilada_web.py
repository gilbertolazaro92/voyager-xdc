#!/usr/bin/env python3
"""Juega las visitas portátiles offline, comprueba el dibujo aprobado y el instante de entrega del control."""
import argparse
import base64
import io
import sys
import tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from equipo_web import CLOCK
sys.path.insert(0, str(ROOT/'scripts'))
from muestra_afilada import export

PARENT = '''<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<style>*{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style><iframe sandbox="allow-scripts"></iframe>'''
# Prueba del dibujante: retratos de control y composición del caza en los dos extremos del corte.
PROBE = '''()=>{
 const r=__modules['src/game/flight_rig.js'], art=__modules['src/game/alcaudon_art.js'];
 const paint=(w,h,fn)=>{const z=document.createElement('canvas');z.width=w;z.height=h;fn(z.getContext('2d'));return z.toDataURL().split(',')[1];};
 const ref=p=>paint(344,190,c=>art.drawAfilada(c,174,88,1,art.afiladaPose(p,1.6,1,4),.8));
 const live=VOYAGER.play.air, sig=JSON.stringify(live), f={...live,phase:'morph',age:r.RIG_TIME,clock:0,spin:0,laserCD:0,rail:0};
 const last=r.rigCamera(f), end=paint(400,210,c=>r.fighterArtDirect(c,last.x,last.y,last.k,f,f.stock,last.p));
 const next={...f,phase:'fly',age:0}, first=paint(400,210,c=>r.fighterArtDirect(c,next.x,next.y,1,next,next.stock));
 const noAmmo=paint(400,210,c=>r.fighterArtDirect(c,next.x,next.y,1,next,{...next.stock,missiles:0}));
 const placement=(phase,station=null)=>{
  const f={...live,phase,age:phase==='stationLanding'?1.8:0,x:100,y:128,boss:!!station,
   foes:[],bolts:[],sparks:[],flash:0,handoff:0,stock:{...live.stock}};
  if(station){f.stationX=station.x;f.stationY=station.y;}else{delete f.stationX;delete f.stationY;}
  const z=document.createElement('canvas');z.width=800;z.height=421;
  const c=z.getContext('2d'),moves=[],translate=c.translate;
  c.translate=function(x,y){moves.push([x,y]);return translate.call(this,x,y);};
  __modules['src/game/flight_art.js'].flightView(c,800,421,{...VOYAGER.play,air:f});
  return moves[0];
 };
 const ordinary=placement('fly'),missingStation=placement('stationLanding'),bossFly=placement('fly',{x:150,y:52}),landing=placement('stationLanding',{x:150,y:52});
 return {base:ref(0),open:ref(1),end,first,noAmmo,ordinary,missingStation,bossFly,landing,stable:sig===JSON.stringify(live),cam:[last.x-f.x,last.y-f.y,last.k,last.p]};
}'''


def rgba(png):
    return Image.open(io.BytesIO(base64.b64decode(png))).convert('RGBA')


def visit(browser, parent, html, sim, portraits=False):
    mob = browser.browser_type.name == 'webkit'
    ctx = browser.new_context(offline=True, is_mobile=mob, has_touch=mob,
                              viewport={'width':390 if mob else 960, 'height':780 if mob else 540})
    ctx.add_init_script("if(window!==window.top){"+CLOCK+"}")
    p = ctx.new_page(); errors=[]; extra=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request',lambda r:extra.append(r.url) if r.url.startswith(('https:','http:','file:')) and r.url!=parent.as_uri() else None)
    p.goto(parent.as_uri());p.evaluate("localStorage.setItem('voyager.atlas.saves.v1','sello-prueba');localStorage.setItem('voyager.atlas.saves.v1.cross.1','diario-real')")
    host = p.evaluate('JSON.stringify(localStorage)')
    frame=p.query_selector('iframe');fr=frame.content_frame()
    frame.evaluate('(el,src)=>{el.srcdoc=src}',html.read_text())
    fr.wait_for_function("window.VOYAGER && window.steps && window.fieldVisitIsolated",polling=20)
    ev=fr.evaluate
    def ok(expr):assert ev(expr),expr
    def tick(n):ev('n=>steps(n)',n)
    def wait(expr, n=1400):
        ev('([test,n])=>{const pred=Function("return "+test);for(let i=0;i<n;i++){if(pred())return;steps(1)}throw Error(test)}',[expr,n])
    def key(k, n=3):
        p.keyboard.down(k);tick(n);p.keyboard.up(k);tick(3)
    def tap(rect):
        x,y=ev('r=>{const b=g.canvas.getBoundingClientRect();return [b.left+(r.x+(r.w||0)/2)*b.width/g.renderer.width,b.top+(r.y+(r.h||0)/2)*b.height/g.renderer.height]}',ev(rect));p.touchscreen.tap(x,y);tick(4)
    if mob:
        ok('!VOYAGER.worldVisible');tick(12);p.set_viewport_size({'width':480,'height':255})
        fr.wait_for_function('innerWidth>innerHeight',polling=20)
        ev('VOYAGER.resizeForViewport()')
    tick(26);ev('window.g=VOYAGER;window.s=g.play;void 0')
    ok("origin==='null' && typeof webxdc==='undefined' && ['0.53.8','0.54.0'].includes(g.version) && g.worldVisible && !localStorage.getItem(g.saves.key)")
    ok("s.air?.sim===true && s.air.phase==='brief' && s.yard.node==='M-02'" if sim else "s.air?.sim===false && s.air.phase==='alert' && s.viaje.ticket.from==='P3' && s.viaje.destino.id==='P5L0'")
    if portraits:
        pix=ev(PROBE);assert pix['stable'] and pix['cam']==[0,0,1,1]
        first,end,empty=(rgba(pix[k]) for k in ('first','end','noAmmo'))
        assert first.getbbox() and first.tobytes()==end.tobytes() and first.tobytes()!=empty.tobytes()
        assert pix['ordinary']==[45,100] and pix['missingStation']==[45,100] and pix['bossFly']==[45,100],pix
        assert pix['landing']==[92,93],pix['landing']
        if not mob:
            for state,ref in [('base','base'),('open','abierta')]:
                expected=Image.open(ROOT/f'test/fixtures/alcaudon/afilada-{ref}.png').convert('RGBA')
                refpic=rgba(pix[state]);assert expected.size==refpic.size and expected.tobytes()==refpic.tobytes(),ref
    sig="JSON.stringify([s.alcaudon,s.inventario.toJSON(),s.bodega.toJSON(),s.workshop])";before=ev(sig)
    ev("document.querySelector('#game').focus()")
    if mob:tap("s.air.rects.find(o=>o.key==='start')")
    else:key('Enter')
    ok("s.air.phase==='morph'");tick(145);ok("s.air.phase==='morph' && !s.air.foes.length")
    wait("s.air.phase==='fly'");tick(5)
    if sim:
        wait('s.air.foes.length>0');l=ev('s.air.stock.laser')
        if mob:tap('g.touch.buttons.A');tap('g.touch.buttons.B')
        else:key('ArrowRight',5);key('Space',6);key('x')
        ok(f's.air.stock.laser<{l} && s.air.stock.missiles===3 && s.air.bolts.some(b=>b.k==="m")')
        if mob:tap('g.touch.buttons.P')
        else:key('Escape')
        ok("s.air.phase==='hold'");tick(18)
        if mob:tap("s.air.rects.find(o=>o.key==='exit')")
        else:key('ArrowRight');key('Enter')
        ok("!s.air && s.supplyModal.kind==='armory'");assert before==ev(sig)
    else:
        for _ in range(3):
            wait("s.air.foes.some(e=>e.x<355) && !s.air.bolts.some(b=>b.k==='m') && s.air.rail<=0")
            if mob:tap('g.touch.buttons.B')
            else:key('x')
        wait("s.air.phase==='result'");ok("s.air.down===3 && s.air.stock.missiles===0");tick(18)
        if mob:tap("s.air.rects.find(o=>o.key==='finish')")
        else:key('Enter')
        wait('!s.air && !s.viaje');ok("s.cuerpo.id==='P5L0' && s.inventario.count('scrap')===5")
    assert host==p.evaluate('JSON.stringify(localStorage)') and not errors and not extra,(errors,extra)
    ctx.close()
    print(browser.browser_type.name, 'M-02: desplegar, disparar y salir sin coste.' if sim else 'Ruta: tres buscadores, victoria, salvamento y llegada.',
          'Sin peticiones externas ni cambios en las ranuras del anfitrión.',flush=True)


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--m02',type=Path);ap.add_argument('--ruta',type=Path);args=ap.parse_args()
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        d=Path(td);host=d/'parent.html';host.write_text(PARENT)
        files={}
        for k,actual in [('m02',args.m02),('ruta',args.ruta)]:
            files[k]=actual or d/(k+'.html')
            if not actual:export(args.xdc,files[k],k)
        for engine in (pw.chromium,pw.webkit):
            b=engine.launch()
            for k,site in files.items():visit(b,host,site,k=='m02',portraits=True)
            b.close()
        print('Retratos A inicial y desplegado idénticos a los aprobados en Chromium. Última pose de despliegue y primera de vuelo: mismos píxeles en ambas visitas, en Chromium y WebKit.')

if __name__=='__main__':main()
