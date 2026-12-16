"""Página de la prueba de guardianes. Sólo acompaña al juego web; no se empaqueta en el XDC."""


def cover(lang, version, css):
    en = lang == "en"

    def t(es, eng):
        return eng if en else es

    def visit(name):
        return f"{name}.html?idioma={lang}"

    title = t("Bajo la mira", "In their sights")
    encounters = (
        ("L-07", t("Agrimensor", "Surveyor"), "0.50", "1.20", "laboratorio"),
        ("D-12", t("Lapa", "Limpet"), "0.55", "1.40", "cupula"),
        ("R-174 / 02", t("Husillo", "Spindle"), "0.45", "1.10", "registro"),
        ("R-174 / 03", t("Custodio", "Keeper"), "0.50", "1.25", "registro"),
    )

    def sec(n):
        return (n if en else n.replace(".", ",")) + " s"

    rows = "".join(
        f'<tr><th scope="row"><a href="{visit(route)}">{who}</a><small>{where}</small></th>'
        f"<td>{sec(wind)}</td><td>{sec(period)}</td></tr>"
        for where, who, wind, period, route in encounters
    )
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#27393e"><link rel="icon" href="icon.png"><title>{title} · Voyager: Vestigios</title><style>{css}
    .scope .led{{color:#ff9668;background:currentColor;border-color:currentColor}} .record{{display:grid;grid-template-columns:1.2fr 1fr;gap:clamp(18px,4vw,50px);margin:18px 0 32px}}table{{width:100%;border-collapse:collapse;align-self:start;font-variant-numeric:tabular-nums}}th,td{{padding:6px 0;text-align:right;border-bottom:1px solid #bbc0b6}}tr>th:first-child{{text-align:left}}thead{{color:#596963;font:600 10px/1.3 ui-monospace,monospace;letter-spacing:.05em;text-transform:uppercase}}th small{{display:block;font:10px/1.4 ui-monospace,monospace;color:#61726c}}.notes p{{margin:0 0 .7em;color:#405553}}.notes a{{font-weight:650}}footer{{flex-wrap:wrap}}.legend{{flex-wrap:wrap}}@media(max-width:580px){{.record{{grid-template-columns:1fr}}.top>.mono{{display:none}}}}@media(orientation:landscape) and (max-height:430px){{.hero h1{{font-size:45px}}}}
    </style></head><body><main><header class="top"><span class="brand"><i aria-hidden="true"></i>VOYAGER</span><span class="mono">{t('Cuaderno de campo','Field notes')} / 04</span><nav class="lang" aria-label="Language"><a href="index.html" {'aria-current="page"' if not en else ''}>ES</a><a href="en.html" {'aria-current="page"' if en else ''}>EN</a></nav></header>
    <section class="hero"><div><p class="no">{t('Vestigios · Contacto en L-07','Vestiges · Contact in L-07')}</p><h1>{title}</h1><p class="intro">{t('Entra en el laboratorio y da unos pasos a la derecha. No dispares: el Agrimensor marcará dónde estás. Cuando veas la marca, sal de ella.', 'Enter the lab and take a few steps to the right. Hold your fire: the Surveyor will mark your position. When the mark appears, step out of it.')}</p><nav class="tools"><a class="primary" href="{visit('laboratorio')}">{t('Probar el encuentro','Try the encounter')} →</a><a href="voyager-{version}.xdc" download>{t('Descargar XDC','Download XDC')} ↓</a></nav></div>
    <figure class="scope"><div class="figline mono"><span><i class="led" aria-hidden="true"></i>L-07 / {t('Pulso','Pulse')}</span><span>HELEDA-580</span></div><a href="{visit('laboratorio')}"><img src="pulso-lab.png" alt="{t('Pulso del Agrimensor en vuelo hacia la marca junto a EVA','A pulse from the Surveyor in flight towards the mark by EVA')}"></a><figcaption class="caption"><span>{t('Archivo de muestras · captura del juego','Sample archive · in-game capture')}</span><span>01 / 04</span></figcaption></figure></section>
    <section><header class="ruler"><h2>{t('Cuatro guardianes','Four guardians')}</h2><span class="mono">{t('Tiempo de simulación','Simulation time')}</span></header><div class="record"><table><thead><tr><th>{t('Guardián','Guardian')}</th><th>{t('Aviso','Warning')}</th><th>{t('Entre disparos','Between shots')}</th></tr></thead><tbody>{rows}</tbody></table><div class="notes"><p>{t('Las visitas no escriben en tus ranuras. Para entrar en L-07 o D-12, usa E, X del mando o el botón B táctil. Ambos accesos de Nácar empiezan en el registrador: cruza la puerta izquierda para ver al Husillo.', 'Visits leave your save slots untouched. To enter L-07 or D-12, use E, X on a pad or B on touch. Both Nacre links start in the recorder room: take the left door to see the Spindle.')}</p><p>{t('La marca no te sigue. El daño de cada impacto es el mismo que antes.', 'The mark does not follow you. Each hit does the same damage as before.')}</p><a href="sobreescribir-{lang}.png">{t('Ver el aviso de sobreescritura','See the overwrite prompt')} ↗</a></div></div></section>
    <footer><span>VOYAGER: VESTIGIOS / WEBXDC {version}</span><nav class="legend"><a href="eva-{lang}.html">{t('Linterna','Headlamp')}</a><a href="nacar-{lang}.html">{t('Estación Nácar','Nacre Station')}</a><a href="juego.html">{t('Juego completo','Full game')} ↗</a></nav></footer></main></body></html>"""
