/** Ficha del equipo, distinta del cierre físico. Flechas laterales cambian sólo
 * la ficha a la vista; para cambiar el rumbo hay que elegir Guiar. */
import { drawText, textWidth } from "./assets.js";
import { block as R, plate, cut } from "./panel_ink.js";
import { keyIcon, returnCase } from "./return_art.js";
import { signalRows, signalTag, roomLabel } from "./return_field.js";
import { returnDepth } from "./return_anchor.js";
import { TILE } from "./world.js";
import { ITEMS } from "./inventory.js";
const dark = "#12232c",
  line = "#50656b",
  strip = "#263b42",
  paper = "#f2e7ce",
  mint = "#a6e2d9",
  amber = "#ffd08b",
  dim = "#b4c4bf";
export function drawReturnPanel(c, w, h, s, d, btn) {
  const rows = signalRows(s, d),
    q = rows.find((r) => r.id === d.id) || rows[0];
  if (!q) return;
  const l = s.game.i18n,
    t = (k, v) => l.t(k, v),
    box = d.kind === "returnBox",
    W = Math.min(w - 10, 376),
    H = Math.min(h - 6, 192),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    end = x + W - 10;
  plate(c, { x, y, w: W, h: H }, dark, line);
  R(c, x + 2, y + 2, W - 4, 18, strip);
  R(c, x + 3, y + 3, 3, 15, box ? amber : mint);
  drawText(c, box ? t("lrBoxTitle") : t("lrName"), x + 11, y + 8, paper);
  drawText(c, rows.indexOf(q) + 1 + " / " + rows.length, end, y + 8, dim, 1, "right");
  const ty = y + 24;
  cut(c, x + 9, ty, 46, 50, strip, 2);
  if (box) {
    c.save();
    c.translate(x + 32, ty + 34);
    c.scale(1.6, 1.6);
    returnCase(c, 0, 0, 0);
    c.restore();
  } else keyIcon(c, x + 12, ty + 2);
  const tag = signalTag(q),
    tx = x + 62;
  drawText(c, tag, tx, ty + 2, amber);
  drawText(
    c,
    s.returns.selected === q.id ? t("lrOn") : t("lrStored"),
    end,
    ty + 2,
    s.returns.selected === q.id ? mint : dim,
    1,
    "right",
  );
  drawText(c, q.world, tx, ty + 15, paper);
  drawText(c, (s.atlas.byId[q.star]?.name || q.star) + " / " + q.star + " / " + q.body, tx, ty + 27, dim);
  const stacks = q.load.filter(Boolean),
    count = stacks.reduce((n, v) => n + v.n, 0);
  drawText(
    c,
    t("lrLoad", {
      n: stacks.length,
      u: count,
      st: t(stacks.length === 1 ? "lrStack" : "lrStacks"),
      ut: t(count === 1 ? "lrUnit" : "lrCount"),
    }),
    tx,
    ty + 39,
    dim,
  );
  const f = q.fall,
    b = q.anchor,
    same = q.star === s.starId && q.body === s.cuerpo.id;
  const label = (head, tail, yy) => {
    drawText(c, head, x + 12, yy, "#9cb9b6");
    drawText(c, tail, x + 65, yy, paper);
  };
  R(c, x + 10, ty + 55, W - 20, 1, line);
  const chunk = (xx) => t("lrCol") + " " + Math.floor(xx / TILE),
    dp = (n) => t("lrDeep") + " " + n;
  const deck = q.room && roomLabel(s, q);
  label(
    t("lrFall"),
    deck ? deck + " / X " + Math.round(f.x) : t("lrF_" + f.kind) + " / " + chunk(f.x) + " / " + dp(f.depth),
    ty + 61,
  );
  const target = !b
    ? t("lrSearch")
    : deck
      ? t("lrDeckFloor") + " / X " + Math.round(b.x)
      : chunk(b.x) +
        " / " +
        (same ? dp(returnDepth(s.planet, b.x, b.y)) : t("lrRow") + " " + Math.round(b.y / TILE));
  label(t("lrAnchor"), target, ty + 74);
  const buttonY = y + H - 24,
    bar = buttonY - 23;
  if (d.notice) {
    drawText(
      c,
      t(d.notice === 1 ? "lrMissOne" : "lrMiss", { n: d.notice }),
      w / 2,
      bar - 11,
      amber,
      1,
      "center",
    );
  } else if (bar - ty > 93)
    drawText(c, t(box ? "lrOpenHere" : "lrNoTravel"), w / 2, bar - 11, dim, 1, "center");
  if (!d.notice && (rows.length === 1 || bar - ty >= 118)) {
    const a = stacks[0],
      more = stacks.length > 1 ? " / +" + (stacks.length - 1) : "";
    const value = ITEMS[a.id][l.language] + " x" + a.n + more,
      yy = rows.length === 1 ? bar + 4 : ty + 87;
    R(c, x + 65, yy, 2, 7, ITEMS[a.id].color);
    label(t("lrCargo"), " " + value, yy);
  }
  // Cambiar de señal nunca abre una caja ni cambia de mundo.
  if (rows.length > 1) {
    btn(c, d.rects, "prev", x + 10, bar, 26, 18, "<");
    btn(c, d.rects, "next", end - 26, bar, 26, 18, ">");
    drawText(c, t("lrPage"), w / 2, bar + 6, dim, 1, "center");
  }
  const acts = box
    ? [
        ["collect", "lrTake"],
        ["back", "back"],
      ]
    : [
        ["guide", "lrGuide"],
        ["off", "lrOff"],
        ["back", "back"],
      ];
  const bw = Math.floor((W - 20 - (acts.length - 1) * 4) / acts.length);
  acts.forEach(([key, txt], j) =>
    btn(c, d.rects, key, x + 10 + j * (bw + 4), buttonY, bw, 19, t(txt), d.focus === key),
  );
}
