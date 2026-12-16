#!/usr/bin/env python3
"""Sirve primero scripts/probar_pradera.py. Valida el enlace real, la descarga y un ciclo sin guionizar en la visita externa."""
import argparse,hashlib
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, INIT
from equipo_web import CLOCK
from pradera_web import PROBE


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--url',default='http://127.0.0.1:8102/');ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);a=ap.parse_args();base=a.url.rstrip('/')+'/';errs=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with ZipFile(a.xdc) as z:assert urlopen(base+'juego.html').read()==z.read('index.html')
    raw=urlopen(base+'voyager-0.38.0.xdc').read();assert raw==a.xdc.read_bytes();print('Menú y descarga idénticos al XDC probado:',hashlib.sha256(raw).hexdigest(),flush=True)
    no_slot="!g.saves.hasAny() && !localStorage.getItem('voyager.atlas.saves.v1')"
    with sync_playwright() as pw:
        for name,w,h,lang in [('chromium',960,540,'es'),('webkit',667,297,'en'),('webkit',480,255,'es')]:
            mob=name=='webkit';b=getattr(pw,name).launch();ctx=b.new_context(viewport={'width':w,'height':h},screen={'width':w,'height':h},device_scale_factor=1,is_mobile=mob,has_touch=mob);ctx.add_init_script(CLOCK);p=ctx.new_page();p.on('pageerror',lambda e:errs.append(str(e)));ctx.on('request',lambda req:errs.append(req.url) if req.url.startswith('http') and urlparse(req.url).netloc!=urlparse(base).netloc else None);r=p.evaluate
            p.goto(base+('en.html' if lang=='en' else ''));assert p.locator('img').evaluate('i=>i.complete&&i.naturalWidth===570') and r('typeof VOYAGER==="undefined"');link=p.locator('#entrar');box=link.bounding_box();assert box and 0<=box['x']<=w-box['width']+.51 and 0<=box['y']<=h-box['height']+.51,box
            if a.shots:p.screenshot(path=str(a.shots/f'cuaderno-{w}.png'))
            with p.expect_navigation(wait_until='load'):(link.tap if mob else link.click)()
            r(INIT);assert r(PROBE);assert r("g.version==='0.38.0' && s.cuerpo.name==='NOXLER-559' && site.site.tx===209 && s.ship.free && s.player.facing===1 && s.player.x===3244 && !site.close && site.active && s.field.robots.every(a=>a.zone!=='surface')") and r('g.i18n.language')==lang and r(no_slot)
            r('to(()=>wx.t>=3,200);steps(1)');assert r("site.birds.every(b=>b.mode==='planeo')&&site.herd.every(a=>a.mode==='pasto')")
            if a.shots:p.locator('#game').screenshot(path=str(a.shots/f'calma-{w}.png'))
            r("to(()=>site.birds.some(a=>a.mode==='descenso'),1220)");assert r("!wx.activo&&wx.proximo-wx.t>3.96&&wx.proximo-wx.t<=4 && site.herd.every(a=>a.mode==='pasto')");r('to(perched,238)');assert r('!wx.activo && site.birds.filter(b=>branch(b)).length===1 && site.birds.some(b=>!b.perch.tree && b.y===s.planet.surfaceAt(b.x))');r('to(()=>wx.activo&&wx.intensidad>.82,700);steps(2)');assert r("site.herd.every(a=>a.mode==='corro')")
            if a.shots:p.locator('#game').screenshot(path=str(a.shots/f'lluvia-{w}.png'))
            if mob:r("()=>{const b=g.touch.stickBase,[x,y]=xy({x:b.x+32,y:b.y});window.stick=t=>g.canvas.dispatchEvent(new PointerEvent(t,{pointerId:51,pointerType:'touch',isPrimary:true,button:0,buttons:t==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));stick('pointerdown')}")
            else:p.keyboard.down('ArrowRight')
            r('to(()=>dx(site.site.x,s.player.x)>-38,250)')
            if mob:r("stick('pointerup')")
            else:p.keyboard.up('ArrowRight')
            r("to(()=>site.herd[0].mode==='resguardo'&&site.herd[0].u> -21,190);steps(2)");assert r('site.herd[0].u>dx(site.site.x,s.player.x)&&site.herd[0].u<site.herd[2].u&&s.player.shield===100&&s.player.health===100') and r(no_slot)
            p.reload(wait_until='load');r(INIT);assert r(PROBE) and r('!wx.activo && wx.t<1 && s.player.x===3244 && !site.close') and r(no_slot)
            print(b.browser_type.name,b.version,w,'×',h,lang,'· elegir → planeo → preaviso → roble y loma → corro → cautela al caminar → recargar sin usar ranuras.',flush=True);ctx.close();b.close()
    assert not errs,errs
if __name__=='__main__':main()
