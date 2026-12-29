#!/usr/bin/env python3
"""Verifica el paquete web estático y su servidor local después de `npm run build`."""

import importlib.util
import json
from pathlib import Path, PurePosixPath
import tempfile
import threading
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
PREFIX = f"voyager-{VERSION}-web/"
ARCHIVE = ROOT / "build" / "voyager-web.zip"


def main():
    if not ARCHIVE.is_file():
        raise SystemExit("Falta build/voyager-web.zip; ejecuta npm run build primero.")

    with zipfile.ZipFile(ARCHIVE) as web, zipfile.ZipFile(ROOT / "voyager.xdc") as xdc:
        assert web.testzip() is None, "ZIP web dañado"
        archive_names = web.namelist()
        names = set(archive_names)
        assert len(names) == len(archive_names), "Entradas duplicadas en el ZIP web"
        assert all(name.startswith(PREFIX) for name in names), "Entradas fuera de la carpeta de versión"
        for name in names:
            path = PurePosixPath(name)
            assert not path.is_absolute() and ".." not in path.parts, f"Ruta insegura: {name}"

        required = {
            "LEEME.md", "serve.py", "web/index.html", "web/icon.png",
            "web/webxdc.js", "web/manifest.toml", "web/docs/AUDIO-CREDITS.md",
            "web/assets/audio/manifest.json",
            "web/assets/audio/runtime/music/voyager-gm.sf3",
            "web/assets/audio/runtime/music/intro.mid",
            "web/assets/audio/vendor/spessasynth/spessasynth_processor.min.js",
        }
        missing = {name for name in required if PREFIX + name not in names}
        assert not missing, f"Faltan entradas web: {sorted(missing)}"
        expected = {
            PREFIX + "web/" + item.filename
            for item in xdc.infolist()
            if not item.is_dir() and item.filename != "webxdc.js"
        }
        expected.update({PREFIX + "web/webxdc.js", PREFIX + "serve.py", PREFIX + "LEEME.md"})
        assert names == expected, "El ZIP web contiene entradas inesperadas o incompletas"

        # Todos los recursos del XDC viajan bajo web/, salvo un eventual webxdc.js
        # del host, que la edición estática sustituye deliberadamente por uno vacío.
        for item in xdc.infolist():
            if item.is_dir() or item.filename == "webxdc.js":
                continue
            target = PREFIX + "web/" + item.filename
            assert target in names, f"Recurso XDC ausente en web: {item.filename}"
            assert web.read(target) == xdc.read(item.filename), f"Recurso distinto: {item.filename}"

        manifest = web.read(PREFIX + "web/manifest.toml").decode("utf-8")
        assert f'version = "{VERSION}"' in manifest
        html = web.read(PREFIX + "web/index.html").decode("utf-8")
        assert f'globalThis.VOYAGER_VERSION = "{VERSION}";' in html
        assert b"sendUpdate" not in web.read(PREFIX + "web/webxdc.js")
        instructions = web.read(PREFIX + "LEEME.md").decode("utf-8")
        assert "__VERSION__" not in instructions and VERSION in instructions

        with tempfile.TemporaryDirectory(prefix="voyager-web-test-") as tmp:
            web.extractall(tmp)
            script = Path(tmp) / PREFIX / "serve.py"
            spec = importlib.util.spec_from_file_location("voyager_web_server", script)
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            server = module.create_server(0)
            assert server.server_address[0] == "127.0.0.1"
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            base = f"http://127.0.0.1:{server.server_address[1]}/"
            try:
                paths = [
                    "", "index.html", "webxdc.js", "assets/audio/manifest.json",
                    "assets/audio/runtime/music/intro.mid",
                    "assets/audio/vendor/spessasynth/spessasynth_processor.min.js",
                ]
                for relative in paths:
                    with opener.open(base + relative, timeout=10) as response:
                        assert response.status == 200
                        assert response.headers.get("Cache-Control") == "no-cache"
                        body = response.read()
                        expected_name = relative or "index.html"
                        assert body == web.read(PREFIX + "web/" + expected_name), relative
                        if relative == "webxdc.js":
                            assert "javascript" in response.headers.get("Content-Type", "")
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=5)
                assert not thread.is_alive(), "El servidor no se detuvo"

    print("Web estática: ZIP, recursos XDC, rutas y servidor loopback. OK.")


if __name__ == "__main__":
    main()
