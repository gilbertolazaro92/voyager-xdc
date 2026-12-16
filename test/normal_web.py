#!/usr/bin/env python3
"""HTML normal: primera apertura sin kit regalado; misma ranura tras recargar en un navegador con almacenamiento."""
import argparse,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
sys.path.insert(0,str(ROOT/'scripts'))
from juego_portatil import export

def run(b,html,opaque):
    mob=b.browser_type.name=='webkit';ctx=b.new_context(offline=True,viewport={'width':640 if mob else 960,'height':336 if mob else 540},is_mobile=mob,has_touch=mob)
    p=ctx.new_page();err=[];outs=[];p.on('pageerror',lambda e:err.append(str(e)));p.on('request',lambda q:outs.append(q.url) if q.url.startswith(('http:','https:')) else None)
    if opaque:
        p.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}iframe{width:100vw;height:100vh;border:0}</style><iframe sandbox="allow-scripts"></iframe>');el=p.query_selector('iframe');fr=el.content_frame();el.evaluate('(e,src)=>{e.srcdoc=src}',html.read_text())
    else:p.goto(html.resolve().as_uri());fr=p.main_frame
    def wait(test):fr.wait_for_function(test,polling=25,timeout=9000)
    def ok(test):assert fr.evaluate(test),test
    def button(k):
        if k in ('new','continue'):
            button('play');wait("VOYAGER.title.mode==='play' && VOYAGER.title.rects.length===6")
        pt=fr.evaluate('''k=>{const g=VOYAGER,i=g.title.options().findIndex(o=>o.id===k),r=g.title.rects[i],b=g.canvas.getBoundingClientRect();return [b.left+(r.x+r.w/2)*b.width/g.renderer.width,b.top+(r.y+r.h/2)*b.height/g.renderer.height]}''',k)
        (p.touchscreen.tap if mob else p.mouse.click)(*pt)
    wait("window.VOYAGER?.intro?.phase==='choose' && !!VOYAGER.intro.F");ok("!window.fieldVisitIsolated && !VOYAGER.saves.hasAny() && !VOYAGER.play.ship && !VOYAGER.saves.cross")
    ok("origin==='null' && !!voyagerSessionOnly" if opaque else "!window.voyagerSessionOnly && localStorage instanceof Storage")
    fr.locator('[data-intro="es"]').click();wait("VOYAGER.intro.phase==='film' && VOYAGER.intro.t>.12");fr.locator('#game').focus();p.keyboard.down('Escape');wait("VOYAGER.engine.scene===VOYAGER.title && VOYAGER.title.rects.length>0");p.keyboard.up('Escape');button('new');wait('VOYAGER.engine.scene===VOYAGER.play && !!VOYAGER.play.player');ok('!VOYAGER.play.alcaudon.installed && !VOYAGER.play.alcaudon.issued && !VOYAGER.play.air && !VOYAGER.play.yard && !!VOYAGER.play.planet');fr.evaluate('VOYAGER.play.saveToSlot(1)');ok("VOYAGER.saves.get(1)?.version===VOYAGER.version")
    if not opaque:
        old=fr.evaluate('localStorage.getItem(VOYAGER.saves.key)');p.reload();wait('window.VOYAGER?.engine.scene===window.VOYAGER?.title && VOYAGER.title.rects.length>0');button('continue');wait('VOYAGER.engine.scene===VOYAGER.play && !!VOYAGER.play.player');ok('!VOYAGER.play.alcaudon.installed');assert old==fr.evaluate('localStorage.getItem(VOYAGER.saves.key)')
    assert not err and not outs,(err,outs);ctx.close();print(b.browser_type.name,'visor efímero' if opaque else 'almacenamiento nativo y Continuar tras recargar','· presentación → menú → nueva expedición, sin módulo instalado ni visita inyectada.',flush=True)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--html',type=Path);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=a.html or Path(tmp)/'voyager.html'
        if not a.html:export(a.xdc,f)
        for engine,opaque in [(pw.chromium,False),(pw.chromium,True),(pw.webkit,True)]:
            b=engine.launch();run(b,f,opaque);b.close()
if __name__=='__main__':main()
