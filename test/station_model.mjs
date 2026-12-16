import assert from "node:assert/strict";
import { BOSS_MOUNTS, flyTick, newSortie } from "../src/game/flight_model.js";

const f = newSortie();
f.sim = false;
f.phase = "fly";
f.boss = true;
f.foe = "canon";
f.goal = 3;
f.stationX = 410;
f.stationY = 52;
f.stationApproach = 0;
f.spawn = 0;
f.stock.hull = 1_000_000;

for (let i = 0; i < 900; i++) {
  flyTick(f, f.stock, 1 / 60, { x: 0, y: 0, laser: false, missile: false });
}
assert.ok(f.stationX < 151, `La estación no completó la entrada: x=${f.stationX}`);
assert.equal(f.issued, 3, "La fase final debe desplegar exactamente tres cañones");
assert.equal(f.foes.length, 3);
for (const cannon of f.foes) {
  const mount = BOSS_MOUNTS[cannon.id % BOSS_MOUNTS.length];
  assert.equal(cannon.mounted, true);
  assert.ok(Math.abs(cannon.x - (f.stationX + mount.x + 4)) < 1, "El cañón debe seguir anclado al casco");
  assert.ok(Math.abs(cannon.y - (f.stationY + mount.y - 15)) < 1, "El cañón debe conservar la altura del montaje");
}
console.log("Estación: entrada gradual, tres cañones y montajes anclados. OK.");
