import { U, plate, routeX } from "./panel_ink.js";
/** Puesto Selene: emplazamiento determinista en el mundo editable, nunca un nivel aparte. */
import { TILE, CRYSTAL } from "./world.js";
import { wrap, wrapDelta } from "./util.js";
import { drawText } from "./assets.js";

function chooseLayout(p, ship) {
  const n = p.widthTiles,
    preferred = wrap(p.spawnTileX + 19 + (p.seed % 17), n);
  const plants = new Set([...p.trees, ...p.plants].map((t) => Math.floor(t.x / TILE)));
  let best = null,
    cost = Infinity;
  for (let i = 0; i < n; i++) {
    const h = (j) => p.heightMap[wrap(i + j, n)],
      pos = (i + 0.5) * TILE;
    let padScore = 0;
    for (const dx of [-7, 0, 7]) {
      const x = pos + dx,
        base = ship.groundBelow(x),
        l = ship.skid(x, -1),
        r = ship.skid(x, 1);
      const toe = x - 76.8,
        ts = [-8, 0, 8].map((d) => p.surfaceAt(toe + d));
      padScore +=
        Math.max(0, Math.max(l, r) - base - 1) * 1.5 +
        Math.abs(Math.min(...ts) - base) * 1.1 +
        (Math.max(...ts) - Math.min(...ts)) * 0.6;
    }
    let ranges = 0;
    for (let j = -5; j < 5; j++) ranges += Math.abs(h(j) - h(j + 1)) + (plants.has(wrap(i + j, n)) ? 2 : 0);
    let habitatBest = Infinity,
      west = -15;
    for (let j = -19; j <= -14; j++) {
      const a = Array.from({ length: 10 }, (_, k) => h(j + k));
      let occupied = 0;
      for (let k = 0; k < 9; k++) if (plants.has(wrap(i + j + k, n))) occupied++;
      const slope = Math.max(...a) - Math.min(...a);
      const loc = slope * 1.7 + occupied * 2.4 + Math.abs(j + 15) * 0.5;
      if (loc < habitatBest) {
        habitatBest = loc;
        west = j;
      }
    }
    const score = padScore + ranges * 1.7 + habitatBest + Math.abs(wrapDelta(preferred, i, n)) * 0.12;
    if (score < cost) {
      best = { col: i, west };
      cost = score;
    }
  }
  return best;
}
export class SeleneSite {
  constructor(p, ship) {
    this.p = p;
    const { col, west } = chooseLayout(p, ship);
    this.x = (col + 0.5) * TILE;
    this.habX = wrap(this.x + west * TILE, p.width);
    this.terminalX = wrap(this.habX + 101, p.width);
    // La generación se hace ANTES de aplicar excavaciones. Una veta gastada no se repone.
    let tx = wrap(col + west - 2, p.widthTiles);
    const obstacles = new Set([...p.trees, ...p.plants].map((t) => Math.floor(t.x / TILE)));
    for (let d = 1; d <= 6; d++) {
      const q = wrap(col + west - d, p.widthTiles);
      if (!obstacles.has(q)) {
        tx = q;
        break;
      }
    }
    this.ore = { tx, ty: p.heightMap[tx] };
    p.setTile(tx, this.ore.ty, CRYSTAL);
    this.seen = false;
    this.online = false;
  }
  load(data) {
    this.online = data?.online === true;
    this.seen = this.online || data?.seen === true;
  }
  save() {
    return { seen: this.seen, online: this.online };
  }
  hasVein() {
    return this.p.tileAt(this.ore.tx, this.ore.ty) === CRYSTAL;
  }
  facetAt(x, y) {
    const ox = (this.ore.tx + 0.5) * TILE,
      oy = this.ore.ty * TILE;
    return this.hasVein() && Math.abs(wrapDelta(ox, x, this.p.width)) <= 7 && y >= oy - 12 && y < oy
      ? { ...this.ore, tile: CRYSTAL, item: "crystal", clase: "tile" }
      : null;
  }
  survey(ship, player) {
    if (this.seen) return false;
    const a = ship.aboard ? ship : player;
    if (
      Math.abs(wrapDelta(this.terminalX, a.x, this.p.width)) > 245 ||
      Math.abs(a.y - this.p.surfaceAt(this.terminalX)) > 178
    )
      return false;
    this.seen = true;
    return true;
  }
  atConsole(ship, player) {
    return (
      ship.free &&
      player.onGround &&
      Math.abs(wrapDelta(this.terminalX, player.x, this.p.width)) <= 21 &&
      Math.abs(player.y - this.p.surfaceAt(this.terminalX)) <= 19 &&
      Math.abs(player.groundAt(player.x) - player.y) < 1
    );
  }
  interact(ship, player) {
    if (!this.atConsole(ship, player)) return null;
    this.seen = true;
    if (this.online) return "siteAlready";
    if (!player.inventory.remove("crystal", 1)) return this.hasVein() ? "siteNeeds" : "siteNeedImport";
    this.online = true;
    return "siteLit";
  }
  navigation(ctx, w, h, focus, i18n) {
    // Comparte la escala de la brújula de exploración; la corta distancia siempre envuelve x=0.
    const d = wrapDelta(focus, this.terminalX, this.p.width),
      color = this.online ? "#97f4d5" : "#eac181";
    const marker = routeX(w, this.terminalX / this.p.width);
    ctx.fillStyle = "#152433";
    ctx.fillRect(marker - 3, h - 16, 7, 4);
    ctx.fillStyle = color;
    ctx.fillRect(marker - 2, h - 15, 5, 1);
    ctx.fillRect(marker - 1, h - 14, 3, 1);
    ctx.fillRect(marker, h - 13, 1, 2);
    const sign = Math.abs(d) < 24 ? "" : d < 0 ? "< " : "";
    const end = d >= 24 ? " >" : "";
    const units = Math.round(Math.abs(d) / TILE);
    const short = w < 400;
    let label = sign + i18n.t(this.seen && !short ? "siteNav" : "siteEcho") + " " + units + end;
    const left = 138,
      right = w - 130;
    if (label.length * 6 + 8 > right - left) label = i18n.t("siteEcho") + (d < 0 ? "<" : ">") + units;
    if (label.length * 6 + 8 > right - left) label = sign + units + end;
    const width = label.length * 6 + 8,
      x = Math.round((left + right - width) / 2);
    plate(ctx, { x, y: 17, w: width, h: 13 }, U.well, U.seam);
    ctx.fillStyle = color;
    ctx.fillRect(x, 17, 2, 13);
    drawText(ctx, label, x + width / 2, 20, color, 1, "center");
  }
}
