#!/usr/bin/env python3
"""Velarias de producción sobre el juego empaquetado, sin alterar sus relojes, itinerario ni posadero."""
import argparse,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run
from pradera_web import PROBE,ALIGN,SETUP,COSTURA,ROBLE,unpack


def route(q,fixture=False):
    r=q.r;assert r(SETUP,COSTURA);assert r(PROBE);r(ALIGN);q.tick(1)
    r("window.bird=site.birds[0];window.other=site.birds[1];to(()=>bird.mode==='posada'&&bird.perch?.tree?.kind==='abeto',900);window.tr=bird.perch.tree;window.cx=tr.x")
    q.ok("bird.reason==='descanso'&&other.mode==='planeo'&&Math.abs(dx(site.site.x,bird.x))>180&&branch(bird)");r('s.player.putOnSurface(cx-10);s.hora=13;');q.key('e');q.ok('tr.talado&&bird.mode===\'traslado\'')
    # Se obtiene una semilla de la producción, sin depender de que la primera tala la suelte.
    r("()=>{for(const t of s.planet.trees){if(s.inventario.has('seeds',1))break;if(!t.talado&&Math.abs(dx(t.x,cx))>500){s.player.putOnSurface(t.x);s.chopTree(s.player,t);}}s.player.putOnSurface(cx);return true}")
    q.ok('s.plantarSemilla()');r("window.pl=s.planet.trees.find(t=>t.plantado&&t.x===cx);s.player.putOnSurface(cx-74);to(()=>pl.fase===2,3100);s.hora=13");q.ok("pl.kind==='abeto'");rec=r('s.captureState()');r('v=>g.startGame(v)',rec);assert r(PROBE);r(ALIGN);r("window.bird=site.birds[0];window.other=site.birds[1];to(()=>bird.mode==='posada'&&bird.perch?.tree?.plantado,900)");q.tick(1);q.ok('branch(bird)&&bird.perch.tree.x===cx&&bird.perch.tree.fase===2&&other.reason!==\'descanso\'');q.photo('42-abeto')
    r('window.old=bird.perch;s.player.putOnSurface(cx-9)');q.key('e');q.ok("old.tree.talado&&bird.perch!==old&&bird.mode==='traslado' && bird.fold<1")
    if fixture:
        r("window.biomesSeen=new Set();window.columns=new Set();window.lastX=bird.x;window.nCross=0;window.maxStep=0;window.tracked=bird;for(let i=0;i<51000&&columns.size<s.planet.widthTiles;i++){stepField();const d=dx(lastX,bird.x);if(Math.abs(lastX-bird.x)>s.planet.width/2)nCross++;maxStep=Math.max(maxStep,Math.abs(d));biomesSeen.add(s.planet.biomeAt(bird.x));columns.add(Math.floor(bird.x/16));lastX=bird.x;}");q.ok('nCross>=1&&maxStep<2&&columns.size===s.planet.widthTiles&&biomesSeen.size>=3&&bird===tracked&&s.fauna.flock.filter(b=>b===tracked).length===1');print('Vuelta física:',r('[...biomesSeen]'),r('columns.size'),'columnas, misma velaria',r('bird.id'),flush=True)
    return rec


def rain(q):
    assert q.r(SETUP,ROBLE);assert q.r(PROBE);q.r(ALIGN)
    q.r("window.south=site.birds[0];window.north=site.birds[1];to(()=>north.mode==='posada'&&north.perch?.tree?.kind==='cactus',1250)");q.ok("north.reason==='descanso'&&branch(north)");q.r("to(()=>south.reason==='lluvia',590)");q.ok('wx.proximo-wx.t>3.96&&wx.proximo-wx.t<=4&&!wx.activo');q.r("to(()=>south.mode==='posada',225);to(()=>wx.activo,250);to(()=>wx.intensidad>.5,200)");q.ok("south.mode==='posada'&&south.fold>.95&&site.closed");q.r("to(()=>!wx.activo,6000);to(()=>south.mode==='planeo',330)");q.ok('!south.perch');print('MIREON: descanso en un cactus seco; la otra ave busca refugio 4 s antes del chaparrón y vuelve al vuelo.',flush=True)


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);ap.add_argument('--visita',type=Path);args=ap.parse_args();errors=[]
    if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';print('XDC',unpack(args.xdc,f),flush=True);f.with_name('webxdc.js').write_text('/* sin red */');
        for eng,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            b=eng.launch();q=Run(b,f,mode,errors,args.shots if mode=='keys' else None);rec=route(q,mode=='keys');rain(q);print(eng.name,b.version,': abeto plantado, crecido, recargado y talado sin quedarle un ave suspendida.',flush=True);q.ctx.close();b.close()
            if args.visita and mode=='keys':args.visita.parent.mkdir(parents=True,exist_ok=True);args.visita.write_text(json.dumps(rec,separators=(',',':'))+'\n')
    assert not errors,errors
if __name__=='__main__':main()
