#!/usr/bin/env python3
"""El cliente normal en un solo HTML. No añade ninguna partida, módulo, enemigo o recurso de visita."""
import argparse
from pathlib import Path
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
# Si el visor niega el acceso por origen opaco, se permite una sesión efímera, no una falsa copia duradera.
# Con almacenamiento accesible se usa el almacén NATIVO, incluso si no tiene espacio para nuevos guardados.
OFFLINE='''<script>(()=>{
 try{if(window.localStorage){window.localStorage.getItem('voyager-language');return;}}catch{}
 const m=new Map();
 Object.defineProperty(window,'localStorage',{configurable:true,value:{
   get length(){return m.size},key(i){return [...m.keys()][i]??null},
   getItem(k){return m.get(String(k))??null},setItem(k,v){m.set(String(k),String(v))},
   removeItem(k){m.delete(String(k))},clear(){m.clear()}
 }});
 window.voyagerSessionOnly=true;
})();</script>'''

def export(xdc,dest):
    with ZipFile(xdc) as z:raw=z.read('index.html').decode('utf-8')
    bridge='<script src="webxdc.js"></script>';assert raw.count(bridge)==1
    dest.write_text(raw.replace(bridge,OFFLINE,1),encoding='utf-8')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('dest',type=Path);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=ap.parse_args();export(a.xdc,a.dest)
