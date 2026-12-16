/** A-01, mostrador de mineral. Una orden = un lote completo; no es una recarga del reactor. */
import { atOrbe } from "./supply_logic.js";
import { Inventory } from "./inventory.js";
import { drawText } from "./assets.js";
import { itemIcon } from "./pack_icons.js";
import { plate, block } from "./panel_ink.js";
export const LOT_CR = 10;
export const LOT_UNITS = 20;
export function lotReason(s) {
  if (
    s.supplyModal?.kind !== "orbeOre" ||
    !atOrbe(s) ||
    (s.yard.saleTime || 0) > 0
  )
    return "ioNoSale";
  if (s.supplyModal.paid) return "lotReceipt";
  if (!Number.isSafeInteger(s.workshop.credits) || s.workshop.credits < LOT_CR)
    return "lotShort";
  if (s.inventario.room("termoxita", true) < LOT_UNITS) return "lotFull";
  return "";
}
export function buyLot(s) {
  const why = lotReason(s);
  if (why) return why;
  const inv = new Inventory(s.inventario.toJSON());
  if (inv.add("termoxita", LOT_UNITS, true) !== LOT_UNITS) return "lotFull";
  s.inventario.load(inv.toJSON());
  s.workshop.credits -= LOT_CR;
  s.supplyModal.paid = true;
  return "";
}
export function lotPanel(c, w, h, s, d, button) {
  const t = (k) => s.game.i18n.t(k),
    W = Math.min(345, w - 10),
    H = Math.min(155, h - 8),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    ink = "#13232f",
    edge = "#587277",
    warm = "#ffc18c",
    mint = "#abe5ca",
    light = "#e6dcc0",
    iw = Math.round(W * 0.29),
    lx = x + iw + 14,
    rx = x + W - 9;
  plate(c, { x, y, w: W, h: H }, ink, edge);
  block(c, x + 3, y + 3, W - 6, 16, "#293e44");
  block(c, x + 3, y + 3, 3, 16, "#e28964");
  drawText(c, "ORBE / " + t("lotTab"), x + 11, y + 8, light);
  drawText(c, "A-01", rx, y + 8, warm, 1, "right");
  plate(c, { x: x + 7, y: y + 24, w: iw - 1, h: 71 }, "#233644", edge);
  for (let j = 10; j < iw - 4; j += 9)
    block(c, x + 7 + j, y + 26, 1, 63, "#304855");
  c.imageSmoothingEnabled = false;
  c.drawImage(itemIcon("termoxita"), x + 7 + (iw - 49) / 2, y + 28, 49, 49);
  drawText(c, "TX / " + LOT_UNITS, x + 7 + iw / 2, y + 80, warm, 1, "center");
  drawText(c, t("lotTitle"), lx, y + 27, light);
  block(c, lx, y + 40, rx - lx, 1, edge);
  drawText(c, t("shopPrice"), lx, y + 47, light);
  drawText(c, LOT_CR + " CR", rx, y + 47, warm, 1, "right");
  drawText(c, t("tradeBalance"), lx, y + 63, light);
  drawText(c, s.workshop.credits, rx, y + 63, mint, 1, "right");
  drawText(c, t("lotPack"), lx, y + 79, light);
  drawText(c, s.inventario.count("termoxita"), rx, y + 79, mint, 1, "right");
  const why = lotReason(s),
    msg = d.paid ? "lotReceipt" : why || "lotManual";
  drawText(c, t(msg), x + 9, y + H - 47, d.paid ? mint : why ? warm : light);
  const bw = (W - 20) >> 1;
  button(
    c,
    d.rects,
    "back",
    x + 8,
    y + H - 29,
    bw,
    21,
    t("tradeBack"),
    !!d.alt || d.paid,
  );
  button(
    c,
    d.rects,
    "lotBuy",
    x + 12 + bw,
    y + H - 29,
    bw,
    21,
    t("lotBuy"),
    !d.alt && !d.paid,
    !!why,
  );
}
