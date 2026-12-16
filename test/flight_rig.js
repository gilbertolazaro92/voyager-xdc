module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    M = m["src/game/flight_model.js"],
    R = m["src/game/flight_rig.js"],
    art = m["src/game/alcaudon_art.js"];
  check(
    "Cinemática continua: pieza cerrada al principio, mismo caza/posición/escala al entregar control; carril vacío con cero misiles",
    () => {
      const f = M.newSortie(),
        a = f.stock;
      M.changePhase(f, "morph");
      const p = R.rigPose(f, a, 0);
      A.deepEqual([p.wing, p.top, p.rail, p.loaded], [0, 0, 0, false]);
      f.age = R.RIG_TIME;
      A.deepEqual(R.rigCamera(f), { x: f.x, y: f.y, k: 1.6, p: 1 });
      A.ok(R.rigPose(f, a).loaded);
      f.rail = M.TRACK.reload;
      A.ok(!R.rigPose(f, a).loaded);
      f.rail = 0.3;
      const half = R.rigPose(f, a);
      A.ok(half.loaded && half.slide > 0 && half.slide < 1);
      f.rail = 0;
      a.missiles = 0;
      A.ok(!R.rigPose(f, a).loaded);
    },
  );
  check("Perfil A: geometría de las tres piezas; la recarga se desliza y sin reserva no dibuja misil", () => {
    const f = M.newSortie(),
      a = f.stock;
    M.changePhase(f, "morph");
    const one = R.rigPose(f, a, 0.3),
      two = R.rigPose(f, a, 0.64);
    A.ok(one.wing > 0 && one.top === 0 && !one.loaded);
    A.ok(two.wing === 1 && two.top > 0 && two.rail > 0);
    A.equal(two.spin, 0.64 * (4 * Math.PI));
    M.changePhase(f, "fly");
    f.spin = 2.5;
    f.rail = M.TRACK.reload * 0.98;
    A.ok(!R.rigPose(f, a).loaded);
    let list = [];
    for (const progress of [0.2, 0.45, 0.8, 1]) {
      f.rail = M.TRACK.reload * (1 - progress);
      const p = R.rigPose(f, a);
      A.ok(p.loaded);
      list.push(p.slide);
      A.equal(p.spin, 2.5);
    }
    A.ok(list.every((n, i) => !i || n > list[i - 1]));
    a.missiles = 0;
    A.ok(!R.rigPose(f, a).loaded);
  });
  check("Buscador: misma estampa que la carga, giro con vx/vy y cero mutaciones del proyectil", () => {
    const rot = [],
      sc = [],
      images = [],
      ctx = {
        save() {},
        restore() {},
        translate() {},
        rotate(a) {
          rot.push(a);
        },
        scale(x, y) {
          sc.push([x, y]);
        },
        fillRect() {},
        drawImage(cv) {
          images.push(cv);
        },
      };
    art.drawMissile(ctx, 10, 20, 1, 0, 0);
    const stamp = images.at(-1);
    for (const [vx, vy] of [
      [170, 14],
      [50, -115],
      [-50, 64],
      [0, -30],
    ]) {
      const b = Object.freeze({ x: 130, y: 91, vx, vy }),
        before = JSON.stringify(b);
      art.seekerArt(ctx, b, 0.3);
      A.equal(images.at(-1), stamp);
      A.equal(rot.at(-1), Math.atan2(vy, vx));
      A.deepEqual(sc.at(-1), [art.FIGHTER_SCALE, art.FIGHTER_SCALE]);
      A.equal(JSON.stringify(b), before);
    }
  });
};
