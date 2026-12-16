/** Esmalte, tinta y controles a píxel entero. Un mismo juego de piezas en la consola y en EVA. */
import { drawText, textWidth, makeCanvas } from "./assets.js";
import { ENAMEL } from "./equipment_ink.js";
export const U = Object.freeze({
  ...ENAMEL,
  night: "#122128",
  well: "#15272e",
  case: "#293c43",
  face: "#33484e",
  seam: "#5c706e",
  rim: "#95a39a",
  paper: "#e4dfc9",
  type: "#f7ecd1",
  dim: "#bfd0c4",
  dimInk: "#40544e",
  black: "#192b2e",
  red: "#f2a18c",
});
export function block(c, x, y, w, h, col) {
  if (w <= 0 || h <= 0) return;
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
// Sólo rectángulos ortogonales; no hay bordes subpíxel a través del zoom del mundo.
export function cut(c, x, y, w, h, col, n = 2) {
  n = Math.max(0, Math.min(n, Math.floor((h - 1) / 2), Math.floor((w - 1) / 2)));
  if (!n) {
    block(c, x, y, w, h, col);
    return;
  }
  block(c, x + n, y, w - 2 * n, h, col);
  block(c, x, y + n, n, h - 2 * n, col);
  block(c, x + w - n, y + n, n, h - 2 * n, col);
  if (n > 1) {
    block(c, x + 1, y + 1, n - 1, h - 2, col);
    block(c, x + w - n, y + 1, n - 1, h - 2, col);
  }
}
export function plate(c, r, fill = U.case, rim = U.seam) {
  const { x, y, w, h } = r;
  cut(c, x, y, w, h, U.night);
  cut(c, x + 1, y + 1, w - 2, h - 2, fill);
  block(c, x + 3, y + 1, w - 6, 1, rim);
  block(c, x + 3, y + h - 2, w - 6, 1, U.well);
}
export function screw(c, x, y, dark = false) {
  block(c, x, y, 3, 3, dark ? U.mid : U.dark);
  block(c, x, y, 2, 1, dark ? U.sun : U.rim);
  block(c, x + 1, y + 1, 2, 1, dark ? U.steel : U.night);
}
const glyphs = {
  crew:[" ++ ++ "," ++ ++ ","       "," ++ ++ ","+++++++"," ++ ++ "," ++ ++ "],
  play: ["++     ","++++   ","++++++ ","+++++++","++++++ ","++++   ","++     "],
  export: ["   +   ","  +++  "," + + + ","   +   ","+  +  +","+     +","+++++++"],
  import: ["   +   ","   +   "," + + + ","  +++  ","+  +  +","+     +","+++++++"],
  new: ["   +   ", "   +   ", "   +   ", "+++++++", "   +   ", "   +   ", "   +   "],
  continue: ["++     ", "++++   ", "++++++ ", "+++++++", "++++++ ", "++++   ", "++     "],
  load: ["+++    ", "+++++++", "+     +", "+ +++++", "++    +", "++   ++", "++++++ "],
  save: ["++++++ ", "++  +++", "++  +++", "+++++++", "+     +", "+ +++ +", "+++++++"],
  seed: [" +++++ ", "++   ++", "+ +   +", "+  +  +", "+   + +", "++   ++", " +++++ "],
  lang: [" +++++ ", "+  +  +", "+  +  +", "+++++++", "+  +  +", "+  +  +", " +++++ "],
  settings: [" +     ", "+++++++", " +     ", "    +  ", "+++++++", "    +  ", "       "],
  quality: [" +     ", "+++++++", " +     ", "    +  ", "+++++++", "    +  ", "       "],
  controls: [" +++++ ", "++   ++", "+ +   +", "++++ ++", "+ + + +", "++   ++", "+     +"],
  credits: ["  +++  ", " ++ ++ ", " ++ ++ ", "  +++  ", " +++++ ", "++   ++", "+     +"],
  check: ["       ", "      +", "     ++", "+   ++ ", "++ ++  ", " +++   ", "  +    "],
  // 1.6.6 · Interruptor del banco de pruebas: caja encendida con su marca y
  // caja apagada y vacía. Un check para lo apagado se leía como lo contrario.
  selectOn: ["+++++++", "+     +", "+ +++ +", "+ +++ +", "+ +++ +", "+     +", "+++++++"],
  selectOff: ["+++++++", "+     +", "+     +", "+     +", "+     +", "+     +", "+++++++"],
  pause: [" ++ ++ ", " ++ ++ ", " ++ ++ ", " ++ ++ ", " ++ ++ ", " ++ ++ ", " ++ ++ "],
  bag: ["  +++  ", "  + +  ", " +++++ ", "++   ++", "+++++++", "++   ++", " +++++ "],
  map: ["    +  ", "  +++ +", " ++++++", "++++++ ", "+++++  ", "+ +++  ", "  +    "],
  hatch: ["  +++++", "  +   +", "   +  +", "+++++ +", "   +  +", "  +   +", "  +++++"],
  location: ["  +++  ", " ++ ++ ", "++   ++", " +++++ ", "  +++  ", "   +   ", "   +   "],
  heart: [" ++ ++ ", "+++++++", "+++++++", " +++++ ", "  +++  ", "   +   ", "       "],
  shield: ["+++++++", "+     +", "+     +", "++   ++", " ++ ++ ", "  +++  ", "   +   "],
  jet: [" ++ ++ ", " ++ ++ ", "+++++++", "++   ++", "+++++++", " +   + ", " +   + "],
  ship: ["       ", " ++    ", "  ++++ ", "+++++++", " ++++++", "  +  + ", " ++  ++"],
  gas: ["  +++  ", " +++++ ", " +   + ", " +++++ ", " +++++ ", " +++++ ", " +++++ "],
  resume: ["++     ", "++++   ", "++++++ ", "+++++++", "++++++ ", "++++   ", "++     "],
  sound: ["   +   ", "  ++  +", "++++ + ", "++++  +", "++++ + ", "  ++  +", "   +   "],
  radar: ["   +   ", " + + + ", "+   + +", "+  +  +", "+     +", " ++ ++ ", "   +   "],
  menu: ["+++++++", "+++++++", "       ", " +++++ ", "       ", "+++++++", "+++++++"],
  back: ["   +   ", "  ++   ", " ++    ", "+++++++", " ++    ", "  ++   ", "   +   "],
  contact: ["+++++++", "++   ++", "+ + + +", "+  +  +", "+     +", "+     +", "+++++++"],
};
const icons = new Map();
export function sign(c, id, x, y, col = U.type) {
  const pat = glyphs[id];
  if (!pat) return;
  const key = id + col;
  let a = icons.get(key);
  if (!a) {
    a = makeCanvas(7, 7);
    const k = a.getContext("2d");
    k.fillStyle = col;
    pat.forEach((s, j) => {
      for (let i = 0; i < s.length; i++) if (s[i] === "+") k.fillRect(i, j, 1, 1);
    });
    icons.set(key, a);
  }
  c.drawImage(a, Math.round(x), Math.round(y));
}
export function shorten(s, width) {
  s = String(s);
  if (textWidth(s) <= width) return s;
  const n = Math.max(0, Math.floor((width + 1) / 6));
  return n < 3 ? s.slice(0, n) : s.slice(0, n - 2) + "..";
}
export function words(s, width) {
  const lines = [];
  let row = "";
  for (const word of String(s).split(/\s+/)) {
    if (!word) continue;
    if (row && textWidth(row + " " + word) > width) {
      lines.push(row);
      row = "";
    }
    if (textWidth(word) > width) {
      const n = Math.max(1, Math.floor((width + 1) / 6));
      let w = word;
      while (w.length > n) {
        lines.push(w.slice(0, n));
        w = w.slice(n);
      }
      row = w;
    } else row += (row ? " " : "") + word;
  }
  if (row) lines.push(row);
  return lines;
}
export function gauge(c, x, y, w, frac, tint, notches = 4) {
  frac = Math.max(0, Math.min(1, frac));
  block(c, x, y, w, 5, U.night);
  block(c, x + 1, y + 1, w - 2, 3, U.seam);
  block(c, x + 1, y + 1, Math.round((w - 2) * frac), 3, tint);
  for (let i = 1; i < notches; i++) block(c, x + 1 + Math.round(((w - 2) * i) / notches), y + 1, 1, 3, U.well);
}
export function actionKey(c, r, opt, focus, changed = false, pressed = false) {
  const { x, y, w, h } = r,
    mid = y + Math.floor(h / 2) + (pressed ? 1 : 0),
    face = focus ? U.paper : U.face,
    txt = focus ? U.black : U.type;
  cut(c, x, y, w, h, U.night);
  cut(c, x + 1, y + 1, w - 2, h - 3, pressed ? U.shade : face);
  block(c, x + 3, y + 1, w - 6, 1, focus ? U.sun : U.seam);
  block(c, x + 3, y + h - 3, w - 6, 1, focus ? U.shade : U.case);
  if (focus) {
    block(c, x + 1, y + 3, 3, h - 7, U.orange);
    block(c, x + 4, y + 3, 1, h - 7, U.warm);
  }
  const label = opt.name || opt.label || "",
    val = opt.value || "",
    vw = val ? textWidth(val) + 9 : 0;
  const iconRoom = (opt.icon && w >= 52) || textWidth(label) + vw + 32 <= w;
  let left = x + (focus ? 8 : 7);
  if (iconRoom) {
    cut(c, x + 6, mid - 6, 13, 12, focus ? U.dark : U.well, 1);
    sign(c, changed ? "check" : (opt.icon || opt.id), x + 9, mid - 4, focus ? U.sun : U.dim);
    left = x + 24;
  }
  const edge = x + w - 8 - vw,
    mark = !val && focus && textWidth(label) <= edge - left - 8;
  drawText(c, shorten(label, edge - left - (mark ? 8 : 0)), left, mid - (opt.off && !opt.why ? 0 : 4), opt.off ? U.dim : txt);
  if (val) {
    cut(c, x + w - 6 - vw, mid - 6, vw, 12, focus ? U.shade : U.well, 1);
    drawText(c, val, x + w - 10, mid - 4, focus ? U.black : U.mint, 1, "right");
  } else if (opt.off) {
    // 1.5.3 · Una opción desactivada se ve y dice por qué: no se esconde.
    // 1.6.6 · Si no se le da motivo, basta el aspecto: el nombre va apagado y
    // la tecla se queda sin flecha, que es lo que se lee como «apagado».
    if (opt.why) drawText(c, shorten(opt.why, x + w - 12 - left), left, mid + 4, U.rust);
    else block(c, x + 1, y + 1, 2, h - 3, U.seam);
  } else if (mark) {
    const xx = x + w - 11;
    block(c, xx, mid - 3, 1, 5, U.rust);
    block(c, xx + 1, mid - 2, 1, 3, U.rust);
    block(c, xx + 2, mid - 1, 1, 1, U.rust);
  }
}
// Mandos táctiles: mismas áreas de entrada que antes; la carcasa se dibuja con vecino más cercano.
const caps = new Map();
function dialSheet(r, style, on) {
  const key = r + style + on;
  let a = caps.get(key);
  if (a) return a;
  a = makeCanvas(2 * r + 1, 2 * r + 1);
  const c = a.getContext("2d"),
    accent = style === "A" ? U.warm : style === "B" ? U.mint : U.shade;
  for (let y = -r; y <= r; y++) {
    const span = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -span; x <= span; x++) {
      const d = Math.sqrt(x * x + y * y),
        lit = x + y < 0;
      let color;
      if (d > r - 1.1) color = U.night;
      else if (d > r - 2.2) color = lit ? U.rim : U.dark;
      else if (d > r - 4) color = style === "stick" ? U.dark : lit ? accent : U.steel;
      else color = on ? U.dark : U.well;
      c.fillStyle = color;
      c.fillRect(r + x, r + y, 1, 1);
    }
  }
  caps.set(key, a);
  return a;
}
export function lampMark(c,x,y,on){
  // Perfil del faro de casco, correa a la izquierda y tres haces sólo cuando está encendido.
  block(c,x,y+5,4,3,U.seam);block(c,x+2,y+3,8,7,U.black);block(c,x+3,y+3,5,2,U.ivory);block(c,x+3,y+5,3,3,U.steel);
  block(c,x+7,y+2,4,9,on?U.warm:U.rim);block(c,x+9,y+3,2,7,on?'#fff0b8':U.dimInk);
  if(on){block(c,x+12,y+2,2,2,U.warm);block(c,x+14,y+1,2,1,U.sun);block(c,x+13,y+6,4,1,U.sun);block(c,x+12,y+9,2,2,U.warm);block(c,x+14,y+11,2,1,U.sun);}
  else {block(c,x+12,y+6,3,1,U.rim);}
}
/** Icono de Saturno para el acceso al mapa solar: píxeles cálidos y estrellas mint,
 * dentro de la carcasa normal del botón. Al pulsar, conserva la tinta oscura común. */
export function saturnMark(c, x, y, pressed = false) {
  const dot = (px, py, color) => block(c, x + px, y + py, 1, 1, pressed ? U.black : color);
  const back = [[1,6],[2,5],[3,4],[4,3],[5,2],[6,1],[7,0]],
    front = [[0,7],[1,7],[2,7],[3,6],[4,6],[5,5],[6,4],[7,3],[8,2]];
  for (const [px, py] of back) dot(px, py, U.rust);
  // Globo de 5 × 5 píxeles con luz arriba a la izquierda y cobre abajo.
  for (const [px, py, color] of [
    [3,2,U.sun],[4,2,U.sun],[5,2,U.warm],
    [2,3,U.sun],[3,3,U.sun],[4,3,U.warm],[5,3,U.warm],[6,3,U.orange],
    [2,4,U.ivory],[3,4,U.sun],[4,4,U.warm],[5,4,U.orange],[6,4,U.rust],
    [3,5,U.warm],[4,5,U.orange],[5,5,U.rust],[4,6,U.rust],
  ]) dot(px, py, color);
  for (const [px, py] of front) dot(px, py, U.warm);
  dot(1,1,U.mint); dot(7,7,U.mint);
}

export function touchDeck(c, t) {
  const s = t.stick,
    b = t.stickBase;
  c.save();
  if(!t.yardButtons || t.yardWalk){
  c.globalAlpha = s.active ? 0.67 : 0.38;
  c.drawImage(dialSheet(32, "stick", s.active), b.x - 32, b.y - 32);
  for (const [dx, dy] of [
    [0, -22],
    [0, 22],
    [-22, 0],
    [22, 0],
  ])
    block(c, b.x + dx - 1, b.y + dy - 1, 3, 3, U.ivory);
  c.globalAlpha = s.active ? 0.92 : 0.65;
  const kx = Math.round(b.x + s.dx * 28),
    ky = Math.round(b.y + s.dy * 28);
  c.drawImage(dialSheet(12, "knob", s.active), kx - 12, ky - 12);
  block(c, kx - 3, ky, 7, 1, U.rim);
  block(c, kx, ky - 3, 1, 7, U.rim);
  }
  for (const name of t.botonesActivos()) {
    const k = t.buttons[name],
      r = k.r,
      x = k.x,
      y = k.y;
    c.globalAlpha = k.down ? 0.96 : 0.78;
    if (name === "A" || name === "B") {
      c.drawImage(dialSheet(r, name, k.down), x - r, y - r);
      const hatch = name === "B" && t.iconoB === "nave";
      if (name==='B'&&t.iconoB==='lamp') { lampMark(c,x-8,y-11,!!t.lampLit);drawText(c,'B',x,y+4,U.type,1,'center'); }
      else if (hatch) {
        sign(c, "hatch", x - 3, y - 8, U.mint);
        drawText(c, "B", x, y + 2, U.type, 1, "center");
      } else drawText(c, name, x, y - 6, name === "A" ? U.sun : U.mint, 2, "center");
    } else {
      plate(c, { x: x - r, y: y - r, w: 2 * r, h: 2 * r }, k.down ? U.paper : U.case, k.down ? U.sun : U.rim);
      if (name === "S") saturnMark(c, x - 4, y - 5, k.down);
      else sign(c, name === "M" ? "bag" : "pause", x - 3, y - 4, k.down ? U.black : U.type);
    }
  }
  c.restore();
}

/** Escala de circunferencia compartida por EVA, Alondra, prospección y Selene. */
export function routeX(w, u) {
  return 7 + Math.round((w - 15) * Math.max(0, Math.min(1, u)));
}
