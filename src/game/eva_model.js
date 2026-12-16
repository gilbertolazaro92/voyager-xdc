import { paintBand } from "./pilot_livery.js";
/* PERILUNIO · Sprite EVA-01 · JavaScript puro, sin imágenes ni dependencias.
 API: SpriteEVA.draw(ctx, x, y, pose). El origen (x,y) es el suelo entre las botas.
 pose: time (s), phase (radianes), walk / air / fly / thrust / crouch (0..1),
 direction (-1/+1), rise (-1..1), scale y rig (booleano). Véase docs/ARQUITECTURA.md.
 La misma función dibuja el astronauta del visor, las miniaturas y la ficha. */
const PI = Math.PI,
  TAU = 2 * PI,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t;
const C = {
  ink: "#202637",
  dark: "#344655",
  steel: "#576d79",
  mid: "#85969b",
  shade: "#a7b1aa",
  ivory: "#dddcc7",
  sun: "#fff3ce",
  white: "#fffbdf",
  orange: "#e1814c",
  hot: "#ffb56a",
  red: "#a74f3c",
  cyan: "#9cebd6",
};
const pixel = (c, x, y, w, h, col) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};
// Rasterización por filas: aristas de píxel entero, incluso en los miembros oblicuos.
function poly(c, pts, col) {
  c.fillStyle = col;
  let lo = 1e5,
    hi = -1e5;
  for (const p of pts) {
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  for (let y = Math.ceil(lo - 0.5); y < hi - 0.5; y++) {
    const xs = [],
      sy = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[j],
        b = pts[i];
      if (a[1] > sy !== b[1] > sy) xs.push(a[0] + ((sy - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const l = Math.ceil(xs[i] - 0.5),
        r = Math.ceil(xs[i + 1] - 0.5);
      if (r > l) c.fillRect(l, y, r - l, 1);
    }
  }
}
function line(c, x0, y0, x1, y1, col, n = 1) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0),
    sx = x0 < x1 ? 1 : -1,
    dy = -Math.abs(y1 - y0),
    sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  c.fillStyle = col;
  for (;;) {
    c.fillRect(x0, y0, n, n);
    if (x0 === x1 && y0 === y1) break;
    const e = 2 * err;
    if (e >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}
function oval(c, x, y, rx, ry, col) {
  c.fillStyle = col;
  for (let k = -Math.floor(ry); k <= ry; k++) {
    const s = Math.round(rx * Math.sqrt(Math.max(0, 1 - (k * k) / (ry * ry))));
    c.fillRect(Math.round(x) - s, Math.round(y) + k, 2 * s + 1, 1);
  }
}
// Cinemática inversa de dos eslabones: se fija el extremo y se resuelve la articulación.
function ik(a, b, l1, l2, bend) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    raw = Math.hypot(dx, dy) || 0.001,
    d = clamp(raw, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01),
    u = dx / raw,
    v = dy / raw,
    m = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - m * m));
  return [a[0] + m * u + bend * h * v, a[1] + m * v - bend * h * u];
}
function sleeve(c, a, b, w1, w2, near) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = Math.hypot(dx, dy) || 1,
    nx = dy / d,
    ny = -dx / d;
  const pt = (t, s) => [a[0] + dx * t + nx * s, a[1] + dy * t + ny * s];
  const q = (t0, t1, al, ar, bl, br, col) => poly(c, [pt(t0, al), pt(t0, ar), pt(t1, br), pt(t1, bl)], col);
  q(-0.07, 1.13, -w1, w1, -w2, w2, C.ink);
  q(0, 1, -w1 + 1, w1 - 1, -w2 + 1, w2 - 1, near ? C.shade : C.steel);
  q(0.04, 0.79, -w1 + 1, 0.5, -w2 + 0.8, 0.8, near ? C.ivory : C.mid);
  if (near) {
    q(0.1, 0.52, -w1 + 0.8, -w1 + 2, -w2 + 0.8, -w2 + 2, C.sun);
    q(0.71, 0.81, -w2 + 0.6, w2 - 0.7, -w2 + 1, w2 - 1, C.mid);
  }
  return pt;
}
function foot(p, walk, air, fly, rise, far, t) {
  const u = (((p / TAU) % 1) + 1) % 1,
    stance = 0.59,
    v = (u - stance) / (1 - stance),
    ease = (t) => t * t * (3 - 2 * t);
  // La bota permanece en contacto durante el 59 % del ciclo; sólo se eleva en el retorno.
  const x = u < stance ? mix(7.8, -7.8, u / stance) : mix(-7.8, 7.8, ease(v));
  const y = u < stance ? 0 : -5.8 * Math.sin(PI * v);
  let fx = mix(far ? 2 : -2, x, walk),
    fy = -3 + y * walk;
  fx = mix(fx, far ? -8 : 4, air);
  fy = mix(fy, (far ? -9 : -7) - Math.max(rise, 0) * (far ? 1 : 4), air);
  fx = mix(fx, (far ? -11 : -3) + 1.8 * Math.sin(t * 2 + (far ? 2 : 0)), fly);
  fy = mix(fy, (far ? -7 : -4) + Math.sin(t * 2.2 + (far ? 3 : 0)), fly);
  return [fx, fy];
}
function leg(c, hip, ankle, near) {
  const k = ik(hip, ankle, 10.3, 10.2, 1);
  sleeve(c, hip, k, 4.7, 4.1, near);
  sleeve(c, k, ankle, 3.9, 3.6, near);
  oval(c, k[0], k[1], 3.8, 3.0, near ? C.dark : C.ink);
  pixel(c, k[0] - 2, k[1] - 2, 4, 2, near ? C.mid : C.steel);
  pixel(c, k[0] + 1, k[1] - 1, 2, 2, near ? C.hot : C.red);
  if (near) {
    const tx = mix(k[0], ankle[0], 0.55),
      ty = mix(k[1], ankle[1], 0.55);
    pixel(c, tx - 2, ty, 3, 1, C.orange);
    pixel(c, tx - 2, ty - 1, 2, 1, C.hot);
  }
  const [x, y] = ankle;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  poly(
    c,
    [
      [-4, -3],
      [3, -3],
      [4, -1],
      [7, 0],
      [8, 2],
      [7, 3],
      [-4, 3],
      [-5, 1],
    ],
    C.ink,
  );
  poly(
    c,
    [
      [-3, -2],
      [2, -2],
      [3, 0],
      [6, 0],
      [7, 1],
      [-3, 1],
    ],
    near ? C.ivory : C.mid,
  );
  pixel(c, -4, 1, 11, 1, near ? C.steel : C.dark);
  pixel(c, -3, 2, 2, 1, C.mid);
  pixel(c, 3, 2, 3, 1, C.steel);
  pixel(c, -2, -3, 4, 1, near ? C.sun : C.shade);
  if (near) {
    pixel(c, 2, -1, 2, 1, C.mid);
    pixel(c, 5, 0, 2, 1, C.sun);
  }
  c.restore();
  return k;
}
function arm(c, shoulder, hand, near, livery=null) {
  const e = ik(shoulder, hand, 8.3, 8.7, -1);
  sleeve(c, shoulder, e, 4.4, 3.3, near);
  sleeve(c, e, hand, 3.4, 2.8, near);
  const ax = shoulder[0],
    ay = shoulder[1];
  oval(c, ax, ay, 4.4, 4.3, near ? C.mid : C.dark);
  poly(
    c,
    [
      [ax - 4, ay - 1],
      [ax - 2, ay - 4],
      [ax + 2, ay - 4],
      [ax + 4, ay - 2],
      [ax + 2, ay],
      [ax - 3, ay + 1],
    ],
    near ? C.ivory : C.mid,
  );
  pixel(c, ax - 3, ay + 1, 5, 2, near ? C.orange : C.red);
  if (near) pixel(c, ax - 3, ay, 3, 1, C.hot);
  if(near && livery) paintBand(c,livery,ax-4,ay-2,8,4,1);
  const [x, y] = hand;
  oval(c, x, y, 3.1, 3.5, C.ink);
  pixel(c, x - 2, y - 1, 4, 3, near ? C.steel : C.dark);
  pixel(c, x - 2, y - 2, 4, 1, near ? C.shade : C.mid);
  pixel(c, x + 1, y - 1, 2, 2, near ? C.ivory : C.mid);
  return e;
}
function pack(c, t, thrust) {
  // Toberas independientes y antena de telemetría.
  if (thrust > 0.035) {
    for (const [x, k] of [
      [-17, 0.77],
      [-12, 1],
    ]) {
      const n = (12 + 21 * thrust + 3 * Math.sin(t * 35 + x)) * k;
      poly(
        c,
        [
          [x - 2, -19],
          [x + 3, -19],
          [x + 2, -13],
          [x + 1, -12 + n * 0.63],
          [x - 1, -12 + n],
          [x - 2, -13 + n * 0.35],
          [x - 3, -15],
        ],
        "#3789b5",
      );
      poly(
        c,
        [
          [x - 2, -18],
          [x + 2, -18],
          [x + 1, -10 + n * 0.42],
          [x - 1, -10 + n * 0.64],
          [x - 2, -12],
        ],
        "#6cddd4",
      );
      poly(
        c,
        [
          [x - 1, -18],
          [x + 2, -18],
          [x + 1, -10 + n * 0.17],
          [x - 1, -10 + n * 0.25],
        ],
        "#e8ffdb",
      );
    }
  }
  pixel(c, -17, -51, 2, 16, C.ink);
  pixel(c, -17, -51, 1, 11, C.mid);
  pixel(c, -18, -53, 3, 3, C.ink);
  pixel(c, -17, -53, 2, 1, Math.sin(t * 3) > 0.5 ? C.cyan : C.orange);
  poly(
    c,
    [
      [-18, -40],
      [-15, -43],
      [-8, -43],
      [-6, -39],
      [-6, -18],
      [-10, -15],
      [-17, -15],
      [-20, -19],
      [-20, -36],
    ],
    C.ink,
  );
  poly(
    c,
    [
      [-18, -37],
      [-16, -40],
      [-11, -40],
      [-9, -37],
      [-9, -20],
      [-11, -18],
      [-17, -18],
      [-18, -20],
    ],
    C.steel,
  );
  pixel(c, -18, -36, 4, 14, C.mid);
  pixel(c, -17, -38, 6, 2, C.ivory);
  pixel(c, -19, -32, 9, 3, C.orange);
  pixel(c, -19, -32, 3, 1, C.hot);
  pixel(c, -18, -35, 3, 1, C.shade);
  pixel(c, -18, -34, 2, 1, C.ivory);
  pixel(c, -15, -39, 2, 1, C.shade);
  pixel(c, -18, -27, 7, 5, C.dark);
  pixel(c, -17, -26, 4, 1, C.mid);
  pixel(c, -17, -24, 4, 1, C.mid);
  pixel(c, -12, -35, 2, 2, C.cyan);
  pixel(c, -19, -19, 5, 3, C.dark);
  pixel(c, -14, -18, 5, 3, C.ink);
  pixel(c, -19, -17, 4, 1, C.mid);
  pixel(c, -14, -16, 4, 1, C.mid);
}
function body(c) {
  poly(
    c,
    [
      [-10, -37],
      [-5, -40],
      [5, -39],
      [10, -35],
      [11, -29],
      [9, -19],
      [6, -16],
      [-6, -16],
      [-10, -20],
      [-11, -29],
    ],
    C.ink,
  );
  poly(
    c,
    [
      [-9, -34],
      [-5, -38],
      [4, -38],
      [8, -34],
      [9, -28],
      [7, -21],
      [5, -18],
      [-5, -18],
      [-8, -21],
    ],
    C.shade,
  );
  poly(
    c,
    [
      [-7, -34],
      [-2, -38],
      [4, -36],
      [7, -33],
      [6, -24],
      [3, -21],
      [-5, -22],
    ],
    C.ivory,
  );
  pixel(c, -7, -33, 2, 9, C.sun);
  pixel(c, -2, -35, 8, 2, C.sun);
  poly(
    c,
    [
      [0, -33],
      [7, -33],
      [9, -31],
      [8, -25],
      [0, -25],
      [-1, -27],
    ],
    C.dark,
  );
  pixel(c, 1, -32, 6, 5, C.steel);
  pixel(c, 2, -31, 4, 2, "#8bcfc6");
  pixel(c, 2, -31, 2, 1, "#e0f9dc");
  pixel(c, 1, -27, 2, 1, C.hot);
  pixel(c, 5, -27, 1, 1, C.ivory);
  pixel(c, -6, -23, 13, 2, C.mid);
  pixel(c, -7, -21, 15, 3, C.dark);
  pixel(c, 0, -21, 4, 2, C.shade);
  pixel(c, 5, -22, 3, 4, C.orange);
  pixel(c, 5, -22, 3, 1, C.hot);
  // Umbilical corrugado y cierre del arnés.
  line(c, -14, -21, -11, -16, C.ink, 2);
  line(c, -11, -16, -5, -17, C.ink, 2);
  pixel(c, -13, -19, 2, 1, C.hot);
  pixel(c, -10, -16, 2, 1, C.mid);
  pixel(c, -6, -18, 3, 2, C.mid);
}
function helmet(c, t, livery) {
  // Carcasa escalonada, junta hermética y reflejo ámbar del terreno.
  poly(
    c,
    [
      [-9, -42],
      [9, -42],
      [11, -39],
      [8, -36],
      [-7, -36],
      [-10, -38],
    ],
    C.ink,
  );
  pixel(c, -6, -39, 14, 2, C.steel);
  pixel(c, 1, -38, 6, 1, C.ivory);
  poly(
    c,
    [
      [-12, -55],
      [-9, -60],
      [-4, -63],
      [5, -63],
      [11, -61],
      [15, -57],
      [17, -52],
      [17, -45],
      [13, -41],
      [7, -39],
      [-4, -39],
      [-10, -42],
      [-13, -47],
    ],
    C.ink,
  );
  poly(
    c,
    [
      [-11, -54],
      [-8, -59],
      [-3, -61],
      [5, -62],
      [10, -60],
      [14, -56],
      [15, -52],
      [15, -46],
      [12, -43],
      [6, -41],
      [-4, -41],
      [-9, -44],
      [-11, -48],
    ],
    C.ivory,
  );
  poly(
    c,
    [
      [-10, -53],
      [-8, -58],
      [-3, -61],
      [5, -61],
      [9, -59],
      [1, -59],
      [-5, -57],
      [-8, -51],
    ],
    C.sun,
  );
  poly(
    c,
    [
      [-11, -48],
      [-7, -45],
      [-1, -44],
      [12, -46],
      [13, -44],
      [7, -41],
      [-4, -41],
      [-9, -44],
    ],
    C.mid,
  );
  if(livery){
    // Desde la coronilla hasta la bisagra. La junta y el cristal que siguen tapan su borde.
    paintBand(c,livery,-8,-61,11,9,6);
    pixel(c,-10,-53,4,3,livery.color);
  }
  poly(
    c,
    [
      [-5, -55],
      [-1, -58],
      [8, -58],
      [12, -57],
      [15, -54],
      [16, -51],
      [16, -46],
      [12, -43],
      [1, -43],
      [-4, -46],
      [-6, -50],
    ],
    C.dark,
  );
  poly(
    c,
    [
      [-3, -55],
      [0, -57],
      [8, -57],
      [12, -55],
      [14, -52],
      [14, -47],
      [11, -45],
      [1, -45],
      [-3, -47],
      [-4, -51],
    ],
    "#503d3e",
  );
  poly(
    c,
    [
      [-3, -54],
      [0, -56],
      [8, -56],
      [12, -54],
      [13, -51],
      [10, -49],
      [3, -48],
      [-2, -49],
      [-4, -51],
    ],
    "#d78b54",
  );
  poly(
    c,
    [
      [-2, -54],
      [1, -56],
      [8, -56],
      [10, -55],
      [7, -53],
      [3, -52],
      [-1, -52],
      [-3, -51],
    ],
    "#ffd18a",
  );
  poly(
    c,
    [
      [4, -53],
      [8, -55],
      [11, -54],
      [11, -52],
      [7, -51],
      [3, -50],
      [0, -50],
    ],
    "#f4af66",
  );
  poly(
    c,
    [
      [-3, -50],
      [0, -50],
      [2, -48],
      [5, -49],
      [7, -48],
      [11, -50],
      [14, -50],
      [13, -47],
      [10, -45],
      [1, -45],
      [-3, -47],
    ],
    "#6e4943",
  );
  pixel(c, 0, -55, 4, 1, "#fff6cc");
  pixel(c, -2, -54, 2, 2, "#fff5d2");
  pixel(c, -2, -51, 1, 2, C.sun);
  pixel(c, 11, -48, 2, 1, "#d6a17c");
  pixel(c, 2, -45, 6, 1, "#a18470");
  // Destello especular que atraviesa la parte alta del visor durante un instante.
  const sweep = (t + 1.13) % 5.2;
  if (sweep < 0.48) {
    const gx = Math.round(-1 + 21 * sweep);
    pixel(c, gx, -54, 2, 1, "#fff0b3");
    pixel(c, gx + 1, -55, 1, 1, "#fff6cf");
  }
  pixel(c, 11, -46, 2, 1, "#9f8170");
  pixel(c, 4, -44, 5, 1, "#737574");
  // Bisagra, franja de misión y remaches.
  pixel(c, -12, -51, 5, 8, C.dark);
  pixel(c, -12, -50, 4, 5, C.mid);
  pixel(c, -12, -50, 2, 4, C.shade);
  pixel(c, -10, -48, 2, 2, C.orange);
  pixel(c, -8, -44, 3, 2, C.ivory);
  pixel(c, -7, -57, 2, 3, livery?livery.color:C.orange);
  pixel(c, -5, -59, 2, 2, livery?livery.light:C.hot);
  pixel(c, 8, -42, 3, 1, C.sun);
}
// Una sola cinemática para el dibujo y el punto de agarre de la SUA.
function joints(o) {
  const t = o.time || 0,
    p = o.phase || 0,
    walk = clamp(o.walk || 0, 0, 1),
    fly = clamp(o.fly || 0, 0, 1),
    air = clamp(o.air || 0, 0, 1),
    rise = clamp(o.rise || 0, -1, 1),
    crouch = clamp(o.crouch || 0, 0, 1);
  if(o.swim){
    // Brazada alterna y batido de piernas. La herramienta utiliza la misma mano
    // calculada que el dibujo, incluso en mitad del recobro.
    const u=o.stroke||0, wave=Math.sin(u), co=Math.cos(u),bob=-1+Math.round(1.3*co),lean=5;
    const hip=[-5,-19+bob],fh=[-1,-19+bob],sh=[1,-34+bob],backSh=[7,-34+bob];
    const f0=[-13+4*Math.sin(2*u),-8-4*Math.cos(2*u)],f1=[-10-4*Math.sin(2*u),-7+4*Math.cos(2*u)];
    const h0=[7+13*co,-34+bob-8*wave],h1=[3-13*co,-31+bob+8*wave];
    return {t,p:u,walk:0,fly:0,air:0,rise:0,crouch:0,bob,lean,hip,fh,f0,f1,sh,backSh,h0,h1};
  }
  const bob = Math.round(
    1.45 * Math.cos(2 * p + 0.4) * walk +
      0.7 * Math.sin(t * 2.6) * (1 - walk) +
      crouch * 5.2 +
      0.7 * fly * Math.sin(t * 2.1),
  );
  const lean = Math.round(1.35 * walk + 4 * fly + 1.2 * crouch),
    hip = [-1, -19 + bob],
    fh = [2, -19 + bob];
  const f0 = foot(p + PI, walk, air, fly, rise, true, t),
    f1 = foot(p, walk, air, fly, rise, false, t);
  const sh = [-3 + lean, -34 + bob],
    backSh = [4 + lean, -33 + bob];
  const hand = (isFar) => {
    let v = Math.cos(p) * (isFar ? 1 : -1) * walk,
      bx = (isFar ? 9 : 2) + 8.8 * v,
      by = -19 + bob - 3.2 * Math.max(0, v);
    bx = mix(bx, isFar ? 16 : -8, air);
    by = mix(by, -25 + bob - Math.max(0, rise) * 4, air);
    bx = mix(bx, (isFar ? 16 : 5) + 2 * Math.sin(t * 2.4), fly);
    by = mix(by, (isFar ? -27 : -22) + bob, fly);
    if (!isFar && o.tool != null) {
      const g = clamp(o.tool, 0, 1);
      return [lean + 12 + 4 * g + 0.2 * bx, -27 + bob + 6 * g + 0.14 * (by + 19 - bob)];
    }
    return [bx + lean, by];
  };
  const h0 = hand(true),
    h1 = hand(false);
  return { t, p, walk, fly, air, rise, crouch, bob, lean, hip, fh, f0, f1, sh, backSh, h0, h1 };
}
function swimPoint(gx,gy,pose){
  if(!pose.swim)return [gx,gy];
  const a=.38,c=Math.cos(a),s=Math.sin(a),dy=gy+27;
  return [gx*c-dy*s,gx*s+dy*c-27];
}
function grip(x, y, pose) {
  const [gx, gy] = swimPoint(...joints(pose).h1,pose),
    s = pose.scale || 1;
  return { x: x + gx * s * (pose.direction === -1 ? -1 : 1), y: y + gy * s };
}
// Misma cinemática que el casco: la óptica no flota al cambiar de sentido, andar o aterrizar.
function lens(x,y,pose){const {lean,bob,p,t,walk}=joints(pose),sc=pose.scale||1,dir=pose.direction===-1?-1:1;
  const [lx,ly]=swimPoint(lean+Math.round(.65*Math.sin(p)*walk)+13,bob+Math.round(.52*Math.cos(t*2.4)*(1-walk))-60,pose);return {x:x+lx*sc*dir,y:y+ly*sc};}
let miniature;
function draw(c, x, y, o = {}) {
  // A escala fraccionaria no se rasteriza cada fila dos veces: se reduce el
  // sprite ya compuesto por vecino más cercano. La esclusa y el cristal
  // conservan así el mismo píxel nítido que el astronauta en primer plano.
  if (o.scale > 0 && !Number.isInteger(o.scale)) {
    if (!miniature) {
      miniature = document.createElement("canvas");
      miniature.width = 88;
      miniature.height = 100;
    }
    const m = miniature.getContext("2d");
    m.clearRect(0, 0, 88, 100);
    draw(m, 42, 73, { ...o, scale: 1 });
    c.save();
    c.imageSmoothingEnabled = false;
    c.drawImage(
      miniature,
      Math.round(x - 42 * o.scale),
      Math.round(y - 73 * o.scale),
      Math.round(88 * o.scale),
      Math.round(100 * o.scale),
    );
    c.restore();
    return;
  }
  const { t, p, walk, fly, air, rise, crouch, bob, lean, hip, fh, f0, f1, sh, backSh, h0, h1 } = joints(o);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const s = o.scale || 1;
  c.scale((o.direction === -1 ? -1 : 1) * s, s);
  c.imageSmoothingEnabled = false;
  if(o.swim){c.translate(0,-27);c.rotate?.(.38);c.translate(0,27);}
  const k0 = leg(c, fh, f0, false),
    e0 = arm(c, backSh, h0, false);
  c.save();
  c.translate(lean, bob);
  pack(c, t, clamp(o.thrust || 0, 0, 1));
  c.restore();
  const k1 = leg(c, hip, f1, true);
  c.save();
  c.translate(lean, bob);
  body(c);
  if(o.livery)paintBand(c,o.livery,-6,-24,10,3,0);
  c.restore();
  const e1 = arm(c, sh, h1, true,o.livery);
  c.save();
  c.translate(
    lean + Math.round(0.65 * Math.sin(p) * walk),
    bob + Math.round(0.52 * Math.cos(t * 2.4) * (1 - walk)),
  );
  helmet(c, t,o.livery);
  if(o.lamp!=null){pixel(c,-7,-59,12,2,C.dark);pixel(c,-5,-59,5,1,C.steel);pixel(c,4,-64,10,7,C.ink);
    pixel(c,5,-63,6,4,C.mid);pixel(c,5,-62,4,3,C.dark);pixel(c,10,-63,3,5,C.orange);
    pixel(c,12,-62,3,4,o.lamp?C.sun:C.mid);pixel(c,14,-61,1,2,o.lamp?'#fff8d6':C.steel);}

  c.restore();
  if (o.rig) {
    const joint = (a, lit) => {
      pixel(c, a[0] - 2, a[1] - 2, 5, 5, "#183e46");
      pixel(c, a[0] - 1, a[1] - 1, 3, 3, lit ? "#d3ffe8" : "#7addce");
      pixel(c, a[0], a[1], 1, 1, "#047b80");
    };
    const chain = (pts, col, lit) => {
      for (let i = 1; i < pts.length; i++) line(c, ...pts[i - 1], ...pts[i], col);
      pts.forEach((a) => joint(a, lit));
    };
    chain([fh, k0, f0], "#579d9f", false);
    chain([backSh, e0, h0], "#579d9f", false);
    chain([hip, k1, f1], "#a0ffee", true);
    chain([hip, sh, e1, h1], "#a0ffee", true);
    chain([[lean + 1, -50 + bob], sh], "#a0ffee", true);
  }
  c.restore();
}
// Anclajes materiales, no coordenadas del mundo. Los mismos dos eslabones
// gobiernan zancada, brazada y rodillas, incluso al invertir el sentido.
function plates(o){
  const j=joints(o),s=o.scale||1,d=o.direction===-1?-1:1;
  const out=[],add=(x,y,rx,ry)=>{const [u,v]=swimPoint(x,y,o);out.push({x:u*s*d,y:v*s,rx:rx*s,ry:ry*s});};
  const k0=ik(j.fh,j.f0,10.3,10.2,1),k1=ik(j.hip,j.f1,10.3,10.2,1);
  for(const f of [j.f0,j.f1])add(f[0]+1,f[1]+.7,5.4,3.1);
  for(const [k,f] of [[k0,j.f0],[k1,j.f1]])add(mix(k[0],f[0],.54),mix(k[1],f[1],.54),3.5,4.3);
  for(const k of [k0,k1])add(k[0],k[1],3.8,3.1);
  add(j.lean-1,j.bob-19,6.8,4.6);add(j.lean,j.bob-29,7.7,6.4);
  add(j.lean-12,j.bob-36,4.4,8);add(j.sh[0],j.sh[1],4.1,3.8);
  for(const h of [j.h0,j.h1])add(h[0],h[1],3.4,3.6);
  // Collar y carcasa, no el centro del cristal ni la lámpara. Conservan el
  // cabeceo del casco; la cara sigue legible aun nadando dentro del magma.
  const hx=j.lean+Math.round(.65*Math.sin(j.p)*j.walk),hy=j.bob+Math.round(.52*Math.cos(j.t*2.4)*(1-j.walk));
  add(hx+.5,hy-38.8,6.6,2.0);add(hx-5.5,hy-58.7,4.6,3.9);
  return out;
}
export const SpriteEVA = Object.freeze({ draw, grip, lens, poly, line, oval, pixel, plates, plateCount:14 });
