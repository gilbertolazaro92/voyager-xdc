#!/usr/bin/env python3
"""Un punto de entrada al AC-01 dentro del juego completo. No toca las ranuras del anfitrión."""
import argparse
import json
import tomllib
from pathlib import Path
from zipfile import ZipFile
from probar_manada import ROOT, PROFILE

# Se abre un panel que ya existe; no se fuerza la transformación ni se crea un enemigo para la muestra.
START = '''<script>(()=>{
 if(!window.fieldVisitIsolated)return;
 const g=VOYAGER;
 function abrir(){
   if(!g.worldVisible){requestAnimationFrame(abrir);return;}
   g.startGame(__GUARDADO__);
   const s=g.play;
   __PANEL__
   s.hud.toasts.length=0;
   g.engine.accumulator=0;g.engine.previousTime=0;
   g.canvas.focus({preventScroll:true});
 }
 abrir();
})();</script>'''
SIM = '''if(s.yard?.near()?.to!=='magazine')throw Error('M-02 no está al alcance.');
   s.supplyModal={kind:'armory',rects:[],focus:0};
   if(!__modules['src/game/flight_scene.js'].startSim(s))throw Error('No se pudo iniciar la práctica.');'''


def export(xdc, dest, visita='m02'):
    assert visita in ('m02', 'ruta')
    with ZipFile(xdc) as z:
        raw = z.read('index.html').decode()
        assert tomllib.loads(z.read('manifest.toml').decode())['version'] in ('0.52.8', '0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8')
    name = 'armeria' if visita == 'm02' else 'contacto'
    fixture = json.loads((ROOT / 'test/fixtures/alcaudon' / (name+'.json')).read_text())
    data = json.dumps(fixture, separators=(',', ':'), ensure_ascii=True).replace('<', '\\u003c')
    bridge = '<script src="webxdc.js"></script>'
    assert all(raw.count(m) == 1 for m in (bridge, '<head>', '</title>', '</body>'))
    boot = START.replace('__GUARDADO__', data).replace('__PANEL__', SIM if visita == 'm02' else '')
    title = ' · Alondra afilada / ' + ('M-02' if visita == 'm02' else 'Contacto en ruta')
    raw = (raw.replace('<head>', '<head>'+PROFILE, 1)
           .replace(bridge, '<!-- Visita local, sin puente de chat. -->', 1)
           .replace('</title>', title+'</title>', 1)
           .replace('</body>', boot+'</body>', 1))
    dest.write_text(raw, encoding='utf-8')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('dest', type=Path)
    ap.add_argument('--xdc', type=Path, default=ROOT / 'voyager.xdc')
    ap.add_argument('--visita', choices=('m02','ruta'), default='m02')
    args = ap.parse_args()
    export(args.xdc, args.dest, args.visita)
