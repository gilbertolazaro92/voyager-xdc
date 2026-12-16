/** Inventario de la roca ANTES de jugar. No talla cámaras ni vuelve a consultar la semilla
 * sobre una excavación. El agua sólo se escribe al estrenar el cuerpo; las señales del nivel
 * antiguo se guardan aparte, incluso si ya no queda agua debajo. Coordenadas en bloques. */
import { TILE, BEDROCK, ICE, SANDSTONE, STONE } from "./world.js";
import { WaterFlow, WATER_FULL } from "./water_flow.js";
import { wrap, wrapDelta, hash2 } from "./util.js";
const T = TILE,
  temperate = (b) => b === "TEMPLATE" || b === "PRAIRIE";
const kinds = ["tooth", "spire", "pillar", "fold", "drip", "roots", "bubbles", "tube", "fossil", "staff"];
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const stone = (t) => t > 0 && t < BEDROCK;
const dx = (p, x, y) => wrapDelta(x, y, p.widthTiles);
function clearances(s) {
  const p = s.planet,
    w = p.widthTiles,
    cut = new Int16Array(w);
  // Una puerta o el pozo del D-12 se protege en toda su vertical. Se incluyen sus cofres
  // (están en el interior), los cables, el pie de la rampa real y los campos de misión.
  function keep(px, r) {
    if (!Number.isFinite(px)) return;
    const c = Math.floor(px / T);
    for (let j = -r; j <= r; j++) cut[wrap(c + j, w)] = 1;
  }
  keep(p.spawnX, 4);
  keep(s.ship.x, 8);
  keep(s.ship.doorFoot, 3);
  for (const q of s.ruins || []) {
    keep(q.x, 6);
    keep(q.doorX, 3);
    keep(q.clueX, 3);
  }
  keep(s.hab?.x, 7);
  keep(s.post?.base, 6);
  keep(s.site?.x, 7);
  if (s.site) keep(s.site.habX + 92, 8);
  for (const q of [...(s.veins || []), ...(s.heatVeins || [])]) keep(q.x, 2);
  for (const g of s.fauna?.groups || []) keep(g.site.x, 5);
  for (const r of s.field?.robots || []) if (r.zone === "surface") keep(r.base, 2);
  if (p.beacon) keep(p.beacon.x + (p.beacon.lead * T) / 2, Math.ceil(Math.abs(p.beacon.lead) / 2) + 3);
  return cut;
}
function makePlan(s) {
  const p = s.planet,
    w = p.widthTiles,
    h = p.heightTiles,
    cut = clearances(s),
    green = p.type === "garden",
    form = [],
    beds = [],
    limits = [],
    cols = Array.from({ length: w }, () => []),
    all = [],
    roll = (x, y, k) => hash2(x, y, p.seed ^ k),
    foot = s.ship.doorFoot / T,
    ground = (x) => p.crustY[wrap(x, w)] / T,
    id = (x, y) => y * w + wrap(x, w),
    by = (x, y) => cols[wrap(x, w)].find((r) => r.a <= y && y < r.b);
  // Una boca sólo es elegible si conserva techo y suelo originales. No hay una segunda pasada
  // si el jugador baja el perfil con la broca. No se escriben chunks ni se escanea nada al dibujar.
  for (let x = 0; x < w; x++) {
    if (cut[x]) continue;
    for (let y = ground(x) + 4; y < h - 3; ) {
      if (p.tiles[y * w + x]) {
        y++;
        continue;
      }
      const a = y;
      while (y < h - 2 && !p.tiles[y * w + x]) y++;
      if (y - a < 2 || !stone(p.tileAt(x, a - 1)) || !stone(p.tileAt(x, y))) continue;
      const r = { x, a, b: y };
      cols[x].push(r);
      all.push(r);
    }
  }
  const score = (r, k) =>
    roll(r.x, r.a, k) * 18 + 0.16 * (r.a - ground(r.x)) + 0.034 * Math.abs(dx(p, foot, r.x));
  const humid = (r) => green && temperate(p.biomeMap[r.x]);
  function save(kind, r) {
    const q = { k: kind, x: r.x, a: r.a, b: r.b, v: Math.floor(roll(r.x, r.a, 4283) * 240) };
    form.push(q);
    return q;
  }
  // Una cubeta es una fila abierta entre dos labios de piedra y un suelo continuo por debajo.
  // Las caras laterales de CADA escalón se comprueban, no sólo las esquinas del perfil superior.
  const pools = [];
  if (green)
    for (const left of all) {
      if (!humid(left)) continue;
      const x = left.x;
      for (let y = left.b - 1; y >= Math.max(left.a + 1, left.b - 3); y--) {
        if (!stone(p.tileAt(x - 1, y))) continue;
        let j = 0,
          max = 0,
          ok = true;
        const runs = [];
        for (; j <= 13 && !p.tileAt(x + j, y); j++) {
          const r = by(x + j, y);
          if (!r || !humid(r) || r.b - y > 3 || p.water?.at(id(x + j, y))) {
            ok = false;
            break;
          }
          for (let z = y; z < r.b && ok; z++)
            for (const d of [-1, 1]) {
              const col = wrap(x + j + d, w),
                v = p.tileAt(col, z);
              if (cut[col] || v >= BEDROCK || (!v && (p.tileAt(col, y) || !by(col, z) || by(col, z).a > y))) {
                ok = false;
                break;
              }
            }
          if (!ok) break;
          max = Math.max(max, y - r.a);
          runs.push(r);
        }
        if (ok && j >= 2 && j <= 13 && max >= 2 && stone(p.tileAt(x + j, y))) {
          const q = { x, y, n: j, runs };
          q.rank =
            roll(x, y, 231) * 12 +
            Math.abs(dx(p, foot, x + j / 2)) * 0.095 +
            0.52 * (y - ground(x)) -
            0.35 * j +
            0.9 * Math.max(0, max - 12);
          pools.push(q);
        }
      }
    }
  pools.sort((u, v) => u.rank - v.rank || u.x - v.x || u.y - v.y);
  // Usar ÚNICAMENTE escalones ya existentes. Al otro lado del labio ha de haber una caída
  // libre hasta la poza inferior. Hay también balcones con un fondo de un bloque en el borde.
  const pairs = [],
    at = new Map();
  for (const q of pools)
    for (const r of q.runs) {
      let a = at.get(r.x);
      if (!a) at.set(r.x, (a = []));
      a.push(q);
    }
  for (const u of pools)
    for (const d of [-1, 1]) {
      const i = d < 0 ? 0 : u.n - 1,
        edge = u.runs[i];
      for (const bottom of [false, true]) {
        const gx = bottom ? edge.x : wrap(edge.x + d, w),
          gy = bottom ? edge.b : u.y,
          fall = bottom ? gx : wrap(gx + d, w),
          first = bottom ? gy + 1 : gy;
        if (!stone(p.tileAt(gx, gy)) || cut[gx] || (!bottom && (p.tileAt(gx, gy - 1) || p.tileAt(fall, gy))))
          continue;
        for (const l of at.get(fall) || []) {
          if (l.y < gy + 1 || l.y > gy + 9 || (!bottom && l.runs[wrap(fall - l.x, w)].a > gy)) continue;
          let ok = true;
          for (let y = first; y <= l.y; y++) if (p.tileAt(fall, y)) ok = false;
          if (ok) pairs.push({ u, l, gx, gy, score: u.rank + l.rank * 0.45 + (bottom ? 4 : 0) });
        }
      }
    }
  // Una cornisa ancha que desciende a una cubeta real puede haber precipitado UN diente
  // de calcita sobre su último escalón. Jamás se rellena un paso, una sima o toda una terraza.
  // Deben quedar cuatro bloques libres sobre el diente y una salida descendente al agua inferior.
  if (!pairs.length)
    for (const l of pools)
      for (const d of [-1, 1]) {
        const receiver = d > 0 ? l.x : wrap(l.x + l.n - 1, w),
          lip = wrap(receiver - d, w);
        for (let setback = 0; setback <= 3; setback++) {
          const gx = wrap(lip - d * setback, w);
          for (let gy = l.y - 1; gy >= l.y - 4; gy--) {
            const g = by(gx, gy);
            if (!g || !humid(g) || g.b !== gy + 1 || gy - g.a < 4) continue;
            let path = true,
              last = g.b;
            for (let i = 1; i <= setback + 1; i++) {
              const z = by(gx + d * i, gy);
              if (!z || !humid(z) || z.b < last || z.a > gy - 2) {
                path = false;
                break;
              }
              last = z.b;
            }
            if (!path) continue;
            const rr = [];
            let ok = true;
            for (let i = 1; i <= 14; i++) {
              const x = wrap(gx - i * d, w),
                t = p.tileAt(x, gy);
              if (t) {
                if (!stone(t) || cut[x]) ok = false;
                break;
              }
              const r = by(x, gy);
              if (!r || !humid(r) || gy - r.a < 2 || r.b - gy > 3 || p.water?.at(id(x, gy))) {
                ok = false;
                break;
              }
              for (let z = gy; z < r.b; z++)
                for (const j of [-1, 1]) {
                  const nx = wrap(x + j, w),
                    wall = p.tileAt(nx, z);
                  if (cut[nx] || wall >= BEDROCK || (!wall && p.tileAt(nx, gy))) {
                    ok = false;
                    break;
                  }
                }
              if (!ok) break;
              rr.push(r);
            }
            if (!ok || rr.length < 2 || rr.length > 13) continue;
            if (d > 0) rr.reverse();
            const u = { x: rr[0].x, y: gy, n: rr.length, runs: rr };
            pairs.push({
              u,
              l,
              gx,
              gy,
              built: true,
              score: l.rank + setback * 2 - Math.min(6, rr.length) * 0.4,
            });
          }
        }
      }
  const installed = [];
  function install(q) {
    const f = p.water || (p.water = new WaterFlow(p));
    for (const r of q.runs) for (let z = q.y; z < r.b; z++) f.put(id(r.x, z), z === q.y ? 11 : WATER_FULL);
    beds.push({ x: q.x, y: q.y, n: q.n });
    installed.push(q);
    const mid = q.runs
      .filter((r) => q.y - r.a >= 2)
      .sort(
        (a, b) => Math.abs(dx(p, a.x, q.x + (q.n - 1) / 2)) - Math.abs(dx(p, b.x, q.x + (q.n - 1) / 2)),
      )[0];
    save("drip", mid);
  }
  if (pairs.length) {
    const t = pairs.sort((a, b) => a.score - b.score)[0];
    if (t.built) {
      const rim = by(t.gx, t.gy);
      p.setTile(t.gx, t.gy, STONE);
      rim.b--;
    }
    install(t.u);
    install(t.l);
    limits.push({ x: t.gx, y: t.gy, built: !!t.built });
  }
  const quota = Math.min(4, 1 + Math.ceil(w / 220));
  for (const q of pools) {
    if (installed.length >= quota) break;
    if (installed.some((a) => Math.abs(dx(p, q.x + q.n / 2, a.x + a.n / 2)) < (q.n + a.n) / 2 + 14)) continue;
    install(q);
  }
  // Formaciones cohesivas alrededor de algunas orillas; otras cámaras quedan deliberadamente desnudas.
  const used = (r, rad, kind) =>
    limits.some((g) => g.x === r.x && g.y === r.b) ||
    form.some(
      (f) =>
        !(kind === "fold" && f.k === "staff" && r.b - r.a >= 5) &&
        Math.abs(dx(p, f.x, r.x)) <= rad &&
        Math.min(r.b, f.b) > Math.max(r.a, f.a),
    );
  const nearBed = (r, reach) =>
    installed.some((q) => {
      const delta = dx(p, q.x + (q.n - 1) / 2, r.x);
      if (Math.abs(delta) > q.n / 2 + reach || r.a > q.y || r.b < q.y - 3) return false;
      // No llamar «húmeda» a la galería contigua si hay una pared de por medio.
      let other = q.runs[Math.max(0, Math.min(q.n - 1, Math.round(delta + (q.n - 1) / 2)))],
        step = Math.sign(dx(p, other.x, r.x));
      for (let n = 0; n < reach + 1 && other.x !== r.x; n++) {
        const next = cols[wrap(other.x + step, w)].find(
          (t) => Math.min(t.b, other.b) - Math.max(t.a, other.a) >= 2,
        );
        if (!next) return false;
        other = next;
      }
      return other === r;
    });
  function select(kind, n, pred, spacing = 9) {
    const list = all
      .filter(pred)
      .map((r) => [score(r, kinds.indexOf(kind) + 940), r])
      .sort((a, b) => a[0] - b[0]);
    let added = 0;
    for (const [, r] of list) {
      if (added >= n) break;
      if (used(r, 1, kind) || form.some((f) => f.k === kind && Math.abs(dx(p, f.x, r.x)) < spacing)) continue;
      const q = save(kind, r);
      if (kind === "roots") q.depth = r.a - ground(r.x);
      if (kind === "fold") {
        for (const d of [1, -1]) {
          const z = cols[wrap(r.x + d, w)].find((t) => Math.abs(t.a - r.a) === 1 && t.b > r.a + 2);
          if (z) {
            q.d = d;
            q.step = z.a - r.a;
            break;
          }
        }
      }
      added++;
    }
  }
  const groups = Math.min(5, 1 + Math.floor(w / 110));
  if (green) {
    if (installed.length && roll(2, 7, 465) < 0.28)
      select(
        "staff",
        1,
        (r) =>
          humid(r) &&
          r.b - r.a >= 3 &&
          installed.some((q) => {
            if (r.b > q.y || q.y - r.b > 2) return false;
            return (
              !limits.some((g) => g.x === r.x) &&
              Math.abs(dx(p, q.x + (q.n - 1) / 2, r.x)) <= (q.n - 1) / 2 + 3 &&
              nearBed(r, 4)
            );
          }),
      );
    select(
      "fold",
      groups,
      (r) =>
        humid(r) &&
        r.b - r.a >= 5 &&
        nearBed(r, 6) &&
        [1, -1].some((d) => cols[wrap(r.x + d, w)].some((z) => Math.abs(z.a - r.a) === 1 && z.b > r.a + 2)),
    );
    select(
      "pillar",
      Math.max(1, groups - 2),
      (r) => humid(r) && r.b - r.a >= 4 && r.b - r.a <= 12 && nearBed(r, 7),
      16,
    );
    select("spire", groups + 1, (r) => humid(r) && r.b - r.a >= 3 && nearBed(r, 6), 6);
    select(
      "tooth",
      groups + 1,
      (r) => humid(r) && r.b - r.a >= 3 && (nearBed(r, 7) || roll(r.x, r.a, 848) < 0.05),
      8,
    );
    select("roots", groups + 1, (r) => humid(r) && r.a - ground(r.x) <= 8 && r.b - r.a >= 2, 12);
    if (roll(9, 2, 725) < 0.24) select("fossil", 1, (r) => p.tileAt(r.x, r.b) === SANDSTONE);
  }
  if (p.type === "frozen") select("bubbles", groups * 2, (r) => p.tileAt(r.x, r.b) === ICE, 8);
  if (p.type === "scorched")
    select(
      "tube",
      groups,
      (r) => r.b - r.a >= 3 && cols[wrap(r.x + 1, w)].some((z) => z.b === r.b && z.b - z.a >= 3),
      14,
    );
  return form.length || beds.length
    ? { v: 1, seed: p.seed, w, h, beds, forms: form, lips: limits, t: 0 }
    : null;
}
export function grottoRecord(g) {
  if (!g) return null;
  return {
    v: 1,
    seed: g.seed,
    w: g.w,
    h: g.h,
    t: g.t,
    beds: g.beds.map((q) => ({ ...q })),
    forms: g.forms.map((q) => ({ ...q })),
    lips: g.lips.map((q) => ({ ...q })),
  };
}
function read(p, g) {
  const w = p.widthTiles,
    h = p.heightTiles,
    xy = (q) => q && int(q.x, 0, w - 1),
    deep = (x, y) => y >= p.crustY[x] / T + 4 && y < h - 2;
  if (
    !g ||
    g.v !== 1 ||
    g.seed !== p.seed ||
    g.w !== w ||
    g.h !== h ||
    !int(g.t, 0, 1439) ||
    !Array.isArray(g.beds) ||
    g.beds.length > 4 ||
    !Array.isArray(g.lips) ||
    g.lips.length > 1 ||
    !Array.isArray(g.forms) ||
    g.forms.length > 48
  )
    return null;
  if (
    !g.forms.every(
      (q) =>
        xy(q) &&
        kinds.includes(q.k) &&
        int(q.a, 0, h - 4) &&
        deep(q.x, q.a) &&
        int(q.b, q.a + 2, h - 2) &&
        int(q.v, 0, 239) &&
        (q.k !== "roots" || int(q.depth, 4, 8)) &&
        (q.k !== "fold" || ((q.d === 1 || q.d === -1) && (q.step === 1 || q.step === -1))),
    ) ||
    !g.beds.every((q) => xy(q) && int(q.y, 0, h - 3) && deep(q.x, q.y) && int(q.n, 2, 13)) ||
    !g.lips.every((q) => xy(q) && int(q.y, 0, h - 3) && deep(q.x, q.y) && typeof q.built === "boolean")
  )
    return null;
  return grottoRecord(g); // Jamás llamar install al leer, ni siquiera si la capa de agua falta.
}
export function visitGrotto(s, own, resuming) {
  if (own || resuming || s.planet.rotos.size) return own?.grotto ? read(s.planet, own.grotto) : null;
  return ["garden", "frozen", "scorched"].includes(s.cuerpo.type) ? makePlan(s) : null;
}

// Antes de las roturas y ANTES de leer WaterFlow: así la broca puede volver a quitar el labio
// que originalmente era aire. No se recalcula el mapa ni se escribe líquido en la restauración.
export function restoreGrottoRim(p, own) {
  if (!own?.grotto?.lips?.[0]?.built) return;
  const g = read(p, own.grotto),
    q = g?.lips[0],
    u = g?.beds[0];
  if (
    !q ||
    !u ||
    q.y !== u.y ||
    (q.x !== wrap(u.x - 1, g.w) && q.x !== wrap(u.x + u.n, g.w)) ||
    p.tileAt(q.x, q.y) ||
    !stone(p.tileAt(q.x, q.y + 1))
  )
    return;
  p.setTile(q.x, q.y, STONE);
}
