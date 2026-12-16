module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    M = (n) => m["src/game/" + n + ".js"];
  check(
    "Contacto · una orden de persecución mueve al dron sin atravesar el muro ni alterar el daño",
    () => {
      const p = {
          width: 1024,
          tileAt: (x) => (x === 8 ? 1 : 0),
          surfaceAt: () => 160,
        },
        a = { p, x: 79, y: 70, rx: 9, ry: 6, kind: "drone", facing: -1 },
        e = { x: 221, y: 90, h: 30 };
      M("robot_response").wakeRobot(a);
      for (let i = 0; i < 180; i++) M("robot_response").huntStep(a, e, 1 / 60);
      A.ok(a.x > 79 && a.x + 9 < 129);
      A.equal(a.facing, 1);
      A.equal(M("field_combat").HULL_POINTS, 30);
      A.equal(M("field_combat").SHOT_DAMAGE, 3);
      A.deepEqual(
        Object.values(M("watch_room").WATCH).map((d) => d.max),
        [24, 24, 30, 30],
      );
    },
  );
};
