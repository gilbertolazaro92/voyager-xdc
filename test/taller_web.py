#!/usr/bin/env python3
"""Créditos ganados con disparos y cobrados en A-01. --base migra esa ranura desde 0.36 en la misma URL y sin tocar el almacenamiento. Los encuentros enfocados colocan EVA cerca de dos patrullas naturales, no le regalan piezas ni créditos."""
import argparse,json,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import Run,INIT,ROOT
from puestos_web import setup,lift,rect
from patrullas_web import NEAR,shoot

def unpack(source,f):
    with ZipFile(source) as z:assert not z.testzip();f.write_bytes(z.read('index.html'))

def earn(q):
    r=q.r;setup(q);r("g.state.seed=123456789;g.i18n.setLanguage('es');");q.key('Enter');q.key('Enter');q.wait('!!s.sistema');r("s.cargarCuerpo(s.sistema.bodies.find(q=>q.danger===2),false)");
    for ident in ['R/surface/0','D/surface/0','D/surface/1']:
        r('id=>window.u=s.field.robots.find(a=>a.id===id)',ident);assert r('('+NEAR+')(u)');shoot(q,'u');q.tick(65)
        xx=r("s.field.loot.find(a=>a.key===u.id+':scrap')?.x");
        if xx is not None:r('x=>hike(x)',xx)
        if r("s.inventario.count('scrap')>=3"):break
    n=r("s.inventario.count('scrap')");assert n>=3;r('(()=>{const d=s.ship.doorFoot;for(const k of [8,4,10])try{return hike(d-k)}catch(e){if(k===10)throw e}})()');lift(q);q.travel('S0');q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('H0');q.door('A');q.door('A-01');q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-20");r('s.saveToSlot(0)');q.act('B');q.hit(rect('recycle'));q.hit(rect('trade'));q.ok(f's.workshop.credits==={n}');q.key('Escape');q.key('Escape');q.ok('!s.supplyModal');r('s.saveToSlot(1)');return n

FIX="s.yard.cell.anchors.find(q=>q.kind==='fixture-01').x"

def catalog(q):
    q.act('B'); q.ok("s.supplyModal?.kind==='shop' && s.supplyModal.rects.map(r=>r.key).join(',')==='back,buy,recycle'")

def leave(q):
    if q.mode=='keys':q.key('Escape')
    elif q.mode=='pad':q.pad(1)
    else:q.hit(rect('back'))

def visit(q,save,lang):
    r=q.r;r('([save,l])=>{g.i18n.setLanguage(l);g.startGame(save);steps(8)}',[save,lang]);n=r('s.workshop.credits');q.ok("s.yard.node==='A-01' && s.yard.near().to==='drum'")
    catalog(q);q.photo('orbe-'+q.mode+'-'+lang);leave(q);q.ok('!s.supplyModal');q.door('A');q.advance("s.yard.cell.doors.find(d=>d.to==='A-01').x+8");q.photo('placa-tienda-'+q.mode+'-'+lang)
    q.door('H0');q.door('B');q.advance("s.yard.cell.doors.find(d=>d.to==='B-01').x-15");q.ok("s.yard.near().to==='B-01' && !s.supplyModal");q.photo('placa-taller-'+q.mode+'-'+lang);entry=r('s.captureState()')
    q.act('B');q.tick(20);q.ok("s.yard.node==='B-01' && s.yard.near().to==='B' && !s.supplyModal");
    # Primera acción cruza la puerta; sólo una segunda, junto al banco, abre el taller.
    q.advance(FIX+"+(s.yard.cell.doors[0].x<"+FIX+"?-26:26)");q.ok("s.yard.near().to==='bench' && !s.supplyModal");pos=r('s.player.x');bench=r('s.captureState()');q.wait('!s.hud.toasts.length');q.photo('banco-'+q.mode+'-'+lang);q.act('B')
    q.ok("s.supplyModal?.kind==='workbench' && s.supplyModal.rects.map(r=>r.key).join(',')==='u0,u1,u2,u3,u4,u5,back,fit'")
    q.photo('modulos-antes-'+q.mode+'-'+lang)
    if q.mode=='keys':q.key('ArrowDown');q.key('ArrowUp');q.key('Enter');q.ok('s.player.maxHealth===120 && s.player.health<=100');idx=0
    elif q.mode=='pad':q.pad(13);q.pad(13);q.pad(13);q.pad(0);q.ok('s.player.flightFactor===1.1');idx=3
    else:q.hit(rect('u4'));q.hit(rect('fit'));q.ok('s.player.maxJet===120 && s.player.jetFuel<=100');idx=4
    q.ok(f's.supplyModal.branch==={idx} && s.workshop.credits==={n-3}');q.photo('modulos-'+q.mode+'-'+lang)
    # Sexta pieza: cargador. La primera compra sube el techo de la herramienta de 8 a 10 disparos.
    cap0=r('s.sia.cap')
    if q.mode=='keys':
        for _ in range(4-idx):q.key('ArrowDown')
        q.key('Enter')
    elif q.mode=='pad':
        for _ in range((5-idx)%6):q.pad(13)
        q.pad(0)
    else:q.hit(rect('u5'));q.hit(rect('fit'))
    q.ok('s.supplyModal.branch===5 && s.workshop.levels.charger===1 && s.sia.cap===10')
    assert cap0 in (8,10);q.photo('cargador-'+q.mode+'-'+lang)
    if q.mode=='keys':q.key('ArrowUp')
    for _ in range(3):
        if q.mode=='keys': q.key('Enter')
        elif q.mode=='pad': q.pad(0)
        else: q.hit(rect('fit'))
    q.ok(f's.workshop.credits==={n-3}')
    if q.mode=='keys':q.key('ArrowLeft');q.key('Enter')  # botón Dejar el banco con confirmación
    else:leave(q)
    q.ok(f"s.yard.node==='B-01' && !s.supplyModal && s.player.x==={pos}");q.tick(20);q.ok('!s.supplyModal');q.act('B');q.ok("s.supplyModal?.kind==='workbench'");leave(q);q.ok('!s.supplyModal')
    r('s.saveToSlot(0)');mark='[s.yard.node,s.player.x,s.workshop,s.player.health,s.player.shield,s.player.jetFuel,s.ship.fuel]';before=r(mark);q.p.reload();r(INIT);r('g.startGame(g.saves.get(0));steps(3)');assert before==r(mark)
    q.ok("s.yard.node==='B-01' && !s.supplyModal && s.yard.near().to==='bench'")
    # El mando virtual debe reinstalarse tras recargar antes de conducir. Ya se cruzaron las puertas con él.
    if q.mode!='pad':
        q.door('B');q.door('H0');q.door('A');q.door('A-01');q.advance(FIX);catalog(q);leave(q)
    r('g.startGame()');q.ok('!s.workshop.credits && Object.values(s.workshop.levels).every(n=>!n)');print(q.mode,lang,': A-01 → H0 → B-01 a pie. Instalación local; salida y recarga frente al banco. Partida nueva limpia.',flush=True)
    return {'tienda':save,'puerta':entry,'taller':bench}

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);ap.add_argument('--states',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */');unpack(a.base or a.xdc,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots);n=earn(q);v=q.r('g.version');prev=q.r('g.saves.get(1)');old_levels=v.startswith('0.36.')
        if old_levels:
            # El auténtico catálogo antiguo instala escudo en una tercera ranura, sin números inyectados.
            q.act('B');q.hit(rect('bench'));q.hit(rect('u1'));q.hit(rect('fit'));q.ok('s.player.maxShield===120');q.key('Escape');q.key('Escape');q.r('s.saveToSlot(2)')
        storage=q.r('[0,1,2].map(i=>g.saves.get(i))');unpack(a.xdc,f);q.p.goto('about:blank');q.p.goto(f.as_uri());q.r(INIT);assert q.r('[0,1,2].map(i=>g.saves.get(i))')==storage
        if old_levels:
            q.r('g.startGame(g.saves.get(2));steps(3)');q.ok(f"s.yard.node==='A-01' && !s.supplyModal && s.player.maxShield===120 && s.workshop.levels.shield===1 && s.workshop.credits==={n-3}");print('La mejora instalada en la versión anterior se conserva en A-01; no hay teletransporte ni segundo cobro.',flush=True)
        q.r('g.startGame(g.saves.get(0));steps(3)');catalog(q);q.hit(rect('recycle'));q.hit(rect('trade'));q.ok(f"s.workshop.credits==={n} && !s.inventario.count('scrap')");q.hit(rect('trade'));q.ok(f's.workshop.credits==={n}');leave(q);q.ok("s.supplyModal?.kind==='shop'");leave(q);q.ok('!s.supplyModal');assert q.r('[0,1,2].map(i=>g.saves.get(i))')==storage
        q.r('g.startGame(g.saves.get(1));steps(3)');q.ok('Object.values(s.workshop.levels).every(n=>!n)');fresh=q.r('s.captureState()');assert fresh['yard']['node']==prev['yard']['node']=='A-01' and fresh['yard']['x']==prev['yard']['x'] and fresh['inventory']==prev['inventory'] and fresh['ship']['fuel']==prev['ship']['fuel'] and q.r('s.yard.near().to')=='drum'
        print(f'{v} → {fresh["version"]}: {n} CR ganados. Misma sala, posición, mochila y combustible. El canje en la nueva versión paga una sola vez.',flush=True)
        states=visit(q,fresh,'es');q.ctx.close();q=Run(b,f,'pad',errors,a.shots);visit(q,fresh,'en');q.ctx.close();print('Chromium',b.version,flush=True);b.close()
        b=pw.webkit.launch();q=Run(b,f,'touch',errors,a.shots);visit(q,fresh,'es');q.ctx.close();print('WebKit',b.version,'667 × 297 con tacto emulado',flush=True);b.close();assert not errors,errors
        if a.states:a.states.write_text(json.dumps(states,separators=(',',':')))
        print('XDC sin red ni excepciones JavaScript.',flush=True)
if __name__=='__main__':main()
