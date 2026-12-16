/** Banco EVA-01 de la sala B-01: selección a la izquierda, ficha de la pieza y orden explícita de instalación. */
import { drawText } from "./assets.js";
import { block, plate, shorten } from "./panel_ink.js";
import { drawUpgrade } from "./upgrade_art.js";
import { envWorkshop, benchButtons } from "./gear_panel.js";
import { BRANCHES, BRANCH_NAMES, formatUpgradeValue, maxUpgradeLevel, upgradeQuote } from "./eva_upgrades.js";
const ink = "#13242c",
  well = "#192d38",
  glass = "#20373f",
  line = "#506564",
  paper = "#ecdfbf",
  mint = "#a4e1c9",
  copper = "#e7955d",
  light = "#f9bd82",
  dull = "#98aaa4";
const names = BRANCH_NAMES;
export function drawWorkshop(c, w, h, s, d, button) {
  if (d.page === "env") {
    envWorkshop(c, w, h, s, d, button);
    return;
  }
  const t = (k) => s.game.i18n.t(k),
    W = Math.min(356, w - 10),
    H = Math.min(180, h - 8),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  const left = Math.round((W - 17) * 0.43),
    lx = x + 7,
    rx = lx + left + 5,
    rw = x + W - 7 - rx,
    top = y + 28,
    rh = Math.floor((H - 60) / BRANCHES.length);
  const id = BRANCHES[d.branch],
    q = upgradeQuote(s.workshop, id, s.inventario),
    p = (i) => String(i).padStart(2, "0"),
    unit = id === "charger" ? " " + t("evaChargerShots") : d.branch < 2 || id === "mine" ? "" : "%";
  plate(c, { x, y, w: W, h: H }, ink, line);
  block(c, x + 3, y + 3, W - 6, 18, glass);
  block(c, x + 3, y + 3, 3, 18, copper);
  drawText(c, "B-01 / " + t("evaBench"), x + 11, y + 8, paper);
  drawText(c, s.workshop.credits + " CR", x + W - 10, y + 8, mint, 1, "right");
  const rows = BRANCHES.length;
  for (let i = 0; i < rows; i++) {
    const yy = top + rh * i,
      sel = i === d.branch,
      n = s.workshop.levels[BRANCHES[i]],
      r = { key: "u" + i, x: lx, y: yy, w: left, h: rh - 2 };
    d.rects.push(r);
    plate(c, r, sel ? glass : well, sel ? light : line);
    if (sel) block(c, lx + 2, yy + 2, 2, rh - 6, copper);
    const mid = yy + ((rh - 8) >> 1);
    drawUpgrade(c, BRANCHES[i], lx + 6, yy + 2, 21, rh - 6);
    drawText(c, shorten(t(names[i]), left - 51), lx + 30, mid, sel ? paper : dull);
    const max = maxUpgradeLevel(BRANCHES[i]);
    for (let k = 0; k < max; k++) block(c, lx + left - 5 - max * 4 + 4 * k, mid + 1, 3, 5, n > k ? mint : line);
  }
  const boxH = rh * rows - 2;
  plate(c, { x: rx, y: top, w: rw, h: boxH }, well, line);
  const bh = Math.min(46, boxH - 57);
  block(c, rx + 2, top + 2, rw - 4, bh, glass);
  for (let k = rx + 7; k < rx + rw - 3; k += 10) block(c, k, top + 3, 1, bh - 2, "#294349");
  for (let j = top + 7; j < top + bh; j += 9) block(c, rx + 3, j, rw - 6, 1, "#294349");
  const cx = rx + Math.round(rw * 0.68),
    cy = top + 3 + (bh >> 1);
  drawUpgrade(c, id, cx - 16, cy - 16, 32, 32);
  drawText(c, "EVA-01", rx + 8, top + 6, dull);
  drawText(c, "MOD / " + p(d.branch + 1), rx + 8, top + 18, light);
  const by = top + bh + 6;
  drawText(c, t(names[d.branch]), rx + 8, by, paper);
  drawText(c, "LV " + q.n + "/" + q.max, rx + rw - 7, by, mint, 1, "right");
  const val = formatUpgradeValue(id, q.from, unit) + (q.price !== null ? " > " + formatUpgradeValue(id, q.to, unit) : "");
  drawText(c, val, rx + 8, by + 13, paper);
  const id0 = BRANCHES[d.branch],
    legend =
      id0 === "flight"
        ? t("evaFlightNote")
        : id0 === "tank"
          ? t("evaTankNote")
          : id0 === "mine"
            ? t("evaMiningNote")
            : id0 === "charger"
              ? t("evaChargerNote")
              : id0 === "health" || id0 === "shield"
                ? t("evaCapNote")
                : t("evaWalkNote");
  drawText(c, legend, rx + 8, by + 26, dull);
  const status = d.notice ? t(d.notice) : q.why ? t(q.why) : t("evaReady");
  drawText(c, status, rx + 8, top + boxH - 12, d.notice === "evaInstalled" || !q.why ? mint : light);
  benchButtons(
    c,
    s,
    d,
    button,
    x,
    y,
    W,
    H,
    q.price === null
      ? t("evaDone")
      : t("evaInstall") + " / " + q.price + " CR" + (q.materials ? Object.entries(q.materials).map(([item, n]) => " + " + n + " " + (item === "copper" ? "Cu" : "Fe")).join("") : ""),
    !!q.why,
  );
}
