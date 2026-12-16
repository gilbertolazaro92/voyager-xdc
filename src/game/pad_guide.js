/** Guía dibujada en píxeles; posiciones compartidas por los mandos estándar. */
import { drawText } from "./assets.js";
import { chartButton } from "./atlas_chart.js";
const INK = "#e3eff7",
  MINT = "#97e3bc",
  GOLD = "#f7c879";
export function padHelp(ctx, w, h, i18n) {
  const es = i18n.language === "es",
    W = Math.min(402, w - 14),
    H = Math.min(208, h - 8),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    compact = H < 188;
  ctx.fillStyle = "rgba(5,10,20,.94)";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#0e1c2c";
  ctx.fillRect(x, y, W, H);
  ctx.fillStyle = "#21394b";
  ctx.fillRect(x, y, W, 17);
  ctx.fillStyle = MINT;
  ctx.fillRect(x, y, 3, 17);
  drawText(ctx, es ? "CONTROL DE VUELO / MANDO" : "FLIGHT CONTROLS / GAMEPAD", x + 8, y + 5, INK);
  drawText(ctx, "STD / 01", x + W - 7, y + 5, MINT, 1, "right");
  const tx = x + (W > 360 ? 144 : 110),
    col = y + 26,
    dy = compact ? 12 : 15;
  const rows = es
    ? [
        "STICK IZQ.  CAMINAR / VOLAR",
        "ARRIBA 0,5 S: JET EN EVA",
        "A           SALTO / TOMA",
        "X           ESCLUSA / CONSOLA",
        "STICK DER.  MOVER LA MIRA",
        "RT: USAR    LT: MODO    R3: LUZ",
        "Y           MAPA EN ÓRBITA",
        "LB / RB     ZOOM  - / +",
        "VISTA       SACO",
        "MENÚ        PAUSA",
      ]
    : [
        "LEFT STICK  WALK / FLY",
        "HOLD UP 0.5 S: EVA JET",
        "A           JUMP / LAND",
        "X           AIRLOCK / CONSOLE",
        "RIGHT STICK MOVE THE SIGHT",
        "RT: USE     LT: MODE    R3: LAMP",
        "Y           MAP IN ORBIT",
        "LB / RB     ZOOM  - / +",
        "VIEW        BAG",
        "MENU        PAUSE",
      ];
  rows.forEach((s, i) => drawText(ctx, s, tx, col + i * dy, i === 5 ? GOLD : INK));
  const cx = x + Math.floor((tx - x) / 2),
    cy = y + Math.floor(H * 0.48),
    bw = W > 360 ? 108 : 90;
  // Silueta compacta del mando, hombros, cruceta, dos sticks y cuatro botones por posición.
  const box = (a, b, c, d, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(a, b, c, d);
  };
  box(cx - bw / 2 + 5, cy - 23, bw - 10, 35, "#557387");
  box(cx - bw / 2, cy - 12, bw, 19, "#557387");
  box(cx - bw / 2 + 2, cy + 5, 22, 15, "#557387");
  box(cx + bw / 2 - 24, cy + 5, 22, 15, "#557387");
  box(cx - bw / 2 + 9, cy - 27, 23, 5, "#8aa4ae");
  box(cx + bw / 2 - 32, cy - 27, 23, 5, GOLD);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.fillStyle = "#24394a";
    ctx.arc(cx + dir * 12, cy + 4, 7, 0, 6.29);
    ctx.fill();
    box(cx + dir * 12 - 2, cy + 2, 4, 4, "#90adb2");
  }
  box(cx - bw / 2 + 16, cy - 13, 14, 4, INK);
  box(cx - bw / 2 + 21, cy - 18, 4, 14, INK);
  const fx = cx + bw / 2 - 23,
    fy = cy - 12;
  for (const [dx, dy, c] of [
    [0, 6, "#a4dfa1"],
    [6, 0, "#e99a85"],
    [-6, 0, "#91bfe2"],
    [0, -6, GOLD],
  ])
    box(fx + dx - 2, fy + dy - 2, 5, 5, c);
  drawText(ctx, es ? "ESTÁNDAR" : "STANDARD", cx, cy + 30, MINT, 1, "center");
  const back = { x: x + W - 86, y: y + H - 23, w: 78, h: 18 };
  chartButton(ctx, back, "B: " + i18n.t("back"), true);
  drawText(ctx, es ? "A: ACEPTAR  /  B: VOLVER" : "A: ACCEPT  /  B: BACK", x + 8, y + H - 17, GOLD);
  return back;
}
