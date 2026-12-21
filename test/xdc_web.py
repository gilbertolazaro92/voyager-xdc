"""Extracción y servicio offline compartido por las pruebas del XDC actual.

No abre sockets: Playwright intercepta un origen https fijo y responde únicamente
con archivos extraídos del paquete. Así fetch, módulos ES y AudioWorklet usan las
mismas URLs relativas que dentro de Webxdc, sin red ni almacenamiento simulado.
"""
from __future__ import annotations

import mimetypes
from pathlib import Path, PurePosixPath
import tomllib
from urllib.parse import urlsplit, urlunsplit
from zipfile import ZipFile

REQUIRED_ENTRIES = frozenset({"index.html", "icon.png", "manifest.toml"})
DEFAULT_ORIGIN = "https://voyager.invalid/"


def _entry_parts(name: str) -> tuple[str, ...]:
    if not name or "\\" in name or "\x00" in name:
        raise AssertionError(f"Entrada ZIP insegura: {name!r}")
    path = PurePosixPath(name)
    if path.is_absolute() or ".." in path.parts or (path.parts and path.parts[0].endswith(":")):
        raise AssertionError(f"Entrada ZIP fuera del directorio de prueba: {name!r}")
    return path.parts


def extract_xdc(source: Path, destination: Path, bridge: str | None = "/* sin anfitrión */") -> dict:
    """Extrae todo el XDC y devuelve manifest.toml; no exige un conjunto cerrado."""
    source = Path(source)
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    with ZipFile(source) as archive:
        assert archive.testzip() is None, f"ZIP dañado: {source}"
        infos = archive.infolist()
        names = [info.filename for info in infos]
        assert len(names) == len(set(names)), f"Entradas ZIP duplicadas: {source}"
        for name in names:
            _entry_parts(name)
        missing = REQUIRED_ENTRIES - set(names)
        assert not missing, f"Faltan entradas obligatorias en {source}: {sorted(missing)}"
        for info in infos:
            target = destination.joinpath(*_entry_parts(info.filename))
            if info.is_dir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(archive.read(info))
    with (destination / "manifest.toml").open("rb") as stream:
        manifest = tomllib.load(stream)
    if bridge is not None:
        (destination / "webxdc.js").write_text(bridge, encoding="utf-8")
    return manifest


def _without_query(url: str) -> str:
    parts = urlsplit(url)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))


class OfflineSite:
    """Sirve un directorio extraído en un origen estable, sin escuchar sockets."""

    def __init__(self, context, root: Path, page: str = "index.html", origin: str = DEFAULT_ORIGIN):
        if not origin.endswith("/"):
            raise ValueError("origin debe terminar en /")
        self.origin = origin
        self.requests: list[str] = []
        self.use_root(root, page)
        context.route(origin + "**", self._reply)

    def use_root(self, root: Path, page: str = "index.html") -> str:
        """Cambia el paquete servido sin cambiar el origen ni su almacenamiento."""
        self.root = Path(root)
        files: dict[str, Path] = {}
        for path in self.root.rglob("*"):
            if path.is_file():
                relative = path.relative_to(self.root).as_posix()
                _entry_parts(relative)
                files[self.origin + relative] = path
        self.files = files
        self.url = self.origin + page
        assert self.url in self.files, f"No existe la página de prueba: {self.url}"
        return self.url

    def owns(self, url: str) -> bool:
        return _without_query(url) in self.files

    def is_external(self, url: str) -> bool:
        return url.startswith(("https:", "http:")) and not self.owns(url)

    def _reply(self, route) -> None:
        url = route.request.url
        self.requests.append(url)
        path = self.files.get(_without_query(url))
        if path is None:
            route.abort()
            return
        content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if path.suffix == ".js":
            content_type = "text/javascript"
        elif path.suffix == ".mid":
            content_type = "audio/midi"
        elif path.suffix == ".sf3":
            content_type = "application/octet-stream"
        route.fulfill(
            status=200,
            body=path.read_bytes(),
            content_type=content_type,
            headers={
                "Cache-Control": "no-store",
                # Un iframe sandbox tiene origen opaco: incluso los recursos del
                # propio XDC necesitan CORS para fetch, módulos y AudioWorklet.
                # Sólo se autoriza la lectura de archivos extraídos por este arnés.
                "Access-Control-Allow-Origin": "*",
            },
        )
