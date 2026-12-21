import assert from "node:assert/strict";
import { SaveSystem } from "../src/game/saves.js";
import { saveAge } from "../src/game/save_file.js";
import { FirstOpening } from "../src/game/intro_state.js";

const VERSION = "1.8.3";
const OLD = "1.8.2";
const FUTURE = "1.8.4";
const KEY = "voyager.atlas.saves.v3";

function disk() {
  const map = new Map();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); },
  };
}

function record(seed, version = VERSION, ts = 1000, extra = {}) {
  return { seed, version, ts, player: { x: 0 }, ship: { fuel: 1 }, ...extra };
}

function crossing(seed, version = VERSION, ts = 1000) {
  return record(seed, version, ts, { entry: { v: 1 }, galaxy: { v: 1 } });
}

function systemWithLocal(rows) {
  const storage = disk();
  storage.setItem(KEY, JSON.stringify(rows));
  return new SaveSystem(storage, undefined, VERSION);
}

function systemWithCross(save) {
  const storage = disk();
  storage.setItem(KEY + ".cross.1", JSON.stringify(save));
  return new SaveSystem(storage, undefined, VERSION);
}

function at(now, run) {
  const RealDate = globalThis.Date;
  globalThis.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  };
  try { return run(); } finally { globalThis.Date = RealDate; }
}

// Una versión futura o inválida no puede ganar sólo por tener un ts mayor.
{
  const valid = record(1, VERSION, 1000);
  const future = record(2, FUTURE, 9_000_000_000_000);
  const s = systemWithLocal([valid, future, null]);
  assert.equal(s.resumeRecord().seed, 1);
}
{
  const s = systemWithLocal([record(23, FUTURE), record(24, "not-a-version"), null]);
  assert.equal(s.resumeRecord(), null);
}
{
  const valid = record(3, VERSION, 1000);
  const s = systemWithLocal([valid, null, null]);
  s.cross = crossing(4, FUTURE, 9_000_000_000_000);
  assert.equal(s.resumeRecord().seed, 3);
}
{
  const storage = disk();
  storage.setItem(KEY, JSON.stringify([record(5, VERSION, 1000), null, null]));
  storage.setItem(KEY + ".imports.1", JSON.stringify([
    { record: record(6, "not-a-version", 1000), played: 9_000_000_000_000 }, null, null,
  ]));
  const s = new SaveSystem(storage, undefined, VERSION);
  assert.equal(s.resumeRecord().seed, 5);
}

// `old` sí es cargable: Continue lo devuelve para que SaveDesk pida confirmación.
{
  const old = record(7, OLD, 1000);
  const s = systemWithLocal([old, null, null]);
  assert.equal(saveAge(s.get(0), VERSION), "old");
  assert.equal(s.resumeRecord().seed, 7);
}

// Un diario de cruce cuenta como dato existente en hasAnySave. La introducción
// ya lo contemplaba por separado; Continue debe rechazarlo si es futuro.
{
  const s = systemWithCross(crossing(8));
  assert.equal(s.hasAny(), false);
  assert.equal(s.hasAnySave(), true);
  assert.equal(s.resumeRecord(), s.cross);
  assert.equal(new FirstOpening(s.storage).gate(s), "title");
}
{
  const s = systemWithCross(crossing(9, FUTURE));
  assert.equal(s.resumeRecord(), null);
  assert.equal(s.hasAnySave(), true);
  assert.equal(new FirstOpening(s.storage).gate(s), "title");
}

// Un ts corrupto hacia el futuro no se copia a la siguiente escritura ni sigue
// ocultando la partida nueva. La fecha visible sigue saliendo del reloj real.
{
  const now = 1_700_000_000_000;
  at(now, () => {
    const storage = disk();
    storage.setItem(KEY, JSON.stringify([record(10, VERSION, now + 100_000), null, null]));
    const s = new SaveSystem(storage, undefined, VERSION);
    assert.equal(s.resumeRecord().seed, 10);
    const written = s.save(1, record(11), null);
    assert.equal(written.ts, now);
    const visible = new Date(now), pad = (n) => String(n).padStart(2, "0");
    assert.equal(written.date, `${visible.getFullYear()}-${pad(visible.getMonth() + 1)}-${pad(visible.getDate())}`);
    assert.equal(written.time, `${pad(visible.getHours())}:${pad(visible.getMinutes())}`);
    assert.equal(new SaveSystem(storage, undefined, VERSION).resumeRecord().seed, 11);
  });
}

// Los archivos históricos sin saveOrder conservan sus empates y la primera
// importada como fallback; played=0 no hereda el orden del archivo de origen.
{
  const s = systemWithLocal([record(16, VERSION, 1000), record(17, VERSION, 1000), null]);
  s.cross = crossing(18, VERSION, 1000);
  s.auto = record(19, VERSION, 1000);
  assert.equal(s.resumeRecord().seed, 16);
}
{
  const storage = disk();
  storage.setItem(KEY + ".imports.1", JSON.stringify([
    { record: record(20, VERSION, 1000, { saveOrder: 50 }), played: 0 },
    { record: record(21, VERSION, 1000, { saveOrder: 60 }), played: 0 }, null,
  ]));
  const s = new SaveSystem(storage, undefined, VERSION);
  assert.equal(s.resumeRecord().seed, 20);
  s.slots[0] = record(22, VERSION, 1000);
  assert.equal(s.resumeRecord().seed, 22);
}

// Varias escrituras en el mismo milisegundo conservan su orden lógico, también
// al alternar ranuras y cruce y al reconstruir el sistema desde almacenamiento.
{
  const now = 1_700_000_000_000;
  at(now, () => {
    const storage = disk();
    const s = new SaveSystem(storage, undefined, VERSION);
    s.save(0, record(12), null);
    s.save(1, record(13), null);
    assert.equal(new SaveSystem(storage, undefined, VERSION).resumeRecord().seed, 13);
    assert.equal(s.crossing(crossing(14)), true);
    assert.equal(new SaveSystem(storage, undefined, VERSION).resumeRecord().seed, 14);
    s.save(2, record(15), null);
    assert.equal(new SaveSystem(storage, undefined, VERSION).resumeRecord().seed, 15);
  });
}

console.log("Guardados: selección compatible, cruce, reloj y orden en el mismo milisegundo. OK.");
