/** Camino de lectura sobre el registro y trazado que usa el mapa real. */
const A = require("node:assert/strict");
module.exports = ({ m, check }) => {
  const M = (n) => m["src/game/" + n + ".js"],
    { colonyCaption, arrangeColonyTags, drawColonyChart } = M("colony_chart");
  const es = new m["src/core/i18n.js"].Localizer({
    messages: M("texts").MESSAGES,
    language: "es",
    storage: null,
  });
  const en = new m["src/core/i18n.js"].Localizer({
    messages: M("texts").MESSAGES,
    language: "en",
    storage: null,
  });
  const room = "a".repeat(24),
    seed = 123456789,
    { FleetLog, FLEET_WIRE } = M("fleet_log");
  function row(i, op, by, name, body, extra = {}) {
    return {
      type: FLEET_WIRE,
      v: 1,
      room,
      seed,
      id: i.toString(16).padStart(24, "0"),
      rev: i,
      star: "G00",
      body,
      op,
      by,
      name,
      ...extra,
    };
  }
  const hab = {
    x: 250,
    y: 1560,
    seed,
    feet: [1568, 1568, 1568, 1568],
    door: 1568,
  };
  const a = row(1, "claim", "cuenta-a", "Iria", "P0", { hab }),
    b = row(2, "claim", "cuenta-b", "Mar", "P0L0", { hab }),
    c = row(3, "claim", "cuenta-c", "Noa", "P0L0", { hab }),
    p = row(4, "plate", b.by, b.name, b.body, {
      claim: b.id,
      text: "LUNA AZUL",
    }),
    rename = { ...p, id: "f".repeat(24), rev: 12, text: "ISLA NORTE" },
    v1 = row(5, "vote", b.by, b.name, b.body, {
      turn: 0,
      round: [b.id, c.id],
      pick: b.id,
    }),
    v2 = { ...v1, id: "e".repeat(24), by: c.by, name: c.name };
  const book = () => new FleetLog(room, seed);
  const cap = (l, id, star = "G00") => colonyCaption(l.site(star, id), es);
  check(
    "Rótulos · sólo la instalación funda; planeta, luna, estación, estrella y rumbo son independientes",
    () => {
      const l = book();
      A.equal(cap(l, "P0"), null);
      A.ok(l.ingest({ ...a, op: "route", id: "9".repeat(24) }));
      A.equal(cap(l, "P0"), null);
      for (const r of [p, a, b, p]) A.ok(l.ingest(r));
      A.equal(cap(l, "P0").byline, "Fundó: Iria");
      A.equal(cap(l, "P0").plate, "");
      A.equal(cap(l, "P0L0").plate, "LUNA AZUL");
      A.equal(cap(l, "P0L0").founder, "Mar");
      A.equal(cap(l, "P0", "G01"), null);
      A.equal(cap(l, "S0"), null);
      A.equal(
        colonyCaption(l.site("G00", "P0L0"), en).byline,
        "Founded by: Mar",
      );
      A.equal(
        drawColonyChart(
          null,
          320,
          170,
          es,
          { game: { crew: { active: false, fleet: { book: l } } } },
          [],
          null,
          null,
          [],
        ).length,
        0,
      );
    },
  );
  check(
    "Rótulos · el nombre nuevo reemplaza la placa vieja tras duplicados; una placa ajena no decide",
    () => {
      const l = book();
      for (const r of [
        rename,
        p,
        b,
        p,
        rename,
        { ...rename, id: "d".repeat(24), by: c.by, rev: 24, text: "OTRA" },
        a,
      ])
        A.ok(l.ingest(r));
      A.equal(cap(l, "P0L0").plate, "ISLA NORTE");
      A.equal(cap(l, "P0L0").founder, "Mar");
      const before = JSON.stringify(l.snapshot());
      for (let i = 0; i < 30; i++) cap(l, "P0L0");
      A.equal(JSON.stringify(l.snapshot()), before);
    },
  );
  check(
    "Rótulos · antecedentes incompletos y disputa nunca muestran un ganador ni una placa; unanimidad sí",
    () => {
      const l = book();
      for (const r of [v1, p, b]) A.ok(l.ingest(r));
      A.deepEqual(cap(l, "P0L0"), {
        founder: "",
        plate: "",
        byline: "En disputa",
        disputed: true,
      });
      A.ok(l.ingest(c));
      A.equal(l.site("G00", "P0L0").mode, "dispute");
      A.equal(cap(l, "P0L0").plate, "");
      A.equal(colonyCaption(l.site("G00", "P0L0"), en).byline, "Disputed");
      A.ok(l.ingest(v2));
      A.equal(cap(l, "P0L0").founder, "Mar");
      A.equal(cap(l, "P0L0").plate, "LUNA AZUL");
    },
  );
  const intersect = (a, b) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  check(
    "Rótulos · dos lunas sobre el planeta: cajas distintas, unidas al cuerpo correcto, sin perder letras cortas",
    () => {
      const k = {
        founder: "Iria",
        byline: "Fundó: Iria",
        plate: "AURORA",
        disputed: false,
        r: 5,
      };
      for (const [w, h] of [
        [320, 170],
        [417, 186],
        [480, 270],
        [320, 470],
        [520, 170],
      ]) {
        const cx = Math.round(w / 2),
          cy = Math.round(h / 2) - 7;
        const tags = [
          { ...k, id: "P0", cx: cx + 28, cy: cy + 2, r: 10 },
          { ...k, id: "P0L0", cx: cx + 32, cy: cy - 9 },
          { ...k, id: "P0L1", cx: cx + 22, cy: cy - 3 },
        ];
        const obstacles = [
          { x: 6, y: 17, w: 151, h: 21 },
          { x: w - 119, y: 38, w: 113, h: 25 },
          { x: 6, y: 39, w: 85, h: 18 },
          { x: cx - 13, y: cy - 13, w: 26, h: 26 },
          ...tags.map((t) => ({ x: t.cx - 12, y: t.cy - 12, w: 24, h: 24 })),
        ];
        const bounds = { left: 3, right: w - 3, top: 17, bottom: h - 55 };
        for (const selected of tags) {
          const boxes = arrangeColonyTags(
            tags,
            obstacles,
            bounds,
            selected.id,
            (s) => s.length * 5,
          );
          A.equal(boxes.length, 3);
          for (const [i, t] of boxes.entries()) {
            const b = t.box;
            A.ok(b);
            A.ok(t.lines.some((s) => s.includes("Iria")));
            A.ok(
              b.x >= bounds.left &&
                b.x + b.w <= bounds.right &&
                b.y >= bounds.top &&
                b.y + b.h <= bounds.bottom,
            );
            A.ok(!obstacles.some((o) => intersect(o, b)));
            A.ok(!boxes.slice(0, i).some((o) => intersect(o.box, b)));
            A.equal(t.cx, tags.find((o) => o.id === t.id).cx);
          }
        }
      }
    },
  );
  check(
    "Rótulos · en máxima densidad el seleccionado tiene prioridad; no hay dos etiquetas superpuestas ni nombres inventados",
    () => {
      const bounds = { left: 3, right: 317, top: 17, bottom: 115 },
        k = {
          founder: "Piloto de nombre extenso",
          byline: "Fundó: Piloto de nombre extenso",
          plate: "COLONIA DEL NORTE",
          r: 6,
        };
      const tags = Array.from({ length: 18 }, (_, i) => ({
        ...k,
        cx: 95 + (i % 6) * 24,
        cy: 76 + Math.floor(i / 6) * 4,
        id: "c" + i,
      }));
      for (const s of tags) {
        const p = arrangeColonyTags(
          tags,
          [{ x: 82, y: 61, w: 150, h: 36 }],
          bounds,
          s.id,
          (x) => x.length * 5,
        );
        A.ok(p.find((q) => q.id === s.id).box);
        A.equal(p.length, 18);
        A.ok(p.every((t) => t.box));
        const boxes = p.filter((t) => t.box);
        for (const [i, a] of boxes.entries())
          A.ok(!boxes.slice(i + 1).some((b) => intersect(a.box, b.box)));
      }
    },
  );
  check(
    "Rótulos · 30 sistemas reales, todos sus mundos colonizados, 360 cartas: ninguna etiqueta perdida o superpuesta",
    () => {
      const S = M("starsystem"),
        c = {
          measureText: (s) => ({ width: [...s].length * 5.6 }),
          save() {},
          restore() {},
          fillText() {},
          fillRect() {},
        };
      let worlds = 0;
      for (const [w, h] of [
        [320, 170],
        [417, 170],
        [480, 258],
        [320, 450],
      ])
        for (let z = 0; z < 30; z++) {
          const sys = S.makeSystem((Math.imul(z, 2654435761) ^ 0x154455) >>> 0),
            b = S.visitables(sys),
            lay = S.layout(sys, w, h);
          const record = {
            mode: "founded",
            owner: { name: "Piloto de apellido larguísimo" },
            label: "COLONIA DE LA LUNA",
          };
          const scene = {
            game: {
              crew: { active: {}, fleet: { book: { site: () => record } } },
            },
            starId: "G00",
            cuerpo: { id: "S0" },
            progreso: Object.fromEntries(b.map((a) => [a.id, {}])),
          };
          const controls = [
            { x: 6, y: 2, w: 70, h: 14 },
            { x: w - 100, y: 2, w: 95, h: 14 },
            { x: 6, y: 18, w: 124, h: 19 },
            { x: w - 81, y: 18, w: 75, h: 18 },
            { x: 6, y: 39, w: 85, h: 18 },
            M("colony_chart").fleetBadgeRect(w, false),
            {
              x: lay.cx - lay.solarR - 2,
              y: lay.cy - lay.solarR - 2,
              w: lay.solarR * 2 + 5,
              h: lay.solarR * 2 + 5,
            },
          ];
          for (const tm of [0, 3, 16]) {
            const rs = b.map((a) => {
              const p = S.posEnMapa(sys, a, tm, lay);
              return { id: a.id, cx: p.x, cy: p.y, r: p.r };
            });
            const id = b[z % (b.length - 1)].id;
            const qs = drawColonyChart(
              c,
              w,
              h,
              es,
              scene,
              rs,
              sys,
              id,
              controls,
            );
            worlds += qs.length;
            A.equal(qs.length, sys.bodies.length);
            for (const [i, t] of qs.entries()) {
              A.ok(t.box && t.lines.some((s) => s.length >= 2));
              A.ok(!controls.some((r) => intersect(t.box, r)));
              A.ok(!qs.slice(0, i).some((q) => intersect(t.box, q.box)));
            }
          }
        }
      A.equal(worlds, 3300);
    },
  );
};
