#!/usr/bin/env python3
"""Cuaderno del AC-01. Sirve el XDC intacto y dos visitas de prueba con ranuras efímeras."""

import argparse
import functools
import json
import shutil
import tempfile
from http.server import ThreadingHTTPServer
from pathlib import Path
from cuaderno_canje import DESK_BOOT
from probar_manada import ROOT, PROFILE, Handler
from probar_nacar import files as legacy_pages, CSS


def cover(lang, version):
    en = lang == "en"

    def t(es, eng):
        return eng if en else es

    def visit(key):
        return f"{key}.html?idioma={lang}"

    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1d3238"><link rel="icon" href="icon.png"><title>Voyager: Alcaudón · M-01</title><style>{CSS}
body{{background:#f1eee5}}.top{{border-bottom-color:#a4a79f}}.no,.rub b{{color:#8d452a}}.hero h1{{font-size:clamp(56px,7.9vw,104px)}}.scope{{background:#1d3238;border-color:#405251}}.scope img{{aspect-ratio:16/9}}.scope .led{{background:#f5bd85;border-color:#f5bd85}}.strip{{display:grid;grid-template-columns:1.05fr 1fr 1.3fr;gap:clamp(14px,3vw,40px);margin:17px 0 23px}}.strip article{{border-top:1px solid #8f9c95;padding:12px 0}}.strip .num{{color:#86492f;font:700 11px ui-monospace,monospace;letter-spacing:.08em}}.strip h3{{font:500 25px/1.05 Georgia,serif;letter-spacing:-.035em;margin:.35em 0}}.strip p{{margin:.4em 0;color:#3b5254}}.strip a{{font-weight:650}}.footnote p{{max-width:83ch}}.legend{{flex-wrap:wrap}}@media(max-width:720px){{.strip{{grid-template-columns:1fr;gap:0}}.top>.mono{{display:none}}}}@media(orientation:landscape) and (max-height:430px){{.hero h1{{font-size:44px}}.strip p{{font-size:14px}}}}
</style></head><body><main><header class="top"><span class="brand"><i aria-hidden="true"></i>VOYAGER</span><span class="mono">{t('Cuaderno de montaje','Installation log')} / AC-01</span><nav class="lang" aria-label="Language"><a href="index.html" {'aria-current="page"' if not en else ''}>ES</a><a href="en.html" {'aria-current="page"' if en else ''}>EN</a></nav></header>
<section class="hero"><div><p class="no">M-01 / {t('Taller Alondra · entrega 01','Alondra lab · release 01')}</p><h1>Alcaudón</h1><p class="intro">{t('El módulo sale del banco plegado. Llévalo hasta la rampa e instálalo en tu Alondra. Comprar la pieza y montar el sistema son dos pasos distintos.', 'The module leaves the bench folded. Carry it to the ramp and install it aboard Alondra. Buying the part and fitting the system are two separate steps.')}</p><nav class="tools"><a class="primary" href="{visit('taller')}">{t('Visitar M-01','Visit M-01')} →</a><a href="voyager-{version}.xdc" download>{t('Descargar XDC','Download XDC')} ↓</a></nav></div>
<figure class="scope"><div class="figline mono"><span><i class="led" aria-hidden="true"></i>VT-02 / {t('Sistemas','Systems')}</span><span>{t('Montado','Fitted')}</span></div><a href="{visit('cabina')}"><img src="sistemas-{lang}.png" alt="{t('Ficha real de Alcaudón recién instalado: casco 100, escudo 50, 18 disparos y 3 misiles', 'Alcaudón immediately after installation: 100 hull, 50 shield, 18 rounds and 3 missiles')}"></a><figcaption class="caption"><span>{t('Captura del juego · a bordo','In-game capture · aboard')}</span><span>AC / 01</span></figcaption></figure></section>
<section><header class="ruler"><h2>{t('Del banco a la cabina','From bench to cabin')}</h2><span class="mono">{t('Estación solar','Solar station')} / D0</span></header><div class="strip">
<article><span class="num">01 / M-01</span><h3>{t('Adquirir la pieza','Buy the part')}</h3><p>{t('Interactúa con E, X del mando o B táctil. Cambia de RI-01 a Alcaudón con ↑/↓ o tocando la pestaña. Cuesta 20 CR, 6 hierros y 4 cobres; no se gastan favoritos.', 'Use E, X on a pad or B on touch. Switch from RI-01 to Alcaudón with ↑/↓ or tap the tab. It costs 20 CR, 6 iron and 4 copper. Starred stacks are protected.')}</p><a href="taller-{lang}.png">{t('Ver el banco','See the bench')} ↗</a></article>
<article><span class="num">02 / VT-02</span><h3>{t('Montar en Alondra','Install aboard')}</h3><p>{t('Vuelve al muelle D0 y embarca. Abre la mochila de EVA, selecciona Módulo Alcaudón y elige Instalar. No necesitas el reactor. La primera carga es de 18 disparos láser y 3 misiles.', 'Return to dock D0 and board. Open EVA’s pack, select the Alcaudón module and choose Install. No reactor is required. The starter load is 18 laser rounds and 3 missiles.')}</p></article>
<article><span class="num">03 / AC-01</span><h3>{t('Leer los instrumentos','Check the instruments')}</h3><p>{t('Abre Mochila → Alondra → Sistemas. El casco y el escudo pertenecen a la nave, no al traje de EVA. La reserva sigue contigo al guardar y cambiar de sistema.', 'Open Pack → Alondra → Systems. The hull and shield belong to the ship, not EVA’s suit. Your reserves stay aboard when you save or travel between systems.')}</p><a href="{visit('cabina')}">{t('Probar ya instalado','Visit with module fitted')} →</a></article></div></section>
<details class="footnote" open><summary>{t('Qué incluye esta primera entrega','What this first release includes')}</summary><p>{t('Compra, instalación y estado de la nave. Todavía no hay armería, reparaciones, transformación ni encuentros. Las visitas tienen recursos de muestra y no tocan tus ranuras. El juego completo no regala el módulo ni su precio.', 'Purchase, installation and ship status. The ammo shop, repairs, transformation and encounters are not live yet. The visits use sample resources and leave your saves untouched. The full game does not give away the module or its price.')}</p></details>
<footer><span>VOYAGER: ALCAUDÓN / WEBXDC {version}</span><nav class="legend"><a href="vestigios-{lang}.html">{t('Cuaderno Vestigios','Vestiges field notes')}</a><a href="juego.html">{t('Juego completo','Full game')} ↗</a></nav></footer></main></body></html>"""


def files(xdc, d):
    ver = legacy_pages(xdc, d)
    assert ver.startswith(("0.52.","0.53."))
    raw = (d / "juego.html").read_bytes()
    revision=int(ver.split('.')[-1]) if ver.startswith('0.52.') else 14
    visits=[('taller','mostrador','0.52.0'),('cabina','cabina','0.52.0')]
    if revision>=1: visits.append(('armeria','armeria','0.52.1'))
    if revision>=4: visits.append(('contacto','contacto','0.52.4'))
    if revision>=6: visits.append(('reparacion','metales-m01','0.52.5'))
    if revision>=7:
        # Misma expedición histórica en A-01. Comprar y canjear arrancan ante el mostrador, no dentro de la transacción.
        shutil.copyfile(d/'canje.html',d/'materiales.html')
    for page,fixture,baseline in visits:
        rec = json.loads((ROOT / 'test/fixtures/alcaudon' / (fixture + '.json')).read_text())
        assert rec['version']==baseline and rec['alcaudon']['installed']==(page!='taller')
        esc = json.dumps(rec, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
        boot = DESK_BOOT.replace("__SAVE__", esc)
        (d / (page + ".html")).write_bytes(
            raw.replace(b"<head>", b"<head>" + PROFILE.encode(), 1).replace(
                b"</body>", boot.encode() + b"</body>", 1
            )
        )
    if revision>=9:
        from muestra_afilada import export
        export(xdc, d/'simulador.html', 'm02')
    for lang, page in [("es", "index.html"), ("en", "en.html")]:
        old = (
            (d / page)
            .read_text()
            .replace('href="index.html"', 'href="vestigios-es.html"')
            .replace('href="en.html"', 'href="vestigios-en.html"')
        )
        (d / f"vestigios-{lang}.html").write_text(old, encoding="utf8")
        for key in ["taller", "sistemas"]+(["armeria","presupuesto"] if ver!="0.52.0" else [])+(["simulador"] if revision>=2 else [])+(["transformacion"] if revision>=3 else [])+(["contacto","intercepcion"] if revision>=4 else []):
            pic = f"{key}-{lang}.png"
            series=("orbita" if revision>=9 else "afilada") if revision>=8 and key in ("transformacion", "simulador", "intercepcion") else "alcaudon"
            shutil.copyfile(ROOT / "test/fixtures/capturas" / series / pic, d / pic)
        archive=cover(lang,ver)
        if ver!='0.52.0':
            if revision>=4:
                label='Guía original del módulo · 0.52.0' if lang=='es' else 'Original module guide · 0.52.0'
                archive=archive.replace('<section class="hero">','<p class="type">'+label+'</p><section class="hero">',1)
            (d/f'montaje-{lang}.html').write_text(archive.replace('href="index.html"','href="montaje-es.html"').replace('href="en.html"','href="montaje-en.html"'),encoding='utf8')
            from cuaderno_vuelo import flight_cover
            if revision>=4:
                from cuaderno_contactos import contact_cover
                archive=contact_cover(lang,ver,CSS)
            else:archive=flight_cover(lang,ver,CSS)
        if revision>=6:
            from cuaderno_metales import metals_cover
            for name in (f'materiales-{lang}.png','restos-d12.png'):
                shutil.copyfile(ROOT/'test/fixtures/capturas/metales'/name,d/name)
            (d/f'vuelo-{lang}.html').write_text(archive.replace('href="index.html"','href="vuelo-es.html"').replace('href="en.html"','href="vuelo-en.html"'),encoding='utf8')
            archive=metals_cover(lang,ver,CSS)
        if revision>=7:
            from cuaderno_orbe import orbe_cover
            pic=f'precios-{lang}.png'
            shutil.copyfile(ROOT/'test/fixtures/capturas/orbe'/pic,d/pic)
            (d/f'metales-{lang}.html').write_text(archive.replace('href="index.html"','href="metales-es.html"').replace('href="en.html"','href="metales-en.html"'),encoding='utf8')
            archive=orbe_cover(lang,ver,CSS)
        if revision>=9:
            from cuaderno_orbita import orbital_cover
            (d/f'orbe-{lang}.html').write_text(archive.replace('href="index.html"','href="orbe-es.html"').replace('href="en.html"','href="orbe-en.html"'),encoding='utf8')
            pic=f'despliegue-{lang}.png'
            shutil.copyfile(ROOT/'test/fixtures/capturas/orbita'/pic,d/pic)
            archive=orbital_cover(lang,ver,CSS)
        (d / page).write_text(archive, encoding="utf8")
    return ver


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--port", type=int, default=8119)
    args = a.parse_args()
    with tempfile.TemporaryDirectory(prefix="alcaudon-") as td:
        d = Path(td)
        print("Alcaudón", files(args.xdc, d), "/ Cuaderno /", args.port, flush=True)
        ThreadingHTTPServer(("0.0.0.0", args.port), functools.partial(Handler, directory=td)).serve_forever()
