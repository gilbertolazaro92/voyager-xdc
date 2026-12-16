#!/usr/bin/env python3
"""Cuaderno externo. Sirve el XDC intacto y dos visitas temporales a guardados reales de 0.40."""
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
CSS = '''
:root{color-scheme:light;--paper:#f5f2e8;--ink:#22382c;--soft:#505d51;--line:#babbae;--accent:#85462e;--mono:ui-monospace,SFMono-Regular,Consolas,monospace}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.45 system-ui,-apple-system,sans-serif}main{max-width:1140px;margin:auto;padding:0 clamp(16px,5vw,58px)}header,.rail,.actions,footer,.langs,.mark,.key,details summary,.footnav{display:flex;align-items:center}header,.rail,.actions,footer{justify-content:space-between}header{padding:18px 0 16px;border-bottom:2px solid var(--ink)}.mark{gap:10px;font:750 16px var(--mono);letter-spacing:.17em}.mark svg{width:26px;height:26px}.langs,.kicker,.rail,.key,.file,footer{font:600 11px/1.4 var(--mono);letter-spacing:.09em}.langs{gap:7px}.langs a{color:var(--soft);text-underline-offset:3px}.langs b{background:var(--ink);color:var(--paper);padding:3px 6px}.intro{padding:clamp(24px,4.3vw,52px) 0 clamp(18px,3.2vw,36px);display:grid;grid-template-columns:1.15fr .85fr;align-items:end;gap:5%}.kicker{display:flex;align-items:center;gap:8px;color:var(--accent);text-transform:uppercase;margin:0 0 11px}.kicker:before{content:'';width:28px;border-top:2px solid}h1,h2,p,figure{margin:0}h1{font:normal clamp(39px,5.3vw,70px)/.98 Georgia,serif;letter-spacing:-.055em;text-wrap:balance}h1 i{font-weight:normal}.lead{color:var(--soft);font:normal clamp(16px,1.6vw,20px)/1.45 Georgia,serif;max-width:37ch}.transect{display:grid;grid-template-columns:1fr 1fr;gap:clamp(14px,3.4vw,42px)}article{min-width:0;border-top:2px solid var(--ink)}article.watch{border-color:var(--accent)}.rail{padding:9px 0;gap:6px;color:var(--soft)}.rail span:first-child{color:var(--ink)}.key{gap:6px;font-size:10px;letter-spacing:.05em}.key:before{content:'';width:8px;height:8px;background:#377450;border-radius:100%}.watch .key{color:var(--accent)}.watch .key:before{border-radius:0;background:var(--accent);transform:rotate(45deg);width:7px;height:7px}figure{position:relative;background:#a3b7a3}figure img{width:100%;height:auto;display:block;image-rendering:pixelated}figure .tag{position:absolute;bottom:0;left:0;background:#20362de8;color:white;padding:3px 7px;font:10px/1.4 var(--mono);letter-spacing:.08em}.copy{padding:13px 0 0}.file{display:block;color:var(--soft);font-size:10px;letter-spacing:.105em;text-transform:uppercase;margin-bottom:4px}h2{font:500 clamp(23px,2.7vw,32px)/1.06 Georgia,serif;letter-spacing:-.035em}.copy p{margin:7px 0 13px;color:var(--soft);max-width:50ch;font-size:15px}.actions{align-items:center;gap:8px}.visit{display:inline-flex;gap:22px;align-items:center;background:var(--ink);color:var(--paper);padding:8px 12px;text-decoration:none;font-weight:650;font-size:14px}.watch .visit{background:#81432f}.visit:hover{filter:brightness(1.16)}.num{font:italic 22px/1 Georgia,serif;color:#666f5f}.guide{margin:22px 0 0;border-block:1px solid var(--line)}details summary{cursor:pointer;gap:9px;list-style:none;font-weight:640;font-size:14px;padding:10px 0}summary::-webkit-details-marker{display:none}summary:before{content:'+';font:bold 16px var(--mono);color:var(--accent)}details[open] summary:before{content:'−'}.guide p{color:var(--soft);max-width:79ch;margin:0 0 12px;font-size:14px}footer{gap:12px;padding:12px 0 19px;flex-wrap:wrap;font-size:10px;color:var(--soft)}.footnav{gap:15px}footer a,.guide a{color:var(--ink);text-underline-offset:3px}a:focus-visible,summary:focus-visible{outline:3px solid #bb672b;outline-offset:3px}
@media(max-width:700px) and (min-height:431px){.intro{grid-template-columns:1fr;gap:14px}.transect{grid-template-columns:1fr;gap:25px}.lead{max-width:50ch}.copy{padding-top:10px}}@media(orientation:landscape) and (max-height:430px){main{padding:0 16px;max-width:860px}header{padding:5px 0}.mark{font-size:12px}.mark svg{width:18px;height:18px}.intro{padding:12px 0 10px;gap:12px}h1{font-size:31px}.kicker,.rail,.key,.file{font-size:9px}.kicker{margin:0 0 3px}.lead{font-size:13px;line-height:1.25}.transect{gap:16px}.rail{padding:3px 0}figure img{max-height:112px;object-fit:cover;object-position:50% 66%}.tag{display:none}.copy{padding:6px 0 0}.copy h2{font-size:20px}.copy p{font-size:12px;line-height:1.3;margin:3px 0 6px}.file{display:none}.visit{font-size:12px;padding:5px 10px}.guide{margin-top:9px}details summary{padding:5px 0;font-size:12px}footer{padding:6px 0}.num{font-size:17px}}'''


def cover(lang):
    def t(es, en): return es if lang == 'es' else en
    label=t('Cuaderno de campo','Field notebook');title=t('La senda del rebaño','The herd trail')
    h1=t('La senda <i>del rebaño</i>','The <i>herd trail</i>')
    lead=t('Un mismo gesto, dos lecturas. En un claro los trípodes alzan la cabeza al oír a EVA; en el otro miran algo que se acerca por el aire.', 'One gesture, two meanings. In one clearing the tripods raise their heads as EVA approaches; in the other they turn toward something approaching by air.')
    cards=[]
    sites=[('pasto','NOXLER-559','P2 / 209',t('Sin patrulla','No patrol'),t('Pastos cercanos','Grazing ground'),t('Entre bocados','Between bites'),t('Espera en la repisa. Cuando cambien de pasto, fíjate en quién marca el paso. Luego acércate a la cría a pie.', 'Wait on the ledge. When the family changes patches, see who sets the pace. Then approach the calf on foot.'),t('Observar el pastoreo','Watch them graze'),t('EVA mira a tres trípodes con el hocico bajo, junto a un roble.', 'EVA watches three tripods feeding beside an oak.')),
           ('ronda','HELAXI-723','P2 / 283',t('Claro vigilado','Watched meadow'),t('Encuentro de superficie','Surface encounter'),t('La señal de alarma','The alarm'),t('Mira a la derecha del claro. El dron apunta a EVA; la familia recoge a la cría y se aparta. El pulso puede alcanzar tu escudo.', 'Watch the right side of the clearing. The drone targets EVA; the family gathers around the calf and moves away. The pulse can hit your shield.'),t('Entrar al claro vigilado','Enter the watched meadow'),t('Un dron alerta se aproxima desde la derecha a EVA y la familia.', 'An alerted drone approaches EVA and the family from the right.'))]
    for i,(k,body,coord,risk,desc,head,txt,cta,alt) in enumerate(sites,1):
        cards.append(f'''<article class="{'watch' if i==2 else 'quiet'}"><div class="rail"><span>{body}</span><span class="key">{risk.upper()}</span></div><figure><img src="{k}.png" width="552" height="312" alt="{alt}"><span class="tag">{coord}</span></figure><div class="copy"><span class="file">{desc}</span><h2>{head}</h2><p>{txt}</p><div class="actions"><a id="{k}" class="visit" href="{k}.html?idioma={lang}">{cta} <b aria-hidden="true">→</b></a><span class="num" aria-hidden="true">0{i}</span></div></div></article>''')
    logo='<svg viewBox="0 0 26 26" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" d="m2 13 11-11 11 11-11 11z"/><path fill="currentColor" d="m5.9 15.8 7.4-11 6.8 11.1-7.2-3.5z"/></svg>'
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f5f2e8"><title>{title} · Voyager 0.41.0</title><link rel="icon" href="icon.png"><style>{CSS}</style></head><body><main><header><span class="mark">{logo} VOYAGER</span><nav class="langs" aria-label="{t('Idioma','Language')}">{t('<b>ES</b><a href="en.html" lang="en" hreflang="en">EN</a>','<a href="./" lang="es" hreflang="es">ES</a><b>EN</b>')}</nav></header><section class="intro"><div><p class="kicker">{label} &nbsp;/&nbsp; 02</p><h1>{h1}</h1></div><p class="lead">{lead}</p></section><section class="transect" aria-label="{t('Dos visitas jugables','Two playable visits')}">{''.join(cards)}</section>
    <details class="guide"><summary>{t('Controles y partidas de visita','Controls and field saves')}</summary><p>{t('Camina con ←/→, A/D o el stick; ↑/W activa el jet. En móvil, juega en horizontal. Para repetir una visita, recarga. Las visitas usan ranuras temporales: no leen ni escriben tus partidas del menú normal. Para guardar y seguir jugando después, usa «Juego completo».','Walk with ←/→, A/D or the stick; ↑/W fires the jet. On a phone, play in landscape. Reload to repeat a visit. Visits use temporary slots: they do not read or write saves from the normal game. To keep playing later, choose “Full game”.')}</p></details>
    <footer><span>VOYAGER 0.41.0 · webxdc</span><nav class="footnav"><a href="juego.html">{t('Juego completo','Full game')}</a><a href="voyager-0.41.0.xdc" download>{t('Descargar XDC','Download XDC')}</a></nav></footer></main></body></html>'''

# Sólo en las dos visitas. Ningún botón, marcador ni orden a la fauna se inyecta en el lienzo.
PROFILE='''<script>(()=>{const m=new Map(),l=new URLSearchParams(location.search).get('idioma')==='en'?'en':'es';for(const k of ['voyager.sound.v1','voyager.graphics']){try{const v=window.localStorage.getItem(k);if(v!==null)m.set(k,v)}catch{}}m.set('voyager-language',l);Object.defineProperty(window,'localStorage',{configurable:true,value:{get length(){return m.size},key(i){return [...m.keys()][i]??null},getItem(k){return m.get(String(k))??null},setItem(k,v){m.set(String(k),String(v))},removeItem(k){m.delete(String(k))},clear(){m.clear()}}});window.fieldVisitIsolated=true})();</script>'''
BOOT='''<script>(()=>{if(!window.fieldVisitIsolated)return;const g=VOYAGER,record=__SAVE__;function enter(){if(!g.worldVisible){requestAnimationFrame(enter);return}g.startGame(record);g.setZoom(Math.min(1,g.renderer.width/465));const s=g.play,r=g.renderer.worldSizeAt(g.zoom),p=s.player,w=s.planet.width;s.cam.x=((p.x-r.w/2)%w+w)%w;s.cam.y=p.y-19-r.h/2;s.horizonY=null;s.hud.toasts.length=0;g.engine.accumulator=0;g.engine.previousTime=0;g.canvas.focus({preventScroll:true});}enter()})();</script>'''


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store');super().end_headers()


def files(xdc,root):
    with ZipFile(xdc) as z:
        assert not z.testzip() and tomllib.loads(z.read('manifest.toml').decode())['version']=='0.41.0'
        raw=z.read('index.html');assert raw.count(b'<head>')==raw.count(b'</body>')==1
        (root/'juego.html').write_bytes(raw);(root/'icon.png').write_bytes(z.read('icon.png'))
    shutil.copyfile(xdc,root/'voyager-0.41.0.xdc');(root/'webxdc.js').write_text('/* Partida en solitario. */')
    points=json.loads((ROOT/'test/fixtures/pradera/pastos.json').read_text());assert set(points)=={'pasto','ronda'}
    for k,pt in points.items():
        rec=pt['save'];assert pt['body']==rec['planetName'] and rec['version']=='0.40.0' and rec['player']['onGround']
        data=json.dumps(rec,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c')
        (root/(k+'.html')).write_bytes(raw.replace(b'<head>',b'<head>'+PROFILE.encode(),1).replace(b'</body>',BOOT.replace('__SAVE__',data).encode()+b'</body>'))
        shutil.copyfile(ROOT/f'test/fixtures/capturas/manada/{k}-detalle.png',root/(k+'.png'))
    for lang,name in [('es','index.html'),('en','en.html')]: (root/name).write_text(cover(lang),encoding='utf-8')


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--port',type=int,default=8105);ap.add_argument('--bind',default='0.0.0.0');a=ap.parse_args()
    with tempfile.TemporaryDirectory(prefix='voyager-manada-') as d:
        files(a.xdc,Path(d));srv=ThreadingHTTPServer((a.bind,a.port),functools.partial(Handler,directory=d));print(f'Voyager 0.41.0 · Cuaderno de campo · :{a.port} · /pasto.html /ronda.html /juego.html',flush=True);srv.serve_forever()
if __name__=='__main__':main()
