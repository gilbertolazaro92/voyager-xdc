"""Portada bilingüe y visita efímera al mostrador. La visita carga la mochila de una expedición real."""

# El astillero tiene cámara y EVA propios; no usar el recentrado de las visitas de superficie aquí.
DESK_BOOT = """<script>(()=>{if(!window.fieldVisitIsolated)return;const g=VOYAGER;function enter(){if(!g.worldVisible){requestAnimationFrame(enter);return}g.startGame(__SAVE__);g.play.hud.toasts.length=0;g.engine.accumulator=0;g.engine.previousTime=0;g.canvas.focus({preventScroll:true});}enter()})();</script>"""


def cover(lang, version, css):
    en = lang == "en"

    def t(es, eng):
        return eng if en else es

    def visit(scene):
        return f"{scene}.html?idioma={lang}"

    title = t("De vuelta en ORBE", "Back at ORBE")
    rows = (
        (t("Chatarra", "Scrap"), 1, "#98785d"),
        (t("Hierro", "Iron"), 1, "#647c86"),
        (t("Cobre", "Copper"), 2, "#b16b41"),
        (t("Esquirla de iolita", "Iolite shard"), 3, "#8766aa"),
    )
    table = "".join(
        f'<tr><th><i aria-hidden="true" style="background:{colour}"></i>{name}</th><td>{n}</td></tr>'
        for name, n, colour in rows
    )
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#24373f"><link rel="icon" href="icon.png"><title>{title} · Voyager: Vestigios</title><style>{css}
.ledger{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(18px,4vw,58px);align-items:start;padding:18px 0 24px}}.ledger table{{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}}.ledger th,.ledger td{{padding:8px 0;text-align:left;border-bottom:1px solid #b9c2b9}}.ledger tr>:last-child{{text-align:right}}.ledger thead{{font:640 11px ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;color:#526461}}.ledger th i{{display:inline-block;width:9px;height:9px;margin:0 10px 0 3px;transform:rotate(45deg)}}.ledger p{{margin:0 0 .65em;color:#3f5559}}.ledger a{{font-weight:680}}.hero h1{{font-size:clamp(58px,7.2vw,96px)}}.scope img{{aspect-ratio:16/9}}.scope .led{{background:#ffc38c;border-color:#ffc38c}}@media(max-width:650px){{.ledger{{grid-template-columns:1fr}}.top>.mono{{display:none}}}}@media(orientation:landscape) and (max-height:430px){{.hero h1{{font-size:42px}}}}
</style></head><body><main><header class="top"><span class="brand"><i aria-hidden="true"></i>VOYAGER</span><span class="mono">{t('Cuaderno de campo','Field notes')} / 05</span><nav class="lang" aria-label="Language"><a href="index.html" {'aria-current="page"' if not en else ''}>ES</a><a href="en.html" {'aria-current="page"' if en else ''}>EN</a></nav></header>
<section class="hero"><div><p class="no">{t('Vestigios · Astillero A-01', 'Vestiges · A-01 shipyard')}</p><h1>{title}</h1><p class="intro">{t('Traes tres cobres del cofre de Nácar. Abre Canje y vende un lote: dos cobres se convierten en un crédito y el tercero vuelve contigo.', 'You brought three copper from the Nacre chest. Open Recycle and sell one lot: two copper buy a credit and the third stays in your pack.')}</p><nav class="tools"><a class="primary" href="{visit('canje')}">{t('Visitar el mostrador','Visit the counter')} →</a><a href="voyager-{version}.xdc" download>{t('Descargar XDC','Download XDC')} ↓</a></nav></div><figure class="scope"><div class="figline mono"><span><i class="led" aria-hidden="true"></i>{t('ORBE / Tarifas','ORBE / Exchange rates')}</span><span>A-01</span></div><a href="{visit('canje')}"><img src="03-orbe-{lang}.png" alt="{t('Pantalla de canje con el cobre seleccionado, tres unidades disponibles y saldo de cuatro créditos','Exchange screen with copper selected, three units available and a balance of four credits')}"></a><figcaption class="caption"><span>{t('Captura del juego','In-game capture')}</span><span>CR / 01</span></figcaption></figure></section>
<section><header class="ruler"><h2>{t('Qué vale un crédito','What earns one credit')}</h2><span class="mono">{t('Mochila de EVA','EVA’s pack')}</span></header><div class="ledger"><table><thead><tr><th>{t('Material','Material')}</th><th>{t('Unidades por 1 CR','Units per 1 CR')}</th></tr></thead><tbody>{table}</tbody></table><div><p>{t('En la visita empiezas ante el mostrador con 4 CR. Pulsa E, X del mando o B táctil y abre Canje. Seleccionar un material no vende nada. No se gastan favoritos ni se toca la bodega.', 'The visit starts at the counter with 4 CR. Press E, X on a pad or B on touch and open Recycle. Selecting a material never sells it. Starred stacks and ship cargo are not used.')}</p><p>{t('En L-07 y D-12 cada guardián deja 2 chatarras; en Nácar, 3. Pasa sobre los restos para recogerlos. Si no caben, puedes volver. No necesitas luchar para abrir un cofre.', 'Each guardian in L-07 and D-12 drops 2 scrap; those on Nacre drop 3. Walk over the pieces to collect them, or come back if your pack is full. You don’t need to fight to open a chest.')}</p><a href="{visit('cupula')}">{t('Entrar a D-12','Visit D-12')} →</a></div></div></section>
<details class="footnote"><summary>{t('De dónde salió esta mochila','Where the contents came from')}</summary><p>{t('La visita reproduce una partida de la semilla 82. EVA trajo dos hierros de D-12, tres cobres y dos cristales de Nácar, cinco chatarras de los dos guardianes y cuatro esquirlas de una veta de iolita. Las visitas son independientes de tus ranuras. En el juego completo guarda desde Pausa antes de cerrar.', 'The visit replays a seed 82 expedition. EVA brought two iron from D-12, three copper and two crystals from Nacre, five scrap from the two guardians and four shards mined from an iolite vein. Visits do not touch your save slots. In the full game, save from Pause before closing.')}</p></details>
<footer><span>VOYAGER: VESTIGIOS / WEBXDC {version}</span><nav class="legend"><a href="guardias-{lang}.html">{t('Guardianes','Guardians')}</a><a href="eva-{lang}.html">{t('Linterna','Headlamp')}</a><a href="nacar-{lang}.html">{t('Nácar','Nacre')}</a><a href="juego.html">{t('Juego completo','Full game')} ↗</a></nav></footer></main></body></html>"""
