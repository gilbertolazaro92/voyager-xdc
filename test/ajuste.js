/** Contratos del cambio de serie: mismos archivos de intercambio; el cliente anterior conserva
 * sus tres ámbitos persistentes. Las miniaturas nunca sustituyen ID, precio ni nivel. */
module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"),
    fs = require("node:fs"),
    path = require("node:path");
  const M = (n) => m["src/game/" + n + ".js"],
    F = M("save_file"),
    { SaveSystem } = M("saves"),
    { editionKey } = M("edition");
  const base = "pre-1.0",
    v = "0.54.7",
    prev = "voyager.atlas.saves.v2",
    first = "voyager.atlas.saves.v1";
  const disk = () => {
    const map = new Map();
    return {
      map,
      getItem: (k) => map.get(k) ?? null,
      setItem(k, b) {
        if (this.full) throw Error("quota");
        map.set(k, b);
      },
    };
  };
  const rec = (v, seed) => ({
    version: v,
    createdWith: v,
    seed,
    player: { x: 15 },
    ship: { fuel: 65 },
    ts: seed,
  });
  check("Edición · orden numérico entre 0.x, la base pre, sus parches y 1.0 final; se rechazan alias", () => {
    const seq = [
      "0.9.0",
      "0.10.0",
      v,
      "0.999999.999999",
      base,
      base + ".1",
      base + ".2",
      base + ".10",
      base + ".999999",
      "1.0.0",
      "1.0.1",
      "2.0.0",
    ];
    for (const [i, a] of seq.entries())
      for (const [j, b] of seq.entries()) A.equal(F.compareVersion(a, b), Math.sign(i - j));
    for (const bad of [
      null,
      134,
      "vpre-1.0",
      "pre-1.0.0",
      "pre-1.0.01",
      "pre-1.0.1.1",
      "pre-1.0.x",
      "pre-1.0.1000000",
      "1.0.0-pre.0",
      "0.54.7\n",
      " 1.0.0",
    ]) {
      A.equal(editionKey(bad), null);
      A.equal(F.compareVersion(bad, base), null);
      A.throws(() => F.writeSaveFile([rec(v, 1)], bad), /invalid/);
    }
    A.equal(F.saveAge({ version: base, createdWith: v }, base), "old");
    A.equal(F.saveAge(rec(base, 1), base), "same");
  });
  check(
    "Edición · leer o exportar seis espacios y un diario no crea claves; cada primera escritura es independiente",
    () => {
      const d = disk(),
        legacy = new SaveSystem(d, prev, v);
      for (let i = 0; i < 3; i++) legacy.save(i, rec(v, 30 + i), null);
      legacy.importFile(legacy.exportFile([2, 0, 1]));
      A.ok(legacy.crossing({ ...rec(v, 38), entry: { v: 1 }, galaxy: { v: 1 } }));
      const before = [...d.map];
      const s = new SaveSystem(d, undefined, base);
      for (let i = 0; i < 6; i++) A.deepEqual(s.get(i), legacy.get(i));
      A.deepEqual(s.resumeRecord(), legacy.cross);
      s.exportFile([0, 3]);
      A.deepEqual([...d.map], before);
      A.ok(s.save(1, s.get(1), null));
      A.equal(s.get(1).version, base);
      A.equal(s.get(1).createdWith, v);
      A.deepEqual(s.get(0), legacy.get(0));
      A.equal(d.map.size, before.length + 1);
      A.ok(s.save(4, s.get(4), null));
      A.equal(s.get(4).version, base);
      A.ok(s.crossing({ ...legacy.cross, seed: 46 }));
      const next = new SaveSystem(d, undefined, base);
      A.deepEqual(next.resumeRecord(), s.cross);
      A.deepEqual(next.get(1), s.get(1));
      A.deepEqual(next.get(4), s.get(4));
      for (const [key, bytes] of before) A.equal(d.getItem(key), bytes);
    },
  );
  check(
    "Edición · primera escritura se cancela si el banco antiguo cambió en otra pestaña o no hay cuota",
    () => {
      for (const b of [0, 1, 2]) {
        const d = disk(),
          legacy = new SaveSystem(d, prev, v);
        legacy.save(0, rec(v, 1), null);
        const x = legacy.exportFile([0]);
        const log = { ...rec(v, 2), entry: { v: 1 }, galaxy: { v: 1 } };
        const write = (s, i) =>
          i === 0 ? s.save(1, rec(v, 19), null) : i === 1 ? s.importFile(x) : s.crossing(log);
        const s = new SaveSystem(d, undefined, base);
        A.ok(write(legacy, b));
        const bytes = [...d.map];
        if (b === 1) A.throws(() => write(s, b), /stale/);
        else A.ok(!write(s, b));
        A.deepEqual([...d.map], bytes);
        const fresh = new SaveSystem(d, undefined, base);
        d.full = true;
        if (b === 1) A.throws(() => write(fresh, b), /storage/);
        else A.ok(!write(fresh, b));
        A.deepEqual([...d.map], bytes);
        d.full = false;
        A.ok(write(fresh, b));
      }
    },
  );
  check(
    "Edición · bancos vacíos explícitos y dañados no resucitan datos de otra edición; ni diarios ni ranuras futuros se pisan",
    () => {
      const d = disk(),
        s = new SaveSystem(d, undefined, base);
      d.setItem(first, JSON.stringify([rec("0.53.3", 17), null, null]));
      A.equal(new SaveSystem(d).get(0).seed, 17);
      d.setItem(prev, "[null,null,null]");
      A.ok(new SaveSystem(d).isEmpty(0));
      d.setItem(prev, "{");
      A.equal(new SaveSystem(d).available, false);
      const f = rec(base + ".1", 91);
      d.setItem(s.key, JSON.stringify([f, null, null]));
      d.setItem(s.key + ".cross.1", JSON.stringify({ ...f, entry: { v: 1 }, galaxy: { v: 1 } }));
      const bytes = [...d.map],
        n = new SaveSystem(d, undefined, base);
      A.equal(F.saveAge(n.get(0), base), "future");
      A.equal(n.save(0, rec(base, 1), null), null);
      A.equal(n.crossing({}), false);
      A.throws(() => n.importFile(F.writeSaveFile([f], base + ".1")), /future/);
      A.deepEqual([...d.map], bytes);
    },
  );
  check(
    "Edición · visitas exportadas de las series anteriores conservan CRC, autoría, registros y pilas",
    () => {
      const dir = path.join(__dirname, "../test/fixtures/ruta"),
        seen = new Set();
      for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".voyager.json"))) {
        const src = fs.readFileSync(path.join(dir, f), "utf8"),
          data = JSON.parse(src),
          d = disk(),
          s = new SaveSystem(d, undefined, game.version);
        if(F.compareVersion(data.exportedWith,base)>0) A.throws(()=>new SaveSystem(d,undefined,base).importFile(src), /future/);
        const ix = s.importFile(src);
        A.deepEqual(
          ix.map((i) => s.get(i)),
          data.saves,
        );
        A.deepEqual(F.readSaveFile(s.exportFile(ix), game.version), data.saves);
        seen.add(f);
      }
      for (const f of ["NACAR-LR01", "MIROSS-ESCARCHA", "BANCO-EVA-27"]) A.ok(seen.has(f + ".voyager.json"));
    },
  );
  check(
    "Equipo · once referencias físicas distintas, estables entre fotogramas y sin acoplarlas a las compras",
    () => {
      const { upgradeStamp: S } = M("upgrade_art"),
        ids = [...M("eva_upgrades").BRANCHES, ...M("env_gear").CHANNELS, "core", "shrike"];
      A.equal(ids.length, 12);
      const stamps = ids.map((id) => S(id));
      A.equal(new Set(stamps).size, 12);
      for (let i = 0; i < 12; i++) {
        A.equal(S(ids[i]), stamps[i]);
        A.ok(stamps[i].width >= 20 && stamps[i].height >= 24);
      }
      A.equal(S("ninguna"), null);
      A.notEqual(S("core", true), S("core"));
      A.notEqual(S("shrike", true), S("shrike"));
      const menu = game.title;
      A.ok(!m["src/game/changelog.js"]);
      A.equal(typeof menu.renderChangelogPanel, "undefined");
    },
  );
};
