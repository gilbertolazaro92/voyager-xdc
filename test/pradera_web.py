#!/usr/bin/env python3
"""Fauna sobre el XDC sin red. Se prepara sólo el punto de observación de EVA. El tiempo, los animales, los apoyos y la herramienta son de producción."""
import argparse,json,tempfile,tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT

# Puntos de campo del generador: la preparación mueve sólo a EVA. No coloca ni árboles ni animales.
SETUP="""([seed,body,tx,offset])=>{g.state.seed=seed;g.startGame();s.cargarCuerpo(s.sistema.porId[body],false);s.player.putOnSurface((tx+.5)*16+offset);s.player.facing=1;return s.planet.biomeAt(s.player.x)==='PRAIRIE'&&s.player.onGround;}"""
ROBLE=[1541332,'P2',325,-88]       # Dos ramas en MIREON-715
VISITA=[43670554,'P2',209,-108]    # Copa y loma en NOXLER-559
COSTURA=[68160305,'P3',638,-58]    # La familia de UMBYSS-950 vive a ambos lados de x=0
PROBE="""()=>{window.mod=n=>__modules['src/game/'+n+'.js'];window.site=s.fauna.groups.reduce((a,b)=>{const dist=o=>Math.abs(mod('util').wrapDelta(s.player.x,o.site.x,s.planet.width));return dist(a)<dist(b)?a:b;});window.wx=s.clima;window.stepField=()=>{g.engine.beforeStep(1/60);s.update(1/60,g.input);g.input.endStep();g.engine.onStep();};window.to=(test,max=6500)=>{for(let i=0;i<=max;i++){if(test())return i;stepField();}throw Error('No se alcanzó '+test+' / '+JSON.stringify([wx.activo,wx.t,wx.intensidad,site.herd.map(a=>a.mode),site.birds.map(a=>[a.mode,a.perch?.u,a.rest])]));};window.dx=(a,b)=>mod('util').wrapDelta(a,b,s.planet.width);window.sig=()=>s.fauna.groups.map(q=>[q.site.seed,q.site.tx,q.herd.map(a=>a.phase),q.birds.map(b=>b.phase)]);
window.perched=()=>site.birds.every(a=>a.mode==='posada'&&a.fold>.98);window.branch=b=>{const v=b.perch;if(!v?.tree)return false;const sh=mod('land_flora').plantShape(v.tree,s.planet.biomeAt(v.tree.x));return mod('land_flora').botanicalHit(sh,dx(v.tree.x,v.x),v.y-v.tree.y);};
window.xyAnimal=a=>xy({x:dx(s.cam.x,a.x)*g.renderer.width/g.renderer.worldW,y:(a.y-17-s.cam.y)*g.renderer.height/g.renderer.worldH});return !!site;}"""

ALIGN="""()=>{s.hud.toasts.length=0;
const r=g.renderer.worldSizeAt(g.zoom);s.cam.x=mod('util').wrap(s.player.x-r.w/2,s.planet.width);s.cam.y=s.player.y-19-r.h/2;s.horizonY=null;}"""

def unpack(src,path):
    with ZipFile(src) as z:assert not z.testzip();path.write_bytes(z.read('index.html'));return tomllib.loads(z.read('manifest.toml').decode())['version']

def load(q,rec):
    q.r('v=>g.startGame(v)',rec);assert q.r(PROBE);q.r(ALIGN);q.tick(3);q.ok('site.active && site.herd.length===3 && site.birds.length===2');return q.r('sig()')

def cycle(q,sz):
    q.r('to(()=>wx.t>=3)');q.tick(1);q.ok("!wx.activo && !site.closed && site.herd.every(a=>a.mode==='pasto') && site.birds.every(b=>b.mode==='planeo')");q.photo('01-calma-'+sz)
    q.r("to(()=>site.birds.some(b=>b.mode==='descenso'))");q.ok('!wx.activo && wx.proximo-wx.t>3.96 && wx.proximo-wx.t<=4');q.tick(5);q.photo('02-anticipo-'+sz)
    q.r('to(perched,235)');q.tick(1);q.ok('site.birds.every(branch)&&!wx.activo&&!site.closed');q.photo('03-posadas-'+sz)
    q.r('to(()=>wx.activo)');q.ok('perched() && !site.closed');q.r('to(()=>site.closed,6)');q.ok('perched()');q.r('to(()=>wx.intensidad>.80)');q.tick(2);q.ok("site.herd.every(a=>a.mode==='corro') && site.herd[0].u<site.herd[2].u&&site.herd[1].u>site.herd[2].u && site.herd[1].u-site.herd[0].u<48");q.photo('04-lluvia-'+sz)
    print(sz,'calma → descenso a 4 s → dos posaderos distintos en la copa del roble → primeras gotas → familia reunida.',flush=True)

def disturb(q):
    q.p.keyboard.down('ArrowRight');q.r('to(()=>dx(site.site.x,s.player.x)>-38,240)');q.p.keyboard.up('ArrowRight');q.r('to(()=>site.herd[0].u> -21,120)');q.tick(2)
    q.ok("site.herd[0].mode==='resguardo'&&site.herd[0].u>dx(site.site.x,s.player.x)&&site.herd[0].u<site.herd[2].u");q.photo('05-cautela');q.ok('s.player.health===100&&s.player.shield===100')
    # Despegar desde terreno bajo una copa: son los controles del juego los que aproximan EVA a las alas.
    q.r("window.bird=site.birds[0];window.prev=bird.perch;s.player.putOnSurface(prev.x)");q.p.keyboard.down('ArrowUp');q.r("to(()=>bird.mode==='traslado',120)");q.p.keyboard.up('ArrowUp');q.tick(1);q.ok('bird.perch!==prev && (!bird.perch || Math.hypot(dx(prev.x,bird.perch.x),prev.y-bird.perch.y)>=25)');q.photo('06-cambio');
    q.r('s.player.putOnSurface(site.site.x-90);to(perched,260)');q.ok('site.birds.some(b=>b.perch.tree)');q.r('window.oak=site.birds.find(b=>b.perch.tree).perch.tree;s.player.putOnSurface(oak.x-12);s.player.facing=1');q.key('e');q.ok("oak.talado && s.inventario.count('wood')>0 && site.birds.every(b=>!b.perch?.tree)");q.r('s.player.putOnSurface(site.site.x-112);to(perched,340)');q.tick(1);q.ok('site.birds.every(b=>!b.perch.tree && b.y===s.planet.surfaceAt(b.x))');q.photo('07-loma')
    q.r("window.lo=site.birds[0].perch;window.block=mod('mining').tileEnPunto(s.planet,lo.x,lo.y+2);s.romperTile(block,s.player)");q.tick(1);q.ok('site.birds[0].perch!==lo && !mod("prairie_sites").perchValid(s.planet,site.site,lo)')
    print('A pie: el adulto se interpone. Con el jet: la velaria cambia de apoyo. La tala con E y la excavación real invalidan copa y suelo.',flush=True)

def pacific(q,rec):
    load(q,rec);q.key('v');q.ok("s.sia.mode==='fuego'");before=q.r('s.inventario.toJSON()');q.p.mouse.move(*q.r('xyAnimal(site.herd[0])'));q.p.mouse.down();q.tick(13);q.ok('s.field.bolts.some(a=>!a.pulse)');q.tick(95);q.p.mouse.up();q.tick(2);assert before==q.r('s.inventario.toJSON()');q.ok("site.herd.length===3&&site.birds.length===2&&!s.field.loot.length&&!s.workshop.credits&&s.player.health===100&&s.player.shield===100&&site.herd.every(a=>!a.hidden && !('hp' in a))");print('Fuego hacia la manada: tiros de EVA sin bajas, daño, chatarra ni crédito.',flush=True)

def seam(q):
    assert q.r(SETUP,COSTURA) and q.r(PROBE);q.r(ALIGN);q.tick(3);q.ok('site.active && site.site.tx===638');before=q.r('sig()');q.r('window.liveGroup=site;window.liveCalf=site.herd[2]');w=q.r('s.planet.width');q.ok(f'site.herd.some(a=>a.x<100)&&site.herd.some(a=>a.x>{w}-100) && site.birds.some(a=>a.x<100)&&site.birds.some(a=>a.x>{w}-100)');q.p.keyboard.down('ArrowRight');q.r('to(()=>s.player.x<16,260)');q.p.keyboard.up('ArrowRight');q.tick(1)
    q.ok(f"site===liveGroup&&site.herd[2]===liveCalf&&site.active&&site.close && site.herd[1].mode==='resguardo'&&site.herd[1].u>site.herd[2].u&&site.herd[1].u<dx(site.site.x,s.player.x) && site.birds.every(a=>Math.abs(dx(a.x,site.site.x))<=85)");q.p.keyboard.down('ArrowLeft');q.r('to(()=>s.player.x>s.planet.width-8,160)');q.p.keyboard.up('ArrowLeft');q.tick(1);assert q.r('sig()')==before;print('UMBYSS-950: EVA cruza la costura en las dos direcciones sin perder la familia ni duplicar las velarias.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);ap.add_argument('--visit',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';(f.parent/'webxdc.js').write_text('/* offline */');first=unpack(a.base or a.xdc,f);b=pw.chromium.launch();q=Run(b,f,'keys',errors,a.shots);assert q.r(SETUP,VISITA);q.r('s.saveToSlot(0)');visit={k:v for k,v in q.r('g.saves.get(0)').items() if k not in ('ts','time','date','thumb')};assert q.r(SETUP,ROBLE);q.r('s.saveToSlot(1)');record=q.r('g.saves.get(1)');assert record['version']==first;short={k:v for k,v in record.items() if k not in ('ts','time','date','thumb')};ver=unpack(a.xdc,f);q.p.goto('about:blank');q.p.goto(f.as_uri());q.r(INIT);assert q.r('g.version')==ver and q.r('g.saves.get(1)')==record
        if int(ver.split('.')[1])>=42:
            # El roble de nacimiento ya no es el destino de toda la población.
            from velarias_web import route,rain
            rain(q);route(q,True);q.r("window.testcol=Math.floor(s.player.x/16);window.testrow=s.planet.heightMap[testcol]+1;window.bl=mod('mining').tileEnPunto(s.planet,(testcol+.5)*16,(testrow+.5)*16)");q.ok('s.romperTile(bl,s.player)');hole=q.r('[bl.tx,bl.ty]');q.r('s.saveToSlot(2)');changed=q.r('g.saves.get(2)');q.r('v=>g.startGame(v)',changed);q.ok(f's.planet.tileAt({hole[0]},{hole[1]})===0');assert q.r('g.saves.get(1)')==record
            q.ctx.close();b.close();b=pw.webkit.launch();q=Run(b,f,'touch',errors,a.shots);rain(q);q.ctx.close();b.close();assert not errors,errors;print(first,'→',ver,'ranura, excavación y lluvia; las aves ya no están ligadas al roble del claro.');return
        initial=load(q,record);cycle(q,'es');disturb(q);q.r('s.saveToSlot(2)');changed=q.r('g.saves.get(2)');assert 'fauna' not in changed and all('fauna' not in q for q in changed['progreso'].values());block=q.r('[block.tx,block.ty]');q.p.reload();q.r(INIT);assert load(q,changed)==initial;q.ok(f's.planet.tileAt({block[0]},{block[1]})===0 && s.planet.trees.some(t=>t.talado)');q.r("window.home=s.cuerpo;s.progreso=s.todoElProgreso();s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind==='luna'),true)");q.ok('s.fauna===null');q.r('s.progreso=s.todoElProgreso();s.cargarCuerpo(home,true)');assert q.r('sig()')==initial;q.r('s.cargarCuerpo(s.sistema.yard,true)');q.ok('s.yard&&s.fauna===null');pacific(q,record);seam(q);assert q.r('g.saves.get(1)')==record;print(first,'→',ver,'sin tocar ranura original. Tala y suelo persisten; mismo territorio al cargar y al volver del viaje.',flush=True);q.ctx.close();b.close()
        b=pw.webkit.launch();q=Run(b,f,'touch',errors,a.shots);q.r("g.i18n.setLanguage('en');g.setZoom(.75)");load(q,short);cycle(q,'movil-en');q.r("to(()=>!wx.activo,5200);to(()=>site.birds.some(b=>b.mode==='planeo')&&site.birds.some(b=>b.mode==='posada'),420)");q.ok("site.herd.every(a=>a.mode==='corro')");q.r("to(()=>site.herd.every(a=>a.mode==='pasto')&&site.birds.every(b=>b.mode==='planeo'&&b.fold===0)&&site.herd[1].u-site.herd[0].u>60,560)");q.tick(1);q.photo('08-escampa');q.ok('!g.saves.hasAny()');q.ctx.close();print('WebKit',b.version,'667 × 297, ES/EN entre las dos pruebas, vuelo después del chaparrón. Sin HTTP(S) ni errores JS.',flush=True);b.close();assert not errors,errors
        if a.visit:a.visit.write_text(json.dumps({'body':'NOXLER-559','site':VISITA[2],'save':visit},ensure_ascii=False,separators=(',',':')))
if __name__=='__main__':main()
