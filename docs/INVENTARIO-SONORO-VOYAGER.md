# Inventario sonoro de VOYAGER

## Alcance y estado actual

Este inventario corresponde a VOYAGER **1.8.0** (partiendo de la base 1.7.57) y refleja el reemplazo sonoro empaquetado. El juego no transmite audio ni depende de recursos de Internet: los archivos asignados se empaquetan con el Webxdc.

El banco del código define **100 efectos breves con nombre**. Los **100 de 100** ya tienen clips locales licenciados y en **mono** asignados en `assets/audio/runtime/effects/` (`99` CC0 1.0 + `1` CC-BY 4.0 en `windPass` con atribución en `docs/AUDIO-CREDITS.md`, normalizados hacia el RMS activo de `synthFoley` y recortados de silencios). El código conserva síntesis y caché como respaldo si falla la carga de una muestra.

Hay **3 fuentes continuas (beds)** —turbina, jetpack y habitación/cabina— con loops locales CC0 en mono asignados en `assets/audio/runtime/beds/` y respuesta/fundidos controlados por el audio actual.

La música ya dispone de un prototipo offline de Fase C: 12 archivos MIDI (`assets/audio/runtime/music/*.mid`: diez biomas, cueva y *Espacio profundo*) generados por `scripts/generate_midis.mjs`, un sub-banco SF2 PCM16 recortado de `FluidR3 GM` (MIT, 10 presets/65 muestras, `7,95 MiB`) y el motor `spessasynth_lib` (`Apache-2.0`) integrados en `src/game/midi_music.js`. Cuando no hay `AudioWorklet` o falla la carga local, `src/game/biome_music.js` y `src/game/intro_score.js` conservan automáticamente la síntesis Web Audio procedural original como respaldo.
- **50 llamadas activas a tonos simples** (`audio.tone(..., cue)`) en **13 módulos** (originalmente 53 líneas / 54 llamadas en 13 módulos, consolidadas 4 capas redundantes): en la sexta ronda quedaron respaldadas por **21 clips mono WAV PCM16 CC0-1.0** (`assets/audio/runtime/tones/`), manteniendo el oscilador original como respaldo en frío o cuando se llama sin `cue`.

El código también define una preescucha de viento en los ajustes. La mezcla actual separa master, viento, clima, nave, jet, vida, campo, interfaz y música; conviene preservar esos buses y controles al sustituir fuentes.

## 1. Efectos breves con nombre — 100

Los nombres entre paréntesis son identificadores internos, útiles para localizar el punto de reemplazo. Los sonidos se repiten o varían en nivel, velocidad y panorama según el evento.

### Clima y precipitación — 18

| Identificadores | Uso actual |
|---|---|
| `rainBeads`, `rainSplash`, `rainPair` | Impactos en lluvia; tres variaciones breves. |
| `sandSkips`, `sandScatter`, `sandTap` | Granos/roces de arena levantados por el clima; tres variaciones. |
| `snowFold`, `snowTouch`, `snowPair` | Caída y contacto de nieve; tres variaciones suaves. |
| `ashFlake`, `ashSplit`, `ashTick` | Partículas de ceniza; tres variaciones. |
| `icePearl`, `iceGlints`, `iceChip` | Gotas o partículas cristalinas/heladas, con resonancia brillante. |
| `dustTouch`, `dustBrush`, `dustSkip` | Contactos de polvo, barrido y granos secos. |

### Ambiente — 3 efectos nombrados

| Identificador | Uso actual |
|---|---|
| `windPass` | Soplo breve e intermitente de ambiente exterior; no es un bucle. |
| `cavePlink` | Gota cavernaria que cae en agua o en una superficie mojada. |
| `caveTap` | Gota cavernaria que cae sobre piedra/suelo seco. |

### EVA, movimiento y fauna — 10

| Identificador | Uso actual |
|---|---|
| `bootSoil` | Pisadas sobre tierra, hierba/ceniza o superficie vacía. |
| `bootSand` | Pisadas sobre arena. |
| `bootSnow` | Pisadas sobre nieve o hielo. |
| `bootRock` | Pisadas sobre roca/superficie mineral. |
| `bootMetal` | Pisadas sobre cubierta metálica, interiores, escalas y abordajes. |
| `jump` | Impulso de salto. |
| `land` | Aterrizaje de EVA tras un salto/caída. |
| `wingsUp` | Ave al emprender vuelo. |
| `wingsRest` | Ave al posarse. |
| `hoof` | Pasos de fauna terrestre que se oyen cerca. |

### Jetpack — 3 efectos nombrados

| Identificador | Uso actual |
|---|---|
| `jetOn` | Encendido del jetpack. |
| `jetOff` | Cierre al soltar el empuje. |
| `jetDry` | Cierre/aviso cuando el jetpack no puede seguir empujando. |

### Campo, minería, guardianes y construcción — 21

| Identificador | Uso actual |
|---|---|
| `robotBurst` | Estallido/destrucción de robot o vigía. |
| `gateWake` | Activación progresiva de una puerta/guardián. |
| `pursuitServo` | Servo de robot/guardián que inicia persecución; puede localizarse espacialmente. |
| `shieldHit` | Impacto que reduce escudo sin romperlo. |
| `shieldBreak` | Ruptura del escudo. |
| `suitHit` | Daño que alcanza la salud de EVA. |
| `wall` | Disparo o impacto que choca contra pared/superficie sólida. |
| `mineSoil` | Perforar tierra o bloque blando. |
| `mineStone` | Perforar piedra. |
| `mineIce` | Perforar nieve/hielo. |
| `mineOre` | Perforar mena metálica. |
| `mineCrystal` | Perforar cristal y materiales cristalinos. |
| `mineIolite` | Perforar iolita. |
| `kitMotor` | Motor de despliegue de equipo/estructura. |
| `kitDrop` | Caída de un kit/equipo. |
| `kitLatch` | Cierre/enganche de un kit. |
| `unfold` | Despliegue de una estructura habitable. |
| `struts` | Extensión y armado de puntales/soportes. |
| `pressure` | Presurización de una estructura. |
| `habReady` | Estructura habitable lista. |
| `toolReady` | Herramienta vuelve a estar lista tras un bloqueo/uso. |

### Nave, maniobras y vuelo — 19

| Identificador | Uso actual |
|---|---|
| `orePress` | Prensa/canje de material, en especial metal/mineral. |
| `boardClamp` | Sujeción/cierre de Alcaudón al completar el abordaje. |
| `boardApproach` | Aproximación de la nave durante el abordaje. |
| `boardTransfer` | Transferencia entre nave/plataforma durante el abordaje. |
| `acRay` | Rayo/disparo del interceptor Alcaudón. |
| `acSeeker` | Lanzamiento de misil buscador. |
| `acIncoming` | Aviso de proyectil entrante. |
| `acImpact` | Impacto en combate del Alcaudón. |
| `reactorBurst` | Explosión/descarga fuerte asociada a reactor. |
| `lampDeploy` | Servo corto al desplegar focos/ópticas de Alondra. |
| `lampFold` | Servo corto al plegar focos/ópticas de Alondra. |
| `rampMove` | Movimiento de rampa/pasarela. |
| `hatchOpen` | Apertura de escotilla. |
| `hatchSeal` | Sellado de escotilla o cierre de compartimento. |
| `ignition` | Encendido de motores durante la maniobra. |
| `gearUp` | Retracción del tren. |
| `gearDown` | Despliegue del tren. |
| `skids` | Contacto de patines con el suelo en la toma. |
| `dock` | Acople de nave/vehículo. |

### Interfaz, navegación, avisos y objetos — 28

| Identificador | Uso actual |
|---|---|
| `logEntry` | Nuevo registro/hallazgo en el cuaderno. |
| `pageTurn` | Abrir o pasar página. |
| `passAccept` | Acceso/pase aceptado. |
| `passReject` | Acceso/pase rechazado. |
| `relayReady` | Relé/estación de comunicación listo. |
| `chartStamp` | Marca de mapa, ruta o carta recién registrada. |
| `manifestSeal` | Sellado/confirmación del manifiesto de viaje. |
| `radioCut` | Corte de radio/comunicación. |
| `linkPair` | Enlace emparejado/restablecido. |
| `returnLatch` | Enganche de la señal/dispositivo de retorno. |
| `portalLatch` | Cierre/enganche de portal. |
| `radarRisk` | Cambio confirmado del radar a estado de riesgo. |
| `radarSafe` | Radar vuelve a estado seguro. |
| `reserve` | Aviso de combustible/reserva baja. |
| `dry` | Motor sin recurso/combustible disponible. |
| `siteFound` | Hallazgo de emplazamiento. |
| `packClose` | Cierre de mochila/inventario. |
| `stack` | Apilado/organización de objetos. |
| `mark` | Marca breve de selección/registro. |
| `send` | Envío/entrega de objeto o mensaje. |
| `receive` | Recepción de objeto/recurso. |
| `partial` | Resultado parcial de recepción/entrega. |
| `deny` | Acción no permitida o compra/operación rechazada. |
| `detent` | Paso de selección/navegación de menú. |
| `panel` | Abrir/cerrar panel. |
| `switchOn` | Encendido de un interruptor/ajuste. |

## 2. Fuentes continuas — 3

| ID de fuente | Uso actual |
|---|---|
| `turbine` | Zumbido y ruido de fondo de los motores izquierdo/derecho de Alondra, mezclados en estéreo según su potencia. |
| `jet` | Textura continua del jetpack; se emite como fragmentos cortos de audio con fundidos, no como un loop infinito. |
| `room` | Fondo tenue en habitaciones, cabina y astillero/interiores. |

`windPass` y los focos de Alondra cambian nivel/panorama según el entorno; se controlan en sus familias de mezcla correspondientes.

## 3. Música sintetizada — 11 contextos, más una pieza de presentación

La música de superficie se activa en la visita exterior según el bioma dominante; al entrar en cueva natural cambia a la música cavernaria. Los perfiles hacen patrones distintos de notas y densidad; los cambios cruzan con fundido de tres segundos.

| Contexto | Color/instrumentos sintetizados actuales | Raíz aproximada |
|---|---|---:|
| Pradera (`PRAIRIE`) | Cuerdas, flauta y marimba | 146,83 Hz |
| Yermo cálido (`HOT_WASTE`) | Cuerdas y percusión tonal | 110 Hz |
| Yermo de hielo (`ICE_WASTE`) | Pad y cristal | 130,81 Hz |
| Regolito (`REGOLITH`) | Cuerdas y percusión tonal | 98 Hz |
| Plantilla (`TEMPLATE`) | Marimba, flauta y cuerdas | 164,81 Hz |
| Desierto (`DESERT`) | Pad y cristal | 123,47 Hz |
| Tundra (`TUNDRA`) | Pad y cristal | 110 Hz |
| Volcánico (`VOLCANIC`) | Cuerdas y percusión tonal | 103,83 Hz |
| Cristal (`CRYSTAL`) | Cristal y pad | 155,56 Hz |
| Yermo estéril (`BARREN`) | Pad y cristal, muy dispersos | 82,41 Hz |
| Cueva natural (`CAVE`) | Pad, cristal y gotas graves ocasionales | 65,41 Hz |

**Presentación: `Espacio profundo`.** Una partitura fija de 32 s (ocho compases, 4/4, negra = 60), con una secuencia de notas MIDI ejecutada por tres patches sintéticos internos: bajo `keel`, capas `veil` y tonos `glass`. Es una composición de notas en código, no un archivo MIDI ni un banco de sonido General MIDI.

## 4. Tonos simples cubiertos por la sección `tones` (21 clips CC0 1.0)

El inventario real previo a la sexta ronda sumaba **53 líneas / 54 llamadas** a `AudioBus.tone()` distribuidas en **13 módulos** (se añade `main.js` respecto al conteo histórico de 51/12). Tras consolidar 4 capas osciladoras redundantes (`scene_game.js:890,1032,1597` y `jump_drive.js:148`), las **50/50 llamadas activas** pasan el 7.º parámetro opcional `cue` respaldado por **21 clips mono WAV PCM16 CC0-1.0** de los ZIP Kenney locales:

| Módulos | Familias de eventos y clips asignados |
|---|---|
| `scene_title.js`, `slots_ui.js`, `main.js` | `uiTick`, `uiCancel`, `uiConfirm` (banco de pruebas, borrado, guardado, idioma, órbita). |
| `scene_game.js`, `headlamp.js` | `uiTick`, `uiOpen`, `uiConfirm`, `uiCancel`, `toolSwitch`, `toolShot`, `toolLock`, `drillTick`, `treeChop`, `fallHit`, `hazardBurn`, `reentryRumble`, `pickupItem`, `beaconPing`, `robotAlert`, `jumpLaunch`. |
| `salvage.js`, `supply_ui.js`, `ice_beacon.js` | `pickupItem`, `pickupHeart`, `uiConfirm`, `bayCraft`, `beaconPing`. |
| `field_combat.js`, `patrol.js`, `fort_watch.js`, `watch_room.js` | `robotAlert`, `robotShot`, `robotBeam`, `toolShot`, `toolLock`, `pickupItem`. |
| `jump_drive.js` | `jumpCharge`, `jumpLaunch`. |

Cuando `cue` se omite o el buffer aún no ha terminado de decodificarse, `AudioBus.tone()` conserva el oscilador original como respaldo inmediato.

## 5. Fuentes de código y sustitución

- `src/core/foley_bank.js`: banco de 100 efectos, tres camas de sonido y funciones que sintetizan muestras PCM.
- `src/core/audio.js`: reproducción, tono simple, espacialización estéreo, caché, jetpack y buses; carga local asíncrona de muestras con síntesis original como respaldo.
- `src/core/mixer.js`: familias de nivel independientes.
- `assets/audio/manifest.json` y `assets/audio/provenance.json`: asignaciones, licencias, fuentes, hashes y transformaciones del lote integrado.
- `scripts/prepare_audio.py`: reproducción del procesamiento desde los ZIP originales CC0; `requirements-audio.txt` declara sus herramientas.
- `make.py`: incorpora el audio runtime y `docs/AUDIO-CREDITS.md` en el XDC.
- `src/game/soundscape.js` y `src/game/sound_events.js`: disparadores, distancia, panorama y clima.
- `src/game/biome_music.js`: música de biomas y cuevas.
- `src/game/intro_score.js`: pieza de presentación.
- Los demás módulos citados en las tablas invocan los efectos o tonos en cada evento.

Para Webxdc, los recursos de audio seleccionados quedan dentro del paquete y no requieren conexión a Internet. El lote inicial de 17 efectos y tres beds ya está integrado; los restantes cues, tonos y la música MIDI están pendientes. Antes de integrar nuevas fuentes hay que verificar licencia, procedencia y atribuciones de cada archivo.

## Criterios confirmados para la siguiente fase

- Sustituir efectos, tonos directos, camas ambientales y música.
- Efectos: audio descargado, con carácter retro/pixelado; procurar una muestra distinta por cada ID con nombre. Para los 51 puntos de tonos simples, agrupar por contexto/función: compartir clips entre tonos equivalentes, pero conservar muestras específicas para herramientas, combate y navegación.
- Si no se encuentra un recurso licenciado que encaje bien con un cue, conservar ese cue sintetizado temporalmente en vez de forzar una sustitución inadecuada.
- Formato de audio: enfoque mixto optimizado (WAV PCM para efectos cortos; OGG Vorbis para loops/camas continuas; música en MIDI, sintetizada con el banco GM local). Los formatos concretos se validarán en el runtime Webxdc antes de integración.
- Preservar la lógica sonora implementada: disparadores, sincronía, distancia, panorama, variaciones, buses/controles de mezcla, pausas y transiciones; cambiar las fuentes sin alterar el comportamiento del juego.
- Camas continuas: buscar loops grabados para `turbine`, `jet` y `room`; la turbina/jet deben conservar respuesta dinámica al estado y potencia del vehículo (p. ej., nivel y tono/velocidad del loop).
- Música: 12 archivos MIDI diferentes, uno por cada contexto actual (10 biomas, cueva y presentación), con un banco General MIDI clásico tipo PC de los años noventa. Seguir el carácter actual de cada perfil. Cada contexto se reproduce en loop; al cambiar, conservar el fundido actual de tres segundos. Reproducir MIDI en tiempo real con un sintetizador local integrado y el banco SF2 incluido; no depender de Web MIDI ni de servicios externos.
- Respaldo del MIDI ante incompatibilidad/error: pendiente de decidir después de medir compatibilidad y rendimiento en Webxdc; por ahora no implementar un fallback.
- Adaptación autorizada: recortar silencios, normalizar, ajustar pitch/velocidad, aplicar fundidos y preparar loops; conservar originales y registrar las modificaciones junto a la licencia.
- Licencias aceptables: CC0 o CC-BY. Los créditos se incluirán en un archivo del proyecto, no necesariamente en una pantalla del juego.
- Mantener los recursos dentro del XDC para reproducción sin conexión. No se fijó un límite de tamaño.
- Primer lote ya integrado: 17 efectos con muestra individual y los tres beds, todos procedentes de paquetes oficiales de Kenney CC0. Las asignaciones, conversiones, hashes y URLs constan en `assets/audio/manifest.json`, `assets/audio/provenance.json` y `docs/AUDIO-CREDITS.md`; los ZIP originales se conservan en `assets/audio/source/`.
- El cargador local es asíncrono y conserva la síntesis original como respaldo de arranque o ante error de carga. `make.py` incluye los archivos runtime y el documento de créditos dentro del XDC. Aún no hay MIDI/SF2 ni migración de los otros efectos y tonos simples.
