/** Cue sheet tied to the simulation's edges. No timers, render hooks or PRNG calls. */
export function boardingBeat(bus, prev, next, duration) {
  const short = duration < 1;
  const hits = short
    ? [[1, "manifestSeal", 0.46, 0]]
    : [
        [0.38, "boardClamp", 0.69, -0.11],
        [0.61, "boardTransfer", 0.55, 0.18],
        [1, "manifestSeal", 0.52, 0],
      ];
  for (const [frac, id, level, pan] of hits) {
    const at = frac * duration;
    if (prev < at && next >= at) bus.play(id, level, pan);
  }
}
export function morphBeat(bus, prev, next, duration) {
  const hits = [
    [0.25, "morphWings", 0.82, 0.14],
    [0.50, "morphDrum", 0.72, -0.10],
    [0.75, "morphRail", 0.84, 0.08],
    [0.885, "morphLock", 0.88, 0],
  ];
  for (const [frac, id, level, pan] of hits) {
    const at = frac * duration;
    if (prev < at && next >= at) bus.play(id, level, pan);
  }
}
export function sortieSounds(bus, f, a, l, m, h, sh, down, dt) {
  if (l > a.laser) bus.play("acRay", 0.51, -0.32);
  if (m > a.missiles) bus.play("acSeeker", 0.65, -0.24);
  for (const b of f.bolts) {
    if (b.k === "e" && b.age === dt) bus.play("acIncoming", 0.39, 0.48);
  }
  const kills = f.down - down;
  if (kills > 0)
    for (const z of f.sparks.slice(-kills))
      bus.play(
        "reactorBurst",
        0.72,
        Math.max(-0.8, Math.min(0.8, (z.x - 200) / 190)),
      );
  if (a.hull < h || a.shield < sh)
    bus.play("acImpact", a.hull < h ? 0.82 : 0.6, -0.21);
}
