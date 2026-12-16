#!/usr/bin/env python3
"""Compara mundos SIN editar entre dos XDC. Ningún constructor de arte participa en la firma."""
import argparse,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

SIGNATURE='''async()=>{
 const {Planet}=__modules['src/game/world.js'],{makeSystem}=__modules['src/game/starsystem.js'];
 const seeds=[1,41,83,173,771,123456789,918273645,0xfeedbeef];let out=[],trees=0,plants=0,moons=0;
 async function sum(a){const digest=await crypto.subtle.digest('SHA-256',a);return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')};
 for(const seed of seeds){const sys=makeSystem(seed);for(const b of sys.bodies){const p=new Planet({seed:b.seed,widthTiles:b.widthTiles,type:b.type,name:b.name});
  const json=JSON.stringify([b.id,b.parent,b.name,b.type,b.seed,b.dist,p.spawnTileX,p.spawnX,p.spawnY,p.biomeMap,p.bandMap,Array.from(p.heightMap),p.trees,p.plants]);out.push([seed,b.id,await sum(p.tiles),await sum(new TextEncoder().encode(json))]);trees+=p.trees.length;plants+=p.plants.length;moons+=Number(b.kind==='luna');}}
 return {out,trees,plants,moons};}'''

def main():
    args=argparse.ArgumentParser(description=__doc__);args.add_argument('xdc',nargs=2,type=Path);files=args.parse_args().xdc
    with sync_playwright() as pw,tempfile.TemporaryDirectory() as d:
        root=Path(d);(root/'webxdc.js').write_text('/* sin puente */');browser=pw.chromium.launch();ctx=browser.new_context(offline=True);ctx.add_init_script('window.requestAnimationFrame=()=>0');r=[]
        for file in files:
            with ZipFile(file) as z:(root/'index.html').write_bytes(z.read('index.html'))
            pg=ctx.new_page();pg.goto((root/'index.html').as_uri());r.append(pg.evaluate(SIGNATURE));pg.close()
        assert r[0]==r[1], 'Cambió el generador de mundos, vegetación o mineral';a=r[1];print(f"8 sistemas / {len(a['out'])} cuerpos ({a['moons']} lunas), {a['trees']} árboles y {a['plants']} matas. IDs, geometría, materiales, biomas por columna, puntos de llegada y flora coinciden con el Atlas.");browser.close()
if __name__=='__main__':main()
