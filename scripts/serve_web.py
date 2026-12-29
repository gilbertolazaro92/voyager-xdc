#!/usr/bin/env python3
"""Sirve la edición web de VOYAGER en loopback, sin dependencias externas."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class StaticHandler(SimpleHTTPRequestHandler):
    """Evita que una versión anterior quede fijada en la caché del navegador."""

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def create_server(port=8080):
    """Crea un servidor local para el directorio web junto a este script."""
    root = Path(__file__).resolve().parent / "web"
    if not (root / "index.html").is_file():
        raise RuntimeError(
            "No se encontró web/index.html. Ejecuta serve.py desde el paquete web extraído."
        )
    handler = partial(StaticHandler, directory=str(root))
    return ThreadingHTTPServer(("127.0.0.1", port), handler)


def main():
    parser = argparse.ArgumentParser(
        description="Sirve VOYAGER web solamente en 127.0.0.1 (loopback)."
    )
    parser.add_argument("--port", type=int, default=8080, help="puerto local; 0 elige uno libre")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("--port debe estar entre 0 y 65535")

    try:
        server = create_server(args.port)
    except (OSError, RuntimeError) as exc:
        parser.exit(1, f"No se pudo iniciar VOYAGER web: {exc}\n")

    with server:
        port = server.server_address[1]
        print(f"VOYAGER web: http://localhost:{port}/", flush=True)
        print("Servidor limitado a 127.0.0.1. Pulsa Ctrl+C para detenerlo.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServidor detenido.", flush=True)


if __name__ == "__main__":
    main()
