#!/usr/bin/env python3
"""Compara el primer contacto de dos XDC con las mismas ranuras offline. Prepara EVA en suelo natural; no fuerza el estado, el disparo ni el daño de ningún robot."""
import argparse,json,tempfile,tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT

FIND=r'''kind=>{const mod=n=>__modules['src/game/'+n+'.js'],{wrapDelta,wrap}=mod('util'),{firstWall}=mod('field_combat'),{occupied}=mod('actor_terrain');
for(const seed of [123456789,93107,34567,872536,104,2798]){
 g.state.seed=seed;g.startGame();
 for(const b of s.sistema.bodies.filter(b=>b.danger===2)){
  s.cargarCuerpo(b,false);const p=s.planet,e=s.player;
  for(const a of s.field.robots.filter(v=>v.kind===kind&&v.zone==='surface')){
   // El sujeto queda a la derecha del jugador, en el anillo nuevo y fuera de otros encuentros.
   for(let dist=(kind==='wheel'?207:188);dist<=(kind==='wheel'?215:195);dist+=2){
    const x=wrap(a.x-dist,p.width);e.putOnSurface(x);const h=e.y-e.h*.49,dx=wrapDelta(a.x,x,p.width),distance=Math.hypot(dx,h-a.y);
    if(distance<185||distance>(kind==='wheel'?220:200)||occupied(p,x,e.y,e.w,e.h)||s.field.refuge(x,e.y))continue;
    if(firstWall(p,a.x,a.y,dx,h-a.y)!==Infinity||firstWall(p,a.x-4,a.y-10,dx+4,h-a.y+10)!==Infinity)continue;
    if(s.post&&!s.post.sleeping&&s.post.inside(e))continue;
    if(s.field.robots.some(o=>o!==a&&o.zone==='surface'&&Math.hypot(wrapDelta(o.x,x,p.width),h-o.y)<244))continue;
    e.facing=1;return {id:a.id,body:b.name,seed,distance};
   }
  }
 }
}throw Error('No hay un tramo natural para '+kind)}'''

def unpack(source,f):
    with ZipFile(source) as z:
        assert not z.testzip();f.write_bytes(z.read('index.html'));return tomllib.loads(z.read('manifest.toml').decode())['version']

def restore(q,point):
    q.r('o=>{g.startGame(o.save);s.hud.toasts.length=0;window.u=s.field.robots.find(a=>a.id===o.id);}',point)

def check_clock(q,k,point):
    restore(q,point);q.ok("u.state==='patrulla' && u.hp===15");q.tick(1);q.ok("u.state==='aviso' && u.wind===1");q.tick(59);q.ok("u.state==='aviso' && u.wind>0 && !s.field.bolts.length && !u.beam");q.photo(k+'-aviso-'+q.mode);q.tick(1)
    if k=='rueda':q.ok('u.beam>0 && s.player.shield===82');q.photo('rueda-disparo-'+q.mode)
    else:q.ok('s.field.bolts.some(b=>b.owner===u && b.pulse)');q.wait('s.player.shield < 100');q.ok('s.player.shield===82');
    print(q.mode,k,': primer paso → aviso; 59 pasos sin disparar; a los 60, disparo de 18.',flush=True)

def edges(q,point):
    # Zoom en el penúltimo paso, sin cambiar la posición de ningún actor. Se espera
    # la nueva alerta, no una cantidad arbitraria de fotogramas de cámara.
    q.r('g.setZoom(.75)');q.tick(2);restore(q,point);q.tick(1);q.ok('u.wind===1');q.tick(59)
    q.r('g.setZoom(1.8)');q.tick(1);q.ok("u.state==='patrulla' && u.wind===0 && !u.beam && s.player.shield===100");q.tick(6);q.ok("u.state==='patrulla' && !u.beam")
    q.r('g.setZoom(.75)');q.r("()=>{for(let i=0;i<180 && u.state!=='aviso';i++)steps(1)}");q.ok("u.state==='aviso' && u.wind===1")
    q.tick(59);q.ok('!u.beam && s.player.shield===100');q.tick(1);q.ok('u.beam>0 && s.player.shield===82');print(q.mode,'zoom y borde: cancelación antes del disparo; 60 pasos completos al volver a ver el R-1.',flush=True)
    # Encuadre anterior: el pivote está EXACTAMENTE en la última columna. El seguimiento
    # de EVA lo ocultará en este paso. El combate debe usar el encuadre resultante, no ése.
    restore(q,point);q.tick(1);q.ok('u.wind===1');q.tick(59)
    q.r("""()=>{g.setZoom(1.6);const {w,h}=g.renderer.worldSizeAt(s.escalaMundo()),{wrap}=__modules['src/game/util.js'];
        s.cam.x=wrap(u.x+4*u.facing-(w-1),s.planet.width);s.cam.y=u.y-10-h/2;}""");q.tick(1)
    q.ok("Math.round(__modules['src/game/util.js'].wrapDelta(s.cam.x,u.x,s.planet.width))+4*u.facing>=g.renderer.worldW && u.state==='patrulla' && !u.beam && s.player.shield===100")
    print(q.mode,'cámara en movimiento: último píxel visible → emisor fuera en el paso de disparo. Sin haz.',flush=True)

def rotate(q,point):
    q.r('g.setZoom(.75)');restore(q,point);q.tick(1);q.ok('u.wind===1');q.tick(59)
    q.p.set_viewport_size({'width':297,'height':667});q.tick(3);q.ok("!g.worldVisible && getComputedStyle(document.querySelector('#rotate')).display!=='none' && u.state==='patrulla' && !u.beam && s.player.shield===100");q.tick(90);q.ok("u.state==='patrulla' && s.player.shield===100")
    # El R-1 sigue patrullando a oscuras y puede haber salido de los 14 bloques.
    # Esperar también a que regrese a distancia de contacto, no sólo a que gire el móvil.
    q.p.set_viewport_size({'width':667,'height':297});q.r("()=>{for(let i=0;i<720 && u.state!=='aviso';i++)steps(1)}");q.ok('g.worldVisible && u.wind===1');q.tick(59);q.ok('!u.beam && s.player.shield===100');q.tick(1);q.ok('u.beam>0 && s.player.shield===82');print('Móvil vertical: la cortina cancela el aviso; al girar de vuelta hay un segundo entero.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);ap.add_argument('--states',type=Path);a=ap.parse_args();errors=[];points={}
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';(f.parent/'webxdc.js').write_text('/* Entorno local de ensayo */');v=unpack(a.base or a.xdc,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots)
        for idx,(k,kind) in enumerate([('rueda','wheel'),('dron','drone')]):
            obj=q.r(FIND,kind);q.key('v');q.ok("s.sia.mode==='fuego'");q.r('i=>s.saveToSlot(i)',idx);save=q.r('i=>g.saves.get(i)',idx);assert save['version']==v;obj['save']={key:val for key,val in save.items() if key not in ('thumb','date','time','ts')};points[k]=obj
            if a.base:
                restore(q,obj);q.tick(1);q.ok("u.state==='patrulla'");print(v,k,'a',round(obj['distance']/16,2),'bloques: sin alerta al primer paso.',flush=True)
        original=q.r('[0,1,2].map(i=>g.saves.get(i))');nv=unpack(a.xdc,f);q.p.goto('about:blank');q.p.goto(f.as_uri());q.r(INIT);assert q.r('g.version')==nv and q.r('[0,1,2].map(i=>g.saves.get(i))')==original
        for i,k in enumerate(['rueda','dron']):
            assert q.r('i=>g.saves.get(i).progreso',i)==points[k]['save']['progreso'];check_clock(q,k,dict(points[k],save=q.r('i=>g.saves.get(i)',i)))
        edges(q,points['rueda']);assert q.r('[0,1,2].map(i=>g.saves.get(i))')==original;q.ctx.close();print('Chromium',b.version,flush=True);b.close()
        b=pw.webkit.launch();q=Run(b,f,'touch',errors,a.shots);q.ok('innerWidth===667 && innerHeight===297');q.r("g.i18n.setLanguage('en');g.setZoom(.75)");q.tick(2);check_clock(q,'rueda',points['rueda']);check_clock(q,'dron',points['dron']);edges(q,points['rueda']);rotate(q,points['rueda']);q.ok('!g.saves.hasAny()');q.ctx.close();print('WebKit',b.version,'667 × 297.',flush=True);b.close();assert not errors,errors
        if a.states:a.states.write_text(json.dumps(points,ensure_ascii=False,separators=(',',':')))
        print('Los puntos proceden del juego. Sin escritura al probar las visitas, HTTP(S) ni excepciones JS.',flush=True)
if __name__=='__main__':main()
