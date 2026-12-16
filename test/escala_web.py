#!/usr/bin/env python3
"""Carga sintética, no partida de visita: tres expediciones, 32 mundos de llegada minados por semilla; mide el código real de cruce y guardado."""
import argparse,json,tempfile,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT,Run,INIT
from pradera_web import unpack

BENCH='''seed=>{const M=k=>__modules['src/game/'+k+'.js'],P=M('world').Planet,original=P.prototype.generate;let count=0;P.prototype.generate=function(){count++;return original.call(this)};
try{g.state.seed=seed;g.state.planetType='normal';g.startGame();s.ship.arrive(s.player);s.reactor={v:2,installed:true,charge:100};s.abrirMapa();M('galaxy_ui').showGalaxy(s);
const lazy=count;for(let i=0;i<32;i++){s.galView.index=i;s.render(g.renderer);s.gesture.events.push({target:'detail'});s.updateStarMap(g.controls,1/60);s.render(g.renderer);M('galaxy_ui').backChart(s);}if(count!==lazy)throw Error('Survey allocated surfaces');
const tick=[],done=new Set(),fr=()=>{if(done.has(s.starId))return;done.add(s.starId);for(let x=0;x<128;x++){const tx=(x*17)%s.planet.widthTiles;s.planet.mine(tx,s.planet.heightMap[tx]);}};fr();for(const dest of s.atlas.stars){let guard=0;while(s.starId!==dest.id){if(guard++>32)throw Error('Bad itinerary');const from=s.atlas.byId[s.starId],to=M('bearings').firstLeg(s.atlas,from,s.atlas.byId[dest.id]);
// Sólo el banco: provisiona cristales de ensayo y usa la misma recarga manual y el mismo cobro que el juego.
s.inventario.add('termoxita',100);s.supplyModal={kind:'systems'};M('reactor_model').rechargeCore(s);s.supplyModal=null;s.abrirMapa();M('galaxy_ui').showGalaxy(s);s.galView.index=to.i;s.galView.detail={id:to.id,age:1};const t=performance.now(),before=count;
if(!M('jump_drive').engageDrive(s,to.id))throw Error('Jump rejected');tick.push(performance.now()-t);if(count!==before+1)throw Error('Wrong number of surfaces');s.updateViaje(2);fr();}}
if(done.size!==32)throw Error('Missing systems');return {count,ms:tick,holes:Object.values({...s.distant,[s.starId]:s.todoElProgreso()}).reduce((n,p)=>n+Object.values(p).reduce((k,b)=>k+(b.excavado?b.excavado.split(',').length:0),0),0)};
}finally{P.prototype.generate=original;}}'''

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a=p.parse_args();errors=[];times=[];holes=[]
    with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
        f=Path(t)/'game.html';f.with_name('webxdc.js').write_text('');unpack(a.xdc,f);b=pw.webkit.launch();q=Run(b,f,'touch',errors,None);r=q.r;q.p.set_viewport_size({'width':480,'height':255});r('g.applySize();steps(3)');
        for i,seed in enumerate([123456789,1971,7000001]):
            res=r(BENCH,seed);times.extend(res['ms']);holes.append(res['holes']);assert res['holes']>=32*128;q.r(f's.saveToSlot({i});void 0');q.ok(f'Object.keys(g.saves.get({i}).galaxy.away).length===31');
        sig=r('g.saves.slots.map(s=>[s.seed,s.galaxy.system,s.reactor.charge,JSON.stringify(s.galaxy.away).length])');size=r("[new Blob([localStorage.getItem(g.saves.key)]).size,new Blob([localStorage.getItem(g.saves.key+'.cross.1')]).size]");q.p.reload();r(INIT);assert r('g.saves.slots.map(s=>[s.seed,s.galaxy.system,s.reactor.charge,JSON.stringify(s.galaxy.away).length])')==sig;
        for i in range(3):r(f'g.startGame(g.saves.get({i}));steps(2)');q.ok('s.planet.rotos.size>=128&&Object.keys(s.distant).length===31');
        q.ctx.close();b.close()
    assert not errors,errors;print(json.dumps({'engine':'WebKit emulado 480x255','starsPerSeed':32,'holesPerSeed':holes,'manualSlotsBytesUTF8':size[0],'checkpointBytesUTF8':size[1],'transitions':len(times),'medianMs':round(statistics.median(times),1),'p95Ms':round(sorted(times)[int(.95*(len(times)-1))],1),'maxMs':round(max(times),1),'terrainCreatedDuringSurvey':0},ensure_ascii=False))
if __name__=='__main__':main()
