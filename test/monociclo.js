const A=require('node:assert/strict');
module.exports=({m,check})=>{
 const mod=n=>m['src/game/'+n+'.js'], {Monocycle}=mod('patrol');
 const view={x:0,y:0,w:480,h:270};
 const make=()=>{const blocked=new Set(),p={width:1536,tileAt:(tx,ty)=>ty>=8&&tx>=5&&tx<25||blocked.has(tx+','+ty)?1:0,surfaceAt:()=>128},a=new Monocycle(p,{base:152,floor:128,zone:'surface',phase:0},'R/surface/0');const e={x:213,y:128,w:16,h:50,hp:100,takeHit(n){this.hp-=n;}},s={player:e,planet:p,ship:{free:true,doorFoot:720},game:{audio:{tone(){}}}},f={spark(){}};return {a,p,e,s,f,blocked};};
 check('R-1: gira sin caer en ambos bordes, conserva apoyo y no dibuja terreno',()=>{const {a}=make();let turns=0;for(let i=0;i<1500;i++){const d=a.facing;a.move(1/60);if(d!==a.facing)turns++;A.equal(a.y+a.ry,128);A.ok(a.x>=80&&a.x<400);}A.ok(turns>=2);});
 check('R-1: 60 pasos de aviso, un solo impacto de 18, esquiva, oclusión y refugios',()=>{
   for(const action of ['hit','rock','dodge','home','ramp']){const {a,p,e,s,f,blocked}=make();a.delay=0;a.update(1/60,s,f,view);A.equal(a.state,'aviso');A.equal(a.wind,1);
     if(action==='rock'){blocked.add('11,6');blocked.add('11,7');}if(action==='dodge')e.y-=55;if(action==='home')s.hab={x:e.x,y:e.y};if(action==='ramp')s.ship.doorFoot=e.x;
     for(let i=0;i<59;i++)a.update(1/60,s,f,view);A.equal(e.hp,100);a.update(1/60,s,f,view);A.equal(e.hp,action==='hit'?82:100,action);if(action==='rock')A.ok(a.line<32);
     for(let i=0;i<40;i++)a.update(1/60,s,f,view);A.equal(e.hp,action==='hit'?82:100);
   }
 });
};
