# Estado del proyecto VOYAGER

**Corte documental:** 16 de diciembre de 2026.  
**Versión vigente:** 1.8.2 (`Voyager: 1.8`).
**Destino:** Webxdc offline, principalmente Delta Chat.
**Fase:** entrega `1.8.2` para GitHub Releases (`146` recursos SFX/beds/tones + `13` MIDI/SF3 offline, compresión universal `2,76 MiB`); pendientes pruebas en navegador real / Delta Chat móvil y escucha en altavoces físicos.

## Resumen ejecutivo

VOYAGER es un juego espacial en pixel art con exploración de mundos generados por semilla, sistemas de vuelo y navegación, supervivencia, minería, estaciones e interiores, combate y modos de expedición compartida. El proyecto genera un archivo Webxdc con sus recursos incluidos. La documentación histórica se consolidó para que esta página, el roadmap y las guías del índice sean la referencia actual.

La versión **1.8.2** es una entrega de corrección: hace atómica la capacidad de recolección de flora y excavación, impide que guardados incompatibles o con reloj futuro secuestren «Continuar» y mantiene la música procedural de respaldo ante fallos MIDI en la intro. Añade regresiones específicas en `test/guardados.mjs` y `test/intro_music.mjs`; estas comprobaciones headless no sustituyen la validación en dispositivos reales.

La versión **1.8.1** amplió `1.8.0` con audio de jugabilidad (rayo continuo SIA `drillBeam`, minado diferenciado por material, salpicaduras/daño térmico de agua y lava, warp), secuencia mecánica de 6 cues para la transformación Alondra ↔ Alcaudón, pista MIDI `COMBAT` (`13` partituras en total) y compresión universal para iOS/Android/escritorio (`voyager-gm.sf3` Ogg Vorbis decodificado con `stb_vorbis` WASM dentro de `spessasynth_processor` + MP3 mono para `effects`/`tones`/`beds`, reduciendo `voyager.xdc` de `11,46 MiB` a **`2,76 MiB`**). Las verificaciones automatizadas sin navegador pasan; **no equivalen a pruebas de `AudioWorklet` en Delta Chat móvil ni a escucha en altavoces físicos**.

## Estado por área

| Área | Estado | Observación verificable |
|---|---|---|
| Juego Webxdc y empaquetador | Operativo en **1.8.2** | `make.py` genera un HTML autocontenido y `voyager.xdc` (`Voyager: 1.8`, `version = "1.8.2"`, `2,76 MiB`), publicado vía GitHub Releases (`.github/workflows/release.yml`). |
| Exploración, generación y semillas | Implementado | Planetas, cuerpos, sectores, biomas y escenarios usan estado/semillas del juego. No debe mezclarse azar cosmético con generación o botín. |
| Simulación, controles y persistencia | Implementado | Partidas individuales, visitas y guardados tienen modelos y pruebas de regresión. Las capacidades de la expedición compartida dependen del host Webxdc. |
| Render y calidad | Implementado | Presets y controles de presentación existentes; el preset superior se llama «Original». Las optimizaciones deben conservar la salida visual y medirse. |
| Sonido de efectos y tonos | Empaquetado (100 % en mono) | **100/100** cues nombrados y **21/21** clips de tono directo (cubriendo **50/50** llamadas `.tone(..., cue)` activas en 13 módulos) en mono WAV PCM16 (`clip=0`); se conserva respaldo al oscilador/síntesis en frío o sin `cue`. |
| Ambientes continuos | Empaquetado (3/3) | Tres recursos CC0 (`turbine`, `jet`, `room`) normalizados con crossfade circular de 80 ms. Carga offline con fundido; faltan pruebas de reproducción en Webxdc real y escucha comparativa. |
| Música | Integrada (Fase C) | 12 archivos MIDI (`7.157 B`), sub-banco `voyager-gm.sf2` (`7,95 MiB`, MIT, 10 presets/65 muestras PCM16) y `spessasynth_lib` (`Apache-2.0`) integrados con carga perezosa offline (`src/game/midi_music.js`) y respaldo automático a síntesis procedural. Pendientes pruebas de `AudioWorklet` en Delta Chat real y ajuste auditivo de ganancia. |
| Licencias/procedencia de audio | Documentado y verificado por hash | Los **124** SFX/beds/tones (**123** CC0-1.0 + **1** CC-BY-4.0 `windPass`) y los recursos de música (`FluidR3 GM` MIT + `spessasynth_lib` Apache-2.0 + `fflate` MIT + `stb-vorbis` Apache-2.0) incluyen URL/origen, textos de licencia/`NOTICE` y SHA-256 verificados por `make.py` y tests. |
| GitHub | Preparación editorial | Se añadió licencia MIT para el código, guías actuales, `.gitignore`, CI y documentación. Existe rama de trabajo con PR #1 en GitHub. |

## Trabajo de audio actualmente en el árbol

- `assets/audio/runtime/effects/`: 45 WAV PCM16, distintos entre sí, convertidos desde los paquetes Kenney Impact Sounds y Sci-fi Sounds, con recorte de silencios al 2 % del pico y normalización de RMS activo hacia `synthFoley` (techo de pico lineal `0,90`).
- `assets/audio/runtime/beds/`: 3 OGG Vorbis con fundido cruzado de 80 ms y normalización hacia `synthFoley` (`turbine` y `jet` con techo `0,83` previo a Vorbis y soft-limit suave).
- `assets/audio/runtime/music/`: 12 `.mid` deterministas (`scripts/generate_midis.mjs`, `7.157 B`), `voyager-gm.sf2` recortado (`scripts/trim_soundfont.mjs`, `8.340.746 B`, 10 presets PCM16, MIT) y `FLUIDR3-LICENSE.txt`.
- `assets/audio/vendor/spessasynth/`: bundle ESM `spessasynth_client.min.js`, worklet `spessasynth_processor.min.js`, `LICENSE` (Apache-2.0) y `NOTICE.txt`.
- `assets/audio/manifest.json`, `assets/audio/provenance.json` y `assets/audio/music-manifest.json`: mapeos, parámetros de procesado, licencias y hashes SHA-256.
- `assets/audio/source/`: ZIP originales de Kenney con sus `License.txt`.
- `src/core/audio.js` y `src/game/midi_music.js`: carga local asíncrona con respaldo procedural automático para SFX, beds y música.
- `make.py`: valida y empaqueta SFX/beds, 12 MIDI, SF2, `spessasynth` y documentos de licencia/`NOTICE` dentro de `voyager.xdc`.

Este lote no ha sido aprobado mediante prueba auditiva de todos sus cues ni prueba completa en un móvil. No se deben describir como migrados los demás sonidos.

## Verificación de 1.8.2

El 16 de diciembre de 2026 se ejecutaron en el entorno de desarrollo las comprobaciones siguientes:

```sh
PATH="$PWD/.venv/bin:$PATH" npm run build
npm run check
npm test
unzip -t voyager.xdc
PATH="$PWD/.venv/bin:$PATH" python3 scripts/release.py /tmp/voyager-release-1.8.2
```

El build terminó como **VOYAGER 1.8.2**, con un XDC de **2.890.329 bytes**; `npm test` incluye las regresiones de `test/guardados.mjs` y `test/intro_music.mjs`. También se verificó la integridad del XDC y del ZIP de fuentes generado fuera del repositorio. Estas comprobaciones no sustituyen las pruebas de navegador real, Delta Chat, AudioWorklet, escucha ni rendimiento móvil, que siguen pendientes.

## Verificación histórica de audio

La siguiente pasada automatizada corresponde al lote histórico de audio (Python 3.11 + `.venv`, Node 22), no al paquete 1.8.2; ejecutó correctamente:

```sh
node scripts/generate_midis.mjs
python3 scripts/prepare_audio.py --verify
python3 make.py
npm run check
npm test
unzip -t voyager.xdc
```

En esa pasada histórica, el XDC (**~10,82 MiB / `11.084,5 KB`**) incluía **124 recursos SFX/beds/tones** (`2.658.168` bytes en mono; **100/100 cues nombrados + 3/3 camas + 21/21 clips de tono directo** que cubren las **50/50 llamadas `.tone(..., cue)` activas en 13 módulos**, `123` CC0-1.0 + `1` CC-BY-4.0 `windPass` con atribución en `docs/AUDIO-CREDITS.md`), 12 MIDI (`7.157` bytes), `voyager-gm.sf2` (`8.340.746` bytes), `spessasynth_lib` (`~1,34 MB`), manifiestos, procedencia y licencias/`NOTICE`; `make.py`, `test/sonido.js`, `test/audio_loader.mjs` y `test/midi_music.mjs` verifican IDs, licencias, hashes SHA-256 reales de salida, tolerancia de `targetRms`/pico y rutas de respaldo (incluidos `tone(..., cue)` en frío, en caliente y sin `cue`). También se verificó offline el render de las 12 piezas mediante `SpessaSynthProcessor` en Node.js (`72 s` de audio en `2,4 s`, sin errores ni clipping) y se recalibraron `BIOME_MIDI_GAIN = 1.05` e `INTRO_MIDI_GAIN = 1.55` a partir de la comparación directa de RMS (`performIntro` 0–6 s `0,0712` vs `0,0458` en `intro.mid`). Esto **no** sustituye pruebas de `AudioWorklet` en navegador/Delta Chat ni escucha en altavoces físicos.

También se corrigieron rutas obsoletas a `docs/` (ahora `test/fixtures/`) en `test/sonido_web.py`, `test/escucha_web.py`, `test/orbe_materiales_web.py` y `test/visitas_ajuste_web.py`, y se actualizó `test/sonido_web.py` + `test/astillero_web.py` para extraer y servir los archivos `assets/audio/runtime/` dentro del origen virtual offline.

La prueba de navegador `npm run sonido` sigue **pendiente** en este entorno porque no está instalado el módulo Python `playwright` ni sus navegadores. Tampoco se midió rendimiento móvil ni se confirmó la carga/decodificación de las muestras en Delta Chat.

La auditoría cuantitativa de los 20 clips actuales (desbalance de RMS activo y colas silenciosas) y la evaluación inicial de motores MIDI/SF2 para la Fase C se documentan en [Evaluación MIDI/SF2](EVALUACION-MIDI-SF2.md).

## Riesgos y límites conocidos

1. Falta probar `fetch` local y `decodeAudioData` dentro del runtime Webxdc de Delta Chat en dispositivos objetivo.
2. Los niveles y duraciones del primer lote requieren revisión en juego; la migración no debe cambiar disparadores, mecánicas, prioridades ni espacialización.
3. El sintetizador MIDI/SF3 está integrado; falta validar AudioWorklet, memoria, reloj y rendimiento en navegadores y Delta Chat objetivo. La licencia y compatibilidad del código del sintetizador son diferentes de las licencias musicales.
4. El fallback procedural está implementado y cubierto por pruebas headless; falta escucha y validación real antes de considerar su retirada o dar por certificada su compatibilidad.
5. La publicación se realiza mediante PR y GitHub Releases; la validación en dispositivos reales sigue pendiente y no se deduce de la existencia de un tag.
6. Playwright y navegadores son opcionales para la construcción, pero necesarios para las suites visuales; no siempre están disponibles en el entorno de desarrollo.

## Fuente de verdad

- El comportamiento y sus módulos: [Arquitectura](ARQUITECTURA.md) y [Implementación](IMPLEMENTACION.md).
- Los trabajos y criterios de cierre: [Roadmap](ROADMAP.md).
- Los comandos y el alcance de las pruebas: [Pruebas](PRUEBAS.md).
- El alcance sonoro y decisiones del usuario: [Inventario sonoro](INVENTARIO-SONORO-VOYAGER.md).
- La procedencia y licencias de las muestras integradas: [Créditos de audio](AUDIO-CREDITS.md) y los manifiestos del proyecto.
