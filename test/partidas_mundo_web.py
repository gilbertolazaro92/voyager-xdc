#!/usr/bin/env python3
"""Un archivo exportado restaura un derrame de lava y una caída sobre hielo incluso en un segundo perfil vacío."""
import argparse,tempfile
from edition_order import edition_order
from pathlib import Path
from zipfile import ZipFile
import tomllib
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from agua_web import raw
from partidas_web import play,press,settle
TRACE="""([k,n])=>{const a=[];for(let i=0;i<n;i++){steps(1);const p=s.planet,t=s.player;a.push([t.x,t.y,t.vy,t.health,t.onGround,p[k].snapshot(),p.sheet?.snapshot()||null]);}return a;}"""
def main():
    a=argparse.ArgumentParser();a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,required=True);v=a.parse_args();errors=[]
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        f=Path(d)/'index.html';f.with_name('webxdc.js').touch();prior=raw(v.base);new=raw(v.xdc)
        with ZipFile(v.base) as z: prev=edition_order(tomllib.loads(z.read("manifest.toml").decode())["version"])
        for eng,mode in [(pw.chromium,'keys'),(pw.webkit,'touch')]:
            b=eng.launch();f.write_bytes(prior);q=Run(b,f,mode,errors,None,stable_origin=True);r=q.r;r('g.state.seed=74;g.startGame();steps(9);s.planet.mine(381,158);steps(15);s.saveToSlot(0)');q.ok('s.planet.lava.snapshot().mass===1168 && s.planet.lava.active.size>0');lava=r(TRACE,['lava',360]);r("g.state.seed=105;g.startGame();steps(4);const t=s.player;t.x=135.5*16;t.y=163*16-96;t.onGround=false;t.vx=t.vy=0;t.fallStartY=t.y;steps(17);s.saveToSlot(1)");ice=r(TRACE,['water',300]);assert ice[-1][4] and len(ice[-1][6]['c'])==3
            base_key,original=r("[g.saves.key,localStorage.getItem(g.saves.key)]");f.write_bytes(new);q.p.reload();r(INIT);text=r('g.saves.exportFile([0,1])');newtrace=[]
            for j,(k,tr) in enumerate([('lava',lava),('water',ice)]):
                # La ralentización dentro del agua y el nuevo ritmo de lava cambian la traza anterior por diseño.
                r('g.goToTitle();steps(3)');play(q,'load');q.hit(f'g.title.slotRects[{j}]');press(q,'accept');settle(q);local=r(TRACE,[k,len(tr)]);assert [q.r('s.inventario.total()'),local[0][5]['mass']]==[0,1168 if k=='lava' else 224];assert [v[4] for v in local[:3]]==[v[4] for v in tr[:3]]
                if k=='water':
                    assert local[-1][4] and len(local[-1][6]['c'])==3
                    if prev>=(0,53,6):assert local==tr,'la caída sin órdenes y el flujo del agua ya deben coincidir con la 0.53.6'
                else:
                    assert all(frame[5]['mass']==1168 for frame in local)
                    if prev>=(0,53,7):assert local==tr,'la 0.53.8 no cambia el caudal ni el daño de la 0.53.7'
                newtrace.append(local)
            assert r("k=>localStorage.getItem(k)",base_key)==original;lava,ice=newtrace;q.ctx.close();b.close();b=eng.launch();q=Run(b,f,mode,errors,None,stable_origin=True);r=q.r;q.ok('!g.saves.hasAny()');r('txt=>g.saves.importFile(txt)',text)
            for j,(k,tr) in enumerate([('lava',lava),('water',ice)]):
                r('g.goToTitle();steps(3)');play(q,'load');q.hit('g.title.slotButtons.keys.imported');q.hit(f'g.title.slotRects[{j}]');press(q,'accept');settle(q);got=r(TRACE,[k,len(tr)]);assert tr==got,(mode,k,next((i for i,(x,y) in enumerate(zip(tr,got)) if x!=y),None));q.ok('!g.saves.get(0)&&!g.saves.get(1)&&!g.saves.get(2)')
            q.ctx.close();b.close();print(mode,'· traslado a otro perfil: 360 pasos de lava (1.168 unidades) y 300 de caída sobre hielo (224 unidades) idénticos. Ninguna ranura local creada.',flush=True)
    assert not errors,errors
if __name__=='__main__':main()
