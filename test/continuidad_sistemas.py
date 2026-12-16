#!/usr/bin/env python3
"""Compara los sistemas de dos XDC. Compara etiquetas compartidas, terreno, mineral, puestos y atraques. Al cruzar la 0.44 se normaliza sólo su anexo M-01."""
import argparse,subprocess,tempfile,tomllib
from pathlib import Path
from zipfile import ZipFile
JS=r'''const fs=require('node:fs'),crypto=require('node:crypto'),html=fs.readFileSync(process.argv[2],'utf8'),body=html.split('var __modules = {};')[1].split('/* ---- src/main.js (arranque)')[0],m=Function('var __modules={};'+body+';return __modules')(),mod=n=>m['src/game/'+n+'.js'],P=mod('world').Planet,S=mod('ship').Ship,seedVeins=mod('supply_logic').seedVeins,placePost=mod('field_combat').placePost,{wrap,wrapDelta}=mod('util');
const hex=o=>crypto.createHash('sha256').update(o).digest('hex');const out=[];
for(let j=0;j<24;j++){let seed=j===0?123456789:j*758736+495,sys=mod('starsystem').makeSystem(seed,'normal');if(process.argv[3]==='yes'&&sys.yard.nodes['M-01']){const y=sys.yard;y.rooms=y.rooms.filter(s=>s!=='M-01');y.nodes.D0.doors=y.nodes.D0.doors.filter(s=>s.to!=='M-01');delete y.nodes['M-01'];}const strip=(k,v)=>process.argv[5]==='strip'&&k==='danger'?undefined:v;out.push([seed,'system',hex(JSON.stringify(sys,strip))]);
 for(const b of sys.bodies){const p=new P({seed:b.seed,widthTiles:b.widthTiles,type:b.type,name:b.name}),ship=new S(p,p.spawnX+96),berth=ship.berth(ship.x),ramp=wrap(berth+wrapDelta(ship.x,ship.doorFoot,p.width),p.width),post=placePost(b,p,ramp),veins=seedVeins(p,sys,b,berth,post);
 const heat=process.argv[4]==='yes'?mod('thermoxite').heatSurvey(p,b,berth,veins):[];out.push([seed,b.id,hex(JSON.stringify(heat)),hex(Buffer.from(p.tiles)),hex(JSON.stringify([p.heightMap,veins,post?.base,berth,ramp,p.spawnX,p.spawnY,p.trees]))]);}}
console.log(JSON.stringify(out));'''
def digest(xdc,d,flags):
    with ZipFile(xdc) as z:(d/'page.html').write_bytes(z.read('index.html'))
    return subprocess.check_output(['node',str(d/'mapa.cjs'),str(d/'page.html'),*flags])
def main():
    a=argparse.ArgumentParser();a.add_argument('old',type=Path);a.add_argument('new',type=Path);p=a.parse_args()
    with tempfile.TemporaryDirectory() as t:
        import json
        def minor(z):
            with ZipFile(z) as a:return int(tomllib.loads(a.read('manifest.toml').decode())['version'].split('.')[1])
        lo,hi=sorted([minor(p.old),minor(p.new)]);flags=['yes' if lo<44<=hi else 'no','yes' if lo>=43 else 'no','keep' if lo>=41 else 'strip'];d=Path(t);(d/'mapa.cjs').write_text(JS);old=json.loads(digest(p.old,d,flags));new=json.loads(digest(p.new,d,flags));assert old==new,'Diferencia en '+str(next((a[:2] for a,b in zip(old,new) if a!=b),'la cantidad de sistemas'));print(f'24 sistemas / {len(old)-24} cuerpos: órbitas, salas anteriores, terreno base, árboles, filones compartidos, sondas y rampas idénticos (se excluye sólo el anexo al cruzar 0.44).')
if __name__=='__main__':main()
