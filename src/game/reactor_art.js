/** La misma bobina cerámica, cobre y abrazaderas en el banco M-01 y en la ficha de Alondra. */
import { drawText, textWidth } from "./assets.js";
import { bayBar } from "./alcaudon_panel.js";
import { block, plate } from "./panel_ink.js";
import { reactorCoil as core } from "./upgrade_art.js";
import {
  coreQuote,
  spendable,
  CORE_IO,
  CORE_CR,
  reserveReading,
  chargeQuote,
  CORE_CAPACITY,
  FUTURE_JUMP_COST,
} from "./reactor_model.js";
const ink = "#14242e",
  deep = "#1c303b",
  edge = "#52696a",
  cu = "#b3754e",
  amber = "#f4b67c",
  card = "#e5dbc4",
  mint = "#a3e3cc",
  muted = "#a3b5b3",
  crimson = "#ee7d71";
export function engineeringBench(c, x, y, clock) {
  c.save();
  c.translate(x, y);
  block(c, -35, -7, 70, 7, ink);
  block(c, -29, -25, 58, 19, edge);
  block(c, -26, -23, 52, 15, deep);
  block(c, -25, -9, 51, 2, cu);
  for (const k of [-24, 19]) {
    block(c, k, -10, 5, 8, "#858c82");
    block(c, k, -29, 4, 6, amber);
  }
  core(c, 0, -31, 1, false);
  block(c, -13, -17, 25, 7, ink);
  for (let j = 0; j < 4; j++)
    block(
      c,
      -10 + j * 6,
      -15,
      4,
      2,
      Math.sin(clock * 2 - j) > 0.3 ? mint : edge,
    );
  c.restore();
}
export function reactorPanel(c, w, h, s, d, button) {
  if (d.kind === "systems" && s.reactor.installed)
    return powerCard(c, w, h, s, d, button);
  const t = (k) => s.game.i18n.t(k),
    es = s.game.i18n.language === "es",
    tr = (a, b) => (es ? a : b),
    shop = d.kind === "shipyard",
    W = Math.min(w - 10, 358),
    H = Math.min(h - 8, 158),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    aw = Math.floor(W * 0.28),
    lx = x + aw + 19,
    rx = x + W - 12,
    installed = s.reactor.installed;
  plate(c, { x, y, w: W, h: H }, ink, edge);
  bayBar(c,s,d,x,y,W);
  plate(c, { x: x + 8, y: y + 27, w: aw, h: 72 }, deep, edge);
  for (let j = 12; j < aw - 2; j += 12)
    block(c, x + 8 + j, y + 29, 1, 64, "#273d46");
  for (let k = 11; k < 65; k += 12)
    block(c, x + 10, y + 27 + k, aw - 4, 1, "#273d46");
  core(c, x + 8 + aw / 2, y + 59, aw > 90 ? 1.48 : 1.23, installed);
  drawText(
    c,
    installed ? "AL / 01" : "RI / 01",
    x + 8 + aw / 2,
    y + 86,
    muted,
    1,
    "center",
  );
  drawText(c, t("coreName"), lx, y + 31, amber);
  block(c, lx, y + 44, rx - lx, 1, edge);
  const line = (tag, v, n, col) => {
    drawText(c, tag, lx, y + n, muted);
    drawText(c, v, rx, y + n, col, 1, "right");
  };
  if (shop) {
    const io = spendable(s.inventario, "iolite"),
      cr = s.workshop.credits;
    line(
      tr("Iolita libre", "Free iolite"),
      io + " / " + CORE_IO,
      53,
      io >= CORE_IO ? mint : crimson,
    );
    line(
      tr("Créditos", "Credits"),
      cr + " / " + CORE_CR,
      68,
      cr >= CORE_CR ? mint : crimson,
    );
    drawText(
      c,
      tr("Instala sólo en cabina.", "Fit only in the cabin."),
      lx,
      y + 87,
      card,
    );
  } else {
    line(
      tr("Montaje", "Mount"),
      installed ? tr("Instalado", "Installed") : tr("Vacío", "Empty"),
      54,
      installed ? mint : amber,
    );
    drawText(
      c,
      installed
        ? tr("Enlace de a bordo: OK", "Onboard link: OK")
        : tr("Pieza: taller M-01", "Part: M-01 workshop"),
      lx,
      y + 73,
      card,
    );
    drawText(
      c,
      tr("Enlace de agujero de gusano", "Wormhole link"),
      lx,
      y + 89,
      muted,
    );
  }
  const msg = d.msg || (shop ? coreQuote(s).why : "");
  drawText(
    c,
    msg
      ? t(msg)
      : shop
        ? tr("Entrega a la mochila de EVA.", "Delivered to the EVA pack.")
        : tr("Navegación: Atlas / Galaxia.", "Navigation: Atlas / Galaxy."),
    x + 10,
    y + H - 48,
    msg === "coreReceived" ? mint : msg ? amber : muted,
  );
  const bw = (W - 20) >> 1;
  button(
    c,
    d.rects,
    "back",
    x + 8,
    y + H - 29,
    shop ? bw : W - 16,
    21,
    t("back"),
    !shop || !!d.alt,
  );
  if (shop)
    button(
      c,
      d.rects,
      "buyCore",
      x + 12 + bw,
      y + H - 29,
      bw,
      21,
      tr("Adquirir", "Acquire"),
      !d.alt,
      !!coreQuote(s).why,
    );
}

/** Instrumento de lectura, no selector de destino. No dibuja ni registra controles de viaje. */
function powerCard(c, w, h, s, d, button) {
  const t = (k, v) => s.game.i18n.t(k, v),
    info = reserveReading(s.reactor),
    offer = chargeQuote(s);
  const W = Math.min(w - 8, 372),
    H = Math.min(h - 6, 174),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    top = y + 25,
    bottom = y + H - 59,
    bh = bottom - top;
  const artW = W >= 300 ? Math.min(92, Math.floor(W * 0.245)) : 0,
    lx = x + (artW ? artW + 19 : 11),
    rx = x + W - 11;
  const big = bh >= 65,
    thin = bh < 58,
    light = info.warning ? amber : mint;
  plate(c, { x, y, w: W, h: H }, ink, edge);
  bayBar(c,s,d,x,y,W);
  if (artW) {
    const ax = x + 8,
      cx = ax + (artW >> 1);
    plate(c, { x: ax, y: top, w: artW, h: bh }, deep, edge);
    for (let a = 10; a < artW - 2; a += 12)
      block(c, ax + a, top + 1, 1, bh - 2, "#293d45");
    for (let a = 8; a < bh - 2; a += 12)
      block(c, ax + 1, top + a, artW - 2, 1, "#293d45");
    core(c, cx, top + (bh - 8) / 2, Math.min(1.38, artW / 60), true);
    drawText(c, t("riFitted"), cx, bottom - 12, muted, 1, "center");
  }
  drawText(c, t("coreName"), lx, top + 1, card);
  const val = info.charge + "/" + CORE_CAPACITY,
    scoreY = top + (big ? 20 : 12);
  drawText(c, val, lx, scoreY, light, big ? 2 : 1);
  if (info.warning) {
    const label = t(info.warning),
      cw = textWidth(label) + 10,
      cy = scoreY + (big ? 1 : -2);
    block(c, rx - cw, cy, cw, 12, "#47392e");
    block(c, rx - cw, cy, 2, 12, amber);
    drawText(c, label, rx - 3, cy + 3, amber, 1, "right");
  }
  const gy = bottom - (thin ? 19 : 25),
    gh = thin ? 6 : 10,
    gap = 3,
    n = info.segments.length,
    span = rx - lx - gap * (n - 1);
  info.segments.forEach((part, j) => {
    const left = lx + Math.floor((j * span) / n) + j * gap,
      ww = Math.floor(((j + 1) * span) / n) - Math.floor((j * span) / n);
    block(c, left, gy, ww, gh, edge);
    block(c, left + 1, gy + 1, ww - 2, gh - 2, deep);
    if (part) {
      const filled = Math.max(
        1,
        Math.round(((ww - 2) * part) / FUTURE_JUMP_COST),
      );
      block(
        c,
        left + 1,
        gy + 1,
        filled,
        gh - 2,
        info.warning ? "#ce905d" : "#6eaa9e",
      );
      block(c, left + 1, gy + 1, filled, 1, light);
    }
  });
  const trips = t(info.jumps === 1 ? "riOne" : "riMany", { n: info.jumps }),
    cost = t("riPer", { n: FUTURE_JUMP_COST });
  drawText(c, trips, lx, bottom - 10, card);
  if (textWidth(trips) + textWidth(cost) + 9 < rx - lx)
    drawText(c, cost, rx, bottom - 10, muted, 1, "right");
  const row = y + H - 54;
  block(c, x + 8, row, W - 16, 13, deep);
  block(c, x + 11, row + 4, 3, 5, "#e16458");
  drawText(c, t("riOre"), x + 20, row + 3, muted);
  drawText(c, String(offer.free), rx, row + 3, card, 1, "right");
  const receipt = d.receipt,
    msg = receipt?.n
      ? t("riLoaded", { n: receipt.n, r: receipt.remaining })
      : t(receipt?.why || offer.why || "riFuture");
  drawText(
    c,
    msg,
    x + 10,
    row + 18,
    receipt?.n ? mint : receipt?.why ? amber : muted,
  );
  const bw = (W - 20) >> 1;
  button(c, d.rects, "back", x + 8, y + H - 26, bw, 20, t("back"), !!d.alt);
  button(
    c,
    d.rects,
    "charge",
    x + bw + 12,
    y + H - 26,
    W - bw - 20,
    20,
    t("riLoad") + (offer.n ? " +" + offer.n : ""),
    !d.alt,
    !offer.n,
  );
}
