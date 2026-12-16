/** Vectores fijos: cambiar un tono o una geometría aquí podría repintar una partida anterior. */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    {
      pilotLivery: f,
      liveryName: name,
      paintBand,
    } = m["src/game/pilot_livery.js"],
    room = "41b63e649ade7a20b3347af8";
  check(
    "Franjas · puente, EVA y dos Alondras sobre el mismo apoyo: rectángulos de nombre separados y dentro de la vista",
    () => {
      const { placePilotTags } = m["src/game/pilot_tags.js"];
      const hud = { x: 64, y: 0, w: 114, h: 26 };
      const bounds = {
        left: 0,
        right: 178,
        top: 0,
        bottom: 123,
        blocks: [hud],
      };
      for (const x of [0, 37, 88, 176])
        for (const y of [12, 35, 85]) {
          const tags = ["Mar", "Alondra · Mar", "Noa", "Alondra · Noa"].map(
            (text, i) => ({
              text,
              x: x + (i % 2 ? 3 : 0),
              y: y + (i % 2 ? 4 : 0),
              livery: f(room, "id-Mar"),
            }),
          );
          const boxes = placePilotTags(tags, (t) => 6 * t.length, bounds);
          A.equal(boxes.length, 4);
          for (let i = 0; i < 4; i++) {
            const a = boxes[i];
            A.ok(a.x >= 0 && a.x + a.w <= 178 && a.y >= 0 && a.y + 12 <= 123);
            A.ok(
              !(
                a.x < hud.x + hud.w &&
                hud.x < a.x + a.w &&
                a.y < hud.y + hud.h &&
                hud.y < a.y + 12
              ),
            );
            for (const b of boxes.slice(i + 1))
              A.ok(
                !(
                  a.x < b.x + b.w &&
                  b.x < a.x + a.w &&
                  a.y < b.y + 12 &&
                  b.y < a.y + 12
                ),
              );
          }
        }
    },
  );
  check(
    "Franjas · contrato v1 estable entre cuentas, idiomas y reinicios",
    () => {
      for (const [id, col, pattern] of [
        ["id-Mar", "#8788e6", 5],
        ["id-Iria", "#e184af", 4],
        ["éva/🚀", "#56c2d6", 2],
      ]) {
        const a = f(room, id);
        A.deepEqual([a.color, a.mark], [col, pattern]);
        A.ok(Object.isFrozen(a));
        A.equal(Reflect.set(a, "mark", 0), false);
        A.notEqual(name(a, false), name(a, true));
        A.deepEqual(f(room, id), a);
      }
    },
  );
  check(
    "Franjas · no existe librea sin expedición acordada o sin identidad válida",
    () => {
      for (const [r, id] of [
        ["", "id-Mar"],
        [null, "id-Mar"],
        ["g".repeat(24), "id-Mar"],
        [room, ""],
        [room, "A\nB"],
        [room, "a".repeat(385)],
        [room, null],
      ])
        A.equal(f(r, id), null);
      A.equal(name(null), "");
      paintBand(null, null, 0, 0);
    },
  );
  check("Franjas · mismo RGB, dos marcas: nadie cede ni repinta", () => {
    const a = f(room, "id-Mar"),
      b = f(room, "anon-4259");
    A.equal(a.color, b.color);
    A.notEqual(a.mark, b.mark);
    A.equal(name(a), "Índigo · Damero");
    A.equal(name(b, true), "Indigo · Twin bars");
    A.deepEqual(f(room, "id-Mar"), a);
    A.deepEqual(f(room, "anon-4259"), b);
  });
  check(
    "Franjas · otra expedición es independiente, aunque use el mismo nombre y la misma semilla",
    () => {
      A.equal(f(room.slice(0, -1) + "9", "id-Mar").color, "#4fc2b9");
      A.equal(f(room, "id-Mar").color, "#8788e6");
      A.notDeepEqual(f(room, "Mi Piloto"), f(room, "mi piloto"));
    },
  );
  check(
    "Franjas · a una tinta todos los motivos tienen contornos diferentes en el tamaño del indicativo",
    () => {
      const masks = new Set();
      const p = f(room, "id-Mar");
      for (let mark = 0; mark < 6; mark++) {
        const buf = Array(55).fill("-");
        const c = {
          fillRect(x, y, w, h) {
            for (let j = 0; j < h; j++)
              for (let i = 0; i < w; i++)
                buf[(y + j) * 11 + x + i] =
                  this.fillStyle === "#20303b" ? "#" : ".";
          },
        };
        paintBand(c, { ...p, mark }, 0, 0, 11, 5);
        const s = buf.join("");
        A.doesNotMatch(s, /-/);
        A.match(s, /#/);
        A.match(s, /\./);
        masks.add(s);
      }
      A.equal(masks.size, 6);
    },
  );
  check("Franjas · matriz sin red, registro ni orden de incorporación", () => {
    const ids = Array.from({ length: 1024 }, (_, i) => "tripulante-" + i),
      collect = (ls) => Object.fromEntries(ls.map((k) => [k, f(room, k)]));
    const a = collect(ids);
    A.deepEqual(a, collect(ids.reverse()));
    A.equal(new Set(Object.values(a).map((z) => z.hue)).size, 16);
    A.equal(new Set(Object.values(a).map((z) => z.mark)).size, 6);
    for (const v of Object.values(a))
      for (const k of ["color", "light", "dark"])
        A.match(v[k], /^#[0-9a-f]{6}$/);
  });
};
