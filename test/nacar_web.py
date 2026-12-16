#!/usr/bin/env python3
"""Ruta en el XDC sin red. Desde la rampa hasta la baliza, la cinta y la vuelta a órbita; no teletransporta a EVA."""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from portal_web import setup, INIT, title, pause
from vestigios_web import ROOT, raw, bind, tick, key, tap, check, walk, snap, visit

def begin(p):
    bind(p);tap(p,title('load'));tap(p,'g.title.bearingRect');p.locator('#bearingValue').fill('V1-2A-G00');p.locator('#bearingOK').tap(force=True);tick(p,63)

def bind2(p):
    bind(p);p.evaluate("""()=>{window.guard=()=>m('watch_room').guardOf(s);window.frame=()=>{const r=g.renderer;return m('watch_room').roomFrame(s,r.worldW,r.worldH,m('habitat').ROOMS[s.inside.room].width)};window.bodyPoint=()=>{let b=m('watch_room').watchShape(guard(),s.inside.watch),F=frame(),r=g.renderer;return xy({x:(b.x-F.origin)*F.sc*r.width/r.worldW,y:(b.y+F.floor)*F.sc*r.height/r.worldH})};}""")

def main_route(browser,f,err,shots,points):
    ctx,p=setup(browser,f,err);e=p.evaluate
    begin(p);bind2(p);check(p,"s.cuerpo.name==='HELEDA-580'&&s.ship.free&&s.wreck&&!s.wreck.heard&&!m('orbital_wreck').radioRange(s)")
    key(p,'e');e("runUntil(()=>s.ship.phase==='ready')");key(p,'Space');e("runUntil(()=>s.ship.phase==='flight')");p.keyboard.down('ArrowUp');e('runUntil(()=>s.ship.canNavigate)');p.keyboard.up('ArrowUp');e('phys(60)');check(p,"s.wreck.heard && !s.inside && !s.mapaAbierto");visit(p,points,'baliza');snap(p,shots,'01-orbita');tap(p,'g.touch.buttons.B');check(p,"s.supplyModal.kind==='receiver'");snap(p,shots,'02-receptor');tap(p,"ch('back')");check(p,"!s.inside&&s.ship.canNavigate&&!s.supplyModal");key(p,'e');tap(p,"ch('dock')");check(p,"s.inside.moor.dir===1&&!s.ship.canNavigate");tick(p,54);snap(p,shots,'03-acople');e('runUntil(()=>!s.inside.moor)');e('phys(22)');check(p,"s.inside.room==='collar'&&!guard()&&!s.ship.aboard && !m('cargo').cargoLink(s).withdraw");snap(p,shots,'04-esclusa');pos=e('[s.ship.x,s.ship.y,s.ship.fuel,s.cuerpo.id]');key(p,'m');check(p,'!s.mapaAbierto');walk(p,254,True);key(p,'e');check(p,"s.inside.room==='loom'");walk(p,183,True);e("runUntil(()=>s.inside.watch.mode==='wind')");shield=e('s.player.shield');snap(p,shots,'05-husillo');walk(p,331,True);check(p,"guard().hp===15");assert e('s.player.shield')==shield;key(p,'e');check(p,"s.inside.room==='spool'");visit(p,points,'registro');walk(p,155,True);key(p,'e');check(p,"s.supplyModal.kind==='tape'&&s.wreck.logged");assert e('s.wreck.guards.loom.hp===15&&s.wreck.guards.spool.hp===15');snap(p,shots,'06-cinta');tap(p,"ch('back')");walk(p,279,True);key(p,'e');check(p,"s.supplyModal.kind==='chest'&&!ch('bag')");n=e("s.wreck.box.bag.count('scrap')");tap(p,"ch('one')");check(p,f"s.inventario.count('scrap')===1&&s.wreck.box.bag.count('scrap')==={n-1}");snap(p,shots,'07-salvamento');tap(p,"ch('back')");walk(p,209,True);e("runUntil(()=>s.inside.watch.mode==='wind')");old=e('s.player.shield');e('phys(78)');assert e('s.player.shield')<old
    # A partir de aquí el jugador opta por combatir. Mando físico simulado, flancos reales; no modifica el modelo.
    e("""()=>{window.pad={mapping:'standard',id:'Nacar-QA',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});window.edge=i=>{pad.buttons[i]={pressed:true,value:1};steps(2);pad.buttons[i]={pressed:false,value:0};steps(2)};steps(3);}""")
    walk(p,106,True);p.keyboard.down('ArrowRight');tick(p,3);p.keyboard.up('ArrowRight');tick(p,1);e('edge(6)');check(p,"s.sia.mode==='fuego'");e('pad.buttons[7]={pressed:true,value:1};runUntil(()=>guard().hp===0,210);pad.buttons[7]={pressed:false,value:0};steps(3)');check(p,"!s.wreck.guards.spool.hp && s.wreck.guards.loom.hp===15 && s.inventario.count('scrap')===1");snap(p,shots,'08-custodio');check(p,'!writes.length');key(p,'Escape');tap(p,pause('save'));tap(p,'s.slotRects[0]');check(p,'!!g.saves.get(0).wreckVisit && !g.saves.get(0).ruinVisit');stored=e('JSON.stringify(g.saves.get(0).wreckVisit)');saved=e('localStorage.getItem(g.saves.key)');p.reload();e(INIT);bind2(p);tick(p,8);tap(p,title('continue'));tick(p,65);check(p,"s.inside.room==='spool'&&s.wreck.logged&&!guard().hp&&s.inventario.count('scrap')===1");assert e('JSON.stringify(m("orbital_wreck").boardRecord(s))')==stored;assert e('localStorage.getItem(g.saves.key)')==saved
    walk(p,34,True);key(p,'e');check(p,"s.inside.room==='loom'&&guard().hp===15");walk(p,34,True);key(p,'e');check(p,"s.inside.room==='collar'&&!guard()");walk(p,34,True);key(p,'e');check(p,'s.inside.moor.dir===-1');e('runUntil(()=>!s.inside)');check(p,'s.ship.canNavigate&&s.ship.aboard&&!s.ship.mooredWreck');xx,yy,ff,body=pos;assert e('s.cuerpo.id')==body;assert abs(e('s.ship.x')-xx)<.1 and abs(e('s.ship.y')-yy)<.25 and abs(e('s.ship.fuel')-ff)<.25;key(p,'e');tap(p,"ch('replay')");check(p,"s.supplyModal.kind==='tape'&&s.supplyModal.from==='radio'");tap(p,"ch('back')");print(browser.browser_type.name, 'rampa → órbita → baliza → tres salas; cinta y botín sin disparar, pulso esquivado, daño real y custodio desactivado con mando. Ranura interior, desacople y cinta a bordo. Sin premio duplicado.',flush=True);ctx.close()

def old_slot(browser,f,base,current,err,shots):
    # Partida grabada por el código anterior con los controles; no se emula el formato anterior con el nuevo.
    f.write_bytes(base);ctx,p=setup(browser,f,err);e=p.evaluate;begin(p);walk(p,e("ruin('lab').doorX"));key(p,'e');walk(p,145,True);key(p,'e');tap(p,"ch('stack')");tap(p,"ch('back')");key(p,'Escape');tap(p,pause('save'));tap(p,'s.slotRects[2]');raw_store=e('localStorage.getItem(g.saves.key)');q=e('g.saves.get(2)');assert q['version']=='0.51.0' and q['ruinVisit']['room']=='lab' and 'guardHP' not in q['progreso']['P4']['vestiges']['sites'][0];f.write_bytes(current);p.reload();e(INIT);bind2(p);tick(p,8);tap(p,title('continue'));tick(p,63);check(p,"s.inside.room==='lab'&&guard().hp===12 && ruin('lab').chests[0].cr===0");assert e('s.workshop.credits')==q['workshop']['credits'];assert e('localStorage.getItem(g.saves.key)')==raw_store;assert abs(e('s.inside.x')-q['ruinVisit']['x'])<.01
    e('phys(6)');tap(p,'s.hud.toolRect');check(p,"s.sia.mode==='fuego'");x,y=e('bodyPoint()');
    # Un dedo sostenido dispara de verdad contra el riel. En Chromium se usa entrada táctil del navegador.
    if browser.browser_type.name=='chromium':
        cd=ctx.new_cdp_session(p);cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':3}]});e('runUntil(()=>guard().hp<12,65)');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});tick(p,3)
    else:
        p.mouse.move(x,y);p.mouse.down();e('runUntil(()=>guard().hp<12,65)');p.mouse.up();tick(p,3)
    check(p,'guard().hp<12 && s.workshop.credits===g.saves.get(2).workshop.credits');snap(p,shots,'09-centinela');print(browser.browser_type.name,'0.51.0 → 0.51.1: misma sala, coordenada y créditos; cofre cobrado vacío, primer contacto justo y tiro con puntero.',flush=True);ctx.close()

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path);a.add_argument('--shots',type=Path);a.add_argument('--visitas',type=Path);a.add_argument('--motor',choices=('chromium','webkit','ambos'),default='ambos');args=a.parse_args();current=raw(args.xdc);err=[]
    with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
        d=Path(t);f=d/'index.html';(d/'webxdc.js').write_text('/* local */')
        for name in (('chromium','webkit') if args.motor=='ambos' else [args.motor]):
            br=getattr(pw,name).launch();shots=args.shots if name=='chromium' else None;f.write_bytes(current);main_route(br,f,err,shots,args.visitas if name=='chromium' else None)
            if args.base:old_slot(br,f,raw(args.base),current,err,shots)
            br.close()
    assert not err,err;print('Sin red ni excepciones JavaScript.')
if __name__=='__main__':main()
