const A = require('node:assert/strict');
module.exports = ({m, game, check}) => {
  const M = k => m['src/game/'+k+'.js'];
  const {hasRoof, exposureAt, ambientProfile, firstSurvey, surveyOf} = M('environment');
  const {Planet,TILE:T} = M('world'), {makeGalaxy,systemFor} = M('galaxy'), v=game.version;
  const eva = (x,y) => ({x:x*T,y:y*T,w:16,h:49.6});
  function cutaway() {
    const w=16,h=26,p=Object.assign(Object.create(Planet.prototype),{width:w*T,widthTiles:w,heightTiles:h,height:h*T,
      tiles:new Uint8Array(w*h),heightMap:new Int16Array(w).fill(6),surfaceY:new Int16Array(w).fill(6*T),
      crustY:new Int16Array(w).fill(6*T),rotos:new Set()});
    p.tiles.fill(3,w*6);return p;
  }
  check('ambiente: cueva natural sin excavar y cielo abierto; no confundir profundidad ni noche con techo',()=>{
    const p=new Planet({seed:82,type:'frozen',widthTiles:192});let cave;
    for(let i=0;i<p.widthTiles&&!cave;i++)for(let j=p.heightMap[i]+5;j<p.heightTiles-3;j++){
      if(p.tileAt(i,j)&&[1,2,3,4].every(d=>!p.tileAt(i,j-d))){cave=eva(i+.5,j);break;}
    }
    A.ok(cave);for(const dx of [0,p.width,-p.width]) A.ok(hasRoof(p,{...cave,x:cave.x+dx}));
    A.equal(hasRoof(p,{...cave,y:p.surfaceAt(cave.x)}),false);A.equal(p.rotos.size,0);
  });
  check('ambiente: galería excavada, borde del traje y costura cilíndrica; al romper el techo cambia en ese instante',()=>{
    const p=cutaway();for(const x of [-1,0,1,2])for(let j=x===1||x===2?6:7;j<19;j++)p.mine(x,j);
    const covered=eva(0,19),hole=eva(1.5,19),edge=eva(.99,19);
    A.equal(exposureAt({planet:p,player:covered}),'covered');A.equal(hasRoof(p,hole),false);A.equal(hasRoof(p,edge),false);
    const edits=p.rotos.size;for(let n=0;n<120;n++)A.ok(hasRoof(p,covered));A.equal(p.rotos.size,edits);
    A.equal(p.crustY[1],6*T);A.equal(p.surfaceAt(hole.x),19*T);p.mine(-1,6);A.equal(hasRoof(p,covered),false);A.equal(hasRoof(p,eva(.5,19)),true);
  });
  check('ambiente: sólo la placa de hielo con colisión puede ser techo bajo el agua; el líquido no sella',()=>{
    const p=cutaway(),e=eva(4.5,19);for(let j=6;j<19;j++)p.mine(4,j);
    p.water={};A.equal(hasRoof(p,e),false);const key=4+10*p.widthTiles;p.sheet={cols:new Map([[4,{lid:key}]])};
    A.equal(exposureAt({planet:p,player:e}),'covered');A.equal(hasRoof(p,eva(4.5,10)),false);p.sheet.cols.get(4).lid=-1;A.equal(hasRoof(p,e),false);
  });
  check('ambiente: nave, rampa, esclusa, camarote y ruinas. Un interior desconocido no hereda el sello',()=>{
    const s={planet:cutaway(),player:eva(4.5,6),ship:{phase:'outside',aboard:false}};
    A.equal(exposureAt(s),'exposed');for(const phase of ['closing','opening'])A.equal(exposureAt({...s,ship:{phase,aboard:true}}),'covered');
    A.equal(exposureAt({...s,ship:{phase:'flight',aboard:true}}),'sealed');
    for(const room of ['lock','bunk'])A.equal(exposureAt({...s,hab:{},inside:{room}}),'sealed');
    for(const room of ['lab','dome'])A.equal(exposureAt({...s,inside:{site:'ruina',room}}),'covered');
    A.equal(exposureAt({...s,inside:{room:'pasarela'}}),'covered');A.equal(exposureAt({...s,inside:{orbital:'N',room:'collar'}}),'sealed');
    A.equal(exposureAt({...s,yard:{}}),'sealed');
  });
  check('ambiente: órbitas reales de 32 estrellas, inicio real protegido sólo en Sol, lunas sin clima hostil e interior no siempre radiactivo',()=>{
    const seen=new Set(),radio=new Set();let homeWaste=false,farEntry=false;
    for(const seed of [1,17,37,82,132,1049,9999,43210]) for(const st of makeGalaxy(seed).stars){
      const sys=systemFor(st,'normal');for(const b of sys.bodies){const before=JSON.stringify(b),a=ambientProfile(sys,b,st.id,v);seen.add(a);A.equal(a,ambientProfile(sys,b,st.id,v));A.equal(JSON.stringify(b),before);
        if(st.id==='G00'&&b.id===sys.inicio){A.equal(a,'envHome');if(b.type!=='garden')homeWaste=true;}
        else if(b.kind==='luna'||b.type==='garden') A.equal(a,'envQuiet');
        else if(b.type==='frozen')A.equal(a,'envCold');
        else {A.ok(['envRad','envHot'].includes(a));if(a==='envRad'){A.ok(b.dist<sys.band.inner && b.dist<=(sys.band.near+sys.band.inner)/2);radio.add(st.id);}}
        if(st.id!=='G00'&&b.id===sys.inicio&&['envCold','envHot','envRad'].includes(a))farEntry=true;
      }
      if(sys.yard)A.equal(ambientProfile(sys,sys.yard,st.id,v),null);
    }
    A.deepEqual([...seen].sort(),['envCold','envHome','envHot','envQuiet','envRad'].sort());A.ok(homeWaste&&farEntry&&radio.size>=5);
  });
  check('ambiente: sólo la primera llegada real asigna edición; al regrabar, regresar o reanudar un salto no se moderniza un mundo previo',()=>{
    for(const old of [{},{hab:{name:'FARO'}},{envSince:'no'},{envSince:'0.53.8'}])A.equal(firstSurvey(old,null,v),null);
    A.equal(firstSurvey(undefined,null,v),v);A.equal(firstSurvey(null,{version:v,excavado:'6x8'},v),null);
    A.equal(firstSurvey(null,{version:'0.53.8',entry:{v:1}},v),null);A.equal(firstSurvey(null,{version:v,entry:{v:1}},v),v);
    A.equal(firstSurvey({envSince:'0.54.0'},null,'0.54.7'),'0.54.0');A.equal(firstSurvey({}, {version:v,entry:{v:1}},v),null);
  });
  check('ambiente: la ficha sólo lee el progreso de la estrella seleccionada; dos P0 no comparten pasado',()=>{
    const sys={inicio:'P3',band:{near:60,inner:120}},b={id:'P0',kind:'planeta',type:'scorched',zone:'hot',dist:104,seed:2};
    const s={sistema:sys,cuerpo:{id:'P3'},starId:'G00',progreso:{P0:{excavado:'3x6'}},distant:{G01:{}},game:{version:v},get planet(){throw Error('consulta del terreno en el Atlas');}};
    A.equal(surveyOf(s,b),'envPrior');const other={sistema:sys,cuerpo:{id:'P3'},starId:'G01',progreso:s.distant.G01,distant:{G00:s.progreso},game:s.game};
    A.equal(surveyOf(other,b),'envHot');A.deepEqual(s.distant.G01,{});other.cuerpo=b;other.envSince=null;A.equal(surveyOf(other,b),'envPrior');
  });
  check('ambiente: una ranura anterior con visita de otra estrella mantiene su mina al cargar; una consulta no registra un planeta gemelo',()=>{
    const s=game.play;game.state.seed=82;game.startGame();const save=s.captureState();save.version=save.createdWith='0.53.8';
    for(const rec of Object.values(save.progreso))delete rec.envSince;
    const home=save.cuerpo, remote=s.atlas.stars.find(st=>st.i>0&&systemFor(st,'normal').porId.P0.zone==='hot');
    const sys=systemFor(remote,'normal'),start=sys.porId.P0;save.galaxy={v:1,system:remote.id,away:{G00:save.progreso}};
    save.cuerpo=start.id;delete save.player.x;delete save.player.y;save.progreso={P0:{excavado:'2x160'}};save.excavado='2x160';const before=JSON.stringify(save);
    game.startGame(save);A.equal(s.envSince,null);A.equal(s.planet.tileAt(2,160),0);A.equal(surveyOf(s,s.cuerpo),'envPrior');
    const target=s.sistema.bodies.find(b=>b.kind==='planeta'&&b.id!=='P0'&&b.type==='frozen');s.openSurvey(target);A.equal(s.survey.ambient,'envCold');A.equal(s.progreso[target.id],undefined);
    s.cargarCuerpo(target,true);A.equal(s.envSince,v);const write=s.captureState();A.equal(write.progreso[target.id].envSince,v);A.equal(write.progreso.P0.envSince,undefined);A.equal(write.galaxy.away.G00[home].envSince,undefined);A.equal(JSON.stringify(save),before);
  });
};
