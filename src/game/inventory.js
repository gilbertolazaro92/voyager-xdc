/**
 * Contenedor de pilas: mochila del explorador o bodega independiente de Alondra.
 *
 * Es un saco de 16 huecos y cada hueco admite hasta 64 unidades de un mismo
 * material (como una mochila de Minecraft): 16 x 64 = 1024 objetos como
 * maximo. La bodega utiliza estos mismos límites por hueco, pero dispone de 32. Cuando un material no cabe en el hueco a medias, se abre otro
 * hueco nuevo; cuando el saco esta lleno, lo que sobre se pierde y quien
 * llama a `add` recibe cuantas unidades han cabido de verdad.
 *
 * El formato de guardado lleva numero de version: las partidas guardadas con
 * la version anterior (un numero por material) se siguen cargando bien.
 */
export const STACK = 64;

/** Numero de huecos del saco. */
export const SLOT_COUNT = 16;
export const CARGO_SLOTS = 32;

/** Catalogo de materiales. `color` es el que se dibuja en la rejilla. */
export const ITEMS = {
  shrikeModule:{es:"MÓDULO ALCAUDÓN",en:"ALCAUDÓN MODULE",cat:"tech",color:"#eab37e",desc:{es:"AC-01 plegado. En la cabina de Alondra elige Instalar: incluye 18 disparos láser y 3 misiles.",en:"Folded AC-01. Choose Install aboard Alondra. Includes 18 laser rounds and 3 missiles."}},
  reactorCore:{es:"NÚCLEO RI-01",en:"RI-01 CORE",cat:"tech",color:"#eca56b",desc:{es:"Pieza del reactor interestelar. A bordo de Alondra, selecciónala y elige Instalar.",en:"Interstellar reactor component. Aboard Alondra, select it and choose Install."}},
  termoxita: {es:"TERMOXITA",en:"THERMOXITE",color:"#ee5750",cat:"mineral",desc:{es:"Cristal de planetas calientes. ORBE vende 20 por 10 créditos y canjea 4 por 1 CR. Recarga el RI-01 desde Sistemas.",en:"Crystal from hot planets. ORBE sells 20 for 10 credits and trades 4 per CR. Recharge the RI-01 in Systems."}},
  vesperita: {es:"VESPERITA",en:"VESPERITE",color:"#50c5b3",cat:"mineral",desc:{es:"Geoda rara de las paredes de cuevas profundas. ORBE canjea 4 unidades por 1 CR.",en:"Rare geode found in deep cave walls. ORBE trades 4 units for 1 CR."}},
  scrap: {
    es:"CHATARRA",en:"SCRAP",color:"#d6ad79",cat:"tech",
    desc:{es:"Restos de patrullas y guardianes. ORBE da 1 crédito por pieza.",en:"Patrol and guardian scrap. ORBE pays 1 credit per piece."},
  },
  iolite: {
    es: "ESQUIRLA DE IOLITA",
    en: "IOLITE SHARD",
    color: "#bd70ec",
    cat: "mineral",
    desc: {
      es: "Se usa en A-01. ORBE cambia 3 esquirlas por 1 crédito. Busca las vetas ricas en los yermos.",
      en: "Tender at A-01. Trade 3 shards for 1 credit at ORBE. Look for rich outcrops on wasteland planets.",
    },
  },
  habkit: {
    es: "MALETÍN N-01",
    en: "N-01 FIELD KIT",
    color: "#e1c6a1",
    cat: "tech",
    desc: {
      es: "Un puesto por mundo. Usa Montar en la superficie.",
      en: "One outpost per world. Deploy on the surface.",
    },
  },
  dirt: {
    es: "TIERRA",
    en: "SOIL",
    color: "#8a6a44",
    cat: "bio",
    desc: { es: "Sustrato fertil y sedimentos.", en: "Fertile soil and planetary sediments." },
  },
  stone: {
    es: "PIEDRA",
    en: "STONE",
    color: "#9aa3b0",
    cat: "mineral",
    desc: { es: "Roca solida para construccion.", en: "Standard rock for construction." },
  },
  wood: {
    es: "MADERA",
    en: "WOOD",
    color: "#b5813f",
    cat: "bio",
    desc: { es: "Troncos de arboles alienigenas.", en: "Lumber harvested from alien flora." },
  },
  fiber: {
    es: "FIBRA",
    en: "FIBRE",
    color: "#8fbf6a",
    cat: "bio",
    desc: { es: "Materia vegetal flexible.", en: "Pliable organic planetary fiber." },
  },
  crystal: {
    es: "CRISTAL",
    en: "CRYSTAL",
    color: "#b58ad8",
    cat: "mineral",
    desc: { es: "Mineral resonante de energia.", en: "Energy-resonant crystal mineral." },
  },
  seeds: {
    es: "SEMILLAS",
    en: "SEEDS",
    color: "#a8d878",
    cat: "bio",
    desc: { es: "Planta arboles en terreno fertil.", en: "Plantable seeds for new trees." },
  },
  copper: {
    es: "COBRE",
    en: "COPPER",
    color: "#d97443",
    cat: "mineral",
    desc: { es: "1 por enemigo. En ORBE: compra 1 por 1 CR; vende 2 por 1 CR. Para el AC-01 y el casco.", en: "1 per enemy. At ORBE: buy 1 for 1 CR; sell 2 for 1 CR. Used for the AC-01 and hull." },
  },
  iron: {
    es: "HIERRO",
    en: "IRON",
    color: "#b8bcc7",
    cat: "mineral",
    desc: { es: "1 por enemigo. En ORBE: compra 1 por 2 CR; vende 1 por 1 CR. Para el AC-01 y el casco.", en: "1 per enemy. At ORBE: buy 1 for 2 CR; sell 1 for 1 CR. Used for the AC-01 and hull." },
  },
  gold: {
    es: "ORO",
    en: "GOLD",
    color: "#ffd54f",
    cat: "mineral",
    desc: { es: "Metal superconductor valioso. En ORBE: vende 1 por 1 CR.", en: "Valuable superconducting metal. At ORBE: sell 1 for 1 CR." },
  },
  alloy: {
    es: "ALEACION",
    en: "ALLOY",
    color: "#7ee7ef",
    cat: "tech",
    desc: { es: "Compuesto aeroespacial resistente.", en: "Advanced aerospace composite." },
  },
  fuel: {
    es: "COMBUSTIBLE",
    en: "FUEL CELL",
    color: "#ff9f43",
    cat: "tech",
    desc: { es: "Celula de plasma para propulsion.", en: "Plasma power cell for thrusters." },
  },
  bio: {
    es: "BIOMASA",
    en: "BIOMASS",
    color: "#78d669",
    cat: "bio",
    desc: { es: "Muestra organica del ecosistema.", en: "Harvested alien bio-samples." },
  },
};

export const ITEM_IDS = Object.keys(ITEMS);
// El orden de las categorías es estable. Dentro de cada una se usa el nombre visible.
const CATEGORY_ORDER = { bio: 0, mineral: 1, tech: 2 };

/** Capacidad total del saco en unidades. */
export const CAPACIDAD = SLOT_COUNT * STACK;

export class Inventory {
  constructor(data = null, size = SLOT_COUNT) {
    this.size = size === CARGO_SLOTS || size === 8 ? size : SLOT_COUNT;
    this.slots = new Array(this.size).fill(null);
    if (data) this.load(data);
  }

  /** Unidades que hay de un material, contando todos los huecos. */
  count(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.n;
    return n;
  }

  has(id, n = 1) {
    return this.count(id) >= n;
  }

  /** Cuantas unidades caben todavia (contando huecos libres). */
  room(id, protect = false) {
    if (!Object.prototype.hasOwnProperty.call(ITEMS, id)) return 0;
    let libres = 0;
    for (const s of this.slots) {
      if (!s) libres += STACK;
      else if (s.id === id && !(protect && s.fav)) libres += STACK - s.n;
    }
    return libres;
  }

  estaLleno() {
    return this.slots.every((s) => s && s.n >= STACK);
  }

  /**
   * Mete n unidades y devuelve cuantas han cabido de verdad. Primero rellena
   * los huecos que ya llevan ese material y solo despues ocupa huecos vacios.
   */
  add(id, n = 1, protect = false) {
    if (!Object.prototype.hasOwnProperty.call(ITEMS, id) || !Number.isSafeInteger(n) || n <= 0) return 0;
    let porMeter = Math.floor(n);
    for (const s of this.slots) {
      if (porMeter <= 0) break;
      if (!s || s.id !== id || (protect && s.fav)) continue;
      const cabe = Math.min(STACK - s.n, porMeter);
      s.n += cabe;
      porMeter -= cabe;
    }
    for (let i = 0; i < this.slots.length && porMeter > 0; i++) {
      if (this.slots[i]) continue;
      const cabe = Math.min(STACK, porMeter);
      this.slots[i] = { id, n: cabe };
      porMeter -= cabe;
    }
    if(porMeter<n)this.stockChanged?.();
    return Math.floor(n) - porMeter;
  }

  /**
   * Comprueba una recogida completa sin modificar el saco. La simulación
   * comparte los huecos entre materiales: sumar los `room()` de cada uno por
   * separado podría prometer el mismo hueco libre dos veces.
   */
  canAddAll(drops, protect = false) {
    if (!Array.isArray(drops)) return false;
    const copy = new Inventory(null, this.size);
    copy.slots = this.slots.map((s) => (s ? { ...s } : null));
    for (const drop of drops) {
      if (!drop || !Number.isSafeInteger(drop.n) || drop.n <= 0 ||
          copy.add(drop.id, drop.n, protect) !== drop.n) return false;
    }
    return true;
  }

  /** Añade una recogida sólo si cabe entera; devuelve false sin tocar el saco. */
  addAll(drops, protect = false) {
    if (!this.canAddAll(drops, protect)) return false;
    for (const drop of drops) this.add(drop.id, drop.n, protect);
    return true;
  }

  /** Mover dentro del mismo contenedor; sólo se permutan dos pilas completas. */
  move(from, to, qty) {
    const slots = this.slots;
    if (
      ![from, to, qty].every(Number.isSafeInteger) ||
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= slots.length ||
      to >= slots.length ||
      qty < 1
    )
      return 0;
    const a = slots[from],
      b = slots[to];
    if (!a) return 0;
    let n = Math.min(qty, a.n);
    if (b && b.id !== a.id) {
      if (n !== a.n) return 0;
      slots[from] = b;
      slots[to] = a;
      return n;
    }
    if (b) n = Math.min(n, STACK - b.n);
    if (!n) return 0;
    if (b) b.n += n;
    else slots[to] = { id: a.id, n };
    // Dividir o reunir manualmente nunca quita protección a las unidades movidas.
    if (a.fav) slots[to].fav = true;
    a.n -= n;
    if (!a.n) slots[from] = null;
    return n;
  }
  removeAt(i, id, n) {
    const a = this.slots[i];
    if (!Number.isSafeInteger(i) || !a || a.id !== id || !Number.isSafeInteger(n) || n < 1 || a.n < n)
      return false;
    a.n -= n;
    if (!a.n) this.slots[i] = null;
    return true;
  }

  /** Transferencia manual entre contenedores. Nadie llama desde una recogida o un tick.
   * Primero se obtiene la cantidad real admitida, luego se descuenta sólo del hueco ofrecido. */
  transferAt(i, to, qty) {
    const a = this.slots[i];
    if (
      !Number.isSafeInteger(i) ||
      !Number.isSafeInteger(qty) ||
      qty < 1 ||
      !(to instanceof Inventory) ||
      to === this ||
      !a ||
      a.fav
    )
      return 0;
    const accepted = to.add(a.id, Math.min(a.n, qty), true);
    if (accepted) this.removeAt(i, a.id, accepted);
    return accepted;
  }
  favorite(i) {
    const a = this.slots[i];
    if (!Number.isSafeInteger(i) || !a) return false;
    if (a.fav) delete a.fav;
    else a.fav = true;
    return !!a.fav;
  }
  /** Orden explícita: consolida unidades sueltas; nunca toca una pila marcada, ni la rellena. */
  organize(lang = "es") {
    const open = [],
      totals = new Map();
    this.slots.forEach((a, i) => {
      if (a?.fav) return;
      open.push(i);
      if (a) totals.set(a.id, (totals.get(a.id) || 0) + a.n);
    });
    const ids = Array.from(totals.keys()).sort((a, b) => {
      const x = ITEMS[a],
        y = ITEMS[b],
        diff = CATEGORY_ORDER[x.cat] - CATEGORY_ORDER[y.cat];
      if (diff) return diff;
      const k = lang === "en" ? "en" : "es";
      return x[k] < y[k] ? -1 : x[k] > y[k] ? 1 : 0;
    });
    let j = 0;
    for (const id of ids) {
      let n = totals.get(id);
      while (n) {
        const qty = Math.min(n, STACK);
        this.slots[open[j++]] = { id, n: qty };
        n -= qty;
      }
    }
    while (j < open.length) this.slots[open[j++]] = null;
  }

  /** Gasta n unidades. Devuelve false si no hay bastantes (y no gasta nada). */
  remove(id, n = 1) {
    if (
      !Object.prototype.hasOwnProperty.call(ITEMS, id) ||
      !Number.isSafeInteger(n) ||
      n < 1 ||
      this.count(id) < n
    )
      return false;
    let porQuitar = n;
    // se gastan primero las pilas parciales para liberar sitio antes
    for (let pasada = 0; pasada < 2 && porQuitar > 0; pasada++) {
      for (const s of this.slots) {
        if (porQuitar <= 0) break;
        if (!s || s.id !== id) continue;
        if (pasada === 0 && s.n >= STACK) continue;
        const quita = Math.min(s.n, porQuitar);
        s.n -= quita;
        porQuitar -= quita;
        if (s.n <= 0) this.slots[this.slots.indexOf(s)] = null;
      }
    }
    return true;
  }

  /** Filas para la interfaz: un material por fila, con el total y los huecos que ocupa. */
  entries() {
    const totales = new Map();
    for (const s of this.slots) {
      if (!s) continue;
      totales.set(s.id, (totales.get(s.id) || 0) + s.n);
    }
    return ITEM_IDS.map((id) => ({
      id,
      count: totales.get(id) || 0,
      label: ITEMS[id],
      color: ITEMS[id].color,
      max: this.size * STACK,
      huecos: this.slots.filter((s) => s?.id === id).length,
    }));
  }

  /** Materiales que se llevan encima (para dibujar un resumen en el HUD). */
  carried() {
    return this.entries().filter((e) => e.count > 0);
  }

  total() {
    let n = 0;
    for (const s of this.slots) if (s) n += s.n;
    return n;
  }

  /** Huecos ocupados (para el contador del panel). */
  usados() {
    let n = 0;
    for (const s of this.slots) if (s && s.n > 0) n++;
    return n;
  }

  toJSON() {
    return {
      v: 3,
      favorites: this.slots.map((a, i) => (a?.fav ? i : -1)).filter((i) => i >= 0),
      slots: this.slots.map((s) => (s && s.n > 0 ? s.id + ":" + s.n : null)),
    };
  }

  /**
   * Carga el saco. Acepta el formato nuevo (v2, huecos) y el antiguo de la
   * 0.4.x (un numero por material), para que las partidas viejas sigan
   * funcionando. Lo que no quepa se descarta.
   */
  load(data) {
    this.stockChanged?.();
    this.slots = new Array(this.size).fill(null);
    if (!data) return;
    if (Array.isArray(data.slots)) {
      for (let i = 0; i < this.size; i++) {
        const txt = data.slots[i];
        if (typeof txt !== "string") continue;
        const sep = txt.lastIndexOf(":");
        const id = txt.slice(0, sep);
        const n = parseInt(txt.slice(sep + 1), 10);
        if (Object.prototype.hasOwnProperty.call(ITEMS, id) && Number.isFinite(n) && n > 0) {
          this.slots[i] = { id, n: Math.min(STACK, n) };
        }
      }
      if (Array.isArray(data.favorites))
        for (const i of data.favorites) {
          if (Number.isSafeInteger(i) && this.slots[i]) this.slots[i].fav = true;
        }
      return;
    }
    // formato antiguo: { wood: 12, stone: 3 }
    for (const id of ITEM_IDS) {
      const v = Number(data[id]);
      if (Number.isFinite(v) && v > 0) this.add(id, Math.floor(v));
    }
  }
}
