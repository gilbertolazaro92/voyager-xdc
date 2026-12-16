# Roadmap VOYAGER

Este roadmap separa funciones ya disponibles de trabajo pendiente. No es una promesa de fechas; cada fase pasa a «completada» sólo después de implementar, probar y documentar su salida. La versión de referencia continúa siendo 1.7.57 hasta que se apruebe una entrega numerada.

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

**Estado:** efectos y camas empaquetados (103/103); faltan los 51 tonos directos y pruebas en navegador/móvil.

### Hecho en los lotes B1–B4
- Cargador offline y empaquetado de recursos con fallback a síntesis (`src/core/audio.js`, `make.py`).
- **100 de 100 cues nombrados** y **3 de 3 camas continuas** tienen muestra única licenciada en mono (`102` CC0 1.0 + `1` CC-BY 4.0 `windPass`, `2.311.670` bytes en runtime, `clip=0`).
- Manifiesto, hashes SHA-256, fuentes ZIP y procedimiento reproducible (`scripts/prepare_audio.py`) documentados en `docs/AUDIO-CREDITS.md`.

### Pendiente
1. Resolver los 51 puntos de tono directo (`audio.tone(...)`) por función/contexto; pueden compartir clip cuando los eventos sean equivalentes, con clips específicos para herramientas, combate y navegación.
2. Escucha física en altavoces/móviles para afinar niveles, duraciones y transiciones de los nuevos clips de clima, viento, alas e interfaz sin alterar disparadores.
3. Probar el audio local dentro de Webxdc real, incluida carga en frío, offline, pausa, silencio, pérdida de foco y error de decodificación.

**Criterio de salida:** cada asset empaquetado tiene origen/autor/licencia, hash y transformación; IDs cubiertos están listados; build y pruebas pasan; validación web y en dispositivos objetivo se documenta sin exagerar resultados.

## Fase C · Música MIDI y banco GM

**Estado:** prototipo offline integrado; falta validación real en navegador/Delta Chat y escucha física.

- 12 archivos MIDI generados de forma determinista (`scripts/generate_midis.mjs`: diez biomas, cueva y *Espacio profundo*, `7.157` bytes).
- Sub-banco SF2 PCM16 recortado de `FluidR3 GM` MIT (`voyager-gm.sf2`, 10 presets / 65 muestras, `7,95 MiB`, `scripts/trim_soundfont.mjs`).
- Motor `spessasynth_lib@4.4.13` (`Apache-2.0`) integrado en `src/game/midi_music.js` con respaldo automático a la síntesis Web Audio procedural y ganancias recalibradas (`BIOME_MIDI_GAIN = 1.05`, `INTRO_MIDI_GAIN = 1.55`).
- Conserva loop por contexto, fundido cruzado de tres segundos, bus de Música, volumen, pausa y sincronía con la presentación (`test/midi_music.mjs`).
- **Pendiente:** probar `AudioWorklet`, memoria, arranque, CPU, posibles cortes al cambiar de bioma y el posible desfase de reloj de `spessasynth_lib` #39 en Chromium/Delta Chat Android, y confirmar si se conserva definitivamente el respaldo procedural.

**Criterio de salida:** 12 MIDI reproducibles offline con el banco local, sin Web MIDI ni endpoints; licencias/atribuciones completas; bucles y cambios de bioma válidos; compatibilidad/rendimiento informados y suite de audio ejecutada en un Webxdc objetivo.

## Fase D · Integración y release

**Estado:** pendiente tras completar B/C.

1. Consolidar el versionado (siguiente versión aún no asignada) y registrar sólo funciones realmente implementadas.
2. Ejecutar `build`, sintaxis, suite headless y suites web relevantes; comprobar el XDC con `unzip -t` y validar que todas las rutas del manifiesto están incluidas.
3. Reprobar: nueva partida, semillas, guardar/cargar, importar/exportar, modos compartidos, input teclado/tacto/mando, controles de sonido, pausa, pantalla pequeña, host sin audio y recursos offline.
4. Revisar tamaño del XDC y hashes, y conservar fuentes/licencias necesarias para reproducirlo.
5. Subir el ZIP fuente al destino Drive acordado; GitHub remoto sólo se publicará cuando el usuario lo haga o lo autorice con destino confirmado.

## No objetivos sin nueva decisión

- No bajar resolución, densidad, cantidad de objetos, efectos, capas, animaciones o contenido de juego para resolver problemas de rendimiento.
- No cambiar los seis presets ni la apariencia del perfil superior «Original».
- No cambiar lógica de gameplay, semillas, guardados, input o generación como efecto secundario del reemplazo de sonido.
- No depender de audio online dentro de la partida.
