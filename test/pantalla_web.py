#!/usr/bin/env python3
"""Visor horizontal del SE: XDC extraído, ventanas reales en WebKit/Chromium. Se simulan medidas de dispositivo y cabecera, no un iPhone físico. No llama a resizeForViewport ni a applySize."""
import argparse
import hashlib
import tempfile
import tomllib
from pathlib import Path
from veterano import VETERAN
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'bac7d64fd2d5ce60c716366ff179f9cebe36b1a4b8dd9f633c0f03374a7dc7bb'
LAND, PORTRAIT = (667,297), (375,589)
# Las rotaciones de Playwright normalmente cambian también screen: este dispositivo
# de ensayo lo conserva en vertical mientras el navegador recompone la ventana real.
NATURAL = """for (const [k,v] of [['width',375],['height',667]]) Object.defineProperty(screen,k,{configurable:true,get:()=>v});"""

def read_xdc(p, target):
    with ZipFile(p) as z:
        assert z.testzip() is None and set(z.namelist())=={'index.html','manifest.toml','icon.png'}
        target.write_bytes(z.read('index.html'));return tomllib.loads(z.read('manifest.toml').decode())['version']

def ctx(browser,size,problems,extras=''):
    c=browser.new_context(offline=True,viewport={'width':size[0],'height':size[1]},screen={'width':375,'height':667},device_scale_factor=2,is_mobile=True,has_touch=True)
    c.set_default_timeout(7500);c.add_init_script(VETERAN+NATURAL+extras)
    c.on('request',lambda r:problems.append(r.url) if r.url.startswith(('http:','https:')) else None)
    c.on('page',lambda p:p.on('pageerror',lambda e:problems.append(str(e))))
    return c

def goto(c,file):
    p=c.new_page();p.goto(file.as_uri(),wait_until='domcontentloaded')
    # En WebKit complete/naturalWidth pueden ser ciertos entre decodificación y el
    # primer repintado. Esperar la tinta marfil del rótulo en el bitmap que se va a fotografiar.
    p.wait_for_function("""()=>{const g=window.VOYAGER;if(!g?.title?.layout)return false;
      const t=g.title,r=g.renderer,F=t.layout,avail=F.left-2,lw=Math.min(272,avail),flat=r.height<196;
      const x=F.m+1+Math.floor((avail-lw)/2),y=(flat?10:Math.max(13,Math.round(r.height*.083)))+(flat?13:15);
      const a=r.canvas.width/r.width,b=r.canvas.height/r.height,p=r.ctx.getImageData(Math.round(x*a),Math.round(y*b),Math.round(lw*a),Math.round(lw*67/272*b)).data;
      let n=0;for(let i=0;i<p.length;i+=4)if(p[i]===228&&p[i+1]===223&&p[i+2]===201&&++n>150)return true;return false; }""")
    return p

def geom(p,w,h):
    # Rectángulo CSS, rejillas y extremos interactivos. Nunca se comprueba sólo el bitmap.
    p.wait_for_function("""([w,h])=>{const g=window.VOYAGER;if(!g)return false;const b=g.canvas.getBoundingClientRect(),r=g.renderer,land=w>h;
      if(Math.abs(b.left)>0.6||Math.abs(b.top)>0.6||Math.abs(b.width-w)>.6||Math.abs(b.height-h)>.6)return false;
      if(g.touch.w!==r.width||g.touch.h!==r.height||g.mouse.w!==r.width||g.mouse.h!==r.height||g.play.hud.w!==r.width||g.play.hud.h!==r.height)return false;
      const overlay=document.querySelector('#rotate');if((getComputedStyle(overlay).display==='none')!==land)return false;
      if(!land)return true;if(Math.abs((r.width/r.height)/(w/h)-1)>.012)return false;
      return [[2,2],[w-2,2],[w-2,h-2],[w*.87,h*.49]].every(([x,y])=>document.elementFromPoint(x,y)===g.canvas);
    }""",arg=[w,h]);return p.evaluate('[VOYAGER.renderer.width,VOYAGER.renderer.height]')

def resize(p,size):
    p.set_viewport_size({'width':size[0],'height':size[1]});return geom(p,*size)

def hit(p,expr):
    xy=p.evaluate("""()=>{const g=VOYAGER,b=g.canvas.getBoundingClientRect(),s=g.play,t=g.title,q=("""+expr+""");if(!q)throw Error('Sin control para tocar');return [b.left+(q.x+(q.w||0)/2)*b.width/g.renderer.width,b.top+(q.y+(q.h||0)/2)*b.height/g.renderer.height];}""")
    assert p.evaluate('([x,y])=>document.elementFromPoint(x,y)===VOYAGER.canvas',xy);p.touchscreen.tap(*xy);return xy

def row(id):return "t.rects[t.options().findIndex(o=>o.id==='"+id+"')]"

def photo(p,shots,name):
    if shots:
        # Captura tras el arranque, con el reloj y el FPS reales del navegador.
        p.wait_for_function('VOYAGER.engine.scene===VOYAGER.title ? VOYAGER.title.time>1.6 : VOYAGER.play.time>1.6')
        p.screenshot(path=str(shots/(name+'.png')))

def previous(browser,path,problems,shots,tag):
    c=ctx(browser,LAND,problems);p=goto(c,path);p.wait_for_function("VOYAGER.canvas.style.width==='167px'")
    state=p.evaluate("""()=>[innerWidth,innerHeight,visualViewport.width,visualViewport.height,VOYAGER.canvas.getBoundingClientRect().width,VOYAGER.canvas.getBoundingClientRect().height,document.elementFromPoint(650,200).id]""")
    assert state==[667,297,667,297,167,297,'stage'],state;photo(p,shots,tag+'-0.29.0-franja');c.close()

def cold_and_play(browser,path,problems,shots,tag):
    c=ctx(browser,LAND,problems);p=goto(c,path);assert geom(p,*LAND)==[417,186];assert p.evaluate('[screen.width,screen.height,devicePixelRatio]')==[375,667,2]
    assert p.evaluate('VOYAGER.title.rects.every(r=>r.x>=0 && r.x+r.w<=417 && r.y+r.h<=186)');photo(p,shots,tag+'-'+p.evaluate('VOYAGER.version')+'-menu')
    before=p.evaluate('VOYAGER.state.seed');xy=hit(p,row('seed'));assert xy[0]>400;p.wait_for_function('s=>VOYAGER.state.seed!==s',arg=before)
    hit(p,row('new'));p.wait_for_function('VOYAGER.engine.scene===VOYAGER.play && VOYAGER.touch.active && VOYAGER.play.hud.toolRect && VOYAGER.touch.buttons.M')
    p.wait_for_function('VOYAGER.play.time>.8');identity=p.evaluate("window.actual=VOYAGER.play.planet;[VOYAGER.state.seed,VOYAGER.play.cuerpo.id]");photo(p,shots,tag+'-'+p.evaluate('VOYAGER.version')+'-eva')
    # Un giro completo en EVA y volver, sin recargar ni reentrar en la escena.
    resize(p,PORTRAIT);resize(p,LAND);resize(p,(667,267));resize(p,LAND)
    assert p.evaluate('window.actual===VOYAGER.play.planet') and identity==p.evaluate('[VOYAGER.state.seed,VOYAGER.play.cuerpo.id]')
    xy=hit(p,'g.touch.buttons.P');assert xy[0]>600;p.wait_for_function('VOYAGER.play.paused && VOYAGER.play.pauseRects.length>0');hit(p,'s.pauseRects[0]');p.wait_for_function('!VOYAGER.play.paused && VOYAGER.touch.active');
    hit(p,'g.touch.buttons.M');p.wait_for_function('VOYAGER.play.invOpen');geom(p,*LAND);c.close()

def rotate_title(browser,path,problems):
    c=ctx(browser,PORTRAIT,problems);p=goto(c,path);geom(p,*PORTRAIT)
    for size in [LAND,PORTRAIT,LAND]:resize(p,size)
    before=p.evaluate('VOYAGER.state.seed');hit(p,row('seed'));p.wait_for_function('s=>VOYAGER.state.seed!==s',arg=before);c.close()

def late_viewport(browser,path,problems):
    extra="""let vw=375,vh=667;Object.defineProperty(visualViewport,'width',{configurable:true,get:()=>vw});Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>vh});window.ventanaDeEnsayo=(w,h)=>{vw=w;vh=h;};"""
    c=ctx(browser,LAND,problems,extra);p=goto(c,path);geom(p,*LAND)
    # Sin evento de resize: pageshow corrige al volver al chat; el sondeo del juego
    # cubre una barra que se repliega sin avisar. Un alto realmente menor se respeta.
    p.evaluate("ventanaDeEnsayo(667,257);window.dispatchEvent(new Event('pageshow'))");geom(p,667,257)
    p.evaluate('ventanaDeEnsayo(667,297)');geom(p,*LAND);c.close()

def nested(browser,path,problems):
    wrapper=path.parent/'marco.html'
    wrapper.write_text('''<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"><style>*{box-sizing:border-box}html,body{width:100%;height:100%;padding:0;margin:0;overflow:hidden;background:#20262c}main{position:fixed;inset:78px 0 0}iframe{border:0;width:100%;height:100%;display:block}</style><main><iframe src="'''+path.name+'''" title="Juego"></iframe></main>''')
    c=ctx(browser,(667,375),problems);p=c.new_page();p.goto(wrapper.as_uri());el=p.locator('iframe').element_handle();f=el.content_frame();geom(f,*LAND)
    # El anfitrión sólo cambia su cabecera. No se lee el DOM del padre desde el juego.
    p.locator('main').evaluate("e=>e.style.top='98px'");geom(f,667,277);p.locator('main').evaluate("e=>e.style.top='78px'");geom(f,*LAND)
    assert p.evaluate('[innerWidth,innerHeight]')==[667,375];c.close()

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path,help='0.29.0 publicada para reproducir la franja antes del parche.');ap.add_argument('--motor',choices=('webkit','chromium','ambos'),default='ambos');ap.add_argument('--shots',type=Path);opt=ap.parse_args()
    if opt.shots:opt.shots.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        d=Path(tmp);(d/'webxdc.js').write_text('/* Puente opcional del chat. */');now=d/'actual.html';prev=d/'anterior.html';ver=read_xdc(opt.xdc,now)
        if opt.base:assert hashlib.sha256(opt.base.read_bytes()).hexdigest()==BASE and read_xdc(opt.base,prev)=='0.29.0'
        for name in (('webkit','chromium') if opt.motor=='ambos' else (opt.motor,)):
            b=getattr(pw,name).launch();issues=[];print(name,b.version,ver,flush=True)
            if opt.base:previous(b,prev,issues,opt.shots,name);print('  0.29.0 reproduce 167×297 dentro de 667×297.',flush=True)
            cold_and_play(b,now,issues,opt.shots,name);print('  Apertura apaisada 667×297 completa; semilla, EVA, giro, pausa y saco por toque.',flush=True)
            rotate_title(b,now,issues);late_viewport(b,now,issues);nested(b,now,issues);assert not issues,issues
            print('  Apertura vertical, giros repetidos, visualViewport tardío, vuelta al chat y cabecera variable: OK. Sin HTTP(S) ni excepciones JS.',flush=True);b.close()

if __name__=='__main__':main()
