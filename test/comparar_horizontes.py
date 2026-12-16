#!/usr/bin/env python3
"""Misma muestra en dos XDC: control byte a byte de las superficies breves y censo de destinos reales en las largas."""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path
from statistics import median
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
ROOT=Path(__file__).resolve().parents[1]
def report(a,b):
    def key(r):return (r['root'],r['star'],r['id'])
    assert [key(r) for r in a]==[key(r) for r in b];assert len(set(map(key,b)))==len(b)
    old,new=[],[];sizes=Counter(); total=Counter();nm=0
    for x,y in zip(a,b):
        total[x['size']]+=1
        if x['w']==y['w']:
            assert x==y,(key(x),x,y)
            if y['kind']=='luna':nm+=1
            continue
        assert y['size'] in ('mediano','grande','enorme') and y['w']<=1024 and x['w']<y['w'];old.append(x);new.append(y);sizes[y['size']]+=1
    def count(r):return sum(r['by'].values())
    def metrics(q):
        return dict(anchura=sum(x['w'] for x in q),**{k:sum(x['by'][k] for x in q) for k in q[0]['by']},
             hallazgos=sum(map(count,q)),iolita=sum(x['io'] for x in q),termoxita=sum(x['heat'] for x in q),
             densidad=round(100*sum(map(count,q))/sum(x['w'] for x in q),3),
             primera=round(median(x['near'] for x in q if x['near'] is not None),1),con_hallazgo=sum(x['near'] is not None for x in q),a48=sum(x['near'] is not None and x['near']<=48 for x in q),hueco_mediano=median(x['gap'] for x in q))
    A,B=metrics(old),metrics(new);print('Sistemas',len({(r['root'],r['star']) for r in b}),'exteriores',len({(r['root'],r['star']) for r in b if r['star']!='G00'}),'cuerpos',len(b),'controles idénticos',len(b)-len(new),'lunas',nm);print('Total por tamaño:',dict(total),'Ampliados:',dict(sizes));print('Antes:',A);print('Ahora:',B);assert B['densidad']>=A['densidad'] and B['primera']<=A['primera'] and B['hallazgos']>A['hallazgos'];print('Más hallazgos sin contar menas ni enemigos; no se diluye la densidad ni se aleja la primera parada mediana.')
    return old,new
if __name__=='__main__':
    p=ArgumentParser(description=__doc__);p.add_argument('--base',type=Path,required=True);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');p.add_argument('--n',default=96,type=int);p.add_argument('--datos',type=Path);o=p.parse_args()
    with TemporaryDirectory() as d:
        from concurrent.futures import ThreadPoolExecutor
        def take(pair):
            f,label=pair;path=Path(d)/(label+'.html');dest=(o.datos or Path(d))/(label+'.json');dest.parent.mkdir(parents=True,exist_ok=True)
            with ZipFile(f) as z:path.write_bytes(z.read('index.html'))
            run(['node',str(ROOT/'test/censo_horizontes.js'),str(path),str(dest),str(o.n)],check=True);return json.loads(dest.read_text())
        with ThreadPoolExecutor(2) as workers:report(*workers.map(take,[(o.base,'antes'),(o.xdc,'ahora')]))
