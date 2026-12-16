#!/usr/bin/env python3
"""Juego normal en la raíz; cuaderno de campo en /guia.html. Sirve sólo archivos de entrega en un directorio temporal."""
import argparse,functools,html,shutil,tempfile,tomllib
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from zipfile import ZipFile
from juego_portatil import export
ROOT=Path(__file__).resolve().parents[1]

def materials(xdc,d):
    with ZipFile(xdc) as z:
        m=tomllib.loads(z.read('manifest.toml').decode());v=m['version'];assert v.startswith('0.53.');(d/'icon.png').write_bytes(z.read('icon.png'))
    export(xdc,d/'index.html');shutil.copyfile(xdc,d/f'voyager-{v}.xdc');shutil.copyfile(d/'index.html',d/'juego.html')
    for key in ('orilla','desague'):shutil.copyfile(ROOT/'test/fixtures/capturas/agua'/f'{key}.png',d/f'{key}.png')
    if v!='0.53.0':
        from guia_caudal import publish,chapter_ice
        publish(ROOT,d,m);
        if v not in ('0.53.0','0.53.1'):chapter_ice(ROOT,d,v)
        if (ROOT/'test/fixtures/capturas/partidas/06-jugar-touch.png').is_file():
            from guia_partidas import publish_saves
            publish_saves(ROOT,d,v)
        if tuple(map(int,v.split("."))) >= (0,53,6) and (ROOT/"test/fixtures/capturas/inmersion/vadeo.png").is_file():
            from guia_inmersion import publish_dive
            publish_dive(ROOT,d,v)
        if tuple(map(int,v.split("."))) >= (0,53,8) and (ROOT/"test/fixtures/capturas/quemadura/bota.png").is_file():
            from guia_quemadura import publish_scorch
            publish_scorch(ROOT,d,v)
        return v
    title=html.escape(m['name']);(d/'guia.html').write_text(f'''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cuaderno de agua · Voyager</title><style>:root{{color-scheme:dark;--line:#385657}}*{{box-sizing:border-box}}body{{margin:0;background:#102527;color:#e5f1e8;font:17px/1.5 system-ui,sans-serif}}main{{width:min(64rem,100%);margin:auto;padding:clamp(1rem,4vw,3rem)}}header,footer{{border-block:1px solid var(--line);padding:12px 0;display:flex;gap:1rem;justify-content:space-between;flex-wrap:wrap}}small,header,footer,figcaption{{font:600 .78rem/1.5 ui-monospace,monospace;color:#b2d6ca}}h1{{font:normal clamp(2.6rem,7vw,5.3rem)/1.02 Georgia,serif;letter-spacing:-.045em;margin:.4em 0;color:#eaf3dc;max-width:15ch}}h2{{font:normal 1.7rem/1.12 Georgia,serif;margin-top:1.4em}}nav{{display:flex;gap:.75rem;flex-wrap:wrap;margin-block:1.4rem}}a{{color:#bbf3dd}}nav a{{border:1px solid #90baaa;padding:.5rem .9rem;border-radius:3px;text-decoration:none}}nav a:first-child{{color:#0f292a;background:#b4ddc8}}figure{{margin:1.4rem 0}}img{{display:block;width:100%;height:auto;image-rendering:pixelated;border:1px solid var(--line)}}figcaption{{padding-top:.45rem}}code{{color:#e9d6a4}}p{{max-width:65ch}}</style><main><header><span>VOYAGER / CUADERNO DE CAMPO</span><span>EXPEDICIÓN {v}</span></header><p><small>01 / AGUA · ORBEDA-911</small></p><h1>Una canción de hielo y fuego</h1><p>Abre una salida en una laguna. El agua que cae por el hueco es la misma que falta en la orilla. Una partida guardada en mitad del derrame continúa desde ese instante.</p><nav><a href="/">Jugar la versión normal →</a><a download href="voyager-{v}.xdc">Descargar XDC ↓</a></nav><h2>La laguna del bosque</h2><p>En <b>Cargar partida → Rumbo</b>, escribe <code>V1-3X-G00</code>. Desde la rampa de la Alondra, camina unos <b>11 bloques hacia la izquierda</b>. En esta expedición nueva no se sustituye ninguna ranura. Para conservarla, guárdala tú en un espacio libre.</p><figure><img src="orilla.png" alt="EVA alcanza una laguna del bosque templado de ORBEDA-911"><figcaption>01 / Orilla este · captura del juego normal</figcaption></figure><p>Apunta la broca al <b>bloque de tierra debajo del agua</b>, no al reflejo. Mantén hasta que ceda y suelta para no picar otro. Si ensanchas la salida, el agua se reparte en el nuevo hueco. El hielo natural no se ha modificado.</p><figure><img loading="lazy" src="desague.png" alt="El agua baja desde la izquierda hacia el hueco recién excavado a la derecha"><figcaption>02 / Desagüe · interfaz táctil del juego</figcaption></figure><footer><span>{title} · {v}</span><a href="/">Volver al juego ↑</a></footer></main></html>''',encoding='utf-8');return v

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--port',type=int,default=8133);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');args=a.parse_args()
    with tempfile.TemporaryDirectory(prefix='voyager-agua-') as td:
        d=Path(td);v=materials(args.xdc,d);print('Voyager',v,'· / juego normal · /guia.html cuaderno ·',args.port,flush=True);ThreadingHTTPServer(('0.0.0.0',args.port),functools.partial(SimpleHTTPRequestHandler,directory=td)).serve_forever()
if __name__=='__main__':main()
