#!/usr/bin/env python3
"""Frente natural en la rampa (XDC sin conexión, Chromium con tacto). Mide simultáneamente el canal
tras su deslizador y la mezcla final estéreo; no normaliza la señal ni activa el mal tiempo a mano.
--base permite cotejar con 0.49.0. --wav-dir opcional: toma de la salida final, sin micrófono.
"""
import argparse, base64, json, math, tempfile, tomllib, wave
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from veterano import VETERAN
from brisa_web import HASHES

SEEDS = {1:'lluvia', 123456789:'arena', 11:'nieve'}
OLD = {'lluvia','arena','nieve','ceniza','cristal','polvo'}
TRACE = '''()=>{
 const g=window.g=VOYAGER,s=window.s=g.play,a=window.a=g.audio;
 window.starts=[];const start=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){const b=this.buffer, id=[...a.cache].find(([,v])=>v===b)?.[0]||'?';
   const t=a.context.currentTime,n={t,id,loop:this.loop,ended:false};let res=start.apply(this,args);starts.push(n);this.addEventListener('ended',()=>n.ended=true);return res;};
 window.xy=q=>{const r=g.canvas.getBoundingClientRect();return [r.x+(q.x+(q.w||0)/2)*r.width/g.renderer.width,r.y+(q.y+(q.h||0)/2)*r.height/g.renderer.height]};
 window.state=()=>({body:s.cuerpo.name,kind:s.clima.tipo,active:s.clima.activo,intensity:s.clima.intensidad,phase:s.ship.phase,
   d:Math.round(__modules['src/game/util.js'].wrapDelta(s.ship.doorFoot,s.player.x,s.planet.width)),ground:s.player.onGround,fuel:s.player.jetFuel,power:[s.player.power,s.ship.leftPower,s.ship.rightPower]});
}'''
CAPTURE = '''([sec,keep])=>new Promise(resolve=>{
 const c=a.context, src=[a.finalOutput(),a.channel('weather')], merger=c.createChannelMerger(4), splits=src.map((bus,k)=>{
   const sp=c.createChannelSplitter(2);bus.connect(sp);sp.connect(merger,0,k*2);sp.connect(merger,1,k*2+1);return sp;});
 const proc=c.createScriptProcessor(1024,4,2),mute=c.createGain();mute.gain.value=0;merger.connect(proc);proc.connect(mute);mute.connect(c.destination);
 const sums=[0,0],zero=[0,0],peak=[0,0],parts=[];let frames=0;
 proc.onaudioprocess=e=>{const channels=[0,1,2,3].map(i=>e.inputBuffer.getChannelData(i)),n=channels[0].length;
  for(let k=0;k<2;k++){const l=channels[k*2],r=channels[k*2+1];let q=0;for(let j=0;j<n;j++)q+=(l[j]**2+r[j]**2)*.5;
   sums[k]+=q;const rms=Math.sqrt(q/n);if(rms<1e-8)zero[k]+=n;peak[k]=Math.max(peak[k],rms);}
  if(keep){const out=new Int16Array(n*2);for(let j=0;j<n;j++)for(let ch=0;ch<2;ch++)out[2*j+ch]=Math.round(32767*Math.max(-1,Math.min(1,channels[ch][j])));parts.push(new Uint8Array(out.buffer));}
  frames+=n;if(frames>=sec*c.sampleRate){proc.onaudioprocess=null;src.forEach((v,i)=>v.disconnect(splits[i]));splits.forEach(v=>v.disconnect());merger.disconnect();proc.disconnect();mute.disconnect();
   const vals=[0,1].map(k=>({rms:Math.sqrt(sums[k]/frames),quiet:zero[k]/frames,peak:peak[k]}));const result={mix:vals[0],weather:vals[1]};
   if(keep){let raw='';for(const a of parts)raw+=String.fromCharCode(...a);result.wav=[c.sampleRate,btoa(raw)];}resolve(result);}
 };
})'''

def trial(browser,pw,xdc,seed,old,wav_dir):
    with ZipFile(xdc) as z,tempfile.TemporaryDirectory() as tmp:
        assert z.testzip() is None;ver=tomllib.loads(z.read('manifest.toml').decode())['version'];assert (ver=='0.49.0')==old,ver
        f=Path(tmp)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').write_text('/* anfitrión local */')
        opts=dict(pw.devices['Pixel 7']);opts.pop('default_browser_type',None);opts.update(offline=True,viewport={'width':820,'height':390},screen={'width':820,'height':390},device_scale_factor=1)
        c=browser.new_context(**opts);c.add_init_script(VETERAN);errors=[];p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));c.on('request',lambda q:errors.append(q.url) if q.url.startswith(('http:','https:')) else None)
        p.goto(f.as_uri());r=p.evaluate;r(TRACE);r('seed=>{g.state.seed=seed;g.state.planetType="normal"}',seed)
        def wait(js,ms=10000):p.wait_for_function(js,polling=40,timeout=ms)
        def tap(expr):p.touchscreen.tap(*r('xy('+expr+')'))
        def update_weather(percent):
            tap('g.touch.buttons.P');wait('s.paused && s.pauseRects.length===s.pauseOptions().length');tap("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='settings')]")
            p.locator('[data-go=audio]').tap();bar=p.locator('#setting-weather');bar.scroll_into_view_if_needed();b=bar.bounding_box();p.touchscreen.tap(b['x']+(b['width']-1 if percent==100 else 1),b['y']+b['height']/2);wait(f'a.level("weather")==={percent}')
            p.locator('[data-back]').tap();p.locator('[data-back]').tap();tap("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='resume')]");wait('a.world && !s.paused');p.wait_for_timeout(200)
        wait('g.title.rects.length>0');tap("g.title.rects[g.title.options().findIndex(o=>o.id==='new')]");wait('s.player?.onGround && a.usable("world")');kind=SEEDS[seed];assert r('s.clima.tipo')==kind,(seed,r('s.clima.tipo'))
        assert r('a.level("master")===100 && a.level("weather")===100 && a.level("wind")===25');wait('s.clima.activo && s.clima.intensidad>=.92',65000)
        info=r('state()');print(ver,'·',kind,info,flush=True);assert info['d']==-18 and info['phase']=='outside' and info['power']==[0,0,0] and info['fuel']==100 and info['ground']
        t0=r('a.context.currentTime');full=r(CAPTURE,[5.5,bool(wav_dir)]);t1=r('a.context.currentTime');assert r('s.clima.activo');starts=r('([t0,t1])=>starts.filter(n=>n.t>=t0&&n.t<=t1).map(n=>[n.id,n.loop])',[t0,t1]);loops=r('[...a.loops.values()].map(v=>v.id)')
        if wav_dir:
            sr,raw=full.pop('wav');wav_dir.mkdir(parents=True,exist_ok=True)
            with wave.open(str(wav_dir/f'{ver}-{kind}.wav'),'wb') as w:w.setparams((2,2,sr,0,'NONE','not compressed'));w.writeframes(base64.b64decode(raw))
        print('  100 %:',full,'; bucles:',loops,'; inicios durante la toma:',starts,flush=True)
        assert full['weather']['rms']>0 and full['mix']['rms']>0
        if old:assert loops==[kind] and full['weather']['quiet']<.02,(loops,full)
        else:
            kit=set(r("k=>__modules['src/core/foley_bank.js'].PRECIP[k].ids",kind));drops=[id for id,_ in starts if id in kit]
            assert not loops and all(not loop for _,loop in starts),starts
            assert set(drops)<=kit and len(drops)>=3 and len(set(drops))>=2 and full['weather']['quiet']>.12,(drops,full)
            assert all(r("k=>__modules['src/core/foley_bank.js'].synthFoley(k)===null",id) for id in OLD)
        update_weather(0);off=r(CAPTURE,[1.25,False]);assert off['weather']['peak']==0 and r('s.clima.activo && s.clima.intensidad>.9 && a.level("wind")===25 && a.level("master")===100'),off
        update_weather(100);again=r(CAPTURE,[2.7,False]);assert again['weather']['rms']>1e-6 and r('state().d===-18 && state().power.every(v=>!v)'),again
        print('  0 %: pico del canal',off['weather']['peak'],'; de vuelta a 100 %: RMS',round(again['weather']['rms'],6),'· sin mover la rampa ni tocar Viento.',flush=True)
        hashes=r(HASHES);c.close();assert not errors,errors;return {'version':ver,'state':info,'full':full,'off':off,'restored':again,'hashes':hashes}

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--solo-base',action='store_true');ap.add_argument('--referencia',type=Path,help='JSON de una ejecución previa --solo-base');ap.add_argument('--json',type=Path);ap.add_argument('--wav-dir',type=Path);ap.add_argument('--seeds',nargs='+',type=int,default=[123456789,1]);args=ap.parse_args();assert not(args.solo_base and not args.base)
    report={};prior=json.loads(args.referencia.read_text()) if args.referencia else {}
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for seed in args.seeds:
            kind=SEEDS[seed]
            if args.base:prior[kind]=trial(b,pw,args.base,seed,True,args.wav_dir)
            if args.solo_base:report[kind]=prior[kind];continue
            rec=report[kind]=trial(b,pw,args.xdc,seed,False,args.wav_dir)
            if kind in prior:
                base=prior[kind];assert base['version']=='0.49.0' and base['state']['body']==rec['state']['body'] and abs(base['state']['intensity']-rec['state']['intensity'])<.025
                then=base['hashes'];now=rec['hashes'];assert set(then)-set(now)==OLD;assert all(then[k]==now[k] for k in then.keys()&now.keys());db=20*math.log10(rec['full']['mix']['rms']/base['full']['mix']['rms']);assert db<-10 and rec['full']['weather']['peak']<base['full']['weather']['peak'],db
                print(f'  Salida final, {kind}: {db:.1f} dB RMS respecto al XDC anterior; {len(then.keys()&now.keys())} timbres no meteorológicos idénticos.',flush=True)
        b.close()
    if args.json:args.json.write_text(json.dumps(report,indent=1))
    print('Sin solicitudes de red ni errores JS. Emulación móvil, no medida de altavoz.',flush=True)
if __name__=='__main__':main()
