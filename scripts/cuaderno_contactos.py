"""Portada de vuelo para .52.4: fotografías del XDC y dos visitas con almacenamiento efímero."""


def contact_cover(lang, ver, css):
    en = lang == "en"

    def t(es, eng):
        return eng if en else es

    metals = int(ver.split(".")[-1]) >= 5
    economy = (t("Cada enemigo deja 1 hierro y 1 cobre. A pie, acércate a los restos. En vuelo, gana para recuperar los metales de cada derribo junto a las 3 chatarras.","Every enemy drops 1 iron and 1 copper. Walk over the salvage on foot; in flight, win the engagement to recover the metals plus 3 scrap.") if metals else "")
    cards = [
        (
            "01 / NAV",
            t("Contacto en ruta", "Contact ahead"),
            t(
                "Tres firmas en el radar. Despliega el caza o vuelve a la órbita de salida antes de abrir fuego.",
                "Three signals on the scope. Deploy the fighter or return to your departure orbit before opening fire.",
            ),
            "contacto",
            "contacto",
            t("Abrir la ruta", "Open the route"),
        ),
        (
            "02 / M-02",
            t("Practicar sin riesgo", "Practise without risk"),
            t(
                "En el mostrador, elige Simulador de vuelo. Su casco y sus depósitos son de prueba: no ganas ni gastas nada de la expedición.",
                "Choose Flight simulator at the counter. Its hull and magazines are on loan: nothing is earned or spent in your expedition.",
            ),
            "simulador",
            "armeria",
            t("Ir al simulador", "Visit the simulator"),
        ),
        (
            "03 / M-01",
            t("Preparar Alondra", "Outfit Alondra"),
            t(
                "Compra el módulo en M-01 y móntalo a bordo. En esa misma sala puedes pedir presupuesto; el casco nunca se repara solo.",
                "Buy the module in M-01 and fit it aboard. The same desk quotes repairs; hull damage never heals by itself.",
            ),
            "taller",
            "taller",
            t("Visitar el taller", "Visit the lab"),
        ),
    ]
    if metals:
        cards[0] = (cards[0][0],t("Metales en ruta","Metals in transit"),economy,*cards[0][3:])
    tiles = "".join(
        f'<article class="card"><div class="rub mono"><b>{code}</b></div><a href="{visit}.html?idioma={lang}"><img src="{img}-{lang}.png" alt="{title}"></a><h3>{title}</h3><p>{body}</p><a class="go" href="{visit}.html?idioma={lang}">{link} →</a></article>'
        for code, title, body, img, visit, link in cards
    )
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#18333d"><title>Voyager: Alcaudón · {ver}</title><link rel="icon" href="icon.png"><style>{css}
body{{background:#f2efe6}}.hero h1{{font-size:clamp(58px,8vw,112px)}}.hero{{grid-template-columns:.88fr 1.12fr}}.scope img,.card img{{aspect-ratio:16/9}}.primary{{background:#214a50}}.legend a{{font-weight:680}}.caption{{gap:8px}}.type{{font:600 11px/1.3 ui-monospace,monospace;letter-spacing:.04em;color:#546767}}.versions{{padding:7px 0 16px}}@media(max-width:740px) and (min-height:431px){{.hero{{grid-template-columns:1fr}}}}@media(max-height:430px){{.hero h1{{font-size:44px}}.hero .intro{{margin:.55em 0}}}}
</style></head><body><main><header class="top"><span class="brand"><i aria-hidden="true"></i>VOYAGER</span><span class="mono">AC-01 / {t('Cuaderno de vuelo','Flight log')}</span><nav class="lang" aria-label="Language"><a href="index.html" {'aria-current="page"' if not en else ''}>ES</a><a href="en.html" {'aria-current="page"' if en else ''}>EN</a></nav></header>
<section class="hero"><div><p class="no">{t('Botín de metales','Metal salvage') if metals else t('Encuentros en ruta','Contacts in transit')} / {ver}</p><h1>Alcaudón</h1><p class="intro">{t('Tres señales entre Helira y la luna de Radeda. Decide si despliegas el caza o vuelves a la órbita de salida.','Three signals between Helira and a moon of Radeda. Deploy the fighter or turn back to your departure orbit.')}</p><nav class="tools"><a class="primary" href="contacto.html?idioma={lang}">{t('Jugar el contacto','Play the encounter')} →</a><a href="voyager-{ver}.xdc" download>XDC ↓</a></nav></div>
<figure class="scope"><div class="figline mono"><span><i class="led" aria-hidden="true"></i>SOL / P3 → P5L0</span><span>VT-02</span></div><a href="contacto.html?idioma={lang}"><img src="intercepcion-{lang}.png" alt="{t('Alondra a la izquierda y un interceptor entrando por estribor','Alondra on the left and an interceptor arriving from starboard')}"></a><figcaption class="caption"><span>{t('Captura en vuelo · XDC sin red','In-flight capture · offline XDC')}</span><span>R / 02</span></figcaption></figure></section>
<section><header class="ruler"><h2>{t('De la alerta al hangar','From radar to hangar')}</h2><span class="mono">{t('Tres visitas aisladas','Three isolated visits')}</span></header><div class="grid">{tiles}</div></section>
<details class="footnote" open><summary>{t('Qué ocurre en tu partida','What happens in your game')}</summary><p>{t('Sólo con el AC-01 instalado hay una tirada del 25 % entre planetas o lunas del mismo sistema. Los puertos y el salto RI-01 son seguros. Una victoria entrega el salvamento y te lleva a tu destino original. Al retirarte conservas el desgaste; a casco cero, vuelves remolcado al último astillero, sin perder inventario ni recibir una reparación gratis.','Only a fitted AC-01 triggers the 25% roll between planets or moons in the same system. Ports and RI-01 jumps are safe. Victory earns salvage and resumes your original course. Retreat keeps wear and spent rounds; at zero hull you are towed to your last shipyard with inventory intact and no free repair.')}</p><p>{t('La visita arranca en un aviso auténtico con recursos de muestra. No toca tus ranuras. Para tu propia expedición abre el juego completo.','The visit starts at a genuine contact alert with sample resources. Your save slots are untouched. Open the full game for your own expedition.')}</p></details>
<footer><span>VOYAGER / WEBXDC {ver}</span><nav class="legend"><a href="montaje-{lang}.html">{t('Guía de montaje','Installation log')}</a><a href="juego.html">{t('Juego completo','Full game')} ↗</a></nav></footer></main></body></html>"""
