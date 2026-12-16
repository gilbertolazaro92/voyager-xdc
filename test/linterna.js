/** Contratos sobre la lógica del XDC que se envía, no otra implementación de luz. */
module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    M = (k) => m["src/game/" + k + ".js"];
  const { lampArea, wallRange, catchesLight } = M("headlamp"),
    { Planet, TILE: T } = M("world"),
    { wrap } = M("util");
  const p = new Planet({ seed: 82 }),
    e = { x: 0, y: 0, h: 32 },
    s = { hora: 12, planet: p, player: e, ship: { free: true } };
  check(
    "Linterna: fuera al aire libre de día; reconoce una cueva natural en ambos lados de la costura",
    () => {
      let found = false;
      for (let tx = 0; tx < p.widthTiles && !found; tx++) {
        e.x = (tx + 0.5) * T;
        e.y = p.surfaceAt(e.x);
        A.equal(lampArea(s), "");
        for (let j = p.heightMap[tx] + 5; j < p.heightTiles - 5; j++) {
          if (p.tileAt(tx, j) || p.tileAt(tx, j - 1) || !p.tileAt(tx, j + 1)) continue;
          e.y = (j + 1) * T;
          A.equal(lampArea(s), "cave");
          e.x -= p.width;
          A.equal(lampArea(s), "cave");
          e.x += 2 * p.width;
          A.equal(lampArea(s), "cave");
          found = true;
          break;
        }
      }
      A.ok(found);
      A.equal(p.rotos.size, 0);
    },
  );
  check(
    "Linterna: el haz se dibuja en superficie de baja luminosidad aunque no sea noche",
    () => {
      const { caveLight } = M("headlamp_art"),
        surfacePlayer = {
          x: (2.5) * T,
          y: p.surfaceAt(2.5 * T),
          h: 32,
          facing: 1,
          pose: () => ({}),
          screenX: () => 2.5 * T,
        },
        surface = {
          hora: 12,
          view: { daylight: 0.5 },
          planet: p,
          player: surfacePlayer,
          ship: { free: true },
          lampOn: true,
          ruins: [],
        };
      A.equal(lampArea(surface), "lowLightSurface");
      let beams = 0;
      const noop = () => {};
      const ctx = {
        globalCompositeOperation: "source-over",
        save: noop,
        restore: noop,
        translate: noop,
        scale: noop,
        beginPath: noop,
        moveTo: noop,
        lineTo: noop,
        closePath: noop,
        clip: noop,
        fillRect: noop,
        drawImage: () => beams++,
        createRadialGradient: () => ({ addColorStop: noop }),
      };
      caveLight(ctx, surface, 0, 0);
      A.ok(beams > 0, "el haz exterior debe llegar al lienzo");
    },
  );
  check(
    "Linterna: el techo original no baja con un pozo abierto por EVA; sin faro en viaje, cabina, N-01, astillero ni maniobra",
    () => {
      const tx = 4;
      e.x = (tx + 0.5) * T;
      const top = p.heightMap[tx];
      for (let i = 0; i < 4; i++) p.mine(tx, top + i);
      A.equal(p.crustY[tx], top * T);
      e.y = (top + 4) * T;
      A.ok(p.surfaceAt(e.x) >= e.y);
      A.equal(lampArea(s), "cave");
      A.equal(lampArea({ ...s, ship: { free: false } }), "");
      A.equal(lampArea({ ...s, viaje: {} }), "");
      A.equal(lampArea({ ...s, yard: {} }), "");
      for (const room of ["lock", "bunk"]) A.equal(lampArea({ ...s, inside: { room } }), "");
      for (const room of ["lab", "dome"]) A.equal(lampArea({ ...s, inside: { room, site: "L" } }), room);
      for (const room of ["collar", "loom", "spool"])
        A.equal(lampArea({ ...s, inside: { room, orbital: "N" } }), room);
      A.equal(lampArea({ ...s, inside: { room: "collar", orbital: "N", moor: {} } }), "");
    },
  );
  check(
    "Óptica: pared, vértice, cara posterior y envoltura; perforar destapa el reflejo sin actualizar una caché",
    () => {
      const tiles = new Set(["3,1", "1,2", "0,4"]);
      const world = { tileAt: (i, j) => +tiles.has(wrap(i, 8) + "," + j) };
      const o = { x: 24, y: 24 };
      A.equal(wallRange(world, o.x, o.y, 1, 0, 150), 24);
      A.equal(wallRange(world, 50, 23, 1, 0, 90), 0);
      A.equal(wallRange(world, 120, 72, 1, 0, 120), 8);
      A.equal(wallRange(world, 8, 72, -1, 0, 120), 0);
      const k = Math.SQRT1_2;
      A.ok(Math.abs(wallRange(world, 24, 24, k, k, 90) - 8 / k) < 1e-6);
      A.equal(catchesLight(world, o, 1, 69, 26), 0);
      tiles.delete("3,1");
      A.ok(catchesLight(world, o, 1, 69, 26) > 0.1);
      A.equal(catchesLight(world, o, -1, 69, 26), 0);
      A.equal(catchesLight(world, o, 1, 69, 134), 0);
      A.equal(catchesLight(null, o, 1, 200, 27), 0);
      A.ok(catchesLight(null, o, -1, -35, 33) > 0);
    },
  );
  check(
    "La lente sigue el casco, no la punta de la herramienta; la luz no modifica las marcas de custodia ni el estado de la sala",
    () => {
      const { SpriteEVA: E } = M("eva_model"),
        z = { walk: 0.75, phase: 2.4, time: 3.1, crouch: 0.4, scale: 0.74, direction: 1 };
      const a = E.lens(8, 64, z),
        b = E.lens(8, 64, { ...z, direction: -1, tool: 1 });
      A.ok(Math.abs(a.x + b.x - 16) < 1e-9);
      A.equal(a.y, b.y);
      const H = M("habitat"),
        W = M("watch_room"),
        s = game.play;
      game.state.seed = 82;
      const pass = (on) => {
        game.startGame();
        const q = s.ruins.find((q) => q.kind === "dome");
        H.enterHab(s, q);
        s.inside.x = 192;
        s.lampOn = on;
        const c = {
          modePressed: () => false,
          shotHeld: () => false,
          aim: () => null,
          sampler: { mode: "keys" },
        };
        for (let i = 0; i < 220; i++) W.stepWatch(s, c, 1 / 60, H.ROOMS.dome);
        return JSON.stringify([
          s.inside.watch,
          q.guard,
          s.player.shield,
          s.player.health,
          s.player.jetFuel,
          s.ship.fuel,
          s.inventario.toJSON(),
        ]);
      };
      const a0 = pass(false),
        a1 = pass(true);
      A.equal(a0, a1);
      A.ok(JSON.parse(a1)[2] < s.player.maxShield);
    },
  );
};
