/**
 * Vegetacion de superficie: un arbol por bioma, dibujado con rectangulos.
 *
 * Los arboles no son tiles sino objetos sueltos que guarda el planeta
 * (`planet.trees`), con su especie y su altura. Se dibujan despues del terreno
 * y antes de los personajes, para que el explorador pase por delante.
 *
 * No estorban al andar (son decorativos) pero se pueden talar: al talarlos
 * `talado` pasa a 1 y dejan de dibujarse.
 */
import { plantShape, botanicalHit, canopy, herbShape } from './land_flora.js';
import { TILE } from "./world.js";
import { wrap, wrapDelta } from "./util.js";
import { diagnostics } from "../core/diagnostics.js";

// Índices horizontales reutilizables: el terreno es cilíndrico y las posiciones
// de flora son estables; tala y crecimiento solo cambian estado/tamaño.
const SPATIAL_CELL = 128;
const spatialIndexes = new WeakMap();

function spatialIndex(items, worldWidth) {
  let cached=spatialIndexes.get(items);
  if(cached && cached.length===items.length && cached.worldWidth===worldWidth)return cached;
  const buckets=new Map();
  for(let i=0;i<items.length;i++){
    const item=items[i],cell=Math.floor(wrap(item.x,worldWidth)/SPATIAL_CELL);
    let bucket=buckets.get(cell);
    if(!bucket)buckets.set(cell,bucket=[]);
    bucket.push({item,index:i});
  }
  cached={length:items.length,worldWidth,buckets};
  spatialIndexes.set(items,cached);
  return cached;
}

/** Elementos en el arco horizontal de cámara, en el orden original de dibujo. */
export function visibleSpatialItems(planet, items, camX, viewWidth, margin=0) {
  if(!items?.length||!planet?.width)return [];
  const width=planet.width,span=Math.max(0,viewWidth+2*margin);
  if(span>=width)return items;
  const index=spatialIndex(items,width),cells=new Set();
  const start=wrap(camX-margin,width),end=wrap(start+span,width);
  let pos=start,remaining=span;
  while(remaining>0){
    cells.add(Math.floor(pos/SPATIAL_CELL));
    const edge=Math.min(SPATIAL_CELL-(pos%SPATIAL_CELL),width-pos);
    const step=Math.min(remaining,edge);
    if(step<=0)break;
    pos=wrap(pos+step,width);remaining-=step;
  }
  // Incluye elementos exactamente sobre el límite derecho, como el filtro
  // original (que acepta también sx === viewWidth + margin).
  cells.add(Math.floor(end/SPATIAL_CELL));
  const found=[];
  for(const cell of cells){
    const bucket=index.buckets.get(cell);
    if(bucket)for(const entry of bucket)found.push(entry);
  }
  found.sort((a,b)=>a.index-b.index);
  return found.map(entry=>entry.item);
}

/** Paleta de cada especie. */
const PAL = {
  roble: { tronco: "#6b4a2a", luz: "#8a6136", hoja: "#3f8f45", hojaLuz: "#63c069", hojaOsc: "#276030" },
  abeto: { tronco: "#5a3d24", luz: "#7a5636", hoja: "#2f6b4a", hojaLuz: "#4a9a68", hojaOsc: "#1f4a35", nieve: "#dbe7f5" },
  cactus: { tronco: "#3f8f45", luz: "#6cc472", hojaOsc: "#276030", flor: "#ff9ec4" },
  muerto: { tronco: "#574a44", luz: "#7b6a60", hojaOsc: "#332b28" },
  cristal: { tronco: "#7a4fb0", luz: "#c39bff", hojaLuz: "#e6d6ff", hojaOsc: "#4a2f78" },
  seco: { tronco: "#7a6a4a", luz: "#9a8a63", hojaOsc: "#4a4030" },
};

/** Un rectangulo entero: el dibujo va a rejilla, sin anti-aliasing. */
function r(ctx, color, x, y, w, h) {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Copa redondeada de los arboles de hoja ancha. */
function copaRedonda(ctx, p, cx, cy, radio) {
  for (let dy = -radio; dy <= radio; dy++) {
    const hw = Math.sqrt(Math.max(0, radio * radio - dy * dy));
    if (hw < 0.5) continue;
    const tono = dy < -radio * 0.3 ? p.hojaLuz : (dy > radio * 0.35 ? p.hojaOsc : p.hoja);
    r(ctx, tono, cx - hw, cy + dy, hw * 2, 1);
  }
}

/** Piso de un abeto: un triangulo con la nieve en el borde de arriba. */
function pisoAbeto(ctx, p, cx, topY, botY, medioAncho) {
  const alto = botY - topY;
  if (alto < 1) return;
  for (let i = 0; i < alto; i++) {
    const y = topY + i;
    const hw = Math.max(1, Math.round(medioAncho * ((i + 1) / alto)));
    const nieve = i < Math.max(1, alto * 0.28);
    r(ctx, nieve ? p.nieve : (i > alto * 0.7 ? p.hojaOsc : p.hoja), cx - hw, y, hw * 2, 1);
  }
}

function dibujaRoble(ctx, p, x, base, alto, ancho, variante) {
  const troncoH = Math.round(alto * 0.44);
  const troncoW = Math.max(2, Math.round(ancho * 0.16));
  r(ctx, p.tronco, x - troncoW / 2, base - troncoH, troncoW, troncoH);
  r(ctx, p.luz, x - troncoW / 2, base - troncoH, 1, troncoH);
  // dos ramas cortas: dan la silueta de arbol y no de bola pinchada en un palo
  const ry = base - troncoH - Math.round(alto * 0.08);
  r(ctx, p.tronco, x - ancho * 0.28, ry, ancho * 0.2, 2);
  r(ctx, p.tronco, x + ancho * 0.1, ry - 2, ancho * 0.18, 2);
  const radio = ancho * 0.5;
  copaRedonda(ctx, p, x, base - troncoH - radio * 0.72, radio);
  // un hueco de luz, para que la copa no sea un circulo plano
  if (variante > 0.5) r(ctx, p.hojaLuz, x - radio * 0.45, base - troncoH - radio * 1.1, 3, 3);
}

function dibujaAbeto(ctx, p, x, base, alto, ancho) {
  const troncoH = Math.round(alto * 0.16);
  const troncoW = Math.max(2, Math.round(ancho * 0.18));
  r(ctx, p.tronco, x - troncoW / 2, base - troncoH, troncoW, troncoH);
  const copaAlto = alto - troncoH;
  const pisos = 3;
  for (let i = 0; i < pisos; i++) {
    const topY = base - alto + Math.round(copaAlto * (i / pisos) * 0.86);
    const botY = base - troncoH - Math.round(copaAlto * (1 - (i + 1) / pisos) * 0.55);
    const hw = (ancho * 0.5) * (0.45 + 0.55 * ((i + 1) / pisos));
    pisoAbeto(ctx, p, x, topY, botY, hw);
  }
}

function dibujaCactus(ctx, p, x, base, alto, ancho, variante) {
  const w = Math.max(3, Math.round(ancho * 0.42));
  r(ctx, p.tronco, x - w / 2, base - alto, w, alto);
  r(ctx, p.luz, x - w / 2, base - alto, 1, alto);
  r(ctx, p.hojaOsc, x + w / 2 - 1, base - alto, 1, alto);
  // redondea la punta
  r(ctx, p.tronco, x - w / 2 + 1, base - alto - 1, w - 2, 1);
  // brazos: uno o dos, segun la variante
  const brazoY = base - Math.round(alto * 0.55);
  const brazoH = Math.round(alto * 0.3);
  const lado = variante > 0.5 ? -1 : 1;
  r(ctx, p.tronco, x + lado * w / 2, brazoY, w * 0.9 * lado, 2);
  r(ctx, p.tronco, x + lado * (w * 0.9), brazoY - brazoH, 2, brazoH);
  r(ctx, p.luz, x + lado * (w * 0.9), brazoY - brazoH, 1, brazoH);
  if (variante > 0.75) r(ctx, p.flor, x - 1, base - alto - 2, 3, 2);
}

function dibujaMuerto(ctx, p, x, base, alto, ancho) {
  const w = Math.max(2, Math.round(ancho * 0.2));
  r(ctx, p.tronco, x - w / 2, base - alto, w, alto);
  r(ctx, p.luz, x - w / 2, base - alto, 1, alto);
  // ramas quebradas, alternando lado: es lo que lo distingue de un palo
  for (let i = 0; i < 3; i++) {
    const y = base - Math.round(alto * (0.45 + i * 0.18));
    const lado = i % 2 === 0 ? -1 : 1;
    const largo = Math.round(ancho * (0.34 - i * 0.07));
    r(ctx, p.tronco, x + (lado < 0 ? -largo : 0), y, largo, 2);
    r(ctx, p.hojaOsc, x + (lado < 0 ? -largo : largo - 2), y - 2, 2, 3);
  }
}

function dibujaCristal(ctx, p, x, base, alto, ancho) {
  // tres agujas de distinta altura, la del medio mas alta
  const agujas = [[-0.34, 0.62], [0, 1], [0.3, 0.74]];
  for (const [off, escala] of agujas) {
    const ax = x + ancho * off;
    const ah = Math.round(alto * escala);
    const aw = Math.max(2, Math.round(ancho * 0.26));
    for (let i = 0; i < ah; i++) {
      const t = i / ah;
      const hw = Math.max(1, Math.round((aw / 2) * (1 - t * 0.85)));
      r(ctx, i > ah * 0.75 ? p.hojaOsc : p.tronco, ax - hw, base - ah + i, hw * 2, 1);
    }
    r(ctx, p.luz, ax, base - ah + Math.round(ah * 0.2), 1, Math.round(ah * 0.5));
  }
  r(ctx, p.hojaLuz, x - 1, base - alto - 1, 2, 2);
}

function dibujaSeco(ctx, p, x, base, alto, ancho) {
  const w = Math.max(2, Math.round(ancho * 0.22));
  r(ctx, p.tronco, x - w / 2, base - alto, w, alto);
  for (let i = 0; i < 4; i++) {
    const y = base - Math.round(alto * (0.5 + i * 0.12));
    const lado = i % 2 === 0 ? -1 : 1;
    const largo = Math.round(ancho * 0.3);
    r(ctx, p.hojaOsc, x + (lado < 0 ? -largo : 0), y, largo, 1);
  }
  r(ctx, p.luz, x - Math.round(ancho * 0.2), base - alto, Math.round(ancho * 0.4), 1);
}

const DIBUJOS = {
  roble: dibujaRoble,
  abeto: dibujaAbeto,
  cactus: dibujaCactus,
  muerto: dibujaMuerto,
  cristal: dibujaCristal,
  seco: dibujaSeco,
};

/**
 * Cuando un arbol se planta no sale crecido: pasa por brote (0), joven (1) y
 * adulto (2). Cada fase es el mismo arbol a escala, que es lo que se ve al
 * crecer.
 */
const FASE = [0.26, 0.62, 1];
export const TREE_BREAK_SECONDS = 0.48;

/** Marca la tala sin cambiar su botín ni la persistencia del árbol ya cortado. */
export function beginTreeBreak(tree, time, direction = 1) {
  if (!tree || tree.talado) return false;
  tree.talado = 1;
  tree.breakFx = { at: time, dir: direction < 0 ? -1 : 1 };
  return true;
}

function paintWholeTree(ctx, planet, tree, x, base, time, wind, rootsOn) {
  if (["roble", "abeto", "cactus"].includes(tree.kind)) canopy(ctx, planet, tree, x, base, time, wind, rootsOn);
  else drawTree(ctx, tree, x, base);
}

function drawBreakingTree(ctx, planet, tree, x, base, time, wind, rootsOn) {
  const age = time - tree.breakFx.at;
  if (age >= TREE_BREAK_SECONDS) { tree.breakFx = null; return; }
  const t = Math.max(0, Math.min(1, age / TREE_BREAK_SECONDS));
  const phase = FASE[tree.fase === undefined ? 2 : tree.fase] || 1;
  const height = Math.max(4, Math.round(tree.alto * phase));
  const width = Math.max(3, Math.round(tree.ancho * phase));
  const reach = Math.max(24, width * 1.5, height * 0.7);
  // Se reutiliza el dibujo completo actual y se revela en dos secciones por
  // recorte: no se crea ni sustituye por un sprite de árbol distinto.
  const seam = -height * 0.42;
  ctx.save();
  ctx.translate(x, base);
  ctx.globalAlpha = 1 - t * 0.3;
  ctx.beginPath();
  ctx.rect(-reach, seam, reach * 2, height + reach);
  ctx.clip();
  ctx.translate(tree.breakFx.dir * 3 * t, 0);
  ctx.rotate(tree.breakFx.dir * 0.08 * t);
  paintWholeTree(ctx, planet, tree, 0, 0, time, wind, rootsOn);
  ctx.restore();

  // La copa y la parte superior del mismo sprite quiebran desde la unión del tronco.
  ctx.save();
  ctx.translate(x, base);
  ctx.globalAlpha = 1 - t * 0.58;
  ctx.beginPath();
  ctx.rect(-reach, -height - reach, reach * 2, height + reach + seam);
  ctx.clip();
  ctx.translate(0, seam);
  ctx.rotate(tree.breakFx.dir * (t * t) * 1.05);
  paintWholeTree(ctx, planet, tree, 0, -seam, time, wind, rootsOn);
  ctx.restore();
}

/** Dibuja un arbol con la base en (x, base), en coordenadas de pantalla. */
export function drawTree(ctx, t, x, base) {
  const fn = DIBUJOS[t.kind];
  if (!fn) return;
  const k = FASE[t.fase === undefined ? 2 : t.fase] || 1;
  fn(ctx, PAL[t.kind] || PAL.roble, x, base,
    Math.max(4, Math.round(t.alto * k)), Math.max(3, Math.round(t.ancho * k)), t.variante);
}

/**
 * Dibuja los arboles visibles. Se salta los que caen fuera de la pantalla
 * (con margen) y envuelve la x para que los del borde salgan por el otro lado.
 */
export function drawVegetation(ctx, planet, camX, camY, w, time=0, wind=0, rootsOn=true) {
  const arboles = planet.trees;
  if (!arboles || !arboles.length) return;
  const treeEnd=diagnostics.start("vegetation.trees");
  const visibleTrees=visibleSpatialItems(planet,arboles,camX,w,100);
  if(diagnostics.enabled){diagnostics.add("vegetation.trees.total",arboles.length);diagnostics.add("vegetation.trees.candidates",visibleTrees.length);}
  for (const t of visibleTrees) {
    if (t.talado && !t.breakFx) continue;
    const sx = wrapDelta(camX, t.x, planet.width);
    if (sx < -100 || sx > w + 100) continue;
    if (t.breakFx) {
      drawBreakingTree(ctx, planet, t, Math.round(sx), Math.round(t.y - camY), time, wind, rootsOn);
      continue;
    }
    if(['roble','abeto','cactus'].includes(t.kind)){
      canopy(ctx,planet,t,Math.round(sx),Math.round(t.y-camY),time,wind,rootsOn);continue;
    }
    drawTree(ctx, t, Math.round(sx), Math.round(t.y - camY));
  }
  treeEnd?.();
}

/** ¿Que arbol en pie hay bajo este punto del mundo? Devuelve null si ninguno. */
export function treeAtPoint(planet, wx, wy) {
  if (!planet.trees) return null;
  const candidates=visibleSpatialItems(planet,planet.trees,wx,0,100);
  // La última copa pintada es la que está delante en un solapamiento.
  for (let i=candidates.length-1;i>=0;i--) {
    const t=candidates[i],dx=wrapDelta(t.x,wx,planet.width),dy=wy-t.y;
    if (t.talado || Math.abs(dx)>100 || dy< -125 || dy>2) continue;
    if(['roble','abeto','cactus'].includes(t.kind)){
      if(botanicalHit(plantShape(t,planet.biomeAt(t.x)),dx,dy))return t;
      continue;
    }
    const k = FASE[t.fase === undefined ? 2 : t.fase] || 1;
    const alto = Math.max(4, Math.round(t.alto * k));
    const ancho = Math.max(3, Math.round(t.ancho * k));
    if (Math.abs(wrapDelta(wx, t.x, planet.width)) > ancho * 0.5 + 2) continue;
    if (wy > t.y + 2 || wy < t.y - alto) continue;
    return t;
  }
  return null;
}

/** ¿Hay un arbol en pie al alcance de esta x? Devuelve el mas cercano. */
export function treeInReach(planet, px, alcance = 22) {
  return planet.treeNear ? planet.treeNear(px, alcance) : null;
}

// ------------------------------------------------------------ vegetacion baja
/** Paleta y tamano de cada clase de planta. */
const PLANTAS = {
  hierba: { color: "#4f9c4a", luz: "#7cc46f", alto: 8 },
  matorral: { color: "#3f7a3c", luz: "#639c58", alto: 7 },
  liquen: { color: "#7d9c7a", luz: "#a8c4a2", alto: 4 },
  hongo: { color: "#c46b6b", luz: "#f0d9c0", alto: 8 },
  cristalillo: { color: "#b58ad8", luz: "#e6d6ff", alto: 11 },
  hueso: { color: "#d8d2c0", luz: "#f0ece0", alto: 5 },
};

/** Dibuja una planta con la base en (x, base), en coordenadas de pantalla. */
export function drawPlant(ctx, p, x, base) {
  const sh=herbShape(p);if(sh){ctx.drawImage(sh.m.img,x-sh.x0,base-sh.y0);return;}
  const cfg = PLANTAS[p.kind];
  if (!cfg) return;
  const v = p.variante || 0.5;
  switch (p.kind) {
    case "hierba": {
      // tres briznas inclinadas, cada una a su aire
      for (let i = -1; i <= 1; i++) {
        const h = Math.round(cfg.alto * (0.6 + v * 0.6));
        const dx = i * 3;
        r(ctx, cfg.color, x + dx, base - h, 1, h);
        r(ctx, cfg.luz, x + dx, base - h, 1, Math.max(1, Math.round(h * 0.3)));
        r(ctx, cfg.color, x + dx + (i > 0 ? 1 : -1), base - h - 1, 1, 2);
      }
      break;
    }
    case "matorral": {
      const w = Math.round(6 + v * 3);
      const h = Math.round(cfg.alto * (0.7 + v * 0.5));
      for (let dy = -h; dy <= 0; dy++) {
        const hw = Math.sqrt(Math.max(0, h * h - dy * dy)) * (w / h);
        if (hw < 0.5) continue;
        r(ctx, dy < -h * 0.4 ? cfg.luz : cfg.color, x - hw, base + dy, hw * 2, 1);
      }
      break;
    }
    case "liquen": {
      const w = Math.round(5 + v * 5);
      r(ctx, cfg.color, x - w / 2, base - 3, w, 3);
      r(ctx, cfg.luz, x - w / 2, base - 3, Math.max(1, Math.round(w * 0.4)), 1);
      break;
    }
    case "hongo": {
      const h = Math.round(cfg.alto * (0.7 + v * 0.5));
      r(ctx, cfg.luz, x, base - h + 2, 2, h - 2);                 // pie
      r(ctx, cfg.color, x - 3, base - h, 7, 3);                   // sombrero
      r(ctx, cfg.luz, x - 1, base - h, 2, 1);
      break;
    }
    case "cristalillo": {
      const h = Math.round(cfg.alto * (0.6 + v * 0.7));
      for (let dy = 0; dy < h; dy++) {
        const hw = Math.max(1, Math.round((1 - dy / h) * 2.5));
        r(ctx, dy < h * 0.3 ? cfg.luz : cfg.color, x - hw, base - h + dy, hw * 2, 1);
      }
      break;
    }
    case "hueso": {
      const w = Math.round(4 + v * 4);
      r(ctx, cfg.color, x - w / 2, base - 2, w, 2);
      r(ctx, cfg.luz, x - w / 2, base - 2, w, 1);
      r(ctx, cfg.color, x - w / 2, base - 4, 1, 2);
      r(ctx, cfg.color, x + w / 2 - 1, base - 4, 1, 2);
      break;
    }
    default:
      break;
  }
}

/** Dibuja la vegetacion baja visible. */
export function drawPlants(ctx, planet, camX, camY, w) {
  const lista = planet.plants;
  if (!lista || !lista.length) return;
  const plantEnd=diagnostics.start("vegetation.plants");
  const visiblePlants=visibleSpatialItems(planet,lista,camX,w,24);
  if(diagnostics.enabled){diagnostics.add("vegetation.plants.total",lista.length);diagnostics.add("vegetation.plants.candidates",visiblePlants.length);}
  for (const p of visiblePlants) {
    if (p.talado) continue;
    const sx = wrapDelta(camX, p.x, planet.width);
    if (sx < -24 || sx > w + 24) continue;
    drawPlant(ctx, p, Math.round(sx), Math.round(p.y - camY));
  }
  plantEnd?.();
}

/** ¿Que mata recogible hay bajo este punto del mundo? */
export function plantAtPoint(planet, wx, wy) {
  if (!planet.plants) return null;
  const candidates=visibleSpatialItems(planet,planet.plants,wx,0,12);
  for (let i=candidates.length-1;i>=0;i--){
    const p=candidates[i],dx=wrapDelta(p.x,wx,planet.width),dy=wy-p.y;
    if (p.talado || !p.drop || Math.abs(dx)>12 || dy< -16 || dy>2) continue;
    const sh=herbShape(p);if(sh){if(botanicalHit(sh,dx,dy))return p;continue;}
    const cfg = PLANTAS[p.kind];
    if (!cfg) continue;
    if (Math.abs(wrapDelta(wx, p.x, planet.width)) > 4) continue;
    const alto = cfg.alto * (0.6 + (p.variante || 0.5) * 0.6) + 2;
    if (wy > p.y + 2 || wy < p.y - alto) continue;
    return p;
  }
  return null;
}

/** ¿Hay una planta recogible al alcance? Devuelve la mas cercana. */
export function plantInReach(planet, px, alcance = 20) {
  if (!planet.plants) return null;
  const candidates=visibleSpatialItems(planet,planet.plants,px,0,alcance);
  let mejor = null, mejorD = alcance;
  for (const p of candidates) {
    if (p.talado || !p.drop) continue;
    const d = Math.abs(wrapDelta(px, p.x, planet.width));
    if (d <= mejorD) { mejorD = d; mejor = p; }
  }
  return mejor;
}
