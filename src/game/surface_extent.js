/** Horizontes v1. Política de primera visita, separada del PRNG de órbitas y del terreno.
 * La clave de «records» ya es la estrella correcta; un P0 de otra estrella no es prueba de visita. */
import { makeRng } from './util.js';
// Contrato de restauración v1: independiente de la política de selección de mundos futuros.
const spansV1 = {mediano:96,grande:192,enorme:320};
const tiers = {mediano:.34, grande:.66, enorme:.82};
export function proposedWidth(sys,b) {
  const base=b.baseWidth || b.widthTiles, t=b.kind==='planeta' && tiers[b.tamano];
  if (!t) return base;
  const draw=makeRng(b.seed ^ Math.imul(sys.seed,0x85ebca6b) ^ 0x58ac7d93)();
  return draw<t ? Math.min(1024,base+spansV1[b.tamano]) : base;
}
export function surfaceStamp(b) {return {v:1,seed:b.seed,w:b.widthTiles};}
export function addedSpan(b) {return b?.baseWidth ? Math.max(0,b.widthTiles-b.baseWidth) : 0;}
export function fieldBudget(b) {return Math.min(3,Math.floor(addedSpan(b)/96));}
/**
 * 1.6.6 · Cuántos vestigios (laboratorios y bóvedas) pide un cuerpo. Las lunas
 * también los tienen: se pasean con la misma probabilidad que un planeta, y una
 * luna ancha recibe el mismo bono por horizonte.
 */
export function vestigeBudget(b) {
  if (!b || (b.kind !== 'planeta' && b.kind !== 'luna')) return 0;
  const extra = fieldBudget(b);
  // En un planeta se queda el reparto de siempre (sólo el bono de horizonte);
  // en una luna se reserva además **uno**: es su mazmorra grande.
  return b.kind === 'luna' ? Math.max(1, extra) : extra;
}
export function scaledQuota(n,b) {return addedSpan(b) ? Math.ceil(n*b.widthTiles/b.baseWidth) : n;}
// Un registro SIN marca es terreno histórico, aunque se reescriba desde una edición nueva.
// Una llegada ya comprometida también está fijada: el diario nuevo lleva su propio sello.
export function resolveSurfaces(sys,records,loading,current) {
  for (const b of sys.bodies) {
    const base=b.baseWidth || b.widthTiles, own=Object.hasOwn(records,b.id),
      active=!!loading && current===b.id, entry=active && loading.entry?.v===1 ? loading.entry : null,
      stamp=own ? records[b.id]?.surface : entry?.surface;
    b.baseWidth=base;
    const maxV1=b.kind==='planeta' ? Math.min(1024,base+(spansV1[b.tamano] || 0)) : base;
    if(own || active)b.widthTiles=stamp?.v===1 && stamp.seed===b.seed && stamp.w===maxV1 ? maxV1 : base;
    else b.widthTiles=proposedWidth(sys,b);
  }
  return sys;
}
