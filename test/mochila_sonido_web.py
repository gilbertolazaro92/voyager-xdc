#!/usr/bin/env python3
"""Regresión de audio de EVA: mide SOLO el chorro a la salida de su ganancia, en el XDC sin red.
--base compara también los gestos perdidos y la interrupción de fotogramas con 0.48.0.
No cambia el mezclador, la geometría, la cámara ni el reloj de Web Audio.
"""
import argparse, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from veterano import VETERAN

FREEZE = '''{let held=[],frozen=false;const raf=requestAnimationFrame.bind(window);window.freezeView=()=>{frozen=true};window.thawView=()=>{frozen=false;held.splice(0).forEach(f=>raf(f))};window.requestAnimationFrame=f=>raf(t=>frozen?held.push(f):f(t));}'''
PROBE = '''()=>{window.g=VOYAGER;window.s=g.play;window.a=g.audio;window.jets=[];window.jetLive=()=>!!a.jetRun||a.loops.has('jet');window.level=()=>0;
 const graph=a.graph.bind(a);a.graph=(src,...args)=>{const v=graph(src,...args);
 if(src.buffer && src.buffer===a.cache.get('jet')){const c=a.context;if(!window.jetMeter){const m=c.createAnalyser(),zero=c.createGain();m.fftSize=1024;m.connect(zero);zero.gain.value=0;zero.connect(c.destination);window.jetMeter=m;const buf=new Float32Array(m.fftSize);window.level=()=>{m.getFloatTimeDomainData(buf);return Math.sqrt(buf.reduce((s,x)=>s+x*x,0)/buf.length)}}
 v.g.connect(jetMeter);const rec={ended:false};jets.push(rec);src.addEventListener('ended',()=>rec.ended=true);}
 return v;};window.dx0=()=>__modules['src/game/util.js'].wrapDelta(startX,s.player.x,s.planet.width);
 window.finger=(type,id,stick,delta=0)=>{const el=g.canvas,r=el.getBoundingClientRect(),base=g.touch.stickBase;const x=stick?base.x:g.renderer.width*.65,y=stick?base.y-28+delta:g.renderer.height*.56;
 el.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:id,isPrimary:id===41,button:0,buttons:/up|cancel|lost/.test(type)?0:1,bubbles:true,cancelable:true,clientX:r.left+x*r.width/g.renderer.width,clientY:r.top+y*r.height/g.renderer.height}));};
 g.state.seed=123456789;g.state.planetType='normal';}'''

def wait(p,expr,t=8000):p.wait_for_function(expr,polling=25,timeout=t)
def quiet(p):wait(p,"level()<.00001 && !jetLive() && jets.every(o=>o.ended)")
def hear(p):wait(p,"s.player.jetActive && level()>.016 && jetLive()")
def status(p):return p.evaluate('({power:s.player.power,stick:g.touch.stick.active,jet:jetLive(),rms:+level().toFixed(5),ended:jets.every(o=>o.ended)})')
def off_or_old(p,old,label,frames=True):
    start=p.evaluate('a.context.currentTime');wait(p,'a.context.currentTime>'+str(start+.45));v=status(p);print(label,v,flush=True)
    if old:assert v['rms']>.016 and not v['ended'],v
    else:assert v['rms']<.00001 and v['ended'] and not v['jet'] and (not frames or not v['power']),v

def desk(p,old):
    p.bring_to_front();p.locator('#game').focus();k=p.keyboard;k.down('Enter');wait(p,'g.engine.scene===s');k.up('Enter');wait(p,"s.player?.onGround && a.usable('world')");p.evaluate('window.startX=s.player.x');k.down('ArrowUp');hear(p);start=p.evaluate('a.context.currentTime');wait(p,'a.context.currentTime>'+str(start+.75));hear(p);assert p.evaluate("g.version==='0.48.0'||g.version==='0.48.1'?jets.length===1:jets.length>=3");k.up('ArrowUp');quiet(p);wait(p,'s.player.onGround');count=p.evaluate('jets.length');
    k.down('ArrowLeft');wait(p,'dx0() < -85');k.up('ArrowLeft');quiet(p);k.down('ArrowRight');wait(p,'dx0()>=-3');k.up('ArrowRight');quiet(p);assert p.evaluate('n=>Math.abs(dx0())<15 && jets.length===n',count);print('Ida y vuelta a pie, mismo punto sin reactivar una fuente.',flush=True)
    k.down('ArrowUp');hear(p);p.evaluate('freezeView()');k.up('ArrowUp');off_or_old(p,old,'Sin fotogramas tras soltar',False);p.evaluate('thawView()');quiet(p);wait(p,'s.player.onGround');
    k.down('ArrowUp');hear(p);p.evaluate("window.dispatchEvent(new Event('blur'));void 0");off_or_old(p,old,'Pérdida de foco sin keyup');k.up('ArrowUp');quiet(p);wait(p,'s.player.onGround');
    if old:return
    p.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',repeat:true}));void 0");quiet(p);assert not p.evaluate('s.player.jetActive')
    p.evaluate("window.mockPad={id:'Jet QA',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[mockPad]});mockPad.axes[1]=-1;void 0");hear(p);p.evaluate('mockPad.axes[1]=0');quiet(p);wait(p,'s.player.onGround');print('Mando: soltar el eje corta el jet.',flush=True)
    # Cortar y volver a encender rápidamente: el onended antiguo no silencia la nueva voz.
    for _ in range(4):
        k.down('ArrowUp');hear(p);k.up('ArrowUp');wait(p,'!s.player.jetActive');
    quiet(p);k.down('ArrowUp');hear(p);k.press('Escape');wait(p,'s.paused');k.up('ArrowUp');quiet(p);k.press('Escape');wait(p,'!s.paused && s.player.onGround');quiet(p)
    p.evaluate('s.player.jetFuel=6');k.down('ArrowUp');hear(p);wait(p,'s.player.jetLatch && !s.player.jetActive');quiet(p);k.up('ArrowUp');print('Pulsos repetidos, pausa y depósito agotado: se cortan todas las voces del jet.',flush=True)

def mobile(p,old):
    pt=p.evaluate('''()=>{const b=g.canvas.getBoundingClientRect(),q=g.title.rects[g.title.options().findIndex(x=>x.id==='new')];return [b.x+(q.x+q.w/2)*b.width/g.renderer.width,b.y+(q.y+q.h/2)*b.height/g.renderer.height]}''');p.touchscreen.tap(*pt);wait(p,"s.player?.onGround && a.usable('world')")
    send=lambda t,i,stick,d=0:p.evaluate('args=>finger(...args)',[t,i,stick,d]);send('pointerdown',41,True);hear(p);send('pointerdown',42,False);assert p.evaluate('!!g.touch.pinch && !g.touch.stick.active');send('pointermove',41,True,-3);send('pointerup',41,True,-3);off_or_old(p,old,'Ceder el stick a la pinza y levantar su dedo');send('pointerup',42,False);quiet(p);wait(p,'s.player.onGround')
    send('pointerdown',41,True);hear(p);send('lostpointercapture',41,True);off_or_old(p,old,'Pérdida de captura sin pointerup');send('pointerup',41,True);quiet(p);wait(p,'s.player.onGround')
    if not old:
        send('pointerdown',41,True);hear(p);send('pointercancel',41,True);quiet(p);send('pointerdown',41,True);hear(p);send('pointerup',41,True);quiet(p)

def run(pw,xdc,old):
    errors=[]
    with tempfile.TemporaryDirectory() as tmp,ZipFile(xdc) as z:
        assert z.testzip() is None;f=Path(tmp)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').write_text('/* offline */')
        for engine,mob in [(pw.chromium,False),(pw.webkit,True)]:
            b=engine.launch();c=b.new_context(offline=True,viewport={'width':667 if mob else 960,'height':297 if mob else 540},is_mobile=mob,has_touch=mob);c.add_init_script(VETERAN+FREEZE);c.on('request',lambda req:errors.append(req.url) if req.url.startswith(('https:','http:')) else None);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f.as_uri());wait(p,'VOYAGER.title.rects?.length>0');p.evaluate(PROBE);print(p.evaluate('g.version'),engine.name,flush=True);(mobile if mob else desk)(p,old);c.close();b.close()
    assert not errors,errors

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--solo-base',action='store_true');a=ap.parse_args()
    with sync_playwright() as pw:
        if a.base:run(pw,a.base,True)
        if not a.solo_base:run(pw,a.xdc,False)
