# Decisiones de diseño vigentes

## Producto y distribución

- VOYAGER se distribuye como Webxdc y los adjuntos deben poder jugarse sin depender de una conexión de Internet.
- La experiencia compartida se limita a las APIs Webxdc del host; no introducir un backend externo en este paquete.
- El lema español de portada es **«Descubre el universo»** (inglés: **“Discover the universe”**).
- Todo el código, releases y artefactos se mantienen en **GitHub** (`v1.8.0` y `.github/workflows/release.yml`); no se sube nada a Google Drive salvo petición expresa del usuario.

## Gráficos

- Preservar pixel art nítido, contenido, densidad, capas, animación y efectos visuales.
- Se aceptan cachés que consuman más memoria si aceleran el juego, siempre con límite e invalidación correcta.
- No afirmar una mejora de rendimiento sin medirla y documentar método/entorno.
- El preset de máxima calidad se denomina **Original**, conserva su aspecto actual y no se añade un preset adicional.
- En presets inferiores, no modificar la salida visual sin consultarlo; priorizar optimizaciones internas visualmente equivalentes.

## Audio: alcance y lógica

- Reemplazo aprobado para efectos, tonos directos, camas ambientales y música.
- Efectos descargados con carácter retro/pixelado; una muestra distinta por ID de cue siempre que la fuente encaje y la licencia se verifique.
- Los 53 renglones / 54 llamadas originales de tonos simples en 13 módulos se agruparon según función/contexto en 21 clips CC0-1.0 (50 llamadas activas), conservando muestras específicas para herramientas, combate y navegación.
- Reemplazar turbina, jet y ambiente de habitación por loops, conservando la respuesta dinámica de turbina/jet al estado/potencia.
- Mantener disparadores, sincronía, distancia, paneo, variación, buses, niveles, pausa y transiciones. Cambiar la fuente, no la mecánica.
- Si no se encuentra un recurso con licencia adecuada que encaje, dejar el cue sintetizado temporalmente.

## Música (Fase C en prototipo medible)

- Doce archivos MIDI generados de forma determinista: diez biomas, cuevas y presentación.
- Arquitectura actualizada en `1.8.1` ([Evaluación MIDI/SF2](EVALUACION-MIDI-SF2.md)): **`spessasynth_lib` (Apache-2.0)** + **sub-banco SF3 recortado (MIT)** (`voyager-gm.sf3`, 10 presets / 65 muestras Ogg Vorbis `q=0.45`, `1,18 MiB`, decodificadas con el `stb_vorbis` WASM integrado en `spessasynth_processor.min.js`, sin depender del decodificador OGG de iOS WKWebView), reduciendo `voyager.xdc` de `11,46 MiB` a **`2,76 MiB`**.
- Efectos puntuales, tonos directos y camas ambientales en **mono** MP3 (`MPEG_LAYER_III`, `q=0.5`, cabeceras `Xing`/`Info` + `LAME` gapless en las 5 camas; se conservan `uiTick.wav` y `jetOff.wav` por ser más pequeños) para compatibilidad total iOS/Android/escritorio (`146` recursos = `659.528` bytes en runtime); `145` CC0-1.0/dominio público y `1` CC-BY-4.0 (`windPass`, atribución en `docs/AUDIO-CREDITS.md`).
- Tonos directos (`AudioBus.tone(..., cue)`): los 53 renglones / 54 llamadas originales en **13 módulos** (se consolidaron 4 capas osciladoras redundantes) quedan cubiertos al **100 %** (**50/50 llamadas activas** mapeadas a **21 clips CC0-1.0** reutilizando los ZIP ya presentes). El 7.º parámetro `cue` es opcional y conserva el respaldo automático al oscilador cuando falta o el buffer aún no ha cargado, manteniendo intacto `test/ajustes_web.py`.
- Síntesis MIDI en tiempo real con recursos locales (`BIOME_MIDI_GAIN = 1.05`, `INTRO_MIDI_GAIN = 1.55`); no Web MIDI ni servicios externos.
- Loop por contexto y transición de tres segundos al cambiar de tema (`fade-out 1,5 s → swap → fade-in 1,5 s` sobre un único `WorkletSynthesizer`).
- Respaldo procedural de música (`biome_music.js`, `intro_score.js`): permanece activo en `1.8.0`, pero **se planea retirarlo** una vez validados `AudioWorklet`, rendimiento y `spessasynth_lib` #39 en navegador real y Delta Chat móvil.

## Formatos y licencias de audio

- Enfoque mixto: WAV PCM para efectos cortos; OGG Vorbis para beds; MIDI para música. Validar todo dentro del Webxdc.
- Se aceptan CC0 y CC-BY; atribución/documentación para CC-BY en un archivo del proyecto.
- Se autorizan recorte de silencios, normalización, pitch/velocidad, fundidos y edición de loops si se conservan originales y se registran cambios.
- Sin tope de tamaño fijado; informar tamaño de una selección antes de decidir otra cosa.

## Licencia del repositorio

- El usuario eligió MIT para el código, con titular indicado como **VOYAGER contributors**.
- Las licencias del audio y otros recursos de terceros continúan siendo sus propias licencias; MIT no reemplaza ni amplía permisos de terceros.
