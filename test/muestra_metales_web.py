#!/usr/bin/env python3
"""Juega el HTML portátil en un iframe opaco sin red, almacenamiento del anfitrión ni puente webxdc."""
import argparse
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
sys.path.insert(0, str(ROOT/'scripts'))
from muestra_metales import export


def test(html):
    with sync_playwright() as pw:
        b=pw.chromium.launch();ctx=b.new_context(offline=True,viewport={'width':960,'height':540})
        p=ctx.new_page();issues=[]
        p.on('pageerror',lambda e:issues.append(str(e)))
        p.on('request',lambda r:issues.append(r.url) if r.url.startswith(('http:','https:','file:')) else None)
        p.set_content('<style>*{margin:0}iframe{width:100vw;height:100vh;border:0}</style><iframe sandbox="allow-scripts"></iframe>')
        p.locator('iframe').evaluate('(f,s)=>{f.srcdoc=s}',html.read_text());fr=p.locator('iframe').element_handle().content_frame()
        def wait(expr): fr.wait_for_function(expr,polling=30,timeout=10000)
        wait("window.fieldVisitIsolated && window.VOYAGER?.play.yard?.near() && !VOYAGER.portal?.active")
        assert fr.evaluate("origin==='null' && typeof webxdc==='undefined'")
        ver=fr.evaluate('VOYAGER.version');fr.locator('#game').focus();s='VOYAGER.play.'
        if ver in ('0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0'):
            assert fr.evaluate(s+"yard.near().to==='drum' && VOYAGER.play.workshop.credits===4")
            actions=[('e',"supplyModal?.kind==='shop'"),('ArrowDown',"supplyModal?.ix===4"),('Enter',"supplyModal?.kind==='orbeMetals'"),('ArrowDown',"supplyModal?.item==='iron' && VOYAGER.play.workshop.credits===4"),('Enter',"workshop.credits===2"),('ArrowUp',"supplyModal?.item==='copper' && VOYAGER.play.workshop.credits===2"),('Enter',"workshop.credits===1"),('Escape',"supplyModal?.kind==='shop'"),('Escape',"supplyModal===null")]
            expected=[1,3,4]
        else:
            assert ver=='0.52.6' and fr.evaluate(s+"yard.near().to==='coreCradle'")
            actions=[('e',"supplyModal?.kind==='shipyard'"),('ArrowDown',"supplyModal?.page==='shrike'"),('Enter',"supplyModal?.kind==='repair'"),('ArrowLeft',"supplyModal?.focus===2"),('Enter',"alcaudon.hull===100")]
            expected=[9,1,2]
        for key,state in actions:
            p.keyboard.press(key,delay=90);wait(s+state)
        assert fr.evaluate("[VOYAGER.play.workshop.credits,VOYAGER.play.inventario.count('iron'),VOYAGER.play.inventario.count('copper')]")==expected
        assert not issues,issues;b.close();print(ver,'· HTML portátil jugado sin red ni puente de chat en un iframe de origen opaco. Saldo, hierro y cobre:',expected,flush=True)


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--html',type=Path);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');args=a.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        html=args.html or Path(tmp)/'visita.html'
        if not args.html: export(args.xdc,html)
        test(html)
