/** Contratos del banco que realmente se empaquetó. No requieren altavoces. */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    crypto = require("node:crypto"),
    fs = require("node:fs"),
    path = require("node:path"),
    ROOT = path.join(__dirname, "..");
  const bank = m["src/core/foley_bank.js"],
    { AudioBus, SOUND_PREF } = m["src/core/audio.js"],
    e = m["src/game/sound_events.js"],
    score = m["src/game/encounter_score.js"];
  check("audio: los clips locales empaquetados son únicos, válidos, trazables y con licencia/hash verificados", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/audio/manifest.json"), "utf8"));
    const effects = Object.entries(manifest.effects || {});
    const beds = Object.entries(manifest.beds || {});
    const tones = Object.entries(manifest.tones || {});
    const entries = [...effects, ...beds, ...tones];
    A.ok(entries.length >= 1);
    A.equal(new Set(entries.map(([id]) => id)).size, entries.length);
    for (const [id] of effects) A.ok(bank.CUES[id], `efecto desconocido: ${id}`);
    for (const [id] of beds) A.ok(bank.BEDS[id], `cama desconocida: ${id}`);
    const toneIds = new Set(tones.map(([id]) => id));
    const records = entries.map(([, r]) => r);
    A.equal(new Set(records.map(r => `${r.archive}:${r.source}`)).size, records.length);
    A.equal(new Set(records.map(r => r.path)).size, records.length);
    A.equal(Object.keys(globalThis.VOYAGER_AUDIO_ASSETS).length, entries.length);
    const provenance = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/audio/provenance.json"), "utf8"));
    const provById = new Map(provenance.map(p => [p.id, p]));
    A.equal(provById.size, provenance.length);
    A.equal(provenance.length, entries.length);
    for (const [id, r] of entries) {
      A.ok(["CC0-1.0", "CC-BY-4.0"].includes(r.license));
      A.equal(globalThis.VOYAGER_AUDIO_ASSETS[id], r.path);
      const data = fs.readFileSync(path.join(ROOT, r.path));
      A.ok(data.length > 100);
      const hash = crypto.createHash("sha256").update(data).digest("hex");
      const prov = provById.get(id);
      A.ok(prov, `falta procedencia: ${id}`);
      A.equal(prov.path, r.path);
      A.equal(prov.license, r.license);
      A.equal(prov.source_sha256.length, 64);
      A.equal(prov.output_sha256, hash);
      if (r.targetRms !== undefined && !toneIds.has(id)) {
        const ref = bank.synthFoley(id);
        let sum = 0;
        for (let i = 0; i < ref.length; i++) sum += ref[i] * ref[i];
        const refRms = Math.sqrt(sum / ref.length);
        A.ok(Math.abs(r.targetRms - refRms) <= Math.max(0.002, refRms * 0.02), `targetRms desfasado para ${id}: ${r.targetRms} vs ${refRms.toFixed(4)}`);
        A.equal(prov.target_rms, r.targetRms);
        A.ok(prov.peak <= 0.96, `pico alto en ${id}: ${prov.peak}`);
      } else if (toneIds.has(id)) {
        A.equal(prov.target_rms, r.targetRms);
        A.equal(prov.channels, 1);
        A.ok(prov.peak <= 0.96, `pico alto en ${id}: ${prov.peak}`);
      }
    }
  });
  check("audio: carga asíncrona valida buffers, tolera fallos/reemplazo de contexto y protege bed/jet/dispose", () => {
    const makeGain = () => ({ gain: { value: 0, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {}, cancelAndHoldAtTime() {}, setTargetAtTime(v) { this.value = v; } }, connect() {}, disconnect() {} });
    const started = [];
    const makeCtx = () => ({
      state: "running",
      currentTime: 1,
      destination: {},
      addEventListener() {},
      createGain: makeGain,
      createStereoPanner: () => ({ pan: { value: 0, setTargetAtTime(v) { this.value = v; } }, connect() {}, disconnect() {} }),
      createBuffer: (ch, len, sr) => {
        const data = new Float32Array(len);
        return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / sr, getChannelData: () => data };
      },
      createBufferSource() {
        const src = {
          buffer: null, loop: false, playbackRate: { value: 1, setTargetAtTime(v) { this.value = v; } }, onended: null,
          connect() {}, disconnect() {}, stop() {},
          start(when = 0, offset = 0, duration) {
            if (!src.buffer) throw new Error("buffer vacío");
            if (offset < 0 || offset >= src.buffer.duration) throw new RangeError(`offset ${offset} >= ${src.buffer.duration}`);
            started.push({ buffer: src.buffer, when, offset, duration, loop: src.loop });
          },
        };
        return src;
      },
      decodeAudioData: () => Promise.resolve(null),
    });
    const prevFetch = globalThis.fetch;
    try {
      const bus = new AudioBus();
      bus.dispose(null);
      bus.dispose({ src: { stop() {}, disconnect() {}, onended: null }, g: makeGain(), p: null }, true, true);
      A.equal(bus.buffer("bootRock"), null);
      bus.context = makeCtx();
      bus.setWorld(true);
      // Cama corta en motorR no debe lanzar RangeError por el offset fijo 0.439
      const shortBed = { length: 64, duration: 0.15, sampleRate: 44100 };
      bus.syncAssetContext();
      bus.assetBuffers.set("turbine", shortBed);
      bus.bed("motorR", "turbine", 0.5, 1, 0.2);
      const motorStart = started[started.length - 1];
      A.equal(bus.loops.get("motorR").externalAsset, true);
      A.ok(motorStart.offset >= 0 && motorStart.offset < shortBed.duration);
      // driveJet con buffer externo corto nunca pide duración mayor al buffer
      bus.assetBuffers.set("jet", { length: 32, duration: 0.05, sampleRate: 44100 });
      bus.driveJet(0.8);
      const jetStart = started.find(x => x.buffer.duration === 0.05);
      A.ok(jetStart && jetStart.duration <= 0.05 && jetStart.offset === 0);
      bus.stopJet();
      // throw síncrono en fetch se marca como fallo sin bloquear ni reintentar
      let calls = 0;
      globalThis.fetch = () => { calls++; throw new Error("blocked"); };
      A.equal(bus.loadAsset("mineStone"), null);
      A.ok(bus.assetFailures.has("mineStone"));
      A.equal(bus.loadAsset("mineStone"), null);
      A.equal(calls, 1);
      A.ok(bus.buffer("mineStone")); // respaldo sintetizado sigue funcionando
      // Cambio de AudioContext limpia cachés y fallos
      bus.context = makeCtx();
      bus.syncAssetContext();
      A.equal(bus.assetBuffers.size, 0);
      A.equal(bus.assetFailures.size, 0);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
  check(
    "sonido: todos los timbres son PCM finito, reproducible y distinto; ruido independiente del azar del mundo",
    () => {
      const ids = [...Object.keys(bank.CUES), ...Object.keys(bank.BEDS)],
        hashes = new Set();
      const math = Math.random;
      try {
        Math.random = () => {
          throw Error("se consumió el azar de la partida");
        };
        for (const id of ids) {
          const x = bank.synthFoley(id);
          A.ok(x.length > 200 && x.length <= bank.FOLEY_RATE * 2, id);
          let sum = 0,
            peak = 0;
          for (const v of x) {
            A.ok(Number.isFinite(v));
            sum += v * v;
            peak = Math.max(peak, Math.abs(v));
          }
          A.ok(peak > 0.08 && peak < 2.2 && sum / x.length > 0.000035, id);
          if (bank.CUES[id]) {
            A.equal(x[0], 0, id);
            A.equal(x[x.length - 1], 0, id);
          }
          const digest = (v) => crypto.createHash("sha256").update(Buffer.from(v.buffer)).digest("hex");
          const h = digest(x);
          A.ok(!hashes.has(h), id);
          hashes.add(h);
          A.equal(digest(bank.synthFoley(id)), h, id);
        }
      } finally {
        Math.random = math;
      }
      A.equal(hashes.size, ids.length);
      A.equal(bank.synthFoley("sin parche"), null);
    },
  );
  check("sonido: ráfaga finita, extremos suaves y sin el antiguo loop de viento", () => {
    A.equal(bank.BEDS.breeze,undefined);A.equal(bank.synthFoley("breeze"),null);
    const x=bank.synthFoley("windPass"),rms=a=>Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length);
    A.ok(x.length>=1.5*bank.FOLEY_RATE && x.length<=2*bank.FOLEY_RATE);
    const mid=rms(x.slice(15000,24000));A.ok(mid>.02 && mid<.2);
    A.ok(rms(x.slice(0,3000))<mid*.15 && rms(x.slice(-3000))<mid*.15);
    let low=0,sum=0;for(const v of x){low+=.026*(v-low);sum+=low*low;}
    A.ok(sum/x.length < rms(x)**2*.14,"sin retumbo grave");
  });
  check("precipitación: se retiraron los seis bucles y no queda un grave continuo en los impactos", () => {
    const {soundFamily} = m["src/core/mixer.js"];
    const kinds=["arena","ceniza","cristal","lluvia","nieve","polvo"];
    A.deepEqual(Object.keys(bank.PRECIP).sort(),kinds);
    const seen=new Set();
    for(const kind of kinds){
      A.equal(bank.synthFoley(kind),null); A.equal(bank.BEDS[kind],undefined);
      const kit=bank.PRECIP[kind]; A.equal(kit.ids.length,3);
      for(const id of kit.ids){
        A.ok(!seen.has(id));seen.add(id);A.equal(soundFamily(id),"weather"); A.equal(bank.BEDS[id],undefined);
        const x=bank.synthFoley(id); A.ok(x.length<.23*bank.FOLEY_RATE,id);
        let lp=0,lo=0,total=0; for(const v of x){lp+=.041*(v-lp);lo+=lp*lp;total+=v*v;}
        A.ok(lo/total<.08,`${id}: energía grave ${lo/total}`);
      }
    }
  });
  check("precipitación: la densidad sigue el frente, la cabina atenúa y ni órbita, cueva ni luna tienen gotas", () => {
    const {Soundscape}=m['src/game/soundscape.js'],{soundFamily}=m['src/core/mixer.js'];
    const run=(kind,intensity=1,aboard=false,altitude=0,depth=0,moon=false,withDrops=true)=>{
      let frame=0;const drops=[],wind=[],p={x:0,y:depth},h={...p,aboard,altitude};
      const audio={play:(id,level,pan,pitch)=>(soundFamily(id)==='weather'?drops:wind).push([frame,id,level,pan,pitch]),
        stopPrecipitation:()=>{},bed:(slot,id)=>A.notEqual(slot,'weather'),driveJet:()=>{}};
      const s={game:{audio},player:p,ship:h,clima:{activo:intensity>0,t:7,proximo:40,viento:15,intensidad:intensity,tipo:kind},
        cuerpo:{kind:moon?'luna':'planeta',seed:1729},planet:{surfaceAt:()=>0}};
      const sc=new Soundscape(s);if(!withDrops)sc.precipitation=()=>{};
      for(;frame<60*30;frame++)sc.outdoor(0,1/60);
      return {drops,wind};
    };
    for(const [kind,kit] of Object.entries(bank.PRECIP)){
      const {drops,wind}=run(kind);A.ok(new Set(drops.map(v=>v[1])).size===3);
      A.ok(drops.every(([f,id,level,pan,pitch],i)=>kit.ids.includes(id)&&level>0&&level<=kit.level&&
        Math.abs(pan)<.4&&pitch>=.84&&pitch<1.16&&(!i||id!==drops[i-1][1])));
      A.ok(new Set(drops.slice(1).map(([f],i)=>f-drops[i][0])).size>4);
      A.ok(run(kind,.24).drops.length<drops.length*.62,kind);
      const cab=run(kind,1,true).drops;A.equal(cab.length,drops.length);
      cab.forEach((v,i)=>A.ok(Math.abs(v[2]/drops[i][2]-.22)<1e-6));
      for(const result of [run(kind,0),run(kind,1,true,330),run(kind,1,false,0,110),run(kind,1,false,0,0,true)])
        A.equal(result.drops.length,0);
      A.deepEqual(wind,run(kind,1,false,0,0,false,false).wind);
    }
  });
  check("sonido: todos los timbres tienen familia propia y los ajustes recuperan los ceros sin tocar ranuras ni silencio", () => {
    const {MIX_PREF,MIX_DEFAULTS,soundFamily}=m["src/core/mixer.js"];
    for(const id of [...Object.keys(bank.CUES),...Object.keys(bank.BEDS)])A.ok(soundFamily(id) in MIX_DEFAULTS,id);
    const store=new Map([[SOUND_PREF,"off"],["slot","intacto"],[MIX_PREF,'{"master":86,"wind":0,"ship":-2,"jet":302,"music":"mal"}']]);
    const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},b=new AudioBus(storage);
    A.deepEqual([b.muted,b.level('master'),b.level('wind'),b.level('ship'),b.level('jet'),b.level('music')],[true,86,0,0,100,100]);
    A.equal(b.setLevel('wind',NaN),false);A.equal(b.setLevel('__proto__',10),false);b.setLevel('weather',57);
    A.equal(new AudioBus(storage).level('weather'),57);A.equal(b.level('wind'),0);b.resetLevels();
    A.equal(b.muted,true);A.equal(b.level('wind'),25);A.equal(store.get('slot'),'intacto');
    store.set(MIX_PREF,'{');A.equal(new AudioBus(storage).level('master'),100);
  });
  check("sonido: pisada y rotura consultan el material real, aunque el mineral suelte piedra", () => {
    for (const [tiles, id] of [
      [[1, 2, 8], "bootSoil"],
      [[4], "bootSand"],
      [[6, 7], "bootSnow"],
      [[3, 9, 10, 14], "bootRock"],
    ])
      for (const tile of tiles) A.equal(e.bootCue(tile), id);
    for (const [tile, item, id] of [
      [1, "dirt", "mineSoil"],
      [2, "dirt", "mineSoil"],
      [3, "stone", "mineStone"],
      [4, "sand", "mineSand"],
      [5, "stone", "mineSandstone"],
      [6, "snow", "mineSnow"],
      [7, "stone", "mineIce"],
      [8, "ash", "mineAsh"],
      [10, "copper", "mineCopper"],
      [11, "iron", "mineIron"],
      [12, "gold", "mineGold"],
      [13, "crystal", "mineCrystal"],
      [14, "iolite", "mineIolite"],
      [15, "termoxita", "mineThermoxite"],
      [16, "vesperita", "mineVesperite"],
    ])
      A.equal(e.mineralCue({ tile, item }), id);
    for (const id of ["minePlant", "waterSplash", "lavaSplash", "lavaBurn", "warpArrive", "morphSeal", "morphWings", "morphDrum", "morphRail", "morphLock", "morphFold"])
      A.ok(bank.CUES[id], `falta cue ${id}`);
    for (const id of ["drillBeam", "warpTravel"])
      A.ok(bank.BEDS[id], `falta bed ${id}`);
    // Secuencia de transformación Alondra -> Alcaudón sincronizada a los 4 actos de RIG_TIME.
    const morphPlayed = [];
    const fakeBus = { play: (id) => morphPlayed.push(id) };
    score.morphBeat(fakeBus, 0, 0.91, 3.6);
    score.morphBeat(fakeBus, 0.91, 1.81, 3.6);
    score.morphBeat(fakeBus, 1.81, 2.71, 3.6);
    score.morphBeat(fakeBus, 2.71, 3.25, 3.6);
    A.deepEqual(morphPlayed, ["morphWings", "morphDrum", "morphRail", "morphLock"]);
  });
  check("sonido: radar por cambio estable, no por lectura; no avisa de toma segura al encender", () => {
    const c = new e.RiskChime(),
      ev = [];
    const feed = (s, n) => {
      for (let i = 0; i < n; i++) {
        const v = c.step(s, 1 / 60);
        if (v) ev.push(v);
      }
    };
    feed("rdSafe", 65);
    feed("rdLeg", 6);
    feed("rdSafe", 20);
    A.deepEqual(ev, []);
    feed("rdSlope", 110);
    feed("rdLeg", 120);
    feed("rdSafe", 90);
    A.deepEqual(ev, ["radarRisk", "radarRisk", "radarSafe"]);
    feed(null, 30);
    feed("rdSafe", 30);
    A.equal(ev.length, 3);
  });
  check(
    "sonido: atenuación y paneo usan el camino corto en la costura; lejos y silenciado no hay fauna",
    () => {
      const a = [],
        s = {
          ship: { free: true },
          planet: { width: 1024 },
          player: { x: 1020, y: 52, h: 40 },
          game: { audio: { usable: () => true, play: (...args) => a.push(args) } },
        };
      e.nearSound(s, "hoof", 4, 34, 1, 135);
      e.nearSound(s, "hoof", 932, 34, 1, 135);
      e.nearSound(s, "hoof", 410, 34, 1, 135);
      A.equal(a.length, 2);
      A.ok(a[0][1] > a[1][1] && a[0][2] > 0 && a[1][2] < 0);
      s.game.audio.usable = () => false;
      e.nearSound(s, "hoof", 1020, 34, 1, 135);
      A.equal(a.length, 2);
    },
  );
  check("sonido: traje distingue escudo, rotura, casco y un contacto sin daño", () => {
    for (const [sh, h, p, q, id] of [
      [40, 100, 22, 100, "shieldHit"],
      [8, 100, 0, 90, "shieldBreak"],
      [18, 80, 0, 80, "shieldBreak"],
      [0, 80, 0, 62, "suitHit"],
      [31, 80, 31, 80, null],
    ])
      A.equal(e.suitHitCue(sh, h, { shield: p, health: q }), id);
  });
  check(
    "sonido: preferencia común al estreno y la pausa, no usa ranuras y tolera almacenamiento denegado",
    () => {
      const m = new Map(),
        storage = { getItem: (k) => m.get(k), setItem: (k, v) => m.set(k, v) };
      const bus = new AudioBus(storage);
      A.equal(bus.muted, false);
      A.equal(bus.toggleMute(), true);
      A.equal(new AudioBus(storage).muted, true);
      A.deepEqual([...m.keys()], [SOUND_PREF]);
      const locked = {
        getItem() {
          throw Error("no");
        },
        setItem() {
          throw Error("no");
        },
      };
      const a = new AudioBus(locked);
      A.equal(a.toggleMute(), true);
      a.setWorld(true);
      A.equal(a.play("jump"), false);
      a.bed("jet", "jet", 1);
      A.equal(a.loops.size, 0);
      a.toggleMute();
      a.setVisible(false);
      A.equal(a.play("stack"), false);
      A.equal(a.context, null);
    },
  );
};
