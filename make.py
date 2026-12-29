#!/usr/bin/env python3
"""Construye VOYAGER: HTML, icono, XDC y paquete web estático.

El HTML integra arte y código; los recursos de audio se cargan por URLs relativas
y se incluyen junto a manifiestos y licencias tanto en el XDC como en el ZIP web.
El HTML suelto no es autocontenido: debe distribuirse con sus recursos relativos.
"""
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import zipfile

import art

HERE = os.path.dirname(os.path.abspath(__file__))
# package.json usa SemVer; usuario, manifiesto, guardados y paquetes usan el nombre público.
with open(os.path.join(HERE, "package.json"), encoding="utf-8") as _pkg:
    _semver = json.load(_pkg)["version"]
_pre = re.fullmatch(r"1\.0\.0-pre\.(0|[1-9]\d{0,5})", _semver)
VERSION = ("pre-1.0" + ("." + _pre[1] if _pre[1] != "0" else "")) if _pre else _semver
UPDATE_NAME = "1.8"
APP_NAME = f"Voyager: {UPDATE_NAME}"

MANIFEST = f'''name = "{APP_NAME}"
description = "Exploración espacial en pixel art con audio licenciado y música MIDI/SF3 offline. / Pixel-art space exploration with licensed audio and offline MIDI/SF3 music."
version = "{VERSION}"
'''

# Orden de empaquetado: las dependencias deben ir antes de quien las usa.
SOURCES = [
    "src/core/diagnostics.js",
    "src/core/engine.js",
    "src/core/input.js",
    "src/core/renderer.js",
    "src/core/viewport.js",
    "src/core/effects.js",
    "src/core/foley_bank.js",
    "src/core/mixer.js",
    "src/core/audio.js",
    "src/core/i18n.js",
    "src/game/util.js",
    "src/game/fort_ground.js",
    "src/game/surface_extent.js",
    "src/game/texts.js",
    "src/game/edition.js",
    "src/game/assets.js",
    "src/game/inventory.js",
    "src/game/return_ledger.js",
    "src/game/standard_pad.js",
    "src/game/equipment_ink.js",
    "src/game/panel_ink.js",
    "src/game/controls.js",
    "src/game/orbital_climate.js",
    "src/game/world.js",
    "src/game/environment.js",
    "src/game/env_gear.js",
    "src/game/environment_ink.js",
    "src/game/water_flow.js",
    "src/game/ice_sheet.js",
    "src/game/ice_art.js",
    "src/game/water_field.js",
    "src/game/grotto_field.js",
    "src/game/cave_relief.js",
    "src/game/lava_art.js",
    "src/game/sound_events.js",
    "src/game/expedition_log.js",
    "src/game/pilot_livery.js",
    "src/game/pilot_tags.js",
    "src/game/eva_model.js",
    "src/game/alondra_model.js",
    "src/game/actor_terrain.js",
    "src/game/actor_fx.js",
    "src/game/boot_trail.js",
    "src/game/eva_upgrades.js",
    "src/game/liquid_suit.js",
    "src/game/scorch.js",
    "src/game/scorch_art.js",
    "src/game/liquid_suit_art.js",
    "src/game/player.js",
    "src/game/celestial.js",
    "src/game/land_ink.js",
    "src/game/upgrade_art.js",
    "src/game/tool.js",
    "src/game/probe_art.js",
    "src/game/pack_icons.js",
    "src/game/metal_loot.js",
    "src/game/salvage.js",
    "src/game/foot_aim.js",
    "src/game/robot_response.js",
    "src/game/field_combat.js",
    "src/game/wheel_art.js",
    "src/game/fortress.js",
    "src/game/blockade.js",
    "src/game/fort_inside.js",
    "src/game/patrol.js",
    "src/game/land_caves.js",
    "src/game/land_strata.js",
    "src/game/harvest_fx.js",
    "src/game/land_horizon.js",
    "src/game/render.js",
    "src/game/weather.js",
    "src/game/reentry.js",
    "src/game/land_flora.js",
    "src/game/vegetation.js",
    "src/game/prairie_sites.js",
    "src/game/thermoxite.js",
    "src/game/vesperite.js",
    "src/game/field_notes.js",
    "src/game/ice_beacon.js",
    "src/game/ice_beacon_art.js",
    "src/game/vestige_sites.js",
    "src/game/night_watch.js",
    "src/game/headlamp.js",
    "src/game/grotto_drip.js",
    "src/game/grotto_art.js",
    "src/game/cave_relief_art.js",
    "src/game/water_art.js",
    "src/game/watch_room.js",
    "src/game/headlamp_art.js",
    "src/game/night_art.js",
    "src/game/orbital_wreck.js",
    "src/game/vestige_chest.js",
    "src/game/fort_watch.js",
    "src/game/ship.js",
    "src/game/meadow_watch.js",
    "src/game/meadow_herd.js",
    "src/game/sail_route.js",
    "src/game/prairie_life.js",
    "src/game/prairie_art.js",
    "src/game/mining.js",
    "src/game/drill_run.js",
    "src/game/yard_plan.js",
    "src/game/gear_storage.js",
    "src/game/reactor_model.js",
    "src/game/alcaudon_model.js",
    "src/game/flight_supply.js",
    "src/game/flight_model.js",
    "src/game/cabinet.js",
    "src/game/mill.js",
    "src/game/boarding_ledger.js",
    "src/game/flight_route.js",
    "src/game/orbital_ink.js",
    "src/game/alcaudon_art.js",
    "src/game/interceptor_art.js",
    "src/game/orbital_fx.js",
    "src/game/flight_visual.js",
    "src/game/contact_art.js",
    "src/game/flight_rig.js",
    "src/game/boarding_art.js",
    "src/game/flight_art.js",
    "src/game/encounter_score.js",
    "src/game/flight_scene.js",
    "src/game/alcaudon_panel.js",
    "src/game/reactor_art.js",
    "src/game/yard_visit.js",
    "src/game/yard_hull.js",
    "src/game/supply_logic.js",
    "src/game/habitat.js",
    "src/game/return_anchor.js",
    "src/game/return_field.js",
    "src/game/return_art.js",
    "src/game/return_panel.js",
    "src/game/watch_art.js",
    "src/game/vestige_art.js",
    "src/game/wreck_art.js",
    "src/game/supply_art.js",
    "src/game/gear_book.js",
    "src/game/gear_panel.js",
    "src/game/workshop_panel.js",
    "src/game/vestige_panel.js",
    "src/game/port_counter.js",
    "src/game/exchange_panel.js",
    "src/game/orbe_metals.js",
    "src/game/cabinet_ui.js",
    "src/game/mill_art.js",
    "src/game/guardian_gate.js",
    "src/game/supply_ui.js",
    "src/game/live_motion.js",
    "src/game/yard_decks.js",
    "src/game/yard_scene.js",
    "src/game/yard_card.js",
    "src/game/chat_log.js",
    "src/game/comms_rail.js",
    "src/game/chat_desk.js",
    "src/game/place_card.js",
    "src/game/private_journal.js",
    "src/game/relation_log.js",
    "src/game/friend_book.js",
    "src/game/friend_port.js",
    "src/game/faction_log.js",
    "src/game/foe_log.js",
    "src/game/foe_siege.js",
    "src/game/faction_port.js",
    "src/game/foe_port.js",
    "src/game/faction_desk.js",
    "src/game/hand_trade.js",
    "src/game/hand_port.js",
    "src/game/private_port.js",
    "src/game/channels_desk.js",
    "src/game/pilot_roster.js",
    "src/game/active_desk.js",
    "src/game/pilot_radar.js",
    "src/game/handoff.js",
    "src/game/handoff_desk.js",

    "src/game/live_watch.js",
    "src/game/deck_radio.js",
    "src/game/expedition_digs.js",
    "src/game/dig_port.js",
    "src/game/flight_radio.js",
    "src/game/crew_desk.js",
    "src/game/starsystem.js",
    "src/game/atlas_chart.js",
    "src/game/galaxy.js",
    "src/game/fleet_log.js",
    "src/game/fleet_port.js",
    "src/game/fleet_console.js",
    "src/game/crew_link.js",
    "src/game/bearings.js",
    "src/game/course_log.js",
    "src/game/jump_drive.js",
    "src/game/galaxy_ui.js",
    "src/game/pad_guide.js",
    "src/game/colony_chart.js",
    "src/game/starmap_ui.js",
    "src/game/landing_radar.js",
    "src/game/pack_pointer.js",
    "src/game/cargo.js",
    "src/game/pack_ops.js",
    "src/game/inv_ui.js",
    "src/game/hud.js",
    "src/game/save_file.js",
    "src/game/saves.js",
    "src/game/save_desk.js",
    "src/game/slots_ui.js",
    "src/game/title_access.js",
    "src/game/title_signal.js",
    "src/game/flight_console.js",
    "src/game/settings_panel.js",
    "src/game/banco.js",
    "src/game/scene_title.js",
    "src/game/selene.js",
    "src/game/selene_art.js",
    "src/game/field_layout.js",
    "src/game/midi_music.js",
    "src/game/biome_music.js",
    "src/game/soundscape.js",
    "src/game/scene_game.js",
    "src/game/portal_art.js",
    "src/game/portal.js",
    "src/game/intro_state.js",
    "src/game/intro_score.js",
    "src/game/intro_type.js",
    "src/game/intro_cabin.js",
    "src/game/intro_land.js",
    "src/game/intro_film.js",
    "src/game/scene_intro.js",
]

# El modulo de arranque se ejecuta al final, no se registra.
ENTRY = "src/main.js"
AUDIO_MANIFEST_PATH = "assets/audio/manifest.json"
AUDIO_PROVENANCE_PATH = "assets/audio/provenance.json"
AUDIO_CREDITS_PATH = "docs/AUDIO-CREDITS.md"
MUSIC_MANIFEST_PATH = "assets/audio/music-manifest.json"

IMPORT_RE = re.compile(r'^\s*import\s+(?P<clause>\{[^}]+\})\s+from\s+["\'](?P<spec>[^"\']+)["\'];?\s*$', re.M)
EXPORT_RE = re.compile(r"^\s*export\s+(?=(?:async\s+)?(?:const|let|var|function|class)\b)", re.M)
EXPORT_NAME_RE = re.compile(
    r"^\s*export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)", re.M)


def resolve_path(base_rel, spec):
    """Resuelve un import relativo a una ruta del proyecto (posix)."""
    if not spec.startswith("."):
        return spec
    return os.path.normpath(os.path.join(os.path.dirname(base_rel), spec)).replace(os.sep, "/")


def parse_bindings(clause):
    """'a, b as c' -> [('a','a'), ('b','c')]"""
    out = []
    for part in clause.strip().strip("{}").split(","):
        part = part.strip()
        if not part:
            continue
        if " as " in part:
            src, dst = [p.strip() for p in part.split(" as ")]
        else:
            src = dst = part
        out.append((src, dst))
    return out


def prepare(rel):
    """Devuelve (codigo_sin_imports, requires, exports) de un modulo."""
    path = os.path.join(HERE, rel)
    if not os.path.exists(path):
        raise SystemExit("falta el modulo: " + rel)
    code = io.open(path, encoding="utf-8").read()

    requires = []
    def collect(m):
        target = resolve_path(rel, m.group("spec"))
        for src, dst in parse_bindings(m.group("clause")):
            requires.append((target, src, dst))
        return ""
    code = IMPORT_RE.sub(collect, code)

    exports = []
    for line in code.split("\n"):
        mm = EXPORT_NAME_RE.match(line)
        if mm:
            exports.append(mm.group(1))
    code = EXPORT_RE.sub(lambda m: m.group(0).replace("export ", "", 1), code)
    return code.strip(), requires, sorted(set(exports))


def indent(text, pad="  "):
    return "\n".join(pad + l if l.strip() else l for l in text.split("\n"))


def bundle_js():
    """Mini-empaquetador: cada modulo se evalua en su propio ambito y publica
    sus exportaciones en un registro, evitando colisiones de nombres."""
    chunks = ['var __modules = {};']
    publicados = {}

    def verificar(rel, requires):
        for target, src, _ in requires:
            if src not in publicados.get(target, ()):
                raise SystemExit(f'{rel}: {target} no exporta {src} antes de este módulo')

    for rel in SOURCES:
        code, requires, exports = prepare(rel)
        verificar(rel, requires)
        publicados[rel] = exports
        header = "\n".join(
            '  var %s = __modules["%s"]["%s"];' % (dst, target, src)
            for (target, src, dst) in requires
        )
        chunks.append(
            '/* ---- %s ---- */\n__modules["%s"] = (function () {\n%s%s\n\n%s\n\n  return { %s };\n})();'
            % (rel, rel,
               (header + "\n") if header else "",
               "",
               indent(code),
               ", ".join(exports))
        )

    entry_code, entry_req, _ = prepare(ENTRY)
    verificar(ENTRY, entry_req)
    header = "\n".join(
        '  var %s = __modules["%s"]["%s"];' % (dst, target, src)
        for (target, src, dst) in entry_req
    )
    chunks.append(
        '/* ---- %s (arranque) ---- */\n(function () {\n%s%s\n})();'
        % (ENTRY, (header + "\n") if header else "", indent(entry_code))
    )
    return "\n\n".join(chunks)


def check_js(code):
    tmp = os.path.join(HERE, ".bundle-check.js")
    io.open(tmp, "w", encoding="utf-8").write(code)
    try:
        res = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
    finally:
        os.remove(tmp)
    return res.returncode == 0, (res.stdout + res.stderr).strip()


def load_audio_manifest():
    """Valida el manifiesto, procedencia, hashes y créditos de los recursos de audio."""
    path = os.path.join(HERE, AUDIO_MANIFEST_PATH)
    if not os.path.isfile(path):
        raise SystemExit("falta el manifiesto de audio: " + AUDIO_MANIFEST_PATH)
    with io.open(path, encoding="utf-8") as f:
        manifest = json.load(f)
    prov_path = os.path.join(HERE, AUDIO_PROVENANCE_PATH)
    if not os.path.isfile(prov_path):
        raise SystemExit("falta la procedencia de audio: " + AUDIO_PROVENANCE_PATH)
    with io.open(prov_path, encoding="utf-8") as f:
        provenance_list = json.load(f)
    provenance = {}
    for entry in provenance_list:
        ident = entry.get("id")
        if not ident or ident in provenance:
            raise SystemExit(f"entrada de procedencia inválida o duplicada: {ident}")
        provenance[ident] = entry
    credits_path = os.path.join(HERE, AUDIO_CREDITS_PATH)
    if not os.path.isfile(credits_path) or os.path.getsize(credits_path) == 0:
        raise SystemExit("falta o está vacío el archivo de créditos: " + AUDIO_CREDITS_PATH)
    runtime = {}
    seen_sources = set()
    seen_paths = set()
    for family in ("effects", "beds", "tones"):
        for ident, record in manifest.get(family, {}).items():
            if not ident or ident in runtime:
                raise SystemExit(f"id de audio inválido o duplicado: {family}.{ident}")
            rel = record.get("path", "")
            if not rel.startswith("assets/audio/runtime/") or ".." in rel.split("/"):
                raise SystemExit(f"ruta de audio fuera del runtime: {ident}: {rel}")
            if rel in seen_paths:
                raise SystemExit("ruta de audio duplicada: " + rel)
            if record.get("license") not in ("CC0-1.0", "CC-BY-4.0"):
                raise SystemExit(f"licencia no permitida: {ident}: {record.get('license')}")
            source_id = (record.get("archive"), record.get("source"))
            if not all(source_id) or source_id in seen_sources:
                raise SystemExit(f"origen de audio inválido o duplicado: {ident}: {source_id}")
            full = os.path.join(HERE, rel)
            if not os.path.isfile(full) or os.path.getsize(full) == 0:
                raise SystemExit(f"falta o está vacío el recurso de audio: {ident}: {rel}")
            prov = provenance.get(ident)
            if not prov:
                raise SystemExit(f"falta procedencia para el recurso de audio: {ident}")
            if (prov.get("kind") != family or prov.get("path") != rel
                    or prov.get("license") != record.get("license")
                    or prov.get("source_archive") != record.get("archive")
                    or prov.get("source_file") != record.get("source")):
                raise SystemExit(f"procedencia desfasada para {ident}; regenera provenance.json")
            with open(full, "rb") as af:
                digest = hashlib.sha256(af.read()).hexdigest()
            if prov.get("output_sha256") != digest:
                raise SystemExit(f"hash SHA-256 inválido para {ident} ({rel})")
            seen_paths.add(rel)
            seen_sources.add(source_id)
            runtime[ident] = rel
    extra = sorted(set(provenance) - set(runtime))
    if extra:
        raise SystemExit("procedencia con entradas huérfanas: " + ", ".join(extra))
    return manifest, runtime


def _sha256_file(rel):
    full = os.path.join(HERE, rel)
    if not os.path.isfile(full) or os.path.getsize(full) == 0:
        raise SystemExit("falta o está vacío el recurso de música: " + rel)
    with open(full, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def load_music_manifest():
    """Valida los 13 MIDI, el sub-banco SF3 (MIT), spessasynth (Apache-2.0) y hashes SHA-256."""
    path = os.path.join(HERE, MUSIC_MANIFEST_PATH)
    if not os.path.isfile(path):
        raise SystemExit("falta el manifiesto de música: " + MUSIC_MANIFEST_PATH)
    with io.open(path, encoding="utf-8") as f:
        manifest = json.load(f)
    sf = manifest.get("soundfont") or {}
    eng = manifest.get("engine") or {}
    tracks = manifest.get("tracks") or {}
    if sf.get("license") not in ("MIT", "CC0-1.0", "CC-BY-4.0"):
        raise SystemExit(f"licencia de soundfont no permitida: {sf.get('license')}")
    if eng.get("license") not in ("Apache-2.0", "MIT", "BSD-3-Clause"):
        raise SystemExit(f"licencia de motor MIDI no permitida: {eng.get('license')}")
    if len(tracks) != 13:
        raise SystemExit(f"se esperaban 13 pistas MIDI, encontradas {len(tracks)}")
    def check_rel(rel):
        if not isinstance(rel, str) or not rel.startswith("assets/audio/") or ".." in rel.split("/"):
            raise SystemExit(f"ruta de música fuera de assets/audio/: {rel}")
        return rel
    bundle_files = []
    sf_path = check_rel(sf.get("path", ""))
    if _sha256_file(sf_path) != sf.get("outputSha256"):
        raise SystemExit("hash SHA-256 inválido para soundfont: " + sf_path)
    sf_lic = check_rel(sf.get("licensePath", ""))
    _sha256_file(sf_lic)
    bundle_files.extend([sf_path, sf_lic])

    client_path = check_rel(eng.get("clientPath", ""))
    proc_path = check_rel(eng.get("processorPath", ""))
    eng_lic = check_rel(eng.get("licensePath", ""))
    eng_notice = check_rel(eng.get("noticePath", ""))
    if _sha256_file(client_path) != eng.get("clientSha256"):
        raise SystemExit("hash SHA-256 inválido para cliente MIDI: " + client_path)
    if _sha256_file(proc_path) != eng.get("processorSha256"):
        raise SystemExit("hash SHA-256 inválido para worklet MIDI: " + proc_path)
    _sha256_file(eng_lic)
    _sha256_file(eng_notice)
    bundle_files.extend([client_path, proc_path, eng_lic, eng_notice])

    runtime_tracks = {}
    for ident, info in sorted(tracks.items()):
        t_path = check_rel(info.get("path", ""))
        if _sha256_file(t_path) != info.get("sha256"):
            raise SystemExit(f"hash SHA-256 inválido para MIDI {ident}: {t_path}")
        bundle_files.append(t_path)
        runtime_tracks[ident] = {"path": t_path, "loop": bool(info.get("loop", True))}
    runtime = {
        "engine": {"clientPath": client_path, "processorPath": proc_path},
        "soundfont": {"path": sf_path},
        "tracks": runtime_tracks,
    }
    return manifest, runtime, sorted(set(bundle_files))


def build_html():
    global VERSION
    os.makedirs(os.path.join(HERE, "build"), exist_ok=True)
    tpl = io.open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
    assets = art.build_assets()
    assets_json = json.dumps(assets, separators=(",", ":"), ensure_ascii=False)
    _, audio_runtime = load_audio_manifest()
    audio_json = json.dumps(audio_runtime, separators=(",", ":"), ensure_ascii=False)
    _, music_runtime, _ = load_music_manifest()
    music_json = json.dumps(music_runtime, separators=(",", ":"), ensure_ascii=False)
    js = ('globalThis.VOYAGER_VERSION = "%s";\n' % VERSION
          + 'globalThis.VOYAGER_AUDIO_ASSETS = ' + audio_json + ';\n'
          + 'globalThis.VOYAGER_MUSIC_ASSETS = ' + music_json + ';\n'
          + bundle_js())
    ok, msg = check_js(js)
    if not ok:
        raise SystemExit("error de sintaxis en el bundle:\n" + msg)
    # el arte tambien se deja suelto: los arneses de prueba lo leen de ahi
    with io.open(os.path.join(HERE, "build", "assets.json"), "w", encoding="utf-8") as f:
        f.write(assets_json)
    html = (tpl
            .replace("__ASSETS_JSON__", assets_json)
            .replace("__GAME_JS__", js)
            .replace("__VERSION__", VERSION)
            .replace("__APP_NAME__", APP_NAME))
    for name in ("index.html",):
        with io.open(os.path.join(HERE, name), "w", encoding="utf-8") as f:
            f.write(html)
    print("html: %.1f KB (arte %.1f KB, codigo %.1f KB)" % (
        len(html) / 1024, len(assets_json) / 1024, len(js) / 1024))
    return html


def build_icon():
    path = os.path.join(HERE, "icon.png")
    im = art.build_icon(512)
    im.convert("P", palette=art.Image.ADAPTIVE, colors=256).save(path, optimize=True)
    print("icono:", path, "%.1f KB" % (os.path.getsize(path) / 1024))
    return path


def build_xdc():
    out = os.path.join(HERE, "voyager.xdc")
    _, audio_runtime = load_audio_manifest()
    _, _, music_files = load_music_manifest()
    files = [
        "index.html", "icon.png", "manifest.toml", AUDIO_MANIFEST_PATH,
        AUDIO_PROVENANCE_PATH, AUDIO_CREDITS_PATH, MUSIC_MANIFEST_PATH,
        *sorted(set(audio_runtime.values())),
        *music_files,
    ]
    # Fechas y permisos constantes: dos builds con las mismas herramientas son comparables byte a byte.
    with zipfile.ZipFile(out, "w") as z:
        for name in files:
            item = zipfile.ZipInfo(name, (2026, 11, 18, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            if name == "manifest.toml":
                data = MANIFEST.encode("utf-8")
            else:
                full = os.path.join(HERE, name)
                if not os.path.isfile(full):
                    raise SystemExit("falta un recurso del paquete: " + name)
                with open(full, "rb") as f:
                    data = f.read()
            z.writestr(item, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    print("xdc: %.1f KB" % (os.path.getsize(out) / 1024), out)
    with zipfile.ZipFile(out) as z:
        print("  contenido:", z.namelist())
    return out


def build_web():
    """Empaqueta el mismo runtime del XDC para servirlo como web estática."""
    out = os.path.join(HERE, "build", "voyager-web.zip")
    root = f"voyager-{VERSION}-web"
    timestamp = (2026, 11, 18, 0, 0, 0)

    def write(target, name, data):
        info = zipfile.ZipInfo(name, timestamp)
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        target.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    with open(os.path.join(HERE, "docs", "WEB.md"), encoding="utf-8") as f:
        instructions = f.read().replace("__VERSION__", VERSION).encode("utf-8")
    with open(os.path.join(HERE, "scripts", "serve_web.py"), "rb") as f:
        server = f.read()

    with zipfile.ZipFile(os.path.join(HERE, "voyager.xdc")) as source, \
            zipfile.ZipFile(out, "w") as target:
        for item in source.infolist():
            if item.is_dir() or item.filename == "webxdc.js":
                continue
            write(target, f"{root}/web/{item.filename}", source.read(item.filename))
        write(target, f"{root}/web/webxdc.js",
              b"/* Edicion web estatica: no hay puente Webxdc. */\n")
        write(target, f"{root}/serve.py", server)
        write(target, f"{root}/LEEME.md", instructions)

    with zipfile.ZipFile(out) as package:
        if package.testzip() is not None:
            raise SystemExit("error de integridad en el paquete web")
    print("web: %.1f KB %s" % (os.path.getsize(out) / 1024, out))
    return out


def main():
    errs = art.validate()
    if errs:
        print("ERRORES DE ARTE:")
        for e in errs:
            print("  -", e)
        sys.exit(1)
    build_html()
    build_icon()
    build_xdc()
    build_web()
    print("VOYAGER %s listo (XDC + web estático)" % VERSION)


if __name__ == "__main__":
    main()
