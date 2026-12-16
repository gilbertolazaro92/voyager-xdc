/** Una pulsación pertenece al cuerpo bajo el dedo al empezar, aunque su luna siga orbitando.
 * Cola por gesto: un click rápido entre RAF tampoco se pierde ni se convierte en dos acciones. */
import { drawText } from "./assets.js";
import { yardCard } from "./yard_card.js";
import { drawBody } from "./celestial.js";
import { BIOMES } from "./world.js";
import { surfaceProfile, surfaceGravity } from "./orbital_climate.js";

export class ChartGesture {
  constructor(canvas, enabled, pick, size) {
    this.reset();
    const point = (e) => {
      const r = canvas.getBoundingClientRect(),
        s = size();
      return {
        x: ((e.clientX - r.left) * s.width) / r.width,
        y: ((e.clientY - r.top) * s.height) / r.height,
      };
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (!enabled() || (e.button != null && e.button !== 0)) return;
      if (this.finger || e.isPrimary === false) {
        this.reset();
        return;
      }
      const q = point(e),
        target = pick(q.x, q.y);
      if (!target) return;
      this.finger = { ...q, id: e.pointerId, target, downAt: e.timeStamp, t: 0, fired: false };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    });
    const move = (e) => {
      const f = this.finger;
      if (!f || f.id !== e.pointerId) return;
      const q = point(e);
      if (Math.hypot(q.x - f.x, q.y - f.y) > 7) this.finger = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", (e) => {
      move(e);
      const f = this.finger;
      if (!f || f.id !== e.pointerId) return;
      if (enabled() && !f.fired) {
        const held = this.holdable(f) && Math.max(f.t, (e.timeStamp - f.downAt) / 1000) >= 0.5;
        this.events.push({ target: f.target, held });
      }
      this.finger = null;
    });
    const cancel = (e) => {
      if (this.finger?.id === e.pointerId) this.reset();
    };
    window.addEventListener("pointercancel", cancel);
    canvas.addEventListener("lostpointercapture", cancel);
    window.addEventListener("blur", () => this.reset());
    canvas.addEventListener("contextmenu", (e) => {
      if (enabled()) e.preventDefault();
    });
  }
  reset() {
    this.finger = null;
    this.events = [];
  }
  holdable(f) {
    return f.target.startsWith("body:") || f.target === "signal" || f.target === "yardPin";
  }
  step(dt) {
    const f = this.finger;
    if (f && !f.fired && this.holdable(f)) {
      f.t += dt;
      if (f.t >= 0.5 - 1e-9) {
        f.fired = true;
        this.events.push({ target: f.target, held: true });
      }
    }
    return this.events.shift() || null;
  }
}

import { hotPlanet } from './thermoxite.js';
import { watchReading } from './meadow_watch.js';
import { oreGrade } from "./supply_logic.js";
import { blockadePlan, blockadeLine, canLand } from "./blockade.js";
import { fortLine } from "./fort_inside.js";
import { fortGroundLine } from "./fort_ground.js";
import { makeFortress } from "./yard_plan.js";
export function surveyRows(body) {
  if(body.kind==='estacion')return [];
  const profile = surfaceProfile(body.type, body.seed),
    counts = new Map();
  for (let i = 0; i < body.widthTiles; i++) {
    const b = profile(i, body.widthTiles);
    counts.set(b, 1 + (counts.get(b) || 0));
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}
const INK = "#e4f2f8",
  DIM = "#9cabbc",
  LINE = "#36536a",
  GOLD = "#ffd081",
  MINT = "#91e1b8";
const COLORS = {
  TEMPLATE: "#72bb86",
  PRAIRIE: "#b5cb78",
  TUNDRA: "#9fcfe8",
  DESERT: "#dfac6e",
  HOT_WASTE: "#e5a272",
  ICE_WASTE: "#acdef5",
  REGOLITH: "#b5a7b5",
};
export function chartButton(ctx, r, text, bright = false) {
  ctx.fillStyle = bright ? "#244846" : "#17283b";
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = bright ? MINT : LINE;
  ctx.fillRect(r.x, r.y, r.w, 1);
  ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);
  drawText(ctx, text, r.x + r.w / 2, r.y + Math.floor((r.h - 7) / 2), bright ? "#d3ffdd" : INK, 1, "center");
}
export function dossier(ctx, w, h, i18n, b, rows, hab=null, signal=null, ambient=null,record=null,colony=null) {
  if(b.kind==='estacion')return yardCard(ctx,w,h,i18n,b);
  const W = Math.min(380, w - 14),
    H = Math.min(207, h - 8),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    compact = H < 196 || W < 340;
  const lang = i18n.language,
    gold = b.zone === "hot" ? "#ecae7b" : b.zone === "cold" ? "#a8d7f3" : MINT;
  ctx.fillStyle = "rgba(3,7,15,.83)";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#0b1727";
  ctx.fillRect(x, y, W, H);
  ctx.fillStyle = LINE;
  ctx.fillRect(x, y, W, 1);
  ctx.fillRect(x, y + H - 1, W, 1);
  ctx.fillStyle = "#172c40";
  ctx.fillRect(x + 1, y + 1, W - 2, 15);
  ctx.fillStyle = gold;
  ctx.fillRect(x, y, 3, 16);
  const watch=watchReading(b,record),risk=watch==='yes'?2:(b.danger||0), marker=[MINT,GOLD,"#ff9378"][risk];
  for(let i=0;i<3;i++){ctx.fillStyle=i<=risk?marker:LINE;ctx.fillRect(x+7+i*3,y+10-i*2,2,3+i*2);}
  drawText(ctx, i18n.t(watch==='yes'?"riskMeadow":watch==='possible'?"riskMaybeMeadow":"risk"+risk), x + 20, y + 5, marker);
  drawText(ctx, "NAV / " + b.id, x + W - 9, y + 5, gold, 1, "right");
  const by = y + H - (compact ? 74 : 83);
  const tone = ambient === 'envRad' ? '#ecc197' : ambient === 'envCold' ? '#b7dfea' : ambient === 'envHot' ? '#f0b68e' : '#bad9cf';
  ctx.fillStyle = '#172932';ctx.fillRect(x+2,y+17,W-4,13);
  drawText(ctx, i18n.t('envBand')+' / '+i18n.t(ambient || 'envQuiet'), x+8,y+20,tone);
  drawText(ctx, i18n.t('envRead'), x+W-9,y+20,DIM,1,'right');
  const artW = compact ? 80 : 100,
    bx = x + artW + 12,
    top = y + 34,
    artH = Math.min(compact ? 52 : 72, by - top - 3);
  ctx.fillStyle = "#0e2031";
  ctx.fillRect(x + 8, top, artW - 4, artH);
  for (let i = 0; i < artW - 4; i += 10) {
    ctx.fillStyle = "#183043";
    ctx.fillRect(x + 8 + i, top, 1, artH);
  }
  for (let j = 0; j < artH; j += 10) {
    ctx.fillStyle = "#183043";
    ctx.fillRect(x + 8, top + j, artW - 4, 1);
  }
  drawBody(ctx, b, x + artW / 2 + 5, top + artH / 2, compact ? 15 : 21);
  drawText(
    ctx,
    i18n.t(b.kind === "luna" ? "moon" : "planet") + " / " + i18n.t("arc_" + b.zone),
    bx,
    top,
    DIM,
  );
  // 1.6.1 · Alerta de fortaleza: placa roja sobre la miniatura del cuerpo. No mueve nada
  // más de la ficha; se lee antes de viajar y no revela botín ni defensas concretas.
  const sealed = b.fortress && blockadePlan({ seed: b.seed }, b) && !canLand(record, blockadePlan({ seed: b.seed }, b));
  if(b.fortress){
    ctx.fillStyle='#3a1220';ctx.fillRect(x+9,top,artW-6,12);
    ctx.fillStyle='#ff9378';ctx.fillRect(x+9,top,artW-6,1);
    drawText(ctx,i18n.t('fortTag'),x+artW/2+4,top+3,'#ffd0c4',1,'center');
  }
  // 1.6.2 · Sello: con defensas pendientes la placa lo dice; no se puede bajar todavía.
  if(sealed){
    const tagW=artW-6,ty=top+13;
    ctx.fillStyle='#2a0d16';ctx.fillRect(x+9,ty,tagW,11);
    drawText(ctx,i18n.t('fortSealed'),x+artW/2+4,ty+2,'#ffb3a2',1,'center');
  }
  // Sólo una señal ya oída en esta expedición se copia a la ficha del cuerpo anfitrión.
  if(signal){const tag=(signal.logged?'REC ':'RX ')+signal.serial;ctx.fillStyle='#1e343c';ctx.fillRect(x+9,top+artH-12,artW-6,11);drawText(ctx,tag,x+artW/2+5,top+artH-10,MINT,1,'center');}
  const titleScale = b.name.length * 12 <= x + W - 9 - bx && !compact ? 2 : 1;
  drawText(ctx, b.name, bx, top + 12, INK, titleScale);
  const gy = top + (compact ? 25 : 36),
    grx = bx + (compact ? 111 : 129);
  drawText(ctx, i18n.t("tempMean"), bx, gy, DIM);
  drawText(ctx, i18n.t("relGravity"), grx, gy, DIM);
  drawText(ctx, (b.temperatureC > 0 ? "+" : "") + b.temperatureC + " °C", bx, gy + 12, gold, compact ? 1 : 2);
  drawText(ctx, surfaceGravity(b.widthTiles).accel.toFixed(2) + "X", grx, gy + 12, INK, compact ? 1 : 2);
  ctx.fillStyle = LINE;
  ctx.fillRect(x + 8, by, W - 16, 1);
  drawText(ctx, i18n.t("surfMix"), x + 9, by + (compact ? 3 : 6), INK);
  drawText(ctx, i18n.t(b.baseWidth<b.widthTiles ? "longSize" : "bodySize", { tiles: b.widthTiles }), x + W - 9, by + (compact ? 3 : 6), DIM, 1, "right");
  let n = 0;
  const bar = W - 18;
  rows.forEach(([id, count], i) => {
    const a = Math.round((bar * n) / b.widthTiles);
    n += count;
    ctx.fillStyle = COLORS[id];
    ctx.fillRect(x + 9 + a, by + (compact ? 13 : 19), Math.round((bar * n) / b.widthTiles) - a, 4);
    const xx = x + 9 + (i % 2) * Math.floor(bar / 2),
      yy = by + (compact ? 21 : 29) + Math.floor(i / 2) * (compact ? 10 : 12);
    ctx.fillStyle = COLORS[id];
    ctx.fillRect(xx, yy + 1, 5, 5);
    drawText(ctx, BIOMES[id][lang] + " " + Math.round((count / b.widthTiles) * 100) + "%", xx + 9, yy, INK);
  });
  if(hotPlanet(b))drawText(ctx,i18n.t("heatSignal"),x+9,by+(compact ? 31 : 41),"#ff9985");
  drawText(ctx,i18n.t(oreGrade(b)),x+9,by+(compact ? 43 : 53),"#d9a9e5");
  const dismiss = { x: x + W - 96, y: y + H - 24, w: 87, h: 19 };
  // 1.6.2 · Con fortaleza, el pie dice qué defensas quedan; el sello sólo calla cuando no queda
  // ninguna fase. Se lee en la ficha, no en el HUD, y no revela cuántos enemigos hay en cada una.
  // El plan depende del sistema (semilla) y del cuerpo; la ficha sólo recibe el del cuerpo,
  // así que se usa su propia semilla como semilla de sistema: misma cuenta en toda la partida.
  const plan = blockadePlan({ seed: b.seed }, b),
    line = plan ? blockadeLine(record, plan, lang === "en") : "",
    open = plan ? !canLand(record, plan) : false;
  // 1.6.3 · Con la órbita limpia, la ficha dice cuántas salas quedan dentro, sin revelar el botín.
  const inside = plan && !open ? fortLine(record, b.id, makeFortress(b, b.seed), lang === "en") : "";
    // 1.6.4 · Con la órbita limpia y las salas tomadas, la ficha avisa de lo que pisa en el suelo.
  // El suelo fortaleza vuelve a estar guarnecido cada vez: no se lleva cuenta de lo abatido.
  const groundLine = b.fortress && !plan ? fortGroundLine(b, lang === "en") : "";
  if(!colony)drawText(ctx, inside || groundLine || line || (hab?.body===b.id?(i18n.t("habDefault")+" / "+(hab.name||i18n.t("habPlate"))):i18n.t("surveyOnly")), x + 9, y + H - 17, open?'#f2aebb':(plan?MINT:DIM));
  chartButton(ctx, dismiss, i18n.t("back"), true);
  return dismiss;
}
