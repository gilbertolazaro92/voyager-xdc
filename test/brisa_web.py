#!/usr/bin/env python3
"""Primeros segundos a pie: compara la mezcla de verdad en dos XDC sin red, no dos rendiciones normalizadas.
Abrir el adjunto con un perfil limpio (incluida la música), salir al título y pulsar Nueva partida con tacto.
La prueba histórica 0.48.2 → 0.48.3 sigue en brisa_483_web.py.
"""
import argparse, math, tempfile, tomllib
from edition_order import edition_order
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from brisa_483_web import TRACE
from astillero_web import ROOT

# Derivación en paralelo con ganancia de monitor cero, posterior al limitador Y a General.
CAPTURE='''seconds=>new Promise(resolve=>{
 const c=a.context,d=a.finalOutput?.()||a.limiter||a.output(),proc=c.createScriptProcessor(1024,2,2),z=c.createGain();
 z.gain.value=0;d.connect(proc);proc.connect(z);z.connect(c.destination);
 let n=0,sq=0,quiet=0,peak=0,first=null,last=null,streak=0,gap=0;
 proc.onaudioprocess=e=>{const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1);let sum=0;
   for(let j=0;j<l.length;j++)sum+=(l[j]*l[j]+r[j]*r[j])/2;
   const rms=Math.sqrt(sum/l.length);sq+=sum;peak=Math.max(peak,rms);
   if(rms<1e-8){quiet+=l.length;streak+=l.length;gap=Math.max(gap,streak)}else{if(first===null)first=n/c.sampleRate;last=n/c.sampleRate;streak=0}
   n+=l.length;if(n>=seconds*c.sampleRate){proc.onaudioprocess=null;d.disconnect(proc);proc.disconnect();z.disconnect();
     resolve({rms:Math.sqrt(sq/n),peak,quiet:quiet/n,first,last,gap:gap/c.sampleRate});}
 };
})'''
HASHES='''async()=>{const b=__modules['src/core/foley_bank.js'],out={};for(const id of [...Object.keys(b.CUES),...Object.keys(b.BEDS)]){
 const h=await crypto.subtle.digest('SHA-256',b.synthFoley(id).buffer);out[id]=[...new Uint8Array(h)].map(v=>v.toString(16).padStart(2,'0')).join('');}return out;}'''

def trial(b,pw,path,old):
    errs=[]
    with ZipFile(path) as z,tempfile.TemporaryDirectory() as tmp:
        ver=tomllib.loads(z.read('manifest.toml').decode())['version'];d=Path(tmp);f=d/'index.html';f.write_bytes(z.read('index.html'));(d/'webxdc.js').write_text('/* offline */')
        opts=dict(pw.devices['Pixel 7']);opts.pop('default_browser_type',None);opts.update(offline=True,viewport={'width':820,'height':390},screen={'width':820,'height':390},device_scale_factor=2)
        c=b.new_context(**opts);c.on('request',lambda q:errs.append(q.url) if q.url.startswith(('http:','https:')) else None)
        p=c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.goto(f.as_uri());r=p.evaluate
        def wait(expr):p.wait_for_function(expr,polling=25,timeout=15000)
        r(TRACE);r('g.state.seed=123456789;g.state.planetType="normal";void 0');p.locator('[data-intro=es]').tap();wait('g.intro.music.track!=null');box=p.locator('[data-intro=skip]').bounding_box();cdp=c.new_cdp_session(p)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=1)]});wait('g.engine.scene===g.title');cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        wait('g.title.rects.length>0');r('''window.xy=q=>{const rect=g.canvas.getBoundingClientRect();return [rect.x+(q.x+q.w/2)*rect.width/g.renderer.width,rect.y+(q.y+q.h/2)*rect.height/g.renderer.height]};void 0''');p.touchscreen.tap(*r("xy(g.title.rects[g.title.options().findIndex(o=>o.id==='new')])"));wait('s.player?.onGround && a.usable("world") && s.clima.t>=1.0');r('window.baseCount=nodes.length;void 0')
        measure=r(CAPTURE,16);state=r('''()=>({phase:s.ship.phase,ground:s.player.onGround,p:[s.ship.leftPower,s.ship.rightPower,s.player.power],fuel:s.player.jetFuel,
          d:Math.round(__modules['src/game/util.js'].wrapDelta(s.ship.doorFoot,s.player.x,s.planet.width)),rain:s.clima.intensidad,
          sources:nodes.slice(baseCount).map(n=>n.id),loops:[...a.loops.values()].map(v=>v.id),wind:a.level?.('wind')})''')
        print(ver,state,measure,flush=True);assert state['p']==[0,0,0] and state['phase']=='outside' and state['ground'] and state['fuel']==100 and state['d']==-18 and not state['rain'],state
        if old:assert ver in ('0.48.3','0.49.0','0.49.1','0.50.0')
        if ver=='0.48.3':assert state['loops']==['breeze'] and measure['quiet']<.03 and measure['rms']>.0002
        else:
            assert not state['loops'] and set(state['sources'])=={'windPass'} and state['wind']==25,state
            assert measure['first']>1 and measure['gap']>3 and measure['quiet']>.60 and 1e-6<measure['rms']<.00032,measure
            # Silenciar con la barra real en pausa; volver al mismo punto y cruzar al menos un vencimiento del reloj.
            p.touchscreen.tap(*r("xy({...g.touch.buttons.P,w:0,h:0})"));wait('s.paused');p.touchscreen.tap(*r("xy(s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='settings')])"));p.locator('[data-go=audio]').tap();wind=p.locator('#setting-wind');wind.scroll_into_view_if_needed();w=wind.bounding_box();p.touchscreen.tap(w['x']+2,w['y']+w['height']/2);wait('a.level("wind")===0');p.locator('[data-back]').tap();p.locator('[data-back]').tap();p.touchscreen.tap(*r("xy(s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='resume')])"));wait('!s.paused && a.world');p.wait_for_timeout(450);r('window.baseCount=nodes.length');empty=r(CAPTURE,6.5);assert empty['peak']==0 and not r('nodes.slice(baseCount).length'),empty
            print('Viento a 0 % en la rampa: 6,5 segundos, pico RMS 0; contexto en marcha.',flush=True)
        hashes=r(HASHES);c.close();assert not errs,errs;return measure,hashes,ver

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);args=ap.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch();prior=trial(b,pw,args.base,True) if args.base else None;now,new,version=trial(b,pw,args.xdc,False);b.close()
    if prior:
        prev,old,base=prior;same=old.keys()&new.keys();assert all(old[k]==new[k] for k in same)
        sem=lambda v:edition_order(v)
        crosses=lambda v:sem(base)<sem(v)<=sem(version)
        retired={'lluvia','arena','nieve','ceniza','cristal','polvo'} if crosses('0.49.1') else set()
        assert old.keys()-new.keys()==retired|({'breeze'} if crosses('0.49.0') else set())
        added=new.keys()-old.keys();assert len(added)==(18 if retired else 0)+int(crosses('0.49.0'))+int(crosses('0.50.0'))
        assert ('portalLatch' in added)==crosses('0.50.0')
        db=20*math.log10(now['rms']/prev['rms'])
        if base=='0.48.3':assert db< -6 and now['peak']<prev['peak'],(db,now,prev)
        else:assert abs(db)<1.0 and abs(now['quiet']-prev['quiet'])<.05,(now,prev)
        print(f'Misma rampa seca: {db:+.1f} dB RMS en 16 s; silencio {100*now["quiet"]:.0f} %. {len(same)} timbres compartidos coinciden muestra a muestra.',flush=True)
    print('Tacto emulado, sin peticiones de red ni excepciones JS.',flush=True)
if __name__=='__main__':main()
