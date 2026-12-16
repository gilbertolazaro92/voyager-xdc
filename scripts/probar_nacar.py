#!/usr/bin/env python3
"""Cuaderno de escucha fuera del juego. Los accesos de visita usan perfiles efímeros, no guardan en las ranuras reales."""
import argparse
import functools
import json
import shutil
import tempfile
import tomllib
from http.server import ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile
from probar_manada import ROOT, PROFILE, BOOT, Handler

PICS = ['03-acople', '05-husillo', '10-agrimensor', '11-lapa']
SCENES = {'baliza':'rx-orbita', 'registro':'rx-puente', 'laboratorio':'laboratorio', 'cupula':'cupula'}
CSS = '''*{box-sizing:border-box}html{color-scheme:light}body{margin:0;border-top:5px solid #24373f;background:#eeeee5;color:#21323b;font:16px/1.45 system-ui,-apple-system,sans-serif}main{width:min(1190px,100%);margin:auto;padding:0 clamp(16px,4vw,58px)}a{color:inherit;text-underline-offset:4px}a:focus-visible,summary:focus-visible{outline:3px solid #a46132;outline-offset:4px}.top,footer,.rub,.tools,.ruler,.figline,.caption,.legend{display:flex;align-items:center;justify-content:space-between;gap:12px}.top{height:56px;border-bottom:1px solid #a0aaa6}.brand,.mono,.no,.tools a,footer,.ruler,.caption,.lang{font:650 11px/1.45 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}.brand{font-size:16px;letter-spacing:.18em}.brand i{display:inline-block;height:10px;width:20px;background:#284d52;margin-right:8px;clip-path:polygon(0 85%,75% 0,100% 35%,30% 100%)}.lang{display:flex;gap:14px}.lang [aria-current]{text-decoration:underline;text-decoration-color:#ae6633;text-decoration-thickness:2px}.hero{display:grid;grid-template-columns:0.88fr 1.16fr;gap:clamp(18px,4vw,58px);align-items:center;padding:32px 0}.no{color:#8b512d;margin:0 0 12px}.hero h1{font:400 clamp(68px,8.2vw,108px)/.88 Georgia,serif;letter-spacing:-.063em;margin:0}.intro{font-size:clamp(16px,1.6vw,21px);max-width:35ch;color:#3f5559;margin:18px 0 19px}.tools{justify-content:flex-start;flex-wrap:wrap;gap:9px}.tools a{display:inline-block;padding:12px 14px;text-decoration:none;border:1px solid #314d53;border-radius:2px;letter-spacing:.02em}.primary{background:#24484d;color:#fff1d7}.tools a:hover{box-shadow:inset 0 -3px #c78b56}.scope{margin:0;background:#14272c;border:1px solid #344a4c;padding:7px;color:#dde7db}.scope .figline{padding:0 3px 6px}.led{border:1px solid #8bc7b9;border-radius:50%;width:7px;height:7px;display:inline-block;margin-right:8px;background:#a2d9c3}.scope img,.card img{display:block;width:100%;aspect-ratio:820/390;object-fit:contain;image-rendering:pixelated;background:#172533}.scope .caption{font-size:10px;color:#c1cfc6;padding:7px 3px 0}.ruler{border-top:2px solid #2c464b;border-bottom:1px solid #9aa7a2;padding:10px 0}.ruler h2{font:500 27px/1.2 Georgia,serif;letter-spacing:-.035em;text-transform:none;margin:0}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}.card{padding:15px 0 21px;min-width:0}.rub{margin-bottom:7px;color:#46615f}.rub b{color:#925431}.card h3{font:500 27px/1.05 Georgia,serif;letter-spacing:-.035em;margin:12px 0 6px}.card p{font-size:15px;color:#43585b;margin:0 0 11px;max-width:44ch}.card .go{font-weight:680}.card a:hover{color:#834b26}.key{display:block;width:max-content;padding:0 3px;max-width:100%}.footnote{padding:12px 15px;background:#e0e5da;border-left:3px solid #ac754c;margin-bottom:14px}.footnote summary{cursor:pointer;font-weight:650}.footnote p{max-width:82ch;margin:8px 0 0}code{color:#714126;font-size:14px}footer{padding:12px 0 21px;border-top:1px solid #9da6a0;flex-wrap:wrap;color:#526664}.legend{flex-wrap:wrap}@media(max-width:740px) and (min-height:431px){.hero,.grid{grid-template-columns:1fr}.hero{padding:24px 0}.grid{gap:0}.card{border-bottom:1px solid #a8b4ac;padding-bottom:16px}.footnote{margin-top:15px}.ruler{flex-wrap:wrap}}@media(orientation:landscape) and (max-height:430px){.top{height:33px}.brand{font-size:12px}.hero{gap:17px;padding:13px 0}.hero h1{font-size:47px}.intro{font-size:14px;line-height:1.24;margin:8px 0}.tools a{padding:6px 8px;font-size:10px}.no{font-size:9px;margin-bottom:6px}.grid{gap:12px}.card h3{font-size:19px}.card p{font-size:12px}.ruler h2{font-size:20px}.ruler .mono{font-size:9px}.scope .caption{font-size:8px}.scope .figline{font-size:9px}}'''

def cover(lang,ver):
    en=lang=='en'
    def t(es,eng):return eng if en else es
    title=t('Estación Nácar','Nacre Station'); cards=[]
    entries=[('02 / RX',t('Órbita','Orbit'),t('Tras la esclusa','Past the airlock'),'05-husillo','registro',t('Entra en la sala del registrador. El custodio no tiene la llave del cofre: si esquivas su marca, la cinta y el salvamento son tuyos.','Enter the recorder room. The keeper has no key to the chest: step out of its mark and the tape and salvage are yours.'),t('Visitar el registrador','Visit the recorder')),
             ('L-07',t('Superficie','Surface'),t('El agrimensor','The surveyor'),'10-agrimensor','laboratorio',t('Al otro lado de la escalerilla hay una óptica en un riel. Muévete en cuanto veas la marca para avanzar hasta los cofres.','Beyond the stairs an optic rides a rail. Move when you see the mark and keep going towards the chests.'),t('Entrar al laboratorio','Visit the lab')),
             ('D-12',t('Subsuelo','Underground'),t('La lapa de cobre','The copper limpet'),'11-lapa','cupula',t('Empiezas al pie del cable, con el techo ya excavado. Dentro, fíjate en las patas que se despliegan entre los nervios rotos.','Start at the foot of the cable with the shaft already open. Look for folding legs among the broken ribs inside.'),t('Entrar a la cúpula','Visit the dome'))]
    for code,place,name,photo,scene,desc,cta in entries:
        link=f'{scene}.html?idioma={lang}'
        cards.append(f'<article class="card"><div class="rub mono"><b>{code}</b><span>{place}</span></div><a href="{link}" aria-label="{cta}"><img src="{photo}.png" alt="{name}"></a><h3>{name}</h3><p>{desc}</p><a class="go" href="{link}">{cta} →</a></article>')
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#23373c"><link rel="icon" href="icon.png"><title>{title} · Voyager {ver}</title><style>{CSS}</style></head><body><main>
<header class="top"><span class="brand"><i aria-hidden="true"></i>VOYAGER</span><span class="mono">{t('Cuaderno de escucha','Listening log')} / 02</span><nav class="lang" aria-label="Language"><a href="index.html" {'aria-current="page"' if not en else ''}>ES</a><a href="en.html" {'aria-current="page"' if en else ''}>EN</a></nav></header>
<section class="hero"><div><p class="no">{t('Vestigios','Vestiges')} · {ver} / R-174</p><h1>{title}</h1><p class="intro">{t('Dos pulsos y un silencio sobre HELEDA-580. La estación sigue llamando; nadie contesta desde dentro.','Two pulses and a pause over HELEDA-580. The station is still calling; no one answers from inside.')}</p><nav class="tools"><a class="primary" href="baliza.html?idioma={lang}">{t('Ir a la baliza','Go to the beacon')} →</a><a href="juego.html">{t('Juego completo','Full game')} ↗</a></nav></div>
<figure class="scope"><div class="figline mono"><span><i class="led" aria-hidden="true"></i>RX / 09</span><span>HELEDA-580</span></div><a href="baliza.html?idioma={lang}" aria-label="{t('Iniciar la visita orbital','Start the orbital visit')}"><img src="03-acople.png" alt="{t('La Alondra se aproxima al collar de la estación Nácar, con un radiador desprendido','Alondra approaches Nacre Station’s docking collar and its hanging radiator')}"></a><figcaption class="caption"><span>{t('Acoplamiento · captura del juego','Docking · in-game capture')}</span><span>VT-02 × R-174</span></figcaption></figure></section>
<section><header class="ruler"><h2>{t('Tres encuentros a pie','Three encounters on foot')}</h2><span class="mono">{t('Visitas temporales / sin sobrescribir partidas','Temporary visits / no saves overwritten')}</span></header><div class="grid">{''.join(cards)}</div></section>
<details class="footnote"><summary>{t('Repetir el viaje en Delta Chat','Repeat the voyage in Delta Chat')}</summary><p>{t('En Cargar partida → Rumbo, escribe','Under Load game → Bearing, enter')} <code>V1-2A-G00</code>. {t('Embarca, despega y sube hasta la órbita de HELEDA-580. Cuando recibas la baliza, pulsa E en teclado, X en mando o B en táctil, y elige Acoplar. Pasar sin disparar es posible en todas las salas.','Board, launch and climb into orbit around HELEDA-580. At the beacon press E on the keyboard, X on a pad or B on touch, then choose Dock. Every room can be crossed without firing.')}</p></details>
<footer><span>VOYAGER {ver} / WEBXDC</span><nav class="legend"><a href="juego.html">{t('Abrir portada','Open title screen')}</a><a href="voyager-{ver}.xdc" download>{t('Descargar XDC','Download XDC')} ↓</a></nav></footer></main></body></html>'''

def files(xdc,d):
    with ZipFile(xdc) as z:
        assert not z.testzip();v=tomllib.loads(z.read('manifest.toml').decode())['version'];assert v in ('0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8');raw=z.read('index.html');assert raw.count(b'<head>')==raw.count(b'</body>')==1
        (d/'juego.html').write_bytes(raw);(d/'icon.png').write_bytes(z.read('icon.png'))
    (d/'webxdc.js').write_text('/* Sin anfitrión de chat en la visita web. */');shutil.copyfile(xdc,d/f'voyager-{v}.xdc')
    for n in PICS:shutil.copyfile(ROOT/'test/fixtures/capturas/nacar'/(n+'.png'),d/(n+'.png'))
    scenes=SCENES.copy()
    if v in ('0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
        scenes.update(linterna='galeria',pozo='descenso')
        for pic in ('01-d12-apagada','02-d12-encendida','04-cable','05-nacar','06-archivo'):
            shutil.copyfile(ROOT/'test/fixtures/capturas/linterna'/(pic+'.png'),d/(pic+'.png'))
    if v in ('0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
        for pic in ('pulso-lab','sobreescribir-es','sobreescribir-en'):
            shutil.copyfile(ROOT/'test/fixtures/capturas/guardias'/(pic+'.png'),d/(pic+'.png'))
    if v in ('0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
        scenes['canje']='mesa-orbe'
        for pic in ('01-restos-d12','03-orbe-es','03-orbe-en'):
            shutil.copyfile(ROOT/'test/fixtures/capturas/canje'/(pic+'.png'),d/(pic+'.png'))
    for name,fixture in scenes.items():
        rec=json.loads((ROOT/'test/fixtures/vestigios'/(fixture+'.json')).read_text());assert rec['seed']==82 and rec['version']==('0.51.4' if name=='canje' else '0.51.1' if fixture.startswith('rx-') else '0.51.2' if name in ('linterna','pozo') else '0.51.0');data=json.dumps(rec,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c')
        boot=BOOT
        if name=='canje':
            assert rec['yard']['node']=='A-01' and rec['workshop']['credits']==4
            from cuaderno_canje import DESK_BOOT
            boot=DESK_BOOT
        (d/(name+'.html')).write_bytes(raw.replace(b'<head>',b'<head>'+PROFILE.encode(),1).replace(b'</body>',boot.replace('__SAVE__',data).encode()+b'</body>',1))
    for lang,path in [('es','index'),('en','en')]:
        page=cover(lang,v)
        if v in ('0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
            from cuaderno_linterna import cover as lamp_cover
            (d/('nacar-'+lang+'.html')).write_text(page.replace('href="index.html"','href="nacar-es.html"').replace('href="en.html"','href="nacar-en.html"'),encoding='utf8')
            page=lamp_cover(lang,v,CSS)
        if v in ('0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
            # Mantener el cuaderno anterior y los mismos enlaces; la visita de este parche es el acceso de L-07.
            (d/('eva-'+lang+'.html')).write_text(page.replace('href="index.html"','href="eva-es.html"').replace('href="en.html"','href="eva-en.html"'),encoding='utf8')
            from cuaderno_guardias import cover as guard_cover
            page=guard_cover(lang,v,CSS)
        if v in ('0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
            (d/('guardias-'+lang+'.html')).write_text(page.replace('href="index.html"','href="guardias-es.html"').replace('href="en.html"','href="guardias-en.html"'),encoding='utf8')
            from cuaderno_canje import cover as desk_cover
            page=desk_cover(lang,v,CSS)
        (d/(path+'.html')).write_text(page,encoding='utf8')
    return v

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--port',type=int,default=8115);args=a.parse_args()
    with tempfile.TemporaryDirectory(prefix='nacar-') as tmp:
        d=Path(tmp);print('Vestigios',files(args.xdc,d),'/ Nácar /',args.port,flush=True);ThreadingHTTPServer(('0.0.0.0',args.port),functools.partial(Handler,directory=tmp)).serve_forever()
