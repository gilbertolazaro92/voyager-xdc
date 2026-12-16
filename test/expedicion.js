/** Regresiones acumulativas de la expedición. Usan los módulos del paquete publicado. */
const assert = require("node:assert/strict");
module.exports = ({ game, check, frames, tap, press, release, waitFor }) => {
  const fresh = (seed = 123456789) => {
    game.state.seed = seed;
    game.state.planetType = "normal";
    game.startGame();
    frames(2);
    return game.play;
  };
  check("radar: apoyos reales, hueco en rampa, deriva, costura y lectura pasiva", () => {
    const s = fresh(),
      h = s.ship,
      r = s.radar,
      p = s.planet;
    h.x = 2;
    h.phase = "flight";
    h.y = 200;
    h.vy = 16;
    h.vx = 0;
    h.altitude = 100;
    const save = JSON.stringify(h.snapshot());
    p.surfaceAt = () => 300;
    const flat = r.scan(h);
    assert.equal(flat.state, "rdSafe");
    assert.equal(flat.left.y, 300);
    assert.ok(flat.ramp.x > p.width - 120);
    p.surfaceAt = (x) => (Math.abs((((x % p.width) + p.width) % p.width) - flat.ramp.x) < 20 ? 348 : 300);
    const gap = r.scan(h);
    assert.equal(gap.state, "rdRamp");
    assert.ok(gap.ramp.warn);
    assert.equal(JSON.stringify(h.snapshot()), save);
    h.vx = 90;
    assert.ok(r.scan(h).x > h.x + 10);
    r.update(h, 0.1);
    assert.ok(r.reading);
    h.altitude = 900;
    r.update(h, 1 / 60);
    assert.equal(r.reading, null);
    s.activatePause("radar");
    assert.equal(r.enabled, false);
    h.altitude = 30;
    r.update(h, 0.1);
    assert.equal(r.reading, null);
    s.activatePause("radar");
  });
  check("huellas: soporte de cueva, duración por material, costura, cota y límite", () => {
    const s = fresh(),
      p = s.planet,
      trail = s.player.trail,
      row = 100;
    for (const [col, tile] of [
      [0, 6],
      [1, 4],
      [2, 3],
    ]) {
      p.setTile(col, row, tile);
      p.setTile(col, row - 1, 0);
    }
    for (let i = 0; i < 3; i++) assert.ok(trail.stamp(i * 16 + 6, row * 16, 1, i));
    assert.deepEqual(
      trail.marks.map((m) => m.tile),
      [6, 4, 3],
    );
    assert.equal(trail.stamp(4, row * 16 - 4, 1, 0), false);
    trail.step(36);
    assert.deepEqual(
      trail.marks.map((m) => m.tile),
      [6, 3],
    );
    p.mine(2, row);
    trail.step(0.1);
    assert.equal(trail.marks.length, 1);
    for (let i = 0; i < 170; i++) assert.ok(trail.stamp(p.width + 1, row * 16, 1, i));
    assert.equal(trail.marks.length, 160);
    assert.ok(trail.marks.every((m) => m.x < 16));
    const raw = trail.save();
    trail.load(raw);
    assert.equal(trail.marks.length, 160);
    trail.load([
      [1, 2],
      [1, -5, 3, 1, 0, 10],
    ]);
    assert.equal(trail.marks.length, 0);
  });
  check("huellas: paso de EVA, pausa, mochila, terreno excavado y guardado real por cuerpo", () => {
    const s = fresh();
    press("arrowright");
    frames(75);
    release("arrowright");
    frames(3);
    const before = s.player.trail.save();
    assert.ok(before.length >= 2);
    const rec = JSON.parse(JSON.stringify(s.captureState()));
    tap("escape");
    frames(30);
    assert.deepEqual(s.player.trail.save(), before);
    tap("escape");
    game.startGame(rec);
    assert.deepEqual(s.player.trail.save(), before);
    const n = s.player.trail.marks.length;
    press("arrowup");
    frames(30);
    release("arrowup");
    assert.equal(s.player.trail.marks.length, n);
    delete rec.progreso[rec.cuerpo].huellas;
    game.startGame(rec);
    assert.equal(s.player.trail.marks.length, 0);
  });
  check("atlas lunar: padre real, familias de anillos, persistencia y misma silueta en el mapa", () => {
    const s = fresh();
    const list = s.sistema.bodies.filter((b) => b.kind === "luna");
    assert.ok(list.length);
    const original = list.map((b) => [
      b.id,
      b.seed,
      b.parent,
      s.sistema.porId[b.parent].tint,
      s.sistema.porId[b.parent].rings,
    ]);
    for (const b of list) {
      s.cargarCuerpo(b, false);
      assert.equal(s.view.parent, s.sistema.porId[b.parent]);
    }
    const b = list.find((b) => s.sistema.porId[b.parent].rings);
    assert.ok(b);
    s.cargarCuerpo(b, false);
    const rec = s.captureState();
    game.startGame(rec);
    assert.equal(s.view.parent.id, b.parent);
    assert.deepEqual(
      s.sistema.bodies
        .filter((b) => b.kind === "luna")
        .map((b) => [
          b.id,
          b.seed,
          b.parent,
          s.sistema.porId[b.parent].tint,
          s.sistema.porId[b.parent].rings,
        ]),
      original,
    );
    s.cargarCuerpo(s.sistema.bodies[0], false);
    assert.equal(s.view.parent, null);
  });
  check("Selene: luna única en 1500 sistemas, incluso si el catálogo original no tenía lunas", () => {
    const fs = require("node:fs"),
      path = require("node:path");
    const js = [
      ...fs
        .readFileSync(path.join(__dirname, "../index.html"), "utf8")
        .matchAll(/<script>([\s\S]*?)<\/script>/g),
    ][1][1];
    const registry = new Function(
      js.slice(0, js.indexOf("/* ---- src/main.js (arranque)")) + ";return __modules;",
    )();
    const make = registry["src/game/starsystem.js"].makeSystem;
    let fallback = 0;
    for (let seed = 0; seed < 1500; seed++) {
      const sys = make(seed),
        b = sys.porId[sys.seleneId];
      assert.equal(b.kind, "luna");
      assert.ok(sys.porId[b.parent].moons.includes(b.id));
      assert.equal(sys.bodies.filter((x) => x.id === sys.seleneId).length, 1);
      assert.equal(new Set(sys.bodies.map((x) => x.id)).size, sys.bodies.length);
      if (b.ang === 0.67 && b.speed === 1.1) {
        fallback++;
        assert.equal(b.widthTiles, 128);
      }
    }
    assert.ok(fallback > 0);
  });
  check("Selene: no interactuar desde la cabina, en vuelo ni desde una cueva; pago único", () => {
    const s = fresh(),
      target = s.sistema.porId[s.sistema.seleneId];
    s.cargarCuerpo(target, false);
    const site = s.site,
      p = s.player,
      h = s.ship,
      inv = s.inventario;
    p.putOnSurface(site.terminalX);
    assert.ok(site.atConsole(h, p));
    assert.equal(site.interact(h, p), "siteNeeds");
    assert.equal(site.online, false);
    inv.add("crystal", 2);
    p.onGround = false;
    assert.equal(site.interact(h, p), null);
    p.onGround = true;
    p.y += 64;
    assert.equal(site.interact(h, p), null);
    p.putOnSurface(site.terminalX);
    h.enter("ready");
    assert.equal(site.interact(h, p), null);
    h.enter("outside");
    assert.equal(site.interact(h, p), "siteLit");
    assert.ok(site.online);
    assert.equal(inv.count("crystal"), 1);
    assert.equal(site.interact(h, p), "siteAlready");
    assert.equal(inv.count("crystal"), 1);
    assert.equal(h.fuel, 100);
  });
  check("Selene: veta real agotable, visita, guardado, regreso y partida nueva sin herencia", () => {
    const s = fresh(),
      home = s.cuerpo,
      moon = s.sistema.porId[s.sistema.seleneId];
    assert.equal(s.site, null);
    s.ship.arrive(s.player);
    s.empezarViaje(moon.id);
    s.updateViaje(2);
    assert.equal(s.cuerpo.id, moon.id);
    const { x, terminalX, ore } = s.site;
    assert.equal(s.site.seen, false);
    assert.ok(s.site.hasVein());
    const p = s.player,
      h = s.ship;
    const at = (ore.tx + 0.5) * 16;
    h.enter("outside");
    p.putOnSurface(at);
    assert.ok(s.romperTile({ ...ore, item: "crystal" }, p));
    assert.equal(s.site.hasVein(), false);
    h.x = wrapForTest(x + 350, s.planet.width);
    h.y = h.floorY;
    p.putOnSurface(terminalX);
    assert.ok(s.site.survey(h, p));
    tap("e");
    assert.ok(s.site.online);
    assert.equal(p.inventory.count("crystal"), 0);
    const save = JSON.parse(JSON.stringify(s.captureState()));
    s.ship.arrive(p);
    s.empezarViaje(home.id);
    s.updateViaje(2);
    assert.equal(s.site, null);
    assert.ok(s.progreso[moon.id].selene.online);
    s.empezarViaje(moon.id);
    s.updateViaje(2);
    assert.ok(s.site.online && !s.site.hasVein());
    assert.equal(s.site.x, x);
    game.startGame(save);
    assert.ok(s.site.online && !s.site.hasVein());
    assert.equal(s.site.terminalX, terminalX);
    delete save.progreso[moon.id].selene;
    game.startGame(save);
    assert.equal(s.site.online, false);
    assert.equal(s.site.hasVein(), false);
    s.player.putOnSurface(s.site.terminalX);
    assert.equal(s.site.interact(s.ship, s.player), "siteNeedImport");
    game.startGame(null);
    s.cargarCuerpo(moon, false);
    assert.equal(s.site.online, false);
    assert.ok(s.site.hasVein());
    function wrapForTest(x, w) {
      return (x + w) % w;
    }
  });
};
