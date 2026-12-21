/**
 * Generacion procedural de un planeta.
 *
 * El planeta es una franja de tiles que se repite en x (modelo Starbound):
 * avanzando lo suficiente en una direccion se vuelve al punto de origen.
 * La superficie viene de fBm 1D; los biomas de dos campos de ruido lentos
 * (temperatura y humedad); las cuevas de ruido 2D.
 */
import { makeRng, fbm1, fbm2, valueNoise2, clamp, wrap, wrapDelta } from "./util.js";
import { diagnostics } from "../core/diagnostics.js";
import { SURVEYS, surfaceProfile } from './orbital_climate.js';

export const TILE = 16;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const SANDSTONE = 5;
export const SNOW = 6;
export const ICE = 7;
export const ASH = 8;
export const BEDROCK = 9;
export const ORE_COPPER = 10;
export const ORE_IRON = 11;
export const ORE_GOLD = 12;
export const CRYSTAL = 13;
export const IOLITE = 14;
export const THERMOXITE = 15;
export const VESPERITE = 16;

/**
 * Linea de nieve: tiles por encima del nivel del mar a los que la superficie
 * se cubre de nieve. Depende del bioma porque no nieva igual en la tundra que
 * en el desierto (Infinity = nunca nieva).
 */
export const SNOW_LINE = {
  HOT_WASTE: Infinity, ICE_WASTE: Infinity, REGOLITH: Infinity, PRAIRIE: 9,
  TUNDRA: 6, CRYSTAL: 8, TEMPLATE: 10, BARREN: Infinity,
  VOLCANIC: Infinity, DESERT: Infinity,
};
/** A partir de esta elevacion el terreno de superficie empieza a ser rocoso. */
export const ROCK_LINE = 6;
/** Escalon maximo entre columnas vecinas: mas de esto el explorador no sube. */
export const MAX_STEP = 2;
/** Tiles de deshilachado para que la linea de nieve no corte en recto. */
export const SNOW_BLEND = 3;

export const BAND = {
  PEAK: "PEAK", HIGH: "HIGH", LOW: "LOW",
};

/**
 * Especies de vegetacion, una por bioma. `suelo` son los tiles en los que
 * puede arraigar (nada de nieve, hielo ni roca viva) y `densidad` es la
 * probabilidad de que crezca un arbol en una columna valida.
 */
export const TREES = {
  PRAIRIE: {kind:"roble", suelo:[GRASS,DIRT], densidad:.07, bloques:4},
  TEMPLATE: { kind: "roble", suelo: [GRASS, DIRT], densidad: 0.55, bloques: 4 },
  DESERT: { kind: "cactus", suelo: [SAND], densidad: 0.16, bloques: 3 },
  TUNDRA: { kind: "abeto", suelo: [GRASS, DIRT], densidad: 0.45, bloques: 5 },
  VOLCANIC: { kind: "muerto", suelo: [ASH, STONE], densidad: 0.10, bloques: 3 },
  CRYSTAL: { kind: "cristal", suelo: [GRASS, DIRT], densidad: 0.22, bloques: 4 },
  BARREN: { kind: "seco", suelo: [STONE, SAND], densidad: 0.06, bloques: 3 },
};

/**
 * Vegetacion baja: hierba, matorrales, liquenes, hongos y compania. Crece en
 * el mismo suelo que los arboles pero no estorba al andar. Las que tienen
 * `drop` se pueden recoger con la herramienta; las que no, son decorado.
 */
export const PLANTS = {
  PRAIRIE: {kind:"hierba", suelo:[GRASS,DIRT], densidad:.70, drop:"fiber"},
  TEMPLATE: { kind: "hierba", suelo: [GRASS, DIRT], densidad: 0.50, drop: "fiber" },
  DESERT: { kind: "matorral", suelo: [SAND], densidad: 0.16, drop: "fiber" },
  TUNDRA: { kind: "liquen", suelo: [GRASS, DIRT, SNOW], densidad: 0.28, drop: "fiber" },
  VOLCANIC: { kind: "hongo", suelo: [ASH, STONE], densidad: 0.12, drop: "fiber" },
  CRYSTAL: { kind: "cristalillo", suelo: [GRASS, DIRT], densidad: 0.22, drop: "crystal" },
  BARREN: { kind: "hueso", suelo: [STONE, SAND], densidad: 0.07, drop: null },
};

/** Segundos que tarda un arbol plantado en pasar de brote a joven y a adulto. */
export const CRECIMIENTO = [14, 34];

export const BIOMES = {
  PRAIRIE: {id:'PRAIRIE', es:'PRADERA', en:'GRASSLAND', palette:'TEMPLATE'},
  HOT_WASTE: {id:'HOT_WASTE', es:'YERMO ARDIENTE', en:'SCORCHED WASTE', palette:'DESERT'},
  ICE_WASTE: {id:'ICE_WASTE', es:'YERMO GLACIAL', en:'FROZEN WASTE', palette:'TUNDRA'},
  REGOLITH: {id:'REGOLITH', es:'REGOLITO', en:'REGOLITH', palette:'BARREN'},
  TEMPLATE: { id: "TEMPLATE", es: "BOSQUE TEMPLADO", en: "TEMPERATE WOODS", sky: ["#7ec8e3", "#bfe9f7"] },
  DESERT: { id: "DESERT", es: "DESIERTO", en: "DESERT", sky: ["#e8c98a", "#f6e3b8"] },
  TUNDRA: { id: "TUNDRA", es: "TUNDRA", en: "TUNDRA", sky: ["#9fb6d8", "#dbe7f5"] },
  VOLCANIC: { id: "VOLCANIC", es: "VOLCANICO", en: "VOLCANIC", sky: ["#6b3a3a", "#c76a4a"] },
  CRYSTAL: { id: "CRYSTAL", es: "CRISTALINO", en: "CRYSTALLINE", sky: ["#5c4b8a", "#b58ad8"] },
  BARREN: { id: "BARREN", es: "YERMO", en: "BARREN", sky: ["#8a8378", "#cfc7b8"] },
};

/** Tipos de bioma en orden, para la barra de exploracion. */
const BIOME_ORDER = ["TEMPLATE", "DESERT", "TUNDRA", "VOLCANIC", "CRYSTAL", "BARREN"];

export class Planet {
  /**
   * @param {object} opts
   * @param {number} opts.seed semilla de generacion
   * @param {number} [opts.widthTiles] circunferencia en tiles (default 320)
   * @param {number} [opts.airTiles] tiles de cielo sobre el nivel del mar
   * @param {number} [opts.groundTiles] tiles de subsuelo
   * @param {string} [opts.type] 'normal' | 'desert' | 'barren' (planeta totalmente desertico)
   */
  constructor({ seed = 1, widthTiles = 256, baseWidth = widthTiles, airTiles = 150, groundTiles = 84, type = "normal", name = null } = {}) {
    this.seed = seed >>> 0;
    this.widthTiles = widthTiles;
    this.baseWidth = baseWidth;
    this.airTiles = airTiles;
    this.groundTiles = groundTiles;
    this.heightTiles = airTiles + groundTiles;
    this.type = type;
    this.sterile = !!SURVEYS[type]?.sterile;
    this.profile = surfaceProfile(type, this.seed);
    this.name = name || Planet.randomName(this.seed);
    this.width = widthTiles * TILE;
    this.height = this.heightTiles * TILE;
    // El nivel del mar no es un numero fijo: es la altura media del relieve,
    // asi que siempre cae mas o menos a la mitad de las montanas, sea el
    // planeta que sea. Se calcula en generate() al rellenar el heightMap.
    this.seaLevelTile = airTiles;
    this.seaLevel = airTiles * TILE;
    this.tiles = new Uint8Array(widthTiles * this.heightTiles);
    this.heightMap = new Int16Array(widthTiles);
    this.biomeMap = new Array(widthTiles);
    this.surfaceY = new Float32Array(widthTiles);
    // tiles que el jugador ha roto con la Screw-It-All. Se guardan aparte porque el
    // planeta se regenera igual con la misma semilla: solo hay que recordar
    // lo que se ha excavado.
    this.rotos = new Set();
    this.generate();
    this.crustY=this.surfaceY.slice(); // Perfil virgen para reconocer también un pozo abierto por la broca.
  }

  static randomName(seed) {
    const a = ["KEP", "ARC", "VEL", "NOX", "TAR", "ZYX", "ORB", "HEL", "CIN", "MIR", "RAD", "UMB"];
    const b = ["LER", "TOS", "AXI", "EDA", "ORN", "UMA", "YSS", "EON", "IRA", "OSS"];
    const rng = makeRng(seed ^ 0x9e3779b9);
    const n = String(Math.floor(rng() * 899) + 100);
    return a[Math.floor(rng() * a.length)] + b[Math.floor(rng() * b.length)] + "-" + n;
  }

  generate() {
    const { seed, widthTiles, heightTiles, airTiles } = this;
    const rng = makeRng(seed);
    const base = airTiles + 8;
    // relieve alto: diferencia real entre valles y cumbres, para que la linea
    // de nieve corte por arriba y no a media ladera
    const relief = (this.sterile || this.type === "barren") ? 8 : 22;
    /**
     * El relieve y los biomas se miden en "vueltas al planeta", no en tiles.
     * Sin esta escala, un planeta de 704 columnas tendria las mismas montanas
     * y los mismos biomas que uno de 256 repartidos en casi el triple de
     * sitio: es decir, mas estrechos. Con ella, los planetas grandes tienen
     * montañas y biomas MAS ANCHOS, que es lo que se espera de un mundo
     * grande. Las cuevas y los minerales siguen midiendose en tiles: una
     * cueva tiene que ser del mismo tamaño en cualquier planeta.
     */
    // El arco añadido también tiene relieve nuevo: mantener el detalle por columna, no estirar la misma colina.
    const escala = 256 / this.baseWidth, radius=3.1*(widthTiles/this.baseWidth);

    // 1. perfil de superficie + bioma por columna
    for (let x = 0; x < widthTiles; x++) {
      // fBm muestreado en circulo para que el este y el oeste empalmen sin costura
      const u = (x / widthTiles) * Math.PI * 2;
      const cx = Math.cos(u) * radius;
      const cy = Math.sin(u) * radius;
      let h = fbm2(cx, cy, seed, 5, 2.1, 0.5);
      h = Math.pow(h, 1.25);
      const ridges = fbm1(x * 0.06 * escala, seed + 991, 3) * 4;
      const surfaceTile = Math.round(base + (h - 0.5) * 2 * relief + ridges - relief * 0.15);
      // el limite superior deja 20 tiles de montana sobre el nivel del mar;
      // con el tope antiguo (+4) las cumbres salian todas planas
      this.heightMap[x] = clamp(surfaceTile, airTiles - 20, heightTiles - 30);
      this.surfaceY[x] = this.heightMap[x] * TILE;

      if (this.profile) {this.biomeMap[x]=this.profile(x,widthTiles); continue;}
      const temp = fbm1(x * 0.012 * escala + 40, seed + 313, 3);
      const humid = fbm1(x * 0.009 * escala + 90, seed + 727, 3);
      this.biomeMap[x] = this.pickBiome(temp, humid);
    }

    // 1a. suavizado del perfil: con el relieve alto saldrian escalones de dos
    // o tres tiles que el explorador no puede subir. Dos pasadas de 1-2-1
    // dejan las montanas igual pero redondean los resaltos.
    for (let pase = 0; pase < 2; pase++) {
      const src = Int16Array.from(this.heightMap);
      for (let x = 0; x < widthTiles; x++) {
        const a = src[wrap(x - 1, widthTiles)], b = src[x], c = src[wrap(x + 1, widthTiles)];
        this.heightMap[x] = Math.round((a + 2 * b + c) / 4);
      }
    }

    // 1a2. perfil transitable: ningun escalon de mas de dos tiles, que es lo
    // que el explorador salta. Con el relieve alto saldrian paredes de tres y
    // cuatro tiles capaces de cortar el planeta en trozos.
    for (let pase = 0; pase < 8; pase++) {
      for (let x = 0; x < widthTiles; x++) {
        const a = this.heightMap[x];
        const b = this.heightMap[wrap(x + 1, widthTiles)];
        if (b - a > MAX_STEP) this.heightMap[wrap(x + 1, widthTiles)] = a + MAX_STEP;
        else if (a - b > MAX_STEP) this.heightMap[x] = b + MAX_STEP;
      }
    }

    // 1a3. la altura de la superficie se recalcula AQUI, despues de alisar.
    // Antes se guardaba junto al perfil inicial, antes de las pasadas de
    // suavizado y de escalones: quedaba obsoleta y no coincidia con los tiles
    // dibujados (hasta 8 tiles de diferencia). Como surfaceAt() es la que
    // decide donde apoya la nave y el explorador, la nave flotaba.
    for (let x = 0; x < widthTiles; x++) this.surfaceY[x] = this.heightMap[x] * TILE;

    // 1b. nivel del mar = altura media del relieve
    let suma = 0;
    for (let x = 0; x < widthTiles; x++) suma += this.heightMap[x];
    this.seaLevelTile = Math.round(suma / widthTiles);
    this.seaLevel = this.seaLevelTile * TILE;

    // 1c. banda de altitud de cada columna (costa, llano, montana, cumbre)
    this.bandMap = new Array(widthTiles);
    for (let x = 0; x < widthTiles; x++) this.bandMap[x] = this.computeBand(x);

    // 2. relleno de columnas
    for (let x = 0; x < widthTiles; x++) {
      const biome = this.biomeMap[x];
      const band = this.bandMap[x];
      const surface = this.heightMap[x];
      for (let y = 0; y < heightTiles; y++) {
        const idx = y * widthTiles + x;
        if (y < surface) {
          this.tiles[idx] = AIR;
          continue;
        }
        if (y >= heightTiles - 2) {
          this.tiles[idx] = BEDROCK;
          continue;
        }
        const depth = y - surface;
        let t;
        if (depth === 0) {
          t = this.surfaceTileOf(biome, band, x);
        } else if (depth < 2 + (this.noiseAt(x, y, 17) * 3 | 0)) {
          t = this.nearSurfaceTileOf(biome, band);
        } else {
          t = this.deepTileOf(biome, x, y, band);
        }
        // cuevas: nunca en las 3 primeras filas ni en la roca madre
        if (depth > 3 && y < heightTiles - 4) {
          const cave = valueNoise2(x * 0.075, y * 0.11, seed + 4242);
          const cave2 = valueNoise2(x * 0.031, y * 0.043, seed + 8888);
          const density = clamp((cave * 0.62 + cave2 * 0.55) - 0.52, 0, 1);
          if (density > 0.06 + (1 - clamp(depth / 40, 0, 1)) * 0.05) {
            t = AIR;
          }
        }
        this.tiles[idx] = t;
      }
    }

    // 3. vetas de mineral
    this.placeOre(ORE_COPPER, 0.028, seed + 11, 6, 40);
    this.placeOre(ORE_IRON, 0.024, seed + 22, 16, 70);
    this.placeOre(ORE_GOLD, 0.011, seed + 33, 40, 96);
    this.placeOre(CRYSTAL, 0.009, seed + 44, 30, 96);

    // 4. punto de aterrizaje: busca una llanura estable
    this.spawnTileX = this.findFlatSpot();
    this.spawnX = this.spawnTileX * TILE + TILE / 2;
    this.spawnY = this.surfaceY[this.spawnTileX];
    this.rng = rng;

    // 5. vegetacion: va despues del aterrizaje para poder dejarle el sitio
    // despejado, que la nave no aterrice dentro de un bosque
    if (this.sterile) { this.trees=[]; this.plants=[]; this.rebuildTreeIndex(); this.rebuildPlantIndex(); return; }
    this.growTrees();
    this.growPlants();
  }

  /**
   * Rompe un tile con la Screw-It-All. Lo deja en aire, recalcula la altura de esa
   * columna (que es la que decide donde se apoya todo) y lo apunta en la
   * lista de tiles rotos, para que sobreviva al guardado. Devuelve el tile
   * que habia, o null si no se puede romper (aire o roca madre).
   */
  mine(tx, ty) {
    const x = wrap(tx, this.widthTiles);
    if (ty < 0 || ty >= this.heightTiles) return null;
    const idx = ty * this.widthTiles + x;
    const tile = this.tiles[idx];
    if (tile === AIR || tile === BEDROCK) return null;
    this.setTile(x,ty,AIR);
    this.rotos.add(idx);
    this.refreshColumn(x);
    return tile;
  }

  /** Recalcula la altura de una columna: primer tile que no es aire, desde arriba. */
  refreshColumn(x) {
    let y = 0;
    while (y < this.heightTiles && this.tiles[y * this.widthTiles + x] === AIR) y++;
    this.heightMap[x] = y;
    this.surfaceY[x] = y * TILE;
  }

  /** Indexa árboles por columna; las posiciones son estables durante la vida del planeta. */
  rebuildTreeIndex() {
    const index=new Map(),trees=this.trees||[];
    for(let i=0;i<trees.length;i++){
      const tree=trees[i],x=Math.floor(tree.x/TILE);
      let bucket=index.get(x);
      if(!bucket)index.set(x,bucket=[]);
      bucket.push({tree,index:i});
    }
    this.treeIndex=index;this.treeIndexRef=trees;this.treeIndexLength=trees.length;
  }

  ensureTreeIndex() {
    if(this.treeIndexRef!==this.trees||this.treeIndexLength!==this.trees?.length)this.rebuildTreeIndex();
  }

  indexTree(tree,index=this.trees.length-1) {
    // plantar() lo llama después del push: la longitud indexada debe ser el
    // índice de la nueva entrada. Si hay otro cambio pendiente, reconstruir
    // una sola vez (ya incluirá el árbol recién añadido).
    if(this.treeIndexRef!==this.trees||this.treeIndexLength!==index){this.rebuildTreeIndex();return;}
    const x=Math.floor(tree.x/TILE);
    let bucket=this.treeIndex.get(x);
    if(!bucket)this.treeIndex.set(x,bucket=[]);
    bucket.push({tree,index});
    this.treeIndexLength=this.trees.length;
  }

  /** Arboles apoyados en una columna (para tirarlos si se excava por debajo). */
  treesInColumn(tx) {
    if (!this.trees) return [];
    this.ensureTreeIndex();
    const bucket=this.treeIndex.get(wrap(tx,this.widthTiles));
    return bucket?bucket.map(entry=>entry.tree).filter(tree=>!tree.talado):[];
  }

  /**
   * Siembra un arbol en una columna. Arranca como brote y va creciendo solo:
   * devuelve el arbol, o null si ahi no puede arraigar.
   */
  plantar(tx, especie = null) {
    if (this.sterile) return null;
    const x = wrap(tx, this.widthTiles);
    const suelo = this.heightMap[x];
    const regla = TREES[this.biomeMap[x]];
    if (!regla) return null;
    if (!regla.suelo.includes(this.tileAt(x, suelo))) return null;
    if (this.treesInColumn(x).length) return null;
    const rng = makeRng((this.seed ^ (x * 2654435761)) >>> 0);
    const alto = Math.round(regla.bloques * TILE * (0.85 + rng() * 0.3));
    const arbol = {
      x: x * TILE + TILE / 2,
      y: this.surfaceY[x],
      kind: especie || regla.kind,
      bloques: regla.bloques,
      alto,
      ancho: Math.round(alto * (regla.kind === "cactus" ? 0.42 : 0.62)),
      variante: rng(),
      talado: 0,
      fase: 0,
      t: 0,
      plantado: 1,
    };
    this.trees.push(arbol);
    this.indexTree(arbol,this.trees.length-1);
    return arbol;
  }

  /** Los arboles plantados crecen solos con el tiempo de juego. */
  updateTrees(dt) {
    for (const t of this.trees) {
      if (t.fase >= 2 || t.talado) continue;
      t.t += dt;
      const siguiente = CRECIMIENTO[t.fase];
      if (siguiente !== undefined && t.t >= siguiente) {
        t.fase++;
        t.t = 0;
      }
    }
  }

  /** Índice de plantas por columna; como en los árboles, sus x son estables. */
  rebuildPlantIndex() {
    const index=new Map(),plants=this.plants||[];
    for(const plant of plants){
      const x=Math.floor(plant.x/TILE);
      let bucket=index.get(x);
      if(!bucket)index.set(x,bucket=[]);
      bucket.push(plant);
    }
    this.plantIndex=index;this.plantIndexRef=plants;this.plantIndexLength=plants.length;
  }

  ensurePlantIndex() {
    if(this.plantIndexRef!==this.plants||this.plantIndexLength!==this.plants?.length)this.rebuildPlantIndex();
  }

  indexPlant(plant,index=this.plants.length-1) {
    if(this.plantIndexRef!==this.plants||this.plantIndexLength!==index){this.rebuildPlantIndex();return;}
    const x=Math.floor(plant.x/TILE);
    let bucket=this.plantIndex.get(x);
    if(!bucket)this.plantIndex.set(x,bucket=[]);
    bucket.push(plant);this.plantIndexLength=this.plants.length;
  }

  /** Plantas en pie de una columna, en su orden original de dibujo y botín. */
  plantsInColumn(tx) {
    if (!this.plants) return [];
    this.ensurePlantIndex();
    const bucket=this.plantIndex.get(wrap(tx,this.widthTiles));
    return bucket?bucket.filter(plant=>!plant.talado):[];
  }

  /**
   * Vegetacion baja por bioma: hierba, matorrales, liquenes... Se coloca en
   * la superficie, sin estorbar al andar y evitando el sitio de aterrizaje.
   */
  growPlants() {
    const { widthTiles, seed } = this;
    const rng = makeRng((seed ^ 0x9e1a71) >>> 0);
    const despeje = 3;
    const lista = [];
    let ultimo = -99;
    for (let x = 0; x < widthTiles; x++) {
      const regla = PLANTS[this.biomeMap[x]];
      if (!regla || regla.densidad <= 0) continue;
      if (rng() > regla.densidad) continue;
      if (x - ultimo < 2) continue;
      if (Math.abs(wrap(x - this.spawnTileX + widthTiles / 2, widthTiles) - widthTiles / 2) <= despeje) continue;
      const surface = this.heightMap[x];
      if (!regla.suelo.includes(this.tileAt(x, surface))) continue;
      if (Math.abs(this.heightMap[wrap(x - 1, widthTiles)] - surface) > 1) continue;
      if (Math.abs(this.heightMap[wrap(x + 1, widthTiles)] - surface) > 1) continue;
      lista.push({
        x: x * TILE + TILE / 2,
        y: this.surfaceY[x],
        kind: regla.kind,
        drop: regla.drop,
        variante: rng(),
        talado: 0,
      });
      ultimo = x;
    }
    this.plants = lista;
    this.rebuildPlantIndex();
  }

  /**
   * Arboles por bioma. Solo arraigan en suelo blando y en ladera suave: un
   * arbol en una pared de tres tiles quedaria colgado en el aire. Los arboles
   * son decorativos (no estorban al andar) pero se pueden talar.
   */
  growTrees() {
    const { widthTiles, seed } = this;
    const rng = makeRng(seed ^ 0x5eed17);
    const despeje = 5;                       // tiles libres a cada lado del aterrizaje
    const copas = [];
    let ultimo = -99;
    for (let x = 0; x < widthTiles; x++) {
      const regla = TREES[this.biomeMap[x]];
      if (!regla || regla.densidad <= 0) continue;
      if (rng() > regla.densidad) continue;
      if (x - ultimo < 3) continue;          // separacion minima entre troncos
      if (Math.abs(wrap(x - this.spawnTileX + widthTiles / 2, widthTiles) - widthTiles / 2) <= despeje) continue;
      const surface = this.heightMap[x];
      if (!regla.suelo.includes(this.tileAt(x, surface))) continue;
      // ladera suave: el suelo no se puede mover mas de un tile alrededor
      const izq = this.heightMap[wrap(x - 1, widthTiles)];
      const der = this.heightMap[wrap(x + 1, widthTiles)];
      if (Math.abs(izq - surface) > 1 || Math.abs(der - surface) > 1) continue;
      // la altura se mide en bloques, no en pixeles sueltos: un roble mide 4
      // bloques, un abeto 5 y un cactus 3, con un poco de variacion
      const alto = Math.round(regla.bloques * TILE * (0.85 + rng() * 0.3));
      copas.push({
        x: x * TILE + TILE / 2,
        y: this.surfaceY[x],           // base del tronco, apoyada en el suelo
        kind: regla.kind,
        bloques: regla.bloques,
        alto,
        ancho: Math.round(alto * (regla.kind === "cactus" ? 0.42 : 0.62)),
        variante: rng(),
        talado: 0,                     // 0 = en pie, 1 = talado
        fase: 2,                       // 2 = adulto (los del mundo nacen crecidos)
        t: 0,                          // tiempo de crecimiento, solo al plantar
        plantado: 0,
      });
      ultimo = x;
    }
    this.trees = copas;
    this.rebuildTreeIndex();
  }

  /** Arbol en pie mas cercano a una x, consultando solo columnas próximas. */
  treeNear(px, alcance = 22) {
    if (!this.trees || !(alcance >= 0)) return null;
    this.ensureTreeIndex();
    const queryEnd=diagnostics.start("vegetation.treeNear");
    let candidates=[];
    if(alcance>=this.width/2){
      for(let i=0;i<this.trees.length;i++)candidates.push({tree:this.trees[i],index:i});
    }else{
      const center=Math.floor(wrap(px,this.width)/TILE),radius=Math.ceil(alcance/TILE)+1,columns=new Set();
      for(let dx=-radius;dx<=radius;dx++)columns.add(wrap(center+dx,this.widthTiles));
      for(const column of columns){const bucket=this.treeIndex.get(column);if(bucket)for(const entry of bucket)candidates.push(entry);}
    }
    let mejor = null, mejorD = alcance, mejorIndex = Infinity;
    for (const {tree:t,index} of candidates) {
      if (t.talado) continue;
      const d = Math.abs(wrapDelta(px, t.x, this.width));
      // Sin ordenar: a igualdad de distancia gana el índice original menor.
      if (d < mejorD || (mejor !== null && d === mejorD && index < mejorIndex)) {
        mejorD = d; mejor = t; mejorIndex = index;
      }
    }
    if(diagnostics.enabled){diagnostics.add("vegetation.treeNear.total",this.trees.length);diagnostics.add("vegetation.treeNear.candidates",candidates.length);}
    queryEnd?.();
    return mejor;
  }

  /** Elevacion de una columna en tiles sobre el nivel del mar (negativo = hundida). */
  elevationAt(x) { return this.seaLevelTile - this.heightMap[x]; }

  /** Altura a la que nieva en este bioma. */
  snowLine(biome) { return SNOW_LINE[biome] ?? SNOW_LINE.TEMPLATE; }

  /**
   * Banda de altitud de una columna. La nieve se deshilacha con ruido en los
   * SNOW_BLEND tiles anteriores a la linea, para que la cumbre no termine en
   * una linea recta.
   */
  computeBand(x) {
    const elev = this.elevationAt(x);
    const line = this.snowLine(this.biomeMap[x]);
    if (Number.isFinite(line)) {
      const cerca = line - elev;                       // >0 = por debajo de la linea
      if (cerca <= SNOW_BLEND) {
        const umbral = clamp(cerca / SNOW_BLEND, 0, 1) * 0.85;
        if (this.noiseAt(x, 7, 71) > umbral) return BAND.PEAK;
      }
    }
    if (elev >= ROCK_LINE) return BAND.HIGH;
    return BAND.LOW;
  }

  noiseAt(x, y, s) {
    return valueNoise2(x * 0.21, y * 0.21, this.seed + s);
  }

  /**
   * Tile de superficie. Manda la banda de altitud: nieve en las cumbres, roca
   * suelta en la montana, arena en la costa y el tile del bioma en el llano.
   */
  surfaceTileOf(biome, band, x) {
    if (biome === 'HOT_WASTE') return this.noiseAt(x,2,559)>.68 ? STONE : SAND;
    if (biome === 'ICE_WASTE') return this.noiseAt(x,2,559)>.78 ? ICE : SNOW;
    if (biome === 'REGOLITH') return STONE;
    if (band === BAND.PEAK) return SNOW;
    if (band === BAND.HIGH && this.noiseAt(x, this.heightMap[x], 61) > 0.62) return STONE;
    switch (biome) {
      case "DESERT": return SAND;
      case "VOLCANIC": return ASH;
      case "BARREN": return STONE;
      default: return GRASS;
    }
  }

  nearSurfaceTileOf(biome, band) {
    if (biome === 'HOT_WASTE') return SANDSTONE;
    if (biome === 'ICE_WASTE') return ICE;
    if (biome === 'REGOLITH') return STONE;
    if (band === BAND.PEAK) return biome === "TUNDRA" ? ICE : DIRT;
    switch (biome) {
      case "DESERT": return SAND;
      case "TUNDRA": return DIRT;
      case "VOLCANIC": return ASH;
      case "BARREN": return STONE;
      default: return DIRT;
    }
  }

  deepTileOf(biome, x, y, band) {
    const n = this.noiseAt(x, y, 5);
    if (biome === 'ICE_WASTE') return n > .70 ? ICE : STONE;
    if (biome === 'HOT_WASTE') return n > .55 ? SANDSTONE : STONE;
    if (biome === "DESERT") return n > 0.72 ? SANDSTONE : SAND;
    // bajo una cumbre el subsuelo esta helado: mas hielo cuanto mas arriba
    if (biome === "TUNDRA") return n > (band === BAND.PEAK ? 0.55 : 0.82) ? ICE : STONE;
    if (biome === "VOLCANIC") return n > 0.7 ? STONE : ASH;
    if (biome === "CRYSTAL") return STONE;
    if (biome === "BARREN") return STONE;
    return STONE;
  }

  placeOre(type, chance, seed, minDepth, maxDepth) {
    const rng = makeRng(seed);
    const blobs = Math.floor(this.widthTiles * this.groundTiles * chance * 0.02);
    for (let i = 0; i < blobs; i++) {
      const x = Math.floor(rng() * this.widthTiles);
      const surface = this.heightMap[x];
      const y = surface + minDepth + Math.floor(rng() * (maxDepth - minDepth));
      if (y >= this.heightTiles - 3) continue;
      const size = 2 + Math.floor(rng() * 4);
      for (let k = 0; k < size; k++) {
        const ox = wrap(x + Math.floor((rng() - 0.5) * 4), this.widthTiles);
        const oy = y + Math.floor((rng() - 0.5) * 4);
        if (oy < 0 || oy >= this.heightTiles - 3) continue;
        const idx = oy * this.widthTiles + ox;
        if (this.tiles[idx] === STONE || this.tiles[idx] === SANDSTONE || this.tiles[idx] === ASH) {
          this.tiles[idx] = type;
        }
      }
    }
  }

  /**
   * Punto de aterrizaje: llano, y preferiblemente cerca del nivel del mar,
   * para no aparecer en una cumbre nevada ni en el fondo de una hondonada.
   */
  findFlatSpot() {
    let best = 0, bestScore = Infinity;
    for (let x = 0; x < this.widthTiles; x++) {
      if (this.bandMap[x] === BAND.PEAK) continue;
      let score = Math.abs(this.elevationAt(x)) * 0.4;
      for (let k = -3; k <= 3; k++) {
        const xx = wrap(x + k, this.widthTiles);
        score += Math.abs(this.heightMap[xx] - this.heightMap[x]);
      }
      if (score < bestScore) { bestScore = score; best = x; }
    }
    return best;
  }

  pickBiome(temp, humid) {
    if (this.type === "desert") return "DESERT";
    if (this.type === "barren") return "BARREN";
    if (temp > 0.70 && humid < 0.45) return "DESERT";
    if (temp < 0.30) return "TUNDRA";
    if (temp > 0.78) return "VOLCANIC";
    if (humid > 0.72 && temp > 0.55) return "CRYSTAL";
    if (humid < 0.22) return "BARREN";
    return "TEMPLATE";
  }

  /** Tile en coordenadas de tile (con envuelta en x). */
  tileAt(tx, ty) {
    if (ty < 0 || ty >= this.heightTiles) return ty < 0 ? AIR : BEDROCK;
    return this.tiles[ty * this.widthTiles + wrap(tx, this.widthTiles)];
  }

  /** Tile en coordenadas de pixel del mundo. */
  tileAtPx(px, py) {
    return this.tileAt(Math.floor(px / TILE), Math.floor(py / TILE));
  }

  setTile(tx, ty, value) {
    if (ty < 0 || ty >= this.heightTiles) return;
    const x=wrap(tx,this.widthTiles),i=ty*this.widthTiles+x;
    if(this.tiles[i]===value)return;
    this.tiles[i]=value;this.onArtEdit?.(x,ty);
    this.sheet?.terrain(x,ty);
    if(value===AIR) {this.water?.opened(i);this.lava?.opened(i);}
  }

  /** Altura de la superficie (px) en una x del mundo, con envuelta. */
  surfaceAt(px) {
    const tx = Math.floor(wrap(px, this.width) / TILE);
    return this.surfaceY[tx];
  }

  biomeAt(px) {
    const tx = Math.floor(wrap(px, this.width) / TILE);
    return this.biomeMap[tx];
  }

  /** Cuevas naturales originales, reproducidas desde la misma semilla y el mismo
   * campo de ruido que generate(). No confunde los túneles excavados con cavernas. */
  naturalCaveAt(tx, ty) {
    const x = wrap(Math.floor(tx), this.widthTiles), y = Math.floor(ty);
    if (y < 0 || y >= this.heightTiles - 4) return false;
    const crust = this.crustY ? Math.floor(this.crustY[x] / TILE) : this.heightMap[x];
    const depth = y - crust;
    if (depth <= 3) return false;
    const cave = valueNoise2(x * 0.075, y * 0.11, this.seed + 4242),
      cave2 = valueNoise2(x * 0.031, y * 0.043, this.seed + 8888),
      density = clamp((cave * 0.62 + cave2 * 0.55) - 0.52, 0, 1);
    return density > 0.06 + (1 - clamp(depth / 40, 0, 1)) * 0.05;
  }

  /**
   * Bioma de un punto, pero mezclado con el vecino: mira unas columnas a cada
   * lado y devuelve los dos biomas que mas pesan y cuanto pesa el segundo
   * (`t`, de 0 a 0.5). Con esto el cielo, las nubes y el clima se funden
   * cuando te acercas a una frontera en vez de cambiar de golpe.
   */
  biomeBlendAt(px, radio = 8) {
    const ancho = this.width;
    const x = wrap(px, ancho);
    const R = radio * TILE;
    const pesos = new Map();
    const desde = Math.floor((x - R) / TILE), hasta = Math.floor((x + R) / TILE);
    for (let i = desde; i <= hasta; i++) {
      const c = wrap(i, this.widthTiles);
      let d = Math.abs((c + 0.5) * TILE - x);
      if (d > ancho / 2) d = ancho - d;        // el planeta se cierra sobre si
      if (d >= R) continue;
      const b = this.biomeMap[c];
      pesos.set(b, (pesos.get(b) || 0) + (1 - d / R));
    }
    // Sort estable y selección de dos máximos equivalen si los empates conservan
    // la primera inserción. Así evitamos el array completo y la ordenación.
    let first = null, second = null;
    for (const entry of pesos) {
      if (first === null || entry[1] > first[1]) { second = first; first = entry; }
      else if (second === null || entry[1] > second[1]) second = entry;
    }
    const a = first ? first[0] : this.biomeMap[0];
    const b = second ? second[0] : a;
    // en el mismo sitio de la frontera los dos pesan lo mismo (t = 0.5), asi
    // que da igual cual vaya primero: el color no salta al cruzar
    const t = second ? clamp(second[1] / (first[1] + second[1]), 0, 0.5) : 0;
    return { a, b, t };
  }

  isSolidAt(px, py) {
    return this.tileAtPx(px, py) !== AIR;
  }

  /** Porcentaje de circunferencia explorada dado un conjunto de columnas visitadas. */
  exploredPercent(visited) {
    return clamp(visited / this.widthTiles, 0, 1);
  }

  biomeOrder() { return this.profile ? [...new Set(this.biomeMap)] : BIOME_ORDER.slice(); }
}
