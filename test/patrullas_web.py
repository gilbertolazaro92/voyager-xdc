#!/usr/bin/env python3
"""Abre el Atlas desde el suelo. Después del aterrizaje, los casos enfocados colocan EVA cerca de una patrulla generada, no ponen enemigos ni alteran su daño."""
import argparse,json,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from puestos_web import lift,land

AIM="""a=>{const r=g.renderer,p=s.planet;return xy({x:__modules['src/game/util.js'].wrapDelta(s.cam.x,a.x,p.width)*r.width/r.worldW,y:(a.y-s.cam.y)*r.height/r.worldH});}"""
NEAR="""a=>{const p=s.planet,e=s.player,wd=__modules['src/game/util.js'].wrapDelta,occ=__modules['src/game/actor_terrain.js'].occupied,wall=__modules['src/game/field_combat.js'].firstWall;
for(const dist of [78,-78,58,-58,40,-40,95,-95,25,-25,9,-9,0]){const x=__modules['src/game/util.js'].wrap(a.x+dist,p.width);for(let ty=Math.floor((a.y-56)/16);ty<=Math.ceil((a.floor+65)/16);ty++){
 const y=ty*16;if(!p.tileAt(Math.floor(x/16),ty)||occ(p,x,y,e.w,e.h)||s.field.refuge(x,y)||wall(p,a.x,a.y,wd(a.x,x,p.width),y-e.h*.5-a.y)!==Infinity)continue;
 e.x=x;e.y=e.fallStartY=y;e.vx=e.vy=0;e.onGround=true;e.facing=Math.sign(wd(x,a.x,p.width))||1;s.cam.x=__modules['src/game/util.js'].wrap(x-g.renderer.worldW*.47,p.width);s.cam.y=y-23-g.renderer.worldH*.53;steps(3);return true;
}}return false;}"""

def shoot(q,expr):
    if q.r("s.sia.mode!=='fuego'"):q.key('v')
    q.tick(3)
    for n in range(245):
        pt=q.r('('+AIM+')('+expr+')');q.p.mouse.move(*pt)
        if n==0:q.p.mouse.down()
        q.tick(2)
        if q.r('!('+expr+').hp'):break
    q.p.mouse.up();q.tick(2);q.ok('!('+expr+').hp')

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);ap.add_argument('--states',type=Path);a=ap.parse_args()
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */');
        with ZipFile(a.xdc) as z:f.write_bytes(z.read('index.html'))
        b=pw.chromium.launch();errors=[];q=Run(b,f,'keys',errors,a.shots);r=q.r
        r("g.state.seed=123456789;g.i18n.setLanguage('es')");q.key('Enter');q.wait('s.ship?.free');q.ok('s.cuerpo.danger===0&&!s.field.robots.length');lift(q)
        for level in [0,1,2]:
            dest=r(f"s.sistema.bodies.find(b=>b.kind==='planeta'&&b.danger==={level}).id");q.choose(dest);q.key('f');q.ok(f"s.survey.id==='{dest}'");q.photo('atlas-'+str(level));q.key('Escape')
        q.travel(dest);land(q);q.ok('s.cuerpo.danger===2 && s.ship.free');r("window.a=s.field.robots.find(v=>v.kind==='drone'&&v.zone==='surface');");assert r('('+NEAR+')(a)');q.wait("a.state==='aviso'");q.photo('dron-superficie');ck={'dron':r('s.captureState()')};shoot(q,'a');q.ok('a.hp===0');q.r('s.saveToSlot(1);g.startGame(g.saves.get(1));steps(2)');q.ok("s.field.robots.some(q=>q.kind==='drone'&&q.zone==='surface'&&!q.hp)");
        r("s.cargarCuerpo(s.sistema.bodies.find(b=>b.danger===1),false);window.cue=s.field.robots.find(v=>v.kind==='drone'&&v.zone==='cave');");assert r('('+NEAR+')(cue)');q.ok('s.player.y>s.planet.surfaceAt(s.player.x) && s.field.robots.every(q=>q.zone===\'cave\'||(q.zone===\'surface\'&&q.id===__modules[\'src/game/meadow_watch.js\']?.watchPlan(s.cuerpo)?.id))');q.wait("cue.state==='aviso'");q.photo('dron-cueva');ck['cueva']=r('s.captureState()');shoot(q,'cue');
        if a.states:a.states.write_text(json.dumps(ck,separators=(',',':')))
        q.ctx.close();b.close();assert not errors,errors;print('XDC sin red: tres fichas, aterrizaje de alto riesgo, disparos con el puntero en superficie y en galería, guardar y recargar sin revivir la patrulla. Sin excepciones JavaScript.')
if __name__=='__main__':main()
