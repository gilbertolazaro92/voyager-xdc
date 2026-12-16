#!/usr/bin/env python3
"""EVA: gestos del navegador (CDP táctil), mismo XDC sin red, reloj Web Audio real.
--base permite comparar el roce sin llama con la edición publicada 0.48.1.
Emulación móvil de Chromium, no un teléfono físico ni una grabación del usuario.
"""
import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from veterano import VETERAN
from mochila_sonido_web import FREEZE

# Medir los arranques, el chorro y los cortes, incluidos los ya retirados del registro del juego.
METER = '''() => {
 const g=window.g=VOYAGER, s=window.s=g.play, a=window.a=g.audio;
 window.parts=[];window.traceJet=false;window.maxFlame=0;window.maxRms=0;window.signal=()=>0;
 const graph=a.graph.bind(a);a.graph=(src,...args)=>{const v=graph(src,...args);
   const id=['jet','jetOn','jetOff','jetDry'].find(k=>src.buffer && a.cache.get(k)===src.buffer);
   if(id){const c=a.context;if(!window.jm){const m=window.jm=c.createAnalyser(),mute=c.createGain();m.fftSize=512;
     mute.gain.value=0;m.connect(mute);mute.connect(c.destination);const buf=new Float32Array(m.fftSize);
     window.signal=()=>{m.getFloatTimeDomainData(buf);return Math.sqrt(buf.reduce((n,x)=>n+x*x,0)/buf.length)};}
     v.g.connect(jm);const part={id,loop:src.loop,ended:false};parts.push(part);src.addEventListener('ended',()=>part.ended=true);}
   return v;};
 const step=s.ear.step.bind(s.ear);s.ear.step=(dt,k)=>{step(dt,k);if(traceJet){maxFlame=Math.max(maxFlame,s.player.pose().thrust);maxRms=Math.max(maxRms,signal());}};
 window.setOrigin=()=>{window.x0=s.player.x;};window.dx=()=>__modules['src/game/util.js'].wrapDelta(x0,s.player.x,s.planet.width);
 g.state.seed=123456789;g.state.planetType='normal';
}'''

def run(pw,path,old):
    errs=[]
    with tempfile.TemporaryDirectory() as tmp,ZipFile(path) as z:
        assert z.testzip() is None
        f=Path(tmp)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').write_text('/* anfitrión offline */')
        b=pw.chromium.launch();opts=dict(pw.devices['Pixel 7']);opts.pop('default_browser_type',None);opts.update(viewport={'width':820,'height':390},screen={'width':820,'height':390},device_scale_factor=2,offline=True)
        c=b.new_context(**opts);c.add_init_script(VETERAN+FREEZE);c.on('request',lambda q:errs.append(q.url) if q.url.startswith(('http:','https:')) else None)
        p=c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.goto(f.as_uri());r=p.evaluate;cdp=c.new_cdp_session(p)
        def wait(expr,ms=12000):p.wait_for_function(expr,polling=15,timeout=ms)
        def quiet():wait('signal()<.00001 && parts.every(x=>x.ended)')
        def point(x,y):return {'x':base[0]+x*base[2], 'y':base[1]+y*base[3], 'id':1}
        def send(kind,*pts):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(pts)})
        wait('VOYAGER.title.rects?.length>0');r(METER);pt=r('''()=>{const q=g.title.rects[g.title.options().findIndex(v=>v.id==='new')],b=g.canvas.getBoundingClientRect();return [b.x+(q.x+q.w/2)*b.width/g.renderer.width,b.y+(q.y+q.h/2)*b.height/g.renderer.height]}''')
        p.touchscreen.tap(*pt);wait("s.player?.onGround && g.touch.active && a.usable('world')");base=r('''()=>{const b=g.canvas.getBoundingClientRect(),t=g.touch.stickBase,sx=b.width/g.renderer.width,sy=b.height/g.renderer.height;return [b.x+t.x*sx,b.y+t.y*sy,sx,sy]}''')
        print(gver:=r('g.version'), '· Chromium móvil · fuente física y señal de las cuatro voces de la mochila',flush=True)
        if old:assert gver=='0.48.1'
        # Nuevo gesto intencional: levantar el dedo en pleno vuelo. No falsear el audio ni reconstruir coordenadas del mundo.
        send('touchStart',point(0,-30));wait('s.player.jetActive && signal()>.025');p.wait_for_timeout(290);send('touchEnd');quiet();wait('s.player.onGround');r('setOrigin()');baseParts=r('parts.length');r('traceJet=true');
        # Una trayectoria casi horizontal oscila menos de 1 píxel lógico por encima/debajo del eje. La tobera se dibuja a partir de .035.
        for sign in (-1,1):
            send('touchStart',point(31*sign,0));
            for _ in range(6):
                send('touchMove',point(31*sign,-.9));p.wait_for_timeout(85);send('touchMove',point(31*sign,.9));p.wait_for_timeout(80)
            if sign<0:wait('dx() < -68')
            else:
                # A la vuelta el tramo inicial basta normalmente; corregir con el stick si hace falta.
                if r('dx() < -4'):wait('dx() >= -4')
            send('touchEnd');quiet();
            if sign<0:away=r('dx()')
        r('traceJet=false');snap=r('i=>({ons:parts.slice(i).filter(x=>x.id==="jetOn").length,parts:parts.length-i,power:maxFlame,rms:maxRms,dx:dx()})',baseParts)
        print('Ida/vuelta a pie con un desvío vertical de 0,9 px; ida',round(away),'px, lectura',snap,flush=True)
        assert snap['power']<.035 and away< -68
        if old:assert snap['ons']>=5 and snap['rms']>.004,snap
        else:
            assert snap['parts']==0 and snap['rms']<.00001 and snap['power']==0,snap
        # Regreso exacto cerca de la marca con los controles, aun si el host tardó diferente en la ida.
        for _ in range(3):
            dist=r('dx()');
            if abs(dist)<13:break
            send('touchStart',point(-23 if dist>0 else 23,0));wait('dx()<=2' if dist>0 else 'dx()>=-2');send('touchEnd');quiet()
        assert abs(r('dx()'))<16
        if not old:
            # Dos pulsaciones separadas no suman tiempo. Ni siquiera crean el efecto corto de arranque.
            wait('s.player.onGround && Math.abs(s.player.vx)<.02 && s.player.jetFuel===s.player.maxJet');
            start,fuel,y=r('[parts.length,s.player.jetFuel,s.player.y]');
            for _ in range(2):
                send('touchStart',point(0,-32));p.wait_for_timeout(220);send('touchEnd');p.wait_for_timeout(55)
            after=r('[parts.length,s.player.jetFuel,s.player.y]');assert after[:2]==[start,fuel] and abs(after[2]-y)<.05,([start,fuel,y],after)
            # Señal continua a pesar de que cada fuente individual termina sola; cancelar con la vista detenida.
            send('touchStart',point(0,-32));wait('s.player.jetActive && signal()>.03');samples=r('''async()=>{let q=[];for(let n=0;n<24;n++){await new Promise(f=>setTimeout(f,28));q.push(signal());}return q;}''');assert min(samples)>.008,min(samples)
            r('freezeView()');send('touchEnd');quiet();partsDone=r('parts.length');p.wait_for_timeout(300);assert r('parts.length')==partsDone;r('thawView()');wait('s.player.onGround');
            # Ningún callback touchend ni fotograma: el audio programado termina por la duración del PCM. No se mandan órdenes de stop desde la prueba.
            send('touchStart',point(0,-32));wait('s.player.jetActive && signal()>.03');ons=r("parts.filter(x=>x.id==='jetOn').length")
            r('freezeView()');p.wait_for_timeout(320);assert r('signal()<.00001 && parts.every(x=>x.ended)');r('thawView()');wait('signal()>.035');assert r("parts.filter(x=>x.id==='jetOn').length")==ons
            # WebView entrega sólo el TouchEvent final. El respaldo no se basa en equiparar touch.identifier con pointerId.
            r("window.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[],bubbles:true}));void 0");quiet();assert r('!g.touch.stick.active && !s.player.jetActive');send('touchCancel');wait('s.player.onGround');
            assert r("parts.filter(x=>x.id==='jet').length>3 && parts.every(x=>!x.loop)")
            print('Toques cortos: sin voz, gasto ni despegue. Chorro sostenido audible; al soltar o congelar la vista: RMS 0 y fuentes finitas terminadas.',flush=True)
        c.close();b.close()
    assert not errs,errs

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--solo-base',action='store_true');args=ap.parse_args()
    with sync_playwright() as pw:
        if args.base:run(pw,args.base,True)
        if not args.solo_base:run(pw,args.xdc,False)
