#!/usr/bin/env python3
"""Encuentros externos al XDC: se carga una partida en memoria. No hay cambios de IA, actores de ensayo ni escrituras en las ranuras."""
import argparse
import functools
import json
import shutil
import tempfile
import tomllib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CAP = ROOT / 'test/fixtures/capturas/iniciativa'
CSS = '''
:root{color-scheme:dark;--f:#f6ebd3;--a:#ffbd83;--t:#a8bdb8;--l:#3b5050}*{box-sizing:border-box}body{margin:0;background:#0f1a1d;color:var(--f);font:16px/1.45 system-ui,-apple-system,sans-serif;min-height:100vh}main{max-width:840px;margin:auto;padding:clamp(14px,4vw,42px) 20px}header,footer,.id,.open{display:flex;align-items:center;justify-content:space-between;gap:12px}header{border-bottom:1px solid var(--l);padding-bottom:12px}header strong{font:700 16px ui-monospace,monospace;letter-spacing:.14em}header strong:before{content:'◈';color:var(--a);margin-right:9px}header a,footer a{color:var(--t);text-underline-offset:3px}.kicker,.id,.open{font:600 11px/1.2 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase}.kicker{margin:24px 0 5px;color:var(--a)}h1{font-size:clamp(30px,6vw,52px);letter-spacing:-.045em;line-height:1.04;margin:0 0 10px}p{margin:0;color:var(--t)}.cards{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:23px 0 15px}article{min-width:0}.card{color:inherit;background:#182629;display:block;text-decoration:none;border:1px solid var(--l);border-radius:6px;overflow:hidden}.card:hover,.card:focus-visible{border-color:var(--a);background:#203034}.card:focus-visible,a:focus-visible{outline:2px solid var(--a);outline-offset:3px}.id{padding:10px 14px;color:#d0dfd4}.id b{color:#f3c49b;font:inherit}.card img{display:block;width:100%;height:auto;aspect-ratio:460/144;object-fit:cover;object-position:70% 50%;image-rendering:pixelated;background:#a58562}.copy{padding:12px 15px 14px}.copy h2{font-size:23px;line-height:1.12;margin:0 0 5px;letter-spacing:-.03em}.copy p{font-size:14px;min-height:1.5em}.open{color:var(--a);border-top:1px solid var(--l);margin-top:12px;padding-top:12px}.open span{font:700 16px/1 ui-monospace,monospace}.controls{font-size:14px;margin:0 0 17px}.controls b{color:var(--f)}footer{border-top:1px solid var(--l);padding-top:10px;font:12px/1.4 ui-monospace,monospace;color:var(--t);flex-wrap:wrap}.links{display:flex;gap:16px}.en{color:var(--a)}@media(max-width:500px) and (orientation:portrait){.cards{grid-template-columns:1fr;gap:10px}.card img{height:94px}.copy p{min-height:0}}@media(min-height:421px) and (max-height:690px){main{padding-top:16px;padding-bottom:10px}.kicker{margin-top:11px}h1{font-size:38px}.cards{margin:12px 0}.controls{margin-bottom:9px}.open{margin-top:7px;padding-top:7px}}@media(max-height:420px) and (orientation:landscape){.card{display:grid;grid-template-columns:clamp(62px,13vw,105px) 1fr}.card .id{grid-column:1/-1}.card img{height:84px;object-position:87% 50%}main{padding:9px 16px}header{padding-bottom:5px}header strong{font-size:12px}.kicker{margin:9px 0 2px;font-size:9px}h1{font-size:24px;margin-bottom:2px}.lead{font-size:12px}.cards{gap:10px;margin:9px 0}.id{padding:4px 9px;font-size:9px}.copy{padding:6px 9px}.copy h2{font-size:16px;margin:0}.copy p{font-size:11px;min-height:0}.open{font-size:9px;margin-top:5px;padding-top:4px}.controls{font-size:11px;margin:0 0 6px}footer{font-size:10px;padding-top:5px}}
'''

def briefing(lang, ver):
    es = lang == 'es'
    cards = []
    for key, num, label, image, name, text, button in [
        ('rueda', '01', 'TIERRA' if es else 'GROUND', 'r1', 'Monociclo R-1' if es else 'R-1 monocycle', 'La línea de puntos marca dónde disparará.' if es else 'The dotted line shows where its beam will strike.', 'Probar R-1' if es else 'Face the R-1'),
        ('dron', '02', 'AIRE' if es else 'AIR', 'dron', 'Dron de patrulla' if es else 'Patrol drone', 'El signo «!» anuncia un pulso de trayectoria fija.' if es else 'The exclamation mark signals a pulse. It won’t track you.', 'Probar dron' if es else 'Face the drone'),
    ]:
        cards.append(f'''<article><a class="card" id="{key}" href="jugar.html?encuentro={key}&amp;idioma={lang}"><div class="id"><span>{num} / {label}</span><b>ARCYSS-644</b></div><img src="detalle-{image}.png" width="460" height="144" alt=""><div class="copy"><h2>{name}</h2><p>{text}</p><div class="open">{button}<span aria-hidden="true">→</span></div></div></a></article>''')
    language = '<a href="en.html" lang="en" hreflang="en">English</a>' if es else '<a href="./" lang="es" hreflang="es">Español</a>'
    title = 'Alerta inmediata' if es else 'Immediate alert'
    lead = 'Elige una patrulla. Empiezas con Fuego equipado y el robot a tu derecha.' if es else 'Pick a patrol. You start in Fire mode with the robot to your right.'
    controls = '<b>Para esquivar:</b> Espacio o A táctil para saltar; ↑ o stick arriba para usar el jet. Mantén el clic o el dedo sobre el robot para disparar.' if es else '<b>To dodge:</b> jump with Space or the touch A button; fly with ↑ or the stick up. Hold a click or touch on the robot to fire.'
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0f1a1d"><title>{title} · VOYAGER {ver}</title><link rel="icon" href="icon.png"><style>{CSS}</style></head><body><main><header><strong>VOYAGER</strong>{language}</header><p class="kicker">{'PRUEBA DE CAMPO' if es else 'FIELD TEST'} / {ver}</p><h1>{title}</h1><p class="lead">{lead}</p><section class="cards" aria-label="{'Encuentros' if es else 'Encounters'}">{''.join(cards)}</section><p class="controls">{controls}</p><footer><span>{'No se ocupa ninguna ranura al entrar.' if es else 'Starting an encounter uses no save slot.'}</span><div class="links"><a href="juego.html">{'Menú del juego' if es else 'Game menu'}</a><a href="voyager-{ver}.xdc" download>{'Descargar XDC' if es else 'Download XDC'}</a></div></footer></main></body></html>'''

# Sólo elegir un encuentro llama a startGame. El acceso al menú normal sirve los bytes originales.
LAUNCH = '''<nav id="vueltas" hidden aria-label="Encuentros" style="position:fixed;bottom:3px;left:4px;z-index:5;font:600 12px/1.1 system-ui;background:#122226;color:#f9d4a8;border:1px solid #5b6b64;border-radius:3px"><a id="repetir" style="color:inherit;display:inline-block;padding:8px"></a><a id="elegir" style="color:inherit;display:inline-block;padding:8px"></a></nav>
<script>(()=>{const g=VOYAGER,points=__POINTS__,params=new URLSearchParams(location.search),k=params.get('encuentro'),en=params.get('idioma')==='en';
if(!Object.prototype.hasOwnProperty.call(points,k)){location.replace(en?'en.html':'./');return;}
g.i18n.language=en?'en':'es';document.documentElement.lang=g.i18n.language;
const nav=document.getElementById('vueltas'),retry=document.getElementById('repetir'),choose=document.getElementById('elegir');retry.href=location.href;retry.textContent=en?'Retry':'Repetir';choose.href=en?'en.html':'./';choose.textContent=en?'Encounters':'Encuentros';nav.setAttribute('aria-label',choose.textContent);
function controls(){const s=g.play;nav.hidden=!(g.engine.scene===s&&s.paused&&s.pauseMode==='root'&&s.slotPendiente<0);requestAnimationFrame(controls);}
function start(){if(!g.worldVisible){requestAnimationFrame(start);return;}g.setZoom(Math.min(1,g.renderer.width/516));g.startGame(points[k].save);const s=g.play,r=g.renderer.worldSizeAt(g.zoom),p=s.player;
s.cam.x=((p.x-r.w/2)%s.planet.width+s.planet.width)%s.planet.width;s.cam.y=p.y-19-r.h/2;s.hud.toasts.length=0;g.engine.accumulator=0;g.engine.previousTime=0;g.canvas.focus({preventScroll:true});controls();}start();})();</script>'''

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

def serve(xdc, points_path, port, bind):
    points = json.loads(points_path.read_text())
    assert set(points) == {'rueda','dron'}
    for key, kind in [('rueda','R/'),('dron','D/')]:
        p = points[key]; assert p['id'].startswith(kind) and p['save']['equipo']['mode'] == 'fuego'
    data = json.dumps(points, ensure_ascii=True, separators=(',',':')).replace('<','\\u003c')
    with tempfile.TemporaryDirectory(prefix='voyager-encuentros-') as d, ZipFile(xdc) as z:
        assert z.testzip() is None
        ver = tomllib.loads(z.read('manifest.toml').decode())['version']; assert ver=='0.37.1'
        root = Path(d); raw = z.read('index.html'); assert raw.count(b'</body>')==1
        (root/'juego.html').write_bytes(raw); (root/'webxdc.js').write_text('/* El juego también funciona fuera del mensajero. */')
        (root/'icon.png').write_bytes(z.read('icon.png'));shutil.copyfile(xdc,root/f'voyager-{ver}.xdc')
        (root/'jugar.html').write_bytes(raw.replace(b'</body>',(LAUNCH.replace('__POINTS__',data)+'\n</body>').encode()))
        for name in ['detalle-r1.png','detalle-dron.png']:shutil.copyfile(CAP/name,root/name)
        for lang,file in [('es','index.html'),('en','en.html')]: (root/file).write_text(briefing(lang,ver))
        server=ThreadingHTTPServer((bind,port),functools.partial(Handler,directory=str(root)))
        print(f'Voyager {ver} · Alerta inmediata en :{port} · / selección · /juego.html menú original. Ningún encuentro empieza hasta que lo elijas.',flush=True)
        server.serve_forever()

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--puntos',type=Path,default=ROOT/'test/fixtures/iniciativa/encuentros.json');ap.add_argument('--port',type=int,default=8101);ap.add_argument('--bind',default='0.0.0.0');a=ap.parse_args();serve(a.xdc,a.puntos,a.port,a.bind)
