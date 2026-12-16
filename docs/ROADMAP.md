# Roadmap VOYAGER

Este roadmap separa funciones ya disponibles de trabajo pendiente. No es una promesa de fechas; cada fase pasa a «completada» sólo después de implementar, probar y documentar su salida. La versión vigente es **1.8.1** (`Voyager: 1.8`).

## Objetivo vigente

Mantener el juego jugable offline en Webxdc, conservar generación, controles, persistencia, gameplay y presentación visual; completar la migración de audio bajo las decisiones confirmadas por el usuario. Después, cerrar pruebas de compatibilidad, empaquetar la release y publicar el repositorio por el usuario.

## Fase A · Documentación y estructura GitHub

**Estado:** preparada en el paquete actual.

- README, arquitectura, estado, funcionalidades, pruebas, contribución, decisiones y roadmap consolidados.
- Retirar de la documentación vigente los informes/guías de tareas antiguas ya implementadas que no son imprescindibles como referencia.
- Mantener fixtures históricos que requieren pruebas bajo `test/fixtures`, no mezclados con documentación de producto.
- MIT para código con titular «VOYAGER contributors»; excepciones y créditos de activos en sus manifiestos.
- ZIP listo para importar a GitHub; no se crea repositorio remoto ni se publica automáticamente.

## Fase B · Reemplazo de efectos y camas

**Estado:** efectos, camas y tonos empaquetados (**124/124**); pendientes pruebas en navegador/móvil y escucha real.

### Hecho en los lotes B1–B5
- Cargador offline y empaquetado de recursos con fallback a síntesis (`src/core/audio.js`, `make.py`).
- **100 de 100 cues nombrados**, **3 de 3 camas continuas** y **21 clips de tono directo** (cubriendo las **50/50 llamadas `.tone(..., cue)` activas en 13 módulos** tras consolidar 4 capas osciladoras redundantes de los 53 renglones / 54 llamadas originales) tienen muestra licenciada en mono (`123` CC0 1.0 + `1` CC-BY 4.0 `windPass`, `2.658.168` bytes en runtime, `clip=0`).
- Manifiesto, hashes SHA-256, fuentes ZIP y procedimiento reproducible (`scripts/prepare_audio.py`) documentados en `docs/AUDIO-CREDITS.md`.

### Pendiente
1. Escucha física en altavoces/móviles para afinar niveles, duraciones y transiciones de los nuevos clips (incluidos los 17 de R5, los 21 de R6 y el balance `BIOME_MIDI_GAIN=1.05` / `INTRO_MIDI_GAIN=1.55`) sin alterar disparadores.
2. Probar el audio local dentro de Webxdc real, incluida carga en frío, offline, pausa, silencio, pérdida de foco, error de decodificación y desfase de reloj `spessasynth_lib` #39 en Chromium 154/155.
3. Ejecutar `npm run sonido` en un entorno con Playwright/Chromium.

**Criterio de salida:** cada asset empaquetado tiene origen/autor/licencia, hash y transformación; IDs cubiertos están listados; build y pruebas pasan; validación web y en dispositivos objetivo se documenta sin exagerar resultados.

## Fase C · Música MIDI y banco GM

**Estado:** prototipo offline integrado; falta validación real en navegador/Delta Chat y escucha física.

- 12 archivos MIDI generados de forma determinista (`scripts/generate_midis.mjs`: diez biomas, cueva y *Espacio profundo*, `7.157` bytes).
- Sub-banco SF2 PCM16 recortado de `FluidR3 GM` MIT (`voyager-gm.sf2`, 10 presets / 65 muestras, `7,95 MiB`, `scripts/trim_soundfont.mjs`).
- Motor `spessasynth_lib@4.4.13` (`Apache-2.0`) integrado en `src/game/midi_music.js` con respaldo automático a la síntesis Web Audio procedural y ganancias recalibradas (`BIOME_MIDI_GAIN = 1.05`, `INTRO_MIDI_GAIN = 1.55`).
- Conserva loop por contexto, fundido cruzado de tres segundos, bus de Música, volumen, pausa y sincronía con la presentación (`test/midi_music.mjs`).
- **Pendiente:** probar `AudioWorklet`, memoria, arranque, CPU, posibles cortes al cambiar de bioma y el posible desfase de reloj de `spessasynth_lib` #39 en Chromium/Delta Chat Android. Tras validar la música MIDI/SF2 en dispositivos reales, se planea retirar el respaldo procedural (`biome_music.js`, `intro_score.js`).

**Criterio de salida:** 12 MIDI reproducibles offline con el banco local, sin Web MIDI ni endpoints; licencias/atribuciones completas; bucles y cambios de bioma válidos; compatibilidad/rendimiento informados y suite de audio ejecutada en un Webxdc objetivo.

## Fase D · Integración y release

**Estado:** `1.8.0` publicada en GitHub Releases (`v1.8.0`, con `voyager-1.8.0.xdc` y `.sha256`). **`1.8.1`** preparada en PR #2 para publicarse vía GitHub Releases (`v1.8.1`, con `voyager-1.8.1.xdc` y `.sha256` generados automáticamente por `.github/workflows/release.yml`, que ahora verifica que el tag coincida con `package.json` y admite `workflow_dispatch`); pendientes las pruebas en navegador/móvil y escucha real.

1. Versionado `1.8.0` (`Voyager: 1.8`) consolidado en `package.json`, `make.py`, `src/game/changelog.js`, `test/smoke.js`, `README.md` y docs.
2. `build`, sintaxis, suite headless, `test/sonido.js`, `unzip -t` y CI `build-and-test` / `release-xdc` ejecutados en verde; falta correr `npm run sonido` (Playwright/Chromium) y pruebas manuales en Delta Chat / móvil.
3. Reprobar en dispositivo objetivo: nueva partida, semillas, guardar/cargar, importar/exportar, modos compartidos, input teclado/tacto/mando, controles de sonido, pausa, pantalla pequeña, host sin audio y recursos offline.
4. Tamaño del XDC (`11.350.587` B / `11.084,6 KB`) y SHA-256 publicados junto con fuentes/licencias reproducibles; `scripts/release.py` incluye `.mid`, `.sf2` y `LICENSE`.
5. **Distribución:** todo se mantiene en **GitHub** (no subir artefactos a Google Drive salvo petición expresa del usuario).

## No objetivos sin nueva decisión

- No bajar resolución, densidad, cantidad de objetos, efectos, capas, animaciones o contenido de juego para resolver problemas de rendimiento.
- No cambiar los seis presets ni la apariencia del perfil superior «Original».
- No cambiar lógica de gameplay, semillas, guardados, input o generación como efecto secundario del reemplazo de sonido.
- No depender de audio online dentro de la partida.
