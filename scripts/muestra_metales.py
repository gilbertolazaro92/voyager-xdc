#!/usr/bin/env python3
"""Exporta la visita a A-01 (o M-01 en 0.52.6) en un HTML portátil; no altera el XDC ni requiere un servidor."""
import argparse, json, tomllib
from pathlib import Path
from zipfile import ZipFile
from probar_manada import ROOT, PROFILE
from cuaderno_canje import DESK_BOOT


def export(xdc, dest):
    with ZipFile(xdc) as z:
        raw=z.read('index.html').decode(); ver=tomllib.loads(z.read('manifest.toml').decode())['version']
    assert ver in ('0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8') and raw.count('<head>')==raw.count('</body>')==1
    bridge='<script src="webxdc.js"></script>'
    assert raw.count(bridge)==1
    if ver in ('0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8'):
        point=json.loads((ROOT/'test/fixtures/vestigios/mesa-orbe.json').read_text())
        assert point['yard']['node']=='A-01' and point['workshop']['credits']==4
    else:
        point=json.loads((ROOT/'test/fixtures/alcaudon/metales-m01.json').read_text())
        assert point['yard']['node']=='M-01' and point['alcaudon']['hull']==76
    data=json.dumps(point,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c')
    html=raw.replace('<head>','<head>'+PROFILE,1).replace(bridge,'<!-- Muestra local: sin puente de chat ni red. -->',1).replace('</body>',DESK_BOOT.replace('__SAVE__',data)+'</body>',1)
    dest.write_text(html,encoding='utf-8')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('dest',type=Path);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=p.parse_args();export(a.xdc,a.dest)
