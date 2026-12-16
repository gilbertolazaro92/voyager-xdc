#!/usr/bin/env python3
"""Vista de desarrollo del paquete real. No extrae archivos a disco ni exporta otro juego."""
import argparse
import io
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile
import tomllib

ROOT = Path(__file__).resolve().parents[1]

def routes(path):
    package = path.read_bytes()
    with ZipFile(io.BytesIO(package)) as z:
        version = tomllib.loads(z.read('manifest.toml').decode())['version']
        page = ('text/html; charset=utf-8', z.read('index.html'))
        icon = ('image/png', z.read('icon.png'))
    file = ('application/octet-stream', package)
    return version, {'/': page, '/index.html': page, '/icon.png': icon, '/favicon.ico': icon,
                     '/webxdc.js': ('application/javascript', b'/* Sin puente de chat en esta vista. */'),
                     '/voyager.xdc': file, f'/voyager-{version}.xdc': file}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--xdc', type=Path, default=ROOT/'voyager.xdc')
    p.add_argument('--host', default='127.0.0.1')
    p.add_argument('--port', type=int, default=8133)
    a = p.parse_args(); version, files = routes(a.xdc)
    class View(BaseHTTPRequestHandler):
        def reply(self, body):
            item = files.get(urlsplit(self.path).path)
            if item is None:
                self.send_error(404); return
            kind, raw = item
            self.send_response(200); self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(raw))); self.send_header('Cache-Control', 'no-store')
            if kind == 'application/octet-stream':
                self.send_header('Content-Disposition', f'attachment; filename="voyager-{version}.xdc"')
            self.end_headers()
            if body: self.wfile.write(raw)
        def do_GET(self): self.reply(True)
        def do_HEAD(self): self.reply(False)
    with ThreadingHTTPServer((a.host,a.port),View) as http:
        print(f'Voyager {version} · contenido del XDC · puerto {a.port}', flush=True)
        http.serve_forever()

if __name__ == '__main__': main()
