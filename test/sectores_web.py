#!/usr/bin/env python3
"""Vuelo de ida en tres anillos, mina y ORBE exteriores. Sin regalar carga, iolita, piezas ni créditos."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from cruce_web import chart,select,jump,dismiss,topup
from puestos_web import land,lift,rect
from patrullas_web import NEAR,shoot
from termoxita_web import P
from pradera_web import unpack

def salvage_for_lot(q):
    # En ASTER no queda carga ni hay planeta caliente. Saltar entre cuerpos locales sigue siendo gratuito.
    r=q.r
    for visit in range(3):
        q.travel('P2');land(q);r('g.setZoom(1)');r(P)
        for i in r("s.field.robots.filter(o=>o.zone==='surface').map(o=>o.id)"):
            before=r("s.inventario.count('scrap')");r('id=>{window.unit=s.field.robots.find(o=>o.id===id)}',i)
            if not r('('+NEAR+')(unit)'):continue
            shoot(q,'unit');q.tick(16)
            if r("s.inventario.count('scrap')")<=before:
                pt=r("s.field.loot.find(o=>o.kind==='scrap'&&o.key===unit.id+':scrap')?.x");assert pt is not None,(i,before)
                r('x=>stand({x:x+18})',pt);q.tick(48)
            q.ok(f"s.inventario.count('scrap')>{before}")
            if r("s.inventario.count('scrap')>=10"):break
        r('stand({x:s.ship.doorFoot+18})');q.tick(4);lift(q)
        if r("s.inventario.count('scrap')>=10"):return
        q.travel('S0');q.act('S')
    raise AssertionError('No se recogieron diez restos')

def route(q,a):
    r=q.r;r('v=>{g.startGame(v);steps(5)}',json.loads((ROOT/'test/fixtures/ruta/47.json').read_text()));topup(q);q.ok("s.reactor.charge===100 && s.inventario.count('termoxita')===20");rec=r('s.captureState()');home=r('s.progreso.P0.excavado');r('s.saveToSlot(0)');chart(q);q.hit('s.chartUi.ports');q.ok('s.atlas.stars[s.galView.index].port && s.galView.index!==0');q.photo('48-carta');select(q,11);q.ok("!s.chartUi.jump && !!s.galView.detail.waypoint && s.galView.detail.port==='DRIZA-71'");dismiss(q);select(q,1);jump(q);q.wait('!s.viaje && s.mapaAbierto');q.ok("s.starId==='G01' && s.reactor.charge===80");q.key('Escape');topup(q);q.ok("s.reactor.charge===100&&!s.inventario.has('termoxita')");select(q,12);jump(q);q.wait('!s.viaje && s.mapaAbierto');q.ok("s.starId==='G12' && s.cuerpo.id==='P0' && s.reactor.charge===60");q.key('Escape');land(q);r('g.setZoom(1)');r(P);q.ok("s.cuerpo.zone==='hot' && s.heatVeins.length===24 && s.planet.rotos.size===0 && !s.sistema.yard && !s.sistema.seleneId");
    # Sólo se acortan los paseos entre columnas. La broca y la compra son las de producción.
    seams=r('s.veins.slice(0,5)');assert len(seams)==5
    for i,v in enumerate(seams):
        r('v=>stand(v)',v);q.tick(4);pt='point('+str(v['x'])+','+str(v['ty']*16-4)+')';q.p.mouse.move(*r(pt));q.tick(2);q.ok("s.rayo?.item==='iolite' && s.rayo.cerca");q.p.mouse.down();
        for k in range(18):
            q.p.mouse.move(*r(pt));q.tick(4)
            if r(f"s.planet.tileAt({v['tx']},{v['ty']})===0"):break
        q.p.mouse.up();q.tick(2);q.ok(f"s.inventario.count('iolite')==={(i+1)*4}")
    mined=r('s.encodeExcavated()');assert mined!=home;r('stand({x:s.ship.doorFoot+18})');q.tick(4);lift(q);select(q,11);q.ok("s.galView.detail.hot===0 && s.galView.detail.localOre===0 && !!s.chartUi.jump && !s.inventario.has('termoxita') && s.reactor.charge===60");q.photo('48-sin-regreso');jump(q);q.wait('!s.viaje && s.mapaAbierto');q.ok("s.starId==='G11' && s.reactor.charge===0 && s.inventario.count('iolite')===20 && s.chartUi.yardPin && !s.chartUi.signal");assert r('s.distant.G00.P0.excavado')==home and r('s.distant.G12.P0.excavado')==mined;salvage_for_lot(q);q.travel('S0');q.ok("s.cuerpo.name==='DRIZA-71' && s.reactor.charge===0");q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('H0');q.door('A');q.door('A-01');q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-24");q.act('B');q.ok("s.supplyModal.kind==='shop'");q.photo('48-comercio');q.key('Enter');q.ok("s.inventario.count('habkit')===1&&!s.inventario.has('iolite')&&s.reactor.charge===0");r('s.saveToSlot(1)');q.p.reload();r(INIT);q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='continue')]");q.ok("s.starId==='G11'&&s.yard.node==='A-01'&&s.inventario.count('habkit')===1&&s.reactor.charge===0&&g.saves.get(0).reactor.charge===100");assert r('s.distant.G00.P0.excavado')==home and r('s.distant.G12.P0.excavado')==mined
    scraps=r("s.inventario.count('scrap')");q.tick(145);q.act('B');q.hit(rect('oreLots'));q.tick(22);q.hit(rect('lotBuy'));q.ok("s.workshop.credits===0&&!s.inventario.has('termoxita')&&!s.supplyModal.paid");q.hit(rect('back'));q.hit(rect('recycle'));q.hit(rect('trade'));q.ok(f"s.workshop.credits==={scraps}&&!s.inventario.has('scrap')");q.hit(rect('back'));shop=r('s.captureState()');q.hit(rect('oreLots'));q.tick(22);q.photo('48-mostrador');q.hit(rect('lotBuy'));q.hit(rect('lotBuy'));q.ok(f"s.supplyModal.paid && s.workshop.credits==={scraps-10} && s.inventario.count('termoxita')===20 && s.reactor.charge===0");q.photo('48-entrega');q.hit(rect('back'));q.hit(rect('back'));q.door('A');q.door('H0');q.board_again();topup(q);q.ok("s.reactor.charge===20 && !s.inventario.has('termoxita')");select(q,8);jump(q);q.wait('!s.viaje&&s.mapaAbierto');q.ok("s.starId==='G08' && s.reactor.charge===0 && !!s.distant.G11.S0 && s.inventario.has('habkit')");print(f'ASTER: {scraps} restos recogidos y canjeados. Un lote de 20 por 10 CR; sin recarga a pie. En cabina +20, nuevo salto real a ORIEL.',flush=True)
    if a.mercado:a.mercado.write_text(json.dumps(shop,separators=(',',':'))+'\n')
    if a.visita:a.visita.write_text(json.dumps(rec,separators=(',',':'))+'\n')
    print('Vuelo: Sol → RIGEL (20), recarga +20, RIGEL → SIRMA (40), SIRMA → ASTER (60). Cero de llegada, cero mineral local y cero en mochila. Cinco vetas en SIRMA, compra real en ORBE de DRIZA-71. Sin pasar por Sol.',flush=True)

def codes(q,rec):
    r=q.r;r('v=>{g.startGame(v);steps(4)}',rec);q.p.set_viewport_size({'width':480,'height':255});r("g.applySize();g.i18n.setLanguage('en');steps(5)");q.ok('g.renderer.width===320');select(q,24);q.hit('s.chartUi.share');d=q.p.locator('#bearingDialog');assert d.is_visible();code=q.p.locator('#bearingValue').input_value();assert code=='V1-21I3V9-G24';q.p.locator('#bearingOK').tap();q.p.locator('#bearingBack').tap();q.tick(2);q.ok("s.galView.detail.id==='G24' && !s.viaje && s.reactor.charge===37");r('s.saveToSlot(1);g.goToTitle();steps(4)');before=r('localStorage.getItem(g.saves.key)');q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='load')]");q.hit('g.title.bearingRect');inp=q.p.locator('#bearingValue');inp.fill('V2-1-G99');q.p.locator('#bearingOK').tap();assert d.is_visible() and 'Invalid' in q.p.locator('#bearingNotice').inner_text();inp.fill(code);q.p.locator('#bearingOK').tap();q.tick(5);q.ok("s.starId==='G00' && s.navMark==='G24' && !s.reactor.installed && !s.inventario.total() && g.state.seed===123456789 && s.atlas.byId.G24.name==='MERID'");assert r('localStorage.getItem(g.saves.key)')==before;r('s.ship.arrive(s.player);steps(4)');chart(q);q.ok('s.galView.index===24 && s.chartUi.ports.w>0');q.hit('s.chartUi.detail');q.tick(30);q.ok('!s.chartUi.jump');print('WebKit táctil 480×255: localizar puertos, código exportado y leído por la consola, validación sin mutaciones, origen limpio con destino marcado, ranuras ajenas intactas.',flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');p.add_argument('--shots',type=Path);p.add_argument('--visita',type=Path);p.add_argument('--mercado',type=Path);a=p.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'game.html';f.with_name('webxdc.js').write_text('');unpack(a.xdc,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots);route(q,a);q.ctx.close();b.close();b=pw.webkit.launch();q=Run(b,f,'touch',errors,None);codes(q,json.loads((ROOT/'test/fixtures/ruta/47.json').read_text()));q.ctx.close();b.close()
    assert not errors,errors;print('Sin excepciones JS ni solicitudes HTTP(S).')
if __name__=='__main__':main()
