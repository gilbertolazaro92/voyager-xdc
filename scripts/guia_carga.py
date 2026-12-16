#!/usr/bin/env python3
"""Genera la guía de campo en PDF a partir de capturas del XDC: no red, ni imágenes de muestra.
Uso: python3 scripts/guia_carga.py /ruta/Guia.pdf [--shots test/fixtures/capturas/carga]
"""

import argparse
import base64
import io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CSS = """@page{size:200mm 258mm;margin:0}*{box-sizing:border-box}body{margin:0;font:10.2pt/1.42 system-ui,sans-serif;color:#23342e;background:#f7f5ee;-webkit-print-color-adjust:exact;print-color-adjust:exact}section{position:relative;width:200mm;height:258mm;margin:0;background:#f7f5ee;padding:11mm 13mm 14mm;break-after:page}section:last-child{break-after:auto}header,footer,.cap,.eyebrow,.mono,.eyetag{font-family:ui-monospace,'DejaVu Sans Mono',monospace}header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #8a9c90;padding-bottom:3mm;color:#3f5e52;font-size:8pt;letter-spacing:.1em}header b{font:750 13pt/1 system-ui,sans-serif;color:#203d33;letter-spacing:.12em;display:flex;align-items:center;gap:2.1mm}header i{width:4mm;height:4mm;background:#387055;border:1mm solid #387055;box-shadow:inset 1mm 1mm #a8cbb4}header em{font-style:normal;color:#8e7143}.eyebrow{color:#5c725d;font-size:8pt;letter-spacing:.13em;margin:5mm 0 1mm}.eyebrow b{color:#80582e}h1{font-size:32pt;letter-spacing:-.055em;line-height:1.05;margin:0 0 2mm;color:#203b32}.lead{font-size:11pt;line-height:1.42;margin:0 0 3.8mm;max-width:169mm;color:#41544b}figure{margin:0}figure img{display:block;width:100%;height:auto;background:#0f1d2b}.panel{border:1mm solid #223749}.cap{font-size:7.1pt;line-height:1.4;color:#516257;margin:1.4mm 0 3.1mm}.cap b{color:#845f37}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8mm;border-top:1px solid #c4cbc0;padding:3mm 0 1mm}.pair h3{margin:0 0 1mm;font-size:13pt;line-height:1.2;letter-spacing:-.02em;color:#284c3e}.pair p{font-size:9.8pt;margin:0}.pair b{color:#36493f}.controls{margin-top:3mm;border-top:1.4px solid #64786a}.controls div{display:grid;grid-template-columns:30mm 1fr;align-items:baseline;padding:1.8mm 0;border-bottom:1px solid #d6d9d0;gap:3mm;line-height:1.38;font-size:9pt}.controls strong{font-family:ui-monospace,monospace;color:#56765d;font-size:8pt;letter-spacing:.05em}.controls b{color:#304c3b}.metric{display:grid;grid-template-columns:1fr auto 1fr auto 1fr;background:#19342e;color:#f7f5ee;border-left:2mm solid #91c7a5;padding:3mm 6mm;align-items:center;margin:2.8mm 0 3.5mm}.metric div{display:flex;align-items:center;gap:2.5mm;justify-content:center}.metric b{font-size:23pt;letter-spacing:-.04em;line-height:1}.metric small{font-size:7.4pt;letter-spacing:.09em;font-family:ui-monospace,monospace;color:#d1e6d5}.metric span{color:#a8cbb3}.rules{margin:3mm 0 2mm}.rules div{display:grid;grid-template-columns:33mm 1fr;gap:3mm;border-top:1px solid #c4cbc0;padding:2.3mm 0;font-size:9.8pt}.eyetag{align-self:start;color:#487553;font-size:8pt;font-weight:700;letter-spacing:.06em;white-space:nowrap}.eyetag.no{color:#94673f}.note{font-size:9.5pt;line-height:1.48;color:#3e5148;background:#e4eadf;padding:2.7mm 4mm;border-left:1.1mm solid #70927b;margin-top:3mm}.note b{color:#284a3a}footer{position:absolute;bottom:6.4mm;left:13mm;right:13mm;display:flex;justify-content:space-between;border-top:1px solid #a6b4a9;padding-top:2mm;color:#54685a;font-size:7pt;letter-spacing:.06em}"""


def img(path, box):
    with Image.open(path) as im:
        im = im.convert("RGB").crop(box)
        buf = io.BytesIO()
        im.save(buf, "PNG", optimize=True)
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("pdf", type=Path)
    a.add_argument("--shots", type=Path, default=ROOT / "test/fixtures/capturas/carga")
    a.add_argument("--qa", type=Path, help="Guardar vistas PNG de cada página para revisar imprenta")
    args = a.parse_args()
    pack = img(args.shots / "guia-mochila.png", (91, 74, 1190, 646))
    land = img(args.shots / "rampa.png", (92, 167, 1236, 497))
    header = "<header><b><i></i>VOYAGER</b><span>MANUAL DE CAMPO &nbsp; / &nbsp; <em>0.24—0.26</em></span></header>"
    foot = (
        lambda n, l: f"<footer><span>{l}</span><span>INVENTARIO Y BODEGA &nbsp; / &nbsp; {n:02}</span></footer>"
    )
    html = (
        """<!doctype html><html lang="es"><meta charset="utf-8"><title>Voyager · Guía de inventario y bodega</title><style>"""
        + CSS
        + """</style><body><section>"""
        + header
        + '''
    <div class="eyebrow"><b>01</b> &nbsp;/&nbsp; EQUIPO PERSONAL</div><h1>La mochila de EVA</h1>
    <p class="lead">Dieciséis huecos, hasta 64 unidades por pila. Puedes reorganizar la mochila en cualquier lugar. Seleccionar semillas no las consume: para sembrar, pulsa <b>Plantar</b>.</p>
    <figure><img class="panel" src="'''
        + pack
        + """" alt="Mochila de EVA con la madera seleccionada, Mitad activa y las semillas marcadas como favoritas."><figcaption class="cap"><b>LECTURA DEL PANEL</b> &nbsp;/&nbsp; De 19 unidades de madera, Mitad prepara 10. La cinta dorada protege las 7 semillas.</figcaption></figure>
    <div class="pair"><div><h3>Mover y apilar</h3><p>Arrastra una pila, o pulsa <b>Mover</b> y elige destino. Dos pilas iguales se reúnen hasta 64. Si son distintas, sólo se intercambian al mover la pila entera.</p></div><div><h3>Orden y favoritos</h3><p><b>Ordenar</b> reúne las pilas por categoría y nombre. Las marcadas quedan exactamente donde estaban. Su cinta se conserva al moverlas y al guardar.</p></div></div>
    <div class="controls"><div><strong>RATÓN / DEDO</strong><span>Abre la mochila con su icono. Elige <b>Pila</b>, <b>Mitad</b> o <b>Una</b>; con <b>− / +</b> ajustas una cantidad exacta en la 0.26.</span></div><div><strong>TECLADO</strong><span><b>I</b> abre. Flechas y <b>Enter</b> eligen y colocan; <b>F</b> enfoca acciones. <b>H</b> cambia cantidad, <b>, / .</b> la ajustan. <b>Esc</b> cancela o vuelve.</span></div><div><strong>MANDO</strong><span><b>Vista</b> abre. Cruceta y <b>A</b> eligen y colocan. <b>X</b>: acciones; <b>Y</b>: cantidad; <b>LT / RT</b>: ajuste exacto; <b>B</b>: cancelar o volver.</span></div></div>"""
        + foot(1, "EVA-01 &nbsp; / &nbsp; 16 HUECOS")
        + """</section><section>"""
        + header
        + '''
    <div class="eyebrow"><b>02</b> &nbsp;/&nbsp; TRANSFERENCIA DE CARGA</div><h1>La bodega de Alondra</h1>
    <p class="lead">La nave lleva 32 huecos de 64, repartidos en dos páginas. Su contenido viaja contigo entre planetas y lunas; no es un almacén distinto en cada mundo.</p>
    <figure><img src="'''
        + land
        + """" alt="EVA en la pradera junto al extremo inferior de la pasarela de Alondra."><figcaption class="cap"><b>REFERENCIA</b> &nbsp;/&nbsp; El enlace mide desde las botas hasta donde la rampa toca el suelo, no hasta el centro del casco.</figcaption></figure>
    <div class="rules"><div><span class="eyetag">FUERA · ≤10</span><span>Selecciona una pila en <b>EVA</b> y pulsa <b>A bodega</b>. A 9 cuadros sí; a 10 también. Puedes consultar la carga, pero no retirarla.</span></div><div><span class="eyetag no">FUERA · &gt;10</span><span>No hay enlace. Cuenta el desnivel: a 6 cuadros de lado y 8 de profundidad sigues a 10; a 11 justo debajo, ya no. El borde del mapa no corta el alcance.</span></div><div><span class="eyetag">EN CABINA</span><span>Tras cerrar la esclusa, abre <b>Alondra</b> y pulsa <b>Retirar</b>. Para cambiar de vista usa las pestañas y el botón de página, <b>Q/R</b> o <b>LB/RB</b>.</span></div></div>
    <div class="metric"><div><b>40</b><small>OFRECIDAS</small></div><span>→</span><div><b>12</b><small>CABEN</small></div><span>→</span><div><b>28</b><small>QUEDAN</small></div></div>
    <div class="pair"><div><h3>Apilar coincidencias</h3><p>Si la bodega ya tiene piedra y madera, esta orden envía sólo esos tipos desde la mochila. En una bodega vacía no hace nada: deposita primero una muestra.</p></div><div><h3>Qué se queda contigo</h3><p>No se envían los favoritos ni se rellenan pilas protegidas. Tampoco se manda nada al recoger o al llenar la mochila. Lo que no cabe queda en origen.</p></div></div>
    <div class="note"><b>Para jugar con todo:</b> abre <b>voyager-0.26.0.xdc</b> en un chat compatible con webxdc. Si empiezas una partida nueva, ambos inventarios empiezan vacíos.</div>"""
        + foot(2, "ALONDRA VT-02 &nbsp; / &nbsp; 32 HUECOS")
        + "</section></body></html>"
    )
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        page = b.new_page(viewport={"width": 800, "height": 1000}, offline=True)
        page.set_content(html)
        page.emulate_media(media="print")
        page.evaluate("document.fonts.ready")
        gaps = page.evaluate(
            "[...document.querySelectorAll('section')].map(e=>Math.floor(e.lastElementChild.getBoundingClientRect().top-e.lastElementChild.previousElementSibling.getBoundingClientRect().bottom))"
        )
        if min(gaps) < 9:
            raise ValueError(f"Contenido demasiado cerca del pie: {gaps}")
        args.pdf.parent.mkdir(parents=True, exist_ok=True)
        page.pdf(path=str(args.pdf), prefer_css_page_size=True, print_background=True, tagged=True)
        if args.qa:
            args.qa.mkdir(parents=True, exist_ok=True)
            for i, sec in enumerate(page.locator("section").all()):
                sec.screenshot(path=str(args.qa / f"guia-{i+1}.png"))
        print(f"{args.pdf}: dos páginas; separación del pie en píxeles de impresión: {gaps}")
        b.close()


if __name__ == "__main__":
    main()
