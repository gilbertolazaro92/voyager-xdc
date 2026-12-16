/** Invariantes de la luz, la envoltura de placas y los recursos; contra los módulos empaquetados. */
const A = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
module.exports = ({ check }) => {
  const src = fs
    .readFileSync(path.join(__dirname, "../index.html"), "utf8")
    .split("var __modules = {};")[1]
    .split("/* ---- src/main.js (arranque)")[0];
  const m = Function("var __modules={};" + src + ";return __modules;")(),
    lib = m["src/game/land_caves.js"],
    mining = m["src/game/mining.js"];
  const grid = () => {
    const widthTiles = 40,
      heightTiles = 24,
      heightMap = new Int16Array(widthTiles).fill(8),
      tiles = new Uint8Array(widthTiles * heightTiles),
      p = {
        seed: 541,
        widthTiles,
        heightTiles,
        heightMap,
        tiles,
        tileAt(x, y) {
          return y < 0
            ? 0
            : y >= 24
              ? 9
              : tiles[y * widthTiles + (((x % widthTiles) + widthTiles) % widthTiles)];
        },
      };
    tiles.fill(3, widthTiles * 8);
    return p;
  };
  const lum = (c, x, y) => {
    const i = x % 4,
      j = y % 4;
    return c.corners(c.patch(x - i, y - j), i, j).reduce((a, b) => a + b, 0) / 4;
  };
  check(
    "boca de cueva: el labio se ilumina al abrirlo, el tabique no transmite luz y el cierre la corta",
    () => {
      const p = grid(),
        z = p.widthTiles,
        put = (x, y, t) => (p.tiles[y * z + x] = t);
      for (const x of [9, 10, 12]) for (const y of [11, 12]) put(x, y, 0);
      const cave = new lib.CaveStudy(p, p.heightMap);
      A.equal(lum(cave, 10, 11), 0);
      for (let y = 8; y < 11; y++) {
        put(9, y, 0);
        cave.edit(9, y);
      }
      A.ok(lum(cave, 10, 11) > 0);
      A.equal(lum(cave, 12, 11), 0);
      put(9, 8, 3);
      cave.edit(9, 8);
      A.equal(lum(cave, 10, 11), 0);
      A.equal(cave.open[9], 8);
    },
  );
  check("galería que cruza x=0: mismo muestreo, luz y hoja estable; sin modificar el mundo", () => {
    const p = grid(),
      z = p.widthTiles;
    for (let x of [z - 1, 0, 1]) p.tiles[11 * z + x] = 0;
    const c = new lib.CaveStudy(p, p.heightMap);
    for (let y = 8; y < 11; y++) {
      p.tiles[y * z + z - 1] = 0;
      c.edit(z - 1, y);
    }
    const snapshot = p.tiles.slice(),
      a = lum(c, 0, 11);
    A.ok(a > 0);
    A.equal(a, lum(c, z, 11));
    const folio=c.folio; c.patch(0,8); A.equal(c.folio,folio);
    A.deepEqual(p.tiles, snapshot);
  });
  check(
    "materia real: aire y roca madre no se recogen; cobre, hierro y oro no prometen un botín nuevo",
    () => {
      for (const k of [0, 9]) A.equal(mining.tileDrop(k), null);
      for (const k of [10, 11, 12]) A.equal(mining.tileDrop(k), "stone");
      A.equal(mining.tileDrop(13), "crystal");
    },
  );
};
