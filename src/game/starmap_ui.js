import { flagStatus, courseFlag, courseDots } from './course_log.js';
import { chartButton } from "./atlas_chart.js";
import { drawColonyChart, fleetBadgeRect } from "./colony_chart.js";
import { surfaceGravity } from "./orbital_climate.js";
import { drawBody } from "./celestial.js";
import { NaveAlondra } from "./alondra_model.js";
/**
 * Mapa estelar: se abre en el espacio y permite elegir a que planeta o luna
 * del sistema viajar. El sol se dibuja en el centro pero no se puede elegir.
 *
 * Todo se dibuja con rectangulos, como el resto del juego: los circulos salen
 * fila a fila, que es lo que garantiza el motor en cualquier navegador.
 */
import { drawText, drawTextShadow } from "./assets.js";
import { makeRng } from "./util.js";
import { hullIcon } from "./yard_hull.js";
import { layout, mapRadii, posEnMapa, visitables } from "./starsystem.js";
import { systemPins, pinLabel } from "./pilot_radar.js";

const GOLD = "#ffcf6b";
const INK = "#cfe3ff";
const CYAN = "#7ee7ef";
const DIM = "#7f8db0";

/** Estrellas de fondo del mapa, calculadas una vez por sistema. */
const fondos = new Map();
function fondo(sistema, w, h) {
  let f = fondos.get(sistema.seed);
  if (f && f.w === w && f.h === h) return f;
  const rng = makeRng((sistema.seed ^ 0x57417) >>> 0);
  const estrellas = [];
  for (let i = 0; i < 90; i++) {
    estrellas.push({ x: Math.round(rng() * w), y: Math.round(rng() * h), b: rng() });
  }
  f = { w, h, estrellas };
  fondos.set(sistema.seed, f);
  return f;
}

function circulo(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const half = Math.sqrt(Math.max(0, r * r - y * y));
    if (half < 0.4) continue;
    ctx.fillRect(Math.round(cx - half), Math.round(cy + y), Math.round(half * 2), 1);
  }
}

function elipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  const pasos = Math.max(28, Math.round(rx * 1.6));
  for (let i = 0; i < pasos; i++) {
    const a = (i / pasos) * Math.PI * 2;
    ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1);
  }
}

/**
 * Dibuja el mapa. Devuelve los rectangulos de cada cuerpo (para el dedo y el
 * raton), el boton de cerrar y el rectangulo del sol, que NO es elegible.
 */
export function renderStarMap(ctx, w, h, i18n, sistema, time, sel, touch = false, site = null, pad = false, scene = null) {
  ctx.fillStyle = "#04050c";
  ctx.fillRect(0, 0, w, h);
  const f = fondo(sistema, w, h);
  for (const e of f.estrellas) {
    ctx.fillStyle = e.b > 0.7 ? "rgba(255,255,255,0.85)" : "rgba(190,214,255,0.45)";
    ctx.fillRect(e.x, e.y, 1, 1);
  }

  const lay = layout(sistema, w, h);
  const lista = visitables(sistema);
  const elegido = lista[Math.min(sel, lista.length - 1)];

  // Anillo de dos elipses con un hueco real: no cubre el sol ni las órbitas interiores.
  const inner = mapRadii(sistema.band.inner,lay),outer=mapRadii(sistema.band.outer,lay);
  ctx.beginPath();
  ctx.ellipse(lay.cx, lay.cy, outer.rx, outer.ry, 0, 0, Math.PI * 2);
  ctx.moveTo(lay.cx + inner.rx, lay.cy);
  ctx.ellipse(lay.cx, lay.cy, inner.rx, inner.ry, 0, 0, Math.PI * 2, true);
  ctx.fillStyle = "rgba(80,201,147,.14)";
  ctx.fill("evenodd");
  for (const r of [inner, outer]) elipse(ctx, lay.cx, lay.cy, r.rx, r.ry, "rgba(113,222,172,.31)");
  drawText(ctx, i18n.t("beltKey"), w - 8, 39, "#93dcb7", 1, "right");

  if(sistema.yard){const yr=mapRadii(sistema.yard.dist,lay);elipse(ctx,lay.cx,lay.cy,yr.rx,yr.ry,'#784f3a');}
  // orbitas de los planetas
  for (const b of sistema.bodies) {
    if (b.kind !== "planeta") continue;
    elipse(
      ctx,
      lay.cx,
      lay.cy,
      mapRadii(b.dist,lay).rx, mapRadii(b.dist,lay).ry,
      "rgba(126,231,239,0.16)",
    );
  }

  // el sol: se dibuja pero no se puede elegir
  circulo(ctx, lay.cx, lay.cy, lay.solarR, sistema.star.tint);
  ctx.fillStyle = "rgba(255,210,122,0.22)";
  for (let k = 1; k <= 3; k++) {
    elipse(ctx, lay.cx, lay.cy, lay.solarR + k * 4, lay.solarR + k * 4, "rgba(255,210,122,0.10)");
  }

  if(scene?.course?.show)courseDots(ctx,scene.course.local[scene.starId],id=>sistema.porId[id]?posEnMapa(sistema,sistema.porId[id],time,lay):null);
  const rects = [];
  for (const b of lista) {
    const p = posEnMapa(sistema, b, time, lay);
    const esElegido = elegido && elegido.id === b.id;
    // las lunas orbitan a su planeta: se dibuja tambien su orbita
    if (b.kind === "luna" && b.parent) {
      const pp = posEnMapa(sistema, sistema.porId[b.parent], time, lay);
      elipse(ctx, pp.x, pp.y, b.dist, b.dist * 0.6, "rgba(200,215,240,0.14)");
    }
    if(b.kind==='estacion')hullIcon(ctx,b,p.x,p.y,p.r);else{drawBody(ctx, b, p.x, p.y, p.r);
      // 1.6.1 · La fortaleza se ve en la carta: corona de cuatro marcas, sin tapar el disco.
      // El anillo va por fuera del disco y no entra en la caché de cuerpos.
      if(b.fortress){const q=Math.max(5,p.r+3);elipse(ctx,p.x,p.y,q,q,'#ff9378');ctx.fillStyle='#ff9378';
        for(const [dx,dy] of [[0,-q],[q,0],[0,q],[-q,0]])ctx.fillRect(Math.round(p.x+dx)-1,Math.round(p.y+dy)-1,2,2);}}
    const pin=scene?.game?.crew?.active&&scene.game.crew.fleet.mark;if(pin?.star===scene.starId&&pin.body===b.id){drawTextShadow(ctx,'◆',p.x+p.r+3,p.y-p.r-5,'#ebba78');ctx.strokeStyle='#e8b671';ctx.strokeRect(Math.round(p.x+p.r+2),Math.round(p.y-p.r-4),5,5);}
    courseFlag(ctx,p.x-p.r-8,p.y-p.r-6,flagStatus(scene,b));
    if (b.id === sistema.seleneId) {
      const dx = Math.round(p.x + p.r + 2),
        dy = Math.round(p.y - p.r - 3);
      ctx.fillStyle = site?.online ? "#9cf4d6" : "#ffcc83";
      for (let j = -3; j <= 3; j++) {
        ctx.fillRect(dx + j, dy - 3 + Math.abs(j), 1, 1);
        ctx.fillRect(dx + j, dy + 3 - Math.abs(j), 1, 1);
      }
    }
    if (esElegido) {
      const m = 5;
      ctx.fillStyle = CYAN;
      ctx.fillRect(Math.round(p.x - p.r - m), Math.round(p.y - p.r - m), 1, (p.r + m) * 2);
      ctx.fillRect(Math.round(p.x + p.r + m - 1), Math.round(p.y - p.r - m), 1, (p.r + m) * 2);
      ctx.fillRect(Math.round(p.x - p.r - m), Math.round(p.y - p.r - m), (p.r + m) * 2, 1);
      ctx.fillRect(Math.round(p.x - p.r - m), Math.round(p.y + p.r + m - 1), (p.r + m) * 2, 1);
    }
    rects.push({
      id: b.id,
      cx: p.x,
      cy: p.y,
      r: p.r,
      x: Math.round(p.x - 15),
      y: Math.round(p.y - 15),
      w: 30,
      h: 30,
    });
  }

  // Señales de otros pilotos: sólo si la radio las tiene ahora. Nunca una
  // trayectoria durante el salto ni un cuerpo deducido de un rumbo guardado.
  const señales = scene?.game?.crew?.active
    ? systemPins(scene.game.crew, scene.starId)
    : [];
  const pilotPins = [];
  for (const q of señales) {
    const b = q.transit
      ? null
      : sistema.porId[q.body] || (sistema.yard?.id === q.body ? sistema.yard : null);
    const at = b ? posEnMapa(sistema, b, time, lay) : null;
    if (!at) {
      // En tránsito no hay cuerpo: se marca la estrella, no el planeta.
      pilotPins.push({ ...q, x: lay.cx, y: lay.cy, r: lay.solarR, orbit: true });
      const n = sistema.star?.name || "";
      drawTextShadow(
        ctx,
        "◦ " + pinLabel(q, i18n.language === "en") + (n ? " / " + n : ""),
        8,
        74 + pilotPins.length * 12,
        "#a9e6ff",
        1,
      );
      continue;
    }
    const x = Math.round(at.x),
      y = Math.round(at.y);
    pilotPins.push({ ...q, id: b.id, x, y, r: at.r || 2 });
    const col = q.kind === "eva" ? "#a9e6ff" : "#cfe7ff";
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4,
        dx = Math.round(Math.cos(a) * (at.r + 4)),
        dy = Math.round(Math.sin(a) * (at.r + 4));
      ctx.fillStyle = col;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
    ctx.fillStyle = "#08131c";
    ctx.fillRect(x - 13, y - at.r - 11, Math.min(52, 8 + q.name.length * 6), 9);
    drawText(ctx, q.name, x - 11, y - at.r - 10, col, 1);
  }
  if (señales.length)
    drawText(
      ctx,
      (i18n.language === "en" ? "Pilots now: " : "Pilotos ahora: ") +
        señales.filter((q) => !q.transit).length,
      w - 8,
      50,
      "#a9e6ff",
      1,
      "right",
    );

  // cabecera y ficha del cuerpo elegido
  const heading=i18n.t("starMap")+(sistema.star.name==="SOL"?"":" / "+sistema.star.name);
  drawTextShadow(ctx, heading, 8, 6, GOLD, 1);
  const skyTag = elegido?.parent
      ? i18n.t("skyParent", { name: sistema.porId[elegido.parent].name })
      : elegido?.rings
        ? i18n.t("skyRings")
        : "";
  if (elegido) {
    const y = h - 49;
    if (skyTag) drawTextShadow(ctx, skyTag, w - 8, 6, INK, 1, "right");
    ctx.fillStyle = "rgba(8,10,22,0.72)";
    ctx.fillRect(6, y - 4, w - 12, 26);
    const n=flagStatus(scene,elegido),label=n===2?(i18n.language==='en'?'Landed':'En tierra'):(i18n.language==='en'?'Orbit':'Órbita');
    drawText(ctx, elegido.name+(n?' / '+label:''), 12, y, INK, 1);
    drawText(ctx, i18n.t(elegido.kind === "estacion" ? "yardTag" : elegido.kind === "luna" ? "moon" : "planet"), 12, y + 10, DIM, 1);
    drawText(
      ctx,
      elegido.kind==='estacion'?i18n.t('yardAssist'):i18n.t(elegido.baseWidth<elegido.widthTiles ? "longSize" : "bodySize", { tiles: elegido.widthTiles }) +
        " / GR " +
        surfaceGravity(elegido.widthTiles).accel.toFixed(2) +
        "X",
      w - 12,
      y + 10,
      CYAN,
      1,
      "right",
    );
    drawText(
      ctx,
      elegido.kind==='estacion'?i18n.t('yardInner'):i18n.t("biomeLabel_" + elegido.type) === "biomeLabel_" + elegido.type
        ? elegido.type
        : i18n.t("biomeLabel_" + elegido.type),
      w - 12,
      y,
      DIM,
      1,
      "right",
    );
  }

  const yardPin=sistema.yard?{x:w-81,y:18,w:75,h:18}:null;if(yardPin)chartButton(ctx,yardPin,i18n.t('yardTag'),elegido===sistema.yard);
  const target = sistema.porId[sistema.seleneId];
  let signal = null;
  if (target) {
    const selected = elegido?.id === target.id;
    const text =
      i18n.t(site?.online ? "siteBeacon" : site?.seen ? "siteNav" : "siteEcho") +
      ": " +
      target.name +
      (selected ? " >" : "");
    const col = site?.online ? "#a0f1d4" : GOLD;
    signal = { x: 6, y: 18, w: Math.min(w - 12, text.length * 6 + 12), h: 19 };
    ctx.fillStyle = "#142232";
    ctx.fillRect(signal.x, signal.y, signal.w, signal.h);
    ctx.fillStyle = col;
    ctx.fillRect(signal.x, signal.y, 2, signal.h);
    drawText(ctx, text, signal.x + 6, signal.y + 6, col);
  }
  const y = h - 25,
    wide = w >= 430;
  const close = { x: 6, y, w: wide ? 67 : 53, h: 21 };
  const prev = { x: close.x + close.w + 3, y, w: 24, h: 21 },
    next = { x: prev.x + 27, y, w: 24, h: 21 };
  const travel = { x: w - (wide ? 95 : 73), y, w: wide ? 89 : 67, h: 21 };
  const inspect = { x: travel.x - (wide ? 79 : 63), y, w: wide ? 75 : 59, h: 21 };
  chartButton(ctx, close, i18n.t("close"));
  chartButton(ctx, prev, "<");
  chartButton(ctx, next, ">");
  chartButton(ctx, inspect, (pad ? "X: " : "") + i18n.t("inspect"));
  chartButton(ctx, travel, (pad ? "A: " : "") + i18n.t("chartTravel"), true);
  const gap=inspect.x-next.x-next.w,gw=Math.min(94,gap-4),galaxy={x:Math.round(next.x+next.w+(gap-gw)/2),y,w:gw,h:21};
  chartButton(ctx,galaxy,(gw>=78?(pad?'RB: ':'G: '):'')+(i18n.language==='en'?'Galaxy':'Galaxia'));
  const route={x:6,y:39,w:pad?96:85,h:18};if(scene?.course)chartButton(ctx,route,(pad?'L3: ':'V: ')+(i18n.language==='en'?'Trail ':'Ruta ')+(scene.course.show?'ON':'OFF'),scene.course.show);
  const colonies = drawColonyChart(ctx,w,h,i18n,scene,rects,sistema,elegido?.id,[
    signal, yardPin, scene?.course && route, fleetBadgeRect(w,false),
    {x:6,y:2,w:heading.length*6+5,h:14},
    skyTag && {x:w-11-skyTag.length*6,y:2,w:skyTag.length*6+6,h:14},
    {x:w-8-i18n.t("beltKey").length*6,y:38,w:i18n.t("beltKey").length*6,h:10},
    {x:lay.cx-lay.solarR-2,y:lay.cy-lay.solarR-2,w:2*lay.solarR+5,h:2*lay.solarR+5},
  ]);
  return {
    route,galaxy,colonies,
    pilotPins,
    rects,
    close,
    signal, yardPin,
    travel,
    inspect,
    prev,
    next,
    sol: { x: lay.cx, y: lay.cy, r: lay.solarR },
    lista,
  };
}

/**
 * Animacion de viaje rapido: estrellas que se alargan hacia atras y el
 * planeta de destino creciendo desde el centro.
 */
export function renderWarp(ctx, w, h, i18n, viaje, ship) {
  const u = Math.min(1, viaje.t / viaje.dur);
  ctx.fillStyle = "#04050c";
  ctx.fillRect(0, 0, w, h);

  const rng = makeRng(12345);
  for (let i = 0; i < 70; i++) {
    const x = rng() * w,
      y = rng() * h,
      v = 0.3 + rng() * 0.7;
    const largo = Math.round(2 + v * 40 * Math.sin(u * Math.PI));
    ctx.fillStyle = "rgba(200,220,255," + (0.25 + v * 0.55).toFixed(2) + ")";
    ctx.fillRect(Math.round(x - largo), Math.round(y), largo, 1);
  }

  // Garganta del RI-01. La animación es sólo óptica: la llegada ya está guardada.
  if(viaje.interstellar){for(let j=0;j<10;j++){const f=(j/10+u*1.8)%1,sz=3+f*f*Math.max(w,h)*.7;elipse(ctx,w*.5,h*.46,sz,sz*.57, j%3===0?viaje.tint:"#2d6471");}}
  // el destino aparece de lejos y crece
  if (u > 0.45) {
    const k = (u - 0.45) / 0.55;
    const r = Math.round(4 + k * k * 70);
    if(viaje.destino.kind==='estacion')hullIcon(ctx,viaje.destino,w/2,h/2,r);else drawBody(ctx, viaje.destino, w / 2, h / 2, r);
  }
  // Misma nave, piloto y cabina sellada entre cuerpos; sólo cambia el encuadre.
  if (ship) {
    const pose = ship.pose();
    NaveAlondra.draw(ctx, w * (0.25 + 0.22 * u), h * 0.64, {
      ...pose,
      time: pose.time + viaje.t,
      scale: 0.44,
      tilt: -0.035,
      rcs: 0.75,
    });
  }
  drawTextShadow(ctx, i18n.t("travelling", { name: viaje.nombre }), w / 2, 14, GOLD, 1, "center");
  // barra de progreso
  ctx.fillStyle = "rgba(126,231,239,0.25)";
  ctx.fillRect(w / 2 - 60, h - 26, 120, 3);
  ctx.fillStyle = CYAN;
  ctx.fillRect(w / 2 - 60, h - 26, Math.round(120 * u), 3);
}
