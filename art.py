# -*- coding: utf-8 -*-
"""Arte estático de Voyager: marca, icono y tipografía bitmap.

El terreno no sale de aquí: se compone por código en `src/game/land_strata.js`
(Strata). Los actores también se dibujan en Canvas.
"""
import base64
import io
import os

from PIL import Image

from font import FONT
from font_extra import FONT_EXTRA

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")

# ------------------------------------------------------------------ logotipo e icono

def build_logo():
    """Logotipo VOYAGER del menu principal, ya recortado y en rejilla de pixel."""
    return Image.open(os.path.join(ASSETS, "logo.png")).convert("RGBA")


def build_cloud():
    """Sprite de nube aprobado para 1.7.1, reducido y guardado con transparencia."""
    return Image.open(os.path.join(ASSETS, "cloud.png")).convert("RGBA")


def build_satellite():
    """Sprite 2D de defensa, seleccionado y recortado con alfa real."""
    return Image.open(os.path.join(ASSETS, "satellite-defense.png")).convert("RGBA")


def build_fortress_station():
    """Sprite lateral transparente de la estación abandonada del jefe final."""
    return Image.open(os.path.join(ASSETS, "fortress-station.png")).convert("RGBA")


def build_fortress_cannon():
    """Cañón lateral con zapata de montaje, recortado para anclarlo al casco."""
    return Image.open(os.path.join(ASSETS, "fortress-cannon.png")).convert("RGBA")


def build_icon(size=512):
    """Icono del webxdc: portal de metal oxidado sobre fondo de estrellas.

    El maestro se guarda a 128x128 (rejilla real de pixel art) y se escala
    con vecino mas cercano, asi el icono nunca se difumina.
    """
    master = Image.open(os.path.join(ASSETS, "icon.png")).convert("RGB")
    if size == master.width:
        return master.copy()
    return master.resize((size, size), Image.NEAREST).convert("RGB")


def png_data_uri(im):
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


# ------------------------------------------------------------------ salida

def build_assets():
    font = {}
    merged = dict(FONT)
    merged.update(FONT_EXTRA)
    for ch, glyph in merged.items():
        font[ch] = glyph.split("\n")
    logo = build_logo()
    cloud = build_cloud()
    satellite = build_satellite()
    fortress_station = build_fortress_station()
    fortress_cannon = build_fortress_cannon()
    return {
        "font": font,
        "logo": png_data_uri(logo),
        "logoSize": list(logo.size),
        "cloud": png_data_uri(cloud),
        "cloudSize": list(cloud.size),
        "satellite": png_data_uri(satellite),
        "satelliteSize": list(satellite.size),
        "fortressStation": png_data_uri(fortress_station),
        "fortressStationSize": list(fortress_station.size),
        "fortressCannon": png_data_uri(fortress_cannon),
        "fortressCannonSize": list(fortress_cannon.size),
    }


def validate():
    errs = []
    a = build_assets()

    if set(a) != {"font", "logo", "logoSize", "cloud", "cloudSize", "satellite", "satelliteSize", "fortressStation", "fortressStationSize", "fortressCannon", "fortressCannonSize"}:
        errs.append("arte inesperado: %s" % sorted(a))
    if not a["font"] or not a["logo"].startswith("data:image/png;base64,"):
        errs.append("falta la tipografía o el logotipo")
    satellite = build_satellite()
    station = build_fortress_station()
    cannon = build_fortress_cannon()
    if (not a["satellite"].startswith("data:image/png;base64,")
            or a["satelliteSize"] != [64, 40]
            or satellite.getchannel("A").getextrema() != (0, 255)):
        errs.append("sprite del satélite inválido o sin transparencia")
    if (a["fortressStationSize"] != [256, 96]
            or station.getchannel("A").getextrema() != (0, 255)):
        errs.append("sprite de la estación inválido o sin transparencia")
    if (a["fortressCannonSize"] != [48, 40]
            or cannon.getchannel("A").getextrema() != (0, 255)):
        errs.append("sprite del cañón inválido o sin transparencia")
    for path in ("logo.png", "icon.png", "cloud.png", "satellite-defense.png", "fortress-station.png", "fortress-cannon.png"):
        if not os.path.exists(os.path.join(ASSETS, path)):
            errs.append("falta assets/%s" % path)
    return errs


if __name__ == "__main__":
    e = validate()
    print("errores:", e if e else "ninguno")
