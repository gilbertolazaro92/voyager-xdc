# Funcionalidades implementadas

Documento funcional de VOYAGER **1.8.5**. Describe sistemas presentes en el proyecto sin enumerar la secuencia de tareas antiguas. Para conocer qué está pendiente y qué se ha probado, consulta [Estado](ESTADO-DEL-PROYECTO.md), [Pruebas](PRUEBAS.md) y [Roadmap](ROADMAP.md).

## Exploración

- Generación procedural de sistemas, estrellas, planetas y lunas con semillas reproducibles.
- Cartografía de sistema/galaxia y navegación por destinos, con datos de cuerpos y sectores vinculados al modelo de juego.
- Superficie con paletas por bioma, relieve, clima, cielo y ciclo temporal; mundos con agua, hielo, lava y cuevas naturales.
- Fauna y vegetación con comportamiento/estado local, recolección y modificaciones del terreno.
- Vestigios, puestos, refugios e interiores con visitas persistentes.

## EVA, recursos y supervivencia

- Movimiento, salto, empuje de jetpack y controles adaptados a teclado, mando y tacto según escena.
- Minería de bloques y minerales por material; recogida, mochila, selección/favoritos y almacenamiento en bodega.
- Salud y escudo, traje y mejoras instalables, combustible independiente de EVA y nave, y entradas/avisos de emergencia.
- Herramientas, instalaciones, reciclaje/canje, comercio, fabricación/despliegue de hábitats y equipos.
- Señales, registros, mapas, páginas de guía y avisos de hallazgo.

## Nave, vuelo y combate

- Embarque/desembarque por la rampa, maniobras de despegue/aterrizaje, motor y tren con estados coordinados.
- Alondra como nave de exploración y Alcaudón/AC-01 como interceptor, con maniobras, armamento, munición, contacto y combate orbital.
- Astillero orbital, visita, aproximación, abordaje y cubierta; separación de la región construida frente a regiones con planeta.
- Fortalezas planetarias, guarnición, F0, salas y progresión de combate; cofres y estados de visita persistentes.

## Expedición compartida

- Sistema de intercambio de updates mediante el host Webxdc para las funciones multijugador integradas: presencia, chat, colonias, relaciones y entregas entre pilotos.
- El adjunto Webxdc es el límite de contexto para el estado local. No asumir que otro adjunto comparte almacenamiento ni conversaciones.
- Los avisos y pantallas describen las reglas de privacidad y contexto del host; no atribuir cifrado extremo a extremo a mensajes que la interfaz presenta como texto en claro.

## Partidas y datos

- Guardar, cargar, borrar, exportar e importar partidas individuales desde los espacios de juego disponibles.
- Persistencia de estado de mundo, visitas, inventario, mejoras, progreso de combate y sistemas asociados, sujeto al almacenamiento del host.
- En modos compartidos, la persistencia/sincronización se apoya en updates del Webxdc; no es idéntica al guardado local individual.

## Gráficos y audio

- Canvas 2D, pixel art con suavizado controlado, ajustes gráficos y cachés de renderer.
- El preset superior de máxima calidad se denomina **Original**; conserva sus parámetros visuales.
- Efectos, tonos y camas usan muestras locales mono incluidas en el XDC —146 recursos: 144 MP3 y 2 WAV— con respaldo procedural durante la carga o ante fallos. Autores, licencias y transformaciones están en [Créditos de audio](AUDIO-CREDITS.md).
- Biomas, cueva, combate y presentación tienen 13 partituras MIDI reproducidas offline mediante SpessaSynth y `voyager-gm.sf3`; existe respaldo procedural. La integración está implementada, pero AudioWorklet real, escucha y compatibilidad en Delta Chat siguen pendientes de validación.

## Edición web estática

- `make.py` reutiliza las entradas del XDC para crear `build/voyager-web.zip`; no hay un segundo motor gráfico ni cambios de apariencia.
- El paquete coloca el runtime bajo `web/`, añade un `webxdc.js` vacío y evita así errores de carga fuera de Delta Chat.
- `serve.py` usa solamente la biblioteca estándar de Python y escucha en `127.0.0.1`; el contenido de `web/` también puede servirse desde cualquier hosting estático HTTPS.
- La edición es individual: no incluye las funciones multijugador que dependen de Webxdc ni service worker. Las partidas usan el `localStorage` del origen y pueden trasladarse mediante exportar/importar JSON.
- Las instrucciones y límites para Void Linux están en [WEB](WEB.md).

## Puntos de entrada técnicos

| Sistema | Módulos principales |
|---|---|
| Ciclo/entrada/render | `src/core/engine.js`, `src/core/input.js`, `src/core/renderer.js`, `src/game/render.js` |
| Mundo y ambiente | `src/game/world.js`, `environment.js`, `weather.js`, `water_field.js`, `grotto_field.js`, módulos de bioma y relieve |
| Jugador y nave | `src/game/player.js`, `ship.js`, `flight_model.js`, `flight_scene.js`, `alcaudon_model.js` |
| Inventario/guardados | `src/game/inventory.js`, `saves.js`, `save_file.js`, `return_ledger.js` |
| Audio | `src/core/audio.js`, `foley_bank.js`, `mixer.js`, `src/game/soundscape.js`, `sound_events.js`, `biome_music.js`, `midi_music.js`, `intro_score.js`, `scene_intro.js` |
| Webxdc/arranque | `src/main.js`, `template.html`, `make.py` |
| Web estática | `make.py`, `scripts/serve_web.py`, `docs/WEB.md`, `test/web_static.py` |
