#!/usr/bin/env python3
"""Sirve una edición numerada, una visita jugable aislada y el menú sin modificar."""
import argparse,functools,html,json,shutil,tempfile,tomllib
from http.server import ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile
from probar_manada import ROOT,PROFILE,BOOT,Handler
from probar_pradera import CSS

def compatible_visit(ver,saved):
    return saved==ver or (ver in ('0.48.1','0.48.2','0.48.3','0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8') and saved=='0.48.0')

def files(xdc,d):
    with ZipFile(xdc) as z:
        assert z.testzip() is None;ver=tomllib.loads(z.read('manifest.toml').decode())['version'];game=z.read('index.html');(d/'icon.png').write_bytes(z.read('icon.png'))
    n='48' if ver in ('0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8') else ver.split('.')[1];sheet=json.loads((ROOT/f'test/fixtures/ruta/{n}-ficha.json').read_text());rec=json.loads((ROOT/f'test/fixtures/ruta/{n}.json').read_text());assert compatible_visit(ver,rec['version'])
    vname=f'voyager-{ver}.xdc';shutil.copyfile(xdc,d/vname);(d/'juego.html').write_bytes(game);(d/'webxdc.js').write_text('/* local */');shutil.copyfile(ROOT/'test/fixtures/capturas/ruta'/sheet['photo'],d/'campo.png')
    boot=BOOT.replace('g.setZoom(Math.min','if(safeSurface(g))g.setZoom(Math.min').replace('const s=g.play,r=', 'if(!safeSurface(g)){g.canvas.focus();return;}const s=g.play,r=').replace('function enter()', 'function safeSurface(game){return !!game.play.planet&&!game.play.yard;}function enter()');data=json.dumps(rec,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c');(d/'visita.html').write_bytes(game.replace(b'<head>',b'<head>'+PROFILE.encode(),1).replace(b'</body>',boot.replace('__SAVE__',data).encode()+b'</body>'))
    for lang,name in [('es','index.html'),('en','en.html')]:
        es=lang=='es';t=lambda a,b:a if es else b;title,loc,lead,link,steps=sheet[lang];esc=html.escape
        (d/name).write_text(f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="icon.png"><title>{esc(title)} · Voyager {ver}</title><style>{CSS}figure img{{aspect-ratio:16/9}}.folio{{font-size:12px;color:var(--muted)}}.rail span:last-child{{color:var(--terra)}}</style></head><body><main><header><strong class="brand">◇ VOYAGER</strong><a lang="{t('en','es')}" href="{t('en.html','./')}">{t('English','Español')}</a></header><section class="layout"><div><p class="cap">{t('Bitácora de la Alondra','Alondra field log')} / {n}</p><h1>{esc(title)}</h1><p class="lead">{esc(lead)}</p><div class="actions"><a class="primary" href="visita.html?idioma={lang}">{esc(link)} →</a><a class="secondary" href="juego.html">{t('Juego completo','Full game')}</a></div><p class="slot">{t('Visita temporal · no modifica tus ranuras.','Temporary visit · your save slots are unchanged.')}</p></div><figure><div class="rail"><span>{esc(loc)}</span><span>VT / {n}</span></div><img src="campo.png" width="960" height="540" alt="{esc(title)}"><figcaption class="caption"><b>{t('Captura del juego','In-game capture')}</b><span>ALONDRA · {ver}</span></figcaption></figure></section><details open class="guide"><summary>{t('Qué probar','Try this')}</summary><ol>{''.join('<li>'+esc(s)+'</li>' for s in steps)}</ol></details><footer><span>VOYAGER {ver} · webxdc</span><a download href="{vname}">{t('Descargar juego sin conexión','Download offline game')}</a></footer></main></body></html>''',encoding='utf-8')
    return ver

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,required=True);ap.add_argument('--port',type=int,required=True);a=ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        v=files(a.xdc,Path(tmp));print('Voyager',v,'·',a.port,flush=True);ThreadingHTTPServer(('0.0.0.0',a.port),functools.partial(Handler,directory=tmp)).serve_forever()
if __name__=='__main__':main()
