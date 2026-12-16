import { portAttitude, hullInk } from "./live_motion.js";
import { drawPilotTags } from "./pilot_tags.js";
/** Cámara de aproximación y cámara de cubierta. Nunca se dibujan terreno, meteorología, radar ni arma en la estación. */
import { clamp, lerp, makeRng } from "./util.js";
import { drawText, drawTextShadow, textWidth, makeCanvas } from "./assets.js";
import { U, block, plate, sign } from "./panel_ink.js";
import { exposureAt } from './environment.js';
import { exposureBadge } from './environment_ink.js';
import { METAL, hullPlate, hullIcon } from "./yard_hull.js";
import { deckScene } from "./yard_decks.js";
import { nodeLabel, yardService } from "./yard_plan.js";
import { fortGuardRooms, cleanedRooms } from "./fort_inside.js";
import { guardHere } from "./fort_watch.js";
import { NaveAlondra } from "./alondra_model.js";
const K = METAL,
  R = block,
  ease = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
const skies = new WeakMap();
function sky(def, w, h) {
  let v = skies.get(def);
  if (v && v.w === w && v.h === h) return v.im;
  const im = makeCanvas(w, h),
    c = im.getContext("2d"),
    buf = c.createImageData(w, h),
    s = buf.data,
    r = makeRng(def.seed ^ 0x40d871),
    sunX = -0.032 * w,
    sunY = h * (0.32 + 0.1 * def.hull.sun),
    radius = Math.max(13, h * 0.16);
  const dither = [0, 2, 1, 3],
    b0 = r() * 0.32 + 0.16;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - sunX,
        dy = y - sunY,
        dd = (Math.sqrt(dx * dx + dy * dy) - radius) / h;
      const corona = 1 / (1 + Math.max(0, dd) * Math.max(0, dd) * 64),
        lip = Math.max(0, 1 - Math.abs(dd) * 55),
        u = x / w,
        ny = y / h,
        neb = 0.35 + 0.65 * Math.max(0, 1 - 3.1 * Math.abs(ny - b0 - 0.4 * u - 0.06 * Math.sin(u * 7))),
        n = dither[(y % 2) * 2 + (x % 2)] * 0.62;
      const i = (y * w + x) * 4;
      if (dd <= 0) {
        s[i] = 252;
        s[i + 1] = 218 + lip * 10;
        s[i + 2] = 146 + lip * 32;
      } else {
        s[i] = 9 + neb * 6 + corona * 76 + lip * 115 + n;
        s[i + 1] = 18 + neb * 9 + corona * 41 + lip * 73 + n;
        s[i + 2] = 29 + neb * 10 + corona * 12 + lip * 28 + n;
      }
      s[i + 3] = 255;
    }
  }
  c.putImageData(buf, 0, 0);
  for (let i = 0; i < (w * h) / 197; i++) {
    const x = r() * w,
      y = r() * h,
      br = r();
    if (Math.hypot(x - sunX, y - sunY) < radius + 2) continue;
    R(
      c,
      x,
      y,
      br > 0.982 ? 2 : 1,
      1,
      br > 0.975 ? "#f0dcc0" : br > 0.82 ? "#96a6a4" : br > 0.45 ? "#5a6b73" : "#384b58",
    );
    if (br > 0.996) {
      R(c, x - 1, y, 4, 1, "#a7b3ad");
      R(c, x, y - 1, 1, 3, "#c3c8b9");
    }
  }
  skies.set(def, { w, h, im });
  return im;
}
function poseAt(w, h, y, p) {
  const k = clamp(Math.min((w * 0.67) / 280, (h * 0.68) / 150), 0.43, 2.7),
    x = w * 0.63 - 140 * k,
    top = h * 0.49 - 75 * k,
    endX = x + 72 * k,
    endY = top + 83 * k,
    startX = w * 0.18,
    startY = h * 0.59,
    midX = Math.max(startX + 6, endX - 44 * k),
    midY = top + 56 * k;
  const q = ease(p / 0.69),
    down = ease((p - 0.66) / 0.34);
  return {
    k,
    x,
    top,
    px: lerp(lerp(startX, midX, q), endX, down),
    py: lerp(lerp(startY, midY, q), endY, down),
    endX,
    endY,
  };
}
function exterior(c, w, h, y, p) {
  const at = poseAt(w, h, y, p),
    k = at.k;
  const im = hullPlate(y.def);
  c.drawImage(im, Math.round(at.x), Math.round(at.top), Math.round(280 * k), Math.round(150 * k));
  // Luces pareadas a ambos lados del recorrido real, con un barrido que lleva al muelle lateral.
  for (let j = 1; j <= 6; j++) {
    const q = j / 7,
      g = poseAt(w, h, y, q),
      on = Math.floor(y.clock * 3) % 7 === j - 1 || Math.abs(q - p) < 0.11;
    for (const dy of [5, 11]) {
      R(c, g.px - 1, g.py + dy, 3, 1, K.rust);
      R(c, g.px, g.py + dy - 1, 2, 1, on ? K.lamp : K.cu);
    }
  }
  const moving = y.stage !== "hold";
  if (Math.sin(y.clock * 3) > 0.33) R(c, at.x + at.k * 32, at.top + (68 - y.def.hull.crane) * k, 2, 2, K.hot);
  const size = Math.min(0.4, w / 1320),
    near = k * 0.215,
    pose = y.ship.pose();
  NaveAlondra.draw(c, at.px, at.py + (moving ? 0 : Math.sin(y.clock * 1.12) * 1.3), {
    ...pose,
    ...portAttitude(y.stage,p),
    scale: lerp(size, near, ease(p)),
  });
}
export function yardWorld(c, w, h, scene) {
  const y = scene.yard,
    def = y.def,
    air = ["hold", "capture", "release"].includes(y.stage),
    p = y.stage === "capture" ? y.progress() : y.stage === "release" ? 1 - y.progress() : 0;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(sky(def, w, h), 0, 0);
  if(air){
    exterior(c,w,h,y,p);const r=scene.game.crew?.radio,tags=[];
    for(const q of r?.exterior()||[]){
      const at=poseAt(w,h,y,q.u);c.save();c.globalAlpha=.78;
      NaveAlondra.draw(c,at.px,at.py-3,hullInk(q,y.clock,lerp(Math.min(.4,w/1320),at.k*.215,ease(q.u))));c.restore();
      tags.push({text:r.tag(q),livery:q.livery,x:at.px,y:at.py-38});
    }
    drawPilotTags(c,tags,{left:0,top:0,right:w,bottom:h});
  }
  if (!air || p > 0.84) {
    const overlay = air ? ease((p - 0.84) / 0.16) : 1;
    c.globalAlpha = overlay;
    if (air) c.drawImage(sky(def, w, h), 0, 0);
    const norm = scene.game.renderer.height;
    const scale = clamp(norm / 222, 0.84, 1.36);
    deckScene(c, w, h, y, scene.game.i18n, scale, scene.game.crew?.radio?.visible(y.node)||[],scene.game.crew?.radio,scene.sia);
    c.globalAlpha = 1;
  }
  if (y.doorFlash > 0) {
    c.globalAlpha = (0.32 * y.doorFlash) / 0.26;
    R(c, 0, 0, w, h, K.void);
  }
  c.restore();
}
// Plano de bolsillo: cada celda representa una habitación real. Se ilumina la estancia actual.
export function schematic(c, r, def, here, seen) {
  const { x, y, w, h } = r,
    hubX = Math.round(x + w / 2),
    line = Math.round(y + h * 0.65),
    pitch = Math.max(4, Math.min(12, Math.floor((w / 2 - 7) / 4)));
  function box(cx, cy, id) {
    const bright = id === here;
    R(c, cx - 2, cy - 2, 5, 5, bright ? K.hot : seen?.has(id) ? K.cream : K.steel);
    R(c, cx - 1, cy - 1, 3, 3, bright ? K.cu : K.cut);
  }
  for (const [s, dir] of [
    ["A", -1],
    ["B", 1],
  ]) {
    const n = def.wings[s].length;
    R(c, dir < 0 ? hubX - (n + 0.5) * pitch : hubX, line, (n + 0.5) * pitch, 1, K.iron);
    box(hubX + dir * pitch * 0.5, line, s);
    def.wings[s].forEach((id, i) => {
      const dx = hubX + dir * pitch * (1 + i);
      R(c, dx, line - 5, 1, 5, K.steel);
      box(dx, line - 7, id);
    });
  }
  R(c, hubX, line, 1, 6, K.steel);
  R(c,hubX,line+6,pitch+3,1,K.steel);box(hubX+pitch+3,line+6,"M-01");
  R(c,hubX-pitch-3,line+6,pitch+3,1,K.steel);box(hubX-pitch-3,line+6,"M-02");
  box(hubX, line + 6, "D0");
  box(hubX, line, "H0");
}
function stationKey(c, r, key, label, focus) {
  plate(c, r, focus ? U.face : U.case, focus ? K.hot : K.edge);
  const size = textWidth(key) + 7;
  R(c, r.x + 3, r.y + 3, size, r.h - 6, K.cut);
  drawText(c, key, r.x + 6, r.y + Math.floor((r.h - 7) / 2), K.hot);
  drawText(c, label, r.x + size + 7, r.y + Math.floor((r.h - 7) / 2), U.type);
}
const stateKeys = {
  hold: "yardHold",
  capture: "yardCapture",
  berth: "yardBerthed",
  release: "yardRelease",
  exit: "yardRamp",
  board: "yardRamp",
};
export function yardHUD(c, w, h, s, clear) {
  const y = s.yard,
    g = s.game,
    l = g.i18n,
    pad = g.controls.usingPad,
    touch = g.touchDetected && !pad,
    walk = y.walk,
    air = ["capture", "hold", "release"].includes(y.stage);
  // 1.6.3 · En la fortaleza la etiqueta de sala se tiñe y lleva la cuenta de lo limpiado.
  const fort = !!y.def?.fortress,
    need = fort ? fortGuardRooms(y.def) : [],
    done = fort ? cleanedRooms(y.progresoRecord, y.body?.id, y.def) : [],
    label = (walk ? nodeLabel(y.def, y.node, l) : l.t(stateKeys[y.stage])) +
      (fort && walk ? "  ·  " + need.filter((id) => done.includes(id)).length + "/" + need.length : ""),
    name = y.def.name;
  const left = Math.max(114, Math.min(156, Math.max(textWidth(label) + 22, textWidth(name) + 21)));
  const hot = walk && !!guardHere(y);
  // F0 dibuja su plano bajo el HUD del traje, no encima del reloj/vida/selector.
  // En el resto de la estación solar se conserva el rótulo original.
  s.hud.fortMapRect=null;
  if(fort&&walk){
    const map={x:5,y:80,w:Math.min(128,w-10),h:42}, doneCount=need.filter(id=>done.includes(id)).length;
    s.hud.fortMapRect=map;
    plate(c,map,"#111716","#a64b31");
    const title=name.length>15?name.slice(0,14)+"…":name;
    drawText(c,title,map.x+4,map.y+3,"#e4c27e");
    drawText(c,doneCount+"/"+need.length,map.x+map.w-4,map.y+3,"#f08a55",1,"right");
    schematic(c,{x:map.x+2,y:map.y+12,w:map.w-4,h:27},y.def,y.node,y.seen);
  }else{
    plate(c, { x: 5, y: 5, w: left, h: 28 }, U.case, hot ? "#c8563f" : K.edge);
    R(c, 8, 9, 2, 19, hot ? "#e2743f" : K.light);
    drawText(c, name, 15, 10, K.hot);
    drawText(c, label, 15, 21, U.type);
    if (!air) {
      const x = left + 9, ww = Math.min(95, w - left - 100);
      if (ww >= 50) {
        plate(c, { x, y: 5, w: ww, h: 28 }, K.ink, K.iron);
        schematic(c, { x: x + 2, y: 6, w: ww - 4, h: 25 }, y.def, y.node, y.seen);
      }
    }
  }
  s.hud.packButton = null;
  s.hud.toolRect = null;
  y.keys = [];
  s.hud.envRect = clear ? exposureBadge(c,exposureAt(s),l,5,35) : null;
  if (!clear) return;
  if(g.crew?.active){const radio=g.crew.radio,en=l.language==='en',count=(radio?.visible(y.node).length||0)+1;
    const msg=g.crew.storageIssue?(en?'NOT SAVED':'SIN GUARDAR'):!radio?.ch?(en?'NO LIVE LINK':'SIN DIRECTO'):(count>1?(en?'ON DECK: ':'EN SALA: ')+count:(en?'AWAITING SIGNAL':'ESPERANDO SEÑAL'));
    const ww=textWidth(msg)+15,xx=w-5-ww;plate(c,{x:xx,y:34,w:ww,h:14},K.ink,K.iron);R(c,xx+4,39,3,3,g.crew.storageIssue||!radio?.ch?K.hot:K.mint);drawText(c,msg,xx+10,38,K.cream);
  }
  if (!touch && !pad) {
    const r = { x: w - 48, y: 5, w: 19, h: 17 };
    s.hud.packButton = r;
    plate(c, r, U.case, U.rim);
    sign(c, "bag", r.x + 6, 10, K.cream);
    const q = { x: w - 25, y: 5, w: 19, h: 17 };
    y.keys.push({ ...q, key: "P" });
    plate(c, q, U.case, U.rim);
    sign(c, "pause", q.x + 6, 10, K.cream);
  }
  if (y.saleTime > 0 && y.node === "A-01") {
    const text = l.t(y.saleTime > 0.42 ? "shopDispense" : "shopPacked");
    plate(c, { x: (w - textWidth(text) - 16) / 2, y: h - 28, w: textWidth(text) + 16, h: 17 }, K.ink, K.cu);
    drawText(c, text, w / 2, h - 23, K.hot, 1, "center");
    return;
  }
  const actions = y.actions();
  if (y.stage === "hold") actions.push(["S", "yardAtlas"]);
  const display = (key) =>
    key === "A"
      ? pad || touch
        ? "A"
        : l.t("yardSpace")
      : key === "S"
        ? pad
          ? "Y"
          : touch
            ? "S"
            : "M"
        : pad
          ? "X"
          : touch
            ? "B"
            : "E";
  let row = actions.map(([key, id, dst]) => {
    const label = dst && dst !== "ship" ? nodeLabel(y.def, dst, l) : l.t(id);
    return { key, tag: display(key), label, w: textWidth(label) + textWidth(display(key)) + 20 };
  });
  if (row.length) {
    const stack = touch || row.reduce((a, q) => a + q.w + 4, 0) > w - 12,
      H = 18;
    let start = Math.round((w - (row.reduce((a, q) => a + q.w + 4, 0) - 4)) / 2);
    row.forEach((q, i) => {
      const r = {
        key: q.key,
        x: stack ? Math.round(w / 2 - q.w / 2) : start,
        y: stack ? h - 5 - (row.length - i) * (H + 2) : h - 5 - H,
        w: q.w,
        h: H,
      };
      start += q.w + 4;
      y.keys.push(r);
      stationKey(c, r, q.tag, q.label, !touch && !pad && g.mouse.overRect(r));
    });
  } else {
    const k = walk
      ? y.node === "D0"
        ? "yardRight"
        : y.node === "H0"
          ? "yardServices"
          : yardService(y.node,y.def)?.walk || "yardWalk"
      : stateKeys[y.stage];
    const text = l.t(k),
      ww = textWidth(text) + 12,
      x = (w - ww) >> 1;
    plate(c, { x, y: h - 20, w: ww, h: 15 }, K.ink, K.iron);
    drawText(c, text, w / 2, h - 16, U.dim, 1, "center");
    if (!walk) {
      R(c, x + 3, h - 7, ww - 6, 1, K.iron);
      R(c, x + 3, h - 7, (ww - 6) * y.progress(), 1, K.light);
    }
  }
  const toast = s.hud.toasts[s.hud.toasts.length - 1];
  if (toast && toast.life > 0 && !air && !fort) {
    const tx = w / 2,
      ty = 36;
    drawTextShadow(c, toast.text, tx, ty, K.hot, 1, "center");
  }
}
