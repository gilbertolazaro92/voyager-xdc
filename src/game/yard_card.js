/** Ficha de infraestructura, no una ficha falsa de clima, gravedad o mineral. */
import { drawText } from "./assets.js";
import { METAL, hullIcon } from "./yard_hull.js";
import { schematic } from "./yard_scene.js";
import { block, plate } from "./panel_ink.js";
export function yardCard(c, w, h, l, b) {
  const W = Math.min(367, w - 12),
    H = Math.min(176, h - 8),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    K = METAL;
  block(c, 0, 0, w, h, "rgba(5,10,16,.85)");
  plate(c, { x, y, w: W, h: H }, K.ink, K.edge);
  block(c, x + 3, y + 3, W - 6, 16, K.deep);
  block(c, x + 3, y + 3, 2, 16, K.light);
  drawText(c, l.t("yardTitle"), x + 10, y + 8, K.hot);
  drawText(c, b.serial, x + W - 9, y + 8, K.cream, 1, "right");
  const top = y + 23,
    artW = Math.floor(W * 0.43),
    height = Math.max(54, H - 87);
  block(c, x + 8, top, artW, height, K.cut);
  for (let i = 0; i < artW; i += 12) block(c, x + 8 + i, top, 1, height, K.deep);
  for (let j = 0; j < height; j += 12) block(c, x + 8, top + j, artW, 1, K.deep);
  hullIcon(c, b, x + 8 + artW / 2, top + height / 2, Math.min(artW / 2.7, height / 1.43));
  const xx = x + artW + 15;
  drawText(c, b.name, xx, top + 4, K.hot, b.name.length * 12 < W - artW - 22 ? 2 : 1);
  drawText(c, l.t("yardInner"), xx, top + 26, K.cream);
  drawText(c, l.t("yardAssist"), xx, top + 38, K.mint);
  if (height >= 70) schematic(c, { x: xx, y: top + 44, w: W - artW - 24, h: height - 47 }, b, null, null);
  const band = top + height + 7;
  block(c, x + 8, band, W - 16, 1, K.iron);
  drawText(
    c,
    l.t("yardWing") + " A / " + b.wings.A.length + "   " + l.t("yardWing") + " B / " + b.wings.B.length,
    x + 10,
    band + 7,
    K.hot,
  );
  drawText(c, "D0 / M-01 / M-02",x+W-10,band+7,K.mint,1,"right");
  drawText(c, l.t("yardRooms", { n: b.rooms.length }), x + 10, band + 20, K.cream);
  const r = { x: x + W - 77, y: y + H - 24, w: 66, h: 18 };
  plate(c, r, K.blue, K.cream);
  drawText(c, l.t("back"), r.x + r.w / 2, r.y + 6, K.hot, 1, "center");
  return r;
}
