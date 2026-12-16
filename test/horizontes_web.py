#!/usr/bin/env python3
"""XDC sin red. Un laboratorio desde la rampa (sin colocar objetos ni actores), migración de un puesto,
archivo de intercambio a perfil vacío y dos diarios RI-01 a la misma estrella de destino."""
from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json
from astillero_web import ROOT,Run,INIT
from agua_web import raw
from partidas_web import home,play,press,settle,transfer,task,commit_ready,end
from inmersion_web import route,axes,HELP
from cruce_web import select,jump,topup
from lava_web import CONT

# Comparar todas las celdas en el navegador; no depender de un checksum de una imagen renderizada.
FIELD="""async()=>{const p=s.planet,q=s.progresoActual();const h=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');return {w:p.widthTiles,tiles:await h(p.tiles),profile:await h(new TextEncoder().encode(JSON.stringify([p.biomeMap,Array.from(p.surfaceY),p.trees.map(t=>[t.kind,t.x,t.y,t.talado]),p.plants.map(t=>[t.x,t.y,t.kind,t.talado])]))),ruins:q.vestiges,ore:s.veins.map(o=>[o.tx,o.ty]),hab:q.hab,locker:q.locker,water:q.water??null,lava:q.lava??null,frost:q.frost??null,holes:q.excavado};}"""
def walk(q,goal,room=False):
    r=q.r;r(HELP);r('window.walkDelta=(room,x)=>room ? x-s.inside.x : __modules["src/game/util.js"].wrapDelta(s.player.x,x,s.planet.width)');read=lambda:r('([room,x])=>walkDelta(room,x)',[room,goal]);d=read();sg=1 if d>0 else -1;axes(q,sg);still=0
    try:
        for i in range(300):
            r('([room,x,sg])=>{for(let n=0;n<9 && sg*walkDelta(room,x)>3;n++)steps(1)}',[room,goal,sg]);now=read()
            if now*sg<=3:break
            if not room:
                still=still+1 if abs(now-d)<.4 else 0
                if still>=3:axes(q,sg,-1);q.tick(15);axes(q,sg);still=0
            d=now
        else:raise AssertionError((q.mode,'paseo',goal,read()))
    finally:axes(q)
    q.tick(15);assert abs(read())<16,(goal,read())

def manual(q,slot):
    q.key('Escape') if q.mode=='keys' else q.hit('g.touch.buttons.P');q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]");q.hit(f's.slotRects[{slot}]');q.ok(f'!!g.saves.get({slot})')

def expedition(q):
    r=q.r;route(q,'V1-13-G00');q.ok("s.cuerpo.name==='VELEDA-566' && s.planet.widthTiles===1024 && s.ruins.length===4 && s.planet.water.cells.size>0");r("g.i18n.setLanguage('es')");r('window.doors=()=>s.ruins.filter(q=>q.kind==="lab");window.target=doors()[0];window.baseCredits=doors().map(q=>q.chests.map(c=>c.cr));');dist=r('(__modules["src/game/util.js"].wrapDelta(s.player.x,target.doorX,s.planet.width)/16)');assert 30<dist<32,dist
    walk(q,r('target.doorX'));q.ok("__modules['src/game/vestige_sites.js'].ruinNear(s)?.id===target.id");q.photo('01-laboratorio-'+q.mode);q.act('B');q.ok('s.inside.site===target.id');walk(q,145,True);q.act('B');q.ok("s.supplyModal.kind==='chest'");q.hit("s.supplyModal.rects.find(q=>q.key==='stack')");q.ok('target.chests[0].cr===0 && s.workshop.credits===baseCredits[0][0] && doors()[1].chests[0].cr===baseCredits[1][0]');q.hit("s.supplyModal.rects.find(q=>q.key==='back')");q.photo('02-interior-'+q.mode);manual(q,0);expected=r(FIELD);key=r('JSON.stringify([s.inside.site,s.inside.x,s.workshop.credits,s.inventario.toJSON()])');q.p.reload();r(INIT);r(CONT);assert r(FIELD)==expected;assert r('JSON.stringify([s.inside.site,s.inside.x,s.workshop.credits,s.inventario.toJSON()])')==key
    transfer(q,'export');q.p.locator('[data-slot="0"]').check()
    with q.p.expect_download(timeout=10000) as ev:task(q,'download').click()
    dl=ev.value;file=dl.path().read_bytes();assert dl.suggested_filename.endswith('.voyager.json');end(q)
    print(q.mode,'· V1-13-G00: 1.024 columnas. A',round(dist),'bloques a pie, L-07 visitable. Primer cofre vaciado; el segundo laboratorio sigue intacto. Guardar, continuar y exportar desde el menú.',flush=True)
    return expected,key,file

def imported(q,expected,key,file):
    q.ok('!g.saves.hasAny()');transfer(q,'import');q.p.locator('#sdFile').set_input_files({'name':'mundo.voyager.json','mimeType':'application/json','buffer':file});commit_ready(q);press(q,'commit');end(q);home(q);play(q,'load');q.hit('g.title.slotButtons.keys.imported');q.hit('g.title.slotRects[0]');settle(q);q.ok('s.loadedImport===0 && s.inside.site && !g.saves.get(0)');assert q.r(FIELD)==expected;assert q.r('JSON.stringify([s.inside.site,s.inside.x,s.workshop.credits,s.inventario.toJSON()])')==key
    print(q.mode,'· Perfil vacío: archivo importado, mismo interior y botín, todas las celdas y anclajes iguales; ningún hueco local ocupado.',flush=True)

def previous_outpost(q,f,new):
    r=q.r;old=json.loads((ROOT/'test/fixtures/vestigios/puesto.json').read_text());r('old=>{g.startGame(old);steps(8);s.saveToSlot(1)}',old);before=r(FIELD);q.ok("s.planet.widthTiles===512 && s.hab.name==='FARO' && s.inside.room==='bunk' && s.planet.rotos.size>0");base_key,rawslot = r("[g.saves.key,localStorage.getItem(g.saves.key)]");f.write_bytes(new);q.p.reload();r(INIT);r(CONT);assert r(FIELD)==before;q.ok("s.cuerpo.id==='P4' && s.planet.widthTiles===512 && s.sistema.porId.P4.widthTiles===512 && s.inside.room==='bunk' && s.progresoActual().surface.w===512");assert r("k=>localStorage.getItem(k)",base_key)==rawslot;q.photo('04-puesto-previo-'+q.mode);home(q);route(q,'V1-2A-G00');q.ok("s.cuerpo.id==='P4' && s.planet.widthTiles===704 && !s.hab");assert r("k=>localStorage.getItem(k)",base_key)==rawslot
    print(q.mode,'· HELEDA-580: el puesto FARO y su mina en la ranura 0.54.0 siguen a 512 columnas. Misma semilla nueva: 704. La ranura sigue byte por byte intacta.',flush=True)

def inspect(q,id,width):
    r=q.r
    if not r('s.mapaAbierto'):q.act('S')
    q.choose(id);r('''window.originalGen=s.planet.constructor.prototype.generate;window.ig=()=>JSON.stringify([s.progreso,s.distant,g.saves.slots,s.planet.seed,s.reactor.charge,s.ship.fuel]);window.pre=ig();window.msgs=[];window.tr=g.i18n.t;g.i18n.t=function(k,o){const v=tr.call(this,k,o);if(k==='bodySize'||k==='longSize')msgs.push([v,o.tiles]);return v};s.planet.constructor.prototype.generate=function(){throw Error('La ficha construyó suelo')};void 0;''');q.hit('s.chartUi.inspect');assert r("s.survey.rows.reduce((n,[,v])=>n+v,0)")==width;assert r('msgs.at(-1)[1]')==width;q.photo('03-ficha-'+q.mode) if id=='P4' else None;q.hit('s.survey.dismiss');q.ok('ig()===pre');r('s.planet.constructor.prototype.generate=originalGen;g.i18n.t=tr;void 0')

def mixed(q,f,new):
    r=q.r;sample=json.loads((ROOT/'test/fixtures/ruta/46.json').read_text());r('x=>{g.startGame(x);steps(5)}',sample);q.act('S');q.travel('P1');q.ok("s.planet.widthTiles===512 && s.ship.canNavigate");r('const p=s.planet;for(const x of [0,2,511])p.mine(x,p.heightMap[x]);s.saveToSlot(0)');old=r(FIELD);oldslot=r('g.saves.get(0)');select(q,5);jump(q);q.ok("s.starId==='G05' && s.reactor.charge===17 && s.planet.widthTiles===448 && !s.planet.water");f.write_bytes(new);q.p.reload();r(INIT);r(CONT);q.ok("s.starId==='G05' && s.cuerpo.id==='P0' && s.planet.widthTiles===448 && !s.planet.water && !s.viaje && s.reactor.charge===17 && !s.distant.G00.P1.surface");topup(q);select(q,0);jump(q);q.wait('!s.viaje && s.mapaAbierto');inspect(q,'P1',512);q.travel('P1');assert r(FIELD)==old
    # Partir nuevamente de la misma ranura: G05 NO figura en ella. Un diario nuevo sí fija el ancho extendido.
    home(q);play(q,'load');q.hit('g.title.slotRects[0]');press(q,'accept');settle(q);inspect(q,'P4',384);q.travel('P4');q.ok("s.planet.widthTiles===384 && s.planet.water.cells.size>0 && s.ruins.filter(q=>q.kind==='lab').length===2");r('const p=s.planet;for(const x of [0,383])p.mine(x,p.heightMap[x]);s.saveToSlot(2)');fresh=r(FIELD);q.act('S');q.travel('P1');assert r(FIELD)==old;q.act('S');q.travel('P4');assert r(FIELD)==fresh
    select(q,5);jump(q);q.ok("s.starId==='G05' && s.cuerpo.id==='P0' && s.planet.widthTiles===640 && s.planet.water.cells.size>0 && s.reactor.charge===17 && s.distant.G00.P1.surface.w===512 && s.distant.G00.P4.surface.w===384");R=r(FIELD);q.p.reload();r(INIT);r(CONT);assert r(FIELD)==R;q.ok('!s.viaje && s.reactor.charge===17');topup(q);select(q,0);jump(q);q.wait('!s.viaje && s.mapaAbierto');q.travel('P4');assert r(FIELD)==fresh;q.act('S');q.travel('P1');assert r(FIELD)==old and r('g.saves.get(0)')==oldslot
    print(q.mode,'· Una expedición 0.54.0: P1 y sus 3 cortes conservan 512; P4 nuevo, 384, y sus dos bordes excavados se mantienen. En G05/P0 el diario antiguo conserva 448 y suelo seco; la primera visita nueva da 640 y agua. Recargar en tránsito no cobra dos veces. Vuelta y ranura de salida verificadas.',flush=True)

def main():
    a=ArgumentParser(description=__doc__);a.add_argument('--base',type=Path,required=True);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--shots',type=Path);a.add_argument('--solo',choices=['viaje','campo','puesto']);v=a.parse_args();errors=[]
    if v.shots:v.shots.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();new=raw(v.xdc);base=raw(v.base)
        for engine,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            b=engine.launch()
            def openpage(data):f.write_bytes(data);return Run(b,f,mode,errors,v.shots,stable_origin=True)
            if v.solo in [None,'campo']:
                q=openpage(new);pack=expedition(q);q.ctx.close();q=openpage(new);imported(q,*pack);q.ctx.close()
            if v.solo in [None,'puesto']:
                q=openpage(base);previous_outpost(q,f,new);q.ctx.close()
            if v.solo in [None,'viaje']:
                q=openpage(base);mixed(q,f,new);q.ctx.close()
            b.close()
    assert not errors,errors
if __name__=='__main__':main()
