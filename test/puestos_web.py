#!/usr/bin/env python3
"""Un kit ganado, no regalado: menú → Atlas → cinco vetas → A-01 → luna → camarote → vuelta.
En la ruta principal sólo se fija la semilla. El piloto de prueba envía entradas de teclado/ratón: ni teletransportes, ni llamadas a mine, add, found, vendKit o travel. Los modos adicionales reutilizan capturas de estado de esa partida.
"""
import argparse, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import Run, INIT, ROOT

DRIVER="""()=>{window.mod=n=>__modules['src/game/'+n+'.js'];window.diff=(x,y)=>mod('util').wrapDelta(x,y,s.planet.width);window.keyevent=(k,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:k,cancelable:true,bubbles:true}));
window.hike=(goal)=>{const a=s.player,sg=Math.sign(diff(a.x,goal)),key=sg>=0?'ArrowRight':'ArrowLeft',dist=Math.abs(diff(a.x,goal));if(dist<2)return;
keyevent(key,true);let stuck=0,last=a.x;for(let n=0;n<Math.ceil(dist*4)+900;n++){if(sg*diff(a.x,goal)<=2)break;steps(1);if(Math.abs(diff(last,a.x))<.04&&a.onGround)stuck++;else stuck=0;if(stuck>3){keyevent('ArrowUp',true);steps(28);keyevent('ArrowUp',false);stuck=0;}last=a.x;}
keyevent(key,false);until(()=>a.onGround,660);steps(47);if(Math.abs(diff(a.x,goal))>17)throw Error('Trayecto a '+goal+' terminó en '+a.x);};
window.veinPoint=q=>{let r=g.renderer;return xy({x:diff(s.cam.x,q.x)*r.width/r.worldW,y:(s.planet.surfaceAt(q.x)-s.cam.y-4)*r.height/r.worldH});};window.mrect=k=>'s.supplyModal.rects.find(q=>q.key==='+JSON.stringify(k)+')';}"""

def rect(k):return f"s.supplyModal.rects.find(q=>q.key==={json.dumps(k)})"
def setup(q):q.r(DRIVER)
def lift(q):
    q.act('B');q.wait("s.ship.phase==='ready'");q.wait('s.ship.fuel>99');q.act('A');q.wait("s.ship.phase==='flight'");q.p.keyboard.down('ArrowUp');q.wait('s.ship.canNavigate');q.p.keyboard.up('ArrowUp');q.tick(3);q.act('S');q.ok('s.mapaAbierto')
def land(q):q.act('A');q.wait("s.ship.phase==='landed'");q.act('B');q.wait('s.ship.free');q.tick(40)
def packplan(q):
    if q.mode=='touch':q.hit('g.touch.buttons.M')
    elif q.mode=='pad':q.pad(8)
    else:q.key('i')
    q.ok('s.invOpen');ix=q.r("s.inventario.slots.findIndex(q=>q?.id==='habkit')");assert ix>=0
    if q.mode=='pad':
        for _ in range(ix%4):q.pad(15)
        for _ in range(ix//4):q.pad(13)
        q.pad(2);q.pad(15);q.pad(0)
    else:q.hit(f's.invUi.huecos[{ix}]');q.hit('s.invUi.actions.deploy')
    q.ok("s.supplyModal?.kind==='plan' && !s.invOpen")
def indoor(q,goal):
    x=q.r('s.inside.x');d=goal-x;k='ArrowRight' if d>0 else 'ArrowLeft';n=round(abs(d)*.6)
    if n>0:
        if q.mode=='pad':q.r('v=>pad.axes[0]=v',1 if d>0 else -1);q.tick(n);q.r('pad.axes[0]=0')
        elif q.mode=='touch':
            q.r('''sg=>{const b=g.touch.stickBase,[x,y]=xy({x:b.x+34*sg,y:b.y});window.stickEvent=t=>g.canvas.dispatchEvent(new PointerEvent(t,{pointerType:'touch',pointerId:46,isPrimary:true,buttons:t==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));stickEvent('pointerdown')}''',1 if d>0 else -1);q.tick(n);q.r("stickEvent('pointerup')")
        else:q.key(k,n)
    q.tick(20);assert abs(q.r('s.inside.x')-goal)<5

def desktop(q,checkpoints):
    r=q.r;setup(q);r("g.state.seed=123456789;g.i18n.setLanguage('es')");q.key('Enter');q.wait('s.ship?.free');q.ok('!g.saves.hasAny() && !s.inventario.total()');start=r('s.cuerpo.id');lift(q)
    planet=r("s.sistema.bodies.find(b=>b.kind==='planeta'&&b.id!==s.cuerpo.id&&['frozen','scorched'].includes(b.type)).id");q.choose(planet);q.key('f');q.ok("!!s.survey && mod('supply_logic').oreGrade(s.sistema.porId[s.survey.id])==='ioRich'");q.photo('01-prospeccion');q.key('Escape');q.travel(planet);land(q);q.ok('s.veins.length>=5');print('  Menú → despegue → ficha de prospección → viaje y aterrizaje en '+r('s.cuerpo.name'),flush=True)
    seq=r("""()=>{const from=s.player.x,sg=s.post? -Math.sign(diff(from,s.post.base))||1:1;return s.veins.map(v=>({...v,d:mod('util').wrap((v.x-from)*sg,s.planet.width)})).sort((a,b)=>a.d-b.d).slice(0,5);}""")
    for i,v in enumerate(seq):
        q.r('q=>hike(q.x-Math.sign(diff(s.player.x,q.x))*16)',v);q.p.mouse.move(*q.r('q=>veinPoint(q)',v));q.tick(3);q.ok("s.rayo?.item==='iolite' && s.rayo.cerca");q.p.mouse.down();q.tick(22)
        if i==0:q.photo('02-veta')
        q.tick(38);q.p.mouse.up();q.tick(3);q.ok(f"s.inventario.count('iolite')==={(i+1)*4} && s.planet.tileAt({v['tx']},{v['ty']})===0");
    print('  Cinco extracciones reales: 4 + 4 + 4 + 4 + 4. Cinco huecos, sin cristal de Selene ni cargo.',flush=True);q.r('hike(s.ship.doorFoot-8)');lift(q);q.travel('S0');q.act('A');q.wait("s.yard.stage==='berth'");q.act('B');q.wait('s.yard.walk');q.door('H0');q.door('A');q.door('A-01');q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-24");q.ok("s.yard.near().to==='drum'");checkpoints['shop']=r('s.captureState()');q.act('B');q.ok("s.supplyModal?.kind==='shop'&&s.inventario.count('iolite')===20");q.photo('03-precio');q.key('Escape');q.ok("!s.supplyModal && !s.inventario.has('habkit') && s.inventario.count('iolite')===20");q.act('B');q.key('Enter',30);q.ok("!s.supplyModal && s.yard.saleTime>0 && s.inventario.count('habkit')===1 && !s.inventario.has('iolite') && s.bodega.total()===0");q.tick(34);q.photo('04-dispensador');q.tick(92);q.act('B');q.hit(rect('buy'));q.ok("s.supplyModal?.kind==='shop'&&s.inventario.count('habkit')===1");q.hit(rect('back'));q.door('A');q.door('H0');q.board_again();q.act('S');moon=r('s.sistema.seleneId');q.travel(moon);land(q);q.ok("!s.hab && s.veins.length===0 && !!s.site");print('  Compra con confirmación, animación y segunda venta rechazada. Rampa, Atlas y luna Selene.',flush=True)
    # A la derecha de la nave el plano queda sobre ésta al mirar atrás; aquí no puede fundarse nada.
    q.r('hike(s.ship.doorFoot+18)');packplan(q);q.ok("!!s.supplyModal.plan.why");q.hit(rect('build'));q.ok("!s.hab && s.inventario.count('habkit')===1");q.hit(rect('back'));q.ok("!s.hab && !s.supplyModal && s.inventario.count('habkit')===1")
    # Las lecturas del arnés sólo seleccionan un sitio real. La colocación y sus cuatro patas se validan en el juego.
    spot=r("""()=>{for(let d=190;d<s.planet.width/2;d+=8){const x=s.ship.x+d,k=mod('habitat').footprint(s,x+93);if(!k.why&&Math.max(...k.feet)-Math.min(...k.feet)<=16)return x;}throw Error('Sin replanteo');}""");r('u=>hike(u)',spot);checkpoints['land']=r('s.captureState()');packplan(q);q.ok('!s.supplyModal.plan.why');q.photo('05-replanteo');q.hit(rect('back'));q.ok("s.inventario.count('habkit')===1");packplan(q);q.hit(rect('build'));q.ok("s.hab && s.hab.t<.1 && !s.inventario.has('habkit')");q.tick(110);q.photo('06-despliegue');q.tick(145);q.photo('07-puesto');x=r('s.hab.x');r('hike(s.hab.x-56)');q.act('B');q.ok("s.inside?.room==='lock'");q.photo('08-esclusa');indoor(q,229);q.act('B');q.ok("s.inside?.room==='bunk'");indoor(q,247);checkpoints['cabin']=r('s.captureState()');q.act('B');q.ok("s.supplyModal?.kind==='name'");
    for k in 'marea sur':q.key(k if k!=' ' else 'Space')
    q.key('Enter');q.ok("s.hab.name==='MAREA SUR' && !s.supplyModal");indoor(q,193);q.photo('09-camarote');q.key('Escape');q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]");q.hit('s.slotRects[1]');q.ok("g.saves.get(1)?.habVisit.room==='bunk' && !!g.saves.get(1).thumb");saved=r("[s.inside.x,s.hab.x,s.hab.y,s.hab.feet,s.inventario.toJSON(),s.bodega.toJSON(),s.ship.fuel,s.player.jetFuel,s.player.shield,s.player.health]");q.p.reload();q.r(INIT);setup(q);q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='continue')]");q.ok("s.inside?.room==='bunk' && s.hab.name==='MAREA SUR'");assert saved==r("[s.inside.x,s.hab.x,s.hab.y,s.hab.feet,s.inventario.toJSON(),s.bodega.toJSON(),s.ship.fuel,s.player.jetFuel,s.player.shield,s.player.health]");indoor(q,36);q.act('B');indoor(q,36);q.act('B');q.ok("!s.inside && Math.abs(diff(s.hab.x-56,s.player.x))<1");r('hike(s.ship.doorFoot-7)');lift(q);q.travel(planet);q.ok('!s.hab && !s.inside');q.ok('['+','.join(f's.planet.tileAt({v["tx"]},{v["ty"]})===0' for v in seq)+'].every(Boolean)');q.act('S');q.travel(moon);q.ok(f"s.hab.x==={x}&&s.hab.name==='MAREA SUR' && !s.inside");land(q);r('hike(s.hab.x-56)');q.act('B');q.ok("s.inside?.room==='lock'");print('  Emplazamiento inválido, cancelación, montaje y entrada. Nombre, guardado en ranura 2, recarga y salida por la misma esclusa. Vuelta al planeta agotado y reentrada lunar a pie: OK.',flush=True)

def other(q,ck,lang):
    setup(q);q.r('o=>{g.startGame(o);steps(8)}',ck['shop']);q.r('l=>g.i18n.setLanguage(l)',lang);q.act('B');q.ok("s.supplyModal?.kind==='shop'");
    if q.mode=='pad':q.pad(0)
    else:q.hit(rect('buy'))
    q.ok("s.inventario.count('habkit')===1 && !s.inventario.has('iolite')");q.tick(64);q.photo('10-orbe-'+q.mode+'-'+lang);q.r('o=>{g.startGame(o);steps(42)}',ck['land']);packplan(q);q.ok('!s.supplyModal.plan.why');
    if q.mode=='pad':q.pad(1)
    else:q.hit(rect('back'))
    packplan(q)
    if q.mode=='pad':q.pad(0)
    else:q.hit(rect('build'))
    q.ok("s.hab && !s.inventario.has('habkit')");q.tick(200);q.r('o=>{g.startGame(o);steps(25)}',ck['cabin']);q.act('B');q.ok("s.supplyModal?.kind==='name'");
    if q.mode=='pad':q.pad(0);q.pad(15);q.pad(0);q.pad(12);q.pad(15);q.pad(15);q.pad(0);q.ok("s.hab.name==='AB'")
    else:
        for k in 'LUNA':q.hit(rect(k))
        q.hit(rect('save'));q.ok("s.hab.name==='LUNA'")
    indoor(q,153);q.photo('11-camarote-'+q.mode+'-'+lang);indoor(q,36);q.act('B');indoor(q,36);q.act('B');q.ok("!s.inside && Math.abs(diff(s.hab.x-56,s.player.x))<1");print('  '+q.mode+' / '+lang+': compra, mochila, cancelación, fundación, placa y salida sin teclado auxiliar.',flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');p.add_argument('--shots',type=Path);p.add_argument('--states',type=Path,help='Exporta puntos de visita reproducibles, fuera del paquete');a=p.parse_args();ck={};log=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp);path=root/'index.html';(root/'webxdc.js').write_text('/* offline */')
        with ZipFile(a.xdc) as z:assert not z.testzip();path.write_bytes(z.read('index.html'))
        for eng,modes in [('chromium',['keys','pad','touch']),('webkit',['touch'])]:
            b=getattr(pw,eng).launch();print(eng,b.version,flush=True)
            for mode in modes:
                q=Run(b,path,mode,log,a.shots)
                if mode=='keys':desktop(q,ck)
                else:other(q,ck,'en' if eng=='chromium' else 'es')
                q.ctx.close()
            b.close()
        assert not log,log
    if a.states:a.states.write_text(json.dumps(ck,separators=(',',':')))
    print('XDC sin red ni excepciones JavaScript.',flush=True)
if __name__=='__main__':main()
