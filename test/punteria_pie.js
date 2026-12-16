const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {footAngle,barrelAngle,assistedHand}=m['src/game/foot_aim.js'], d=Math.PI/180;
  const live=(a,dist=120)=>({hp:12,x:Math.cos(a*d)*dist,y:Math.sin(a*d)*dist});
  const go=(a,targets,vis=()=>true,face=1)=>footAngle(a*d,face,0,0,targets,(x,xx)=>xx-x,vis)/d;
  check('EVA: sólo tacto en mundo o mando controlan la ayuda; no mouse, teclado ni pinza',()=>{
    for(const v of ['mouse','keys','touch']) A.ok(!assistedHand({usingPad:false,sampler:{mode:v},touch:{active:true,aim:{down:false}}}));
    A.ok(assistedHand({usingPad:true}));const c={sampler:{mode:'touch'},touch:{active:true,aim:{down:true},pinch:null}};A.ok(assistedHand(c));c.touch.pinch=1;A.ok(!assistedHand(c));
  });
  check('EVA: cono suave, corrección limitada y sin memoria de un blanco al apartar la mira',()=>{
    const a=live(8);A.ok(go(0,[a])>4 && go(0,[a])<=6.001);A.equal(go(-9,[a]),-9);A.equal(go(0,[live(14)]),0);A.equal(go(0,[live(174)]),0);A.ok(go(0,[live(-6)])<0);
    for(let raw=-40;raw<=40;raw+=.25){const got=go(raw,[a]);A.ok(Math.abs(barrelAngle(got*d)-barrelAngle(raw*d))<=6*d+1e-7)}
    A.equal(go(0,[live(5,225)]),0);A.equal(go(0,[{...a,hp:0},{...a,sleeping:true},{...a,state:'inactiva'}]),0);A.equal(go(0,[a],()=>false),0);
  });
  check('EVA: si el más alineado está tras una pared, sólo se considera el visible; funciona hacia la izquierda',()=>{
    let front=live(3),other=live(-7);A.ok(go(0,[front,other])>0);A.ok(go(0,[front,other],a=>a!==front)<0);
    A.ok(go(0,[{hp:2,x:-100,y:12}],()=>true,-1)>0);
  });
};
