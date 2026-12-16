#!/usr/bin/env python3
"""Prueba el mostrador desde una partida histórica con 4 CR. No llama a las funciones de compra, canje o reparación.
El caso de mochila llena usa una partida límite declarada; la ruta A-01 → M-01 sólo usa entradas del jugador.
"""
import argparse
import json
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from canje_web import load, save
from puestos_web import rect
from vestigios_web import raw


def record(name):
    return json.loads((ROOT/'test/fixtures'/(name+'.json')).read_text())


def balance(q):
    return q.r("[s.workshop.credits,s.inventario.count('iron'),s.inventario.count('copper')]")


def direction(q, name):
    if q.mode=='pad': q.pad({'Up':12,'Down':13,'Left':14,'Right':15}[name])
    else: q.key('Arrow'+name)


def accept(q, key, hold=False):
    if q.mode=='keys': q.key('Enter',60 if hold else 2)
    elif q.mode=='pad':
        if hold: q.r('btn(0,1);steps(60);btn(0,0);steps(2)')
        else: q.pad(0)
    else:
        q.hit(rect(key))
        if hold: q.tick(60)


def back(q):
    if q.mode=='keys': q.key('Escape')
    elif q.mode=='pad': q.pad(1)
    else: q.hit(rect('back'))


def choose(q, item):
    if q.mode=='touch': q.hit(rect('metal:'+item))
    elif q.r('s.supplyModal.item')!=item: direction(q,'Down')
    q.ok(f"s.supplyModal.item==='{item}'")


def geometry(q, expected):
    q.ok(f'''s.supplyModal.rects.length==={expected}&&s.supplyModal.rects.every((r,i,a)=>r.x>=0&&r.y>=0&&r.w>=20&&r.h>=16&&r.x+r.w<=g.renderer.width&&r.y+r.h<=g.renderer.height&&a.slice(i+1).every(b=>r.x+r.w<=b.x||b.x+b.w<=r.x||r.y+r.h<=b.y||b.y+b.h<=r.y))''')


def visit(b,f,mode,lang,shots,errors):
    q=Run(b,f,mode,errors,shots,stable_origin=True)
    if mode=='touch': q.p.set_viewport_size({'width':480,'height':255});q.r('g.resizeForViewport()')
    q.r('([v,l])=>{g.startGame(v);g.setLanguage(l);steps(5)}',[record('vestigios/mesa-orbe'),lang])
    q.ok("s.yard.near()?.to==='drum' && !s.alcaudon.issued")
    protected="JSON.stringify([s.bodega.toJSON(),s.inventario.slots.filter(a=>a&&!['iron','copper'].includes(a.id)),s.reactor,s.alcaudon,s.workshop.levels])"
    orig=q.r(protected); assert balance(q)==[4,2,3]
    q.act('B');geometry(q,5);q.photo('catalogo-'+mode+'-'+lang)
    if mode!='touch':direction(q,'Down')
    accept(q,'metals',True); geometry(q,4);q.ok("s.supplyModal.kind==='orbeMetals'&&s.supplyModal.item==='copper'")
    choose(q,'iron'); assert balance(q)==[4,2,3];q.photo('compra-'+mode+'-'+lang)
    # Volver con escape, B o el botón táctil, sin comprar el hierro seleccionado.
    back(q);q.ok("s.supplyModal.kind==='shop' && s.supplyModal.ix===4");assert balance(q)==[4,2,3]
    accept(q,'metals');choose(q,'copper');accept(q,'metalBuy',True)
    assert balance(q)==[3,2,4] and q.r('s.supplyModal.receipt')=={'id':'copper','units':1,'paid':1}
    accept(q,'metalBuy');assert balance(q)==[2,2,5]
    choose(q,'iron');assert balance(q)==[2,2,5];accept(q,'metalBuy',True);assert balance(q)==[0,3,5]
    assert q.r('s.supplyModal.receipt')=={'id':'iron','units':1,'paid':2};q.photo('recibo-'+mode+'-'+lang)
    # Faltan créditos: los dos botones de compra deniegan; no se regala material.
    for k in ['iron','copper']:
        choose(q,k);accept(q,'metalBuy');assert balance(q)==[0,3,5] and q.r('s.supplyModal.receipt') is None
    assert orig==q.r(protected);back(q);back(q);save(q,1);stamp=q.r('localStorage.getItem(g.saves.key)');load(q)
    assert balance(q)==[0,3,5] and q.r(protected)==orig and q.r('localStorage.getItem(g.saves.key)')==stamp
    q.ok("s.yard.node==='A-01' && !s.supplyModal");q.ctx.close()
    print(b.browser_type.name,mode,lang,'· 4 → 0 CR: dos cobres y un hierro; elegir, cancelar, mantener y recargar no duplican el cobro.',flush=True)


def full(b, f, errors):
    q=Run(b,f,'touch',errors,None,stable_origin=True)
    r=record('vestigios/mesa-orbe');r['inventory'].update(slots=['iron:1']+['stone:64']*15,favorites=[0]);r['cargo']['slots'][0]='iron:9'
    q.r('v=>{g.startGame(v);steps(4)}',r); snap="JSON.stringify([s.workshop,s.inventario.toJSON(),s.bodega.toJSON()])";pre=q.r(snap)
    q.act('B');q.hit(rect('metals'));q.hit(rect('metal:iron'));q.hit(rect('metalBuy'))
    q.ok("!s.supplyModal.receipt&&s.inventario.room('iron',true)===0&&s.inventario.room('iron')===63"); assert q.r(snap)==pre
    q.hit(rect('metal:copper'));q.hit(rect('metalBuy'));assert q.r(snap)==pre
    print('WebKit táctil · mochila llena con una pila favorita incompleta y espacio en bodega: ni entrega ni cobro.',flush=True)
    # Caso de regresión del catálogo: el kit sigue usando iolita, no los 4 CR ni los metales de EVA.
    r=record('vestigios/mesa-orbe');r['inventory']['slots'][4]='iolite:20';r['inventory']['slots'][10]='iolite:4';r['inventory']['favorites']=[10]
    q.r('v=>{g.startGame(v);steps(5)}',r);q.act('B');q.hit(rect('buy'))
    q.ok("!s.supplyModal&&s.yard.saleTime>0&&s.inventario.count('habkit')===1&&s.inventario.count('iolite')===4&&s.inventario.slots[10].fav")
    assert balance(q)==[4,2,3];q.tick(150);q.act('B');q.hit(rect('buy'));q.ok("s.supplyModal.kind==='shop' && s.inventario.count('habkit')===1");q.ctx.close();print('Kit N-01: 20 esquirlas libres, favoritos y CR intactos. No se repite la entrega.',flush=True)


def dock_route(b,f,current,base,errors):
    f.write_bytes(raw(base) if base else current)
    q=Run(b,f,'keys',errors,None,stable_origin=True)
    q.r('v=>{g.startGame(v);steps(5)}',record('alcaudon/armeria'));old=balance(q)
    assert old==[12,1,2] and q.r("s.yard.node==='M-02' && s.alcaudon.hull===76")
    if base:
        oldver=q.r("g.version");assert oldver in ("0.53.8","0.53.7","0.53.6","0.53.5","0.53.4","0.53.3","0.53.2","0.53.1","0.53.0","0.52.15","0.52.14","0.52.13","0.52.12","0.52.11","0.52.10","0.52.6","0.52.7","0.52.8","0.52.9");save(q,0);stamp=q.r('localStorage.getItem(g.saves.key)');prior=json.loads(stamp)[0];f.write_bytes(current);load(q);q.ok("g.version==='0.53.8'")
        assert q.r('localStorage.getItem(g.saves.key)')==stamp
        now=q.r('s.captureState()');assert all(prior[k]==now[k] for k in ('inventory','cargo','reactor','alcaudon','workshop','galaxy','cuerpo'))
    # Sólo hay metales favoritos al salir de la armería. Se pasa por las puertas; no se simulan el servicio ni el recorrido.
    for node in ['D0','H0','A','A-01']:q.door(node)
    q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x")
    q.ok("s.yard.near().to==='drum'");q.act('B');q.key('ArrowDown');q.key('Enter');q.key('Enter');q.key('ArrowDown');q.key('Enter')
    assert balance(q)==[9,2,3];q.key('Escape');q.key('Escape')
    for node in ['A','H0','D0','M-01']:q.door(node)
    q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-10");q.act('B');q.key('ArrowDown');q.key('Enter');q.ok("s.supplyModal.kind==='repair'");q.hit(rect('one'))
    assert balance(q)==[8,1,2];q.ok("s.alcaudon.hull===86 && s.inventario.slots.filter(a=>a?.fav).length===2");back(q);back(q);save(q,2);load(q)
    q.ok("s.alcaudon.hull===86&&s.yard.node==='M-01'&&s.inventario.slots[3].fav&&s.inventario.slots[4].fav")
    assert balance(q)==[8,1,2]
    if base: q.ok(f"g.saves.get(0).version==='{oldver}'&&g.saves.get(0).workshop.credits===12")
    q.ctx.close();print((f'Ranura {oldver} cargada sin reescribir. ' if base else '')+'A pie: M-02 → A-01 → M-01. Par comprado y utilizado; casco 76 → 86, 12 → 8 CR, favoritos intactos tras guardar.',flush=True)


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path,help='0.52.6 o 0.52.7 publicada');a.add_argument('--shots',type=Path);args=a.parse_args()
    if args.shots: args.shots.mkdir(exist_ok=True,parents=True)
    errors=[];current=raw(args.xdc)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';f.with_name('webxdc.js').touch();f.write_bytes(current)
        for name in ['chromium','webkit']:
            b=getattr(pw,name).launch()
            for mode,lang in ([('keys','es'),('pad','en')] if name=='chromium' else [('touch','en')]):visit(b,f,mode,lang,args.shots,errors)
            if name=='chromium':dock_route(b,f,current,args.base,errors)
            else:full(b,f,errors)
            b.close()
    assert not errors,errors;print('XDC sin red ni excepciones JavaScript.')
