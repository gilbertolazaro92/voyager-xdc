module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    mod = m["src/game/biome_music.js"];

  check("1.7.3: los diez biomas usan las paletas A/B aprobadas y el cambio tonal cruza en el centro", () => {
    const expected = {
      PRAIRIE: "A", HOT_WASTE: "A", ICE_WASTE: "B", REGOLITH: "A", TEMPLATE: "A",
      DESERT: "B", TUNDRA: "B", VOLCANIC: "A", CRYSTAL: "B", BARREN: "B",
    };
    A.deepEqual(Object.fromEntries(Object.entries(mod.BIOME_MUSIC).map(([k, v]) => [k, v.style])), expected);
    A.equal(mod.dominantBiome({ a: "PRAIRIE", b: "DESERT", t: 0.24 }), "PRAIRIE");
    A.equal(mod.dominantBiome({ a: "PRAIRIE", b: "DESERT", t: 0.25 }), "DESERT");
    A.equal(mod.BIOME_MUSIC_FADE_SECONDS, 3);
  });

  check("1.7.3: partitura aislada en el bus Música con fundido cruzado real de tres segundos", () => {
    const param = (initial = 0) => ({
      value: initial, events: [],
      cancelAndHoldAtTime(t) { this.events.push(["hold", t]); },
      cancelScheduledValues(t) { this.events.push(["cancel", t]); },
      setValueAtTime(v, t) { this.value = v; this.events.push(["set", v, t]); },
      linearRampToValueAtTime(v, t) { this.value = v; this.events.push(["ramp", v, t]); },
      exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(["exp", v, t]); },
    });
    const node = () => ({ gain: param(), frequency: param(440), detune: { value: 0 }, Q: { value: 1 },
      connect() {}, disconnect() {}, start() {}, stop() {}, type: "sine" });
    let oscillators = 0;
    const ctx = { currentTime: 10, state: "running", createGain: node,
      createOscillator() { oscillators++; return node(); }, createBiquadFilter: node };
    const channels = [];
    const bus = { context: ctx, usable: () => true, hasLevel: () => true,
      channel(id) { channels.push(id); return node(); } };
    const director = new mod.BiomeMusic(bus);
    const oldTimeout = global.setTimeout, oldClear = global.clearTimeout;
    global.setTimeout = () => 1; global.clearTimeout = () => {};
    try {
      director.step(1 / 60, "PRAIRIE", 42);
      const first = director.current;
      A.ok(first);
      A.ok(first.gain.gain.events.some((e) => e[0] === "ramp" && e[1] === 0.16 && Math.abs(e[2] - 13) < 1e-9));
      director.step(1 / 60, "TUNDRA", 42);
      const second = director.current;
      A.notEqual(first, second);
      A.ok(first.gain.gain.events.some((e) => e[0] === "ramp" && e[1] === 0 && Math.abs(e[2] - 13) < 1e-9));
      A.ok(second.gain.gain.events.some((e) => e[0] === "ramp" && e[1] === 0.16 && Math.abs(e[2] - 13) < 1e-9));
      ctx.currentTime = 10.1;
      director.step(0.1, "TUNDRA", 42);
      A.ok(second.step > 0);
      A.ok(oscillators > 0);
      A.deepEqual(channels, ["music", "music"]);
    } finally {
      global.setTimeout = oldTimeout; global.clearTimeout = oldClear;
    }
  });
};
