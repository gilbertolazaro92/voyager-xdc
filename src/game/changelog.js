/**
 * Historial editable de versiones de VOYAGER, conservado como referencia y para
 * pruebas de compatibilidad. En 1.8.5 no se incluye en make.py SOURCES ni se
 * muestra en el menú; las entradas históricas no describen el paquete actual.
 */

export const CHANGELOG = [
  {
    version: "1.8.5",
    name: { es: "Edición web estática para navegador", en: "Static Web Edition for Browsers" },
    date: "16 Dec 2026",
    changes: {
      es: [
        "make.py genera además build/voyager-web.zip con el mismo HTML, arte, audio, MIDI/SF3 y licencias que el XDC, más serve.py y instrucciones LEEME.md.",
        "serve.py limita la escucha a 127.0.0.1 y no requiere dependencias; un webxdc.js vacío evita errores de carga. La edición web es individual y conserva guardados locales e importación/exportación JSON.",
        "CI y release verifican ambos contenedores y preparan XDC, ZIP web y SHA-256. Void i686, navegador físico, AudioWorklet, escucha y rendimiento real siguen pendientes de validación.",
      ],
      en: [
        "make.py now also builds build/voyager-web.zip with the same HTML, art, audio, MIDI/SF3 and licenses as the XDC, plus serve.py and LEEME.md instructions.",
        "serve.py listens only on 127.0.0.1 and needs no dependencies; an empty webxdc.js prevents loading errors. The web edition is single-player and keeps local saves plus JSON import/export.",
        "CI and release verify both containers and prepare XDC, web ZIP and SHA-256 assets. Void i686, physical browsers, AudioWorklet, listening and real performance remain unvalidated.",
      ],
    },
  },
  {
    version: "1.8.4",
    name: { es: "Optimización de texto, biomas y consultas de flora", en: "Text, Biome & Flora Query Optimization" },
    date: "16 Dec 2026",
    changes: {
      es: [
        "El texto bitmap cachea glifos normalizados y agrupa trazos horizontales en contextos seguros, conservando acentos, alfa, transformaciones y el recorrido píxel a píxel como fallback.",
        "La mezcla de biomas y las consultas espaciales y de flora reducen trabajo repetido, con pruebas de equivalencia, selección, orden y estado.",
        "Se añaden regresiones específicas y un banco A/B de coste; la documentación y la versión se sincronizan para esta entrega.",
      ],
      en: [
        "Bitmap text caches normalized glyphs and merges horizontal runs in safe contexts, preserving accents, alpha, transforms, and the pixel-by-pixel fallback path.",
        "Biome blending and spatial/flora queries reduce repeated work, with equivalence, selection, ordering, and state regression tests.",
        "Specific regressions and an A/B cost benchmark are added; documentation and the version are synchronized for this release.",
      ],
    },
  },
  {
    version: "1.8.3",
    name: { es: "Robustez MIDI, pruebas web y documentación", en: "MIDI Robustness, Web Tests & Documentation" },
    date: "21 Dec 2026",
    changes: {
      es: [
        "La intro coordina la carga asíncrona MIDI, reinicia su estado al repetir, invalida cargas al cambiar de AudioContext y calcula posición y fundido con AudioContext.currentTime; los fallos conservan el respaldo procedural.",
        "compress_sf3.py registra el SF3 final, su hash, calidad y el SF2 intermedio. Cuatro arneses web extraen el XDC completo y sirven sus assets relativos offline, incluido el iframe aislado.",
        "Documentación y créditos actualizados a 146 recursos, 13 MIDI y SF3. Se retiran dos informes y nueve utilidades/pruebas 0.x aprobadas, conservando ZIP fuente, fixtures y compatibilidad histórica.",
      ],
      en: [
        "The intro coordinates asynchronous MIDI loading, resets when replaying, invalidates loads across AudioContext changes, and uses AudioContext.currentTime for position and fades; failures retain procedural fallback.",
        "compress_sf3.py records the final SF3, its hash, quality, and the intermediate SF2. Four web harnesses extract the complete XDC and serve relative assets offline, including the sandboxed iframe.",
        "Documentation and credits updated for 146 assets, 13 MIDI tracks, and SF3. Two reports and nine approved 0.x utilities/tests were removed while preserving source ZIPs, fixtures, and historical compatibility.",
      ],
    },
  },
  {
    version: "1.8.2",
    name: { es: "Correcciones de botín, guardados y presentación", en: "Harvest, Save & Intro Fixes" },
    date: "16 Dec 2026",
    changes: {
      es: [
        "La recolección de flora y la excavación comprueban la capacidad conjunta antes de mutar el mundo: si no caben todos los recursos, no se tala, recoge ni excava.",
        "Continuar selecciona sólo partidas compatibles, sin que versiones futuras o inválidas oculten una válida. Los nuevos guardados no heredan relojes futuros y conservan el orden de escrituras en el mismo milisegundo.",
        "La música de introducción usa el respaldo procedural ante fallos de carga o reproducción MIDI, manteniendo el avance de la presentación.",
      ],
      en: [
        "Flora harvesting and excavation check shared capacity before mutating the world: if every resource does not fit, nothing is chopped, gathered, or excavated.",
        "Continue only selects compatible saves, without future or invalid versions hiding a valid one. New saves do not inherit future clocks and preserve same-millisecond write ordering.",
        "Intro music uses procedural fallback after MIDI loading or playback failures while the presentation keeps advancing.",
      ],
    },
  },
  {
    version: "1.8.1",
    name: { es: "Audio de jugabilidad, transformación y compresión universal", en: "Gameplay Audio, Morph Sequence & Universal Compression" },
    date: "16 Dec 2026",
    changes: {
      es: [
        "146 recursos de audio licenciados (145 CC0 1.0/dominio público y 1 CC-BY 4.0 windPass): añade rayo continuo SIA (drillBeam), minado diferenciado por material, salpicaduras/daño térmico de agua y lava, salto warp y secuencia mecánica de 6 cues para la transformación Alondra ↔ Alcaudón.",
        "13 partituras MIDI originales con la nueva pista de combate orbital combat.mid (150 BPM, 25,60 s en loop) y respaldo procedural.",
        "Compresión universal para iOS, Android y escritorio: voyager-gm.sf3 (Ogg Vorbis decodificado con stb_vorbis WASM en spessasynth_processor), effects/tones/beds en MP3 mono (conservando uiTick.wav y jetOff.wav por ser más pequeños) y voyager.xdc reducido de 11,46 MiB a 2,76 MiB (−76 %).",
      ],
      en: [
        "146 licensed audio assets (145 CC0 1.0/public domain and 1 CC-BY 4.0 windPass): adds continuous SIA beam (drillBeam), per-material mining, water/lava splashes and burn, warp travel/arrival, and a 6-cue mechanical sequence for the Alondra ↔ Alcaudón transformation.",
        "13 original MIDI scores adding orbital combat track combat.mid (150 BPM, 25.60 s loop) with procedural fallback.",
        "Universal compression for iOS, Android, and desktop: voyager-gm.sf3 (Ogg Vorbis decoded via embedded stb_vorbis WASM inside spessasynth_processor), mono MP3 effects/tones/beds (keeping uiTick.wav and jetOff.wav where smaller), shrinking voyager.xdc from 11.46 MiB to 2.76 MiB (−76%).",
      ],
    },
  },
  {
    version: "1.8.0",
    name: { es: "Audio y música offline", en: "Offline Audio & Music" },
    date: "16 Dec 2026",
    changes: {
      es: [
        "124 recursos de audio licenciados en mono: 100/100 efectos nombrados, 3/3 camas continuas y 21 clips para las 50 llamadas activas de audio.tone() en 13 módulos (123 CC0 1.0 y 1 CC-BY 4.0 windPass con créditos incluidos).",
        "Música MIDI/GM offline con 12 partituras propias, SoundFont recortado FluidR3 GM (MIT, PCM16) y spessasynth_lib (Apache-2.0), con respaldo automático al sintetizador procedural.",
        "Cargador offline endurecido con validación SHA-256 de salida, comprobación de licencias y degradación segura sin red ni errores en frío.",
      ],
      en: [
        "124 licensed mono audio assets: 100/100 named effects, 3/3 continuous beds, and 21 clips covering all 50 active audio.tone() calls across 13 modules (123 CC0 1.0 and 1 CC-BY 4.0 windPass with bundled credits).",
        "Offline MIDI/GM music with 12 original scores, trimmed FluidR3 GM SoundFont (MIT, PCM16), and spessasynth_lib (Apache-2.0), with automatic fallback to procedural synthesis.",
        "Hardened offline loader with output SHA-256 verification, license checks, and safe fallback on cold start or decode errors.",
      ],
    },
  },
  {
    version: "1.7.57",
    name: { es: "Lema de la portada", en: "Title-Screen Tagline" },
    date: "18 Nov 2026",
    changes: {
      es: ["La esquina superior izquierda del menú principal muestra el lema de VOYAGER: «Descubre el universo», en lugar de la etiqueta obsoleta «1.6»."],
      en: ["The top-left corner of the main menu now shows VOYAGER’s tagline, ‘Discover the universe’, instead of the obsolete ‘1.6’ label."],
    },
  },
  {
    version: "1.7.56",
    name: { es: "Haz exterior de linterna", en: "Outdoor Headlamp Beam" },
    date: "18 Nov 2026",
    changes: {
      es: ["La linterna proyecta su haz también en la superficie de planetas de baja luminosidad durante el día; el resplandor del traje ya no queda como único efecto."],
      en: ["The headlamp now projects its beam on low-luminosity planetary surfaces during daytime; the suit glow is no longer the only visible effect."],
    },
  },
  {
    version: "1.7.55",
    name: { es: "Proximidad de árboles por columnas", en: "Column-Based Tree Proximity" },
    date: "18 Nov 2026",
    changes: {
      es: ["Las consultas de árboles cercanos y de los árboles que sostienen una columna usan el índice espacial por columnas; el desempate conserva el orden original. El índice se actualiza al plantar y se reconstruye si cambia la colección."],
      en: ["Nearby-tree and trees-supporting-a-column queries use the spatial column index; ties preserve original order. The index updates on planting and rebuilds if the collection changes."],
    },
  },
  {
    version: "1.7.54",
    name: { es: "Diagnóstico de rendimiento optativo", en: "Optional Performance Diagnostics" },
    date: "18 Nov 2026",
    changes: {
      es: ["Se añade un perfilador de desarrollo apagado por defecto: registra tiempos de simulación, escena y dibujo por subsistema, muestras p95/p99, páginas de terreno (aciertos, fallos y construcción), candidatos de vegetación y dimensiones del canvas. No guarda datos ni cambia el render."],
      en: ["An opt-in development profiler is added, off by default: it records simulation, scene and subsystem render times, p95/p99 samples, terrain-page hits/misses/builds, vegetation candidates, and canvas dimensions. It stores no data and does not alter rendering."],
    },
  },
  {
    version: "1.7.53",
    name: { es: "Vegetación consultada por sectores", en: "Sector-Based Vegetation Queries" },
    date: "18 Nov 2026",
    changes: {
      es: ["Árboles y plantas se consultan mediante un índice espacial circular y se recorren solo los sectores cercanos a cámara. El filtro de visibilidad y el orden de dibujo originales se mantienen; no cambia la densidad ni el arte."],
      en: ["Trees and plants are queried through a wraparound spatial index, visiting only sectors near the camera. The original visibility filter and draw order remain; density and artwork are unchanged."],
    },
  },
  {
    version: "1.7.52",
    name: { es: "Optimización interna sin recortes visuales", en: "Internal Optimization Without Visual Cuts" },
    date: "18 Nov 2026",
    changes: {
      es: ["Se memorizan perfiles gráficos estables y geometría repetida del disco orbital, y se reutilizan los contextos del horizonte: menos objetos y cálculos por fotograma sin retirar efectos ni alterar su dibujo. El preset máximo «Supremo» pasa a llamarse «Original» y conserva exactamente sus parámetros."],
      en: ["Stable graphics profiles and repeated orbital-disk geometry are cached, and horizon contexts are reused: fewer objects and calculations per frame without removing effects or changing their rendering. The maximum preset ‘Supremo’ is renamed ‘Original’ and keeps its exact settings."],
    },
  },
  {
    version: "1.7.51",
    name: { es: "Controles gráficos finos y rendimiento", en: "Fine Graphics Controls and Performance" },
    date: "18 Nov 2026",
    changes: {
      es: ["Se conservan los seis presets y se añaden controles personalizados para resolución interna de 0,5× a 4×, nubes, horizonte, estrellas, partículas y detalles visuales. El modo adaptativo es opcional y está apagado de inicio; el límite de FPS reduce solo el dibujo, no cambia la lógica de simulación. Los ajustes se guardan localmente."],
      en: ["The six presets remain, with custom controls for 0.5×–4× internal resolution, clouds, horizon, stars, particles, and visual details. Adaptive quality is optional and off by default; the FPS cap limits drawing only and does not change simulation logic. Settings are stored locally."],
    },
  },
  {
    version: "1.7.50",
    name: { es: "Silueta F0 en órbita al regresar", en: "F0 Silhouette on Return to Orbit" },
    date: "18 Nov 2026",
    changes: {
      es: ["La silueta de la estación orbital consulta el cuerpo activo al dibujarse, por lo que F0 vuelve a mostrarse al ser expulsada de la estación y regresar a la órbita. Los planetas normales siguen sin mostrarla."],
      en: ["The orbital station silhouette now reads the active body when drawing, so F0 appears again after ejection back to orbit. Ordinary planets still do not show it."],
    },
  },
  {
    version: "1.7.49",
    name: { es: "Reentrada a F0 tras la expulsión", en: "Re-entry to F0 after Ejection" },
    date: "18 Nov 2026",
    changes: {
      es: ["Tras caer dentro de F0, EVA vuelve a la órbita con la estación disponible para reabordar; el progreso del interior se conserva y no hay que repetir el asedio orbital."],
      en: ["After being defeated inside F0, EVA returns to orbit with the station available for re-boarding; interior progress is preserved and the orbital siege does not need to be repeated."],
    },
  },
  {
    version: "1.7.48",
    name: { es: "Reentrada segura al cofre vacío", en: "Safe Return to Empty Chests" },
    date: "18 Nov 2026",
    changes: {
      es: ["Los cofres ya saqueados quedan sincronizados con la visita y no vuelven a ofrecer interacción. Si una partida restaura un panel de cofre vacío, se cierra antes de dibujar para mantener visible el escenario y los controles."],
      en: ["Looted chests stay synchronized with the visit and no longer offer interaction. If a save restores an empty chest panel, it closes before rendering so the scene and controls remain available."],
    },
  },
  {
    version: "1.7.47",
    name: { es: "Cierre del cofre de fortaleza vacío", en: "Close Empty Fortress Chests" },
    date: "18 Nov 2026",
    changes: {
      es: ["Al retirar la última pila de un cofre F0, el panel se cierra y la partida continúa; el cofre queda marcado como saqueado y el progreso se conserva."],
      en: ["Taking the final stack from an F0 chest now closes its panel and resumes gameplay; the chest stays marked as looted and progress is preserved."],
    },
  },
  {
    version: "1.7.46",
    name: { es: "Cofres seguros y guarnición triple", en: "Safe Chests and Triple Garrison" },
    date: "18 Nov 2026",
    changes: {
      es: ["Los cofres de fortaleza entregan materiales en lugar de munición del Alcaudón; los botines antiguos guardados se convierten al abrirlos.", "La superficie de las fortalezas genera al menos tres veces los enemigos de un planeta normal; los planetas normales no cambian."],
      en: ["Fortress chests now contain materials instead of Alcaudón ammunition; old saved loot is converted when opened.", "Fortress surfaces now generate at least three times as many enemies as an ordinary planet; ordinary planets are unchanged."],
    }
  },
  {
    version: "1.7.45",
    name: { es: "Silueta de F0 en órbita", en: "F0 Silhouette in Orbit" },
    date: "18 Nov 2026",
    changes: {
      es: ["Desde la órbita de un planeta fortaleza se ve una silueta estática de F0 junto al limbo, anclada al planeta y detrás de su disco. No aparece en planetas normales."],
      en: ["From a fortress planet's orbit, a fixed F0 silhouette is visible beside the limb, anchored to the planet and behind its disk. It does not appear at ordinary planets."],
    },
  },
  {
    version: "1.7.44",
    name: { es: "Oro en ORBE y guarnición exterior F0", en: "Gold at ORBE and F0 Surface Guards" },
    date: "18 Nov 2026",
    changes: {
      es: ["ORBE acepta oro en el canje: cada unidad libre se vende por 1 CR.", "Toda fortaleza tiene centinelas en la superficie incluso si su peligro natural es cero; el planeta conserva su nivel de peligro y los mundos normales no cambian."],
      en: ["ORBE now accepts gold in exchange: each unstarred unit sells for 1 CR.", "Every fortress now has surface sentries even when its natural danger is zero; the planet's danger rating remains unchanged and ordinary worlds are unaffected."],
    },
  },
  {
    version: "1.7.43",
    name: { es: "Reentrada a la fortaleza", en: "Fortress Re-entry" },
    date: "18 Nov 2026",
    changes: {
      es: ["Salir de F0 consolida el progreso de visita sin borrar las fases orbitales: se puede volver a aterrizar y abordar la estación, con salas, cofres y vida/bajas parciales de los vigías conservadas."],
      en: ["Leaving F0 now consolidates visit progress without clearing orbital phases: you can land again and re-board the station, preserving cleared rooms, chests, and sentry health/partial defeats."],
    },
  },
  {
    version: "1.7.42",
    name: { es: "Persistencia parcial del cofre F0", en: "F0 Chest Partial Persistence" },
    date: "18 Nov 2026",
    changes: {
      es: ["El contenido restante del cofre de fortaleza se guarda tras cada extracción: lo ya retirado no reaparece al reabrir y los materiales o misiles que no caben permanecen dentro."],
      en: ["Fortress chest contents are saved after every take: removed items do not reappear on reopening, and materials or missiles that do not fit remain inside."],
    },
  },
  {
    version: "1.7.41",
    name: { es: "Enemigos visibles y botín F0", en: "Visible F0 Enemies and Loot" },
    date: "18 Nov 2026",
    changes: {
      es: ["Los pulsos enemigos son proyectiles visibles y móviles, con el mismo arte y velocidad que los del combate planetario; EVA puede esquivarlos.", "Al derrotar a un vigía se dibuja la explosión reutilizada del combate planetario y cae una pila física de 1–3 unidades de un metal o mineral de F0, guardada hasta recogerla."],
      en: ["Enemy pulses are now visible moving projectiles using the planetary combat's art and speed; EVA can dodge them.", "Defeated sentries play the planetary combat's burst animation and drop a physical stack of 1–3 F0 metals or minerals, saved until collected."],
    },
  },
  {
    version: "1.7.40",
    name: { es: "Disparos planetarios en F0", en: "Planetary Shots in F0" },
    date: "18 Nov 2026",
    changes: {
      es: ["El arma de F0 ahora dispara el proyectil móvil del combate planetario: misma boca de salida, velocidad, vida, sprite pixelado, cadencia y daño. La bala avanza por la habitación y golpea al vigía sólo al colisionar; se detiene en los límites de la sala."],
      en: ["F0 now fires the moving projectile used in planetary combat: same muzzle origin, speed, lifetime, pixel sprite, rate, and damage. Bullets travel through the room and hit a sentry only on collision; they stop at room boundaries."],
    },
  },
  {
    version: "1.7.39",
    name: { es: "Vigías independientes", en: "Independent Sentries" },
    date: "18 Nov 2026",
    changes: {
      es: ["Los grupos de dos vigías ahora aparecen separados; cada enemigo tiene su propia posición, vida, patrulla, persecución y ataque. EVA sólo daña al objetivo alcanzado y cada barra de vida es individual."],
      en: ["Two-sentry groups now spawn apart; each enemy has its own position, health, patrol, chase, and attack. EVA damages only the target hit, and each unit has its own health bar."],
    },
  },
  {
    version: "1.7.38",
    name: { es: "Banco de pruebas F0", en: "F0 Test Bench" },
    date: "18 Nov 2026",
    changes: {
      es: ["Se retira del menú desarrollador el interruptor de picado ×1,5.", "Nueva F0 crea una galaxia y partida nuevas, entra directamente en el muelle seguro D0 y aplica todas las mejoras de EVA, filtros, módulo Alcaudón, munición y combustible."],
      en: ["Removed the ×1.5 mining switch from the developer menu.", "New F0 creates a fresh game and galaxy, starts directly at safe dock D0, and applies all EVA upgrades, filters, the Shrike module, ammo, and fuel."],
    },
  },
  {
    version: "1.7.37",
    name: { es: "Vigías en movimiento", en: "Moving Sentries" },
    date: "18 Nov 2026",
    changes: {
      es: ["El EVA ahora gira hacia el vigía correcto y dispara hacia él, incluso a distancia de contacto.", "Los vigías patrullan su sector y persiguen a EVA al detectarla; al perderla, vuelven a patrullar. La cantidad y el alcance de la guarnición no cambian."],
      en: ["EVA now faces the correct sentry and fires toward it, including at contact range.", "Sentries patrol their sector and chase EVA when detected; when she escapes, they resume patrol. Guard counts and range are unchanged."],
    },
  },
  {
    version: "1.7.36",
    name: { es: "Impacto seguro del vigía", en: "Safe Sentry Hit" },
    date: "18 Nov 2026",
    changes: {
      es: ["Corregido el bloqueo al tocar un vigía: el EVA de F0 no es la clase Player y no tiene takeHit(). El daño compartido ahora admite ambos modelos de traje y aplica escudo, salud y retardo de recarga sin lanzar excepción."],
      en: ["Fixed the freeze when touching a sentry: F0 EVA is a plain suit record, not the Player class, and has no takeHit(). Shared damage now supports both suit models and applies shield, health, and recharge delay without throwing."],
    },
  },
  {
    version: "1.7.35",
    name: { es: "Combate integrado y caída segura", en: "Integrated Combat and Safe Defeat" },
    date: "18 Nov 2026",
    changes: {
      es: ["Los tiros de F0 reutilizan el proyectil pixelado, el daño y el cargador del combate EVA planetario; el entorno de cubierta conserva su propia detección de impactos.", "Corregido el derribo por disparo enemigo: ahora se detecta la salud después del pulso y la incursión se resuelve sin dejar el juego bloqueado."],
      en: ["F0 shots now reuse the planetary EVA combat's pixel projectile, damage, and firearm cooldown; deck hit detection remains local to the station.", "Fixed defeat handling after enemy fire: health is checked after the pulse so the incursion exits cleanly instead of freezing."],
    },
  },
  {
    version: "1.7.34",
    name: { es: "Combate visible en F0", en: "Visible F0 Combat" },
    date: "18 Nov 2026",
    changes: {
      es: ["Los disparos de EVA ahora muestran un trazador visible en las salas de F0; el cargador también se actualiza al soltar el gatillo.", "Los vigías ya atacan a cualquier distancia dentro de su alcance, incluso a quemarropa; antes había una zona muerta de 30 píxeles."],
      en: ["EVA shots now show a visible tracer in F0 rooms; the firearm cooldown also updates when the trigger is released.", "Sentries now attack at any distance within range, including point-blank; a 30-pixel dead zone previously prevented attacks."],
    },
  },
  {
    version: "1.7.33",
    name: { es: "Arma fija en F0", en: "F0 Firearm Lock" },
    date: "18 Nov 2026",
    changes: {
      es: ["En la estación fortaleza se entra automáticamente en FUEGO y la broca queda deshabilitada allí, también al reanudar una partida.", "El EVA ahora lleva visible el arma de fuego en la mano. El HUD marca F0 en vez de ofrecer la tecla para alternar."],
      en: ["The fortress station now starts and stays in FIRE mode; the drill is disabled there, including after resuming a save.", "EVA visibly holds the firearm. The HUD marks the mode as F0 instead of offering a toggle key."],
    },
  },
  {
    version: "1.7.32",
    name: { es: "HUD y selector de F0", en: "F0 HUD and Tool Selector" },
    date: "18 Nov 2026",
    changes: {
      es: ["El plano de F0 baja bajo los paneles del traje para que no se solape con ubicación, reloj, salud ni selector.", "El aviso de carga deja de dibujarse dos veces. El selector BROCA/FUEGO vuelve a responder a V, mando y toque dentro de la estación."],
      en: ["F0's schematic now sits below the suit HUD, clear of location, clock, health, and tool selector.", "Load notices are no longer drawn twice. The DRILL/FIRE selector responds again to keyboard, pad, and touch inside the station."],
    },
  },
  {
    version: "1.7.31",
    name: { es: "Asedio a F0", en: "F0 Fortress Assault" },
    date: "18 Nov 2026",
    changes: {
      es: ["F0 recibe casco exterior y arte interior propios: fortaleza de asedio acorazada, marcada por brechas, fuego y daños de combate; S0 no cambia.", "La esclusa y el vestíbulo son seguros; patrullas ocupan ambos pasillos y cada habitación tiene guarnición que despierta al acercarse. Las salas se sellan durante el combate y las puertas no exigen contraseña.", "Se eliminan tiendas y servicios de F0. Se conservan cofres de munición y materiales. El tamaño de la guarnición escala con peligro y extensión; habitaciones y pasillos despejados persisten por planeta."],
      en: ["F0 gets its own exterior hull and interior art: an armored siege fortress marked by breaches, fire, and battle damage; S0 is unchanged.", "The airlock and vestibule are safe; both corridors are patrolled and every room has a guard squad that wakes on approach. Rooms seal during combat; doors need no password.", "F0 shops and services are removed. Ammo and material caches remain. Guard strength scales with danger and planet size; cleared rooms and corridors persist per planet."],
    },
  },
  {
    version: "1.7.30",
    name: { es: "Acoplamiento a F0", en: "F0 Fortress Docking" },
    date: "18 Nov 2026",
    changes: {
      es: ["La elección «Aterrizar en estación» fija y guarda el destino F0 antes de la aproximación de 3,6 s; al llegar se entra en la estación fortaleza del planeta, no en S0.", "Retirarse tras vencer los cañones conserva la órbita y no se confunde con la orden de acoplar. Si no se puede completar F0, el juego ya no deriva silenciosamente a la estación solar."],
      en: ["Choosing ‘Land at station’ records F0 before the 3.6-second approach; arrival enters the fortress station around that planet, not S0.", "Withdrawing after defeating the cannons keeps the ship in orbit and is distinct from docking. If F0 cannot be entered, the game no longer silently falls through to the solar station."],
    },
  },
  {
    version: "1.7.29",
    name: { es: "Composición continua del vuelo", en: "Continuous Flight Composition" },
    date: "18 Nov 2026",
    changes: {
      es: ["La cinemática y el vuelo usan el mismo compositor directo del Alcaudón hasta el relevo, evitando un cambio de método justo cuando empieza el combate.", "La escala ya no cambia durante el handoff, para mantener idénticos el último cuadro de cinemática y el primero de vuelo."],
      en: ["The cinematic and flight use the same direct Alcaudón compositor through handoff, avoiding a renderer switch as combat begins.", "Scale no longer changes during handoff, keeping the last cinematic frame and first flight frame identical."],
    },
  },
  {
    version: "1.7.28",
    name: { es: "Ancla visual de AC-01", en: "AC-01 Visual Anchor" },
    date: "18 Nov 2026",
    changes: {
      es: ["Se compensa el ancla gráfica del arte original en el pase directo de vuelo; el ajuste es visual y no altera movimiento, hitbox ni origen de disparos."],
      en: ["The original art's anchor is compensated in the direct flight pass; the adjustment is visual only and does not alter movement, hitbox or shot origin."],
    },
  },
  {
    version: "1.7.27",
    name: { es: "Posición de vuelo unificada", en: "Unified Flight Position" },
    date: "18 Nov 2026",
    changes: {
      es: ["El Alcaudón se compone directamente dentro del pase 400×210 de vuelo, usando exactamente la misma matriz que proyectiles, movimiento e impactos."],
      en: ["The Alcaudón is composed directly inside the flight's 400×210 pass, using exactly the same transform as shots, movement and impacts."],
    },
  },
  {
    version: "1.7.26",
    name: { es: "Alineación del pase directo", en: "Direct Pass Alignment" },
    date: "18 Nov 2026",
    changes: {
      es: ["El pase directo del Alcaudón respeta el recorte 344×190 del atlas para mantener el sprite alineado con su hitbox y los disparos."],
      en: ["The direct Alcaudón pass now preserves the atlas's 344×190 clip so the sprite stays aligned with its hitbox and shots."],
    },
  },
  {
    version: "1.7.25",
    name: { es: "Dibujo directo del caza", en: "Direct Fighter Drawing" },
    date: "18 Nov 2026",
    changes: {
      es: ["Se compone el Alcaudón pieza a pieza directamente en el lienzo visible durante el vuelo, evitando el buffer completo del sprite que fallaba al entregar el control."],
      en: ["The Alcaudón is composed part by part directly on the visible flight canvas, bypassing the full-sprite buffer that failed after control handoff."],
    },
  },
  {
    version: "1.7.24",
    name: { es: "Recomponer sprite de AC-01", en: "Recompose AC-01 Sprite" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Se elimina la silueta de bloques de respaldo y se recompone el sprite real de AC-01 desde GameScene, al final del render, usando la pose de vuelo y transformación explícita.",
      ],
      en: [
        "The blocky fallback silhouette is removed; GameScene recomposes the real AC-01 sprite after the flight render with its flight pose and an explicit transform.",
      ],
    },
  },
  {
    version: "1.7.23",
    name: { es: "Dibujo directo en el renderer", en: "Direct Renderer Draw" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El respaldo de AC-01 se pinta desde GameScene, fuera de flightView, con una transformación fijada explícitamente al bitmap del renderer.",
        "La nave usa coordenadas del jugador validadas y una silueta contrastada; no depende del buffer interno de sprite ni del estado de transformación dejado por la escena.",
      ],
      en: [
        "The AC-01 fallback is drawn from GameScene, outside flightView, with an explicit transform to the renderer bitmap.",
        "The craft uses validated player coordinates and a high-contrast silhouette, independent of the sprite buffer or prior scene transform state.",
      ],
    },
  },
  {
    version: "1.7.22",
    name: { es: "Capa final del caza", en: "Final Fighter Layer" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El Alcaudón se vuelve a dibujar en una capa final después de HUD y paneles, con marcas de identificación claras en el punto del jugador.",
      ],
      en: [
        "The Alcaudón is redrawn in a final layer after the HUD and panels, with clear identification marks at the player position.",
      ],
    },
  },
  {
    version: "1.7.21",
    name: { es: "Respaldo de renderizado del Alcaudón", en: "Alcaudón Render Fallback" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Se dibuja una silueta de respaldo directamente en el lienzo de combate, para que el Alcaudón siga visible aunque un WebView no componga el canvas intermedio del sprite.",
        "Los avisos de guardado pendiente conservan la escena y la nave detrás del panel en vez de limpiar la pantalla con un fondo opaco.",
      ],
      en: [
        "A fallback silhouette is drawn directly on the combat canvas so the Alcaudón remains visible if a WebView fails to composite the sprite's intermediate canvas.",
        "Save-pending notices preserve the flight scene and ship behind the panel instead of clearing to an opaque background.",
      ],
    },
  },
  {
    version: "1.7.20",
    name: { es: "Escala de vuelo del Alcaudón", en: "Alcaudón Flight Scale" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El último cuadro de la transformación y el primero de vuelo comparten escala 1,6; el Alcaudón ya no se encoge bruscamente al entregar el control.",
        "La salida de cámara termina con el tamaño real de juego, y la llamarada de transición acompaña ese relevo.",
      ],
      en: [
        "The final transformation frame and first flight frame now share a 1.6 scale; the Alcaudón no longer abruptly shrinks at control handoff.",
        "The camera pullback ends at the actual gameplay size, with the transition flare reinforcing the handoff.",
      ],
    },
  },
  {
    version: "1.7.19",
    name: { es: "Alcaudón visible y armas seleccionables", en: "Visible Alcaudón and Selectable Weapons" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "La nave se mantiene claramente visible durante la entrega de control tras transformarse en Alcaudón, con una llamarada de transición y escala reforzada.",
        "En combate se puede seleccionar láser o misil buscador con 1/2 o con los botones del HUD; el disparo principal usa el arma seleccionada y X conserva el disparo directo de misil.",
      ],
      en: [
        "The ship remains clearly visible during the handoff after transforming into the Alcaudón, with a transition flare and boosted scale.",
        "Combat can select laser or seeker missiles with 1/2 or HUD buttons; primary fire uses the selected weapon, while X remains a direct missile shortcut.",
      ],
    },
  },
  {
    version: "1.7.18",
    name: { es: "Interiores de estación fortaleza", en: "Fortress Station Interior" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El aterrizaje tras vencer la fase de cañones abre F0 alrededor del planeta fortaleza; ya no se desvía al astillero solar S0.",
        "El interior usa habitaciones propias y drones con el mismo sprite de patrulla que aparece en los planetas.",
        "Algunos drones elegidos de forma estable por estación permiten un único reto de contraseña: acertar limpia la sala y da 3 chatarras; fallar activa el combate normal.",
      ],
      en: [
        "Landing after the cannon phase opens F0 around the fortress planet instead of diverting to solar shipyard S0.",
        "The interior has its own rooms and reuses the planetary patrol-drone sprite.",
        "A stable random subset of drones offers one password challenge: a correct answer clears the room and grants 3 scrap; a wrong answer starts the normal fight.",
      ],
    },
  },
  {
    version: "1.7.17",
    name: { es: "Estación fortaleza orbital", en: "Orbital Fortress Station" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "La fase de cañones ahora combate contra tres armas montadas físicamente en una estación abandonada que entra lentamente desde la derecha.",
        "Al destruir los tres cañones se habilita el acoplamiento; el Alcaudón ejecuta una animación de aterrizaje antes de cerrar el asedio.",
        "Se integran los sprites elegidos y limpios de estación, cañón y satélite rediseñado; el satélite rechazado de 1.7.16 deja de usarse.",
      ],
      en: [
        "The cannon phase now pits the player against three weapons physically mounted on an abandoned station that slowly enters from the right.",
        "Destroying all three cannons unlocks docking; the Alcaudón plays a landing animation before closing the siege.",
        "The selected, cleaned station, cannon, and redesigned satellite sprites are integrated; the rejected 1.7.16 satellite is no longer used.",
      ],
    },
  },
  {
    version: "1.7.16",
    name: { es: "Satélite de defensa animado", en: "Animated Defense Satellite" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Se integra el sprite de satélite elegido, con giro suave y núcleo pulsante durante la segunda oleada.",
        "Al destruirlo, el satélite hace un fallo eléctrico en cascada, sobrecarga el núcleo y se desarma en fragmentos con una animación propia.",
      ],
      en: [
        "The selected defense-satellite sprite is now in the second wave, with a slow roll and pulsing core.",
        "When destroyed, the satellite short-circuits, overloads its core and breaks into fragments in its own explosion animation.",
      ],
    },
  },
  {
    version: "1.7.15",
    name: { es: "Asedio por oleadas", en: "Correct Siege Waves" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "La fase de satélites y la de cañones mantienen su enemigo propio al encadenar o restaurar un checkpoint; sus siluetas ya no se confunden con las naves normales.",
        "Tras destruir los cañones, se conserva como destino el planeta fortaleza y se habilita su abordaje desde la órbita despejada, con plano y botín de fortaleza; no se deriva al astillero solar.",
      ],
      en: [
        "The satellite and cannon phases keep their proper enemy type when chained or restored from a checkpoint; their silhouettes are distinct from regular ships.",
        "After the cannons are destroyed, the fortress planet remains the destination and its fortress layout and loot can be boarded from clear orbit; the route does not divert to the solar shipyard.",
      ],
    },
  },
  {
    version: "1.7.14",
    name: { es: "Cañones a la vista", en: "Visible Cannons" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Los cañones de la tercera fase del bloqueo ahora aparecen dentro del campo de combate: al ser estáticos, antes nacían fuera de pantalla y disparaban sin poder verse.",
        "El contador del combate muestra la cantidad real de enemigos de la fase, no el objetivo genérico del simulador.",
      ],
      en: [
        "Cannons in the blockade's third phase now spawn inside the combat field: as stationary foes, they previously appeared off-screen and fired without being visible.",
        "The combat counter now shows the phase's actual enemy count instead of the simulator's generic target.",
      ],
    },
  },
  {
    version: "1.7.13",
    name: { es: "Asedio orbital continuo", en: "Continuous Orbital Siege" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Al elegir seguir después de limpiar una fase de una fortaleza, se inicia enseguida la siguiente fase del bloqueo en el mismo viaje; la última continúa hasta la órbita.",
        "El avance de las fases se guarda junto con el punto de ruta, incluso si se cierra la partida durante el siguiente asalto. Retirarse sigue permitiendo volver a la órbita y retomar después.",
      ],
      en: [
        "Choosing to continue after clearing a fortress phase now starts the next blockade phase immediately on the same trip; the final phase continues to orbit.",
        "Phase progress is saved with the route checkpoint, including when the game closes during the next assault. Withdrawing still returns to orbit so the blockade can be resumed later.",
      ],
    },
  },
  {
    version: "1.7.12",
    name: { es: "Atraque sin bloqueo", en: "Docking Unblocked" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Corregido el bloqueo al completar el viaje rápido hacia la estación solar: el paisaje sonoro ya no consulta el relieve de un planeta inexistente en la cubierta orbital.",
        "Se mantiene el ambiente metálico del astillero y los demás perfiles acústicos no cambian.",
      ],
      en: [
        "Fixed the freeze at the end of fast travel to the solar station: the soundscape no longer queries terrain from a planet that does not exist on the orbital deck.",
        "The shipyard's metallic ambience remains; other sound profiles are unchanged.",
      ],
    },
  },
  {
    version: "1.7.11",
    name: { es: "Perforación EVA", en: "EVA Drilling" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El taller EVA-01 de B-01 instala Perforación en dos niveles: ×1,25 por 3 CR + 2 cobre y ×1,5 por 6 CR + 2 cobre + 1 hierro.",
        "La compra consume minerales no favoritos de la mochila EVA, de forma atómica; la bodega no cuenta. Sólo acelera bloques y minerales, sin cambiar árboles, plantas, drops ni economía.",
      ],
      en: [
        "The EVA-01 workshop at B-01 installs Drilling in two levels: ×1.25 for 3 CR + 2 copper and ×1.5 for 6 CR + 2 copper + 1 iron.",
        "Purchases atomically consume non-favorited minerals from the EVA backpack; storage does not count. Only blocks and ores are mined faster—trees, plants, drops and economy are unchanged.",
      ],
    },
  },
  {
    version: "1.7.10",
    name: { es: "Clics del banco", en: "Test Bench Clicks" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Los interruptores del banco de pruebas vuelven a responder al clic izquierdo; cada fila ahora envía su índice de acción explícito.",
        "Las filas visibles mantienen el foco y la navegación por teclado en pantallas bajas. El banco sigue oculto en la portada y el resto del menú no cambia.",
      ],
      en: [
        "Test-bench switches respond to left-click again; each row now carries its explicit action index.",
        "Visible rows preserve focus and keyboard navigation on short screens. The bench remains hidden on the title screen and the rest of the menu is unchanged.",
      ],
    },
  },
  {
    version: "1.7.9",
    name: { es: "Picado rápido de prueba", en: "Mining Speed Test" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El banco de pruebas oculto ofrece un interruptor de desarrollo de picado ×1,5 para probar en la próxima expedición.",
        "Sólo reduce el tiempo de picado de bloques y minerales. Árboles, plantas, drops, economía y velocidad normal no cambian; el modo puede desactivarse desde el banco.",
      ],
      en: [
        "The hidden test bench offers a ×1.5 development mining-speed switch for the next expedition.",
        "It only reduces the time to mine blocks and ores. Trees, plants, drops, economy and normal speed remain unchanged; the mode can be disabled at the bench.",
      ],
    },
  },
  {
    version: "1.7.8",
    name: { es: "Tala visible", en: "Visible Tree Chopping" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "La animación de tala vuelve a ejecutarse sobre el árbol que se golpea: copa y tronco parten de su posición real y caen hacia el lado del golpe.",
        "Se conserva el dibujo original de cada especie y no cambian los drops, la economía ni el estado persistente de la tala.",
      ],
      en: [
        "Tree-chopping animation now plays on the struck tree: canopy and trunk start at its actual position and fall toward the hit direction.",
        "Each species keeps its original drawing, and drops, economy and persistent chopped state remain unchanged.",
      ],
    },
  },
  {
    version: "1.7.7",
    name: { es: "Lunas sin nubes", en: "Cloudless Moons" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Ninguna luna muestra nubes: el cielo lunar queda despejado, tanto en calma como durante cualquier parte meteorológico.",
        "Los planetas conservan íntegros los perfiles de nubes por clima de la 1.7.6. No se altera la simulación de lluvia, viento ni otros efectos del clima.",
      ],
      en: [
        "No moon displays clouds: lunar skies remain clear in calm weather and during every weather report.",
        "Planets keep the complete weather-driven cloud profiles from 1.7.6. Rain, wind and other weather effects are unchanged.",
      ],
    },
  },
  {
    version: "1.7.6",
    name: { es: "Nubes según el clima", en: "Weather-driven Clouds" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Se conserva el sprite de nube aprobado, pero aparece un 25% menor y con aproximadamente un 35% menos de cobertura durante la calma.",
        "Las nubes se suman gradualmente según la intensidad del parte. Lluvia y nieve ganan más cobertura; arena, polvo y ceniza forman capas más bajas y veladas. El viento existente gobierna su velocidad y dirección.",
        "Parallax, colores por bioma, calidad gráfica y funcionamiento del clima no cambian. Las nubes sólo leen el parte; no alteran lluvia, viento ni simulación.",
      ],
      en: [
        "The approved cloud sprite remains, but appears 25% smaller with about 35% less coverage during calm weather.",
        "Clouds fade in progressively with weather intensity. Rain and snow gain more coverage; sand, dust and ash form lower, veiled layers. Existing wind controls their speed and direction.",
        "Parallax, biome colors, graphics settings and weather behavior remain unchanged. Clouds only read the weather report; they do not alter rain, wind or simulation.",
      ],
    },
  },
  {
    version: "1.7.5",
    name: { es: "Luces en mundos tenues", en: "Lights on Dim Worlds" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "En los mundos con daylight de 0,65 o menos la linterna se puede encender manualmente también durante el día. Conserva su alcance y aspecto actuales.",
        "Los focos ámbar actuales de Alondra quedan encendidos automáticamente durante toda la visita al planeta tenue, incluso en vuelo y órbita. Su luz ambiental sólo alcanza el terreno cuando la nave está cerca.",
        "La condición usa la iluminación visual del sistema existente; no cambia el ciclo horario, el clima, la temperatura ni otras mecánicas. Los mundos normales conservan el encendido nocturno de siempre.",
      ],
      en: [
        "On worlds with daylight at or below 0.65, the flashlight can also be switched on manually during daytime. Its existing range and appearance stay unchanged.",
        "Alondra's existing amber floodlights turn on automatically for the entire visit to a dim planet, including flight and orbit. Their ground illumination only reaches the terrain when the ship is nearby.",
        "The rule uses the existing system daylight value; it changes neither the time cycle, weather, temperature nor other mechanics. Normal worlds keep the existing night-time behavior.",
      ],
    },
  },
  {
    version: "1.7.4",
    name: { es: "Música de las cuevas", en: "Cave Music" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Las cavidades naturales tienen una partitura subterránea propia: tenebrosa, escasa y con goteos sintetizados ocasionales. Se funde en tres segundos con la música de superficie.",
        "Sólo se activa en cuevas naturales generadas desde la semilla. Los túneles abiertos por minería no la disparan; al salir vuelve el tema normal del bioma.",
        "El goteo ambiental que ya existía, además de los efectos y el control de Música, sigue intacto. La nueva partitura usa Web Audio, no carga pistas externas y no suena en cuevas excavadas, interiores, naves ni órbita.",
      ],
      en: [
        "Natural caves have their own underground score: dark, sparse and punctuated by occasional synthesized drips. It crossfades with surface music over three seconds.",
        "It activates only in naturally generated caverns. Mined tunnels do not trigger it; leaving a cavern restores the regular biome theme.",
        "Existing environmental drips, effects and the Music control remain intact. The score uses Web Audio, loads no external tracks, and does not play in mined tunnels, interiors, ships or orbit.",
      ],
    },
  },
  {
    version: "1.7.3",
    name: { es: "Música de los biomas", en: "Biome Music" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Cada bioma tiene una partitura instrumental original, generada en tiempo real con Web Audio y sin recursos externos. La transición entre biomas hace un fundido cruzado de 3 segundos.",
        "Se mantienen las paletas aprobadas: estilos orgánicos A en Pradera, Yermo ardiente, Regolito, Bosque templado y Volcánico; estilos sintéticos/atmosféricos B en Yermo glacial, Desierto, Tundra, Cristalino y Yermo.",
        "La música suena al aire libre en la superficie; se atenúa al entrar en cuevas, interiores, naves, vuelo u órbita. Usa el control de volumen Música existente. Efectos, viento, fauna, clima y ambientes conservan sus canales y patrones.",
      ],
      en: [
        "Every biome has original instrumental music generated in real time with Web Audio and no external assets. Biome changes use a three-second crossfade.",
        "Approved palettes remain: organic A in Grassland, Hot Waste, Regolith, Temperate Woods and Volcanic; synthetic/atmospheric B in Ice Waste, Desert, Tundra, Crystal and Barren.",
        "Music plays outdoors on the surface and fades when entering caves, interiors, ships, flight or orbit. It uses the existing Music volume control. Effects, wind, wildlife, weather and ambience keep their own channels and patterns.",
      ],
    },
  },
  {
    version: "1.7.2",
    name: { es: "Quiebre de material", en: "Material Break" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Los árboles talados se parten en tronco y copa: la parte superior cae durante un instante usando recortes del propio dibujo. La madera, las semillas y el registro de tala se resuelven en el mismo paso de antes.",
        "Al romper un bloque, salen fragmentos fugaces de la paleta geológica y el acento mineral de ese bloque. El sprite del terreno no se reemplaza y la animación no cambia los materiales, el rendimiento, los drops ni la minería.",
        "Las animaciones son efímeras: no se guardan, no bloquean la herramienta y se limpian al cambiar de cuerpo.",
      ],
      en: [
        "Chopped trees split into trunk and crown: the upper part falls briefly, using clipped sections of the original drawing. Wood, seeds and the chopped-tree record resolve at the same time as before.",
        "When a block breaks, brief fragments use that block's geological palette and mineral accent. The terrain sprite is not replaced, and the animation changes neither materials, yield, drops nor mining.",
        "Break animations are transient: they are not saved, do not lock the tool, and clear when changing bodies.",
      ],
    },
  },
  {
    version: "1.7.1",
    name: { es: "Nubes a la deriva", en: "Drifting Clouds" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Las nubes ahora usan sprites individuales grandes y detallados, con tamaños, reflejos, alturas y velocidades variadas en tres capas de parallax.",
        "El sprite elegido se tiñe sutilmente con la paleta de cada bioma para que las nubes pertenezcan al mismo cielo. Se conserva el ajuste de calidad: la capa ultrabaja sigue sin dibujar nubes.",
        "La textura va integrada en el XDC y se dibuja con píxel nítido; no requiere red ni modifica terreno, clima o rendimiento de la simulación.",
      ],
      en: [
        "Clouds now use large, detailed individual sprites with varied sizes, flips, heights and speeds across three parallax layers.",
        "The chosen sprite is subtly tinted with each biome's palette so clouds belong to the same sky. The graphics setting is preserved: ultra-low still draws no clouds.",
        "The texture is bundled in the XDC and rendered with crisp pixels; it needs no network and changes neither terrain, weather nor simulation performance.",
      ],
    },
  },
  {
    version: "1.7.0",
    name: { es: "Cielos astronómicos", en: "Astronomical Skies" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El sol de superficie conserva el tipo y color de la estrella del sistema: K naranja, G amarilla o A blanco azulada. Su tamaño aparente crece en las órbitas interiores y se reduce en las lejanas.",
        "La distancia a la estrella cambia la iluminación diurna de forma gradual: más intensa cerca, normal en la zona habitable y casi nocturna en los confines. El efecto es visual; no altera temperatura, plantas, energía ni equilibrio.",
        "En un planeta aparecen únicamente sus lunas reales, con los discos ya usados por el Atlas y la órbita determinista del sistema. Cruzan el cielo de día o de noche; la luz diurna puede atenuarlas. Sin lunas, no hay luna genérica.",
      ],
      en: [
        "The surface sun keeps its system star's type and colour: orange K, yellow G, or blue-white A. Its apparent size grows on inner orbits and shrinks on distant ones.",
        "Distance from the star changes daylight gradually: stronger nearby, normal in the habitable zone, and nearly night-like at the system's edge. This is visual only; temperature, plants, energy and balance are unchanged.",
        "A planet shows only its actual moons, using the discs already used by the Atlas and the system's deterministic orbit. They cross the sky by day or night and can be washed out by daylight. Without moons, there is no generic moon.",
      ],
    },
  },
  {
    version: "1.6.14",
    name: { es: "Vesperita de las cuevas", en: "Cave Vesperite" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "La **Vesperita** aparece en geodas muy escasas de las paredes de cuevas naturales. Cada geoda da cuatro fragmentos; ORBE canjea cuatro por un crédito, sin superar la tarifa máxima de la termoxita.",
        "Su pixel art es un racimo azul petróleo y turquesa con tres puntas facetadas y un destello ámbar diminuto. No produce un halo que delate vetas desde cualquier parte de la cueva.",
        "El canje de ORBE incluye la Vesperita, incluso en pantallas pequeñas. Las geodas son deterministas por cuerpo y las excavaciones guardadas impiden que reaparezcan al volver.",
      ],
      en: [
        "**Vesperite** appears in very rare geodes on natural cave walls. Each geode yields four fragments; ORBE trades four for one credit, no higher than thermoxite's best rate.",
        "Its pixel art is a petroleum-blue and turquoise cluster with three faceted points and a tiny amber glint. It has no broad halo that would reveal veins across a cave.",
        "ORBE's exchange includes Vesperite, even on small screens. Geodes are deterministic per body, and saved excavations prevent them from respawning on return.",
      ],
    },
  },
  {
    version: "1.6.7",
    name: { es: "Banco de pruebas y manos llenas", en: "Test Bench and Full Hands" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "**Banco de pruebas**: mantén pulsado el logotipo del menú principal cinco segundos y se abre un panel con cada mejora del EVA y del Alcaudón por separado, munición y combustible, y créditos de taller. Vale **sólo para la expedición siguiente**: lo que marques se aplica al empezar o cargar y no toca una partida que ya esté en marcha.",
        "La **entrega en mano** vuelve a funcionar y ahora pregunta **cuántas unidades** de la pila salen antes de elegir a quién. El que recibe ve la cantidad exacta en la tarjeta del hilo, y el que da conserva el resto en el hueco.",
        "En el menú de pausa, el botón de facción sin fundar se ve **apagado**, sin la frase larga dentro: el estado se lee en el propio botón y el motivo sigue en la ficha.",
        "Las **lunas** dejan de ser yermos de paso: crían iolita, tienen sus vestigios (laboratorio o bóveda) y, en las más avanzadas, una mazmorra grande con su guardián y su cofre.",
        "Acertar la **contraseña de un guardián** suelta **el triple de chatarra**: el custodio se rinde sin pelea y el atajo compensa.",
        "La **termoxita** se canjea en ORBE como los demás minerales: cuatro unidades por crédito, la tarifa más alta del mostrador.",
        "La **excavación** ya sube: con la herramienta y sin puntero, se pica bajo los pies, delante y también **sobre la cabeza**, para poder cavar un pozo y salir por arriba.",
        "**Autoguardado**: al volver al menú principal o cerrar el juego se guarda solo en un cuarto espacio, «AUTOGUARDADO», aparte de los tres manuales. «Continuar» tiene en cuenta esa partida.",
      ],
      en: [
        "**Test bench**: hold the main menu logo for five seconds and a panel opens with every EVA and Shrike upgrade separately, ammo and fuel, and workshop credits. It only counts for **the next expedition**: what you tick is applied when you start or load, and never touches a run already in progress.",
        "**Hand delivery** works again and now asks **how many units** of the stack leave before picking a recipient. The receiver sees the exact amount on the thread card and the giver keeps the rest in the slot.",
        "In the pause menu, the unfounded-faction button reads as **disabled**, with no long sentence inside: the state shows in the button itself and the reason stays on the card.",
        "**Moons** are no longer bare stopovers: they grow iolite, hold their vestiges (lab or vault) and, on the advanced ones, a large dungeon with its guardian and chest.",
        "Guessing a **guardian's password** drops **triple scrap**: the keeper surrenders without a fight and the shortcut pays off.",
        "**Thermoxite** trades at ORBE like the other minerals: four units per credit, the highest rate at the counter.",
        "**Digging** goes up now: with the tool and no pointer it mines under your feet, ahead and also **over your head**, so you can sink a shaft and climb out the top.",
        "**Autosave**: leaving to the main menu or closing the game saves on its own into a fourth slot, AUTOSAVE, apart from the three manual ones. Continue takes that game into account.",
      ],
    },
  },
  {
    version: "1.6.6",
    name: { es: "La amistad, en el hilo", en: "Friendship in the Thread" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "La solicitud de amistad llega ahora **como un mensaje** en el hilo privado de esa persona, no como un aviso aparte. Se lee donde se lee todo lo demás, y el mensaje sin leer enciende el aviso del HUD como cualquier otro.",
        "Dentro de ese mensaje están los dos botones: «Aceptar» y «Rechazar». Se responde ahí mismo, sin abrir un menú. Al responder, el mensaje cambia de texto y los botones desaparecen: no queda nada que pulsar dos veces.",
        "La propuesta también queda escrita en el hilo de quien la envía, para que se vea qué se pidió y cuándo. Si el otro no contesta, caduca a los siete días de juego y el hilo lo dice.",
        "El anuncio para el grupo no cambia: la propuesta se cuenta con los dos nombres y, cuando se acepta, el grupo lo atestigua. Tampoco cambian la enemistad, la paz, la facción ni la entrega en mano.",
      ],
      en: [
        "A friendship request now arrives **as a message** in that person's private thread, not as a separate notice. You read it where you read everything else, and the unread message lights the HUD alert like any other.",
        "Inside that message are the two buttons: Accept and Decline. You answer right there, with no menu to open. Once answered, the message changes its text and the buttons are gone: nothing is left to press twice.",
        "The offer is also written in the sender's thread, so what was asked and when is visible. If the other pilot does not answer, it expires after seven game days and the thread says so.",
        "The group announcement is unchanged: the offer is told with both names and, once accepted, the group witnesses it. Neither enmity, peace, factions nor hand delivery change.",
      ],
    },
  },
  {
    version: "1.6.5",
    name: { es: "Mensaje privado sin claves", en: "Keyless Private Message" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Se retira la clave pública y todo lo que colgaba de ella: no hay código de seis cifras que comparar, ni solicitud que esperar, ni «clave de otro dispositivo». El mensaje privado se escribe sin más.",
        "Se escribe desde la lista de pilotos de la pausa: cada fila lleva «Escribir» y abre el hilo de esa pareja con el cuadro de texto listo. Si no había hilo, se estrena con ese mensaje.",
        "El hilo va en claro y el juego lo dice en la cabecera, en la ficha y al pie: no está cifrado, y quien lleve el mensajero puede leerlo. Eso es lo que hay, sin prometer otra cosa.",
        "La bandeja de Personal desaparece: los hilos se abren desde la lista y el historial vive dentro del hilo, así que cerrar y volver a escribir no borra nada.",
        "Cerrar el hilo y bloquear a un piloto siguen ahí, y también la entrega en mano, la amistad, la enemistad y la facción desde el mismo hilo.",
        "El resto de canales no cambia: el Grupo se queda como estaba y elegir un canal sigue sin enviar nada.",
      ],
      en: [
        "The public key and everything hanging from it are gone: no six-digit code to compare, no request to wait for, no key from another device. You just write the private message.",
        "You write from the pause pilot list: every row has Write, which opens that pair's thread with the text box ready. If there was no thread, that message starts it.",
        "The thread travels in the clear and the game says so in the header, the card and the footer: it is not encrypted, and whoever carries the messenger can read it. That is what it is, with no other promise.",
        "The Personal inbox is gone: threads open from the list and the history lives inside the thread, so closing and writing again erases nothing.",
        "Closing the thread and blocking a pilot are still there, and so are the hand delivery, friendship, enmity and faction from the same thread.",
        "The other channels do not change: Group stays as it was and picking a channel still sends nothing.",
      ],
    },
  },
  {
    version: "1.6.4",
    name: { es: "Superficie fortaleza", en: "Fortress Surface" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El suelo de un mundo fortaleza está en pie de guerra: cada zona poblada —galerías y superficie— lleva cinco veces el cupo de centinelas de un mundo normal, con un tope para que la cuenta no crezca sin freno.",
        "Un mundo peligroso de siempre pide ocho centinelas; la fortaleza del mismo sistema pide cuarenta. La cuenta sale de la semilla del cuerpo, así que el mismo mundo pide siempre lo mismo.",
        "La fortaleza esconde además más mazmorras: dos emplazamientos más que cualquier otro cuerpo del sistema, con sus laboratorios, cúpulas y ruinas de siempre. No hay tipos nuevos.",
        "La guarnición de superficie no se apunta: si sales y vuelves, la fortaleza está entera otra vez. Lo único que se conserva es lo que ya se guardaba antes, las fases del bloqueo y las salas de la estación.",
        "La ficha del mundo avisa con la órbita ya limpia y las salas tomadas: «Superficie en pie de guerra: cinco veces los centinelas». No revela el reparto ni el botín.",
        "Ningún mundo que no sea fortaleza cambia su guarnición ni su número de mazmorras: la superficie de siempre queda al bloque.",
      ],
      en: [
        "The ground of a fortress world is under siege: every populated zone — galleries and surface — carries five times the sentries of a normal world, with a cap so the count never grows without limit.",
        "A dangerous world of old asks for eight sentries; the fortress of the same system asks for forty. The count comes from the body's seed, so the same world always asks for the same.",
        "The fortress also hides more dungeons: two more sites than any other body in the system, with the usual labs, domes and ruins. No new types.",
        "The surface garrison is not logged: if you leave and come back, the fortress is whole again. Only what was already saved is kept — the blockade phases and the station rooms.",
        "The world card warns once the orbit is clear and the rooms are taken: «Surface under siege: five times the sentries». It reveals neither the split nor the loot.",
        "No world that is not a fortress changes its garrison or its dungeon count: the surface of old stays as it was, to the block.",
      ],
    },
  },
  {
    version: "1.6.3",
    name: { es: "Estación fortaleza por dentro", en: "Fortress Station Inside" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Con la órbita de la fortaleza limpia, la nave puede abordarla desde la órbita del planeta: la fortaleza no es una segunda estación en el mapa, se entra por arriba. La estación solar de siempre no cambia.",
        "Dentro hay un plano propio: salas trazadas con la semilla de ese cuerpo y una paleta hostil, con pasarela de desembarco, puertas de sala y una recámara al fondo.",
        "Cada sala guarda un vigía. Se combate por salas y sin apuntar: el gatillo del traje —el mismo del cargador— gasta la munición del Alcaudón, calienta y overcalienta igual que en el asalto, y un indicador dice cuánta vida le queda al vigía.",
        "Los cofres de la fortaleza no usan la tabla del bloqueo orbital: dan munición del Alcaudón —láser y misiles— y piezas raras.",
        "La visita se guarda: se puede salir a mitad, cerrar el juego y reanudar dentro de la fortaleza, con las salas ya limpias y los cofres ya abiertos tal como quedaron.",
        "La fortaleza recuerda lo registrado por cuerpo: qué salas se despejaron y qué cofres se abrieron no se repite al volver.",
      ],
      en: [
        "With the fortress orbit clear, the ship can board it from the planet's orbit: the fortress is not a second station on the map, you enter from above. The usual solar station is unchanged.",
        "Inside there is a layout of its own: rooms traced from that body's seed and a hostile palette, with a landing ramp, room doors and an inner chamber at the far end.",
        "Each room keeps one sentry. Fighting is room by room and without aiming: the suit's trigger — the same one as the charger — spends Shrike ammo, heats and overheats as in the assault, and a gauge shows how much life the sentry has left.",
        "Fortress chests do not use the orbital blockade table: they give Shrike ammo — laser and missiles — and rare parts.",
        "The visit is saved: you can leave midway, close the game and resume inside the fortress, with the rooms already cleared and the chests already open as they were.",
        "The fortress remembers what was logged per body: which rooms were cleared and which chests were opened does not repeat on return.",
      ],
    },
  },
  {
    version: "1.6.2",
    name: { es: "Bloqueo orbital", en: "Orbital Blockade" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Las fortalezas cierran su órbita: para aterrizar hay que librar tres asaltos separados, siempre en el mismo orden: naves, satélites y cañones. Cada asalto es un vuelo completo, con su brífing, su mando y su liquidación.",
        "El tamaño del asalto escala con el peligro y la extensión del planeta: un mundo tranquilo y pequeño pide menos naves que uno peligroso y ancho, y la semilla mueve como mucho un enemigo del total.",
        "Si el descenso se pide con la órbita cerrada, la nave no baja: sale un aviso en rojo y no se pierde casco por intentarlo. Despegar sigue permitido.",
        "La ficha del mundo lleva la cuenta: dice qué defensas quedan pendientes, en rojo mientras la órbita está cerrada y en verde cuando está limpia. El HUD no se ocupa de esto.",
        "Con la fase cerrada aparece «Retirarse»: sales de la órbita sin repetir lo ya derrotado y la nave vuelve al origen. Sólo se ofrece con la fase ganada, nunca a mitad del combate.",
        "Si el Alcaudón cae, se conservan las fases ganadas y sólo se repite la que estabas librando; vuelves con casco mínimo y el Alcaudón reparado.",
      ],
      en: [
        "Fortresses seal their orbit: to land you must fight three separate assaults, always in the same order — ships, satellites and guns. Each assault is a full flight, with its briefing, its controls and its settlement.",
        "Assault size scales with the planet's danger and width: a calm, small world asks for fewer ships than a dangerous, wide one, and the seed moves at most one enemy of the total.",
        "Asking to descend with the orbit sealed does not take the ship down: a red warning appears and no hull is lost for trying. Lifting off is still allowed.",
        "The world's card keeps the count: it says which defences are pending, in red while the orbit is sealed and in green once it is clear. The HUD keeps out of this.",
        "With the phase cleared a «Withdraw» button appears: you leave the orbit without repeating what you already beat and the ship returns to its origin. It is only offered with the phase won, never mid-fight.",
        "If the Shrike goes down, the phases you won are kept and only the one you were fighting repeats; you come back with minimum hull and the Shrike repaired.",
      ],
    },
  },
  {
    version: "1.6.1",
    name: { es: "Fortaleza en el Atlas", en: "Fortress on the Atlas" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "Cada sistema solar tiene al menos un planeta fortaleza, y en los sistemas de cuatro planetas o más puede haber dos. El reparto sale de la semilla del sistema: el mismo sistema esconde siempre la misma fortaleza y no cambia al volver.",
        "El mundo donde empiezas nunca es fortaleza. Puedes mirarlo en el Atlas antes de bajar: lo que hay debajo se sortea aparte de la fortaleza.",
        "El mapa estelar marca la fortaleza con un anillo de cuatro puntos alrededor del planeta, y la carta del sistema lo repite en rojo antes de viajar. La ficha de rumbo del atlas cuenta cuántos planetas fortaleza tiene la estrella.",
        "Al abrir la ficha del planeta, la alerta llega primero: una placa FORTALEZA sobre la miniatura y una nota al pie que avisa de las defensas en órbita. No revela cuántas naves, satélites o cañones hay.",
        "La fortaleza avisa, no bloquea: en esta entrega se puede aterrizar igual que antes. El bloqueo orbital, con sus tres asaltos, llega en la siguiente.",
      ],
      en: [
        "Every solar system has at least one fortress planet, and systems of four planets or more can hold two. The draw comes from the system seed: the same system always hides the same fortress and it does not change when you come back.",
        "The world where you start is never a fortress. You can check it on the Atlas before going down: what lies below is drawn separately from the fortress.",
        "The star map marks the fortress with a ring of four dots around the planet, and the system chart repeats it in red before you travel. The atlas bearing card counts how many fortress planets the star has.",
        "Opening the planet's card gives the warning first: a FORTRESS plate over the thumbnail and a note at the foot warning about orbital defences. It does not reveal how many ships, satellites or guns there are.",
        "The fortress warns, it does not block: in this release you can still land as before. The orbital blockade, with its three assaults, arrives next.",
      ],
    },
  },
  {
    version: "1.6.0",
    name: { es: "Cargador de la herramienta", en: "Tool Charger" },
    date: "18 Nov 2026",
    changes: {
      es: [
        "El taller EVA-01 (B-01) tiene una sexta pieza: el cargador. Sube el techo de la Screw-It-All de ocho disparos a diez, doce y catorce, con los mismos créditos y el mismo bloqueo de dos segundos.",
        "Instalarlo no cura lo que ya estás calentando: el calor se queda donde estaba y el arma se bloquea igual si llegaste al techo.",
        "El HUD cuenta las celdas reales del cargador y el número sube con la pieza. Los otros cinco módulos, sus precios y sus topes no cambian.",
      ],
      en: [
        "The EVA-01 bench (B-01) has a sixth part: the charger. It raises the Screw-It-All ceiling from eight shots to ten, twelve and fourteen, at the same credits and with the same two-second lockout.",
        "Fitting it does not cool what you were already heating: heat stays where it was and the tool locks out just the same at the new ceiling.",
        "The HUD counts the real charger cells and the number rises with the part. The other five modules, their prices and their caps are unchanged.",
      ],
    },
  },

  {"version": "1.5.5", "name": {"es": "Enemistad declarada", "en": "Declared Enmity"}, "date": "18 Nov 2026", "changes": {"es": ["Enemistad declarada. Desde el menú del contacto, «Declarar enemigo» basta: no hace falta que el otro conteste, porque si pudiera negarse, robar su cofre no tendría consecuencia. Vale en los dos sentidos desde ese instante.", "Declarar rompe la amistad en el mismo acto. No se puede ser amigo y enemigo a la vez; con un enemigo no se ofrece amistad ni entrega en mano. Para volver a ser amigos hay que proponerlo otra vez.", "Volver al neutral exige a los dos. Uno propone la paz y el otro acepta; rechazarla deja las cosas como estaban. Una enemistad rota no resucita la amistad anterior: se empieza de nuevo.", "La enemistad alcanza a la facción. La facción declara por moción de dos tercios, igual que cambia de capitán: cualquier miembro la abre desde Pausa → Facciones, cada miembro vota y quien reúne el umbral en siete días de juego decide. Con la declaración ganada, las bases de todos los miembros de la otra parte son enemigas.", "Salir de una facción no vuelve enemigo a nadie. La paz es neutral por defecto, como en las relaciones: sólo la declaración abre la guerra.", "Cofres enemigos. Sobre el cofre de ruinas que cae dentro de una base enemiga, mantén la herramienta: tres segundos de fuerza bruta con la barra a la vista. Soltar interrumpe y no deja rastro. Cuando cede, el cofre se abre como cualquier otro: pila a pila, con las reglas de capacidad de siempre, y lo que no te quepa se queda dentro.", "El armario personal de una base ajena no se puede forzar, y se dice por qué: su contenido sólo existe en el juego de su dueño, así que prometerlo sería mentir. Los cofres de ruinas se derivan de la semilla del sistema y los ve todo el mundo igual.", "Aviso al dueño. Cuando vuelve a su juego, en Pausa → Facciones ve «Cofres forzados» con la base, el cofre, la hora de juego y el autor si consta. No hay notificación del mensajero: si el aviso se perdió por el camino, no se inventa.", "Conflicto interno. Si dos miembros se declaran enemistad dentro de la misma facción, el grupo vota cuatro opciones por separado, cada una con dos tercios: echar a uno, echar al otro, echar a los dos, o que se queden. Gana lo primero que alcanza el umbral; si nada lo alcanza en siete días de juego, los dos siguen dentro. Echar usa el destierro de siempre."], "en": ["Declared enmity. From the contact menu, Declare enemy is enough: the other pilot does not have to answer, because if they could refuse, forcing their chest would have no consequence. It counts both ways from that moment.", "Declaring breaks the friendship in the same act. You cannot be friend and enemy at once; with an enemy no friendship is offered and no handover is possible. Becoming friends again means asking again.", "Going back to neutral takes both. One offers peace and the other accepts; refusing leaves things as they were. A broken enmity does not bring the old friendship back: it starts over.", "Enmity reaches the faction. A faction declares by a two-thirds motion, the same way it changes captain: any member opens it from Pause → Factions, every member votes and whoever reaches the threshold within seven game days decides. Once it is won, the bases of every member on the other side are enemies.", "Leaving a faction makes nobody an enemy. Peace is the default, as with relationships: only a declaration opens war.", "Enemy chests. Over the ruin chest that falls inside an enemy base, hold the tool: three seconds of brute force with the bar in sight. Letting go interrupts it and leaves no trace. When it gives way the chest opens like any other: stack by stack, with the usual capacity rules, and whatever does not fit stays inside.", "The personal locker of a foreign base cannot be forced, and it says why: its contents only exist in its owner's game, so promising them would be a lie. Ruin chests come from the system seed and everyone sees them the same.", "Owner's notice. When they come back to their game, Pause → Factions shows Forced chests with the base, the chest, the game time and the author when known. There is no messenger notification: if the notice was lost on the way, it is not invented.", "Internal conflict. If two members of the same faction declare enmity, the group votes four options separately, each with two thirds: expel one, expel the other, expel both, or both stay. The first to reach the threshold wins; if none does within seven game days, both stay in. Expelling uses the usual exile."]}},
  {"version": "1.5.4", "name": {"es": "Amigo o enemigo", "en": "Friend or Foe"}, "date": "18 Nov 2026", "changes": {"es": ["Moción de confianza. Cualquier miembro puede abrirla desde Pausa → Facciones y proponerse, o proponer a otro; cada miembro vota a un candidato y quien reúne dos tercios de los miembros actuales es capitán desde ese momento. En una facción de tres hacen falta dos votos; en una de cuatro, tres. No hay urnas ni servidores: cada voto es un evento con su hora, y el recuento se hace al leer.", "El que pierde no paga nada. El capitán saliente sigue siendo miembro, conserva su rango y sus bases, y no puede ser expulsado por haber perdido una votación. Ganar una moción cambia quién invita y quién expulsa, y nada más.", "La moción se cierra sola. Siete días de juego para decidir; si no llega a dos tercios, caduca y la facción no puede abrir otra hasta pasados otros siete días. Así nadie puede tener al grupo votando en bucle.", "Tu voto es tuyo mientras la moción esté abierta: puedes cambiar de candidato, votar en blanco o cambiarte a ti mismo, y cuenta tu último voto. Un voto que responde a otra moción no se mezcla: se rechaza y se dice por qué.", "Territorio. La facción es dueña de las bases que sus miembros han fundado en el Atlas, en cualquier estrella o cuerpo, y pueden ser muchas y no contiguas. Una colonia en disputa todavía no es de nadie, así que no cuenta. Si un miembro sale, sus bases salen del territorio con él; si vuelve, vuelven. No bloquea el paso ni da ventaja: dice de quién es cada base.", "En la carta, las bases de tu facción llevan un gallardete con el color y el patrón de la bandera, y la pantalla de Pausa las lista con su cuerpo y su dueño. No hay que adivinar qué es territorio propio."], "en": ["Motion of no confidence. Any member can open one from Pause → Factions and stand, or put someone else forward; each member votes for a candidate and whoever reaches two thirds of the current members is captain from that moment. In a faction of three that takes two votes; in one of four, three. There are no ballot boxes or servers: every vote is an event with its time, and the count is done as you read.", "The loser pays nothing. The outgoing captain stays a member, keeps their rank and their bases, and cannot be expelled for having lost a vote. Winning a motion changes who invites and who expels, and nothing else.", "The motion closes itself. Seven game days to decide; without two thirds it expires and the faction cannot open another for seven more days. Nobody can keep the group voting in a loop.", "Your vote is yours while the motion is open: you can change candidate, vote blank or switch to yourself, and your last vote is the one that counts. A vote answering a different motion is not mixed in: it is rejected and says why.", "Territory. The faction owns the bases its members have founded on the Atlas, in any star or body, and they can be many and non-contiguous. A colony in dispute is nobody's yet, so it does not count. If a member leaves, their bases leave the territory with them; if they come back, so do the bases. It blocks nothing and gives no advantage: it says whose each base is.", "On the chart, your faction's bases carry a pennant in the flag's colour and pattern, and the Pause screen lists them with their body and owner. There is nothing to guess about what is your own territory."]}},
  {"version": "1.5.3", "name": {"es": "Amigo o enemigo", "en": "Friend or Foe"}, "date": "18 Nov 2026", "changes": {"es": ["Facciones. Con dos amistades ya hechas se funda una facción: nombre de 3 a 18 caracteres y bandera sorteada —color y patrón— en el momento de fundarla. Nadie elige «el rojo con rombo»: se sortea, y esa bandera es la identidad visible del grupo.", "La facción queda en formación hasta que sus tres miembros han aceptado. Mientras tanto no hay librea de facción ni territorio: se dice en la pantalla, no se deja creer que ya está hecha.", "Sólo el capitán, que es quien funda, invita y expulsa. La invitación se acepta o se rechaza en Pausa → Facciones y caduca a los 3 días de juego. Expulsar avisa a todos con el motivo y destierra al expulsado de esa facción durante 3 días de juego: no puede volver aunque lo inviten.", "Rangos. Una etiqueta de 2 a 12 caracteres que se pinta delante del nombre en el diario, en la radio y en el menú. No da permisos: no cambia quién invita ni quién expulsa.", "Librea. Mientras perteneces a una facción fundada, tu traje, tu nave y tus etiquetas llevan los colores y el patrón de su bandera, y los demás te ven así sin que nadie tenga que adivinar nada. Al salir recuperas la tuya: la librea de facción se deduce de la pertenencia, nunca se guarda.", "En Pausa. Con una expedición en marcha, la opción «Facciones» abre la pantalla del grupo: la bandera, quiénes sois, el capitán, y sólo los botones que puedes usar. Sin facción, el botón se ve desactivado y dice por qué: «Funda una facción primero» o «Desterrado de una facción».", "En el hilo privado. Bajo la relación del contacto se lee en qué facción está y con qué rango; el capitán tiene ahí mismo «Invitar a mi facción», desactivado con su motivo si no se puede. Los anuncios de fundación, entrada, salida y expulsión van al grupo con los nombres, sin texto libre de nadie."], "en": ["Factions. With two friendships already made you can found a faction: a name of 3 to 18 characters and a flag —colour and pattern— drawn when it is founded. Nobody picks the red diamond: it is drawn, and that flag is the group's visible identity.", "The faction stays forming until its three members have accepted. Until then there is no faction livery and no territory: the screen says so instead of letting you believe it is done.", "Only the captain, the one who founds it, invites and expels. An invitation is accepted or declined in Pause → Factions and expires after 3 game days. Expelling notifies everyone with the reason and exiles them from that faction for 3 game days: they cannot come back even if invited.", "Ranks. A label of 2 to 12 characters painted before the name in the log, the radio and the menu. It grants no permissions: it changes neither who invites nor who expels.", "Livery. While you belong to a founded faction, your suit, your ship and your tags wear its flag's colours and pattern, and others see you that way with nothing to guess. When you leave you get yours back: faction livery is derived from membership, never stored.", "In Pause. With an expedition running, the Factions option opens the group screen: the flag, who you are, the captain, and only the buttons you can use. With no faction the button shows disabled with its reason: found a faction first, or exiled from one.", "In the private thread. Under the contact's relationship you read which faction they are in and their rank; the captain has Invite to my faction right there, disabled with its reason when it cannot be used. Founding, joining, leaving and expulsion are announced in the group with names, with no free text from anyone."]}},
  {"version": "1.5.2", "name": {"es": "Amigo o enemigo", "en": "Friend or Foe"}, "date": "18 Nov 2026", "changes": {"es": ["Entrega en mano. Desde la mochila del EVA, elige un hueco y «Entregar»: sólo aparecen los amigos que tengas a cinco bloques o menos, y se les entrega la pila entera. No hay envío a distancia: si no está al lado, no hay entrega.", "Quien recibe comprueba la distancia con su propia posición, no con lo que diga el dador. La oferta llega como una fila en el hilo del contacto, con «Aceptar» y «Dejar pasar»; si acepta y no le cabe en la mochila, no entra nada y el objeto sigue en el dador.", "Se entrega una sola vez. Cada oferta lleva su marca, así que un mensaje repetido no duplica nada. Si el dador se aleja, la oferta se retira en los dos lados y no revive aunque se reemita.", "También créditos: «Dar créditos» en la mochila abre un importe (de uno en uno, hasta lo que tengas) y viaja como número, con el mismo control de cercanía. Nada de esto escribe en el chat ni en el grupo."], "en": ["Hand over. From EVA's pack, pick a slot and tap Give: only friends within five tiles are listed, and the whole stack goes. There is no remote sending: if they are not beside you, there is no handover.", "The receiver checks the distance with their own position, not with what the giver claims. The offer arrives as a row in the contact thread with Accept and Decline; if they accept and it does not fit in their pack, nothing goes in and the item stays with the giver.", "It happens once. Every offer carries its own mark, so a repeated message duplicates nothing. If the giver walks away, the offer is withdrawn on both sides and does not come back even if it is re-sent.", "Credits too: Give credits in the pack opens an amount (one at a time, up to what you hold) and travels as a number, with the same reach check. None of this writes to the chat or the group."]}},
  {"version": "1.5.1", "name": {"es": "Amigo o enemigo", "en": "Friend or Foe"}, "date": "18 Nov 2026", "changes": {"es": ["Relaciones en el menú del contacto. «Opciones del contacto» dice ahora en qué relación estáis y ofrece el cambio: proponer amistad, aceptarla, rechazarla o retirarla. Neutral es el estado de partida y no se declara: sin propuesta no hay nada que anunciar.", "La amistad es bilateral. Uno propone y el otro acepta; hasta que el otro dice que sí, no sois amigos. Rechazar no crea una tercera categoría: los dos seguís en neutral y el grupo no ve ningún reproche.", "Una propuesta sin responder caduca a los siete días de juego, y se dice. Una amistad hecha no caduca: sigue ahí aunque cerréis el hilo, aunque uno deje de jugar una temporada o aunque el otro cambie de aparato, porque va con la identidad de la instalación y no con la clave del momento.", "El anuncio va por los dos caminos, a propósito: un sobre del mismo mensajero para que el interesado lo tenga sin abrir nada, y una línea en el grupo para que un tercero pueda atestiguarlo. El grupo no es un servidor: si la copia se pierde, el sobre propio se repite en la siguiente ocasión.", "La enemistad todavía no está aquí. Llega con el robo de cofres, que es su primer efecto real; declararla antes sería un botón sin consecuencias."], "en": ["Relationships in the contact menu. Contact options now shows where the two of you stand and offers the change: offer friendship, accept it, decline it or withdraw it. Neutral is the starting state and is never declared: with no offer there is nothing to announce.", "Friendship is bilateral. One offers, the other accepts; until the other says yes, you are not friends. Declining creates no third category: you both stay neutral and the group sees no reproach.", "An unanswered offer expires after seven game days, and says so. A friendship that exists does not expire: it survives closing the thread, a long absence or the other pilot changing device, because it travels with the installation identity, not with the key of the moment.", "The announcement goes both ways on purpose: an envelope from the same messenger so the recipient has it without opening anything, and a line in the group so a third pilot can witness it. The group is not a server: if the copy is lost, your own envelope is repeated next time.", "Enmity is not here yet. It arrives with chest theft, its first real effect; declaring it before that would be a button with no consequences."]}},
  {"version": "1.5.0", "name": {"es": "Amigo o enemigo", "en": "Friend or Foe"}, "date": "18 Nov 2026", "changes": {"es": ["Menú del hilo privado. Las acciones del contacto viven ahora en «Opciones del contacto», dentro del hilo: el estado (verificado, bloqueado, pendiente) sigue a la vista y la tarjeta deja de llenarse de botones. Nada de lo que ya hacías cambia de sitio lógico.", "Enviar coordenadas. Con un contacto verificado puedes mandar el punto donde estás, con su hora, sellado en el mismo sobre cifrado de la pareja. Quien lo recibe ve una tarjeta fechada y un botón «Ir con la Alondra».", "Viajar a unas coordenadas cuesta lo mismo que viajar a mano: el rumbo se traza con la carta de siempre y se paga con tu combustible y tu carga. Desde otra estrella se abre el atlas con esa estrella elegida; el salto se cobra como cualquier otro. En tierra no hay rumbo: se avisa de que hay que subir a la órbita y no se gasta nada.", "Una tarjeta caduca a los 30 minutos, no se puede mandar más de una cada 20 segundos por pareja y un bloqueado no la recibe ni la envía. No es un radar: dice un sitio y una hora, no dónde está alguien ahora."], "en": ["Private thread menu. Contact actions now live under Contact options inside the thread: the status (verified, blocked, pending) stays visible and the card stops filling with buttons. Nothing you already did changes place.", "Send coordinates. With a verified contact you can send the spot where you stand, with its time, sealed in the same encrypted envelope of the pair. The other pilot sees a dated card and a Fly Alondra there button.", "Flying to coordinates costs the same as flying by hand: the course is plotted on the usual chart and paid with your own fuel and charge. From another star the atlas opens with that star selected; the jump is charged as any other. On the ground there is no course: you are told to climb to orbit and nothing is spent.", "A card expires after 30 minutes, no more than one every 20 seconds per pair, and a blocked pilot neither receives nor sends one. It is not a radar: it names a place and a time, not where someone is now."]}},
  {"version": "1.4.0", "name": {"es": "Rumbo compartido", "en": "Shared Course"}, "date": "18 Nov 2026", "changes": {"es": ["Pausa · Jugadores activos. Ves quién tiene señal ahora mismo, con su estrella y su cuerpo, y quién la ha perdido hace un momento. Quien deja de emitir desaparece: la lista no es un registro de visitas. Cada piloto abre su hilo de Personal, con la misma solicitud y el mismo bloqueo de siempre.", "Radar en los dos mapas. La carta del sistema y el atlas marcan con una estrella y un nombre a los pilotos con señal reciente; durante un salto se marca la estrella, nunca un cuerpo ni una trayectoria. Tocar una marca centra la vista: no viaja, no gasta combustible y no concede visita. El bloqueo de Personal no cambia lo que ya se difundió en la radio del grupo.", "Relevo entre aparatos. Con la misma cuenta y en el mismo adjunto, «Continuar aquí» pide el mando al aparato que está pilotando. El anterior debe confirmar; si no confirma, no hay segundo control: se avisa y tu progreso local queda como estaba. Al confirmar llegan gasto, carga, mejoras y ubicación, sin sumarse a lo que ya había. Las tarjetas y los hilos de Personal no se trasladan."], "en": ["Pause · Active players. See who has a signal right now, with their star and body, and who lost it a moment ago. Anyone who stops transmitting disappears: the list is not a log of visits. Each pilot opens their Personal thread, with the same request and blocking as always.", "Radar on both maps. The system chart and the atlas mark pilots with a recent signal using a star and a name; during a jump only the star is marked, never a body or a track. Tapping a mark centres the view: it does not travel, spend fuel or grant a visit. Personal blocking does not change what the group radio already broadcast.", "Handoff between devices. With the same account and in the same attachment, Continue here asks the device that is piloting to hand over the controls. The previous device must confirm; without confirmation there is no second control: you are told and your local progress stays as it was. On confirmation, spending, cargo, upgrades and location arrive without being added on top. Personal cards and threads do not move."]}},
  {"version": "0.54.7", "name": {"es": "Señal de retorno", "en": "Return Signal"}, "date": "18 Nov 2026", "changes": {"es": ["Mundos indómitos · Señal de retorno. Si EVA se desconecta, vuelve junto a Alondra. La carga de su mochila queda en un cofre blindado; los créditos y el equipo instalado se conservan.", "Abre LR-01 en la mochila para guiarte a una caída. Cada llave abre una sola caja, en su sitio y sólo si cabe toda la carga. En Nácar, EVA regresa a la esclusa."], "en": ["Untamed Worlds · Return Signal. When EVA disconnects, she returns to Alondra. Her pack stays in an armoured case; credits and installed equipment stay with her.", "Open LR-01 in the pack to track a fall. Each key opens one case, on site and only if the entire load fits. On Nácar, EVA returns to the docking airlock."]}},
  {version:"0.54.6",name:{es:"Relieves de caverna",en:"Cave Reliefs"},date:"18 Nov 2026",changes:{
    es:["Cada caverna natural de un mundo sin visitar tiene relieve, también en las lunas. Busca abanicos de lajas, agujas de escarcha, arcos de basalto o pliegues en el regolito. En las galerías largas encontrarás varios grupos. Las pozas y los fósiles siguen siendo especiales.","No cambian las cuevas que ya conocías ni se decoran los túneles que abras con la broca. Las formaciones no bloquean el paso ni dan mineral."],
    en:["Every natural cave on an unvisited world has formations, including on moons. Look for fans of stone blades, frost needles, basalt arches or folds in the regolith. Long galleries have several groups. Pools and fossils remain special finds.","Previously visited worlds are unchanged. Tunnels you drill do not grow decorations. The new formations do not block the way or yield ore."]}},
  {"version":"0.54.5","name":{"es":"Grutas de goteo","en":"Dripstone Caves"},"date":"18 Nov 2026","changes":{"es":["En cuevas nuevas, sigue el goteo con el faro. La broca puede vaciar una poza o comunicar dos terrazas. Busca las marcas del agua, raíces en el techo, burbujas en el hielo y bocas de basalto frío. Las minas ya visitadas no cambian."],"en":["Follow the drips into new caves with your headlamp. Drill a pool's lip to drain it or spill into a lower terrace. Look for old waterlines, roots, bubbles in ice and cold basalt tubes. Previously visited mines stay as they were."]}},
  {"version":"0.54.4","name":{"es":"Equipo de expedición","en":"Expedition Equipment"},"date":"18 Nov 2026","changes":{"es":["B-01 instala tres módulos ambientales para EVA. Desde cada inventario puedes consultar el estado del equipo y cómo conseguir lo que falta. Una pieza de M-01 no cuenta como instalada hasta montarla en cabina."],"en":["The B-01 bench now fits three environmental liners. Each inventory has a read-only equipment guide. An M-01 part is not installed until it is fitted in the cabin."]}},
  {"version":"0.54.3","name":{"es":"Rastros cruzados","en":"Crossed Trails"},"date":"18 Nov 2026","changes":{"es":["En planetas nuevos con varios emplazamientos, un parte de L-07 y una placa de D-12 pueden apuntar al mismo sitio. Cada pista sirve por separado. Una B-03 reparada también puede retransmitir un rumbo local."],"en":["On newly visited planets, a lab log and a survey plate can describe the same real destination. Either clue works on its own. A repaired B-03 can also relay a local bearing."]}},
  {"version":"0.54.2","name":{"es":"La baliza caída","en":"The Fallen Beacon"},"date":"18 Nov 2026","changes":{"es":["En algunos yermos glaciales extensos aún sin visitar, sigue el cable azul y recupera el sensor con la broca. Reinstálalo para que Alondra te avise antes de las nevadas. Un L-07 del mismo mundo puede conservar el parte de campo."],"en":["On some unvisited, extended frozen wastes, follow the blue cable and drill out the missing sensor. Refit it to hear from Alondra before snowfall. A local L-07 may still hold the field log."]}},
  {"version":"0.54.1","name":{"es":"Mundos indómitos · Horizontes","en":"Untamed Worlds · Horizons"},"date":"18 Nov 2026","changes":{"es":["Algunos planetas sin visitar son más anchos y esconden más módulos, galerías y vetas. El Atlas muestra su extensión. Las lunas, los pequeños y los mundos ya recorridos conservan su tamaño."],"en":["Some unvisited planets have a longer surface with more outposts, caverns and seams. The Atlas shows their width. Moons, small planets and previously visited worlds keep their size."]}},
  {"version": "0.54.0", "name": {"es": "Mundos indómitos", "en": "Untamed Worlds"}, "date": "18 Nov 2026", "changes": {"es": ["Atlas: pronóstico ambiental separado de los enemigos. En el visor, Expuesto, A cubierto o Sellado según el techo y la esclusa. Es una lectura: todavía no hay daño por clima ni por radiación."], "en": ["The Atlas separates environmental forecasts from hostiles. The visor reads Exposed, Sheltered or Sealed using the ground overhead and the airlock. Readings only: weather and radiation do not yet deal damage."]}},
  {"version": "0.53.8", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["Desde el primer contacto con la lava se encienden las juntas de EVA, asoman dos llamas cortas y las placas tocadas se chamuscan. Al salir cesan el fuego y el daño; las marcas se enfrían y se borran."], "en": ["Lava heats EVA’s suit seams on first contact. Two short flames appear at the surface and touched plates char. Flames and damage stop on exit; the marks cool and fade."]}},
  {"version": "0.53.7", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["La lava fluye más despacio y frena mucho más que el agua. Quema desde el contacto, tiñe de ámbar sólo el traje sumergido e ilumina suavemente la orilla de noche."], "en": ["Lava flows more slowly and resists movement more than water. It burns on contact, tints only the submerged suit amber and softly lights the surrounding banks at night."]}},
  {"version": "0.53.6", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["EVA vadea más despacio. Con tres bloques del cuerpo sumergidos, nada en vertical sin gastar jet. Sólo la parte del traje bajo el agua se tiñe de azul."], "en": ["EVA wades more slowly. With three blocks of her body submerged, swim up or down without using jet fuel. Only the underwater part of the suit turns blue."]}},
  {"version": "0.53.5", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["Jugar es el primer botón. Reúne nueva partida, continuar, cargar, exportar e importar sin cambiar el formato de las partidas."], "en": ["Play is the first menu item. New game, Continue, Load, Export and Import share one menu without changing the save format."]}},
  {"version": "0.53.4", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["Exporta de una a tres partidas. Las importaciones ocupan tres espacios separados; un archivo que no cabe no sustituye nada. Avisa antes de cargar partidas antiguas y bloquea las más nuevas."], "en": ["Export up to three saves. Imported saves use a separate bank; files that do not fit change nothing. Older saves require confirmation; newer saves are blocked."]}},
  {"version": "0.53.3", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["Una caída de EVA de más de cinco bloques rompe sólo la placa bajo sus botas. Cinco exactos no bastan. La brecha vuelve a helarse cuando el agua se calma y EVA la deja libre. El hielo geológico no cambia."], "en": ["An EVA fall of more than five blocks breaks only the sheet underfoot. Exactly five is safe. The opening refreezes once the water settles and EVA leaves it clear. Geological ice is unchanged."]}},
  {"version": "0.53.2", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["En tundra y yermo helado se congela sólo la fila superior del agua expuesta y en reposo. La placa sostiene a EVA; el agua debajo sigue siendo líquida. No se siembran lagunas en cuerpos ya visitados."], "en": ["In tundra and frozen wastes, only the exposed surface row of calm water freezes. The sheet supports EVA; water below stays liquid. Visited bodies do not get new ponds."]}},
  {"version": "0.53.1", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["La lava de las cuencas de planetas ardientes sin visitar cae y se nivela más despacio que el agua. Un derrame se conserva al guardar, viajar y volver.", "Cada bloque de terreno tarda el doble en romperse, tanto al apuntarlo como al encadenar. La grieta muestra el progreso real. Los árboles y las plantas conservan su ritmo."], "en": ["Lava in natural basins on unvisited scorched planets falls and settles more slowly than water. Spills survive saving, travel and return.", "Each terrain block now takes twice as long to break, both directly targeted and chained. The crack shows real progress. Trees and plants keep their previous timing."]}},
  {"version": "0.53.0", "name": {"es": "Una canción de hielo y fuego", "en": "A Song of Ice and Fire"}, "date": "18 Nov 2026", "changes": {"es": ["Primer movimiento: agua. En las hondonadas de praderas y bosques templados sin visitar, perfora el fondo o una orilla para que el agua caiga, se extienda y se nivele. Guardar conserva un derrame en curso. Los mundos ya visitados se mantienen."], "en": ["First movement: water. In unvisited grasslands and temperate woods, drill through a pond bed or bank to let the water fall, spread and settle. Saving preserves a spill in progress. Previously visited worlds keep their terrain."]}},
  {"version": "0.52.14", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["El primer bloque conserva su dureza. Al encadenar, la fisura del bloque vecino tarda un cuarto de segundo más en abrirse. Soltar corta el rayo sin extraer ese bloque."], "en": ["The first block keeps its original timing. On each chained block, the crack takes an extra quarter of a second to spread. Release early to leave that block intact."]}},
  {"version": "0.52.13", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["En modo fuego, el táctil y el mando acercan suavemente la mira a los enemigos visibles que ya estás apuntando, incluidas patrullas y guardianes. Sin fijación, autodisparo ni cambios al AC-01."], "en": ["In fire mode, touch and gamepad gently correct your aim near visible enemies on foot, including patrols and guardians. No target lock, auto-fire or change to the AC-01."]}},
  {"version": "0.52.12", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["La Screw-It-All rompe primero el bloque señalado. Mantén el rayo para seguir por lados hacia la mira; se detiene al soltar o quedarse sin vecinos válidos. Con táctil y mando, la mira ayuda a encontrar el primer bloque cercano."], "en": ["The Screw-It-All mines the selected block first. Hold the beam to follow edge-sharing blocks toward the reticle; release or run out of valid neighbors to stop. On touch and gamepad, aiming near a block helps acquire the first target."]}},
  {"version": "0.52.11", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["Al segundo de entrar al menú, la Alondra despliega el perfil AC-01. Se mantiene dos segundos y vuelve con una interferencia local. El ciclo se repite cada 24 segundos visibles; el movimiento reducido omite la distorsión."], "en": ["One second into the main menu, Alondra unfolds into the AC-01. Two seconds on display, then a digital tear returns her to expedition form. The cycle repeats every 24 visible seconds; reduced motion skips the distortion."]}},
  {"version": "0.52.10", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["El portal usa Animado (1 s) cuando no hay una preferencia guardada. Se mantienen las opciones Automático y Sin zoom y no se sobrescribe una elección anterior."], "en": ["Without a saved preference, the portal now starts in Animated (1 s). Automatic and No zoom remain available; an existing choice is never overwritten."]}},
  {"version": "0.52.9", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["En M-02 y en los contactos orbitales, Alondra despliega las alas en flecha, el tambor y el carril ventral antes de entregarte el control.", "Los interceptores abren el iris antes de disparar. El pulso láser se distingue del rombo enemigo; el buscador deja una estela al girar. Cada derribo enciende el núcleo, abre un anillo y separa las placas. No cambia el daño ni el salvamento."], "en": ["In M-02 and on orbital routes, Alondra deploys swept wings, the drum and the ventral rail before handing over control.", "Watch the interceptors’ irises before they fire. Laser pulses and enemy bolts have distinct silhouettes; seekers leave a curved trail. On a kill, the core flares, a ring expands and hull plates break apart. Damage and salvage are unchanged."]}},
  {"version": "0.52.7", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["En A-01, ORBE vende cobre por 1 CR y hierro por 2 CR la unidad. Elige el metal y confirma una pieza para la mochila de EVA. Sin saldo o espacio libre, no hay cobro. El canje sigue aparte."], "en": ["At A-01, ORBE sells copper for 1 credit and iron for 2 credits each. Choose a metal, then confirm one unit for EVA’s pack. No funds or no room means no charge. The exchange stays separate."]}},
  {"version": "0.52.6", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["Reparar hasta 10 puntos de casco en M-01 cuesta 1 CR, 1 hierro y 1 cobre. Compara un tramo con el total antes de confirmar. El taller sólo usa metales libres de la mochila de EVA; no toca favoritos ni bodega."], "en": ["M-01 repairs up to 10 hull for 1 credit, 1 iron and 1 copper. Compare a single lot with a full repair before confirming. Only unstarred metal in EVA’s pack is spent, never ship cargo."]}},
  {"version": "0.52.5", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["Cada enemigo real deja 1 hierro y 1 cobre, sin tiradas. Recoge los metales de patrullas y guardianes a pie; en vuelo, se recuperan al ganar junto a las 3 chatarras. El simulador no paga."], "en": ["Every real enemy drops 1 iron and 1 copper, with no roll. Collect metal from patrols and guardians on foot; in flight, collect it along with 3 scrap on victory. The simulator gives no loot."]}},
  {version:'0.52.4',name:{es:'Alcaudón',en:'Alcaudón'},date:'18 Nov 2026',changes:{
    es:['Con AC-01 montado: 25 % de contacto por trayecto entre planetas y lunas del mismo sistema. Muelle y saltos RI-01 quedan fuera. Tras el aviso, puedes desplegar Alcaudón o retirarte.', 'Tres interceptores: victoria, 3 chatarras y rumbo original. Retirada al origen con desgaste; a casco cero, remolque al último astillero sin perder carga ni reparar gratis. Continuar recupera la ruta sin otra tirada.'],
    en:['With AC-01 fitted: a 25% contact chance on each local leg between planets and moons. Ports and RI-01 jumps are safe. Deploy or withdraw after the warning.', 'Three interceptors: win 3 scrap and resume your original course. Retreat to the departure orbit with wear, or get towed to your last shipyard at zero hull. Continue restores your route without another roll.']}},
  {"version": "0.52.3", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["Sigue la transformación de Alondra a pantalla completa: alas, tambor láser dorsal y carril de misiles ventral. La primera secuencia es completa; las repeticiones se pueden abreviar."], "en": ["Watch Alondra transform full-screen: folding wings, a rotating dorsal laser and a sliding ventral missile rail. The first sequence plays in full; repeats can be skipped."]}},
  {"version": "0.52.2", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["Practica en el simulador del muelle M-02: mueve Alondra, mantén A para el láser y pulsa B para un buscador. No se gastan reservas reales ni se entregan premios."], "en": ["Practise at the M-02 dock simulator: steer Alondra, hold A for the laser and tap B for a seeker. Ship reserves are untouched and there are no rewards."]}},
  {"version": "0.52.1", "name": {"es": "Alcaudón", "en": "Alcaudón"}, "date": "18 Nov 2026", "changes": {"es": ["M-02 abre en cada estación solar: 3 láseres o 1 misil por crédito. En M-01, Alcaudón instalado permite presupuestar una reparación: 1 CR por hasta 10 puntos de casco."], "en": ["All solar stations now have an M-02 armory: 3 laser rounds or 1 missile per credit. M-01 quotes hull repairs at 1 CR per 10 points or fraction."]}},
  {version:'0.52.0',name:{es:'Alcaudón',en:'Alcaudón'},date:'18 Nov 2026',changes:{
    es:['Primera entrega de Alcaudón. En M-01 cambia de pestaña y compra el módulo por 20 CR, 6 hierros y 4 cobres. Instálalo desde tu mochila en la cabina de Alondra. No requiere el reactor.', 'Sistemas separa RI-01 y Alcaudón: casco 100, escudo 50 y depósitos para 90 láseres y 12 misiles. La instalación incluye 18 disparos y 3 misiles una sola vez. Aún no hay disparos, armería ni encuentros: los viajes siguen como antes.'],
    en:['Alcaudón, first release. Switch tabs in M-01 to buy the module for 20 CR, 6 iron and 4 copper. Install it from your pack aboard Alondra. No reactor required.', 'Systems has separate tabs for the RI-01 and Alcaudón: 100 hull, 50 shield and space for 90 laser rounds and 12 missiles. Fitting it issues 18 rounds and 3 missiles once. No firing, ammo shop or encounters yet; travel is unchanged.']}},
  {version:'0.51.4',name:{es:'Vestigios',en:'Vestiges'},date:'18 Nov 2026',changes:{
    es:['Al caer, los guardianes de L-07, D-12 y Nácar dejan chatarra. Pasa sobre ella para recogerla. Si no cabe o sales de la sala, lo que quede te espera allí. Los cofres no cambian.','ORBE / Canje: por 1 crédito entrega 1 chatarra, 1 hierro, 2 cobres o 3 esquirlas de iolita. Elige el material y vende un lote o todos sus lotes completos. No se gastan favoritos ni sobrantes.'],
    en:['Guardians in L-07, D-12 and Nacre drop scrap when disabled. Walk over it to collect it. If your pack is full or you leave the room, the rest stays there. Chest contents are unchanged.','At the ORBE exchange, 1 scrap, 1 iron, 2 copper or 3 iolite shards earn 1 credit. Select a material and sell one lot or all its complete lots. Starred items and remainders stay in your pack.']}},
  {version:'0.51.3',name:{es:'Vestigios',en:'Vestiges'},date:'18 Nov 2026',changes:{
    es:['Los cuatro guardianes detectan a EVA al salir del umbral si la tienen a la vista, como los centinelas de superficie. Disparan antes y con más frecuencia. El pulso se dirige a la marca anunciada: aún puedes esquivarlo y alcanzar el botín sin combatir.','El aviso de sobreescritura conserva Cancelar y Sobreescribir, sin la leyenda de teclas debajo. Cancelar sigue seleccionado al abrir.'],
    en:['All four guardians now spot EVA on sight beyond the doorway, just like surface sentries. They fire sooner and more often. Each pulse travels to the announced mark: sidestep it to reach the loot without fighting.','The overwrite prompt keeps Cancel and Overwrite without the control legend underneath. Cancel remains selected by default.']}},
  {version:'0.51.2',name:{es:'Vestigios',en:'Vestiges'},date:'18 Nov 2026',changes:{
    es:['Linterna de casco manual en cuevas, túneles, L-07, D-12 y Nácar. Toca el faro del HUD o usa B cuando no haya nada que accionar. En teclado usa T; en mando, R3. No gasta energía y la roca detiene el haz.','El cobre expuesto y las placas devuelven la luz. Los guardianes y sus avisos no cambian. El adjunto se llama Voyager: Vestigios; el número de versión permanece en el juego.'],
    en:['Manual helmet light in caves, dug shafts, L-07, D-12 and Nacre. Tap the lamp, or B when no interaction is available. Press T on a keyboard or R3 on a pad. No power drain; solid rock blocks light.','Exposed copper and signs reflect the beam. Guardians and their warnings are unchanged. The chat attachment is named Voyager: Vestigios; the version number stays in-game.']}},
  { version:"0.51.1", name:{es:"Vestigios",en:"Vestiges"}, date:"18 Nov 2026", changes:{
    es:["Nácar: algunas órbitas de planetas y lunas conservan una estación de escucha abandonada. Sintoniza su baliza desde la Alondra, acopla y recorre tres compartimentos en busca de la última cinta y el salvamento.","Los guardianes del L-07, la D-12 y Nácar marcan el suelo antes de atacar. Sal de la marca o usa la Screw-It-All en modo fuego. Los cofres no exigen combatir. El N-01 y los astilleros siguen siendo refugios."],
    en:["Nacre: some planets and moons have a derelict listening station. Tune its local beacon from Alondra, dock and explore three compartments to find the last tape and salvage.","Guardians in L-07, D-12 and Nacre mark the deck before striking. Step clear or switch the Screw-It-All to fire. No chest requires a kill. Your N-01 and inhabited yards remain safe."]} },
  { version:"0.51.0", name:{es:"Vestigios",en:"Vestiges"}, date:"18 Nov 2026", changes:{
    es:["Vestigios: busca la antena del laboratorio abandonado o sigue un cable cortado hasta la cúpula rota. Entra a pie y abre sus cofres: créditos de taller arriba, chatarra y minerales bajo tierra.","El camarote de cada puesto N-01 incorpora un cofre de ocho huecos. Deposita o retira una unidad o una pila. El botín y lo que guardas permanecen en ese mundo."],
    en:["Vestiges: look for the abandoned lab's dish or follow a severed cable to a broken dome. Walk inside to recover workshop credits above ground and scrap and minerals below.","Each N-01 bunk room now has its own eight-slot chest. Deposit or withdraw one unit or a stack. Loot and stored items stay on that world."]} },
  { version: "0.50.1", date: "18 Nov 2026", changes: {
    es: ["El portal ya no se salta si el visor no puede copiar una escena: dibuja el marco y el destino en la pantalla del juego. El pestillo puede sonar si el audio se activa durante el cruce, sin repetirse.", "Ajustes → Gráficos → Portal: Automático respeta el movimiento reducido del sistema; Animado (1 s) permite elegir el triángulo. El último cruce se puede consultar aquí, sin enviar datos."],
    en: ["The portal no longer skips when a scene snapshot is unavailable: the frame and destination are drawn on the game canvas. The latch can sound if audio wakes during the crossing, without a second click.", "Settings → Graphics → Portal: Automatic follows system motion preferences; Animated (1 s) lets you choose the triangle. A local readout describes the last crossing; no data is sent."] } },
  { version: "0.50.0", date: "18 Nov 2026", changes: {
    es: ["Un portal triangular de acero con vetas de óxido se abre durante un segundo al iniciar, continuar o cargar una partida, también desde la pausa. Al regresar al menú, el mismo marco se cierra sobre el mundo.", "Un solo clic metálico acompaña el cruce; su nivel depende de Interfaz y avisos. La partida y los mandos esperan detrás del portal."],
    en: ["A rust-streaked steel triangle opens for one second when starting, continuing or loading an expedition, including a load from pause. The same frame closes around the world on the way back to the title.", "One soft metal click marks the crossing, controlled by Interface and alerts. The world and its controls wait until the portal finishes."] } },
  { version: "0.49.1", date: "18 Nov 2026", changes: {
    es: ["Lluvia y tormentas: se retiró el ruido continuo de los seis tipos de precipitación. Ahora se oyen gotas, granos y copos en impactos breves e irregulares. El viento conserva sus ráfagas y su propio control."],
    en: ["Rain and storms: removed the continuous wash from all six precipitation types. Drops, grains and flakes now make short, irregular impacts. The spaced wind gusts and their separate slider are unchanged."] } },
  { version: "0.49.0", date: "18 Nov 2026", changes: {
    es: ["En la rampa ya no hay un soplido continuo. Pasan ráfagas suaves con silencio entre ellas. En Ajustes → Audio puedes probarlas, bajarlas o quitarlas sin tocar la lluvia ni las turbinas.", "Portada y pausa comparten Ajustes: seis calidades y zoom en Gráficos; volumen general y ocho familias en Audio. Los ajustes se recuerdan aparte de las partidas."],
    en: ["The continuous rush at the ramp has been replaced with soft gusts separated by quiet. In Settings → Audio, test them, lower them or turn off wind without muting rain or the engines.", "Title and pause share Settings: six quality presets and zoom under Graphics; master and eight separate channels under Audio. Preferences are stored separately from saves."] } },
  { version: "0.48.3", date: "18 Nov 2026", changes: {
    es: ["La brisa se oye unos 18 dB más baja, también al aparecer junto a la rampa. No cambia el volumen de la mochila cohete, las turbinas ni la lluvia."],
    en: ["Surface breeze is about 18 dB quieter, including when you first appear beside the ramp. Jetpack, ship turbines and rain keep their original levels."] } },
  { version: "0.48.2", date: "18 Nov 2026", changes: {
    es: ["A pie, mantén el stick hacia arriba medio segundo para encender la mochila. Un roce al caminar no gasta combustible ni dispara el sonido. Soltar el stick corta el motor sin espera."],
    en: ["On foot, hold the stick up for half a second to ignite the jetpack. A slight tilt while walking no longer burns fuel or triggers sound. Releasing the stick cuts thrust without delay."] } },
  { version: "0.48.1", date: "18 Nov 2026", changes: { es: ["El sonido de la mochila cohete se corta al soltar el empuje, también si se interrumpe el gesto táctil o se pierde el foco."], en: ["Jetpack sound cuts out when thrust ends, including interrupted touch gestures or loss of focus."] } },
  {"version": "0.48.0", "date": "18 Nov 2026", "changes": {"es": ["32 sistemas abiertos, cuatro puertos para comerciar, navegación de ida libre y códigos de rumbo compartibles sin copiar la partida. ORBE vende lotes de 20 cristales de termoxita por 10 créditos de taller."], "en": ["32 open systems, four trading ports, free one-way navigation and shareable bearings without copying your save. ORBE sells lots of 20 thermoxite crystals for 10 workshop credits."]}},
  {"version": "0.47.0", "date": "18 Nov 2026", "changes": {"es": ["Primer corredor de prueba: salto libre entre Sol y G01, con débito único del RI-01, llegada orbital y recuperación separada de las ranuras."], "en": ["First crossing: fly freely between Sol and G01. One RI-01 debit, orbital arrival and recovery separate from the three slots."]}},
  {"version": "0.46.0", "date": "18 Nov 2026", "changes": {"es": ["El Atlas abre una carta de 32 estrellas por semilla. Consultarla no gasta carga ni cambia de sistema."], "en": ["The Atlas opens a seed-based 32-star chart. Surveying spends no charge and never moves the ship."]}},
  {"version": "0.45.0", "date": "18 Nov 2026", "changes": {"es": ["Recarga el RI-01 instalado desde Alondra → Sistemas. Sólo usa termoxita de la mochila y conserva el sobrante. Cinco segmentos de 20 muestran la reserva para viajes futuros; la ficha y su entrada avisan cuando queda un solo salto. Todavía no se viaja entre sistemas."], "en": ["Recharge the installed RI-01 under Alondra → Systems. Only thermoxite from the EVA pack is used; surplus stays in the pack. Five segments of 20 show the reserve for future travel. The card and its entry warn when only one jump remains. Interstellar travel is not available."]}},
  {"version": "0.44.0", "date": "18 Nov 2026", "changes": {"es": ["Desde el muelle del astillero, entra en Taller Alondra. El núcleo RI-01 cuesta 30 esquirlas de iolita y 20 créditos. Llévalo a bordo, abre tu mochila e instálalo. Comprueba su estado en Alondra → Sistemas."], "en": ["Enter the Alondra Lab from the station dock. The RI-01 core costs 30 iolite shards and 20 credits. Carry it aboard, select it in your pack and install it. Check Alondra → Systems for its status."]}},
  {"version": "0.43.0", "date": "18 Nov 2026", "changes": {"es": ["La termoxita aparece sólo en planetas calientes. Busca los cristales rojos en superficie y bajo la roca: la broca obtiene cinco por veta. El Atlas confirma el mineral sin señalar su posición."], "en": ["Thermoxite occurs only on hot planets. Look for red crystals at the surface and under shallow rock. The drill yields five per seam; the Atlas confirms the mineral without marking its location."]}},
  {"version": "0.42.0", "date": "18 Nov 2026", "changes": {"es": ["Las mismas velarias recorren todo su planeta. En seco descansan en árboles adultos, incluidos los plantados por EVA; antes del chaparrón buscan refugio."], "en": ["The same sailwings range around their whole planet. On a clear day they briefly perch on mature trees, including ones EVA planted. Before rain they seek shelter."]}},
  { version: '0.41.0', date: '18 Nov 2026', changes: {
    es: ['Los trípodes caminan entre pastos cercanos, se detienen a masticar y protegen a la cría. Acércate despacio y mira hacia dónde vuelven la cabeza.', 'Algunos claros de planetas habitables tienen una patrulla hostil. Consulta la ficha del Atlas. Un disparo o el jet puede espantar a la familia; la fauna no combate y el planeta inicial sigue siendo seguro.'],
    en: ['Reed tripods walk between patches of grass, stop to chew and guard their calf. Approach quietly and watch which way they turn their heads.', 'Some meadows on habitable worlds have a hostile patrol. Check the Atlas survey. A shot or a jet can startle the family; wildlife never fights, and your starting planet stays safe.'] } },
  { version: '0.40.0', date: '18 Nov 2026', changes: {
    es: ['Escucha las botas de EVA, las dos turbinas de Alondra y el riesgo de la toma. Cada suelo, herramienta y máquina tiene su sonido. En los claros, las alas y el viento anuncian la lluvia.', 'Pausa → Sonido recuerda tu elección. La presentación conserva su partitura; tus ranuras no cambian.'],
    en: ['Listen to EVA’s boots, Alondra’s twin turbines and landing advisories. Surfaces, tools and machines have their own voices. In the clearings, wings and wind announce the rain.', 'Pause → Sound remembers your choice. The opening score and your saves are unchanged.'] } },
  { version: '0.39.0', date: '18 Nov 2026', changes: {
    es: ['En la primera apertura, elige tu idioma en la cabina de la Alondra. Ocho compases acompañan cuatro paisajes hasta el menú. Puedes mantener Saltar un segundo o volver a verla desde Créditos. Si ya tienes idioma o partida, entras al menú de siempre.'],
    en: ['On first opening, choose your language in the Alondra cabin. Eight bars accompany four landscapes on the way to the menu. Hold Skip for one second or play it again from Credits. An existing language or save takes you straight to the usual menu.'] } },
  { version: '0.38.0', date: '18 Nov 2026', changes: {
    es: ['En algunos claros de pradera pastan dos trípodes de junco con su cría. Vigila a las dos velarias: buscan posadero antes de la lluvia. Puedes observar sin luchar.'],
    en: ['Two reed tripods graze with their calf in some grassland clearings. Watch the two sailwings: they seek a perch before the rain. No combat is involved.']
  } },
  { version: '0.37.1', date: '18 Nov 2026', changes: {
    es: ['Las patrullas visibles te dan el alto al verte: dron a 12,75 bloques y R-1 a 14. Tienes un segundo para esquivar; si el robot sale de pantalla antes de disparar, el aviso se cancela.'],
    en: ['Visible patrols warn as soon as they spot you: 12.75 blocks for a drone and 14 for an R-1. You have one second to dodge. If the robot leaves the screen before firing, it must warn again.']
  } },
  { version: '0.37.0', date: '18 Nov 2026', changes: {
    es: ["El banco de mejoras está en B-01: desde el vestíbulo, toma el ala derecha y entra por TALLER EVA. ORBE conserva la venta de N-01 y el canje de chatarra en la TIENDA del ala izquierda."],
    en: ["The upgrade bench is in B-01: take the right wing from the lobby and enter EVA LAB. ORBE still sells N-01 kits and trades scrap in the left-wing SHOP."]
  } },
  { version: '0.36.2', date: '18 Nov 2026', changes: {
    es: ["TIENDA o SHOP ocupa el sitio de la antigua placa de A-01. Hay una sola línea pequeña, sin cartel encima."],
    en: ["TIENDA or SHOP replaces the old A-01 door plate. One small line names the shop; no overhead sign."]
  } },
  { version: '0.36.1', date: '18 Nov 2026', changes: {
    es: ["El historial de cambios muestra cada versión y sus novedades, sin la fecha al lado. Las ranuras conservan fecha y hora."],
    en: ["The changelog shows each version and its notes without a date. Save slots still show their date and time."]
  } },
  {"version": "0.36.0", "date": "18 Nov 2026", "changes": {"es": ["ORBE instala mejoras permanentes de vida, escudo, marcha, vuelo o autonomía. Tres niveles por rama, a 3, 6 y 9 créditos."], "en": ["ORBE installs permanent health, shield, walking speed, flight speed and jet endurance upgrades. Three levels per branch at 3, 6 and 9 credits."]}},
  {"version": "0.35.0", "date": "18 Nov 2026", "changes": {"es": ["Las patrullas dejan chatarra y a veces un corazón. Llévale las piezas a ORBE: cada una vale un crédito del taller en esta ranura."], "en": ["Patrols drop scrap and sometimes a heart. Take parts to ORBE: each one earns a workshop credit for this save."]}},
  {"version": "0.34.0", "date": "18 Nov 2026", "changes": {"es": ["El R-1 recorre el suelo sin saltar precipicios. Un segundo de mira fija anuncia su láser; rompe la línea de visión o busca la rampa o un puesto."], "en": ["The one-wheeled R-1 turns at ledges. Its laser locks on for one second; dodge, use rock cover, or retreat to the ramp or an outpost."]}},
  {"version": "0.33.0", "date": "18 Nov 2026", "changes": {"es": ["Consulta la ficha antes de aterrizar: mundos seguros, cuevas con drones o peligro alto en ambas zonas. Inicio y lunas sin hostiles."], "en": ["Read the dossier before landing: safe worlds, cave patrols or high risk above and below ground. Home and moons are safe."]}},
  {"version": "0.32.0", "date": "18 Nov 2026", "changes": {"es": ["Una sonda íntegra requiere cinco aciertos en Fuego. Las sondas antiguas dañadas conservan sus tiros pendientes."], "en": ["Five Fire hits disable a fresh probe. Previously damaged probes retain their remaining hit count."]}},
  { version: '0.31.1', date: '18 Nov 2026', changes: {
    es: ['En el ala A del astillero, busca TIENDA sobre la puerta. La placa A-01 sigue debajo.'],
    en: ['In shipyard Wing A, look for SHOP above the door. The A-01 room plate remains below.']
  } },
  {version:'0.31.0',date:'18 Nov 2026',changes:{es:['Iolita: busca filones morados en los planetas. El Atlas distingue los yermos ricos; cinco vetas ricas pagan un kit en A-01.', 'ORBE entrega el maletín en tu mochila. Usa Montar a pie para fundar un único puesto en cada planeta o luna. Recorre la esclusa y el camarote, graba un nombre y guarda dentro.'],en:['Prospect planets for violet iolite. The Atlas identifies rich wastelands; five rich veins buy one kit in A-01.', 'ORBE delivers the kit to your pack. Deploy on foot to found one outpost per planet or moon. Walk the airlock and cabin, engrave a name and save inside.']}},
  { version:'0.30.0', date:'18 Nov 2026', changes:{
    es:['Un astillero orbita el sol por dentro del primer planeta. Selecciónalo en el Atlas, viaja y confirma el atraque al ver las balizas.', 'Baja por la rampa cuando quieras. Recorre el vestíbulo y sus dos alas a pie; la semilla distribuye las salas vacías. Puedes guardar dentro y regresar por la misma esclusa.'],
    en:['A shipyard circles the sun inside the first planet’s orbit. Select it in the Atlas, travel, then confirm docking when you see the beacons.', 'Disembark when ready and walk through the lobby and two wings. The seed lays out the empty rooms. Save inside and return through the same airlock.']}},
  { version:'0.29.1', date:'18 Nov 2026', changes:{
    es:['En horizontal, el juego ocupa toda la ventana del chat aunque el iPhone informe las medidas de la pantalla en vertical. El menú, el visor y los toques se ajustan al girar.'],
    en:['Landscape now uses the whole chat viewport, even when an iPhone reports a portrait screen. The menu, instruments and touch targets resize together on rotation.']}},
  { version:'0.29.0', date:'18 Nov 2026', changes:{
    es:['Órbita de cobre: el rótulo flotante del menú lleva letras marfil y una órbita naranja alrededor de la O.'],
    en:['Copper Orbit: the floating title now has ivory letters and an orange orbit around the O.']}},
  { version:'0.28.0', date:'18 Nov 2026', changes:{
    es:['Consola de la Alondra: teclas oscuras con pictogramas, selección marfil y pestaña naranja. Generar semilla aleatoria ya no muestra un número.', 'Visor compacto para EVA y vuelo: traje, calor, propulsión, saco y radar se leen en los bordes. Teclado, mando y táctil conservan sus acciones.'],
    en:['Alondra flight console: dark pictogram keys with an ivory selected key and orange tab. Generate random seed no longer shows a number.', 'Compact EVA and flight instruments keep suit, heat, propulsion, bag and radar readings at the edges. Keyboard, controller and touch actions are unchanged.']}},
  {"version": "0.27.0", "date": "18 Nov 2026", "changes": {"es": ["Screw-It-All modular: V, LT o selector táctil para cambiar entre Broca y Fuego.", "Ocho tiros desde frío bloquean el fuego dos segundos. La broca sigue disponible.", "Una sonda móvil custodia un puesto remoto de cada yermo caliente o helado. Su apagado se guarda hasta que la reactives en el puesto."], "en": ["Modular Screw-It-All: V, LT or the touch selector switches Drill and Fire.", "Eight shots from cold lock firing for two seconds; mining stays available.", "A mobile survey probe guards a remote post on each hot or icy wasteland. Disabled probes stay off until manually reactivated at the post."]}},
  {"version": "0.26.0", "date": "18 Nov 2026", "changes": {"es": ["Bodega de Alondra: 32 huecos; viaja con la nave y se guarda con la partida.", "Envío manual hasta 10 cuadros de la rampa, retirada en cabina y apilado de coincidencias sin tocar favoritos."], "en": ["Alondra’s 32-slot hold follows the ship and is saved with your expedition.", "Manual deposits within 10 tiles of the ramp, cabin-only withdrawals and quick-stack for matching materials."]}},
  {"version": "0.25.0", "date": "18 Nov 2026", "changes": {"es": ["Favoritos por pila con marca dorada y protección conservada al guardar.", "Ordenar reúne las pilas no marcadas por categoría y material sin mover los favoritos."], "en": ["Mark favorite stacks with a gold ribbon and keep them across saves.", "Sort combines unmarked stacks by category and material, leaving favorites in place."]}},
  {"version": "0.24.0", "date": "18 Nov 2026", "changes": {"es": ["Gestión del saco: mover, intercambiar, dividir a la mitad o pasar una unidad.", "Iconos por material y acción Plantar separada de la selección."], "en": ["Pack handling: move, swap, split in half or place one item.", "Distinct item icons and a separate Plant action."]}},
  {"version": "0.23.0", "date": "18 Nov 2026", "changes": {"es": ["Galerías con pared de fondo mate, bordes de entrada y sombra bajo los voladizos. La luz de boca sólo se propaga por aire conectado.", "Las menas siguen siendo reales; excavar una galería bajo una raíz intacta ya no tala el árbol. La precipitación se queda al exterior."], "en": ["Caves gain matte back walls, entrance lips and overhang shadows. Entrance light travels only through connected air.", "Ore is still real; tunnelling beneath an intact root no longer fells the tree. Precipitation stays outdoors."]}},
  {"version": "0.22.0", "date": "18 Nov 2026", "changes": {"es": ["Horizontes en capas: sotos y lomas, dunas, mesas erosionadas, glaciares y cráteres lunares.", "El fondo usa el bioma y el cuerpo reales. La distancia reduce el contraste y la altura desvanece las capas."], "en": ["Layered horizons: woodlands, grasslands, dunes, eroded mesas, glaciers and lunar craters.", "Scenery follows the actual biome and body; distant contrast softens and altitude fades the horizon."]}},
  {"version": "0.21.0", "date": "18 Nov 2026", "changes": {"es": ["Robles bajos de pradera, robles altos de bosque, abetos cargados de nieve y cactus acanalados.", "Brote, joven y adulto tienen siluetas propias; la tala con puntero usa la silueta dibujada."], "en": ["Meadow and woodland oaks, snow-laden firs and ribbed cacti.", "Distinct sprout, sapling and adult art; pointer harvesting follows the visible silhouette."]}},
  {"version": "0.20.0", "date": "18 Nov 2026", "changes": {"es": ["Estratos continuos, arena, hielo y roca con cantos expuestos que responden al picado.", "Cuatro esquinas señalan el bloque; la fisura indica el progreso real de la broca."], "en": ["Continuous strata, sand, ice and rock with exposed edges that respond to digging.", "Four corners mark the target; the fracture follows actual drill progress."]}},
  {"version": "0.19.0", "date": "18 Nov 2026", "changes": {"es": ["Mando estándar desde el título hasta la consola de Selene, los menús y las ranuras.", "Stick derecho para apuntar, gatillo para extraer, botones distintos para actuar y volver."], "en": ["Standard gamepad support from the title screen to Selene, menus and save slots.", "Right stick aims, right trigger mines; interaction and back have separate buttons."]}},
  {"version": "0.18.0", "date": "18 Nov 2026", "changes": {"es": ["Mantén un planeta o una luna para consultar su ficha sin viajar.", "Biomas reales, media en grados Celsius, tamaño y gravedad. Viajar tiene su propio botón."], "en": ["Hold a planet or moon to inspect it without travelling.", "Actual surface biomes, mean temperature, size and gravity. A separate button confirms travel."]}},
  {"version": "0.17.0", "date": "18 Nov 2026", "changes": {"es": ["El tamaño jugable del cuerpo regula la gravedad de EVA y su ritmo de marcha.", "En lunas pequeñas el salto flota más; el vuelo y el combustible de Alondra no cambian."], "en": ["Body size sets EVA gravity and walking pace.", "Small moons mean longer jumps. Ship handling and fuel are unchanged."]}},
  {"version": "0.16.0", "date": "18 Nov 2026", "changes": {"es": ["Franja habitable según distancia al sol y planeta inicial elegido por la semilla.", "Bosque, pradera, desierto y tundra en la franja; lunas y extremos sin flora."], "en": ["A distance-based habitable belt; the seed selects the starting planet.", "Forest, meadow, desert and tundra in the belt. Barren extremes and sterile moons."]}},
  {"version": "0.15.0", "date": "18 Nov 2026", "changes": {"es": ["Una señal débil conduce a una estación abandonada en una luna real.", "Mina un cristal, repara la baliza y reconoce la plataforma iluminada al regresar."], "en": ["A faint signal leads to an abandoned station on a real moon.", "Mine one crystal, repair the beacon and return to its lit landing pad."]}},
  {"version": "0.14.0", "date": "18 Nov 2026", "changes": {"es": ["El planeta padre de cada luna se ve desde la superficie y en órbita.", "Atlas coherente de colores, bandas y anillos para cielo, tránsito y mapa."], "en": ["Each moon shows its actual parent from its surface and in orbit.", "Sky, transit and map share planet palettes, bands and rings."]}},
  {"version": "0.13.0", "date": "18 Nov 2026", "changes": {"es": ["Huellas de EVA según el material: nieve, arena, tierra y roca.", "Las últimas 160 por cuerpo se conservan con la partida."], "en": ["Material-aware EVA tracks on snow, sand, soil and rock.", "The last 160 per body are included in saves."]}},
  {"version": "0.12.0", "date": "18 Nov 2026", "changes": {"es": ["Plano dorsal y velocidad vertical cerca del suelo.", "Patines y pasarela proyectados sobre el terreno; ayuda opcional en Pausa."], "en": ["Dorsal schematic and vertical speed near the ground.", "Skid and ramp footprints on terrain; optional aid under Pause."]}},
  { version:"0.11.0",date:"18 Nov 2026",changes:{
    es:["EVA-01 y Alondra VT-02: modelos y movimiento procedurales de Perilunio.","Pasarela, sellado, ignición, tren articulado y aterrizaje en el terreno real.","Ascenso continuo a órbita, mantenimiento de altura y descenso de emergencia sin combustible.","Guardado de maniobras y migración de partidas anteriores."],
    en:["Perilunio EVA-01 and Alondra VT-02 procedural models and motion.","Boarding ramp, airlock, ignition, articulated gear and terrain-aware landings.","Continuous orbital ascent, altitude hold and emergency descent on an empty tank.","Mid-maneuver saves and migration of earlier slots."]}},
  {
    version: "0.10.7",
    date: "14 Nov 2026",
    changes: {
      es: [
        "Fondos panoramicos procedurales diferenciados por cada bioma (montanas, dunas, agujas de cristal, volcanes y glaciares).",
        "Ampliacion completa del catalogo de inventario con nuevos minerales (cobre, hierro, oro, aleacion, combustible y biomasa).",
        "Detalles interactivos de objetos y categorizacion en el panel de la mochila.",
      ],
      en: [
        "Distinct procedural parallax backgrounds per biome (mountains, dunes, crystal spires, volcanoes, and glaciers).",
        "Full inventory catalog expansion with new minerals (copper, iron, gold, alloy, fuel cells, and biomass).",
        "Interactive item tooltips and categorization in backpack interface.",
      ],
    },
  },
  {
    version: "0.10.6",
    date: "14 Nov 2026",
    changes: {
      es: [
        "Remasterizacion de spritesheets de explorador y nave espacial.",
        "Integracion visual de la multiherramienta Screw-It-All en la mano del explorador.",
        "Toberas y propulsores dinamicos multi-fase con nucleo de plasma, estela y chispas.",
        "Animacion y detalles visuales del tren de aterrizaje y cabina con piloto visible.",
      ],
      en: [
        "Remastered player and ship spritesheets.",
        "Visual tool integration in player hand during mining and traversal.",
        "Dynamic multi-stage thruster plumes with plasma core, trail, and exhaust sparks.",
        "Landing gear visual transition details and cockpit with visible pilot.",
      ],
    },
  },
  {
    version: "0.10.5",
    date: "14 Nov 2026",
    changes: {
      es: [
        "Sistema de salud y barra de vida en el HUD.",
        "Daño por caída incremental a partir de 7 bloques de altura.",
        "Escudo energético autorecargable tras recibir daño (no absorbe caídas).",
        "Detección de plataforma: indicaciones táctiles en móvil sin mención a teclas de PC.",
        "Compresión optimizada del icono oficial de la app a tamaño ultraligero.",
        "Visor interactivo de historial de cambios integrado en el menú principal.",
      ],
      en: [
        "Health system and survival HUD gauges.",
        "Incremental fall damage starting from 7 blocks of height.",
        "Rechargeable energy shield after taking damage (does not absorb falls).",
        "Smart platform detection: touch-only hints on mobile with zero keyboard mentions.",
        "Optimized lightweight app icon compression.",
        "Interactive version changelog viewer in main menu.",
      ],
    },
  },
  {
    version: "0.10.4",
    date: "14 Nov 2026",
    changes: {
      es: [
        "Control de movimiento táctil exclusivo en el stick (tocar bloques pica y recolecta).",
        "Corrección de renderizado con zoom alejado (cubre 100% de pantalla sin cortes).",
        "Visor de FPS en tiempo real y optimización de rendimiento en mezcla de bloques.",
        "Reordenación del menú (Cargar partida ubicado bajo Nueva partida).",
        "Pantalla de Créditos con recuadro de autor y enlace de contacto DeltaChat.",
      ],
      en: [
        "Exclusive movement stick touch activation (tapping blocks mines directly).",
        "Fixed far-out zoom rendering: covers 100% canvas seamlessly.",
        "Real-time FPS viewer and tile blend performance optimizations.",
        "Reordered main menu options (Load Game right under New Game).",
        "Credits modal with author profile and DeltaChat contact link.",
      ],
    },
  },
  {
    version: "0.10.3",
    date: "14 Nov 2026",
    changes: {
      es: [
        "Icono oficial de nave en botón B con gracia de embarque.",
        "Herramienta Screw-It-All con alcance de 3 bloques y apuntado por pulsación.",
        "Confirmación de sobreescritura de partidas guardadas.",
      ],
      en: [
        "Official ship icon on B button with boarding debounce.",
        "Screw-It-All tool with 3-block reach and hold-to-mine beam.",
        "Save overwrite confirmation dialog.",
      ],
    },
  },
  {
    version: "0.10.2",
    date: "14 Nov 2026",
    changes: {
      es: [
        "Transición continua y fundido suave entre biomas.",
        "Ciclo dinámico día/noche de 24 minutos con iluminación suave.",
      ],
      en: [
        "Seamless biome blending and smooth transitions.",
        "24-minute dynamic day/night cycle with continuous lighting.",
      ],
    },
  },
  {
    version: "0.10.0",
    date: "13 Nov 2026",
    changes: {
      es: [
        "Sistema de triple ranura de guardado con fecha, hora y miniatura.",
        "Persistencia independiente por cada planeta y luna explorada.",
      ],
      en: [
        "Triple-slot save system with timestamp and scene thumbnail.",
        "Independent world persistence for every visited celestial body.",
      ],
    },
  },
  {
    version: "0.9.0",
    date: "13 Nov 2026",
    changes: {
      es: [
        "Sistema solar procedural con planetas y lunas navegables.",
        "Mapa estelar orbital y viajes espaciales hiperlumínicos.",
      ],
      en: [
        "Procedural star system with explorable planets and moons.",
        "Orbital star map and faster-than-light space travel.",
      ],
    },
  },
  {
    version: "0.8.0",
    date: "13 Nov 2026",
    changes: {
      es: [
        "Vegetación procedural por bioma (árboles, plantas, semillas y crecimiento).",
        "Mochila e inventario con recolección de materiales y siembra.",
      ],
      en: [
        "Procedural biome vegetation (trees, plants, seeds, and growth stages).",
        "Backpack inventory system with resource gathering and planting.",
      ],
    },
  },
  {
    version: "0.1.0",
    date: "12 Nov 2026",
    changes: {
      es: [
        "Lanzamiento inicial de VOYAGER sobre Terminator 2D Engine.",
        "Generación procedural de planetas, caza espacial y física de plataformas.",
      ],
      en: [
        "Initial launch of VOYAGER on Terminator 2D Engine.",
        "Procedural planet generation, space fighter, and platforming physics.",
      ],
    },
  },
];
