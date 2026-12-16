#!/usr/bin/env python3
"""Mundos violentos: visor y ficha del XDC, con persistencia nativa. La ruta del cable
sale del menú; no coloca a EVA, ni abre túneles o cambia de órbita desde el arnés.
Con --base se reanuda además un N-01 y su mina desde la edición anterior.
"""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from inmersion_web import route, HELP, axes
from lava_web import CONT
from vestigios_web import bind, walk, shaft

# La clave debe llegar hasta la pantalla. Comprueba tinta de los glifos (fuera del icono),
# no sólo una variable del modelo. No hay lector de píxeles en el juego.
BADGE = '''key=>{const r=s.hud.envRect;if (!r||r.key!==key)throw Error('Visor: '+JSON.stringify(r)+' / '+key);
 const v=g.renderer,c=v.ctx,n=v.canvas.width/v.width,k=v.canvas.height/v.height;
 const intersects=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 if(r.x<0||r.y<0||r.x+r.w>v.width||r.y+r.h>v.height||(!s.inside && (s.hud.noticeRects||[]).some(b=>intersects(b,r))))throw Error('Placa escondida');
 const img=c.getImageData(Math.round((r.x+16)*n),Math.round((r.y+3)*k),Math.floor((r.w-18)*n),Math.ceil(7*k));
 const rgb={exposed:[239,196,141],covered:[157,219,210],sealed:[177,217,159]}[key];let px=0;
 for(let i=0;i<img.data.length;i+=4)if(rgb.every((v,j)=>Math.abs(img.data[i+j]-v)<3))px++;
 if(px<12)throw Error('Etiqueta sin tinta: '+key+' / '+px);return {key,pixels:px};}'''

def show(q,key,shot=None):
    # Pintar la escena tal como queda después de cargar, sin consumir una sola iteración de física.
    q.r('s.render(g.renderer)');q.r(BADGE,key)
    if shot:q.photo(shot+'-'+q.mode)

def leg(q,x):
    if q.mode!='touch':return walk(q.p,x)
    r=q.r;sg=1 if r('s.player.x')<x else -1;axes(q,sg)
    try:r('a=>runUntil(()=>a[1]*(a[0]-s.player.x)<5,1200)',[x,sg])
    finally:axes(q)
    r('phys(18)');assert abs(x-r('s.player.x'))<10

def gallery(q):
    # Este tutorial de D-12 requiere el relieve que tenía la ruta en 0.54.0. Reabrir aquella visita
    # real desde la rampa, nunca alterar la semilla, sustituir el generador ni poner a EVA ante el cable.
    r=q.r;data=(ROOT/'test/fixtures/ruta/HELEDA-0.54.0.voyager.json').read_text();r('s=>g.saves.importFile(s)',data)
    from partidas_web import play,press,settle
    play(q,'load');q.hit('g.title.slotButtons.keys.imported');q.hit('g.title.slotRects[0]');press(q,'accept');settle(q)
    bind(q.p);r(HELP);q.ok("s.cuerpo.name==='HELEDA-580' && s.envSince==='0.54.0' && s.planet.widthTiles===512");show(q,'exposed')
    hole=r("ruin('dome').doorX");walk(q.p,hole);r('phys(90)');n=shaft(q.p);r('phys(100)');q.ok('s.ship.free && s.player.onGround && !s.inside');show(q,'exposed')
    # Mismo piso de la galería natural bajo roca, tres bloques a la derecha del cable.
    tunnel=hole+48;leg(q,tunnel);show(q,'covered','01-galeria');q.ok('!s.inside && !s.ship.aboard');hp=r('[s.player.shield,s.player.health]')
    q.key('Escape');q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]");q.hit('s.slotRects[0]');q.hit('s.slotConfirmRects.yes');orig=r('localStorage.getItem(g.saves.importKey)');rec=r('g.saves.get(3)');assert rec['progreso'][rec['cuerpo']]['envSince']=='0.54.0' and rec['excavado']
    q.p.reload();r(INIT);r(CONT);bind(q.p);r(HELP);show(q,'covered','02-recarga');assert r('s.player.snapshot()')==rec['player'];assert r('s.encodeExcavated()')==rec['excavado'];floor=r('s.player.y');leg(q,hole);show(q,'exposed','03-pozo');q.ok('s.hud.lampRect && !s.inside');assert abs(r('s.player.y')-floor)<.1
    leg(q,tunnel);show(q,'covered','04-regreso');assert abs(r('s.player.y')-floor)<.1 and r('[s.player.shield,s.player.health]')==hp;assert r('localStorage.getItem(g.saves.importKey)')==orig
    print(q.mode,f'· HELEDA-580, {n} bloques extraídos con la broca; a {round(floor/16)} bloques de cota: A cubierto (guardar), A cubierto (continuar), Expuesto (pozo), A cubierto (regreso). Ranura y escudo intactos.',flush=True)

def atlas(q):
    r=q.r;p=q.p;route(q,'V1-2A-G00');r("g.i18n.setLanguage('en' )" if q.mode=='touch' else "g.i18n.setLanguage('es')");q.act('B');q.wait("s.ship.phase==='ready'");show(q,'sealed');q.act('A');q.wait("s.ship.phase==='flight'");p.keyboard.down('ArrowUp');q.wait('s.ship.canNavigate');p.keyboard.up('ArrowUp');q.tick(4);show(q,'sealed');q.act('S');q.ok('s.mapaAbierto');
    stamp=r('JSON.stringify([s.progreso,s.distant,g.saves.slots,s.encodeExcavated(),s.ship.fuel])');r('window.originalWorld=s.planet');who=r("s.sistema.bodies.find(b=>b.zone==='hot' && b.kind==='planeta'&&b.id!==s.cuerpo.id).id");q.choose(who);q.hit('s.chartUi.inspect');q.ok("['envHot','envRad'].includes(s.survey.ambient) && s.survey.rows.length===1 && !s.viaje && s.planet===originalWorld");q.photo('05-atlas-'+q.mode);q.hit('s.survey.dismiss');q.choose('S0');q.hit('s.chartUi.inspect');q.ok('s.survey.ambient===null && s.survey.rows.length===0 && !s.yard && s.survey.dismiss');q.photo('06-astillero-'+q.mode);q.hit('s.survey.dismiss');assert r('JSON.stringify([s.progreso,s.distant,g.saves.slots,s.encodeExcavated(),s.ship.fuel])')==stamp;print(q.mode,'· ficha antes del aterrizaje y astillero sin suelo ni clima; sin viaje, débito ni visita por consultar.',flush=True)

def old_outpost(q,path,new):
    r=q.r;sample=json.loads((ROOT/'test/fixtures/vestigios/puesto.json').read_text());r('save=>{g.startGame(save);steps(5);s.saveToSlot(1);}',sample);prev=r('g.saves.get(1)');body=prev['cuerpo'];prior=prev['progreso'][body];assert prior['hab'] and prior['excavado'] and 'envSince' not in prior;base_key,orig = r("[g.saves.key,localStorage.getItem(g.saves.key)]");path.write_bytes(new);q.p.reload();r(INIT);r(CONT);q.ok("s.inside.room==='bunk' && !s.envSince");show(q,'sealed');own=r('s.progresoActual()');
    for k in ('hab','locker','excavado','vestiges','talados','plantados'):assert prior.get(k)==own.get(k),(k,prior.get(k),own.get(k))
    assert r("k=>localStorage.getItem(k)",base_key)==orig;print(q.mode,'· mina, anclajes y almacén N-01 de la edición anterior conservados; camarote sellado, ningún cambio en la ranura de origen.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);v=ap.parse_args();errors=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();new=raw(v.xdc)
        for engine,mode in ((pw.chromium,'keys'),(pw.webkit,'touch')):
            browser=engine.launch();f.write_bytes(new)
            for job in (gallery,atlas):
                q=Run(browser,f,mode,errors,v.shots,stable_origin=True);job(q);q.ctx.close()
            if v.base:
                f.write_bytes(raw(v.base));q=Run(browser,f,mode,errors,None,stable_origin=True);old_outpost(q,f,new);q.ctx.close()
            browser.close()
    assert not errors,errors
if __name__=='__main__':main()
