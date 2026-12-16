/** 1.7.31 · Combate y cofres DENTRO de la estación fortaleza.
 *
 * El recorrido a pie (`yard_visit.js`) conserva el control lateral y la generación
 * determinista de puertas, pero ahora cada módulo alberga enemigos y ambos pasillos
 * patrullan. Las salas se sellan mientras el combate está vivo.
 *
 *  - **Sin apuntar**: el vigía se planta en su sala y dispara al traje cuando lo tiene a
 *    tiro. Se responde con el gatillo del traje, en el modo FUEGO de siempre, con el
 *    mismo daño y el mismo sobrecalentamiento del cargador (1.6.0).
 *  - **Lo derrotado no se repite**: la sala o corredor limpio se apunta en la ficha del cuerpo.
 *  - **Botín propio**: munición del Alcaudón y una pieza rara por cofre (`fortBox`).
 *
 * Todo el estado del combate es derivable del registro guardado; lo efímero (el pulso en
 * vuelo, el fogonazo) vive aquí y nunca entra en la partida.
 */
import { clamp } from "./util.js";
import { strikeSuit, SHOT_DAMAGE, SUIT_BOLT_SPEED, SUIT_BOLT_LIFETIME, HOSTILE_BOLT_SPEED, HOSTILE_BOLT_LIFETIME } from "./field_combat.js";
import { BURST_TIME, burstInk } from "./robot_response.js";
import { SpriteEVA } from "./eva_model.js";
import { puntaHerramienta } from "./tool.js";
import { GUARD_HP, fortGuards, fortChests, openedBoxes, cleanedRooms, markInside, fortBoxRemaining, saveFortBoxRemaining, fortLoot as readFortLoot, saveFortLoot, rollFortLoot } from "./fort_inside.js";
import { ITEMS } from "./inventory.js";

/** Alcance del vigía y su cadencia. Mismas cifras que el centinela de ruinas. */
export const RANGE = 78 * 1.1;
export const HIT = 16;
// Mantiene el mismo factor que DECK_EVA_SCALE sin introducir un ciclo fort_watch ↔ yard_plan.
const FORT_EVA_SCALE = 0.7;
const WIND = 0.62,
  REST = 0.78,
  PULSE = 420,
  REACH = 96;

/**
 * Guarnición viva de la sala, o `null` si la sala no tiene guarnición o ya está limpia.
 *
 * El plano sólo dice cuántos vigías hay y cuánta vida tienen. La vida que se lleva
 * gastada vive en la visita (`y.fortHp`), porque dañar a un vigía no toca la ficha
 * guardada: sólo cerrar la sala se apunta, y eso es lo que no se repite.
 */
export function guardHere(y) {
  if (!y?.def?.fortress || y.stage !== "walk" || cleanedRooms(y.progresoRecord, y.body?.id, y.def).includes(y.node)) return null;
  const spec = fortGuards(y.def, y.body).guards[y.node];
  if (!spec) return null;
  const hpMap = (y.fortHp ||= {});
  let saved = hpMap[y.node];
  if (!Array.isArray(saved)) {
    // Compatibilidad con la vida agregada de la escuadra anterior.
    const total = Number.isFinite(saved) ? clamp(saved, 0, spec.hp) : spec.hp;
    saved = Array.from({length:spec.n},(_,i)=>clamp(total-i*GUARD_HP,0,GUARD_HP));
    hpMap[y.node]=saved;
  } else {
    saved.length=spec.n;
    for(let i=0;i<spec.n;i++)saved[i]=Number.isFinite(saved[i])?clamp(saved[i],0,GUARD_HP):GUARD_HP;
  }
  const squad = ensureSquad(y,spec);
  squad.bolts ||= [];squad.bursts ||= [];
  const units=saved.map((hp,index)=>({index,hp,max:GUARD_HP,x:squad.units[index].x})).filter(q=>q.hp>0);
  if(!units.length)return null;
  return {room:y.node,kind:spec.kind,max:spec.max,n:spec.n,hp:units.reduce((a,q)=>a+q.hp,0),units,
    hurt(index,value){saved[index]=clamp(value,0,GUARD_HP);}};
}

const DETECT = 148,
  CHASE_STOP = 42,
  PATROL_SPEED = 20,
  CHASE_SPEED = 34;
function guardHome(y) {
  const n=y.cell,width=n?.width||80;
  if(n?.type==="wing")return Math.round(width/2);
  const a=(n?.anchors||[]).find(q=>q.kind==="fixture-01")||{x:Math.round(width/2)};
  const side=a.x>width/2?-1:1;
  return clamp(Math.round(a.x+side*54),26,width-26);
}
function patrolBounds(y,z) {
  const n=y.cell;
  return n?.type==="wing"?[32,n.width-32]:[Math.max(26,z.home-24),Math.min(n.width-26,z.home+24)];
}
/** Cada unidad conserva posición, patrulla, persecución y ataque propios. */
function ensureSquad(y,spec=fortGuards(y.def,y.body)?.guards?.[y.node]) {
  if(y.fortGuard?.room===y.node&&Array.isArray(y.fortGuard.units)&&y.fortGuard.units.length===spec?.n)return y.fortGuard;
  const home=guardHome(y),n=y.cell?.width||80,spread=spec?.n>1?28:0;
  const units=Array.from({length:spec?.n||1},(_,i)=>{
    const dx=spec?.n>1?(i===0?-spread:spread):0,x=clamp(home+dx,26,n-26);
    return {index:i,t:0,mode:"scan",left:0,facing:-1,glow:0,stung:0,pulse:null,
      x,home:x,dir:i%2?-1:1,alerted:false};
  });
  return y.fortGuard={room:y.node,units,bolts:[],bursts:[]};
}

/** Lo que hay al alcance del traje: se refiere al enemigo vivo más próximo. */
export function fortNear(y) {
  if (!y?.def?.fortress || y.stage !== "walk") return null;
  const x = y.eva.x,
    g = guardHere(y),
    chests = fortChests(y.def, y.body) || [],
    opened = openedBoxes(y.progresoRecord, y.body?.id, chests.length);
  if (g) {
    const slot=guardSlot(y);
    if (Math.abs(slot - x) <= 46) return { to: "guard", x: slot };
  }
  for (const c of chests) {
    if (c.room !== y.node || opened.includes(c.ix)) continue;
    if (Math.abs(c.x - x) <= 26) return { to: "box", x: c.x, box: c.ix };
  }
  return null;
}

/** Posición de la unidad viva más cercana a EVA (para apuntado e interacción). */
export function guardSlot(y) {
  const g=guardHere(y);
  if(!g)return guardHome(y);
  return g.units.reduce((best,q)=>Math.abs(q.x-y.eva.x)<Math.abs(best.x-y.eva.x)?q:best,g.units[0]).x;
}

/** Nombres de lo que se ve por pantalla. */
function toast(s, key, col = "#ffd9a8", life = 2.1) {
  s.hud?.toast?.(s.game.i18n.t(key), col, life);
}

function persistFortLoot(s,y) {
  s.progreso=saveFortLoot(s.progreso||{},y.body.id,y.fortLoot||{},y.def);
  y.progresoRecord=s.progreso[y.body.id];
}
function dropGuardLoot(s,y,z) {
  const list=(y.fortLoot ||= {})[y.node] ||= [];
  if(list.some(q=>q.key===y.node+":"+z.index))return;
  list.push(rollFortLoot(y.def,y.body,y.node,z.index,z.x));
  persistFortLoot(s,y);
}
function stepFortLoot(s,y,dt) {
  if(y.stage!=="walk")return false;
  const list=y.fortLoot?.[y.node];
  if(!Array.isArray(list)||!list.length)return false;
  let changed=false;
  for(let i=list.length-1;i>=0;i--){
    const q=list[i];q.vy=Math.min(70,(q.vy||0)+180*dt);
    const next=q.y+q.vy*dt;
    if(next>=-3){q.y=-3;q.vy=0;}else q.y=next;
    if(Math.abs(y.eva.x-q.x)>20||Math.abs(y.eva.y-3-q.y)>9||!s.inventario?.add)continue;
    const got=s.inventario.add(q.kind,q.n,true);
    if(!got)continue;
    q.n-=got;changed=true;
    const meta=ITEMS[q.kind],name=meta?.[s.game.i18n.language==="en"?"en":"es"]||q.kind;
    s.hud?.toast?.("+"+got+" "+name,meta?.color||"#e7c28d",1.8);
    s.game.audio.tone(535,0.08,"triangle",0.13,"world","field","pickupItem");
    if(!q.n)list.splice(i,1);
  }
  if(changed)persistFortLoot(s,y);
  return changed;
}

function clearFortRoom(s,y,z) {
  z.pulse=null;
  s.game.audio.play("robotBurst",0.82);
  toast(s,"fortRoomClear","#a5f6d9",2.6);
  s.progreso=markInside(s.progreso,y.body.id,{room:y.node});
  y.progresoRecord=s.progreso[y.body.id];
}

/** Cada vigía patrulla, persigue, apunta y dispara desde su propio estado. */
function stepGuardAttack(s,y,z,dt) {
  const x=y.eva.x,dist=Math.abs(x-z.x);
  z.t+=dt;z.glow=Math.max(0,z.glow-dt);z.stung=Math.max(0,z.stung-dt);
  const before=dist;
  z.alerted=before<=DETECT;
  if(z.alerted){
    const toward=Math.sign(x-z.x),gap=Math.abs(x-z.x);
    if(gap>CHASE_STOP)z.x=clamp(z.x+toward*Math.min(CHASE_SPEED*dt,gap-CHASE_STOP),26,y.cell.width-26);
  }else{
    const bounds=patrolBounds(y,z);
    z.x=clamp(z.x,bounds[0],bounds[1]);
    let next=z.x+z.dir*PATROL_SPEED*dt;
    if(next<=bounds[0]){next=bounds[0];z.dir=1;}
    else if(next>=bounds[1]){next=bounds[1];z.dir=-1;}
    z.x=next;
  }
  const dx=x-z.x,range=Math.abs(dx);
  z.facing=Math.sign(dx)||z.facing;

  // El pulso es un proyectil real: se desplaza y puede fallar si EVA esquiva.
  if(z.pulse){
    const p=z.pulse,span=Math.min(dt,p.life),vx=p.vx*span,vy=p.vy*span,
      wallX=p.x+vx<0||p.x+vx>y.cell.width,
      hit=ellipseContact(p,vx,vy,y.eva.x,-32,12,19);
    if(hit<=1&&!wallX){
      p.x+=vx*hit;p.y+=vy*hit;z.pulse=null;z.stung=0.19;
      strikeSuit(s,HIT);return true;
    }
    if(wallX||p.y+vy<-y.cell.height||p.y+vy>8|| (p.life-=span)<=0){z.pulse=null;}
    else {p.x+=vx;p.y+=vy;}
  }

  if(z.mode==="rest"&&(z.left=Math.max(0,z.left-dt))<=0)z.mode="scan";
  if(range>RANGE){z.left=0;z.mode="scan";return false;}
  if(z.mode==="scan"){
    z.mode="wind";z.left=WIND;z.mark=x;
    s.game.audio.tone(483,0.095,"triangle",0.12,"world","field","robotAlert");
  }else if(z.mode==="wind"&&(z.left-=dt)<=0){
    const fromX=z.x+Math.sign(dx)*12,fromY=-22,toX=z.mark,toY=-32,
      ddx=toX-fromX,ddy=toY-fromY,n=Math.hypot(ddx,ddy)||1;
    z.pulse={x:fromX,y:fromY,vx:(ddx/n)*HOSTILE_BOLT_SPEED,
      vy:(ddy/n)*HOSTILE_BOLT_SPEED,life:HOSTILE_BOLT_LIFETIME};
    z.mode="rest";z.left=REST;
    s.game.audio.tone(281,0.082,"triangle",0.16,"world","field","robotShot");
  }
  return false;
}

/**
 * Un paso de la guarnición. El daño de cada unidad se conserva por separado durante la
 * visita; la sala sólo queda registrada cuando cae el último enemigo.
 */
function ellipseContact(b,dx,dy,cx,cy,rx,ry) {
  const ox=(b.x-cx)/rx,oy=(b.y-cy)/ry,vx=dx/rx,vy=dy/ry,
    a=vx*vx+vy*vy,c=ox*ox+oy*oy-1;
  if(c<=0)return 0;
  if(a<1e-8)return Infinity;
  const t=-(ox*vx+oy*vy)/a;
  if(t<0||t>1)return Infinity;
  const xx=ox+vx*t,yy=oy+vy*t;
  return xx*xx+yy*yy<=1?t:Infinity;
}
function boltContact(b,dx,dy,q) {
  // Hitbox algo más ancha que la de los robots planetarios por la escala del vigía F0.
  return ellipseContact(b,dx,dy,q.x,-18,18,14);
}

function stepFortEffects(y,dt) {
  const squad=y?.fortGuard?.room===y?.node?y.fortGuard:null;
  if(!squad?.bursts)return;
  for(const b of squad.bursts)b.t+=dt;
  squad.bursts=squad.bursts.filter(b=>b.t<BURST_TIME);
}

function stepFortBolts(s,y,squad,dt) {
  let changed=false;
  const width=y.cell.width;
  for(let i=squad.bolts.length-1;i>=0;i--){
    const b=squad.bolts[i],span=Math.min(dt,b.life),dx=b.vx*span,dy=b.vy*span,
      endX=b.x+dx,endY=b.y+dy;
    let wall=Infinity;
    if(endX<0&&dx<0)wall=(0-b.x)/dx;
    else if(endX>width&&dx>0)wall=(width-b.x)/dx;
    if(endY<-y.cell.height||endY>8)wall=Math.min(wall,1);
    const alive=guardHere(y)?.units||[];
    let target=null,actor=Infinity;
    for(const q of alive){
      const t=boltContact(b,dx,dy,q);
      if(t<actor){actor=t;target=q;}
    }
    if(actor<=1&&actor<wall){
      b.x+=dx*actor;b.y+=dy*actor;
      const hp=Math.max(0,target.hp-SHOT_DAMAGE),g=guardHere(y);
      g?.hurt(target.index,hp);
      const victim=squad.units[target.index];victim.glow=0.13;
      if(!hp){
        victim.pulse=null;squad.bursts.push({x:victim.x,y:-18,t:0});
        dropGuardLoot(s,y,victim);
      }
      const remaining=guardHere(y);
      if(!hp&&!remaining){
        changed=true;for(const q of squad.units)q.pulse=null;
        clearFortRoom(s,y,victim);squad.bolts.length=0;
      }else s.game.audio.play(hp?"wall":"robotBurst",hp?0.62:0.82);
      squad.bolts.splice(i,1);
      continue;
    }
    if(wall<=1){
      b.x+=dx*wall;b.y+=dy*wall;
      s.game.audio.play("wall",0.46);
      squad.bolts.splice(i,1);
      continue;
    }
    b.x=endX;b.y=endY;b.life-=span;
    if(b.life<=1e-8)squad.bolts.splice(i,1);
  }
  return changed;
}

/**
 * Un paso de la guarnición. La bala de EVA comparte con los planetas su arma, su
 * velocidad, vida, sprite y barrido de colisión; sólo cambia el mapa de impactos, que
 * aquí es la habitación y sus vigías en lugar del terreno y los robots planetarios.
 */
export function stepFort(s, y, dt, held) {
  stepFortEffects(y,dt);
  if (s?.game?.fortAutoClear === true && y?.def?.fortress && guardHere(y)) {
    const g=guardHere(y);
    for(const q of g.units)g.hurt(q.index,0);
    s.progreso=markInside(s.progreso,y.body.id,{room:y.node});
    y.progresoRecord=s.progreso[y.body.id];
    return true;
  }
  if (!y?.def?.fortress) return false;
  const lootChanged=stepFortLoot(s,y,dt);
  const g=guardHere(y);
  if (!g || y.stage !== "walk") {
    if (y.fortGuard) {
      for(const z of y.fortGuard.units||[])z.pulse=null;
      if(y.fortGuard.bolts)y.fortGuard.bolts.length=0;
    }
    return lootChanged;
  }
  const squad=ensureSquad(y),u=s.sia;
  let changed=lootChanged;
  for(const z of squad.units){
    if(g.units.some(q=>q.index===z.index))changed=stepGuardAttack(s,y,z,dt)||changed;
    else z.pulse=null;
  }
  changed=stepFortBolts(s,y,squad,dt)||changed;
  if (!held && u) u.waitRelease = false;
  const targets=guardHere(y)?.units||[];
  const target=targets.map(q=>({...q,dist:Math.abs(q.x-y.eva.x)})).filter(q=>q.dist<=REACH)
    .sort((a,b)=>a.dist-b.dist)[0];
  if(held&&target)y.eva.facing=Math.sign(target.x-y.eva.x)||y.eva.facing||1;
  const shot=u?.step?u.step(dt,!!(held&&u.mode==="fuego"&&!u.waitRelease)):false;
  if(shot){
    const facing=y.eva.facing||1,
      pose={livery:y.eva.livery,time:y.clock,direction:facing,phase:y.eva.phase,walk:y.eva.walk,scale:FORT_EVA_SCALE,tool:0.55},
      grip=SpriteEVA.grip(y.eva.x,y.eva.y||0,pose),tip=puntaHerramienta(grip,facing,0,u),angle=u.angle||0;
    if(squad.bolts.length<24)squad.bolts.push({x:tip.x,y:tip.y,
      vx:SUIT_BOLT_SPEED*Math.cos(angle)*facing,vy:SUIT_BOLT_SPEED*Math.sin(angle),life:SUIT_BOLT_LIFETIME});
    s.game.audio.tone(315,0.047,"triangle",0.16,"world","field","toolShot");
    if(u.lock)s.game.audio.tone(157,0.12,"square",0.065,"world","field","toolLock");
  }
  return changed;
}

/** Botín de un cofre abierto, ya en la lista del panel. */
export function openFortBox(s, ix) {
  const y = s.yard,
    chests = y?.def?.fortress ? fortChests(y.def, y.body) || [] : [],
    c = chests.find((q) => q.ix === ix);
  if (!c || !y.walk || y.node !== c.room) return false;
  // El estado vivo de la visita y el mapa guardado deben coincidir. Si una partida
  // antigua dejó el registro local atrasado, no reabrir ni regenerar un cofre vacío.
  const opened = openedBoxes(s.progreso, y.body.id, chests.length).includes(ix) ||
    openedBoxes(y.progresoRecord, y.body.id, chests.length).includes(ix);
  if (opened) {
    y.progresoRecord = s.progreso?.[y.body.id] || y.progresoRecord;
    if (s.supplyModal?.fort && s.supplyModal.ix === ix) s.supplyModal = null;
    s.fortBoxLive = null;
    return false;
  }
  const old = fortBoxRemaining(s.progreso, y.body.id, c.ix),
    migrated = old?.map(q => q.ac || q.id === "laser" || q.id === "missiles"
      ? { id: c.material, n: q.n, ac: false } : q),
    legacyAmmo = old?.some(q => q.ac || q.id === "laser" || q.id === "missiles");
  let left = migrated?.length ? migrated : [
    { id: c.material, n: c.n, ac: false },
    { id: c.rare, n: c.m, ac: false },
  ];
  if(legacyAmmo){
    s.progreso=saveFortBoxRemaining(s.progreso,y.body.id,c.ix,left);
    y.progresoRecord=s.progreso[y.body.id];
  }
  s.fortBoxLive = { key: c.key, ix: c.ix, room: c.room, left, done: false };
  s.supplyModal = { kind: "chest", key: c.key, side: "box", fort: true, index: 0, rects: [], receipt: null };
  s.game.audio.play("panel");
  s.game.touch.setActive(false);
  return true;
}

/** ¿La fortaleza entera está limpia? Con guarnición, todas las salas de guardia. */
export function allClear(y) {
  const need = Object.keys(fortGuards(y.def, y.body).guards),
    done = cleanedRooms(y.progresoRecord, y.body?.id, y.def);
  return need.length > 0 && need.every((id) => done.includes(id));
}
