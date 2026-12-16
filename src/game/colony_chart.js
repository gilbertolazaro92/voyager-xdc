/** Rótulos de las colonias. Sólo una proyección del acuerdo del Atlas; no guarda ni transmite nada. */
import { liveryOf } from "./pilot_livery.js";
const FONT = "600 9px system-ui, sans-serif";
const PAPER = "#142d34",
  MINT = "#92e0c4",
  GOLD = "#ffc383",
  WHITE = "#f3f7ef";
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const contains = (b, x, y) =>
  x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
const widths = new Map();
function measure(c, s) {
  if (widths.has(s)) return widths.get(s);
  if (widths.size >= 512) widths.clear();
  const n = Math.ceil(c.measureText(s).width);
  widths.set(s, n);
  return n;
}
function fit(text, limit, width) {
  if (width(text) <= limit) return text;
  let s = "";
  for (const ch of text) {
    if (width(s + ch + "…") > limit) break;
    s += ch;
  }
  return s + "…";
}

export function fleetBadgeRect(w, galactic) {
  return { x: w - 119, y: galactic ? 20 : 38, w: 113, h: 25 };
}
export function colonyCaption(v, i18n) {
  if (v?.mode === "founded" && v.owner)
    return {
      founder: v.owner.name,
      plate: v.label || "",
      byline: i18n.t("mapFounded", { name: v.owner.name }),
      disputed: false,
    };
  if (v?.mode === "dispute" || v?.mode === "incomplete")
    return {
      founder: "",
      plate: "",
      byline: i18n.t("mapDisputed"),
      disputed: true,
    };
  return null;
}

function leader(t, b) {
  const x = clamp(t.cx, b.x + 2, b.x + b.w - 3),
    y = clamp(t.cy, b.y, b.y + b.h - 1);
  const dx = t.cx - x,
    dy = t.cy - y,
    d = Math.hypot(dx, dy),
    f = d > 0 ? Math.max(0, 1 - (t.r + 2) / d) : 0;
  return { x, y, dx: dx * f, dy: dy * f };
}
// Tres ejes separadores: dos para la caja y uno perpendicular al segmento.
function crosses(l, b) {
  const hx = b.w / 2,
    hy = b.h / 2,
    dx = l.dx / 2,
    dy = l.dy / 2;
  const x = l.x + dx - b.x - hx,
    y = l.y + dy - b.y - hy;
  return (
    Math.abs(x) <= hx + Math.abs(dx) &&
    Math.abs(y) <= hy + Math.abs(dy) &&
    Math.abs(x * dy - y * dx) <= hx * Math.abs(dy) + hy * Math.abs(dx)
  );
}

// Buscar la posición más cercana en los huecos entre obstáculos. Sólo cambia el conjunto
// de intervalos libres en los bordes de los obstáculos; no barrer el lienzo píxel a píxel.
function nearest(t, w, h, bounds, blocks) {
  const { left, right, top, bottom } = bounds;
  if (right - left < w || bottom - top < h) return null;
  const xx = Math.round(t.cx - w / 2),
    yy = Math.round(t.cy - t.r - h - 7);
  const rows = new Set([clamp(yy, top, bottom - h), top, bottom - h]);
  for (const b of blocks) {
    const above = b.y - h - 1,
      below = b.y + b.h + 1;
    if (above >= top && above <= bottom - h) rows.add(above);
    if (below >= top && below <= bottom - h) rows.add(below);
  }
  let best = null,
    cost = Infinity;
  for (const y of rows) {
    const dy = y - yy,
      vertical = dy * dy + (y + h > t.cy - t.r ? 1300 : 0);
    if (vertical >= cost) continue;
    const bs = blocks
      .filter((b) => y < b.y + b.h + 1 && b.y < y + h + 1)
      .sort((a, b) => a.x - b.x);
    let lo = left;
    function tryGap(hi) {
      if (hi - lo < w) return;
      const center = clamp(xx, lo, hi - w);
      for (const x of [center, lo, hi - w]) {
        let d = vertical + (x - xx) * (x - xx);
        if (d >= cost) continue;
        const box = { x, y, w, h },
          l = leader(t, box);
        for (const b of blocks) {
          if (b.ownerId !== t.id && crosses(l, b.ink || b)) d += 4900;
          if (b.lead && crosses(b.lead, box)) d += 4900;
          if (d >= cost) break;
        }
        if (d < cost) {
          best = box;
          cost = d;
        }
      }
    }
    for (const b of bs) {
      tryGap(Math.min(right, b.x - 1));
      lo = Math.max(lo, b.x + b.w + 1);
    }
    tryGap(right);
    if (cost === 0) break;
  }
  return best;
}

// Si la colocación libre deja huecos demasiado estrechos, aprovecharlos en filas compactas.
// La programación dinámica cuenta qué filas NO solapadas admiten más nombres. No se cambia
// una órbita ni se convierte una visita en colonia para hacer sitio en el dibujo.
function shelfSlots(blocks, bounds, w) {
  const { left, right, top, bottom } = bounds,
    h = 12,
    gap = 1;
  const rows = [],
    count = new Uint16Array(bottom + h + gap + 1),
    use = new Uint8Array(bottom + 1);
  for (let y = bottom - h; y >= top; y--) {
    const bs = blocks
      .filter((b) => y < b.y + b.h + gap && b.y < y + h + gap)
      .sort((a, b) => a.x - b.x);
    const slots = [];
    let lo = left;
    function gapBefore(hi) {
      while (lo + w <= hi) {
        slots.push({ x: lo, y, w, h });
        lo += w + gap;
      }
    }
    for (const b of bs) {
      gapBefore(Math.min(right, b.x - gap));
      lo = Math.max(lo, b.x + b.w + gap);
    }
    gapBefore(right);
    rows[y] = slots;
    const put = slots.length + count[y + h + gap];
    use[y] = slots.length > 0 && put >= count[y + 1];
    count[y] = Math.max(put, count[y + 1]);
  }
  const bag = [];
  for (let y = top; y <= bottom - h; ) {
    if (use[y]) {
      bag.push(...rows[y]);
      y += h + gap;
    } else y++;
  }
  return bag;
}
function denseShelves(partial, blocks, bounds, selected, width) {
  const active = partial.find((t) => t.id === selected && t.box);
  for (const keep of active ? [active, null] : [null]) {
    // No recortar la silueta por ahorrar una etiqueta; el hit de un rótulo siempre
    // selecciona explícitamente el astro rotulado, no el planeta vecino.
    const fixed = keep ? [...blocks, keep.box] : blocks;
    const pending = partial.filter((t) => t !== keep);
    for (const sw of [60, 49, 40, 33, 27]) {
      const slots = shelfSlots(fixed, bounds, sw);
      if (slots.length < pending.length) continue;
      const out = keep ? [keep] : [];
      for (const t of pending) {
        let best = 0,
          score = Infinity;
        for (const [i, b] of slots.entries()) {
          const l = leader(t, b);
          let v =
            l.dx * l.dx + l.dy * l.dy + (b.y + b.h > t.cy - t.r ? 1000 : 0);
          if (v < score) {
            for (const k of fixed)
              if (k.ownerId !== t.id && crosses(l, k.ink || k)) v += 1100;
          }
          if (v < score) {
            score = v;
            best = i;
          }
        }
        const [box] = slots.splice(best, 1);
        out.push({
          ...t,
          box,
          lines: [fit(t.disputed ? t.byline : t.founder, box.w - 11, width)],
        });
      }
      return out;
    }
  }
  return partial;
}

/** La selección tiene prioridad. Con saturación, intentar todos los nombres en una línea antes
 * de abreviar; nunca resolver una colisión tapando otro rótulo, un astro o el botón Viajar. */
export function arrangeColonyTags(tags, blocks, bounds, selected, width) {
  const order = [...tags].sort(
    (a, b) => Number(b.id === selected) - Number(a.id === selected),
  );
  function pack(density) {
    const placed = [],
      occupied = [...blocks];
    for (const t of order) {
      const current = t.id === selected,
        detailed = density === 0 || current;
      const cap = detailed ? 142 : density === 1 ? 78 : 40;
      const source =
        detailed && t.plate
          ? [t.plate, t.byline]
          : [detailed || t.disputed ? t.byline : t.founder];
      let lines = source.map((s) => fit(s, cap, width));
      // Un rótulo con bandera deja sitio a la marca: se pide más ancho en vez de
      // pintarla encima del nombre o fuera de la caja.
      const size = () => Math.max(18, ...lines.map(width)) + 12 + (t.extra || 0);
      let box = nearest(
        t,
        size(),
        lines.length === 2 ? 25 : 14,
        bounds,
        occupied,
      );
      if (!box && density === 2) {
        lines = [fit(t.disputed ? t.byline : t.founder, 40, width)];
        box = nearest(t, size(), 14, bounds, occupied);
      }
      if (!box && density < 2) return null;
      if (box) occupied.push({ ...box, lead: leader(t, box) });
      placed.push({ ...t, lines, box, selected: current });
    }
    return placed;
  }
  const placed = pack(0) || pack(1) || pack(2);
  return placed.some((t) => !t.box)
    ? denseShelves(placed, blocks, bounds, selected, width)
    : placed;
}

function icon(c, x, y, color, disputed) {
  c.fillStyle = color;
  if (disputed) {
    c.fillRect(x + 2, y, 2, 4);
    c.fillRect(x + 2, y + 5, 2, 1);
  } else {
    c.fillRect(x + 2, y, 3, 1);
    c.fillRect(x + 1, y + 1, 5, 1);
    c.fillRect(x, y + 2, 7, 1);
    c.fillRect(x + 1, y + 3, 2, 3);
    c.fillRect(x + 4, y + 3, 2, 3);
  }
}

/** La carta ya está dibujada; recortar las guías contra astros y controles, también por
 * donde se cruzan. El ancla óptica sale del borde del disco, no de la casilla de la luna madre. */
function guides(c, tags, keep) {
  for (const t of tags) {
    const b = t.box,
      color = t.disputed ? GOLD : MINT;
    if (!b) {
      icon(
        c,
        Math.round(t.cx) - 3,
        Math.round(t.cy - t.r) - 7,
        color,
        t.disputed,
      );
      continue;
    }
    const { x, y, dx, dy } = leader(t, b);
    const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    c.fillStyle = t.disputed ? "#a47e54" : t.selected ? "#8ed9c1" : "#639b8f";
    for (let i = 1; i <= n; i++) {
      const cx = Math.round(x + (dx * i) / n),
        cy = Math.round(y + (dy * i) / n);
      if (!keep.some((k) => k.ownerId !== t.id && contains(k, cx, cy)))
        c.fillRect(cx, cy, 1, 1);
    }
    const ex = Math.round(x + dx),
      ey = Math.round(y + dy);
    if (!keep.some((k) => k.ownerId !== t.id && contains(k, ex, ey))) {
      c.fillStyle = color;
      c.fillRect(ex, ey, 2, 2);
    }
  }
}

export function drawColonyChart(
  c,
  w,
  h,
  i18n,
  scene,
  rects,
  system,
  selected,
  controls,
) {
  const crew = scene?.game?.crew;
  if (!crew?.active || !crew.fleet?.book || scene.survey || scene.galView)
    return [];
  const tags = [];
  // 1.5.4 · La bandera de la facción marca sus bases: mismo nombre que la
  // colonia, con el color y el patrón de la bandera. No añade estado, se deduce
  // de quién fundó la base y de quién es miembro ahora.
  const flag = factionFlag(crew);
  for (const p of rects) {
    const b = system.porId[p.id];
    if (b.kind !== "planeta" && b.kind !== "luna") continue;
    const site = crew.fleet.book.site(scene.starId, p.id),
      v = colonyCaption(site, i18n);
    if (!v) continue;
    const tag = { id: p.id, cx: p.cx, cy: p.cy, r: p.r, ...v };
    if (flag && site?.owner?.by && flag.owns(site.owner.by)) {
      tag.flag = flag;
      tag.livery = flag.livery;
      tag.extra = 13;
    }
    tags.push(tag);
  }
  if (!tags.length) return [];
  const bounds = { left: 3, right: w - 3, top: 2, bottom: h - 55 };
  const blocks = controls.filter(Boolean).slice(),
    protectedInk = [...blocks];
  for (const p of rects) {
    const ring = system.porId[p.id].rings,
      rr = Math.max(12, p.r + 5),
      rx = Math.max(rr, ring ? 2 * p.r : 0);
    const ink = {
      x: Math.floor(p.cx - p.r),
      y: Math.floor(p.cy - p.r),
      w: p.r * 2 + 1,
      h: p.r * 2 + 1,
      ownerId: p.id,
    };
    blocks.push({
      ownerId: p.id,
      ink,
      x: Math.floor(p.cx - rx) - 1,
      y: Math.floor(p.cy - rr) - 2,
      w: rx * 2 + 3,
      h: rr * 2 + 4,
    });
    // El indicador personal y la baliza de Selene pueden estar fuera del disco.
    if (
      p.id === system.seleneId ||
      scene.game.crew.fleet.mark?.body === p.id ||
      scene.progreso?.[p.id] ||
      p.id === scene.cuerpo?.id
    ) {
      blocks.push({
        ownerId: p.id,
        x: Math.floor(p.cx - p.r - 9),
        y: Math.floor(p.cy - p.r - 10),
        w: 2 * p.r + 19,
        h: 11,
      });
    }
    protectedInk.push(ink);
  }
  c.save();
  c.font = FONT;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.direction = "ltr";
  // El gallardete va pegado al astro, no al rótulo: si el rótulo se aparta para
  // no tapar nada, la bandera se queda donde está la base.
  const placed = arrangeColonyTags(tags, blocks, bounds, selected, (s) =>
    measure(c, s),
  );
  guides(c, placed, protectedInk);
  for (const t of placed) {
    if (!t.box) continue;
    const { x, y, w: tw, h: th } = t.box,
      color = t.disputed ? GOLD : MINT;
    c.fillStyle = t.disputed ? "#352921" : PAPER;
    c.fillRect(x, y, tw, th);
    c.fillStyle = t.selected ? color : t.disputed ? "#8a6441" : "#486e68";
    c.fillRect(x, y, tw, 1);
    c.fillRect(x, y + 1, 1, th - 1);
    // Con bandera, el gallardete va **al final** del rótulo, donde el nombre no
    // llega: al principio taparía la primera letra.
    if (t.flag) flagMark(c, x + tw - 11, y + 2, t.flag);
    else icon(c, x + 3, y + 4, color, t.disputed);
    c.fillStyle = t.lines.length === 2 ? (t.flag ? t.flag.livery.light : color) : WHITE;
    c.fillText(t.lines[0], x + 11, y + 7);
    if (t.lines.length === 2) {
      c.fillStyle = WHITE;
      c.fillText(t.lines[1], x + 4, y + 18);
    }
  }
  c.restore();
  return placed;
}

/** La bandera de mi facción, si la hay, y quién está dentro ahora mismo. */
export function factionFlag(crew) {
  const port = crew?.factions,
    st = port?.state?.();
  if (!st?.me || !st.formed) return null;
  const who = new Set(st.members.map((m) => m.by));
  return {
    fid: st.fid,
    name: st.name,
    hue: st.hue,
    mark: st.mark,
    livery: port.livery?.() || liveryOf(st.hue, st.mark, st.fid),
    owns: (by) => who.has(by),
  };
}

/**
 * Marca de la base de facción: un gallardete diminuto con el color de la bandera
 * y su patrón, del tamaño de una uña. En la carta no cabe un rótulo más: lo que
 * tiene que reconocerse de un vistazo es de quién es la base.
 */
function flagMark(c, x, y, flag) {
  const l = flag.livery;
  c.fillStyle = "#0c1b21";
  c.fillRect(x - 1, y - 1, 9, 9);
  c.fillStyle = l ? l.color : MINT;
  c.fillRect(x, y, 7, 7);
  if (!l) return;
  c.fillStyle = l.dark;
  const m = flag.mark % 6;
  if (m === 0) c.fillRect(x, y + 3, 7, 1);
  else if (m === 1) c.fillRect(x + 3, y, 1, 7);
  else if (m === 2) {
    c.fillRect(x, y, 3, 3);
    c.fillRect(x + 4, y + 4, 3, 3);
  } else if (m === 3) {
    c.fillRect(x + 4, y, 3, 3);
    c.fillRect(x, y + 4, 3, 3);
  } else if (m === 4) {
    c.fillRect(x, y + 2, 7, 1);
    c.fillRect(x, y + 5, 7, 1);
  } else {
    c.fillRect(x + 2, y, 1, 7);
    c.fillRect(x + 5, y, 1, 7);
  }
  c.fillStyle = l.light;
  c.fillRect(x, y, 7, 1);
}
