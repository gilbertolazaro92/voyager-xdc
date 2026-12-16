import { boardingView } from "./boarding_art.js";
import { drawText, makeCanvas, getAssets } from "./assets.js";
import { block as R, plate, shorten } from "./panel_ink.js";
import { L } from "./land_ink.js";
import { rigCamera, rigSlate, fighterArt, fighterArtDirect } from "./flight_rig.js";
import { contactPanel } from "./contact_art.js";
import { drawAlien, ESCORT_SCALE } from "./interceptor_art.js";
import { bolt, littleHit, reactor } from "./orbital_fx.js";
import { observeFlight } from "./flight_visual.js";
import { TRACK } from "./flight_model.js";



  /** Vista orbital y perfil lateral jugable. El casco, la cabina y la deriva son los de NaveAlondra; no una imagen cinematográfica. */









  const night = "#101c2b",
    ink = "#172c37",
    steel = "#516d77",
    pale = "#ede4cc",
    mint = "#9edccf",
    ice = "#c9f7ed",
    orange = "#eda56d";
  let sky;
  function backdrop(c, t) {
    if (!sky) {
      sky = makeCanvas(400, 210);
      const b = sky.getContext("2d");
      R(b, 0, 0, 400, 210, night);
      for (let i = 0; i < 14; i++) R(b, 0, 30 + i * 13, 400, 14, `rgb(${16 + i},${29 + i},${43 + i})`);
      // Amanecer sobre el limbo de un gigante: bandas recortadas por el círculo y paralaje en las estrellas delanteras.
      for (let y = 44; y < 210; y++) {
        const dy = y - 306,
          r = 250,
          off = Math.sqrt(Math.max(0, r * r - dy * dy));
        if (dy < -r) continue;
        const x = Math.round(377 - off),
          wid = Math.round(off * 2);
        R(b, x, y, wid, 1, y % 17 < 3 ? "#394654" : "#334351");
        R(b, x, y, Math.min(wid, 3), 1, "#6a7778");
        if (wid > 8) R(b, x + 3, y, 4, 1, "#485863");
        if (wid > 19) {
          const k = Math.sin(y * 0.09) + Math.cos(y * 0.04);
          R(b, x + 10, y, Math.max(0, Math.min(wid - 20, 10 + k * 7)), 1, "#3f505b");
        }
      }
      for (let i = 0; i < 160; i++) {
        const x = (i * 137 + 17 * i * i) % 397,
          y = (i * 83 + 13 * i * i) % 201;
        if ((x - 377) ** 2 + (y - 306) ** 2 < 250 ** 2) continue;
        R(b, x, y, i % 9 === 0 ? 2 : 1, 1, i % 6 === 0 ? "#aab8b8" : "#5b7180");
      }
    }
    c.drawImage(sky, 0, 0);
    for (let i = 0; i < 26; i++) {
      const x = (((i * 71 - t * (8 + (i % 4) * 7)) % 410) + 410) % 410;
      R(c, x, (23 + i * 67) % 197, 1 + (i % 3), 1, i % 3 ? "#586d79" : "#98b4b3");
    }
  }
  let satelliteImage = null, fortressStationImage = null, fortressCannonImage = null;
  function inlineSprite(key, cached) {
    const uri = getAssets()?.[key];
    if (uri && (!cached || cached.src !== uri)) {
      cached = new Image();
      cached.src = uri;
    }
    return cached?.complete && cached.naturalWidth ? cached : null;
  }
  function satelliteSprite() {
    satelliteImage = inlineSprite("satellite", satelliteImage);
    return satelliteImage;
  }
  function stationSprite() {
    fortressStationImage = inlineSprite("fortressStation", fortressStationImage);
    return fortressStationImage;
  }
  function cannonSprite() {
    fortressCannonImage = inlineSprite("fortressCannon", fortressCannonImage);
    return fortressCannonImage;
  }
  function drawSatellite(c, e, x, y) {
    const image = satelliteSprite();
    if (!image) {
      // Fallback instantáneo mientras el PNG inline termina de decodificarse.
      R(c, x - 17, y - 4, 10, 8, "#31515d");
      R(c, x + 7, y - 4, 10, 8, "#31515d");
      R(c, x - 16, y - 3, 8, 6, e.flash ? ice : "#6eacb0");
      R(c, x + 8, y - 3, 8, 6, e.flash ? ice : "#6eacb0");
      R(c, x - 5, y - 6, 10, 12, e.flash ? ice : "#c4b68f");
      R(c, x - 2, y - 3, 4, 6, "#f2d48d");
      return;
    }
    const w = 48, h = w * image.naturalHeight / image.naturalWidth;
    c.save();
    c.translate(x, y);
    // Giro lento con balanceo corto: da vida sin ocultar nunca los paneles gemelos.
    c.rotate(Math.sin(e.age * 0.72) * 0.11);
    c.drawImage(image, -w / 2, -h / 2, w, h);
    c.restore();
    // El núcleo amarillo late en dos pasos para conservar el acabado de píxel.
    const pulse = 0.5 + 0.5 * Math.sin(e.age * 4.6);
    c.save();
    c.globalAlpha = 0.16 + pulse * 0.34;
    R(c, x - 10, y - 8, 8, 8, "#ffca67");
    c.globalAlpha = e.flash ? 0.9 : 0.5 + pulse * 0.4;
    R(c, x - 8, y - 6, 4, 4, e.flash ? ice : "#fff09a");
    c.restore();
  }
  function fortressFoe(c, e, x, y) {
    if (e.foe === "satelite") {
      drawSatellite(c, e, x, y);
    } else if (e.mounted) {
      const image = cannonSprite();
      if (image) c.drawImage(image, Math.round(x - 24), Math.round(y - 20), 48, 40);
      else {
        R(c, x - 13, y - 5, 21, 12, e.flash ? ice : "#8e6559");
        R(c, x - 22, y - 2, 13, 5, e.flash ? ice : "#d09268");
        R(c, x - 8, y + 5, 22, 4, "#465b66");
      }
    } else {
      // Torreta fija de otras oleadas, con blindaje, casamata y cañón apuntando a la izquierda.
      R(c, x - 8, y - 8, 15, 12, e.flash ? ice : "#8e6559");
      R(c, x - 18, y - 3, 14, 5, e.flash ? ice : "#d09268");
      R(c, x - 20, y - 4, 3, 7, "#f0c184");
      R(c, x - 5, y - 11, 8, 4, "#c49a73");
      R(c, x - 12, y + 5, 21, 3, "#465b66");
      R(c, x - 3, y - 5, 3, 3, "#f7d39a");
    }
  }
  function drone(c, e, lock, live) {
    const x = Math.round(e.x),
      y = Math.round(e.y);
    if (e.foe === "satelite" || e.foe === "canon") fortressFoe(c, e, x, y);
    else drawAlien(c, x, y, ESCORT_SCALE, {
      time: e.age,
      charge: Math.max(0, 1 - e.shot / 0.55),
      hit: e.flash,
      mark: live ? e.id : null,
    });
    if (e.flash > 0) littleHit(c, x - 6, y, 1 - e.flash / 0.16);
    if (!lock) return;
    c.save();
    c.translate(x, y);
    const rx = e.foe === "satelite" ? 26 : 16,
      ry = e.foe === "satelite" ? 17 : 10;
    for (const sign of [-1, 1]) {
      R(c, -rx, sign * ry, 4, 1, mint);
      R(c, rx - 2, sign * ry, 4, 1, mint);
      R(c, -rx, sign * ry - (sign > 0 ? 2 : 0), 1, 3, mint);
      R(c, rx + 1, sign * ry - (sign > 0 ? 2 : 0), 1, 3, mint);
    }
    c.restore();
  }
  function satelliteBurst(c, p) {
    const x = Math.round(p.x), y = Math.round(p.y), t = p.t;
    c.save();
    // 0–0.18 s: fallo eléctrico en los dos paneles y la antena.
    if (t < 0.18) {
      const blink = Math.floor(t * 42) % 2 ? "#9af8ed" : "#f3d27d";
      c.globalAlpha = 1 - t / 0.24;
      L(c, x - 19, y - 7, x - 11, y - 3, blink);
      L(c, x + 11, y + 3, x + 19, y - 5, blink);
      L(c, x + 2, y - 9, x + 6, y - 14, ice);
      R(c, x - 2, y - 2, 4, 4, "#fff3b2");
    }
    // 0.12–0.36 s: el núcleo se sobrecarga y emite un anillo compacto.
    if (t >= 0.12 && t < 0.39) {
      const k = (t - 0.12) / 0.27;
      c.globalAlpha = 1 - k;
      c.beginPath();
      c.arc(x, y, 3 + k * 13, 0, Math.PI * 2);
      c.strokeStyle = k < 0.55 ? "#fff0a0" : "#79d9d3";
      c.lineWidth = 1;
      c.stroke();
      R(c, x - 2, y - 2, 4, 4, "#fff8d6");
    }
    // 0.28–0.66 s: paneles, antena y fragmentos se alejan y se apagan.
    if (t > 0.28) {
      const k = (t - 0.28) / 0.38;
      c.globalAlpha = Math.max(0, 1 - k);
      const bits = [
        [-20, -9, -26, -14, "#70d4d0"],
        [18, -7, 25, -12, "#9be7d9"],
        [-9, 5, -15, 11, "#e1b879"],
        [7, 6, 13, 13, "#f6d58d"],
        [2, -12, 5, -20, "#9be7d9"],
      ];
      for (const [sx, sy, ex, ey, color] of bits) {
        const bx = x + sx + (ex - sx) * k,
          by = y + sy + (ey - sy) * k;
        R(c, Math.round(bx), Math.round(by), k < 0.65 ? 3 : 2, 2, color);
      }
    }
    c.restore();
  }
  function info(c, w, h, s, f, a) {
    const en = s.game.i18n.language === "en",
      t = (es, eng) => (en ? eng : es);
    const fix = (txt, x, y, col = pale) => drawText(c, txt, x, y, col);
    R(c, 0, 0, w, 18, ink);
    fix(f.sim ? "SIM / 03" : "AC / 01", 6, 6, mint);
    const compact = w < 330;
    let bx = compact ? 61 : 84;
    for (const [name, val, max, col] of [
      [en ? "H" : "C", a.hull, 100, orange],
      [en ? "S" : "E", a.shield, 50, mint],
    ]) {
      fix(name, bx, 6);
      R(c, bx + 7, 6, compact ? 21 : 30, 5, steel);
      R(c, bx + 7, 6, ((compact ? 21 : 30) * val) / max, 5, col);
      bx += compact ? 33 : 43;
    }
    drawText(c, "A " + a.laser + "  B " + a.missiles, w - 6, 6, pale, 1, "right");
    f.weaponRects = [];
    if (f.phase === "fly") {
      const bw = Math.min(92, Math.floor((w - 18) / 2)),
        entries = [
          ["laser", "1 " + t("LÁSER", "LASER") + " " + a.laser],
          ["missiles", "2 " + t("MISIL", "MISSILE") + " " + a.missiles],
        ];
      f.weaponRects = entries.map(([key, label], i) => {
        const r = { key, x: 6 + i * (bw + 4), y: 21, w: bw, h: 14 };
        plate(c, r, f.weapon === key ? "#38534e" : ink, f.weapon === key ? mint : steel);
        drawText(c, label, r.x + bw / 2, r.y + 4, f.weapon === key ? ice : pale, 1, "center");
        return r;
      });
    }
    if (f.phase === "fly") {
      const text = f.down + " / " + (f.goal || TRACK.goal) + "  " + (f.sim ? t("Ecos", "Echoes") : t("Contactos", "Contacts"));
      drawText(c, text, w - 5, h - 11, ice, 1, "right");
      if (a.laser === 0 && a.missiles === 0)
        drawText(c, t("Sin munición: pausa", "Empty: pause"), w / 2, 23, orange, 1, "center");
    }
  }
  function panel(c, w, h, s, f, v) {
    const en = s.game.i18n.language === "en",
      t = (a, b) => (en ? b : a);
    const brief = f.phase === "brief",
      paused = f.phase === "hold",
      W = Math.min(300, w - 12),
      H = Math.min(106, h - 32),
      x = (w - W) >> 1,
      y = (h - H + 8) >> 1;
    const title = brief
      ? t("Simulador de vuelo", "Flight simulator")
      : paused
        ? t("Vuelo en pausa", "Flight paused")
        : f.result === "won"
          ? t("Sector despejado", "Sector clear")
          : t("Fin de la práctica", "End of exercise");
    plate(c, { x, y, w: W, h: H }, ink, steel);
    R(c, x + 3, y + 3, W - 6, 17, "#2b454b");
    drawText(c, "M-02   /   " + t("Entrenamiento", "Training"), x + 9, y + 8, mint);
    drawText(c, shorten(title, W - 18), x + 9, y + 28, pale, W > 250 ? 2 : 1);
    let a = brief
      ? t("Stick o flechas: mover", "Stick or arrows: move")
      : t("Depósitos reales intactos", "Ship reserves unchanged");
    let b = brief
      ? t("1/2 o clic: arma   Esp: disparo", "1/2 or click: weapon   Space: fire")
      : t("X: misil buscador directo", "X: direct seeker missile");
    const last = f.phase === "result" && f.result === "won" && v.reactors[v.reactors.length - 1];
    const scope = last && W >= 235 && H >= 92 ? 48 : 0;
    drawText(c, shorten(a, W - 18 - scope), x + 9, y + 49, ice);
    drawText(c, shorten(b, W - 18 - scope), x + 9, y + 61, pale);
    if (scope) {
      c.save();
      c.beginPath();
      c.rect(x + W - 54, y + 42, 46, 28);
      c.clip();
      reactor(c, x + W - 31, y + 55, v.time - last.start, 0.65, last.seed);
      c.restore();
    }
    const opts =
      brief || paused
        ? [
            [brief ? "start" : "resume", brief ? t("Volar", "Fly") : t("Seguir", "Resume")],
            ["exit", t("Salir", "Leave")],
          ]
        : [["exit", t("Volver al muelle", "Back to dock")]];
    const bw = Math.floor((W - 14) / opts.length);
    f.rects = opts.map(([key, label], i) => {
      const r = { key, x: x + 6 + i * (bw + 2), y: y + H - 25, w: bw, h: 19 };
      plate(c, r, f.focus === i ? "#38534e" : night, f.focus === i ? mint : steel);
      drawText(c, label, r.x + bw / 2, r.y + 6, pale, 1, "center");
      return r;
    });
  }
  export function flightView(c, w, h, s) {
    const f = s.air,
      a = f.stock;
    if(f.phase==='boarding'){boardingView(c,w,h,s,f,fighterArt);return;}
    c.save();
    c.scale(w / 400, h / 210);
    c.imageSmoothingEnabled = false;
    backdrop(c, f.clock + (f.phase === "morph" ? f.age : 0));
    if (f.phase === "morph") {
      const cam = rigCamera(f);
      fighterArtDirect(c, cam.x, cam.y, cam.k, f, a, cam.p, s.ship?.livery);
      c.restore();
      rigSlate(c, w, h, s, f);
      return;
    }
    if (f.boss) {
      const station = stationSprite();
      if (station) c.drawImage(station, Math.round(f.stationX), Math.round(f.stationY), 256, 96);
      else {
        R(c, Math.round(f.stationX), Math.round(f.stationY + 19), 256, 58, "#31414a");
        R(c, Math.round(f.stationX + 10), Math.round(f.stationY + 12), 236, 7, "#56646a");
        R(c, Math.round(f.stationX + 18), Math.round(f.stationY + 77), 212, 8, "#1a2a33");
      }
    }
    const landing = f.phase === "stationLanding" ? Math.min(1, f.age / 3.6) : 0,
      handoff = f.phase === "fly" ? Math.min(1, Math.max(0, f.handoff || 0) / 0.7) : 0;
    const stationOk = landing > 0 && Number.isFinite(f.stationX) && Number.isFinite(f.stationY),
      shipX = stationOk ? f.x + landing * (f.stationX + 28 - f.x) : f.x,
      shipY = stationOk ? f.y + landing * (f.stationY + 52 - f.y) : f.y,
      shipScale = 1.6 - (stationOk ? landing : 0) * .5;
    // La llamarada de entrega mantiene una silueta legible durante el primer segundo de control.
    if (handoff > 0) {
      c.save();
      c.globalAlpha = 0.28 + handoff * 0.52;
      R(c, Math.round(shipX - 40), Math.round(shipY - 3), Math.round(13 + handoff * 8), 3, "#75c7c8");
      R(c, Math.round(shipX - 33), Math.round(shipY - 1), Math.round(8 + handoff * 5), 2, ice);
      c.restore();
    }
    for (const e of f.foes) drone(c, e, a.missiles > 0 && e.id === f.lock, !f.sim);
    const v = observeFlight(f);
    for (const b of f.bolts) bolt(c, b, f.clock, v.trails.get(b));
    for (const z of v.reactors) reactor(c, z.x, z.y, v.time - z.start, 1, z.seed);
    if (!f.sim)
      for (const p of f.sparks) {
        if (p.foe === "satelite") satelliteBurst(c, p);
        if (p.metal) drawText(c, "+1 Fe  +1 Cu", Math.min(358, p.x), p.y - 15 - p.t * 12, mint, 1, "center");
      }
  if (f.flash > 0.14) {
    L(c, f.x - 22, f.y - 10, f.x - 26, f.y, mint);
    L(c, f.x - 26, f.y, f.x - 22, f.y + 9, ice);
  }
  // Dibujo directo dentro de la misma transformación 400×210 usada por proyectiles y modelo.
  fighterArtDirect(c, shipX, shipY, shipScale, f, a, f.phase === "alert" ? 0 : 1, s.ship?.livery);
  c.restore();
    info(c, w, h, s, f, a);
    if (f.saveError) contactPanel(c, w, h, s, f);
    else if (f.phase === "fly") {
      s.game.touch.render(c);
      if (!s.game.touch.enabled || s.game.controls.usingPad) drawText(c, "ESC / START", 6, h - 11, steel);
    } else if (f.phase === "stationLanding") {
      const pw = Math.min(w - 20, 224), ph = 38, px = (w - pw) / 2, py = 12;
      plate(c, { x: px, y: py, w: pw, h: ph }, ink, mint);
      drawText(c, s.game.i18n.language === "en" ? "STATION APPROACH" : "APROXIMACIÓN A ESTACIÓN", px + pw / 2, py + 9, ice, 1, "center");
      const progress = Math.min(1, f.age / 3.6);
      R(c, px + 12, py + 25, Math.round((pw - 24) * progress), 3, mint);
    } else if (f.sim) panel(c, w, h, s, f, v);
    else contactPanel(c, w, h, s, f, v);
  }

