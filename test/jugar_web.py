#!/usr/bin/env python3
"""Menú Jugar con páginas reales, foco de lector de pantalla y mando estándar simulado. No se toca el motor ni la RNG."""
from pathlib import Path
import argparse,tempfile
from playwright.sync_api import sync_playwright
from astillero_web import Run,ROOT,INIT
from agua_web import raw
from partidas_web import pick,home
ROOT_IDS=['play','crew','seed','lang','settings','controls','credits'];PLAY=['new','continue','load','export','import','back']
def run(q):
    r=q.r;p=q.p;ids=lambda:r('g.title.options().map(o=>o.id)');page=lambda:r('g.title.mode');assert ids()==ROOT_IDS;before=r('JSON.stringify(localStorage)');nav=p.locator('#titleActions');assert nav.locator('button').first.inner_text()=='INDIVIDUAL'
    def photo(id):
        if q.shots:q.photo(id+'-'+q.mode)
    photo('05-portada')
    if q.mode=='keys':
        b=nav.locator('[data-action=play]');b.focus();p.keyboard.press('Enter');q.tick(3);q.ok("document.activeElement.dataset.action==='new'")
    elif q.mode=='pad':q.pad(0)
    else:pick(q,'play')
    assert ids()==PLAY and page()=='play' and nav.get_attribute('aria-label')=='INDIVIDUAL';photo('06-jugar');q.ok("g.engine.scene===g.title && !s.ship && !g.portal.active && g.title.options()[1].disabled");assert nav.locator('[data-action=continue]').get_attribute('aria-disabled')=='true';assert r('JSON.stringify(localStorage)')==before
    if q.mode=='pad':
        q.pad(13);q.pad(0);q.ok('!s.ship');q.pad(13);q.pad(0);q.ok("g.title.mode==='slots'");q.pad(4);q.ok('g.title.slotIndex>=3');q.pad(1);q.ok("g.title.mode==='play' && g.title.options()[g.title.index].id==='load'");q.pad(13);q.pad(0);q.ok("g.desk.mode==='export'&&g.desk.active");q.pad(13);q.pad(13);q.ok("document.activeElement.dataset.task==='import'");q.pad(0);q.ok("g.desk.mode==='import'");q.pad(1);q.ok("!g.desk.active && g.title.mode==='play'");q.pad(1)
    elif q.mode=='keys':
        p.keyboard.press('ArrowDown');p.keyboard.press('Enter');q.tick(2);q.ok('!s.ship');p.keyboard.press('ArrowDown');p.keyboard.press('Enter');q.tick(3);q.ok("g.title.mode==='slots'");q.key('i');q.ok('g.title.slotIndex>=3');q.key('Escape');q.ok("g.title.mode==='play'");q.key('Escape')
    else:
        pick(q,'continue');q.ok('!s.ship');pick(q,'load');q.hit('g.title.slotButtons.back');assert page()=='play';pick(q,'import');q.ok("g.desk.mode==='import'");p.locator('#saveDesk [data-task=back]').tap();q.tick(2);pick(q,'back')
    assert page()=='root' and ids()==ROOT_IDS and r('JSON.stringify(localStorage)')==before
    pick(q,'lang');q.ok("g.i18n.language==='en'");pick(q,'play');assert nav.locator('[data-action=export]').inner_text()=='EXPORT SAVES';pick(q,'export');assert p.locator('#sdTitle').inner_text()=='Export saves';p.locator('#saveDesk [data-task=back]').click();q.tick(1);pick(q,'new');q.ok("g.engine.scene===s && s.createdWith===g.version && !g.saves.hasAny()");r('s.inventario.add("wood",2);s.saveToSlot(0)');home(q);pick(q,'play');assert nav.locator('[data-action=continue]').get_attribute('aria-disabled')=='false';pick(q,'continue');q.ok("g.engine.scene===s && !g.desk.active && s.inventario.count('wood')===2")
    print(q.mode,'· Individual primero, Multijugador aparte y seis opciones en el submenú, Continuar vacío no inicia una partida; al guardar se habilita. Volver, ES/EN, nueva expedición y recarga sin falso aviso.',flush=True)

def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--shots',type=Path);v=a.parse_args();errors=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.write_bytes(raw(v.xdc));f.with_name('webxdc.js').touch()
        for eng,mode in [(pw.chromium,'keys'),(pw.chromium,'pad'),(pw.webkit,'touch')]:
            b=eng.launch();q=Run(b,f,mode,errors,v.shots,stable_origin=True);run(q);q.ctx.close();b.close()
    assert not errors,errors
if __name__=='__main__':main()
