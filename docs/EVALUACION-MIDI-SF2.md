# Evaluación técnica de audio: lote actual (Fase B) y música MIDI/SF2 (Fase C)

**Fecha:** 16 de diciembre de 2026  
**Base evaluada:** VOYAGER `1.7.57` (`voyager.xdc` = **1.729,4 KB / ~1,7 MB**).

Este documento recoge mediciones locales del primer lote de audio integrado y una comparativa verificada de motores MIDI + bancos General MIDI SF2/SF3 para decidir la arquitectura de la **Fase C** antes de integrar código o archivos pesados.

---

## 1. Auditoría cuantitativa del lote actual (20 archivos CC0)

Medido directamente con `python3 scripts/prepare_audio.py --verify` sobre `assets/audio/runtime/` frente a la referencia procedural `synthFoley(id)` (silencio recortado al umbral de 2 % del pico para calcular RMS activo):

| Tipo | ID | Dur. total (ms) | Dur. activa (ms) | Cola silenciosa (ms) | Pico WAV/OGG | RMS activo clip | RMS synth | Diferencia aprox. |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| effect | `acRay` | 235,4 | 228,6 | 6,7 | 0,905 | 0,429 | 0,089 | **+13,7 dB** |
| effect | `shieldHit` | 954,0 | 613,2 | 336,3 | 0,902 | 0,331 | 0,076 | **+12,8 dB** |
| effect | `shieldBreak` | 953,4 | 612,3 | 336,4 | 0,901 | 0,329 | 0,120 | **+8,8 dB** |
| effect | `robotBurst` | 1356,8 | 1316,1 | 40,6 | 0,894 | 0,255 | 0,141 | **+5,1 dB** |
| effect | `acImpact` | 777,5 | 732,4 | 45,0 | 0,896 | 0,211 | 0,128 | **+4,3 dB** |
| effect | `acSeeker` | 676,6 | 425,7 | 250,9 | 0,898 | 0,174 | 0,085 | **+6,2 dB** |
| effect | `reactorBurst` | 2000,0 | 999,7 | **975,7** | 0,902 | 0,178 | 0,147 | +1,7 dB |
| effect | `bootRock` | 105,9 | 40,7 | 65,1 | 0,899 | 0,144 | 0,096 | +3,5 dB |
| effect | `bootSoil` | 777,6 | 40,7 | **736,8** | 0,885 | 0,140 | 0,119 | +1,4 dB |
| effect | `bootSnow` | 374,2 | 159,8 | 214,0 | 0,904 | 0,117 | 0,116 | +0,1 dB |
| effect | `wall` | 351,5 | 161,3 | 190,2 | 0,895 | 0,135 | 0,114 | +1,5 dB |
| effect | `hatchOpen` | 531,6 | 499,4 | 32,1 | 0,898 | 0,136 | 0,152 | -1,0 dB |
| effect | `hatchSeal` | 531,6 | 499,0 | 0,0 | 0,906 | 0,136 | 0,126 | +0,7 dB |
| effect | `mineStone` | 937,4 | 495,4 | **442,0** | 0,885 | 0,129 | 0,135 | -0,4 dB |
| effect | `mineOre` | 167,7 | 89,9 | 77,8 | 0,899 | 0,128 | 0,100 | +2,1 dB |
| effect | `mineCrystal` | 241,2 | 220,3 | 20,9 | 0,883 | 0,079 | 0,110 | -2,9 dB |
| effect | `acIncoming` | 239,2 | 239,2 | 0,0 | 0,522 | 0,083 | 0,073 | +1,1 dB |
| bed | `room` | 4920,0 | 4920,0 | 0,0 | 0,874 | 0,416 | 0,114 | **+11,2 dB** |
| bed | `turbine` | 4920,0 | 4920,0 | 0,0 | 0,860 | 0,182 | 0,273 | **-3,5 dB** |
| bed | `jet` | 4920,0 | 4920,0 | 0,0 | 0,919 | 0,114 | 0,421 | **-11,3 dB** |

**Hallazgos clave (sin modificar los clips todavía, pendiente de escucha):**
- No hay clipping (`clip=0` en los 20 archivos) y todos los hashes SHA-256 de origen y salida coinciden.
- Hay un desbalance de **~25 dB** entre extremos (`acRay` +13,7 dB y `room` +11,2 dB frente a `jet` -11,3 dB). Conviene normalizar o aplicar ganancia por clip en `prepare_audio.py` tras prueba auditiva.
- Varios efectos arrastran colas largas bajo el 2 % del pico (`bootSoil` 737 ms, `reactorBurst` 976 ms, `mineStone` 442 ms) que conviene recortar en Fase B para reducir tamaño WAV y evitar solapes innecesarios.
- En los ZIP locales ya incluidos todavía quedan **123 `.ogg` sin usar** en `kenney-impact-sounds.zip` y **60 `.ogg` sin usar** en `kenney-sci-fi-sounds.zip`.

---

## 1b. Resultado tras normalización y ampliación (Fase B, 48 archivos CC0)

En la segunda ronda se amplió `assets/audio/manifest.json` de **20 a 48 recursos** distintos (45 de 100 cues nombrados + 3 camas continuas; 26 de `kenney-impact-sounds.zip` y 22 de `kenney-sci-fi-sounds.zip`), aplicando recorte de silencios al 2 %, límites explícitos de duración en cuatro clips largos (`ignition` 460 ms, `kitMotor` 520 ms, `pressure` 650 ms, `jetOn` 200 ms), fundidos cortos y normalización de RMS activo hacia `synthFoley(id)` (techo de pico lineal `0,90` en efectos y `0,83` previo a Vorbis con soft-limit suave en `turbine` y `jet`). Todos los parámetros y resultados quedaron registrados en `assets/audio/provenance.json`.

- **Peso runtime total:** `1.957.588` bytes (~1,96 MB; `voyager.xdc` = **2.175,8 KB**, ~10,6 % del límite práctico de ~20 MiB en chatmail).
- **Clipping y hashes:** `clip=0` y SHA-256 de origen/salida verificados en los **48/48** archivos.
- **Equilibrio frente a `synthFoley`:** **43 de 48** recursos quedaron dentro de `±1,2 dB` de su objetivo (`room` bajó de `+11,2 dB` a `+0,1 dB`, `acRay` de `+13,7 dB` a `0,0 dB`, `shieldHit` de `+12,8 dB` a `0,0 dB`, `turbine` de `-3,5 dB` a `-0,2 dB` con `peak=0,945`). Quedan 5 recortados por techo de pico sin distorsionar transitorios: `skids` (`-6,2 dB`), `jet` (`-5,5 dB`, `peak=0,908`), `mineCrystal` (`-2,8 dB`), `mineIolite` (`-1,2 dB`) y `hatchOpen` (`-1,0 dB`).
- **Pendientes en síntesis (55 cues):** las 18 señales de precipitación/clima fino, `windPass`, `wingsUp`/`wingsRest`, `jetOff`/`jetDry`, `gateWake` y los cues tonales de interfaz/comunicaciones, para no forzar impactos ni ruidos incompatibles.

---

## 1c. Ampliación con packs CC0 adicionales y lluvia real (Fase B, 86 archivos CC0)

En la cuarta ronda se amplió `assets/audio/manifest.json` de **48 a 86 recursos** distintos (**83 de 100 cues nombrados + 3 camas continuas**; `2.760.602` bytes en runtime, `clip=0` en los 86/86) incorporando cuatro fuentes CC0-1.0 verificadas con `License.txt` / `SHA256SUMS.txt` verbatim: `kenney-digital-audio.zip` (11), `kenney-interface-sounds.zip` (21), `kenney-rpg-audio.zip` (4, incl. `bookFlip3.ogg` → `pageTurn`, `metalLatch.ogg` → `returnLatch`, `cloth2`/`cloth3` → `wingsUp`/`wingsRest`) y `openmmo-cc0-fishing-weather.zip` (2: `rain-loop.ogg` → `rainBeads` con corte `[1200, 1310]` ms y pasa-altos suave `420 Hz`, `lo=0,0468`; `fishing-splash.ogg` → `rainSplash`, `lo=0,0150`). `scripts/prepare_audio.py` ahora admite `startMs` y `highpassHz`, y aplica `trim` antes de `maxMs` (evitando truncar ataques tras silencios iniciales, como en `jump` y `pursuitServo`). Solo **17 cues** delicados (`rainPair`, 15 partículas de arena/nieve/ceniza/hielo/polvo y `windPass`) permanecen sintetizados porque no se hallaron grabaciones CC0/CC-BY equivalentes en hosts alcanzables.

---

## 1d. Cobertura total de cues/camas y mezcla a mono (Fase B, 103 archivos)

En la quinta ronda se amplió `assets/audio/manifest.json` de **86 a 103 recursos** distintos (**100/100 cues nombrados + 3/3 camas continuas**; `102` CC0-1.0 + `1` CC-BY-4.0 `windPass`) y se añadió conversión automática a **mono** para los efectos puntuales en `scripts/prepare_audio.py` (el paneo estéreo se conserva intacto mediante `StereoPannerNode`). Resultado: **+17 recursos nuevos y `-448.932` bytes (-16,3 %)**, bajando el runtime SFX/beds de `2.760.602` a **`2.311.670` bytes** (`clip=0`, `non_mono=[]`, `dups=[]`, 18/18 cues de precipitación con `dur < 230 ms` y `lo < 0,08`, y `windPass` con `dur=1850 ms`, `wlo=0,0478` y bordes `edge3k=(0,102, 0,101)`). Fuentes incorporadas: `free-sfx-weather-cc0.zip` (5 CC0 de `Robj1925/free-sfx-library`), `ice-spells.zip` (2 CC0 de `bart`/OpenGameArt) y `quiet-lattice-weather.zip` (9 CC0 de Fantozzi y Corsica_S + 1 CC-BY 4.0 `wind_loop.ogg` de JC Sounds, atribución obligatoria en `docs/AUDIO-CREDITS.md`).

En la sexta ronda se añadió la sección **`tones`** a `assets/audio/manifest.json` con **21 clips mono WAV PCM16 CC0-1.0** (`+346.498` bytes; total **`124` recursos**, **`2.658.168` bytes**, `clip=0`, `diff=+0.0 dB` en 19/21, `toolLock` `-0.4 dB`, `toolSwitch` `-3.7 dB` por techo `0.83`), reutilizando los ZIP Kenney ya presentes en `assets/audio/source/` (sin nuevas descargas ni licencias). Se añadió el parámetro opcional `cue` en `AudioBus.tone(..., cue)` con respaldo al oscilador en frío o sin `cue`, y se migraron los **53 renglones / 54 llamadas** originales en **13 módulos** a **50/50 llamadas activas** con `cue` (se eliminaron 4 osciladores redundantes superpuestos a clips completos: `scene_game.js:890,1032,1597` y `jump_drive.js:148`).

---

## 2. Restricción de distribución en Delta Chat / chatmail

- El límite duro de envío/recepción de `.xdc` se eliminó en `chatmail/core` (PRs #5268 y #5058), pero los relays **chatmail** aplican por defecto un límite de mensaje de **30 MiB en base64 ≈ 20 MiB binarios** ([foro Delta Chat](https://support.delta.chat/t/webxdc-how-big-is-too-big-20mb/5545)).
- Hoy `voyager.xdc` pesa **~1,7 MB**. Si se quiere seguir enviando el juego por relays chatmail estándar, el paquete total (juego + efectos + motor MIDI + banco GM + 12 MIDIs) debe mantenerse cómodamente **por debajo de ~20 MiB**.

---

## 3. Comparativa de motores MIDI/SF2 offline

Datos consultados en `registry.npmjs.org` y repositorios upstream (16 de diciembre de 2026):

| Motor | Versión | Licencia | Tamaño relevante (sin comprimir) | Dependencias runtime | Formatos | Ejecución en Webxdc / notas |
|---|---|---|---|---|---|---|
| **`spessasynth_lib`** (`spessasynth_core`) | `4.4.13` (`core 4.4.16`) | **Apache-2.0** | `spessasynth_processor.min.js`: **796 KB**; `index.js`: **110 KB** (tarball 1.224 KB) | `spessasynth_core` → `fflate@0.8.3`, `stb-vorbis` | SF2, SF3, DLS, MIDI 0/1/2 | Compatible con **AudioWorklet** y **Web Worker**. El propio autor documenta un fallo de Chromium en AudioWorklet con archivos **SF3** ([issue #172](https://github.com/spessasus/SpessaSynth/issues/172)); en SF2 plano o en modo Worker funciona sin ese fallo. |
| **`spessasynth_core`** | `4.4.16` | **Apache-2.0** | `dist/index.js`: **1.637 KB** (tarball 1.175 KB) | `fflate@0.8.3`, `stb-vorbis` | SF2, SF3, DLS, MIDI 0/1/2 | Motor puro JS desacoplado de Web Audio; útil si se controla manualmente el worklet/buffer de render. |
| **`js-synthesizer`** (`libfluidsynth`) | `1.13.0` | **BSD-3-Clause** (wrapper) + **LGPL-2.1** (`libfluidsynth`) | SF2: **558 KB**; SF2+SF3 (`with-libsndfile`): **2.315 KB**; `js-synthesizer.min.js`: **32 KB**; worklet min: **29 KB** | 0 npm deps | SF2 (y SF3 con `libsndfile`) | Emscripten/WASM maduro (FluidSynth 2.4.6). Exige separar/documentar la licencia **LGPL-2.1** de `libfluidsynth`. No permite cargar `.wasm` suelto directo en AudioWorklet (usa el bundle JS embebido). |
| **`rustysynth`** (`sinshu/rustysynth`) | crate Rust | **MIT** | Depende de compilación `wasm32` propia | `std` de Rust | SF2, SMF | Muy limpio en licencia (MIT) y determinista, pero requiere toolchain Rust/WASM en build y no trae SF3 de serie (solo en forks). |
| **`webaudio-tinysynth`** | `1.1.3` | **Apache-2.0** | `webaudio-tinysynth.min.js`: **41 KB** (36 KB sin GUI en fork) | 0 | MIDI SMF (**sin SF2**) | Síntesis algorítmica GM tipo FM/oscilador (sin muestras). No cumple el requisito de banco SF2 GM clásico; **solo candidato a fallback** ligero si un dispositivo no tolera SF2/WASM. |
| **`@logue/sf2synth`** | `0.9.0` | **MIT** | Unpacked **69.337 KB** | `bootstrap`, `@logue/reverb` | SF2 (sin chorus/portamento) | Demasiado pesado por dependencias UI y diseño heredado de WebMidiLink. **Descartado**. |

---

## 4. Comparativa de bancos General MIDI (SF2 / SF3)

| Banco | Tamaño | Licencia | Compatibilidad con chatmail (~20 MiB) | Observaciones |
|---|---:|---|---|---|
| **Sub-banco SF2 recortado** (derivado de `FluidR3_GM.sf2` o `MuseScore_General.sf2`) | ~2–8 MB (estimado según presets de los 12 MIDI) | **MIT** | **Sí** (margen amplio) | Solo incluye los instrumentos GM usados por las 12 piezas. Evita el bug SF3 de Chromium, conserva SF2 puro y licencia MIT sin ambigüedad. Requiere script reproducible de recorte. |
| **`FluidR3Mono_GM.sf3`** (MuseScore 2.0–2.1) | **13,8 MB** | **MIT** | **Ajustado** (~16–18 MB XDC total) | Banco GM completo comprimido en Ogg Vorbis; licencia MIT limpia. Obliga a usar SF3 (evitar AudioWorklet en Chromium o usar Worker / FluidSynth WASM). |
| **`TimGM6mb.sf2`** (Tim Brechbill) | **5,7 MB** | **GPL-2.0** | **Sí** (~7,5–9 MB XDC total) | Muestras cortas y sin variaciones, carácter GM compacto. Exige revisar implicaciones de redistribución **GPL-2.0** junto con un repositorio MIT. |
| **`GeneralUser GS 2.0.3`** (S. Christian Collins) | **32,3 MB** (~30,8 MiB) | Licencia propia permisiva (con nota de origen incierto en muestras heredadas) | **No** (supera ~20 MiB en SF2 puro) | Muy buena calidad/tamaño para apps de escritorio. No cabe en relays chatmail estándar sin recortarlo o comprimirlo a SF3, y su licencia advierte que no se garantiza el 100 % del origen de muestras antiguas. |
| **`FluidR3_GM.sf2`** / **`MuseScore_General.sf2`** completos | **148 MB** / **208 MB** | **MIT** | **No** | Inviables sin comprimir o recortar para Webxdc/chatmail. |
| **Arachno** / **bancos SC-55 o Microsoft GS** | 136 MB+ | No comercial / muestras Roland sin permiso | **Excluidos** | No aptos para redistribuir en el paquete. |

---

## 5. Decisión confirmada para Fase C (pendiente de implementar y medir)

- **Arquitectura elegida e implementada como prototipo medible (Fase C):** **`spessasynth_lib` (Apache-2.0)** con un **sub-banco SF2 recortado (MIT)** derivado únicamente de los presets GM que usen las 12 piezas MIDI, conservando la música procedural Web Audio como respaldo automático.

## 6. Prototipo Fase C implementado (mediciones locales offline)

- **12 archivos MIDI (`scripts/generate_midis.mjs`):** `assets/audio/runtime/music/*.mid` = **`7.157` bytes** en total (10 biomas + `cave.mid` de `34,56 s` en loop + `intro.mid` de `32,00 s` exactos).
- **Sub-banco SF2 recortado (`scripts/trim_soundfont.mjs`):** `assets/audio/runtime/music/voyager-gm.sf2` = **`8.340.746` bytes (`7,95 MiB`)**, **10 presets / 65 muestras PCM16** (delta máx. `0` frames tras decodificar `FluidR3_GM.sf3` MIT SHA-256 `9ab14468...`). Cero muestras comprimidas, cero muestras silenciosas.
- **Motor vendoreado sin deps runtime en npm:** `assets/audio/vendor/spessasynth/spessasynth_client.min.js` (`539,2 KB`, ESM tree-shaken `{ WorkletSynthesizer, Sequencer }`) + `spessasynth_processor.min.js` (`797 KB`) + `LICENSE` (Apache-2.0) + `NOTICE.txt`.
- **Integración con respaldo automático (`src/game/midi_music.js`):** un solo `WorkletSynthesizer` compartido por `AudioBus` (~8 MB SF2 en RAM); hooks opcionales en `BiomeMusic` (`fade-out 1,5 s → cambio → fade-in 1,5 s` = `3 s`) e `IntroMusic`. Sin `AudioWorklet`, ante fallo de `addModule`/SF2 o si falla un `.mid`, cae de forma transparente a la síntesis procedural existente.
- **Tamaño total de `voyager.xdc`:** **`10.783,5 KB` (`10,53 MiB`)** — ~53 % del límite práctico de ~20 MiB de relays chatmail (incluyendo juego, 103 SFX/beds en mono, 12 MIDI, SF2, `spessasynth` y licencias).
- **Prueba de render offline en Node.js (`SpessaSynthProcessor`, 44,1 kHz, efectos activos) y calibración de ganancia:** las 12 piezas (6 s c/u = 72 s de audio) se sintetizaron en `2,4 s` (~30× tiempo real) con RMS `0,0138–0,0231` en biomas, `0,0081` en `CAVE` y `0,0458` (`peak=0,1978`) en `INTRO`, sin errores ni clipping. Al comparar contra la síntesis procedural de referencia (`performIntro` 0–6 s: `rms=0,0712`, 32 s completo: `rms=0,0662`, `peak=0,2627`), la razón `0,0712 / 0,0458 = 1,55` llevó a ajustar `INTRO_MIDI_GAIN = 1.55` y `BIOME_MIDI_GAIN = 1.05` (antes `0,82` y `0,72`).

**Pendiente antes de dar por cerrada la Fase C:**
1. Probar en navegador real / Delta Chat móvil la carga de `import(clientPath)`, `audioWorklet.addModule(processorPath)`, RAM real, posibles cortes al cambiar de bioma y escucha comparativa de niveles (`BIOME_MIDI_GAIN = 1.05`, `INTRO_MIDI_GAIN = 1.55`).
2. Vigilar en Chromium el posible desfase de reloj de `WorkletSynthesizer` documentado en `spessasynth_lib` #39 durante la reproducción de `intro.mid` (el manejador lee `seq.currentHighResolutionTime`).
3. Confirmar si se mantiene indefinidamente el respaldo procedural o se define una alternativa ligera tras medir dispositivos objetivo.
