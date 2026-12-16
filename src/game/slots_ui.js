/**
 * Selector de espacios de partida: tres filas con miniatura, fecha y hora.
 * Lo usan tanto el menu principal (cargar) como la pausa (guardar).
 */
import { drawText, drawTextShadow } from "./assets.js";
import { SLOT_COUNT, AUTO_INDEX } from "./saves.js";

const GOLD = "#ffcf6b";
const INK = "#cfe3ff";
const CYAN = "#7ee7ef";
const DIM = "#7f8db0";

export const SLOT_ROW_H = 38;
export const SLOT_TOP = 46;
const THUMB_W = 53;
const THUMB_H = 30;

export function slotRowY(i) { return SLOT_TOP + i * SLOT_ROW_H; }

/**
 * Dibuja el panel de espacios. `mode` es 'save' o 'load'.
 * Devuelve el rectangulo de cada fila para que el raton pueda pulsarlas.
 */
export function renderSlotPicker(ctx, w, h, saves, index, i18n, mode, title, pad=false, footer=true, tools='') {
  const rects = [];
  ctx.fillStyle = "rgba(5,7,15,0.90)";
  ctx.fillRect(0, 0, w, h);
  drawTextShadow(ctx, index>=3?i18n.t('importedGames'):title, w / 2, 7, GOLD, 1, "center");

  const base=index>=3?3:0;
  const tabs=[['local',i18n.t('localBank')],['imported',i18n.t('importBank')]];
  if(tools)tabs.push(['bearing',i18n.language==='en'?'Bearing':'Rumbo']);if(tools==='archive')tabs.push(['files',i18n.t('saveFiles')]);
  const keys={delRows:[]},gap=3,dx=Math.floor((w-20+gap)/tabs.length);
  tabs.forEach(([id,label],j)=>{const r=keys[id]={x:10+j*dx,y:22,w:dx-gap,h:16},on=j===base/3;
    ctx.fillStyle=on?'#294742':'#182a30';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.fillStyle=on?'#9bd6be':'#47605c';ctx.fillRect(r.x,r.y+r.h-2,r.w,2);drawText(ctx,label,r.x+r.w/2,r.y+4,on?'#e6efe1':INK,1,'center');});
  for (let i = 0; i < SLOT_COUNT; i++) {
    const y = slotRowY(i);
    const sel = base+i === index;
    ctx.fillStyle = sel ? "rgba(126,231,239,0.16)" : "rgba(20,26,44,0.55)";
    ctx.fillRect(10, y - 4, w - 20, SLOT_ROW_H - 4);
    if (sel) {
      ctx.fillStyle = CYAN;
      ctx.fillRect(10, y - 4, 2, SLOT_ROW_H - 4);
    }

    // miniatura
    const bx = 16, by = y-2;
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(bx, by, THUMB_W, THUMB_H);
    const thumb = saves.thumbOf(base+i);
    if (thumb && thumb.complete && thumb.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(thumb, bx, by, THUMB_W, THUMB_H);
      ctx.imageSmoothingEnabled = false;
    } else {
      drawText(ctx, "-", bx + THUMB_W / 2, by + THUMB_H / 2 - 3, DIM, 1, "center");
    }
    ctx.fillStyle = "rgba(126,231,239,0.5)";
    ctx.fillRect(bx, by, THUMB_W, 1);
    ctx.fillRect(bx, by + THUMB_H - 1, THUMB_W, 1);
    ctx.fillRect(bx, by, 1, THUMB_H);
    ctx.fillRect(bx + THUMB_W - 1, by, 1, THUMB_H);

    // textos
    const tx = bx + THUMB_W + 10;
    const slot = saves.get(base+i);
    drawText(ctx, i18n.t(base?"importedSlot":"slot") + " " + (i + 1), tx, by + 2, sel ? "#ffffff" : INK, 1);
    if(slot&&base){const r=keys.delRows[i]={x:w-64,y:by+2,w:49,h:25};ctx.fillStyle='#29363b';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.fillStyle='#7e8179';ctx.fillRect(r.x,r.y,r.w,1);drawText(ctx,i18n.t('deleteSlot'),r.x+r.w/2,r.y+9,INK,1,'center');}
    if (slot) {
      drawText(ctx, slot.date + "  " + slot.time, tx, by + 14, slot.date ? INK : DIM, 1);
      drawText(ctx, (slot.galaxy?.system&&slot.galaxy.system!=="G00"?slot.galaxy.system+" / ":"")+(slot.planetName || "?") + "  " + Math.round((slot.explored || 0) * 100) + "%",
        tx, by + 24, DIM, 1);
    } else {
      drawText(ctx, i18n.t("empty"), tx, by + 14, DIM, 1);
    }
  }

  for (let i = 0; i < SLOT_COUNT; i++) {
    rects.push({ x: 10, y: slotRowY(i) - 4, w: w - 20, h: SLOT_ROW_H - 4 });
  }

    // 1.6.6 · Espacio automático: se lee aparte de los tres manuales porque no es
  // uno de ellos. En «Guardar» no se ofrece: nadie escribe a mano ahí.
  const autoY = slotRowY(SLOT_COUNT) - 4;
  if (mode !== "save") rects.push({ x: 10, y: autoY, w: w - 20, h: SLOT_ROW_H - 4 });
  if (mode !== "save") {
    const selAuto = index === AUTO_INDEX;
    ctx.fillStyle = selAuto ? "rgba(126,231,239,0.16)" : "rgba(20,26,44,0.55)";
    ctx.fillRect(10, autoY, w - 20, SLOT_ROW_H - 4);
    if (selAuto) {
      ctx.fillStyle = CYAN;
      ctx.fillRect(10, autoY, 2, SLOT_ROW_H - 4);
    }
    const rec = saves.autoRecord();
    drawText(ctx, i18n.t("autoSlot"), 16, autoY + 4, selAuto ? "#ffffff" : INK, 1);
    if (rec) {
      drawText(ctx, (rec.date || "") + "  " + (rec.time || ""), 16, autoY + 15, INK, 1);
      drawText(
        ctx,
        (rec.galaxy?.system && rec.galaxy.system !== "G00" ? rec.galaxy.system + " / " : "") +
          (rec.planetName || "?") + "  " + Math.round((rec.explored || 0) * 100) + "%",
        16, autoY + 25, DIM, 1);
    } else {
      drawText(ctx, i18n.t("empty"), 16, autoY + 15, DIM, 1);
    }
  }

  // Volver y borrar tambien son zonas pulsables: en el movil no hay ESC ni B
  // y sin ellas el panel seria una trampa.
  const bw = 56, bh = 14, by = 4;
  const back = { x: 6, y: by, w: bw, h: bh };
  const del = { x: w - 6 - bw, y: by, w: bw, h: bh };
  const ocupado = !saves.isEmpty(index);
  for (const [b, label, activo] of [
    [back, i18n.t("back"), true],
    [del, i18n.t("deleteSlot"), ocupado],
  ]) {
    ctx.fillStyle = activo ? "rgba(20,26,44,0.85)" : "rgba(20,26,44,0.4)";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = activo ? "rgba(126,231,239,0.55)" : "rgba(126,231,239,0.2)";
    ctx.fillRect(b.x, b.y, b.w, 1);
    ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
    ctx.fillRect(b.x, b.y, 1, b.h);
    ctx.fillRect(b.x + b.w - 1, b.y, 1, b.h);
    drawText(ctx, label, b.x + b.w / 2, b.y + 4, activo ? CYAN : DIM, 1, "center");
  }

  if (!saves.available && h>=205) {
    drawText(ctx, i18n.t("noStorage"), w / 2, h<205?32:h-26, "#ff8f6b", 1, "center");
  }
  if(footer)drawText(ctx, pad ? i18n.t("padSlots") : mode === "save" ? i18n.t("hintSlots") : i18n.t("hintSlotsLoad"),
    w / 2, h - 12, GOLD, 1, "center");
  return { rows: rects, back, del, keys };
}

/**
 * Aviso para sobreescribir: se dibuja encima del panel de espacios cuando el
 * elegido ya tiene una partida. Devuelve los rectangulos de los dos botones
 * para que el raton y el dedo puedan pulsarlos. `opcion` es 0 cancelar o
 * 1 sobreescribir, y por defecto se queda en cancelar: es lo que menos duele
 * si el jugador confirma sin querer.
 */
export function renderSlotConfirm(ctx, w, h, saves, index, opcion, i18n, deleting=false, pad=false) {
  const cajaW = Math.min(w - 40, 220);
  const cajaH = deleting ? 92 : 80;
  const x = Math.round((w - cajaW) / 2);
  const y = Math.round((h - cajaH) / 2);
  ctx.fillStyle = "rgba(5,7,15,0.96)";
  ctx.fillRect(x, y, cajaW, cajaH);
  ctx.fillStyle = "rgba(255,207,107,0.55)";
  ctx.fillRect(x, y, cajaW, 1);
  ctx.fillRect(x, y + cajaH - 1, cajaW, 1);
  ctx.fillRect(x, y, 1, cajaH);
  ctx.fillRect(x + cajaW - 1, y, 1, cajaH);

  drawTextShadow(ctx, i18n.t(deleting?"askErase":"overwriteTitle"), w / 2, y + 10, GOLD, 1, "center");
  drawText(ctx, i18n.t(deleting?"eraseWhich":"overwriteAsk", { n: (index>=3?i18n.t("importedSlot")+" ":"")+(index%3+1) }), w / 2, y + 26, INK, 1, "center");
  const slot = saves.get(index);
  if (slot) {
    drawText(ctx, (slot.date || "") + "  " + (slot.planetName || "?"),
      w / 2, y + 38, DIM, 1, "center");
  }

  const bw = 84, bh = 18;
  const sep = 8;
  const total = bw * 2 + sep;
  const bx0 = Math.round(w / 2 - total / 2);
  const by = y + cajaH - (deleting ? 34 : 26);
  const no = { x: bx0, y: by, w: bw, h: bh };
  const yes = { x: bx0 + bw + sep, y: by, w: bw, h: bh };
  for (const [b, label, activo] of [
    [no, i18n.t("cancel"), opcion === 0],
    [yes, i18n.t(deleting?"deleteSlot":"overwrite"), opcion === 1],
  ]) {
    ctx.fillStyle = activo ? "rgba(126,231,239,0.22)" : "rgba(20,26,44,0.85)";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = activo ? CYAN : "rgba(126,231,239,0.45)";
    ctx.fillRect(b.x, b.y, b.w, 1);
    ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
    ctx.fillRect(b.x, b.y, 1, b.h);
    ctx.fillRect(b.x + b.w - 1, b.y, 1, b.h);
    drawText(ctx, label, b.x + b.w / 2, b.y + 6, activo ? "#ffffff" : INK, 1, "center");
  }
  if(deleting)drawText(ctx, i18n.t(pad?"padConfirm":"overwriteHint"), w / 2, y + cajaH - 10, GOLD, 1, "center");
  return { yes, no };
}

export function switchBank(scene,c){
  const keys=scene.slotButtons.keys,base=scene.slotIndex>=3?3:0;
  for(let i=0;i<(keys?.delRows?.length||0);i++)if(keys.delRows[i]&&c.clicked(keys.delRows[i])){scene.slotIndex=3+i;scene.erase={index:3+i,yes:false};return true;}
  if(c.input.wasPressed('i')||c.padEdge(4)){scene.slotIndex=(3-base)+scene.slotIndex%3;return true;}
  if(keys)for(const [name,b] of [['local',0],['imported',3]])if(c.clicked(keys[name])){scene.slotIndex=b+scene.slotIndex%3;return true;}return false;
}
/** Sólo se abre por orden explícita en el selector. «Volver» jamás borra la ranura. */
export function eraseDialog(scene,c){
  const q=scene.erase;if(!q)return false;
  if(c.padBack()||c.menuPressed()||c.input.wasPressed('backspace')||(q.rects&&c.clicked(q.rects.no))){scene.erase=null;return true;}
  if(c.mapPadStep() || ['arrowleft','arrowright'].some(k=>c.input.wasPressed(k)))q.yes=!q.yes;
  const clickYes=q.rects&&c.clicked(q.rects.yes);
  if(clickYes||c.confirmPressed()){
    if(clickYes||q.yes){scene.game.saves.clear(q.index);scene.game.audio.tone(220,.08,'square',.2,'ui','ui','uiCancel');}
    scene.erase=null;
  }return true;
}
