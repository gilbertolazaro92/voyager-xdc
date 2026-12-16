"""Ruta por la pausa visible. No abrir ChatDesk mediante APIs del arnés."""


def pause(q):
    if q.r("s.paused"):
        return
    # Un salto entre estrellas termina en el mapa. Salir de su ficha antes de pedir Pausa, como en el juego.
    for _ in range(4):
        if not q.r("s.mapaAbierto && !s.viaje"):
            break
        if q.mode == "keys":
            q.key("Escape")
        elif q.mode == "pad":
            q.pad(1)
        else:
            q.hit("s.survey?.dismiss || s.chartUi.back || s.mapClose")
    if q.mode == "keys":
        q.key("Escape")
    elif q.mode == "pad":
        q.pad(9)
    elif q.r("!!(s.viaje||s.air||s.returning)"):
        q.p.locator("#mailPause").tap()
        q.tick(3)
    else:
        q.hit(
            's.yard?.keys?.find(x=>x.key==="P") || s.inside?.keys?.find(x=>x.key==="P") || g.touch.buttons.P'
        )
    q.ok('s.paused && s.pauseMode==="root"')


def choice(q, id):
    index = q.r("x=>s.pauseOptions().findIndex(v=>v.id===x)", id)
    assert index >= 0
    if q.mode == "touch":
        q.hit(f"s.pauseRects[{index}]")
    else:
        for i in range(9):
            if q.r("s.pauseIndex") == index:
                break
            if q.mode == "pad":
                q.pad(13)
            else:
                q.key("ArrowDown")
        q.ok("s.pauseIndex===" + str(index))
        if q.mode == "pad":
            q.pad(0)
        else:
            q.key("Enter")


def enter_desk(q):
    pause(q)
    choice(q, "chat")
    q.ok('s.paused && g.crew.chatDesk.active && g.crew.chatDesk.mode==="home"')


def flight_back(q):
    if q.r("g.crew.chatDesk.active"):
        if q.mode == "keys":
            q.key("Escape")
        elif q.mode == "pad":
            q.pad(1)
        else:
            q.p.locator("#wireClose").tap()
            q.tick(3)
    if q.r("s.paused"):
        choice(q, "resume")
    q.ok("!s.paused && !g.crew.chatDesk.active")
