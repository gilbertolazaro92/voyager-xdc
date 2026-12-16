/** Pruebas de primer contacto: el reloj y los impactos son los del juego, no mocks de su IA. */
const A = require('node:assert/strict');
module.exports=({m,check})=>{
  const mod=n=>m['src/game/'+n+'.js'],{Flyer,Monocycle}=mod('patrol'),{wrap}=mod('util');
  const view={x:0,y:0,w:530,h:230}, hidden={x:440,y:0,w:300,h:230}, dt=1/60;
  function caseOf(T,zone='surface',base=258) {
    const wall=new Set(),p={width:2048,surfaceAt:()=>zone==='cave'?16:144,tileAt:(x,y)=>y>=9||wall.has(x+','+y)?1:0};
    const a=new T(p,{base,floor:144,phase:0,zone},T===Flyer?'D/'+zone+'/0':'R/'+zone+'/0');
    const e={x:200,y:144,w:16,h:40,damage:0,takeHit(n){this.damage+=n;}};
    const s={planet:p,ship:{free:true,doorFoot:1040},player:e,game:{audio:{tone(){}}}};
    const f={shots:0,add(){this.shots++;},spark(){this.shots++;}};
    return {e,s,f,a,p,wall, step:(v=view,n=1)=>{for(let i=0;i<n;i++)a.update(dt,s,f,v);}};
  }
  check('Iniciativa: umbrales exactos de 12,75 y 14 bloques; contacto sin espera, nunca a través de roca',()=>{
    for(const T of [Flyer,Monocycle]) for(const zone of ['cave','surface']) for(const sign of [-1,1]){
      const {a,e,s,f,wall}=caseOf(T,zone),d=T===Flyer?204:224;
      e.y=a.y+e.h*.48;e.x=a.x+sign*(d+.1);a.update(0,s,f,view);A.equal(a.state,'patrulla');
      e.x=a.x+sign*d;const middle=Math.floor((a.x+e.x)/32);for(let y=0;y<9;y++)wall.add(middle+','+y);
      a.update(0,s,f,view);A.equal(a.state,'patrulla');wall.clear();a.update(0,s,f,view);
      A.equal(a.state,'aviso');A.equal(a.wind,1);A.equal(f.shots,0);
    }
  });
  check('Iniciativa: cancelar en el último paso, reiniciar 60 pasos; la pausa de 1,65 s permanece al perder y recobrar contacto',()=>{
    for(const T of [Flyer,Monocycle]){
      const {a,f,step}=caseOf(T);step();A.equal(a.wind,1);step(view,59);A.equal(f.shots,0);
      step(hidden);A.equal(a.state,'patrulla');A.equal(a.wind,0);A.equal(f.shots,0);
      step();A.equal(a.wind,1);step(view,59);A.equal(f.shots,0);step();A.equal(f.shots,1);A.equal(a.delay,1.65);
      step(hidden,30);step(view,68);A.equal(a.state,'patrulla');step();A.equal(a.wind,1);
      step(view,59);A.equal(f.shots,1);step();A.equal(f.shots,2);
    }
  });
  check('Iniciativa: primer y último píxel del emisor en los cuatro bordes, incluido el cruce de la costura',()=>{
    for(const T of [Flyer,Monocycle]){
      const {a,s,e,f,p}=caseOf(T,'surface',8);e.x=wrap(a.x-75,p.width);
      const w=238,h=122,sx=a.x-(T===Monocycle?4:0),sy=a.y-(T===Monocycle?10:0);
      for(const [x,y,on] of [[-1,60,false],[0,60,true],[w,60,false],[w-1,60,true],[96,-1,false],[96,0,true],[96,h,false],[96,h-1,true]]){
        const v={x:wrap(sx-x,p.width),y:sy-y,w,h};a.update(0,s,f,v);A.equal(a.state,on?'aviso':'patrulla',JSON.stringify([x,y,on]));
        if(on)A.equal(a.wind,1);else A.equal(a.wind,0);
      }
      a.update(dt,s,f,null);A.equal(a.state,'patrulla');
    }
  });
  check('Iniciativa: rampa, hábitat y cabina protegen incluso al último paso; ni disparo ni espera artificial al salir',()=>{
    const {FieldCombat}=mod('field_combat'),{shelter}=mod('patrol');
    for(const T of [Flyer,Monocycle]) for(const where of ['rampa EVA','rampa emisor','hábitat EVA','hábitat emisor','cabina']){
      const {a,s,e,p}=caseOf(T);e.x=a.x-183;const field=new FieldCombat(p,null);
      field.robots=[a];field.refuge=(x,y)=>shelter(s,x,y);const step=n=>{while(n-->0)field.step(dt,s,view);};step(1);A.equal(a.wind,1);step(59);
      const focus=where.endsWith('EVA')?e:a;
      if(where.startsWith('rampa'))s.ship.doorFoot=focus.x;
      else if(where.startsWith('hábitat'))s.hab={x:focus.x,y:focus.y};else s.ship.free=false;
      step(1);A.equal(a.state,'patrulla');A.equal(a.wind,0);A.equal(field.bolts.length,0);A.ok(!a.beam);A.equal(e.damage,0);
      s.ship.doorFoot=1040;s.hab=null;s.ship.free=true;step(1);A.equal(a.wind,1);
    }
  });
};
