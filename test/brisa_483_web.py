#!/usr/bin/env python3
"""Sonido al aparecer junto a la nave: XDC real, primera apertura, tacto y Web Audio sin red.
--base /ruta/voyager-0.48.2.xdc comprueba la atenuación a la salida y que sólo cambió la brisa.
No es una prueba en un dispositivo físico. No escribe un guardado ni altera las ediciones.
"""
import argparse
import math
import tempfile
import tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from sonido_web import LISTEN

TRACE = '''() => {
  const g=window.g=VOYAGER, s=window.s=g.play, a=window.a=g.audio;
  window.nodes=[];
  for (const proto of [AudioBufferSourceNode.prototype, OscillatorNode.prototype]) {
    const original=proto.start;
    proto.start=function(...args) {
      const id=this.buffer ? [...a.cache].find(([,v])=>v===this.buffer)?.[0] || 'desconocido'
                           : g.intro.active ? 'partitura' : 'tono';
      const rec={id, ended:false}; const res=original.apply(this,args);
      nodes.push(rec); this.addEventListener('ended',()=>{rec.ended=true}); return res;
    };
  }
  window.measure=async ms=>{
    const v=[],t=a.context.currentTime;
    while(a.context.currentTime<t+ms/1000){v.push(rms());await new Promise(f=>setTimeout(f,25));}
    v.sort((a,b)=>a-b);
    return {rms:v[Math.floor(v.length/2)],peak:v[v.length-1],
      playing:[...new Set(nodes.filter(n=>!n.ended).map(n=>n.id))],
      propulsion:[s.ship.leftPower,s.ship.rightPower,s.player.power],phase:s.ship.phase,
      air:a.loops.get('air')?.id, rain:s.clima.intensidad,
      door:Math.round(__modules['src/game/util.js'].wrapDelta(s.ship.doorFoot,s.player.x,s.planet.width))};
  };
  window.airPath=on=>{const v=a.loops.get('air'),out=v.p||a.output();
    if(on)v.g.connect(out);else v.g.disconnect(out);};
}'''

BANK = '''async () => {
  const b=__modules['src/core/foley_bank.js'];
  const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a.buffer)),
                                v=>v.toString(16).padStart(2,'0')).join('');
  const ids=[...Object.keys(b.CUES),...Object.keys(b.BEDS)], all={};
  for(const id of ids)all[id]=await hash(b.synthFoley(id));
  const air=b.synthFoley('breeze');return {all,timesEight:await hash(air.map(x=>x*8))};
}'''


def edition(pw,browser,xdc):
    errors=[]
    with tempfile.TemporaryDirectory() as tmp, ZipFile(xdc) as z:
        assert z.testzip() is None
        ver=tomllib.loads(z.read('manifest.toml').decode())['version']
        d=Path(tmp); f=d/'index.html'; f.write_bytes(z.read('index.html')); (d/'webxdc.js').write_text('/* offline */')
        opts=dict(pw.devices['Pixel 7']); opts.pop('default_browser_type',None)
        opts.update(offline=True,viewport={'width':820,'height':390},screen={'width':820,'height':390},device_scale_factor=2)
        c=browser.new_context(**opts);p=c.new_page();r=p.evaluate
        p.on('pageerror',lambda e:errors.append(str(e)))
        c.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
        cdp=c.new_cdp_session(p)
        def send(kind,*pts):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(pts)})
        def wait(expr):p.wait_for_function(expr,polling=25,timeout=12000)
        def sample(label,ms=750):
            state=r('ms=>measure(ms)',ms)
            assert state['propulsion']==[0,0,0] and state['phase']=='outside' and state['playing']==['breeze'],state
            assert state['air']=='breeze' and state['rain']==0,state
            print(f"{ver} {label}: a {abs(state['door'])} px de la rampa, RMS {state['rms']:.6f}",flush=True)
            return state
        p.goto(f.as_uri());r(TRACE);r('g.state.seed=123456789;g.state.planetType="normal";void 0')
        # Perfil completamente limpio: la música suena de verdad y la salida de la presentación es la normal.
        p.locator('[data-intro=es]').tap();wait('g.intro.music.track!=null')
        box=p.locator('[data-intro=skip]').bounding_box()
        send('touchStart',dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=1));wait('g.engine.scene===g.title');send('touchEnd')
        wait('g.title.rects?.length>0')
        point=r('''()=>{const q=g.title.rects[g.title.options().findIndex(o=>o.id==='new')],b=g.canvas.getBoundingClientRect();
          return [b.x+(q.x+q.w/2)*b.width/g.renderer.width,b.y+(q.y+q.h/2)*b.height/g.renderer.height]}''')
        p.touchscreen.tap(*point);wait('s.player?.onGround && a.usable("world") && a.loops.has("air")')
        r(LISTEN,False);wait('s.clima.t>=1.0');near=sample('nueva partida, quieto',1300)
        # Desconectar sólo esta voz del mezclador. El juego, el volumen global y los demás efectos siguen intactos.
        r('airPath(false)');p.wait_for_timeout(130);alone=sample('sin la pista de brisa',400);assert alone['peak']<1e-6,alone
        r('airPath(true)');p.wait_for_timeout(130);assert sample('reconectada',400)['rms']>0
        r('window.originX=s.player.x;window.dx=()=>__modules["src/game/util.js"].wrapDelta(originX,s.player.x,s.planet.width)')
        base=r('''()=>{const b=g.canvas.getBoundingClientRect(),t=g.touch.stickBase,sx=b.width/g.renderer.width;
          return [b.x+t.x*sx,b.y+t.y*b.height/g.renderer.height,sx]}''')
        def walk(sign,goal):
            send('touchStart',{'x':base[0]+sign*33*base[2],'y':base[1],'id':1});wait(goal);send('touchEnd')
            wait('s.player.onGround && Math.abs(s.player.vx)<.02');p.wait_for_timeout(350)
        walk(-1,'dx() < -100');far=sample('lejos');walk(1,'dx() > -6');back=sample('de vuelta a pie')
        assert abs(far['door'])>105 and abs(back['door']-near['door'])<25
        assert r("!g.intro.music.track && !nodes.some(v=>['turbine','ignition','jet','jetOn','jetOff','jetDry'].includes(v.id))")
        bank=r(BANK);c.close()
    assert not errors,errors
    return ver,near['rms'],bank


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,required=True,help='XDC 0.48.3 descargado para esta prueba histórica');ap.add_argument('--base',type=Path);args=ap.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch();old=edition(pw,b,args.base) if args.base else None
        _,level,new=edition(pw,b,args.xdc);b.close()
    assert 0.00012<level<0.0013,level # presente pero discreta en calma
    if old:
        ver,ref,prior=old;assert ver=='0.48.2'
        assert prior['all'].keys()==new['all'].keys()
        assert [k for k,v in new['all'].items() if v!=prior['all'][k]]==['breeze']
        assert new['timesEight']==prior['all']['breeze'] # muestra a muestra, sin tocar textura ni duración
        db=20*math.log10(level/ref);assert -21<db< -15,db
        print(f'Rampa: {db:.1f} dB en la salida real; PCM de brisa exactamente 1/8. Los otros {len(new["all"])-1} timbres son idénticos.',flush=True)
    print('Sin peticiones de red ni excepciones JS.',flush=True)

if __name__=='__main__':main()
