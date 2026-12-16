/** 1.6.3 · Estación fortaleza por dentro.
 *
 * El plano reutiliza la lógica de `yard_plan.js`, pero F0 recibe arte exterior/interior
 * propio. Aquí vive lo que el astillero solar no tiene:
 *
 *  - **Población hostil**: escuadras en todas las habitaciones y patrullas en ambos
 *    corredores; el muelle y vestíbulo son seguros. La fuerza escala por peligro y tamaño.
 *  - **Sin comercio**: los antiguos módulos de servicio pasan a ser zonas de combate;
 *    los cofres conservan materiales y piezas raras, nunca munición.
 *  - **Lo despejado no se repite**: salas y pasillos se registran por cuerpo, con la
 *    misma persistencia que las fases del bloqueo orbital.
 *
 * Puro y determinista. Nada de aquí toca un mundo que no sea fortaleza.
 */
import { makeRng, clamp } from "./util.js";

/** Sal propia: ni plano, ni relieve, ni bloqueo, ni botín orbital comparten tirada. */
export const FORT_SALT = 0x3f86b21d;

/** Toberas del vigía: mismas cifras que el centinela de interior (`watch_room`). */
export const GUARD_HP = 24;

/** F0 es una incursión de combate: el traje entra y permanece en modo FUEGO. */
export function forceFortressWeapon(unit) {
  if(!unit)return false;
  const changed=unit.mode!=="fuego";
  unit.mode="fuego";
  unit.padAim=null;
  if(changed)unit.interrupt?.();
  return changed;
}

/** Piezas raras del cofre fuerte; todas son materiales, nunca munición. */
export const RARE = Object.freeze(["crystal", "alloy", "gold"]);

/** Cupo de vigías por sala de servicio (armería, taller de naves, taller EVA, recicladora). */
export function guardCount(body) {
  const d = Math.trunc(Number(body?.danger));
  const danger = Number.isFinite(d) ? Math.max(0, Math.min(2, d)) : 0;
  const wide = Number.isFinite(body?.widthTiles) && body.widthTiles > 512;
  return Math.min(2, 1 + (danger >= 2 ? 1 : 0) + (wide && danger >= 1 ? 1 : 0));
}

/** Semilla de la fortaleza de un cuerpo, sin generar el plano entero. */
export function fortSeed(cuerpo, systemSeed = 0) {
  return (((systemSeed >>> 0) || 0) ^ FORT_SALT ^ ((cuerpo?.seed >>> 0) || 0)) >>> 0;
}

/** Pool de materiales que puede recuperar EVA de un vigía F0. */
export const FORT_LOOT_POOL=Object.freeze(["iron","copper","gold","alloy","crystal","iolite","termoxita","vesperita","stone"]);
export const FORT_BOX_MATERIALS=Object.freeze(FORT_LOOT_POOL.filter(id=>!RARE.includes(id)));
export function rollFortLoot(def,body,room,index,x){
  let seed=fortSeed(body,def?.seed);
  for(const ch of String(room||""))seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
  seed=(seed^Math.imul((Number.isInteger(index)?index:0)+1,0x85ebca6b))>>>0;
  const r=makeRng(seed);
  return {key:String(room)+":"+index,kind:FORT_LOOT_POOL[Math.floor(r()*FORT_LOOT_POOL.length)],
    n:1+Math.floor(r()*3),x:Number.isFinite(x)?x:0,y:-16,vy:-22};
}

/** D0 (muelle) y H0 (vestíbulo) son zona segura; cada corredor y habitación restante tiene guarnición. */
export function fortGuardRooms(def) {
  if(!def?.fortress)return [];
  return [...new Set([...(def.rooms||[]).filter(id=>def.nodes?.[id]), ...["A","B"].filter(id=>def.nodes?.[id])])];
}

/** Selección pseudoaleatoria, estable por estación: algunas salas aceptan el reto de clave. */
export function passcodeRooms(def, cuerpo) {
  // F0 es una incursión de combate; sus compuertas obedecen a proximidad y no llevan
  // acertijos/códigos. Se conserva la función exportada para sanear partidas antiguas.
  return [];
}

/** Respuestas guardadas por sala; evita repetir un reto rechazado al reentrar. */
export function passcodeAnswers(record, bodyId, def = null) {
  const saved = bodyRecord(record, bodyId).inside?.answers;
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  const allowed = def ? new Set(fortGuardRooms(def)) : null;
  return Object.fromEntries(Object.entries(saved).filter(([id, answer]) =>
    /^[A-Z]-[0-9]{2}$/.test(id) && (!allowed || allowed.has(id)) && ["cleared", "denied"].includes(answer)));
}

/** Guarnición de un plano de fortaleza. `null` si el plano no es fortaleza. */
export function fortGuards(def, cuerpo) {
  if (!def?.fortress) return null;
  const n = guardCount(cuerpo),
    r = makeRng(fortSeed(cuerpo, def.seed)),
    out = {};
  const kinds=["lab","dome","loom","spool"];
  for (const room of fortGuardRooms(def)) {
    // Cada módulo recibe uno de los cuatro custodios de mazmorra, estable por estación.
    const kind=kinds[Math.floor(r()*kinds.length)];
    out[room] = { room, kind, max: n * GUARD_HP, hp: n * GUARD_HP, n };
  }
  // La tirada se usa igualmente: dos fortalezas del mismo sistema no comparten la
  // secuencia de cofres por haber cambiado el número de vigías.
  return { v: 1, guards: out, roll: r() };
}

/**
 * Botín de un cofre de fortaleza: dos pilas de materiales distintos, nunca munición.
 * La cantidad sale de la semilla de la fortaleza, del cuerpo y del índice del cofre.
 */
export function fortBox(def, cuerpo, ix) {
  const i = Number.isInteger(ix) && ix >= 0 ? ix : 0,
    r = makeRng((fortSeed(cuerpo, def?.seed) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0),
    material=FORT_BOX_MATERIALS[Math.floor(r()*FORT_BOX_MATERIALS.length)],
    n=1+Math.floor(r()*3),
    rarePool=RARE.filter(id=>id!==material),
    rare=rarePool[Math.floor(r()*rarePool.length)],
    m=1+Math.floor(r()*3);
  return { key: "box" + (i + 1), material, n, rare, m };
}

/** Cofres de la fortaleza, en orden. La armería lleva el fuerte. */
export function fortChests(def, cuerpo) {
  if (!def?.fortress) return null;
  const rooms = (def.rooms || []).filter((id) => def.nodes?.[id]);
  const picks = ["M-02", "M-01", "B-01", ...rooms].filter(
    (id, i, all) => def.nodes?.[id] && all.indexOf(id) === i,
  );
  const count = Math.min(4, Math.max(2, Math.floor(rooms.length / 2)));
  const chosen = picks.slice(0, count);
  return chosen.map((room, ix) => {
    const loc = (def.nodes[room].anchors || []).find((a) => a.kind === "fixture-01");
    return { ix, room, x: loc ? loc.x : Math.round(def.nodes[room].width / 2), ...fortBox(def, cuerpo, ix) };
  });
}

/** Cuerpo fortaleza del sistema en curso, o `null`. */
export function fortOf(sistema, cuerpo) {
  return cuerpo && cuerpo.fortress && cuerpo.kind === "planeta" ? cuerpo : null;
}

/** ¿Se puede abordar? Órbita limpia, en el espacio y sin haber abordado ya. */
export function canBoardFort(s, plan, canLandNow) {
  return !!(
    plan &&
    canLandNow &&
    s?.ship &&
    s.ship.state === "space" &&
    !s.yard &&
    !s.viaje &&
    !s.air &&
    !s.paused &&
    !s.invOpen &&
    !s.mapaAbierto
  );
}

/* ------------------------------------------------------------ registro guardado */

const ids = (v) => (typeof v === "string" && (/^[A-Z]-[0-9]{2}$/.test(v) || v === "A" || v === "B") ? v : null);
function bodyRecord(record, bodyId) {
  const nested = record?.[bodyId];
  if (nested && typeof nested === "object" && !Array.isArray(nested)) return nested;
  // YardVisit lleva el registro del cuerpo actual, mientras `progreso` lleva el mapa completo.
  return record?.inside && typeof record.inside === "object" ? record : {};
}
function safeFortLoot(src,def){
  const out={};
  if(!src||typeof src!=="object"||Array.isArray(src))return out;
  for(const [room,list] of Object.entries(src)){
    if(!def?.nodes?.[room]||!Array.isArray(list))continue;
    const seen=new Set(),items=[];
    for(const q of list.slice(0,32)){
      if(!q||typeof q.key!=="string"||q.key.length>64||seen.has(q.key)||!FORT_LOOT_POOL.includes(q.kind)||
        !Number.isInteger(q.n)||q.n<1||q.n>3||!Number.isFinite(q.x+q.y))continue;
      seen.add(q.key);items.push({key:q.key,kind:q.kind,n:q.n,
        x:clamp(q.x,0,def.nodes[room].width),y:clamp(q.y,-def.nodes[room].height,0),
        vy:Number.isFinite(q.vy)?clamp(q.vy,-30,100):0});
    }
    if(items.length)out[room]=items;
  }
  return out;
}
/** Botín que sigue en el suelo, guardado por habitación y cuerpo. */
export function fortLoot(record,bodyId,def){
  return safeFortLoot(bodyRecord(record,bodyId).inside?.loot,def);
}
export function saveFortLoot(record,bodyId,loot,def){
  const prev=record?.[bodyId]&&typeof record[bodyId]==="object"?record[bodyId]:{},
    inside=prev.inside&&typeof prev.inside==="object"?prev.inside:{},
    safe=safeFortLoot(loot,def),nextInside={...inside};
  if(Object.keys(safe).length)nextInside.loot=safe;
  else delete nextInside.loot;
  return {...record,[bodyId]:{...prev,inside:{v:1,...nextInside}}};
}
/** Sanitize per-enemy health for rooms that were left mid-combat. */
export function cleanFortGuardHp(src,def,body){
  const out={},guards=fortGuards(def,body)?.guards||{};
  if(!src||typeof src!=="object"||Array.isArray(src))return out;
  for(const [room,raw] of Object.entries(src)){
    const spec=guards[room];if(!spec)continue;
    const values=Array.isArray(raw)?raw:Array.isArray(raw?.hp)?raw.hp:null;
    if(!values)continue;
    const hp=Array.from({length:spec.n},(_,i)=>Number.isFinite(values[i])?clamp(values[i],0,GUARD_HP):GUARD_HP);
    if(hp.some(v=>v<GUARD_HP))out[room]=hp;
  }
  return out;
}
export function fortGuardHealth(record,bodyId,def,body){
  return cleanFortGuardHp(bodyRecord(record,bodyId).inside?.guardHp,def,body);
}
export function saveFortGuardHealth(record,bodyId,hp,def,body){
  const prev=record?.[bodyId]&&typeof record[bodyId]==="object"?record[bodyId]:{},
    inside=prev.inside&&typeof prev.inside==="object"?prev.inside:{},
    safe=cleanFortGuardHp(hp,def,body),nextInside={v:1,...inside};
  if(Object.keys(safe).length)nextInside.guardHp=safe;else delete nextInside.guardHp;
  return {...record,[bodyId]:{...prev,inside:nextInside}};
}

/** Habitaciones ya limpias de este cuerpo, sin repetidos y sólo con ids reales del plano. */
export function cleanedRooms(record, bodyId, def = null) {
  const list = bodyRecord(record, bodyId).inside?.cleared;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const id of list) {
    const k = ids(id);
    if (!k || seen.has(k)) continue;
    if (def && !def.nodes?.[k]) continue;
    seen.add(k);
  }
  return [...seen];
}

/** Cofres ya abiertos: índice entero, sin repetir y dentro del número real de cofres. */
export function openedBoxes(record, bodyId, count = 4) {
  const list = bodyRecord(record, bodyId).inside?.boxes;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const v of list)
    if (Number.isInteger(v) && v >= 0 && v < count) seen.add(v);
  return [...seen].sort((a, b) => a - b);
}
const FORT_BOX_ITEMS=new Set([...FORT_LOOT_POOL,...RARE,"laser","missiles"]);
/** Remaining contents of a partially looted F0 chest, or null if never opened. */
export function fortBoxRemaining(record,bodyId,ix){
  const src=bodyRecord(record,bodyId).inside?.boxLoot?.[ix];
  if(!Array.isArray(src))return null;
  return src.filter(q=>q&&FORT_BOX_ITEMS.has(q.id)&&Number.isSafeInteger(q.n)&&q.n>0&&q.n<=90&&typeof q.ac==="boolean")
    .map(q=>({id:q.id,n:q.n,ac:q.ac}));
}
/** Save partial contents immediately so closing/reopening or saving cannot restore taken items. */
export function saveFortBoxRemaining(record,bodyId,ix,left){
  const prev=record?.[bodyId]&&typeof record[bodyId]==="object"?record[bodyId]:{},
    inside=prev.inside&&typeof prev.inside==="object"?prev.inside:{},
    boxes={...(inside.boxLoot||{})},
    safe=Array.isArray(left)?left.filter(q=>q&&FORT_BOX_ITEMS.has(q.id)&&Number.isSafeInteger(q.n)&&q.n>0&&q.n<=90&&typeof q.ac==="boolean").map(q=>({id:q.id,n:q.n,ac:q.ac})):[];
  if(safe.length)boxes[ix]=safe;else delete boxes[ix];
  const nextInside={v:1,...inside};
  if(Object.keys(boxes).length)nextInside.boxLoot=boxes;else delete nextInside.boxLoot;
  return {...record,[bodyId]:{...prev,inside:nextInside}};
}

/** ¿Está limpia la fortaleza? Con guarnición, todas las salas de guardia. */
export function fortCleared(record, bodyId, def) {
  if (!def?.fortress) return false;
  const done = cleanedRooms(record, bodyId, def);
  const need = fortGuardRooms(def);
  return need.length > 0 && need.every((id) => done.includes(id));
}

/** Registro nuevo tras cerrar una sala o abrir un cofre. No muta el de entrada. */
export function markInside(record, bodyId, patch) {
  const prev = record?.[bodyId] && typeof record[bodyId] === "object" ? record[bodyId] : {},
    inside = prev.inside && typeof prev.inside === "object" ? prev.inside : {};
  const cleared = cleanedRooms(record, bodyId),
    boxes = openedBoxes(record, bodyId, 64),
    answers = passcodeAnswers(record, bodyId);
  const room = ids(patch?.room),
    box = Number.isInteger(patch?.box) ? patch.box : null,
    answer = ["cleared", "denied"].includes(patch?.answer) ? patch.answer : null;
  // Se guarda en orden de sala real, no en orden de llegada; la clave sólo se intenta una vez.
  const nextCleared = room && !cleared.includes(room) ? [...cleared, room].sort() : cleared,
    nextBoxes = box !== null && !boxes.includes(box) ? [...boxes, box].sort((a, b) => a - b) : boxes,
    nextAnswers = room && answer && !answers[room] ? { ...answers, [room]: answer } : answers;
  return {
    ...record,
    [bodyId]: {
      ...prev,
      inside: { v: 1, ...inside, ...(nextCleared.length ? { cleared: nextCleared } : {}), ...(nextBoxes.length ? { boxes: nextBoxes } : {}), ...(Object.keys(nextAnswers).length ? { answers: nextAnswers } : {}) },
    },
  };
}

/** Renglón de ficha: cuántas salas quedan, sin revelar el botín. */
export function fortLine(record, bodyId, def, en = false) {
  if (!def?.fortress) return "";
  const done = cleanedRooms(record, bodyId, def),
    need = fortGuardRooms(def),
    left = need.filter((id) => !done.includes(id)).length;
  if (!left) return en ? "Station taken: all rooms and corridors are clear." : "Estación tomada: salas y pasillos despejados.";
  return en
    ? "Hostiles inside: " + left + (left === 1 ? " zone" : " zones") + " (rooms and corridors)."
    : "Hostiles dentro: " + left + (left === 1 ? " zona" : " zonas") + " (salas y pasillos).";
}

/** Sanea un cupo leído de una partida vieja o de un cargador ajeno. */
export function safeHp(n, max = GUARD_HP) {
  return Number.isFinite(n) ? clamp(Math.round(n), 0, max) : max;
}
