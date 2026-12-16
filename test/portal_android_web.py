#!/usr/bin/env python3
"""Reproduce en el XDC el salto silencioso que ocurría si el visor negaba los dos
lienzos auxiliares. No sustituye la pantalla, el selector, la simulación ni Web Audio.
--base permite repetir la avería sobre 0.50.0. Emulación, no un teléfono físico.
"""
import argparse, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from portal_web import ROOT,INIT,setup,title,pause

INJECT='''denyRead=>{
 const ctx=HTMLCanvasElement.prototype.getContext,read=CanvasRenderingContext2D.prototype.getImageData;
 window.readPixels=()=>read.call(g.renderer.ctx,0,0,g.canvas.width,g.canvas.height).data;
 window.failures={shots:0,metal:0,read:0};
 HTMLCanvasElement.prototype.getContext=function(type,options){
   if(this!==g.canvas && type==='2d'){
     if(options?.alpha===false && this.width===g.renderer.width && this.height===g.renderer.height){failures.shots++;return null;}
     if(this.width===360 && this.height===310){failures.metal++;return null;}
   }return ctx.call(this,type,options);
 };
 CanvasRenderingContext2D.prototype.getImageData=function(...args){
   if(denyRead && this===g.renderer.ctx){failures.read++;throw new Error('Sin copia de píxeles');}return read.apply(this,args);
 };
}'''
BORDER='''()=>{
 const {width:w,height:h}=g.renderer,px=readPixels(),W=g.canvas.width,H=g.canvas.height,r=__modules['src/game/portal_art.js'].portalGeometry(w,h,.4).r;
 const rgb=new Set(['563c32','714637','935338','ac6843','c18b61'].map(s=>parseInt(s,16)));let rust=0,steel=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const d=Math.max(2*(j+.5-h/2), Math.sqrt(3)*Math.abs(i+.5-w/2)-(j+.5-h/2));if(d<.78*r||d>.99*r)continue;
   const a=4*(Math.floor((i+.5)/w*W)+W*Math.floor((j+.5)/h*H));if(rgb.has(65536*px[a]+256*px[a+1]+px[a+2]))rust++;
   if(px[a+1]>=px[a] && px[a+2]>=px[a] && px[a]>55 && px[a]<193)steel++;
 }return [rust,steel];
}'''

def staging(x,root):
    with ZipFile(x) as z:
        assert z.testzip() is None;v=tomllib.loads(z.read('manifest.toml').decode())['version'];p=root/(v+'.html');p.write_bytes(z.read('index.html'));return p

def hit(p,expr):p.touchscreen.tap(*p.evaluate('xy('+expr+')'));p.evaluate('steps(1)')

def limited(browser,f,errors,legacy=False,deny_read=False):
    c,p=setup(browser,f,errors);r=p.evaluate;r(INJECT,deny_read)
    # El teléfono tiene salida: arrancar Web Audio con un gesto real, antes de probar el cruce.
    p.keyboard.press('Shift');p.wait_for_function("a.context?.state==='running'",polling=20)
    hit(p,title('new'));assert r('failures.shots')>=2,r('failures')
    if legacy:
        assert r('!P.active && g.engine.scene===s');r('steps(65)');assert r('notes.length===0 && s.time>0');print('0.50.0: dos capturas denegadas → 0 fotogramas del portal y 0 clics; el mundo sigue jugando.',flush=True);c.close();return
    def cross(inward=True):
        assert r('P.active && !a.world && !g.touch.active') and r('P.inward')==inward;before=r('actor()');n=r('notes.length');r('steps(24)' if inward else 'steps(36)');rust,steel=r(BORDER);assert rust>=5 and steel>=80,(rust,steel,r('failures'));r('steps(35)' if inward else 'steps(23)');assert r('actor()')==before and r('P.active && !a.world') and r('notes.length')==n+1
        r('steps(1)');assert r('!P.active && P.last.direct && P.last.frames>=55 && P.last.sound==="sent"');assert r('actor()')==before;print('Sin capturas: %d píxeles de óxido y %d de acero; 60 pasos, un clic de interfaz.'%(rust,steel),flush=True)
    cross();r('s.cargarCuerpo(s.sistema.porId[s.sistema.seleneId],true);s.ship.fuel=41;s.inventario.add("crystal",4);s.saveToSlot(1);window.luna=s.cuerpo.id;s.cargarCuerpo(s.sistema.porId[s.sistema.inicio],false);steps(2)');copy=r('localStorage.getItem(g.saves.key)');p.keyboard.press('Escape');r('steps(1)');hit(p,pause('load'))
    # Un selector real fuera del hueco, no la portada ni una pantalla en negro.
    r('window.reference=readPixels().slice();void 0');hit(p,'s.slotRects[1]');assert r('P.active');r('steps(24)');rust,steel=r(BORDER);assert rust>=5 and steel>=80
    unchanged=r('''()=>{const after=readPixels(),w=g.canvas.width,h=g.canvas.height;let match=0,total=0;for(let y=0;y<h;y++)for(let x=0;x<w*.17;x++){const i=4*(y*w+x);if(reference[i]<60 || reference[i+1]<60)continue;total++;if(after[i]===reference[i]&&after[i+1]===reference[i+1]&&after[i+2]===reference[i+2])match++;}return [match,total]}''');assert unchanged[1]>80 and unchanged[0]/unchanged[1]>(.92 if not deny_read else .72),unchanged
    r('steps(36)');assert r('!P.active && s.cuerpo.id===luna && s.ship.fuel===41 && s.inventario.count("crystal")===4 && notes.length===2');assert r('localStorage.getItem(g.saves.key)')==copy
    p.keyboard.press('Escape');r('steps(2)');hit(p,pause('menu'));cross(False);assert r('!document.querySelector("#titleActions").hidden && failures.metal>=1')
    if deny_read:assert r('failures.read>=1');
    print('Ruta de reserva: nueva / ranura lunar desde pausa / menú; sin red ni escrituras de carga. Lectura de píxeles denegada:',deny_read,flush=True);c.close()

def preferences(browser,f,errors,shot=None):
    c,p=setup(browser,f,errors,reduced=True);r=p.evaluate
    hit(p,title('settings'));p.locator('[data-go=graphics]').tap()
    assert p.locator('[data-motion=full]').get_attribute('aria-pressed')=='true'
    p.locator('[data-motion=system]').tap();assert 'sin zoom' in p.locator('.set-spec').last.inner_text().lower()
    p.locator('[data-motion=full]').tap();p.locator('[data-back]').tap();p.locator('[data-back]').tap();r('steps(2)')
    p.reload();r(INIT);r('steps(4)');assert r('g.graphics.options.portalMotion==="full" && P.systemReduced()')
    hit(p,title('new'));assert r('P.active && !P.reduced && P.duration===1');p.wait_for_function("a.context?.state==='running'",polling=20)
    r('a.context.suspend()');r('steps(37)');assert r('P.active && !notes.length && !P.clicked && a.context.state==="suspended"')
    r('a.context.resume()');r('steps(23)');assert r('!P.active && P.last.sound==="sent" && notes.length===1')
    r('steps(8)');assert r('notes.length===1 && !g.saves.hasAny()');p.keyboard.press('Escape');r('steps(2)')
    hit(p,pause('settings'));p.locator('[data-go=graphics]').tap();last=p.locator('.set-spec').last
    last.scroll_into_view_if_needed();assert 'triángulo' in last.inner_text() and 'clic enviado' in last.inner_text()
    if shot:
        shot.parent.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(shot))
    print('Movimiento reducido: Automático lo conserva; Animado persiste y muestra 1 s. Audio que despierta después del punto medio: un clic, sin cola y con lectura local.',flush=True);c.close()

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--solo-base',action='store_true');ap.add_argument('--captura-ajuste',type=Path);opts=ap.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as temp,sync_playwright() as pw:
        d=Path(temp);(d/'webxdc.js').touch();b=pw.chromium.launch();
        if opts.base:limited(b,staging(opts.base,d),errors,True)
        if not opts.solo_base:
            f=staging(opts.xdc,d);limited(b,f,errors);limited(b,f,errors,deny_read=True);preferences(b,f,errors,opts.captura_ajuste)
        b.close()
        if not opts.solo_base:
            w=pw.webkit.launch();limited(w,f,errors,deny_read=True);w.close()
    assert not errors,errors
if __name__=='__main__':main()
