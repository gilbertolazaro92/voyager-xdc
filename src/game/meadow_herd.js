/** Trípodes de junco. La vida del claro observa suelo, familia y patrullas;
 * nunca es un blanco, consume fibra ni escribe en la ranura o en FieldCombat. */
import { TILE, DIRT, GRASS } from "./world.js";
import { wrap, wrapDelta, clamp, approach, makeRng } from "./util.js";
import { meadowFloor } from "./prairie_sites.js";
import { firstWall } from "./field_combat.js";

export function hoofOffset(a, toe, phase) {
  const k = a.young ? 0.64 : 1;
  return Math.round(k * (toe + Math.sin(a.gait + phase) * 2.4 * a.walk));
}
function stance(p, a) {
  const ys = [
    [-11, 0],
    [1, 2.1],
    [12, 4.2],
  ].map(([toe, ph]) => p.surfaceAt(a.x + a.dir * hoofOffset(a, toe, ph)));
  return Math.min((ys[0] + ys[1] + ys[2]) / 3, Math.min(...ys) + (a.young ? 7 : 11));
}
// La meta, el actor y la vista se expresan sobre la misma cinta local. Nunca
// escoger el otro lado de una zanja aunque la posición final parezca firme.
function reachable(p, g, u, goal, pad) {
  let at = u,
    y = meadowFloor(p, g.site, u, pad);
  if (y === null) return u;
  const n = Math.ceil(Math.abs(goal - u) / 4);
  for (let i = 1; i <= n; i++) {
    const next = u + ((goal - u) * i) / n,
      ny = meadowFloor(p, g.site, next, pad);
    if (ny === null || Math.abs(ny - y) > TILE) break;
    at = next;
    y = ny;
  }
  return at;
}
function walk(p, g, a, goal, speed, dt) {
  const pad = a.young ? 9 : 15;
  let y = meadowFloor(p, g.site, a.u, pad);
  if (y === null) {
    // Sólo corregir un pie sobre el borde. Si desapareció el apoyo entero,
    // no teletransportar al animal a la otra orilla de la excavación.
    let found = false;
    for (const d of [2, -2, 4, -4, 6, -6]) {
      const ny = meadowFloor(p, g.site, a.u + d, pad);
      if (ny !== null) {
        a.u += d;
        y = ny;
        found = true;
        break;
      }
    }
    if (!found) {
      a.hidden = true;
      a.walk = 0;
      return 0;
    }
  }
  a.hidden = false;
  const d = clamp(goal - a.u, -speed * dt, speed * dt),
    next = reachable(p, g, a.u, a.u + d, pad),
    moved = next - a.u;
  a.u = next;
  a.x = wrap(g.site.x + next, p.width);
  a.gait += Math.abs(moved) * 0.27;
  a.walk = approach(a.walk, Math.abs(moved) > 0.009 ? 1 : 0, 11, dt);
  if (Math.abs(moved) > 0.004) a.dir = Math.sign(moved);
  return moved;
}
function grazingGround(p, g, u) {
  const x = g.site.x + u,
    y = p.surfaceAt(x),
    tile = p.tileAtPx(x, y + 0.1);
  return tile === DIRT || tile === GRASS;
}
function selectPatch(p, g, h) {
  const calf = g.herd[2],
    choices = [];
  for (let u = -39; u <= 39; u += 6) {
    if (Math.abs(u - calf.u) < 23 || !grazingGround(p, g, u) || Math.abs(reachable(p, g, calf.u, u, 9) - u) > 1)
      continue;
    // Preferir hierba que sigue allí. La cobertura de césped también sirve:
    // ni el muestreo ni el bocado modifican la recolección de EVA.
    let grass = 0;
    for (const pl of p.plants || [])
      if (pl.kind === "hierba" && !pl.talado && Math.abs(wrapDelta(g.site.x + u, pl.x, p.width)) < 22) {
        grass = 1;
        break;
      }
    const score = h.rng() * 0.68 + grass * 0.25 + Math.min(66, Math.abs(u - calf.u)) * 0.009;
    choices.push({ u, score });
  }
  choices.sort((a, b) => b.score - a.score);
  if (!choices.length) {
    h.wait = 2.5;
    h.walking = false;
    return;
  }
  h.goal = choices[0].u;
  h.walking = true;
  h.deadline = 6.5;
}
function routine(p, g, h, dt) {
  if (h.walking) {
    h.deadline -= dt;
    if (Math.abs(g.herd[2].u - h.goal) < 1.3 || h.deadline <= 0) {
      h.walking = false;
      h.goal = g.herd[2].u;
      h.wait = 3.2 + 2.7 * h.rng();
    }
  } else if ((h.wait -= dt) <= 0) selectPatch(p, g, h);
}
function visible(p, a, x, y) {
  const ay = a.y - (a.young ? 14 : 26),
    dx = wrapDelta(a.x, x, p.width);
  return firstWall(p, a.x, ay, dx, y - ay) === Infinity;
}
function seenPatrol(p, g, s) {
  let best = null,
    bestD = Infinity;
  for (const m of s.field?.robots || []) {
    if (!m.hp || m.state === "inactiva") continue;
    for (const a of g.herd) {
      if (a.hidden) continue;
      const d = Math.hypot(wrapDelta(a.x, m.x, p.width), a.y - 19 - m.y);
      if (d > 173 || d >= bestD || !visible(p, a, m.x, m.y)) continue;
      bestD = d;
      best = { x: m.x, d, id: m.id, alarmed: m.state === "aviso" || m.beam > 0 };
    }
  }
  return best;
}
function senses(p, g, h, s, e, dt) {
  const calf = g.herd[2];
  const dist = e ? Math.hypot(wrapDelta(calf.x, e.x, p.width), calf.y - 13 - e.y) : Infinity;
  const line = e && dist < 141 && visible(p, calf, e.x, e.y);
  g.close = !!line && dist < (g.close ? 72 : 54);
  const here = !!line && dist < 91,
    approaching =
      here &&
      Number.isFinite(h.oldE) &&
      Math.abs(wrapDelta(h.oldE, e.x, p.width)) > 0.18 &&
      dist < h.separation - 0.12;
  if (here && (!h.here || approaching)) h.interest = 1.15;
  else h.interest = Math.max(0, h.interest - dt);
  h.here = here;
  h.oldE = e?.x;
  h.separation = dist;
  // Un reloj propio por claro evita recorrer las galerías por cada animal en cada paso.
  if ((h.scan -= dt) <= 0) {
    h.sentinel = seenPatrol(p, g, s);
    h.scan = 0.11;
  }
  let origin = null,
    reason = null;
  const gun = (s.sia?.flash || 0) > 0,
    jet = (s.player.power || 0) > 0.04;
  if (
    e &&
    (gun || jet) &&
    g.herd.some(
      (a) =>
        !a.hidden &&
        Math.hypot(wrapDelta(a.x, e.x, p.width), a.y - 16 - e.y) < (gun ? 162 : 106) &&
        visible(p, a, e.x, e.y),
    )
  ) {
    origin = e.x;
    reason = gun ? "disparo" : "jet";
  } else if (h.sentinel && (h.sentinel.d < 101 || h.sentinel.alarmed)) {
    origin = h.sentinel.x;
    reason = "centinela";
  }
  if (reason) {
    if (h.fear <= 0) {
      h.turn = 0.34;
      h.away = -Math.sign(wrapDelta(calf.x, origin, p.width)) || 1;
    }
    h.look = wrapDelta(g.site.x, origin, p.width);
    h.fear = 2.65;
    h.reason = reason;
    h.recover = 1.1;
  } else if (h.fear > 0) h.fear = Math.max(0, h.fear - dt);
  else {
    h.recover = Math.max(0, h.recover - dt);
    h.reason = null;
  }
  h.turn = Math.max(0, h.turn - dt);
}
function muzzle(a, feed, p, dt) {
  a.jawTime = (a.jawTime ?? a.phase) + dt * (feed ? 4.8 : 1.2);
  a.feed = approach(a.feed || 0, feed ? 1 : 0, 7, dt);
  a.bite = a.feed * (0.5 + 0.5 * Math.sin(a.jawTime * 2.1));
  let head;
  if (feed) {
    const swallow = Math.max(0, Math.sin(a.jawTime * 0.48)) ** 9;
    head = 0.018 + 0.045 * a.bite + 0.22 * swallow;
  } else if (a.task === "mirar") head = 0.98;
  else if (a.task === "retirada") head = 0.79;
  else if (a.mode === "corro") head = a.young ? 0.28 : 0.63;
  else head = 0.5;
  a.lift = approach(a.lift, head, feed ? 4.8 : 7, dt);
  a.y = stance(p, a);
}
export function herdStep(p, g, w, e, s, dt) {
  const h = (g.pasture ??= {
    rng: makeRng(g.site.seed ^ 0x3219b8),
    wait: 1.75,
    goal: 0,
    walking: false,
    deadline: 0,
    scan: 0,
    interest: 0,
    fear: 0,
    turn: 0,
    recover: 0,
    here: false,
    separation: Infinity,
  });
  const calf = g.herd[2];
  senses(p, g, h, s, e, dt);
  if (w.rain && w.wet >= 0.02) g.closed = true;
  else if (!w.rain && w.wet < 0.14) g.closed = false;
  const evaSide = e ? Math.sign(wrapDelta(calf.x, e.x, p.width)) || 1 : 1;
  const fear = h.fear > 0,
    observing = h.sentinel || h.interest > 0 || h.recover > 0;
  if (!fear && !g.close && !g.closed && !observing) routine(p, g, h, dt);
  for (const a of [calf, g.herd[0], g.herd[1]]) {
    let goal = a.u,
      speed = 18,
      face = 0;
    const side = a.side,
      guard = g.close && !a.young && side === evaSide;
    a.task = "mirar";
    if (fear) {
      a.mode = h.turn > 0 ? "alerta" : "huida";
      if (h.turn > 0) face = Math.sign(h.look - a.u);
      else {
        goal = a.young ? h.away * 46 : calf.u + side * 19;
        speed = a.young ? 33 : 42;
        a.task = "retirada";
        // Esperar al rezagado en vez de abandonar a la cría o a un adulto en un borde.
        if (a.young && g.herd.some((b) => !b.young && !b.hidden && Math.abs(b.u - a.u) > 55)) goal = a.u;
      }
    } else if (guard) {
      a.mode = "resguardo";
      goal = calf.u + side * clamp(Math.abs(wrapDelta(calf.x, e.x, p.width)) * 0.5, 9, 20);
      face = evaSide;
      speed = 25;
    } else if (g.close || g.closed) {
      a.mode = g.close ? "atento" : "corro";
      goal = a.young ? (g.closed ? 0 : calf.u) : calf.u + side * 21;
      speed = 23;
      if (!g.close) a.task = "cobijo";
      if (!a.young) face = g.close ? evaSide : side;
    } else if (observing) {
      a.mode = "atento";
      face = h.sentinel ? Math.sign(wrapDelta(a.x, h.sentinel.x, p.width)) : h.interest > 0 ? evaSide : 0;
    } else {
      a.mode = "pasto";
      a.task = "andar";
      // Los adultos siguen el avance real de la cría, no un destino remoto que ella quizá no pueda alcanzar.
      goal = a.young ? (h.walking ? h.goal : calf.u) : clamp(calf.u + side * 34, -70, 70);
      speed = a.young ? 16.5 : 21;
      if (a.young && g.herd.some((b) => !b.young && !b.hidden && Math.abs(b.u - a.u) > 54)) goal = a.u;
    }
    if (a.task === "mirar" && Math.abs(goal - a.u) > 0.9 && guard) a.task = "vigilar";
    const moved = walk(p, g, a, goal, speed, dt);
    // Llegados al extremo de la retirada no seguir galopando en el sitio.
    // Se vuelven hacia el foco y mantienen a la cría en medio.
    if (fear && !h.turn && Math.abs(moved) < 0.005 && a.walk < 0.14) {
      face = Math.sign(h.look - a.u);
      a.task = "mirar";
    }
    if (face) a.dir = face;
    if (a.hidden) continue;
    const feed = a.mode === "pasto" && Math.abs(moved) < 0.03 && a.walk < 0.17 && grazingGround(p, g, a.u);
    if (feed) a.task = "comer";
    else if (a.mode === "pasto" && Math.abs(moved) < 0.03) a.task = "reposo";
    muzzle(a, feed, p, dt);
  }
}
