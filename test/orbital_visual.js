module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    obs = m["src/game/flight_visual.js"].observeFlight,
    model = m["src/game/flight_model.js"],
    fx = m["src/game/orbital_fx.js"];
  check("Estela: rezaga la tobera al girar, tiene hasta nueve muestras y un redibujo no alarga el rastro", () => {
    const f = model.newSortie();
    model.changePhase(f, "fly");
    const shot = { k: "m", x: 80, y: 90, vx: 0, vy: 100 },
      l = { k: "l", x: 200, y: 90, vx: 100, vy: 0 };
    f.bolts = [shot, l];
    for (let i = 0; i < 24; i++) {
      shot.y += 4;
      obs(f);
    }
    const v = obs(f),
      trail = v.trails.get(shot),
      sig = JSON.stringify(f);
    A.equal(trail.length, 9);
    A.equal(trail.at(-1).x, 80);
    A.ok(trail.at(-1).y < shot.y);
    const last = JSON.stringify(trail);
    obs(f);
    A.equal(JSON.stringify(trail), last);
    A.equal(JSON.stringify(f), sig);
    A.equal(v.trails.get(l), undefined);
    shot.x += 100;
    A.equal(obs(f).trails.get(shot).length, 1);
    A.notEqual(obs(model.newSortie()), v);
  });
  check(
    "Reactor: conserva dos bajas del mismo paso, congelado en pausa y sin repetirse al agotar su vida en el informe",
    () => {
      const f = model.newSortie();
      model.changePhase(f, "fly");
      f.stock.missiles = 1;
      f.clock = 1;
      f.down = 2;
      f.sparks = [
        { x: 270, y: 44, t: 0.03 },
        { x: 310, y: 125, t: 0.03 },
      ];
      const before = JSON.stringify(f);
      const v = obs(f);
      A.equal(JSON.stringify(f), before);
      A.deepEqual(
        v.reactors.map((r) => r.seed),
        [0, 1],
      );
      for (let i = 0; i < 4; i++) obs(f);
      A.equal(v.reactors.length, 2);
      model.changePhase(f, "hold");
      f.age = 10;
      A.equal(obs(f).time, 1);
      model.changePhase(f, "result");
      f.age = 0.5;
      A.equal(obs(f).reactors.length, 2);
      f.age = fx.REACTOR_LIFE + 0.01;
      A.equal(obs(f).reactors.length, 0);
      A.equal(obs(f).reactors.length, 0);
      A.equal(f.stock.missiles, 1);
    },
  );
  check("Una ranura con la victoria ya mostrada no reinicia el reactor ni agrega campos al registro", () => {
    const f = model.newSortie();
    Object.assign(f, {
      phase: "result",
      result: "won",
      age: 3,
      clock: 7,
      down: 3,
      sparks: [{ x: 330, y: 90, t: 0.01 }],
    });
    Object.freeze(f.sparks[0]);
    Object.freeze(f.sparks);
    Object.freeze(f);
    const s = JSON.stringify(f);
    A.equal(obs(f).reactors.length, 0);
    A.equal(obs(f).reactors.length, 0);
    A.equal(JSON.stringify(f), s);
  });
};
