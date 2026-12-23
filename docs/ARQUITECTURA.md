# Arquitectura de VOYAGER

## 1. Vista general

VOYAGER se ejecuta como aplicación web embebida en un Webxdc. No tiene servidor de juego: el host proporciona WebView, almacenamiento del adjunto y, para expediciones compartidas, mensajería Webxdc. El paquete no debe depender de CDN, streaming ni servicios de audio.

```text
Teclado / mando / puntero / tacto        APIs del host Webxdc
                  │                              │
                  └────────── src/main.js ───────┘
                               │
                         Engine y escenas
                               │
              modelo determinista → simulación → Canvas 2D
                               │
              AudioBus → Web Audio / AudioWorklet local
                               │
make.py → index.html + icon.png + manifest.toml + recursos
                               │
                            voyager.xdc
```

## 2. Capas y módulos

### Core (`src/core/`)

- `engine.js`: ciclo principal, escenas, actualización y render.
- `input.js`, `renderer.js`, `viewport.js`, `effects.js`: entrada, lienzo, encuadre y presentación.
- `foley_bank.js`: cues sintetizados y formas de onda de respaldo.
- `audio.js`: `AudioContext`, buses, prioridades, paneo, loops, carga local y degradación a síntesis.
- `mixer.js`, `diagnostics.js`, `i18n.js`: mezcla, instrumentación opcional e internacionalización.

### Juego (`src/game/`)

- `scene_game.js`, `world.js`, `environment.js` y módulos de terreno: partida, cuerpos, mundo y ambiente.
- `pseudo3d.js`: prototipo visual Canvas 2D por franjas, proyección/inversa de puntería, elegibilidad de superficie y fallback 2D; no forma parte de la simulación.
- `soundscape.js`, `sound_events.js`, `biome_music.js`, `midi_music.js`, `intro_score.js`, `scene_intro.js`: eventos, música, sintetizador MIDI y presentación.
- `player.js`, `ship.js`, `flight_model.js`, `flight_scene.js`: EVA, Alondra, vuelo y combate.
- `inventory.js`, `saves.js`, `save_file.js`: inventario, persistencia y transferencia.
- `atlas_chart.js`, `galaxy.js`, `starsystem.js`: navegación y cartografía.
- `yard_*`, `fortress.js`, `fort_inside.js`, `habitat.js`: astillero, fortalezas e interiores.
- Los demás módulos de fauna, líquidos, clima, minería, combate, colonias y modo compartido componen sistemas específicos. `make.py SOURCES` es la lista ordenada que determina qué se incluye en el bundle.

## 3. Ciclo y determinismo

La simulación avanza por pasos y el render representa el estado resultante. Audio, partículas y dibujo no deben consumir el PRNG de generación o botín. Los sistemas reproducibles derivan sus semillas del dominio correspondiente.

Un interior, astillero o cubierta puede no tener planeta. Antes de consultar relieve, bioma, clima, cuevas o fauna deben comprobarse la región y la existencia del cuerpo; el audio también debe tolerar `scene.planet` ausente.

## 4. Render y pixel art

- La salida principal es Canvas 2D con superficie lógica y escala administrada por el renderer.
- En la pre-release 1.8.5, `pseudo3d.js` puede proyectar la hoja de superficie por franjas; el HUD, la simulación y las capturas auxiliares permanecen fuera de esa transformación. Si falta el canvas auxiliar, se usa el recorrido 2D original.
- El suavizado permanece desactivado para sprites pixel art.
- Los presets inferiores no eliminan contenido, capas, densidad, animaciones ni efectos sin una decisión explícita.
- **Original** es el preset de máxima calidad vigente; no se añade otro ni se cambia su apariencia.
- Las cachés necesitan límites, claves suficientes e invalidación al cambiar dimensiones, semilla, paleta o configuración. Toda mejora de rendimiento debe medirse con un procedimiento reproducible.

## 5. Audio

### Efectos, tonos y camas

`AudioBus` crea/reanuda el `AudioContext` tras interacción y separa master, viento, clima, nave, jet, vida, campo, interfaz y música. La simulación no espera a callbacks de audio. Los eventos se agrupan en `world`/`ui`; pausa, visibilidad, silencio y cambio de escena conservan sus reglas de voces y transiciones. El jet usa fragmentos finitos con fundidos, no un loop infinito.

`assets/audio/manifest.json` mapea **146 IDs**: 120 efectos, 5 camas y 21 tonos. El lote final contiene 144 MP3 mono y dos WAV PCM16 mono (`uiTick` y `jetOff`). En la primera reproducción se puede usar síntesis mientras carga el archivo; después se decodifica con Web Audio y las camas pueden pasar de la versión sintetizada al loop. Un error HTTP, de decodificación o de contexto invalida la carga correspondiente y mantiene el respaldo, sin reintentos infinitos.

`provenance.json` registra fuente, licencia, hashes y métricas del archivo final. `make.py` comprueba correspondencia, rutas, licencias y SHA-256 antes de empaquetar.

### Música MIDI/SF3

`src/game/midi_music.js` carga perezosamente el cliente SpessaSynth, el procesador AudioWorklet, `voyager-gm.sf3` y los **13 MIDI** declarados en `music-manifest.json`. Comparte un sintetizador por `AudioBus` e invalida cargas y handles al cambiar de contexto.

- Biomas y cueva usan loops con transiciones de tres segundos por defecto; combate usa 0,65 s. `step(..., { fade })` puede sustituir ambas duraciones.
- La intro inicia el MIDI en el desplazamiento y duración solicitados; su posición usa `AudioContext.currentTime`, sin mezclarlo con `performance.now()`.
- Si falta AudioWorklet o falla una carga/reproducción, `BiomeMusic`/`IntroMusic` usan la síntesis procedural. La intro puede esperar la preparación asíncrona antes de avanzar desde el primer pulso.
- La integración está implementada y cubierta por mocks headless; **AudioWorklet real, memoria, CPU, escucha y compatibilidad Delta Chat no están certificados**.

### Regeneración y procedencia

`scripts/prepare_audio.py` reproduce las 146 muestras desde los 11 ZIP de `assets/audio/source/`; `scripts/generate_midis.mjs` genera las 13 partituras. Para el banco se encadenan `trim_soundfont.mjs` (SF2 PCM16 intermedio) y `compress_sf3.py` (SF3 final y metadatos). `FluidR3_GM.sf3` es una dependencia externa fijada por SHA-256 y `spessasynth_core` se fija en la versión 4.4.16; no se afirma una regeneración totalmente autocontenida.

## 6. Persistencia y juego compartido

Las partidas individuales usan el almacenamiento del host cuando está disponible. Importar/exportar partida es el mecanismo de interoperabilidad entre adjuntos con almacenamientos aislados; dos copias del adjunto no comparten estado por defecto.

En el modo compartido, Webxdc transporta updates. No existe backend de cuentas. Identidad, historial, entregas, privacidad y límites de sincronización deben respetar el contexto de cada adjunto y lo que muestra la interfaz.

## 7. Recursos y licencias

- `assets/`: imágenes y audio; `art.py`, `font.py` y `font_extra.py`: marca, icono y tipografía de build.
- `assets/audio/runtime/`: muestras, MIDI, SF3 y licencia FluidR3 que se empaquetan.
- `assets/audio/vendor/spessasynth/`: cliente, worklet, licencia Apache-2.0 y `NOTICE`.
- `assets/audio/source/`: 11 ZIP originales para regenerar muestras y auditar licencias.
- `docs/AUDIO-CREDITS.md` y los manifiestos: créditos, procedencia y transformaciones. La licencia MIT del código no reemplaza las licencias de terceros.

## 8. Construcción

`make.py` lee `package.json`, compone los módulos de `SOURCES` en una clausura, integra arte y mapas de recursos, verifica sintaxis, manifiestos y hashes, y crea:

1. `index.html`: código y arte integrados; necesita los recursos relativos para audio completo.
2. `icon.png` y `manifest.toml`.
3. `voyager.xdc`: ZIP con HTML, icono, manifiesto, audio, MIDI, SF3, SpessaSynth, manifiestos, créditos y licencias.

Las salidas son generadas e ignoradas por Git. `src/game/changelog.js` se conserva como historial editable, pero no está en `SOURCES` ni en el menú de 1.8.4.
