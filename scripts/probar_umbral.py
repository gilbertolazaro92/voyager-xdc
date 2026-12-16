#!/usr/bin/env python3
"""Sirve sólo la edición empaquetada. / abre la portada para probar el umbral;
/juego.html respeta el estreno normal. El atajo está en el anfitrión, no en el XDC,
y no crea partidas, no marca la presentación como vista ni cambia el idioma.
"""
import argparse
import functools
import tempfile
import tomllib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
HOST="""if(location.pathname==='/')window.addEventListener('DOMContentLoaded',()=>{
 const g=globalThis.VOYAGER;if(g && g.engine.scene===g.intro)g.goToTitle();
},{once:true});"""

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--port',type=int,default=8113);ap.add_argument('--video',type=Path,help='Opcional: sirve el WebM de npm run portal en /portal.webm');opts=ap.parse_args()
    with ZipFile(opts.xdc) as z,tempfile.TemporaryDirectory() as tmp:
        assert z.testzip() is None;d=Path(tmp);ver=tomllib.loads(z.read('manifest.toml').decode())['version']
        html=z.read('index.html');(d/'index.html').write_bytes(html);(d/'juego.html').write_bytes(html);(d/'icon.png').write_bytes(z.read('icon.png'));(d/'webxdc.js').write_text(HOST,encoding='utf-8')
        if opts.video:(d/'portal.webm').write_bytes(opts.video.read_bytes())
        print(f'VOYAGER {ver} · / portada · /juego.html estreno normal · puerto {opts.port}',flush=True)
        ThreadingHTTPServer(('0.0.0.0',opts.port),functools.partial(SimpleHTTPRequestHandler,directory=tmp)).serve_forever()
if __name__=='__main__':main()
