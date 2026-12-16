import {gateStep,gatePanel} from './guardian_gate.js';
import { millPanel,millStep } from './mill_art.js';
import { wikiPanel,turnPage } from './cabinet_ui.js';
import { stepKeyPanel,nearReturns,visorReturn } from './return_field.js';
import { drawReturnPanel } from './return_panel.js';
/** Consolas de campo: nunca se compra desde el Atlas. Cada tecla también admite puntero. */
import { drawText, textWidth } from "./assets.js";
import { U, block, plate, sign } from "./panel_ink.js";
import { buyCore,rechargeCore } from './reactor_model.js';
import {startSim} from "./flight_scene.js";
import {flightDeskPanel,stepFlightDesk,deskBack} from "./flight_supply.js";
import { reactorPanel } from './reactor_art.js';
import {shrikePanel,stepShrikePage,stepBayTabs} from './alcaudon_panel.js';
import { stepChest, chestPanel } from "./vestige_panel.js";
import { WRECK_ROOMS, dockWreck } from './orbital_wreck.js';
import { roomNote } from './field_notes.js';
import { beaconLogPanel } from './ice_beacon_art.js';
import { wreckPanel } from './wreck_art.js';
import { watchHUD } from './watch_art.js';
import { VESTIGES } from "./vestige_sites.js";
import { ITEMS } from "./inventory.js";
import { caseArt } from "./supply_art.js";
import { drawGearBook, stepGearBook } from './gear_panel.js';
import { CHANNELS } from './env_gear.js';
import { fitLiner } from './supply_logic.js';
import { BRANCHES } from "./eva_upgrades.js";
import { drawWorkshop } from "./workshop_panel.js";
import { exchangePanel, stepExchange } from "./exchange_panel.js";
import { stepMetalCounter, metalCounterPanel } from "./orbe_metals.js";
import { buyLot,lotPanel } from "./port_counter.js";
import { KIT_PRICE, shopQuote, vendKit, fitUpgrade } from "./supply_logic.js";
import { lampButton,lampButtonRect } from './headlamp_art.js';
import { previewX, found, plaqueName, insideNear } from "./habitat.js";
const R = block,
  INK = "#12232c",
  DARK = "#21343c",
  STEEL = "#576a6b",
  PALE = "#e1d8ba",
  ORANGE = "#f3ae72",
  MINT = "#a4e1c9",
  PURPLE = "#dea0f6";
function button(c, list, key, x, y, w, h, txt, hi = false, disabled = false) {
  const r = { key, x, y, w, h };
  list.push(r);
  plate(c, r, disabled ? DARK : hi ? "#314d4d" : INK, disabled ? STEEL : hi ? MINT : "#9ba699");
  if (hi && !disabled) R(c, x + 2, y + 2, 2, h - 4, ORANGE);
  drawText(
    c,
    txt,
    x + w / 2,
    y + Math.floor((h - 7) / 2),
    disabled ? "#9baca8" : hi ? "#f6ebcf" : PALE,
    1,
    "center",
  );
  return r;
}
const alphabet = Array.from("ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-.");
function close(s) {
  const systems=s.supplyModal?.kind==='systems',book=['gearBook','returnKeys'].includes(s.supplyModal?.kind);s.supplyModal = null;
  if(book){s.invOpen=true;s.invUi=null;s.packPointer.reset();}
  if(systems){s.invOpen=true;s.invUi=null;s.packPointer.reset();s.pack.area='grid';}
  s.game.touch.setActive(!s.paused && !s.invOpen);
  s.sia.interrupt();
  s.consoleHeld = true;
}
/**
 * Una pulsación elige **una** tecla: la primera que la recibe, en el orden en que
 * el panel las declaró. Recorrer los rectángulos con `some`/`find` dejaba el
 * clic a medio consumir cuando la zona de un botón se solapaba con la de otro
 * (destinatario ancho y botón de volver), y el panel se quedaba sordo al toque.
 */
function pickHit(rects, clicked) {
  const list = rects || [];
  for (const r of list) if (clicked(r)) return r.key;
  return undefined;
}

export function stepSupply(s, dt, c) {
  const d = s.supplyModal,
    press = (k) => c.input.wasPressed(k);
  s.game.touch.setActive(false);
  const hit = pickHit(d.rects, (r) => c.clicked(r));
  if(d.kind==='passcode'){gateStep(s,d,dt,c,hit);return;}
  const back = press("escape") || c.padBack() || hit === "back";
  if (back) {
    if(d.kind==='wiki'&&d.sheet){s.game.audio.play('pageTurn',.42,0,.93);d.sheet=null;d.rects=[];return;}
    if(d.kind==='gearBook' && d.sheet){d.sheet=null;d.page=0;return;}
    if(deskBack(s))return;
    if (d.kind==='recycle' || d.kind==='orbeOre' || d.kind==='orbeMetals') {
      s.supplyModal={kind:'shop',ix:{recycle:2,orbeOre:3,orbeMetals:4}[d.kind],rects:[]};return;
    }
    close(s);
    return;
  }
  const nav = c.nav || ["left", "right", "up", "down"].find((k) => press("arrow" + k));
  if(d.kind==='mineralMill'){if(millStep(s,d,hit,nav,c.confirmPressed()))close(s);return;}
  if(d.kind==='wiki'){turnPage(s,d,hit,nav,c.confirmPressed());return;}
  if(d.kind==='armory'||d.kind==='repair'){const action=stepFlightDesk(s,hit,nav,c.confirmPressed());if(action==='sim')startSim(s);else if(action==='close'&&!deskBack(s))close(s);return;}
  if(d.kind==='returnKeys'||d.kind==='returnBox'){if(stepKeyPanel(s,d,hit,nav,c.confirmPressed())==='close')close(s);return;}
  if(d.kind==='gearBook'){if(stepGearBook(s,d,hit,nav,c.confirmPressed())==='back')close(s);return;}
  if(d.kind==='receiver'){
    const keys=['back','dock',...(s.wreck?.logged?['replay']:[])];
    if(nav==='left'||nav==='right')d.focus=(d.focus+(nav==='left'?-1:1)+keys.length)%keys.length;
    const k=hit||(c.confirmPressed()?keys[d.focus]:null);
    if(k==='back')close(s);else if(k==='dock')dockWreck(s);else if(k==='replay'&&s.wreck?.logged)s.supplyModal={kind:'tape',from:'radio',rects:[]};return;
  }
  if(d.kind==='tape'||d.kind==='iceLog'||d.kind==='trailLog'){if(c.confirmPressed())close(s);return;}
  if(d.kind==='chest'){stepChest(s,c,hit,nav);return;}
  // 1.5.2 · Entregar en mano: se elige aliado y se manda la oferta. La pila va
  // entera; en créditos, `d.amount` guarda cuántos y `d.max` el tope real.
  if(d.kind==='give'){
    const credit=d.bank==='credits';
    if(credit){
      const keys=['back','less','more','send'];
      if(nav==='left'||nav==='right')d.focus=(d.focus+(nav==='left'?-1:1)+keys.length)%keys.length;
      const k=hit||(c.confirmPressed()?keys[d.focus]:null);
      if(k==='back'){if(!deskBack(s))close(s);return;}
      // Un toque mueve un escalón; con la tecla de confirmar encima, se acepta.
      if(k==='less'||k==='more'){
        const step=k==='less'?-1:1, top=Math.max(1,Number(d.max)||1);
        d.amount=Math.min(top,Math.max(1,(Number(d.amount)||1)+step));
        d.focus=keys.indexOf(k);s.game.audio?.tone?.(520,.04,'square',.08);return;
      }
      if(k==='send'){
        const port=s.game.crew?.hands;
        const why=port?port.offer(d.pick,'credits',d.amount):'unavailable';
        if(why){s.pack.note=why;s.pack.until=s.time+3.5;s.game.audio.play('deny');return;}
        s.game.audio.play('send');close(s);return;
      }
      return;
    }
    // 1.6.6 · De una pila se da una parte: primero cuántas unidades, luego a
    // quién. El panel no deja seguir sin haber dicho la cantidad.
    if(d.step==='amount'){
      const keys=['back','less','more','ok'];
      if(nav==='left'||nav==='right')d.focus=(d.focus+(nav==='left'?-1:1)+keys.length)%keys.length;
      const k=hit||(c.confirmPressed()?keys[d.focus]:null);
      if(k==='back'){if(!deskBack(s))close(s);return;}
      if(k==='less'||k==='more'){
        const step=k==='less'?-1:1, top=Math.max(1,Number(d.max)||1);
        d.amount=Math.min(top,Math.max(1,(Number(d.amount)||1)+step));
        d.focus=keys.indexOf(k);s.game.audio?.tone?.(520,.04,'square',.08);return;
      }
      if(k==='ok'){d.step='who';d.focus=0;s.game.audio?.tone?.(620,.05,'square',.1);}
      return;
    }
    const keys=['back',...d.list.map((t)=>'to:'+t.by),'send'];
    if(nav==='left'||nav==='right')d.focus=(d.focus+(nav==='left'?-1:1)+keys.length)%keys.length;
    const k=hit||(c.confirmPressed()?keys[d.focus]:null);
    if(k==='back'){if(!deskBack(s))close(s);return;}
    if(k&&k.startsWith('to:')){d.pick=k.slice(3);d.focus=0;return;}
    if(k==='send'&&d.pick){
      const port=s.game.crew?.hands;
      const why=port?port.offer(d.pick,'item',d.slot,Math.max(1,Number(d.amount)||1)):'unavailable';
      if(why){s.pack.note=why;s.pack.until=s.time+3.5;s.game.audio.play('deny');return;}
      s.game.audio.play('send');close(s);return;
    }
    return;
  }
  if(d.kind==='systems'||d.kind==='shipyard'){
    if(stepBayTabs(s,hit,nav))return;
    if(d.page==='shrike'){if(stepShrikePage(s,hit,nav,c.confirmPressed())==='close')close(s);return;}
  }
  if(d.kind==='systems'){
    if(!s.reactor.installed){if(c.confirmPressed())close(s);return;}
    if(nav==='left'||nav==='right')d.alt=!d.alt;
    const k=hit||(c.confirmPressed()?(d.alt?'back':'charge'):null);
    if(k==='back')close(s);
    else if(k==='charge'){d.receipt=rechargeCore(s);s.game.audio.play(d.receipt.n?'receive':'deny');}
    return;
  }
  if(d.kind==='shipyard'){
    if(nav==='left'||nav==='right')d.alt=!d.alt;
    const k=hit||(c.confirmPressed()?(d.alt?'back':'buyCore'):null);
    if(k==='back')close(s);else if(k==='buyCore'){const why=buyCore(s);d.msg=why||'coreReceived';s.game.audio.play(why?'deny':'receive');}return;
  }
  if(d.kind==='workbench'){
    const env=d.page==='env',items=env?CHANNELS:BRANCHES,opts=['section','back','fit'];
    if(nav==='up'||nav==='down'){d.branch=(d.branch+(nav==='up'?-1:1)+items.length)%items.length;d.notice=null;d.command='fit';}
    if(nav==='left'||nav==='right')d.command=opts[(opts.indexOf(d.command||'fit')+(nav==='right'?1:-1)+3)%3];
    if(hit&&/^u\d+$/.test(hit)&&Number(hit.slice(1))<items.length){d.branch=Number(hit.slice(1));d.notice=null;d.command='fit';return;}
    const k=hit||(c.confirmPressed()?(d.command||'fit'):null);
    if(k==='section'){d.page=env?'suit':'env';d.branch=0;d.notice=null;d.command='fit';return;}
    if(k==='back'){close(s);return;}
    if(k==='fit'){const why=(env?fitLiner:fitUpgrade)(s,items[d.branch]);d.notice=why||'evaInstalled';if(!why)s.game.audio.tone(752,.13,'triangle',.16,'ui','ui','uiConfirm');else s.game.audio.play('deny');}
    return;
  }
  if (d.kind==='orbeMetals') {
    if (stepMetalCounter(s,hit,nav,c.confirmPressed())==='catalog')
      s.supplyModal={kind:'shop',ix:4,rects:[]};
    return;
  }
  if(d.kind==='recycle'){stepExchange(s,hit,nav,c.confirmPressed());return;}
  if(d.kind==='orbeOre'){
    d.age+=dt;if(nav==='left'||nav==='right')d.alt=!d.alt;
    const k=hit||(c.confirmPressed()?(d.alt||d.paid?'back':'lotBuy'):null);
    if(k==='back'){s.supplyModal={kind:'shop',ix:3,rects:[]};return;}
    if(k==='lotBuy'&&d.age>=.32){const why=buyLot(s);s.game.audio.play(why?'deny':'receive');}return;
  }
  if (d.kind === "shop") {
    const opts=['back','buy','recycle','oreLots','metals'];d.ix=d.ix??1;
    if(nav==='left'||nav==='right')d.ix=(d.ix+(nav==='right'?1:-1)+opts.length)%opts.length;
    else if(nav==='up'||nav==='down'){
      if(d.ix===4)d.ix=d.prevCol??1;else {d.prevCol=d.ix;d.ix=4;}
      return;
    }
    const k=hit||(c.confirmPressed()?opts[d.ix]:null);
    if(k==='metals'){s.supplyModal={kind:'orbeMetals',item:'copper',focus:1,rects:[]};return;}
    if(k==='oreLots'){s.supplyModal={kind:'orbeOre',age:0,rects:[]};return;}
    if(k==='recycle'){s.supplyModal={kind:'recycle',rects:[]};return;}
    const ok=k==='buy';
    if (ok) {
      const reason = vendKit(s);
      if (!reason) {
        close(s);
        s.game.audio.setWorld(s.game.worldVisible);s.game.audio.play("kitMotor",.86);
      } else {d.reason=reason;s.game.audio.play('deny');}
    } else if(k==='back') close(s);
    return;
  }
  if (d.kind === "plan") {
    const axis = c.moveX();
    previewX(s, dt * 102 * axis + (hit === "left" ? -16 : hit === "right" ? 16 : 0));
    if (hit === "build" || c.confirmPressed()) {
      if (found(s)) {
        s.game.audio.tone(445, 0.16, "triangle", 0.2, "ui", "ui", "bayCraft");
        close(s);
      } else s.game.audio.play('deny');
    }
    return;
  }
  if (d.kind === "name") {
    let k = hit;
    const len = alphabet.length + 4;
    if (nav) {
      const dy = nav === "down" ? 1 : nav === "up" ? -1 : 0,
        dx = nav === "right" ? 1 : nav === "left" ? -1 : 0;
      if (d.cursor >= alphabet.length) {
        if (dy < 0) d.cursor = Math.min(alphabet.length - 1, 30 + (d.cursor - alphabet.length) * 3);
        else if (dy > 0) d.cursor = (d.cursor - alphabet.length) * 3;
        else d.cursor = alphabet.length + ((d.cursor - alphabet.length + dx + 4) % 4);
      } else if (dy && d.cursor + dy * 10 >= alphabet.length)
        d.cursor = alphabet.length + Math.min(3, Math.floor((d.cursor % 10) / 3));
      else if (dy && d.cursor + dy * 10 < 0)
        d.cursor = alphabet.length + Math.min(3, Math.floor(d.cursor / 3));
      else d.cursor = (d.cursor + (dy ? dy * 10 : dx) + alphabet.length) % alphabet.length;
    }
    if (!k && c.padEdge(0)) k = [...alphabet, "space", "del", "save", "back"][d.cursor];
    if (press("backspace") || press("delete")) k = "del";
    if (press("enter")) k = "save";
    if (!k)
      for (const key of c.input.pressed) {
        if (/^[a-záéíóúüñ0-9. -]$/i.test(key)) {
          k = key === " " ? "space" : key.toUpperCase();
          break;
        }
      }
    if (k === "back") {
      close(s);
      return;
    }
    if (k === "save") {
      const name = plaqueName(d.text);
      if (name) {
        if(s.game.crew?.active){if(!s.game.crew.fleet.rename(s,name))return;}else s.hab.name = name;
        s.game.audio.tone(590, 0.09, "triangle", 0.16, "ui", "ui", "uiConfirm");
        close(s);
      }
      return;
    }
    if (k === "del") d.text = d.text.slice(0, -1);
    else if ((k === "space" || (k && k.length === 1)) && d.text.length < 18)
      d.text += k === "space" ? " " : k;
  }
}
/** Panel de entrega en mano: lista de aliados al alcance y confirmación. */
function givePanel(c, w, h, s, d, button, t) {
  const rects = (d.rects = []),
    en = s.game.i18n.language === 'en',
    credit = d.bank === 'credits',
    slot = credit ? null : s.inventario?.slots[d.slot] || null,
    who = (d.list || []).find((p) => p.by === d.pick) || null,
    name = slot ? ITEMS?.[slot.id]?.[en ? 'en' : 'es'] || slot.id : '',
    head = credit ? (en ? 'GIVE CREDITS' : 'ENTREGAR CRÉDITOS') : en ? 'HAND OVER' : 'ENTREGAR EN MANO',
    sub = credit
      ? (d.amount || 1) + ' / ' + (d.max || 1) + (en ? ' credits' : ' créditos')
      : (slot ? slot.n + ' × ' : '') + name;
  plate(c, { x: 4, y: 4, w: w - 8, h: 26 }, INK, STEEL);
  R(c, 6, 7, 2, 20, ORANGE);
  drawText(c, head, 12, 8, PALE, 1);
  drawText(c, sub, 12, 19, MINT, 1);
  const yy = h - 24;
  if (credit) {
    // Importe: dos botones que mueven un escalón y el envío, que necesita aliado.
    button(c, rects, 'less', 6, 36, 34, 20, '− 1', d.focus === 1);
    button(c, rects, 'more', 44, 36, 34, 20, '+ 1', d.focus === 2);
    const need = !who;
    button(
      c,
      rects,
      'send',
      86,
      36,
      w - 92,
      20,
      need
        ? en ? 'Who is next to you?' : '¿A quién lo das?'
        : (en ? 'Send to ' : 'Enviar a ') + who.name,
      d.focus === 3,
      false,
    );
    button(c, rects, 'back', 6, yy, 60, 20, en ? 'Back' : 'Volver', d.focus === 0);
    if (need && (d.list || []).length) {
      // Sin destinatario no se manda: se elige con el primero de la lista.
      const first = d.list[0];
      button(c, rects, 'to:' + first.by, 70, yy, w - 76, 20,
        (en ? 'Give to ' : 'Dar a ') + first.name);
    } else
      drawText(c, en ? 'Within 5 tiles, in hand.' : 'En mano, a 5 bloques o menos.', w / 2, yy + 6, STEEL, 1, 'center');
    return;
  }
  if (d.step === 'amount') {
    // Cuántas unidades de la pila salen: un escalón por pulsación, y «Listo»
    // cuando el número es el que se quiere.
    drawText(c, en ? 'How many?' : '¿Cuántas unidades?', 6, 34, STEEL, 1);
    button(c, rects, 'less', 6, 46, 34, 20, '− 1', d.focus === 1);
    button(c, rects, 'more', 44, 46, 34, 20, '+ 1', d.focus === 2);
    drawText(c, String(d.amount || 1) + ' / ' + (d.max || 1), 92, 50, PALE, 1);
    button(c, rects, 'ok', 140, 46, w - 146, 20, en ? 'Set' : 'Listo', d.focus === 3);
    button(c, rects, 'back', 6, yy, 60, 20, en ? 'Back' : 'Volver', d.focus === 0);
    return;
  }
  const rows = d.list || [], y0 = 36, rh = 17;
  rows.forEach((p, i) => {
    const y = y0 + i * (rh + 2),
      label = p.name + ' · ' + p.distance.toFixed(1) + (en ? ' tiles' : ' bloques');
    button(c, rects, 'to:' + p.by, 6, y, w - 12, rh, label, d.focus === i);
  });
  button(c, rects, 'back', 6, yy, 60, 20, en ? 'Back' : 'Volver');
  if (d.pick) {
    const label =
      (en ? 'Give to ' : 'Dar a ') + (who?.name || '') + ' · ' + Math.max(1, Number(d.amount) || 1);
    button(c, rects, 'send', 70, yy, w - 76, 20, label, d.focus >= rows.length, false);
  } else
    drawText(c, en ? 'Choose who is next to you.' : 'Elige a quién tienes al lado.', w / 2, yy + 6, STEEL, 1, 'center');
}

export function supplyPanel(c, w, h, s) {
  const d = s.supplyModal,
    l = s.game.i18n,
    t = (k) => l.t(k),
    rects = (d.rects = []);
  if(d.kind==='give'){if(d.pick===undefined)d.pick='';if(d.focus===undefined)d.focus=0;givePanel(c,w,h,s,d,button,(k)=>l.t(k));return;}
  if(d.kind==='passcode'){gatePanel(c,w,h,s,d,button);return;}
  if(d.kind==='mineralMill'){millPanel(c,w,h,s,d,button);return;}
  if(d.kind==='wiki'){wikiPanel(c,w,h,s,d,button);return;}
  if (d.kind === "plan") {
    const v = d.plan,
      reason = v.why || "habLevel",
      msg = t(reason);
    const W = Math.min(w - 10, Math.max(215, textWidth(msg) + 15)),
      x = (w - W) >> 1;
    plate(c, { x, y: 4, w: W, h: 31 }, INK, STEEL);
    R(c, x + 2, 7, 2, 23, ORANGE);
    drawText(c, t("habSurvey") + " / N-01", w / 2, 9, PALE, 1, "center");
    drawText(c, msg, w / 2, 22, v.why ? ORANGE : MINT, 1, "center");
    const bw = Math.min(78, Math.floor((w - 84) / 2)),
      wid = 2 * bw + 66,
      xx = (w - wid) >> 1,
      yy = h - 25;
    button(c, rects, "left", xx, yy, 29, 21, "<");
    button(c, rects, "right", xx + 32, yy, 29, 21, ">");
    button(c, rects, "back", xx + 64, yy, bw, 21, t("habCancel"));
    button(c, rects, "build", xx + 67 + bw, yy, bw, 21, t("habBuild"), true, !!v.why);
    return;
  }
  R(c, 0, 0, w, h, "rgba(6,14,19,.76)");
  if(d.kind==='returnKeys'||d.kind==='returnBox'){drawReturnPanel(c,w,h,s,d,button);return;}
  if(d.kind==='gearBook'){drawGearBook(c,w,h,s,d,button);return;}
  if(d.kind==='iceLog'||d.kind==='trailLog'){beaconLogPanel(c,w,h,s,button);return;}
  if(d.kind==='receiver'||d.kind==='tape'){wreckPanel(c,w,h,s,button);return;}
  if(d.kind==='chest'){chestPanel(c,w,h,s,button);return;}
  if(d.kind==='shipyard'||d.kind==='systems'){(d.page==='shrike'?shrikePanel:reactorPanel)(c,w,h,s,d,button);return;}
  if(d.kind==='armory'||d.kind==='repair'){flightDeskPanel(c,w,h,s,d,button);return;}
  if(d.kind==='orbeMetals'){metalCounterPanel(c,w,h,s,d,button);return;}
  if(d.kind==='orbeOre'){lotPanel(c,w,h,s,d,button);return;}
  if(d.kind==='workbench'){drawWorkshop(c,w,h,s,d,button);return;}
  if(d.kind==='recycle'){exchangePanel(c,w,h,s,d,button);return;}
  if (d.kind === "shop") {
    const W = Math.min(w - 10, 348),
      H = Math.min(h - 6, 173),
      x = (w - W) >> 1,
      y = (h - H) >> 1;
    plate(c, { x, y, w: W, h: H }, INK, STEEL);
    R(c, x + 3, y + 3, W - 6, 17, DARK);
    R(c, x + 3, y + 3, 3, 17, ORANGE);
    drawText(c, t("shopTag"), x + 12, y + 8, PALE);
    drawText(c, "A-01", x + W - 10, y + 8, ORANGE, 1, "right");
    const q = shopQuote(s.inventario),
      wide = Math.round(W * 0.31),
      xx = x + wide + 12,
      yp = y + 24;
    const compact = H < 160, thumb = compact ? 36 : 59;
    R(c, x + 7, yp, wide - 2, thumb, "#192e39");
    for (let i = 8; i < wide - 6; i += 11) R(c, x + 7 + i, yp, 1, thumb - 1, "#253c43");
    caseArt(c, x + 6 + wide / 2, yp + (compact ? 21 : 39), Math.round(wide * 0.74), compact ? 13 : 25);
    drawText(c, "N-01", x + 6 + wide / 2, yp + (compact ? 26 : 46), ORANGE, 1, "center");
    drawText(c, t("kitTitle"), xx, yp + 2, PALE);
    R(c, xx, yp + 13, x + W - 9 - xx, 1, STEEL);
    if (compact) {
      drawText(c, t('tradeIolite'), xx, yp+22, PURPLE);
      drawText(c, q.avail+' / '+KIT_PRICE, x+W-10, yp+22, MINT, 1, 'right');
    } else {
      drawText(c, t("shopPrice"), xx, yp + 19, PALE);
      drawText(c, String(KIT_PRICE), x + W - 10, yp + 19, PURPLE, 1, "right");
      drawText(c, t("shopFunds"), xx, yp + 33, PALE);
      drawText(c, String(q.avail), x + W - 10, yp + 33, MINT, 1, "right");
      drawText(c, t("shopUnit"), xx, yp + 47, PURPLE);
      drawText(c, t("shopRoute"), x + 9, y + H - 65, PALE);
    }
    drawText(c, t(q.why || "ioReady"), x + 9, y + H - (compact?65:76), q.why ? ORANGE : MINT);
    // Los cuatro accesos históricos conservan sus índices y atajos. El nuevo tiene una fila propia.
    const row=[['back','habCancel'],['buy','orbeBuyKit'],['recycle','tradeTab'],['oreLots','lotTab']];
    const bw=Math.floor((W-10)/row.length),yy=y+H-52;
    row.forEach(([k,label],i)=>{
      const normal=t(label), narrow={back:t('orbeExit'),buy:'N-01',oreLots:'TX x20'};
      button(c,rects,k,x+7+i*bw,yy,bw-4,21,textWidth(normal)+6>bw-4?(narrow[k]||normal):normal,(d.ix??1)===i,k==='buy'&&!!q.why);
    });
    button(c,rects,'metals',x+7,y+H-28,W-14,21,t('orbeMetalTab'),d.ix===4);
    return;
  }
  const W = Math.min(w - 10, 336),
    H = Math.min(h - 6, 173),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  plate(c, { x, y, w: W, h: H }, INK, STEEL);
  drawText(c, t(s.game.crew?.active ? "colonyName" : "habName"), x + 9, y + 8, ORANGE);
  drawText(c, "ID / N-01", x + W - 9, y + 8, PALE, 1, "right");
  R(c, x + 7, y + 21, W - 14, 18, DARK);
  drawText(c, d.text + (Math.sin(s.time * 6) > 0 ? "_" : ""), x + 12, y + 27, MINT);
  const ww = Math.floor((W - 16) / 10),
    hh = Math.max(12, Math.min(23, Math.floor((H - 69) / 4)));
  alphabet.forEach((q, i) =>
    button(
      c,
      rects,
      q,
      x + 7 + (i % 10) * ww,
      y + 43 + Math.floor(i / 10) * hh,
      ww - 2,
      hh - 2,
      q,
      i === d.cursor,
    ),
  );
  const bar = Math.floor((W - 14) / 4);
  ["space", "del", "save", "back"].forEach((q, i) =>
    button(
      c,
      rects,
      q,
      x + 7 + i * bar,
      y + H - 23,
      bar - 2,
      18,
      t(["habSpace", "habDelete", "habSign", "habCancel"][i]),
      d.cursor === alphabet.length + i,
      q === "save" && !plaqueName(d.text),
    ),
  );
}
import { exposureAt } from './environment.js';
import { exposureBadge } from './environment_ink.js';
export function cabinHUD(c, w, h, s, clear) {
  const a = s.inside,
    l = s.game.i18n,
    g = s.game,
    t = g.touch,
    near = a.moor?null:nearReturns(s).length?'returnBox':insideNear(a,s),
    touch = g.touchDetected && !g.controls.usingPad;
  const v=a.site?VESTIGES[a.room]:null,orb=a.orbital?WRECK_ROOMS[a.room]:null,
    title = orb?l.t('wStation')+' / '+s.wreck.serial:v?l.t(v.title):s.hab.name || l.t("habDefault"),
    label = orb?(a.moor?l.t(a.moor.dir===1?'wMoorIn':'wMoorOut'):orb.code+' / '+l.t(orb.tag)):v?v.code+" / "+l.t(v.room):l.t(a.room === "lock" ? "habLock" : "habBunk"),
    W = Math.max(120, textWidth(title) + 24,textWidth(label)+24);
  plate(c, { x: 5, y: 5, w: W, h: 29 }, INK, STEEL);
  R(c, 8, 9, 2, 19, ORANGE);
  drawText(c, title, 15, 10, PALE);
  drawText(c, label, 15, 22, MINT);
  s.hud.toolRect = s.hud.packButton = null;
  s.hud.envRect = clear ? exposureBadge(c,exposureAt(s),l,5,61) : null;
  a.keys = [];
  t.setMapaVisible(false);
  t.yardWalk = !a.moor;
  const lr=clear?lampButtonRect(s,w):null;
  s.hud.lampRect=t.lampRect=lr;t.lampLit=s.lampOn;
  t.yardButtons = [...(near || lr ? ["B"] : []), "P", "M"];
  t.setActionIcon(lr&&!near?"lamp":"letra");
  t.siaRect = null;
  t.fireTouch = false;
  watchHUD(c,w,h,s,clear,near,W);lampButton(c,s,lr);
  const guide=clear&&!a.moor&&visorReturn(s);
  if(guide){const ww=textWidth(guide)+13,rx=Math.max(4,(w-ww)>>1),ry=78;
    plate(c,{x:rx,y:ry,w:ww,h:13},INK,STEEL);R(c,rx+2,ry+3,2,7,ORANGE);drawText(c,guide,rx+7,ry+3,PALE);}
  if (clear) {
    if (!touch && !g.controls.usingPad) {
      const bag = { x: w - 49, y: 5, w: 19, h: 18 };
      plate(c, bag, INK, STEEL);
      sign(c, "bag", w - 43, 10, PALE);
      s.hud.packButton = bag;
      const pp = { key: "P", x: w - 26, y: 5, w: 20, h: 18 };
      plate(c, pp, INK, STEEL);
      sign(c, "pause", w - 20, 11, PALE);
      a.keys.push(pp);
    }
    if (near) {
      const text =
        (touch ? "B" : g.controls.usingPad ? "X" : "E") +
        " / " +
        l.t({ returnBox:'lrOpen',iceLog:roomNote(s)?.read?'trAgain':'bLogRead',trailLog:roomNote(s)?.read?'trAgain':a.room==='dome'?'trPlateRead':'bLogRead',ground: v?"vExit":"habExit", lock:"habLock", bunk:"habBunk", plate:s.game.crew?.active?"colonyName":"habName", locker:"vBoxOpen",undock:"wUndock",collar:"wCollar",loom:"wLoom",spool:"wSpool",record:s.wreck?.logged?"wReplay":"wRead",box0:"vBoxOpen",box1:"vBoxOpen" }[near]);
      const bw = textWidth(text) + 20;
      button(c, a.keys, "B", (w - bw) >> 1, h - 25, bw, 19, text, true);
    }
  }
  t.yardKeys = clear ? a.keys : null;
}
