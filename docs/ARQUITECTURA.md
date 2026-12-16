# Arquitectura de VOYAGER

## 1. Vista general

VOYAGER se ejecuta como una aplicación web embebida en un Webxdc. El runtime no usa un servidor de juego propio: el host proporciona el WebView, el almacenamiento local del adjunto y, para expediciones compartidas, la mensajería/actualizaciones Webxdc. La construcción incluye el código y recursos necesarios; no debe depender de CDNs ni de audio remoto.

```text
Entrada del usuario
  ├─ teclado / gamepad / puntero / táctil
  └─ Webxdc: almacenamiento local y mensajes de expedición
             ↓
src/main.js → Engine → escenas / sistemas de juego
             ↓
modelo de mundo con semillas → simulación → dibujo Canvas 2D
             ↓
audio bus y canales locales → Web Audio
             ↓
make.py → index.html autocontenido + icono + manifest.toml + recursos
             ↓
voyager.xdc (ZIP reproducible)
```

## 2. Capas y módulos

### Core (`src/core/`)

- `engine.js`: ciclo principal, registro de escenas y paso de actualización/render.
- `input.js`: normaliza eventos de teclado, mando y puntero/tacto para la lógica del juego.
- `renderer.js`, `viewport.js`, `effects.js`: lienzo, coordenadas y efectos gráficos.
- `foley_bank.js`: definiciones de 100 cues sintetizados, camas continuas y formas de onda PCM de respaldo.
- `audio.js`: AudioContext, preferencias, buses, prioridades, paneo, reproducción, loops y carga local de audio.
- `mixer.js`: familias de mezcla y niveles persistidos.
- `diagnostics.js`: instrumentación optativa de desarrollo.

### Juego (`src/game/`)

- `scene_game.js`, `world.js`, `environment.js` y módulos de terreno: partida, cuerpo actual, mundo y condiciones ambientales.
- `soundscape.js`, `sound_events.js`, `biome_music.js`, `intro_score.js`: activación de audio por evento/región, música procedural existente y partitura de presentación.
- `player.js`, `ship.js`, `flight_model.js`, `flight_scene.js`: EVA, Alondra, vuelo y combate espacial.
- `inventory.js`, `saves.js`, `save_file.js`: inventario, almacenamiento y transferencia de partidas.
- `atlas_chart.js`, `galaxy.js`, `starsystem.js`: navegación y cartografía.
- `yard_*`, `fortress.js`, `fort_inside.js`, `habitat.js`: astillero, fortalezas, interiores y hábitats.
- Los módulos de fauna, agua, hielo, lava, clima, minería, combate, colonia y multijugador componen sistemas específicos; los tests y nombres están indexados en `package.json` y `test/`.

## 3. Ciclo y determinismo

La simulación se actualiza por pasos temporales y el render representa el estado resultante. Los cambios de presentación y los efectos temporales no deben cambiar generación, botín o guardado. Los sistemas que usan aleatoriedad reproducible deben recibir o derivar semillas del dominio correspondiente; añadir llamadas al generador global por audio, partículas o dibujo puede desfasar resultados de juego.

Un contexto construido —interior, astillero o cubierta— no necesariamente contiene un planeta. Antes de consultar relieve, bioma, clima, cuevas o fauna, comprobar región y existencia del cuerpo. El flujo de audio también debe tolerar que `scene.planet` no exista.

## 4. Render y pixel art

- La salida principal es Canvas 2D con una superficie lógica de juego y escala de vista administrada por el renderer.
- El suavizado de imágenes debe permanecer desactivado cuando se dibujan sprites pixel art.
- Los presets inferiores no deben eliminar elementos, capas, densidad, animaciones ni efectos sin una decisión explícita; priorizar cachés y optimizaciones internas visualmente equivalentes.
- «Original» identifica el preset de máxima calidad vigente; no se añade un preset adicional ni se cambia su apariencia.
- Cachés requieren límite razonable, claves suficientes e invalidación cuando cambian dimensiones, semilla, paleta o configuración. Las mejoras de rendimiento se declaran sólo si se midieron con un procedimiento reproducible.

## 5. Audio

### Estado actual

`AudioBus` crea y reanuda el `AudioContext` tras interacción del usuario. Separa niveles de master, viento, clima, nave, jet, vida, campo, interfaz y música; aplica panorama cuando hay `StereoPannerNode`. La mezcla de efectos usa un compresor si está disponible. La simulación no espera a un callback de audio.

Los eventos se agrupan por ciclo de vida `world` o `ui`. Pausa, ocultamiento, cambio de escena, silencio y regiones pueden cortar ciertas voces; esos criterios forman parte del comportamiento, no deben modificarse durante la sustitución de fuentes. El jet usa trozos finitos con fundidos para no depender de un loop infinito.

### Recursos de muestras

`assets/audio/manifest.json` determina qué IDs tienen archivo local. En la primera interacción, el cargador intenta obtener los recursos relativos incluidos en el XDC y decodificarlos con Web Audio. Si la muestra aún no está lista o la carga falla, el banco sintetizado original sigue siendo la fuente de respaldo. Los beds pueden cambiar desde la versión sintetizada al loop cuando se decodifica el asset.

El manifiesto tiene fuentes y licencias en los recursos elegidos; `provenance.json` guarda hashes y procesamiento. `scripts/prepare_audio.py` convierte desde ZIPs preservados. `make.py` empaqueta sólo lo que está mapeado en el manifiesto, más las notas de créditos.

### Música futura

La música de bioma y presentación es hoy procedural. El objetivo aprobado es un MIDI por contexto, banco General MIDI SF2 local y síntesis en tiempo real, sin Web MIDI ni servicio de Internet. La integración debe mantener buses, volumen, pausa, loop y fundido actual de tres segundos. El motor de síntesis y el comportamiento de recuperación ante fallo no se deben dar por terminados antes de pruebas Webxdc.

## 6. Persistencia y juego compartido

Las partidas individuales se serializan a almacenamiento del host cuando éste lo permite. La transferencia de partidas importadas/exportadas es el mecanismo de interoperabilidad entre adjuntos cuyos almacenamientos están aislados. No debe suponerse que dos copias distintas de un adjunto comparten estado.

En juego compartido, el host Webxdc sirve de transporte de updates; el proyecto no ejecuta un backend de cuentas. Los mensajes, identidad del piloto, historial y entregas deben continuar respetando el modelo de aislamiento de cada adjunto, las reglas de privacidad mostradas por la interfaz y los límites de sincronización ya implementados.

## 7. Recursos y licencias

- `assets/` y `art/` contienen recursos del juego y materiales de construcción.
- `assets/audio/runtime/` contiene muestras seleccionadas que sí se empaquetan en el XDC.
- `assets/audio/source/` conserva los ZIP originales para regenerar las transformaciones y auditar los `License.txt`.
- Las asignaciones de audio se documentan en `docs/AUDIO-CREDITS.md`; no asumir que todo recurso descargado tiene licencia común.
- La licencia MIT del repositorio y las licencias CC0/CC-BY de recursos se interpretan por separado.

## 8. Construcción

`make.py` lee `package.json`, compila los módulos registrados en una clausura JavaScript, inyecta arte y el mapa de recursos de audio, verifica sintaxis y crea:

1. `index.html` autocontenido para el WebView/pruebas.
2. `icon.png` y `manifest.toml`.
3. `voyager.xdc`, ZIP con contenido webxdc y recursos locales necesarios.

Las salidas se pueden regenerar; no son fuente de edición. No modificar a mano el bundle generado.
