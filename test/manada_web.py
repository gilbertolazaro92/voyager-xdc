#!/usr/bin/env python3
"""Dos ranuras antiguas sobre el XDC sin red. No se coloca, asusta, mata ni anima
ningún animal o robot desde el arnés. Las entradas y la simulación son las del juego.
"""
import argparse
import json
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from pradera_web import PROBE, ALIGN, unpack
from patrullas_web import shoot, NEAR


def load(q, point):
    q.r('o=>{g.startGame(o);g.setZoom(Math.min(1,g.renderer.width/465));}', point['save'])
    assert q.r(PROBE)
    q.r(ALIGN)
    q.tick(2)
    q.ok(f"site.active && site.site.tx==={point['tx']} && site.herd.length===3 && site.birds.length===2")


def pasture(q, point):
    load(q, point)
    q.ok("s.cuerpo.id===s.sistema.inicio && s.cuerpo.danger===0 && !s.field.robots.length")
    q.r("window.plants0=JSON.stringify(s.planet.plants);window.pack0=JSON.stringify(s.inventario.toJSON());window.calf=site.herd[2]")
    q.r("to(()=>site.herd.every(a=>a.task==='comer'&&a.feed>.85),110)")
    q.tick(1)
    q.photo('01-pasto')
    q.r('window.rest=calf.u;window.gait0=calf.gait;to(()=>calf.bite>.82,55);to(()=>calf.bite<.18,55)')
    q.ok('calf.u===rest&&calf.gait===gait0')
    q.r("to(()=>Math.abs(calf.u-rest)>15&&calf.task==='andar',250)")
    q.tick(1);q.photo('02-camino')
    q.r("to(()=>calf.task==='comer'&&Math.abs(calf.u-rest)>28,380)")
    q.ok('plants0===JSON.stringify(s.planet.plants)&&pack0===JSON.stringify(s.inventario.toJSON())')
    q.p.keyboard.down('ArrowRight')
    q.r('to(()=>site.close,210)')
    q.p.keyboard.up('ArrowRight')
    q.r("to(()=>site.herd[0].mode==='resguardo'&&site.herd[0].u>dx(site.site.x,s.player.x)+2&&site.herd[0].u<calf.u,180)")
    q.tick(1);q.photo('03-cria')
    q.p.keyboard.down('ArrowUp');q.r("to(()=>site.pasture.reason==='jet',32)");q.p.keyboard.up('ArrowUp')
    q.r("to(()=>site.herd.every(a=>a.mode==='huida'),60)")
    q.r("to(()=>site.pasture.fear===0,240)")
    load(q,point)
    q.key('v');q.ok("s.sia.mode==='fuego'")
    q.p.mouse.move(*q.r('xyAnimal(site.herd[0])'));q.p.mouse.down();q.tick(3);q.p.mouse.up()
    q.ok("site.pasture.reason==='disparo'&&s.field.bolts.some(b=>!b.pulse)")
    q.r("to(()=>site.herd.every(a=>a.mode==='huida'),60)")
    q.tick(78);q.ok("site.herd.every(a=>!('hp' in a)) && !s.field.loot.length && s.player.health===100")
    print('NOXLER: bocado con pies quietos, paseo a otro pasto, segundo bocado sin consumir plantas; aproximación, adulto delante de la cría, retirada por jet y tiro real sin dañar fauna.', flush=True)


def atlas(q,point,lang):
    q.r("([seed,l])=>{g.i18n.setLanguage(l);g.state.seed=seed;g.startGame();s.ship.arrive(s.player);steps(5);window.riskKeys=[];const tr=g.i18n.t.bind(g.i18n);g.i18n.t=(k,...a)=>{if(k.startsWith('risk'))riskKeys.push(k);return tr(k,...a);};}",[point['save']['seed'],lang])
    q.act('S');q.choose(point['save']['cuerpo']);q.key('f') if q.mode=='keys' else q.hit('s.chartUi.inspect')
    q.ok("['riskMeadow','riskMaybeMeadow'].includes(riskKeys.at(-1)) && !!s.survey && !s.viaje")
    q.photo('04-atlas-'+lang)


def patrol(q,point,full):
    load(q,point)
    q.r("window.guard=s.field.robots.find(o=>o.id.includes('/pradera/'));window.calf=site.herd[2];window.home=calf.u;")
    q.ok("guard.hp===15 && guard.kind==='drone' && guard.zone==='surface' && s.cuerpo.id!==s.sistema.inicio")
    q.r("to(()=>!!site.pasture.sentinel && site.herd.every(a=>a.task==='mirar'&&a.dir===1),95)")
    q.r("to(()=>site.pasture.reason==='centinela'&&guard.state==='aviso',180)")
    q.r("to(()=>site.herd.every(a=>a.mode==='huida')&&home-calf.u>7,140)")
    q.tick(1);q.photo('05-ronda-'+q.mode)
    q.r("to(()=>s.field.bolts.some(b=>b.pulse&&b.owner===guard),200)")
    q.r("to(()=>home-calf.u>34&&site.herd[0].u<calf.u&&site.herd[1].u>calf.u,150)")
    q.ok('site.herd.every(a=>!a.hidden&&!Object.hasOwn(a,"hp"))')
    if full:
        q.r('to(()=>s.player.shield<100,220)');q.ok('s.player.health===100')
        # Para comprobar baja y recarga se mueve sólo a EVA a un suelo del propio planeta.
        assert q.r('('+NEAR+')(guard)')
        shoot(q,'guard')
        q.r("to(()=>!site.pasture.sentinel&&!site.pasture.fear,330)")
        q.ok('s.field.loot.every(o=>o.key.startsWith(guard.id))')
        q.r("s.saveToSlot(2)");slot=q.r('g.saves.get(2)');q.p.reload();q.r(INIT);q.r('o=>g.startGame(o)',slot)
        q.ok("s.field.robots.find(a=>a.id.includes('/pradera/')).hp===0 && s.fauna.groups.some(g=>g.site.tx===283&&g.herd.length===3)")
        q.r('s.ship.arrive(s.player);steps(4)');q.key('m');q.travel(q.r('s.sistema.seleneId'));q.key('m');q.travel(point['save']['cuerpo'])
        q.ok("s.field.robots.filter(a=>a.id.includes('/pradera/')).length===1&&s.field.robots.find(a=>a.id.includes('/pradera/')).hp===15")
        # Mismo puesto de ronda, pero EVA ahora observa desde su refugio de llegada.
        load(q,point);q.r('s.player.putOnSurface(s.ship.doorFoot)');q.r(ALIGN);q.tick(270)
        q.ok("s.field.refuge(s.player.x,s.player.y) && s.player.shield===100 && s.field.robots.find(a=>a.id.includes('/pradera/')).state==='patrulla' && !s.field.bolts.length")
    print(q.mode, 'HELAXI: la familia mira al dron verdadero, se retira con la cría y el pulso apunta a EVA.' + (' Baja por puntero, carga sin revivir y regreso en nave sin duplicar.' if full else ''), flush=True)


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);args=ap.parse_args();errors=[]
    if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
    points=json.loads((ROOT/'test/fixtures/pradera/pastos.json').read_text());assert all(o['save']['version']=='0.40.0' for o in points.values())
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';f.with_name('webxdc.js').write_text('/* local */');print('XDC',unpack(args.xdc,f),flush=True)
        for engine,mode,lang in [('chromium','keys','es'),('webkit','touch','en')]:
            b=getattr(pw,engine).launch();q=Run(b,f,mode,errors,args.shots);print(engine,b.version,flush=True)
            if mode=='keys':pasture(q,points['pasto'])
            atlas(q,points['ronda'],lang);patrol(q,points['ronda'],mode=='keys');q.ctx.close();b.close()
        assert not errors,errors;print('Atlas ES/EN; ambas visitas desde 0.40.0, sin tráfico HTTP(S) ni excepciones JS.',flush=True)
if __name__=='__main__':main()
