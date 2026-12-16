/** Visor de expedición. Todos los marcos viven en el lienzo lógico, fuera del zoom del mundo. */
import { nightSurface } from './night_watch.js';
import { exposureBadge, exposureWidth } from './environment_ink.js';
import { drawText, textWidth } from "./assets.js";
import { toolIcon } from "./tool.js";
import { itemIcon } from "./pack_icons.js";
import { clamp } from "./util.js";
import { U, block, cut, plate, sign, gauge, words, shorten, actionKey, routeX } from "./panel_ink.js";
const M = 4,
  L = 132,
  R = 124,
  glass = "rgba(22,38,44,.92)";
const rect = (x, y, w, h) => ({ x, y, w, h });
function lens(c, r, tint = U.seam) {
  plate(c, r, glass, tint);
}
function readout(c, x, y, icon, label, value, tint, cap=100) {
  sign(c, icon, x, y, tint);
  drawText(c, label, x + 10, y, U.dim);
  gauge(c, x + 49, y + 1, cap===100?46:29, value/cap, tint, 5);
  drawText(c, cap===100?value+"%":value+"/"+cap, x + L - 10, y, U.type, 1, "right");
}
function station(c, r, s) {
  const { x, y, w } = r;
  lens(c, r);
  sign(c, "location", x + 4, y + 4, U.warm);
  // 1.6.3 · El marcador de la fortaleza no tiene planeta ni bioma: usa los suyos y no supone nada.
  drawText(c, shorten(s.planet?.name || s.placeName || "—", w - 56), x + 15, y + 4, U.sun);
  drawText(c, shorten(s.biomeLabel || "—", w - 10), x + 5, y + 14, U.dim);
  if (!Number.isFinite(s.hora)) return;
  const hours = Math.floor(s.hora) % 24,
    minutes = Math.floor((s.hora % 1) * 60),
    day = !nightSurface(s.hora),
    ink = day ? U.amber : U.mint;
  const clock = String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
  const xx = x + w - 41;
  block(c, xx, y + 5, 5, 3, ink);
  block(c, xx + 1, y + 4, 3, 5, ink);
  if (day) {
    block(c, xx + 2, y + 2, 1, 1, ink);
    block(c, xx + 2, y + 10, 1, 1, ink);
  } else block(c, xx + 2, y + 4, 3, 3, U.well);
  drawText(c, clock, x + w - 5, y + 4, ink, 1, "right");
}
function propulsion(c, r, s, i) {
  const { x, y, w } = r;
  lens(c, r);
  const pct = Math.round(clamp(100*(s.jetFuel||0)/(s.maxJet||100),0,100));
  sign(c, s.aboard ? "ship" : "jet", x + 4, y + 4, s.aboard ? U.warm : U.mint);
  drawText(c, i.t(s.aboard ? "altitude" : "jetFuel"), x + 15, y + 4, U.dim);
  drawText(
    c,
    s.aboard ? Math.round(s.altitude) + "M" : pct + "%",
    x + w - 5,
    y + 4,
    !s.aboard && pct < 25 ? U.red : U.type,
    1,
    "right",
  );
  drawText(c, shorten(s.phaseLabel, s.aboard ? w - 43 : w - 35), x + 5, y + 14, s.space ? U.signal : U.type);
  if (s.aboard) {
    const ew = textWidth(s.fuelLabel);
    sign(c, "gas", x + w - 9 - ew - 7, y + 14, s.fuelLow ? U.red : U.warm);
    drawText(c, s.fuelLabel, x + w - 5, y + 14, s.fuelLow ? U.red : U.ivory, 1, "right");
  } else {
    const bw = Math.min(46, w - 11 - textWidth(s.phaseLabel));
    gauge(c, x + w - 5 - bw, y + 15, bw, pct / 100, pct < 25 ? U.red : U.mint);
  }
}
function selector(c, r, s, i) {
  const { x, y, w, h } = r,
    u = s.unit,
    ink = u.mode === "fuego" ? U.warm : U.mint,
    locked=!!s.toolFixed,
    lit = !locked && (s.toolDown || s.mouse?.overRect?.(r));
  plate(c, r, lit ? U.face : U.case, lit ? U.sun : U.rim);
  cut(c, x + 2, y + 2, 29, h - 4, U.well, 1);
  block(c, x + 2, y + 3, 2, h - 6, ink);
  c.drawImage(toolIcon(u), x + 3, y + 1);
  drawText(c, i.t(u.mode === "fuego" ? "fireMode" : "drillMode"), x + 35, y + 4, ink);
  const key = locked ? "F0" : s.pad ? "LT" : s.touch ? "<>" : "V",
    kw = textWidth(key) + 8;
  cut(c, x + w - 4 - kw, y + 2, kw, 11, lit ? U.ivory : U.well, 1);
  drawText(c, key, x + w - 8, y + 4, lit ? U.ink : U.type, 1, "right");
  // Celdas reales del cargador: ocho de serie, hasta catorce con el taller. Durante el bloqueo
  // son la cuenta atrás de ScrewUnit, no un temporizador de UI. El hueco es fijo y la celda se
  // estrecha si no cabe, para no mover el resto del HUD.
  const cap = u.cap || 8,
    cell = Math.max(2, Math.min(4, Math.floor((w - 39 - 22) / cap))),
    gap = cell > 2 ? cell : cell + 1;
  for (let j = 0; j < cap; j++) {
    block(c, x + 35 + gap * j, y + 14, cell - 1, 5, j < u.bars ? (u.lock ? U.amber : U.warm) : U.steel);
    if (j < u.bars) block(c, x + 35 + gap * j, y + 14, cell - 1, 1, U.sun);
  }
  drawText(c, u.lock ? i.t("cooling") : u.bars + "/" + cap, x + w - 4, y + 13, u.lock ? U.sun : U.dim, 1, "right");
}
function compass(c, w, h, s) {
  const x = M,
    y = h - 11,
    bw = w - 2 * M,
    left = routeX(w, 0),
    right = routeX(w, 1);
  cut(c, x, y, bw, 8, U.night, 1);
  block(c, left, y + 2, right - left + 1, 4, U.case);
  block(c, left, y + 2, Math.round((right - left + 1) * clamp(s.explored, 0, 1)), 4, "#76a69a");
  for (let j = 0; j <= 16; j++) {
    const xx = routeX(w, j / 16);
    block(c, xx, y + (j % 4 ? 5 : 4), 1, j % 4 ? 1 : 2, U.rim);
  }
  const a = routeX(w, s.playerU),
    b = routeX(w, s.shipU); // A distinta altura, para que ambos se vean incluso a bordo.
  block(c, b - 3, y + 5, 7, 3, U.night);
  block(c, b - 2, y + 6, 5, 1, U.orange);
  block(c, b - 1, y + 5, 3, 1, U.warm);
  block(c, a - 3, y - 2, 7, 3, U.night);
  block(c, a - 2, y - 1, 5, 1, U.amber);
  block(c, a - 1, y, 3, 1, U.amber);
  block(c, a, y + 1, 1, 2, U.amber);
  if(Number.isFinite(s.habU)){const xx=routeX(w,s.habU);cut(c,xx-4,y-5,9,6,U.night,1);block(c,xx-3,y-4,7,2,U.ivory);block(c,xx-2,y-2,5,2,U.orange);}
  if (Number.isFinite(s.postU)) {
    const z = routeX(w, s.postU);
    block(c, z - 3, y - 3, 7, 3, U.night);
    block(c, z - 2, y - 2, 5, 1, U.signal);
    block(c, z, y - 1, 1, 4, U.signal);
  }
  return rect(x, y - 3, bw, 11);
}
// Acomodo de mensajes breves. Primero se prueban huecos altos entre placas; nunca se pinta sobre un mando.
function notice(text, w, h, occupied) {
  const candidates = [...new Set([4, 17, 31, ...occupied.map((b) => b.y + b.h + 2)])].sort((a, b) => a - b);
  for (const y of candidates) {
    for (const rows of [1, 2, 3, 4]) {
      const hh = 4 + 9 * rows;
      if (y + hh > h - 13) continue;
      const spans = occupied
        .filter((b) => b.y - 1 < y + hh && b.y + b.h + 1 > y)
        .map((b) => [b.x - 2, b.x + b.w + 2])
        .sort((a, b) => a[0] - b[0]);
      const gaps = [];
      let xx = M;
      for (const [a, b] of spans) {
        if (a > xx) gaps.push([xx, a]);
        xx = Math.max(xx, b);
      }
      if (xx < w - M) gaps.push([xx, w - M]);
      for (const [a, b] of gaps.sort(
        (p, q) => Math.abs((p[0] + p[1] - w) / 2) - Math.abs((q[0] + q[1] - w) / 2),
      )) {
        const width = b - a;
        if (width < 43) continue;
        const longest = Math.max(...text.split(/\s+/).map((t) => textWidth(t)));
        if (width - 10 < longest) continue;
        const lines = words(text, width - 10);
        if (lines.length !== rows) continue;
        const ww = Math.max(...lines.map((v) => textWidth(v))) + 10;
        return { ...rect(clamp(Math.round((w - ww) / 2), a, b - ww), y, ww, hh), lines };
      }
    }
  }
  return null;
}
export class Hud {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.toasts = [];
  }
  toast(text, color = U.amber, life = 2.6) {
    this.toasts.push({ text, color, life, max: life });
    if (this.toasts.length > 3) this.toasts.shift();
  }
  update(dt) {
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  }
  materialTarget(touch) {
    const dest = this.packButton || this.bagRect;
    // Entra siempre por el asa/extremo derecho: la lista puede crecer o abreviarse durante la animación.
    return dest
      ? { x: dest.x + dest.w - 10, y: dest.y + dest.h / 2 }
      : { x: this.w - M - 17, y: (touch ? 56 : 30) + 8 };
  }

  // Si la lista desbordaría la esquina se indica cuántos tipos quedan dentro del saco. Ninguna pila se modifica.
  samples(c, s, tact) {
    const { w } = this,
      y = tact ? 56 : 30,
      end = w - M;
    this.packButton = null;
    this.bagRect = null;
    if (s.pointerBag) {
      const r = rect(end - 36, y, 36, 16);
      this.packButton = r;
      const lit = s.mouse?.overRect?.(r);
      plate(c, r, lit ? U.face : U.case, lit ? U.sun : U.rim);
      sign(c, "bag", r.x + 4, y + 4, U.mint);
      drawText(c, "[I]", r.x + 14, y + 4, U.type);
    }
    if (!s.bag?.length) return;
    const edge = this.packButton ? this.packButton.x - 2 : end,
      lim = Math.min(148, edge - L - 2 * M - 1),
      chips = [];
    let width = 6,
      remaining = s.bag.length;
    for (const m of s.bag) {
      const count = String(m.count),
        ww = 14 + textWidth(count) + 4,
        reserve = remaining > 1 ? textWidth("+" + (remaining - 1)) + 6 : 0;
      if (width + ww + reserve > lim) break;
      chips.push({ m, ww, count });
      width += ww;
      remaining--;
    }
    const tail = remaining ? "+" + remaining : "";
    if (tail) width += textWidth(tail) + 6;
    const r = rect(edge - width, y, width, 16);
    this.bagRect = r;
    lens(c, r);
    let x = r.x + 3;
    for (const { m, ww, count } of chips) {
      const im = itemIcon(m.id);
      if (im) c.drawImage(im, x, y + 2);
      else block(c, x + 1, y + 4, 7, 7, m.color);
      drawText(c, count, x + 13, y + 4, U.type);
      x += ww;
    }
    if (tail) drawText(c, tail, x + 2, y + 4, U.warm);
  }
  render(c, s, i) {
    const w = this.w,
      h = this.h,
      tact = s.touch && !s.pad,
      loc = rect(M, M, L, 24),
      sur = rect(M, 29, L, 21),
      prop = rect(w - M - R, M, R, 24);
    station(c, loc, s);
    lens(c, sur);
    propulsion(c, prop, s, i);
    const hp = Math.round(clamp(s.health ?? 100, 0, s.maxHealth||100)),
      sh = Math.round(clamp(s.shield ?? 100, 0, s.maxShield||100));
    readout(c, M + 5, sur.y + 3, "heart", i.t("health"), hp, hp < .3*(s.maxHealth||100)?U.red:hp<.6*(s.maxHealth||100)?U.amber:U.ivory,s.maxHealth);
    readout(c, M + 5, sur.y + 12, "shield", i.t("shield"), sh, U.mint,s.maxShield);
    this.toolRect = s.unit ? rect(M, 52, L, 23) : null;
    if (this.toolRect) selector(c, this.toolRect, s, i);
    let fpsRect = null;
    if (Number.isFinite(s.fps)) {
      const n = Math.round(s.fps),
        f = n + " FPS",
        ww = textWidth(f) + 12;
      fpsRect = rect(clamp(Math.round((w - ww) / 2), M + L + 1, w - M - R - ww - 1), M, ww, 12);
      lens(c, fpsRect);
      block(c, fpsRect.x + 4, M + 4, 2, 4, n < 30 ? U.red : n < 50 ? U.warm : U.mint);
      drawText(c, f, fpsRect.x + 9, M + 3, U.dim);
    }
    this.samples(c, s, tact);
    const route = compass(c, w, h, s),
      buttons = tact ? s.touchRects || [] : [];
    // La zona central entre el stick y B es segura incluso en el marco apaisado mínimo.
    this.hintRect = null;
    if (s.hint) {
      const left = tact ? 97 : M,
        right = tact ? w - 114 : w - M,
        max = right - left - 12,
        lines =
          textWidth(s.hint) <= max ? [s.hint] : s.hint.split(/\s{2,}/).flatMap((command) => words(command, max)),
        tw = Math.max(...lines.map((l) => textWidth(l))) + 12,
        th = lines.length * 9 + 5;
      const r = rect(Math.round((left + right - tw) / 2), route.y - 3 - th, tw, th);
      this.hintRect = r;
      lens(c, r);
      block(c, r.x + 2, r.y + 3, 2, r.h - 6, U.orange);
      lines.forEach((l, j) => drawText(c, l, r.x + r.w / 2 + 1, r.y + 4 + 9 * j, U.type, 1, "center"));
    }
    const reserveSite = s.siteNav ? rect(L + M + 1, 17, w - L - R - 2 * M - 2, 14) : null,
      obstacles = [
        loc,
        sur,
        prop,
        this.toolRect,
        s.lampRect,
        s.radarRect,
        fpsRect,
        this.bagRect,
        this.packButton,
        reserveSite,
        route,
        this.hintRect,
        ...buttons,
      ].filter(Boolean);
    // Prioridad: a la izquierda, bajo el equipo. En ventanas muy bajas, probar otro
    // hueco fijo; nada de paginar los indicadores ni tapar el stick o la linterna.
    this.envRect = null;
    if (s.exposure) {
      const bw = exposureWidth(s.exposure, i);
      const spots = [[M, this.toolRect ? 77 : 52],[M+L+3,31],[w-M-bw,77],[M+L+3,77],[(w-bw)>>1,32]];
      const fits = ([x,y]) => x>=0 && x+bw<=w && y+13<=h && obstacles.every(b=>x+bw<=b.x || b.x+b.w<=x || y+13<=b.y || b.y+b.h<=y);
      const at = spots.find(fits);
      if (at) { this.envRect=exposureBadge(c,s.exposure,i,at[0],at[1]); obstacles.push(this.envRect); }
    }
    this.returnRect=null;
    if(s.returnReadout){const r=notice(s.returnReadout,w,h,obstacles);if(r){
      this.returnRect=r;obstacles.push(r);plate(c,r,U.well,U.seam);block(c,r.x+2,r.y+2,2,r.h-4,U.amber);
      r.lines.forEach((str,j)=>drawText(c,str,r.x+6,r.y+3+9*j,U.type));}}
    this.noticeRects = [];
    for (const t of [...this.toasts].reverse()) {
      const r = notice(t.text, w, h, obstacles);
      if (!r) continue;
      this.noticeRects.push(r);
      obstacles.push(r);
      c.save();
      c.globalAlpha = clamp(t.life / 0.55, 0, 1);
      cut(c, r.x, r.y, r.w, r.h, glass, 1);
      block(c, r.x + 1, r.y + 2, 2, r.h - 4, t.color);
      r.lines.forEach((l, j) => drawText(c, l, r.x + 6, r.y + 3 + j * 9, U.type));
      c.restore();
    }
    this.pilotObstacles = obstacles; // Sólo lectura para los indicativos en la siguiente imagen.
    this.layout = { location: loc, suit: sur, propulsion: prop, fps: fpsRect, radar: s.radarRect || null, route };
  }
  renderPause(c, i, index, options) {
    const w = this.w,
      h = this.h;
    block(c, 0, 0, w, h, "rgba(12,23,29,.82)");
    // 1.5.3 · Con opciones desactivadas hace falta una línea más por motivo.
    const wide = options.some((o) => o.off),
      stride = Math.min(wide ? 30 : 24, Math.floor((h - 38) / options.length)),
      pw = Math.min(w - 18, 227),
      ph = options.length * stride + 24,
      x = Math.round((w - pw) / 2),
      y = Math.floor((h - ph) / 2);
    plate(c, rect(x, y, pw, ph), U.case, U.shade);
    sign(c, "pause", x + 9, y + 7, U.warm);
    drawText(c, i.t("paused"), x + 22, y + 7, U.sun);
    drawText(c, "VT-02", x + pw - 8, y + 7, U.dim, 1, "right");
    return options.map((o, k) => {
      const r = rect(x + 5, y + 20 + k * stride, pw - 10, stride - 1);
      const parts = o.label.split(": ");
      const opt =
        parts.length === 2 ? { ...o, name: parts[0], value: parts[1] } : o;
      // El motivo lo pinta `actionKey` con la propia opción: una sola vez.
      actionKey(c, r, opt, k === index);
      return r;
    });
  }
}

export function phaseLabel(s, i18n, p) {
  if (s.free && p) {
    if (p.jetActive) return i18n.t("evaJet");
    if(p.medium?.deep)return i18n.t('evaSwim');
    if(p.medium?.fill>0)return i18n.t(p.swimCarry&&!p.onGround?'evaFloat':'evaWade');
    if (!p.onGround) return i18n.t(p.vy < 0 ? "evaJump" : "evaFall");
    if (Math.abs(p.vx) > 3) return i18n.t("evaWalk");
  }
  if (s.emergency) return i18n.t("vtEmergency");
  if (s.phase === "flight" && s.inOrbit) return i18n.t("inSpace");
  return i18n.t("vt_" + s.phase);
}

export function contextualHint(s, i18n) {
  if(s.swimming && !s.aboard)return i18n.t('swimHint');
  if (s.emergency) return i18n.t("fuelEmergency");
  if (s.pad) {
    if (s.phase === "approach") return i18n.t("padCancel");
    if (!["outside", "ready", "landed", "flight"].includes(s.phase)) return i18n.t("vt_" + s.phase);
    if (!s.aboard) return s.nearShip ? i18n.t("padBoard") : s.emptyBag ? i18n.t("padMine") : null;
    if (s.landed && s.fuel < 8) return i18n.t("refuelHint");
    return i18n.t(s.landed ? "padReady" : s.space ? "padOrbit" : "padFly");
  }
  if (s.phase === "approach") return i18n.t(s.touch ? "cancelApproachTouch" : "cancelApproach");
  if (s.phase && !["outside", "ready", "landed", "flight"].includes(s.phase)) return i18n.t("vt_" + s.phase);
  if (!s.aboard) {
    if (s.nearShip) return i18n.t(s.touch ? "hintBoardTouch" : "hintBoard");
    // el aviso de la herramienta solo sale mientras el saco esta vacio: en cuanto
    // recoges el primer material, se deja de molestar
    if (s.emptyBag) return i18n.t(s.touch ? "suaHintTouch" : "suaHint");
    return null;
  }
  if (s.landed && s.fuel < 8) return i18n.t("refuelHint");
  if (s.landed) return i18n.t(s.touch ? "hintTakeoffTouch" : "hintTakeoff");
  if (s.space)
    return (
      i18n.t(s.touch ? "hintMapTouch" : "hintMap") + "   " + i18n.t(s.touch ? "hintDescendTouch" : "hintDescend")
    );
  return i18n.t(s.touch ? "hintClimbTouch" : "hintClimb");
}
