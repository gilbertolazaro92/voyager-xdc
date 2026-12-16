#!/usr/bin/env python3
"""Sirve el HTML exacto del adjunto. Sin partida de muestra, reinicios de estado ni red externa."""
import argparse,re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile
import tomllib

ROOT=Path(__file__).resolve().parents[1]
def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--port',type=int,default=8103);ap.add_argument('--muestra',type=Path,help='MP3 opcional del vuelo real; se sirve aparte del juego en /primer-vuelo.mp3');a=ap.parse_args()
    with ZipFile(a.xdc) as z:
        html=z.read('index.html');icon=z.read('icon.png');version=tomllib.loads(z.read('manifest.toml').decode())['version']
    name=f'voyager-{version}.xdc';game=a.xdc.read_bytes()
    data={'/':('text/html; charset=utf-8',html),'/index.html':('text/html; charset=utf-8',html),'/webxdc.js':('text/javascript',b'/* No messenger bridge in this browser. */'),'/favicon.ico':('image/png',icon),'/'+name:('application/octet-stream',game)}
    if a.muestra:data['/primer-vuelo.mp3']=('audio/mpeg',a.muestra.read_bytes())
    class Handler(BaseHTTPRequestHandler):
        def send(self,body):
            path=urlsplit(self.path).path
            if path not in data:self.send_error(404);return
            mime,content=data[path];total=len(content);start,end,status=0,total-1,200
            if path=='/primer-vuelo.mp3' and self.headers.get('Range'):
                m=re.fullmatch(r'bytes=(\d*)-(\d*)',self.headers.get('Range').strip())
                if m and (m[1] or m[2]):
                    start=int(m[1]) if m[1] else max(0,total-int(m[2]))
                    end=min(total-1,int(m[2])) if m[1] and m[2] else total-1
                if not m or not (m[1] or m[2]) or not 0<=start<=end<total:
                    self.send_response(416);self.send_header('Content-Range',f'bytes */{total}');self.end_headers();return
                status=206
            self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(end-start+1));self.send_header('Cache-Control','no-store')
            if path=='/primer-vuelo.mp3':self.send_header('Accept-Ranges','bytes')
            if status==206:self.send_header('Content-Range',f'bytes {start}-{end}/{total}')
            if path=='/'+name:self.send_header('Content-Disposition',f'attachment; filename="{name}"')
            self.end_headers()
            if body:self.wfile.write(content[start:end+1])
        def do_GET(self):self.send(True)
        def do_HEAD(self):self.send(False)
    print(f'VOYAGER {version}: juego integrado en :{a.port}/ · /{name}',flush=True);ThreadingHTTPServer(('0.0.0.0',a.port),Handler).serve_forever()
if __name__=='__main__':main()
