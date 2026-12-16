#!/usr/bin/env python3
"""Reparar con botín ganado en vuelo (fixture de la 0.52.5), cancelar y recargar desde el título.
No inyecta saldo, materiales ni cobros: sólo recorre el mostrador por las entradas del jugador.
"""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from canje_web import save, load
from reactor_web import dialog
from vestigios_web import raw


def visit(browser, path, mode, lang, shots, errors):
    q = Run(browser,path,mode,errors,shots,stable_origin=True)
    if mode == 'touch':
        q.p.set_viewport_size({'width':480,'height':255}); q.r('g.resizeForViewport()')
    record=json.loads((ROOT/'test/fixtures/alcaudon/metales-m01.json').read_text())
    q.r('([v,l])=>{g.startGame(v);g.setLanguage(l);steps(5)}',[record,lang])
    def state():
        return q.r("[s.alcaudon.hull,s.workshop.credits,...['iron','copper'].map(k=>__modules['src/game/reactor_model.js'].spendable(s.inventario,k))]")
    protected="JSON.stringify([s.inventario.slots.filter(x=>x?.fav),s.bodega.toJSON(),s.inventario.count('scrap'),s.alcaudon.shield,s.alcaudon.laser,s.alcaudon.missiles,s.reactor])"
    original=q.r(protected)
    assert state()==[76,12,3,3]
    q.ok("s.yard.node==='M-01'&&s.yard.near()?.to==='coreCradle'")
    def quote(reopen=False):
        if not reopen:
            q.act('B')
            if mode=='keys':q.key('ArrowDown')
            elif mode=='pad':q.pad(13)
            else:dialog(q,'page:shrike')
        if mode=='keys':q.key('Enter')
        elif mode=='pad':q.pad(0)
        else:dialog(q,'repair')
        q.ok("s.supplyModal.kind==='repair'")
    def back():
        if mode=='pad':q.pad(1)
        elif mode=='keys':q.key('Escape')
        else:dialog(q,'back')
    def confirm(k):
        if mode=='touch':dialog(q,k);return
        dst=['back','one','all'].index(k)
        for _ in range(3):
            if q.r('s.supplyModal.focus')==dst:break
            if mode=='keys':q.key('ArrowRight')
            else:q.pad(15)
        if mode=='keys':q.key('Enter')
        else:q.pad(0)
    quote(); q.tick(3)
    q.ok("s.supplyModal.rects.length===3&&s.supplyModal.rects.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=g.renderer.width&&r.y+r.h<=g.renderer.height)")
    assert state()==[76,12,3,3]; q.photo('presupuesto-'+lang)
    back(); q.ok("s.supplyModal.page==='shrike'"); assert state()==[76,12,3,3]
    quote(True)
    if mode=='pad':
        confirm('one'); assert state()==[86,11,2,2]
        assert q.r('s.supplyModal.receipt')==dict(key='hull',cost=1,iron=1,copper=1,n=10)
    confirm('all'); assert state()==[100,9,0,0]
    q.photo('recibo-'+lang); lot=2 if mode=='pad' else 3
    assert q.r('s.supplyModal.receipt')==dict(key='hull',cost=lot,iron=lot,copper=lot,n=14 if mode=='pad' else 24)
    confirm('one');confirm('all');assert state()==[100,9,0,0] and q.r(protected)==original
    back();back();save(q,0); stamp=q.r('localStorage.getItem(g.saves.key)');load(q)
    assert state()==[100,9,0,0] and q.r(protected)==original and q.r('localStorage.getItem(g.saves.key)')==stamp
    q.ctx.close();print(browser.browser_type.name,mode,lang,'76 → 100: se usaron 3 CR, 3 Fe y 3 Cu. Cancelar fue gratis; los favoritos, el botín restante y la ranura se conservaron.',flush=True)


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--shots',type=Path);args=a.parse_args()
    if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
    errors=[]
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        f=Path(td)/'index.html';f.write_bytes(raw(args.xdc));f.with_name('webxdc.js').touch()
        for kind,modes in [('chromium',[('keys','es'),('pad','en')]),('webkit',[('touch','en')])]:
            b=getattr(pw,kind).launch()
            for mode,lang in modes:visit(b,f,mode,lang,args.shots,errors)
            b.close()
    assert not errors,errors
    print('Sin red ni excepciones JavaScript.')
