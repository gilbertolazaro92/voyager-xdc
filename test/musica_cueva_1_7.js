module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"), music = m["src/game/biome_music.js"], world = m["src/game/world.js"];

  check("1.7.4: la melodía oscura de cueva es única y tiene gotas ocasionales separadas del tema de superficie", () => {
    A.ok(music.CAVE_MUSIC);
    A.equal(music.CAVE_MUSIC.style, "CAVE");
    A.ok(music.CAVE_MUSIC.root < 80);
    A.ok(music.CAVE_MUSIC.instruments.includes("pad"));
    A.ok(music.CAVE_MUSIC.instruments.includes("crystal"));
    A.equal(Object.hasOwn(music.BIOME_MUSIC, "CAVE"), false);
    const param = (initial = 0) => ({ value: initial, events: [],
      cancelAndHoldAtTime(t) { this.events.push(["hold", t]); }, cancelScheduledValues(t) { this.events.push(["cancel", t]); },
      setValueAtTime(v, t) { this.value = v; this.events.push(["set", v, t]); },
      linearRampToValueAtTime(v, t) { this.value = v; this.events.push(["ramp", v, t]); },
      exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(["exp", v, t]); },
    });
    const node = () => ({ gain: param(), frequency: param(440), detune: { value: 0 }, Q: { value: 1 },
      connect() {}, disconnect() {}, start() {}, stop() {}, type: "sine" });
    const ctx = { currentTime: 0, state: "running", createGain: node, createOscillator: node, createBiquadFilter: node };
    const bus = { context: ctx, usable: () => true, hasLevel: () => true, channel: () => node() };
    const director = new music.BiomeMusic(bus);
    const oldTimeout = global.setTimeout, oldClear = global.clearTimeout;
    global.setTimeout = () => 1; global.clearTimeout = () => {};
    try {
      director.step(0.016, "CAVE", 99);
      const lane = director.current;
      A.equal(lane.theme, "CAVE");
      A.equal(lane.profile, music.CAVE_MUSIC);
      const firstDrip = lane.nextDrip;
      ctx.currentTime = firstDrip;
      director.step(0.72, "CAVE", 99);
      A.ok(lane.nextDrip > firstDrip + 4);
      director.step(0.016, "PRAIRIE", 99);
      A.equal(director.current.theme, "PRAIRIE");
      A.ok(lane.gain.gain.events.some((e) => e[0] === "ramp" && e[1] === 0 && Math.abs(e[2] - (firstDrip + 3)) < 1e-8));
    } finally { global.setTimeout = oldTimeout; global.clearTimeout = oldClear; }
  });

  check("1.7.4: sólo el aire generado por ruido cavernario activa la cueva, no un túnel minado", () => {
    const actor = { x: 8 * 16 + 8, y: 20 * 16 + 8 + 11, h: 20 };
    const natural = { tileAt: () => world.AIR, naturalCaveAt: (x, y) => x === 8 && y === 20 };
    const tunnel = { tileAt: () => world.AIR, naturalCaveAt: () => false };
    A.equal(music.inNaturalCave(natural, actor), true);
    A.equal(music.inNaturalCave(tunnel, actor), false);
    A.equal(music.inNaturalCave(null, actor), false);
  });

  check("1.7.4: el generador reconoce el mismo ruido de cuevas y excluye la capa superficial", () => {
    const p = new world.Planet({ seed: 123456789, widthTiles: 128, airTiles: 90, groundTiles: 72, type: "normal" });
    let cave = null;
    for (let x = 0; x < p.widthTiles && !cave; x++) {
      const surface = Math.floor(p.crustY[x] / world.TILE);
      for (let y = surface + 4; y < p.heightTiles - 4; y++) {
        if (p.naturalCaveAt(x, y) && p.tileAt(x, y) === world.AIR) { cave = [x, y]; break; }
      }
    }
    A.ok(cave, "la semilla de prueba debe producir al menos una celda de cueva natural");
    A.equal(p.naturalCaveAt(cave[0], cave[1]), true);
    A.equal(p.naturalCaveAt(cave[0], Math.floor(p.crustY[cave[0]] / world.TILE)), false);
  });
};
