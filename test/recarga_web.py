#!/usr/bin/env python3
"""Del RI-01 instalado a 24 vetas y a la reserva. Sólo se acortan las caminatas entre vetas: la broca, los trasvases, el embarque y las cargas se manejan con controles del juego."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from pradera_web import unpack
from reactor_web import bench,exchange,bag,clickpack,dialog
from termoxita_web import P
from puestos_web import land

TRACE="""()=>{window.words=[];if(window.riTraceInstalled)return;window.riTraceInstalled=true;const t=g.i18n.t.bind(g.i18n);g.i18n.t=(k,v)=>{const text=t(k,v);if(k.startsWith('ri'))words.push(text);return text;};}"""
def sees(q,label):
    q.r('words=[];steps(3)');assert label in q.r('words'),(label,q.r('words'))
def no_warning(q):
    q.r('words=[];steps(3)');assert not set(q.r('words'))&{'Última carga','Carga insuficiente','Last charge','Insufficient charge'}

def profile(q):
    # El único saldo de prueba es el de la visita al taller (30 + 20). No se inyectan ni termoxita ni carga.
    rec=bench(q);return exchange(q,rec,False)

def drill_all(q):
    r=q.r;r('g.setZoom(1)');r(P);veins=r('s.heatVeins');assert len(veins)==24
    for i,v in enumerate(veins):
        for ty in range(v['top'],v['ty']+1):
            if r(f"s.planet.tileAt({v['tx']},{ty})===0"):continue
            # Centrar a EVA en la superficie de esta columna y apuntar al bloque real, dentro de alcance.
            r('x=>stand({x:x+18})',v['x']);q.tick(4);goal='point('+str(v['x'])+','+str(ty*16+7)+')';spec=f"s.rayo?.clase==='tile'&&s.rayo.cerca&&s.rayo.tx==={v['tx']}&&s.rayo.ty==={ty}";q.p.mouse.move(*r(goal));q.tick(2)
            if not r(spec):raise AssertionError((i,v,ty,r('[s.player.x,s.player.y,s.rayo]')))
            q.p.mouse.down()
            for _ in range(24):
                q.p.mouse.move(*r(goal));q.tick(5)
                if r(f"s.planet.tileAt({v['tx']},{ty})===0"):break
            q.p.mouse.up();q.tick(2);q.ok(f"!s.planet.tileAt({v['tx']},{ty})")
        q.ok(f"s.inventario.count('termoxita')==={(i+1)*5}")
    q.ok("s.reactor.charge===0 && s.heatVeins.every(v=>!s.planet.tileAt(v.tx,v.ty))");return veins

def on_ship(q):
    q.r('stand({x:s.ship.doorFoot+18})');q.tick(4);q.act('B');q.wait("s.ship.phase==='ready'");q.wait('s.ship.fuel>=99.9')

def top_up(q,rec,language):
    r=q.r;r('v=>{g.startGame(v);steps(4)}',rec);r('l=>g.i18n.setLanguage(l)',language);r(TRACE);q.ok('s.reactor.charge===37&&s.ship.aboard');bag(q)
    if q.mode=='pad':q.pad(5)
    else:clickpack(q,'tab:ship')
    sees(q,'Última carga' if language=='es' else 'Last charge')
    if q.mode=='pad':q.pad(2);q.pad(14);q.pad(0)
    else:clickpack(q,'systems')
    sees(q,'1 tramo de carga' if language=='es' else '1 charge band')
    # AC-01 comparte la cabecera de la ficha, no el depósito ni la acción de recargar el RI-01.
    if r("g.version.startsWith('0.52.')||g.version.startsWith('0.53.')"):
        q.ok("s.supplyModal.rects.map(x=>x.key).join()==='page:reactor,page:shrike,back,charge'")
        for page in ('shrike','reactor'):
            if q.mode=='pad':q.pad(13)
            else:dialog(q,'page:'+page)
            q.ok(f's.supplyModal.page==="{page}" && s.reactor.charge===37 && s.inventario.count("termoxita")===83')
            if page=='shrike':q.ok("!s.supplyModal.rects.some(b=>b.key==='charge')")
    else:q.ok("s.supplyModal.rects.map(x=>x.key).join()==='back,charge'")
    fuel=r('s.ship.fuel')
    if q.mode=='pad':q.pad(0)
    else:dialog(q,'charge')
    q.ok("s.supplyModal.receipt.n===63&&s.reactor.charge===100&&s.inventario.count('termoxita')===20");assert fuel==r('s.ship.fuel');sees(q,'5 tramos de carga' if language=='es' else '5 charge bands');no_warning(q)
    if q.mode=='pad':q.pad(1)
    else:dialog(q,'back')
    no_warning(q);q.ok("s.invOpen&&s.pack.bank==='ship'&&!s.viaje")

def limits(q,empty):
    # Cantidades de ensayo, sólo en este perfil temporal. Nunca se reduce la carga:
    # los seis fotogramas se alcanzan sumando cristales mediante la ficha instalada.
    r=q.r;r('v=>g.startGame(v)',empty);q.p.set_viewport_size({'width':480,'height':255});r("g.applySize();g.i18n.setLanguage('es');steps(5)");q.ok('g.renderer.width===320 && g.renderer.height===170 && s.reactor.charge===0');r(TRACE);bag(q);clickpack(q,'tab:ship');clickpack(q,'systems')
    for n,level in [(0,0),(19,19),(1,20),(19,39),(1,40),(60,100)]:
        if n:r("v=>s.inventario.add('termoxita',v)",n);q.tick();dialog(q,'charge')
        q.ok(f's.reactor.charge==={level}');sees(q,'1 tramo de carga' if 20<=level<40 else f'{level//20} tramos de carga')
        # Leer el relleno de las cinco celdas del framebuffer a tamaño lógico mínimo.
        # La franja de cada celda no puede ocultar una reserva parcial ni redondearla a un salto.
        spans=r("""()=>{const R=g.renderer,W=Math.min(R.width-8,372),H=Math.min(R.height-6,174),x=(R.width-W)>>1,y=(R.height-H)>>1,p=g.canvas.width/R.width,aw=W>=300?Math.min(92,Math.floor(W*.245)):0,lx=x+(aw?aw+19:11),rx=x+W-11,bh=H-84,gy=y+H-59-(bh<58?19:25)+2,span=rx-lx-12, data=R.ctx.getImageData(0,0,g.canvas.width,g.canvas.height).data;return Array.from({length:5},(_,j)=>{const xx=lx+Math.floor(j*span/5)+j*3,wi=Math.floor((j+1)*span/5)-Math.floor(j*span/5)-2;let count=0;for(let i=0;i<wi;i++){let idx=((Math.floor((gy+.5)*p)*g.canvas.width)+Math.floor((xx+1.5+i)*p))*4;const rgb=data[idx]*65536+data[idx+1]*256+data[idx+2];if(rgb===0xce905d||rgb===0x6eaa9e)count++;}return [count,wi]});}""")
        for j,(filled,width) in enumerate(spans):
            part=min(20,max(0,level-j*20));assert filled==(max(1,int(width*part/20+.5)) if part else 0),(level,spans)
        label='Carga insuficiente' if level<20 else 'Última carga' if level<40 else None
        if label:sees(q,label)
        else:no_warning(q)
        dialog(q,'back')
        if label:sees(q,label)
        else:no_warning(q)
        clickpack(q,'systems')
    print('Móvil 480×255: píxeles reales de las cinco celdas y ambas advertencias contrastados en 0, 19, 20, 39, 40 y 100.',flush=True)

def field(q):
    r=q.r;r(TRACE);q.act('A');q.wait('s.ship.canNavigate');q.act('S');q.travel('P0');land(q);q.ok("s.cuerpo.kind==='planeta'&&s.cuerpo.zone==='hot'&&s.reactor.installed&&s.reactor.charge===0");veins=drill_all(q);print('24 vetas reales de ZYXYSS-269 extraídas con la broca: 120 en la mochila, 0 en el RI-01.',flush=True);on_ship(q);bag(q)
    for n in [56,64]:
        i=r(f"s.inventario.slots.findIndex(a=>a?.id==='termoxita'&&a.n==={n})");assert i>=0;clickpack(q,'slot:'+str(i))
        if n==64:
            clickpack(q,'q:half')
            for _ in range(5):clickpack(q,'dec')
            q.ok("s.pack.exact===27&&s.pack.mode==='exact'")
        clickpack(q,'send')
    q.ok("s.bodega.count('termoxita')===83&&s.inventario.count('termoxita')===37&&s.reactor.charge===0");clickpack(q,'tab:ship');sees(q,'Carga insuficiente');clickpack(q,'systems');sees(q,'Carga insuficiente');sees(q,'0 tramos de carga');q.ok("s.reactor.charge===0");q.key('Enter',55);q.ok("s.supplyModal.receipt.n===37&&s.reactor.charge===37&&!s.inventario.has('termoxita')&&s.bodega.count('termoxita')===83");sees(q,'Última carga');sees(q,'1 tramo de carga');dialog(q,'back');sees(q,'Última carga');clickpack(q,'q:all')
    while r("s.bodega.has('termoxita')"):
        i=r("s.bodega.slots.findIndex(a=>a?.id==='termoxita')");clickpack(q,'slot:'+str(i));clickpack(q,'withdraw')
    clickpack(q,'close');q.ok("s.reactor.charge===37&&s.inventario.count('termoxita')===83");r('s.saveToSlot(0)');q.act('A');q.wait("s.ship.phase==='flight'");q.p.keyboard.down('ArrowUp');q.wait('s.ship.canNavigate');q.p.keyboard.up('ArrowUp');q.tick(3);q.act('S');q.travel('S0');q.act('A');q.wait("s.yard.stage==='berth'");q.ok('s.reactor.charge===37');rec=r('s.captureState()');r('s.saveToSlot(1)');q.p.reload();r(INIT);r('g.startGame(g.saves.get(1));steps(4)');r(TRACE);q.ok("s.reactor.charge===37&&s.inventario.count('termoxita')===83&&s.ship.aboard&&s.yard");bag(q);clickpack(q,'tab:ship');sees(q,'Última carga');q.photo('45-entrada');clickpack(q,'systems');sees(q,'Última carga');q.photo('45-reserva');fuel=r('s.ship.fuel');dialog(q,'charge');q.ok("s.supplyModal.receipt.n===63&&s.supplyModal.receipt.remaining===20&&s.reactor.charge===100&&s.inventario.count('termoxita')===20");assert fuel==r('s.ship.fuel');sees(q,'5 tramos de carga');no_warning(q);q.photo('45-lleno');dialog(q,'charge');q.ok("s.supplyModal.receipt.why==='riFull'&&s.inventario.count('termoxita')===20");dialog(q,'back');no_warning(q);clickpack(q,'close');r('s.saveToSlot(2)');q.p.reload();r(INIT);r('g.startGame(g.saves.get(2));steps(4)');q.ok("s.reactor.charge===100&&s.inventario.count('termoxita')===20");q.act('A');q.wait('s.ship.canNavigate');q.act('S');q.travel('P0');q.ok("s.reactor.charge===100 && s.heatVeins.length===24 && s.heatVeins.every(v=>!s.planet.tileAt(v.tx,v.ty))");r('g.startGame(g.saves.get(0));steps(4)');q.ok("s.cuerpo.id==='P0'&&s.reactor.charge===37&&s.inventario.count('termoxita')===83");r('g.startGame()');q.ok("!s.reactor.installed&&s.reactor.charge===0&&!s.inventario.has('termoxita')");print('Recarga parcial y avisos en ambos sitios; 37 + 63 = 100, sobran 20. Ranuras de planeta y estación, recarga de página y dos viajes locales sin gasto de reserva.',flush=True);return rec

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path,help='XDC publicado 0.44.0: genera y migra el montaje de esa edición');ap.add_argument('--solo-umbrales',action='store_true',help='Sólo la prueba gráfica de seis fronteras');ap.add_argument('--shots',type=Path);ap.add_argument('--visita',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';f.with_name('webxdc.js').write_text('');unpack(a.base or a.xdc,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,None);profile(q);q.r('s.saveToSlot(1)');before=q.r('[s.yard.node,s.yard.stage,s.ship.fuel,s.workshop,s.inventario.toJSON(),s.bodega.toJSON()]');ver=unpack(a.xdc,f);q.p.goto('about:blank');q.p.goto(f.as_uri());q.r(INIT);q.r('g.startGame(g.saves.get(1));steps(5)');assert before==q.r('[s.yard.node,s.yard.stage,s.ship.fuel,s.workshop,s.inventario.toJSON(),s.bodega.toJSON()]');q.ok('s.reactor.installed&&s.reactor.charge===0');print(ver,': montaje previo conservado con 0/100.',flush=True);empty=q.r('s.captureState()')
        if a.solo_umbrales:
            q.ctx.close();b.close();b=pw.webkit.launch();q=Run(b,f,'touch',errors,None);limits(q,empty);q.ctx.close();b.close();assert not errors,errors;return
        q.shots=a.shots;rec=field(q);q.ctx.close();q=Run(b,f,'pad',errors,None);top_up(q,rec,'es');q.ctx.close();b.close();b=pw.webkit.launch();q=Run(b,f,'touch',errors,None);top_up(q,rec,'en');limits(q,empty);q.ctx.close();b.close();assert not errors,errors;print('Mando ES y WebKit táctil EN: reserva, recarga y vuelta al inventario. 0 peticiones HTTP(S), 0 excepciones JS.',flush=True)
        if a.visita:a.visita.write_text(json.dumps(rec,separators=(',',':'))+'\n')
if __name__=='__main__':main()
