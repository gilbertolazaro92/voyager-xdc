# Decisiones de diseño vigentes

## Producto y distribución

- VOYAGER se distribuye como Webxdc offline; no introduce backend, CDN ni streaming en runtime.
- La experiencia compartida usa sólo las APIs del host y respeta el aislamiento de cada adjunto.
- El lema es **«Descubre el universo»** / **“Discover the universe”**.
- El código y las releases se mantienen en GitHub. No se suben artefactos a Google Drive u otros servicios salvo petición expresa; una subida anterior autorizada no cambia esta regla.
- Una limpieza documental, por sí sola, no implica cambiar `package.json`, crear commit/tag ni publicar; toda release requiere una petición expresa.

## Gráficos

- Preservar pixel art, contenido, densidad, capas, animación y efectos.
- Se puede aceptar más memoria en cachés si acelera el juego, siempre con límite, claves completas, invalidación correcta y una mejora medida.
- No afirmar mejoras de rendimiento sin método, entorno y medición.
- **Original** es el preset máximo y conserva su aspecto; no se añade otro.
- En presets inferiores se prefieren optimizaciones visualmente equivalentes; cualquier cambio visible se consulta.

## Audio: alcance y lógica

- Se mantienen disparadores, sincronía, distancia, paneo, variación, buses, niveles, pausa y transiciones; cambiar la fuente no cambia la mecánica.
- Los efectos conservan una estética retro/pixelada y una muestra distinta por ID cuando la fuente encaja y su licencia está verificada. Si no hay una fuente adecuada, el cue sintetizado permanece. Los tonos directos se consolidan por función/contexto en 21 clips; `cue` es opcional y conserva el oscilador de respaldo.
- Las camas `turbine` y `jet` conservan su respuesta dinámica al estado/potencia; no se sustituyen por un loop de volumen fijo.
- El lote actual tiene **146 recursos mono**: 120 efectos, 5 camas y 21 tonos. Son 144 MP3 más `uiTick.wav` y `jetOff.wav`, elegidos por tamaño.
- Hay 145 recursos CC0 1.0/dominio público y uno CC-BY 4.0 (`windPass`) con atribución empaquetada.
- Si una carga falla o el buffer aún no está listo, se conserva la síntesis/oscilador de respaldo; no se reintenta indefinidamente.
- Los 11 ZIP fuente se conservan en Git porque `prepare_audio.py` los necesita para regenerar y auditar los recursos.

## Música

- Hay **13 MIDI deterministas**: diez biomas, cueva, combate e intro.
- El paquete usa SpessaSynth Apache-2.0 y `voyager-gm.sf3` MIT, con 10 presets/65 muestras Ogg Vorbis y decodificación local en AudioWorklet. Las ganancias actuales son `BIOME_MIDI_GAIN = 1.05` e `INTRO_MIDI_GAIN = 1.55`; ajustarlas requiere escucha y no altera la mecánica.
- El SF2 PCM16 es sólo un intermedio de regeneración, no el artefacto empaquetado. `compress_sf3.py` genera el SF3 y actualiza los metadatos con las rutas por defecto.
- `FluidR3_GM.sf3` es una dependencia externa identificada por SHA-256 y `spessasynth_core` por su versión 4.4.16; no se promete regeneración autocontenida sin ellas.
- La intro usa el reloj de `AudioContext` para la posición MIDI y admite carga asíncrona antes del primer pulso. No se mezclan relojes para afirmar sincronía.
- El respaldo procedural permanece. Retirarlo sólo se decidirá después de validar AudioWorklet, rendimiento, escucha y Delta Chat.

## Formatos y licencias

- Formato vigente: MP3/WAV mono para efectos, tonos y camas; MIDI+SF3 para música. WAV se conserva sólo en dos clips; OGG y SF2 como salidas generales pertenecen a etapas históricas o al intermedio de regeneración.
- Nuevas muestras se aceptan bajo CC0 o CC-BY con procedencia verificable. Las excepciones MIT/Apache-2.0 ya integradas conservan licencia y `NOTICE`; cualquier nueva excepción requiere revisión expresa.
- Se autorizan recorte de silencios, normalización, pitch/velocidad, filtros, fundidos y edición de loops si se conservan originales, hashes y cambios en manifiesto/procedencia/créditos.
- No hay un tope de tamaño fijado; se informa el tamaño antes de otra conversión.

## Pruebas y limpieza

- Las golden masters y migraciones 0.x/pre-1.0/1.5–1.6 se conservan con sus bases y fixtures; no se reescriben como si fueran pruebas actuales. Las decisiones históricas ya aplicadas no se presentan como nuevas decisiones pendientes de aprobación.
- Las suites preparadas para el XDC actual extraen todos sus recursos y los sirven offline; no exigen un ZIP de sólo tres archivos.
- Todo borrado nuevo de documentación, scripts, fixtures o assets se consulta con una lista exacta y una recomendación explícita.
- Los artefactos ignorados no se confunden con fuentes. Se pueden limpiar cachés desechables conservando el entorno y las salidas necesarias para validar.

## Licencia del repositorio

El código original usa MIT con titular **VOYAGER contributors**. Las licencias de audio, bancos, tipografías y bibliotecas de terceros continúan siendo las suyas; MIT no reemplaza ni amplía esos permisos.
