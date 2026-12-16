module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    C = m["src/game/guardian_gate.js"];
  check(
    "Contraseña · tres opciones distintas, posición fija por guardián y las tres posiciones posibles",
    () => {
      let used = new Set();
      for (let k = 0; k < 160; k++) {
        const q = C.gateCodes(82, "G00/P4/loom/" + k);
        A.deepEqual(q, C.gateCodes(82, "G00/P4/loom/" + k));
        A.equal(new Set(q.labels).size, 3);
        used.add(q.right);
      }
      A.equal(used.size, 3);
    },
  );
};
