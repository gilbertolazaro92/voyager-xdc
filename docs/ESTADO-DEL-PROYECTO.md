# Estado del proyecto VOYAGER

**Corte documental:** 16 de diciembre de 2026.  
**Versión de referencia del código:** 1.7.57.  
**Destino:** Webxdc offline, principalmente Delta Chat.  
**Fase:** proyecto jugable en mantenimiento/evolución; migración de audio en curso y todavía no versionada como release.

## Resumen ejecutivo

VOYAGER es un juego espacial en pixel art con exploración de mundos generados por semilla, sistemas de vuelo y navegación, supervivencia, minería, estaciones e interiores, combate y modos de expedición compartida. El proyecto genera un archivo Webxdc con sus recursos incluidos. La documentación histórica se consolidó para que esta página, el roadmap y las guías del índice sean la referencia actual.

La base 1.7.57 ya incluye mejoras de simulación, estabilidad, renderizado, calidad configurable, astillero y sistemas de F0, además de controles y persistencia. El trabajo de audio que está en el árbol de trabajo añade un cargador offline y un primer lote de recursos libres, pero **no equivale a sustituir todo el audio ni a una release probada en dispositivos físicos**.

## Estado por área

| Área | Estado | Observación verificable |
|---|---|---|
| Juego Webxdc y empaquetador | Operativo en la base 1.7.57 | `make.py` genera un HTML autocontenido y un XDC. Los recursos runtime seleccionados se añaden al ZIP del XDC. |
| Exploración, generación y semillas | Implementado | Planetas, cuerpos, sectores, biomas y escenarios usan estado/semillas del juego. No debe mezclarse azar cosmético con generación o botín. |
| Simulación, controles y persistencia | Implementado | Partidas individuales, visitas y guardados tienen modelos y pruebas de regresión. Las capacidades de la expedición compartida dependen del host Webxdc. |
| Render y calidad | Implementado | Presets y controles de presentación existentes; el preset superior se llama «Original». Las optimizaciones deben conservar la salida visual y medirse. |
| Sonido de efectos | Parcial | 45 de 100 cues nombrados tienen audio local individual (normalizado hacia `synthFoley` y recortado de silencios); los 55 restantes y los 51 sitios de tono simple aún no se han migrado. |
| Ambientes continuos | Parcialmente migrado | Tres recursos CC0 están asignados a turbina, jet y habitación (normalizados con crossfade circular de 80 ms). Carga offline con fundido; faltan pruebas de reproducción en Webxdc real y escucha comparativa. |
| Música | Decisión tomada, pendiente | Continúa la música procedural Web Audio: diez biomas, cueva y presentación. Se eligió `spessasynth_lib` + sub-banco SF2 recortado (MIT) para Fase C, aún sin integrar. |
| Licencias/procedencia de audio | Parcial | Los 48 recursos integrados están declarados CC0 de Kenney (26 de Impact Sounds, 22 de Sci-fi Sounds). Cada recurso tiene URL, nombre fuente, hashes, ganancia/recortes y método de conversión en manifiesto/procedencia. No hay CC-BY en el lote actual. |
| GitHub | Preparación editorial | Se añadió licencia MIT para el código, guías actuales, `.gitignore`, CI y documentación. Existe rama de trabajo con PR #1 en GitHub. |

## Trabajo de audio actualmente en el árbol

- `assets/audio/runtime/effects/`: 45 WAV PCM16, distintos entre sí, convertidos desde los paquetes Kenney Impact Sounds y Sci-fi Sounds, con recorte de silencios al 2 % del pico y normalización de RMS activo hacia `synthFoley` (techo de pico lineal `0,90`).
- `assets/audio/runtime/beds/`: 3 OGG Vorbis con fundido cruzado de 80 ms y normalización hacia `synthFoley` (`turbine` y `jet` con techo `0,83` previo a Vorbis y soft-limit suave).
- `assets/audio/manifest.json`: mapeo entre identificador interno, archivo, fuente, licencia, página del paquete y parámetros de procesado (`trim`, `maxMs`, `targetRms`, `peakCeiling`, `softLimit`).
- `assets/audio/provenance.json`: hashes SHA-256, formatos, duración, ganancia aplicada, RMS logrado y recortes de cada recurso.
- `assets/audio/source/`: ZIP originales de Kenney con sus `License.txt`.
- `src/core/audio.js`: carga local asíncrona; mientras una muestra no esté lista o si falla, sigue activa la síntesis actual como respaldo.
- `make.py`: empaqueta las muestras seleccionadas y el documento de créditos dentro del XDC.

Este lote no ha sido aprobado mediante prueba auditiva de todos sus cues ni prueba completa en un móvil. No se deben describir como migrados los demás sonidos.

## Verificación registrada

La última pasada automatizada en el entorno de desarrollo (Python 3.11 + `.venv`, Node 22) ejecutó correctamente:

```sh
python3 scripts/prepare_audio.py
python3 scripts/prepare_audio.py --verify
python3 make.py
npm run check
npm test
unzip -t voyager.xdc
```

El XDC de trabajo (**2.175,8 KB**) incluyó 48 recursos de audio (`1.957.588` bytes sin comprimir), manifiesto, procedencia y créditos; `make.py` y `test/sonido.js` verifican la correspondencia de IDs, licencias, hashes SHA-256 reales de salida y tolerancia de `targetRms`/pico frente a `synthFoley`, `test/audio_loader.mjs` cubre la carga asíncrona, fallos, reemplazo de contexto y protección de `bed`/`driveJet`, y el archivo ZIP pasó la comprobación estructural. Esto verifica compilación, sintaxis, suite headless y contenido del paquete, no la calidad del audio en altavoces físicos.

También se corrigieron rutas obsoletas a `docs/` (ahora `test/fixtures/`) en `test/sonido_web.py`, `test/escucha_web.py`, `test/orbe_materiales_web.py` y `test/visitas_ajuste_web.py`, y se actualizó `test/sonido_web.py` + `test/astillero_web.py` para extraer y servir los archivos `assets/audio/runtime/` dentro del origen virtual offline.

La prueba de navegador `npm run sonido` sigue **pendiente** en este entorno porque no está instalado el módulo Python `playwright` ni sus navegadores. Tampoco se midió rendimiento móvil ni se confirmó la carga/decodificación de las muestras en Delta Chat.

La auditoría cuantitativa de los 20 clips actuales (desbalance de RMS activo y colas silenciosas) y la evaluación inicial de motores MIDI/SF2 para la Fase C se documentan en [Evaluación MIDI/SF2](EVALUACION-MIDI-SF2.md).

## Riesgos y límites conocidos

1. Falta probar `fetch` local y `decodeAudioData` dentro del runtime Webxdc de Delta Chat en dispositivos objetivo.
2. Los niveles y duraciones del primer lote requieren revisión en juego; la migración no debe cambiar disparadores, mecánicas, prioridades ni espacialización.
3. El sintetizador MIDI aún debe elegirse, auditarse e integrarse con el SF2 y los 12 MIDI. La licencia y compatibilidad del código del sintetizador son diferentes de las licencias musicales.
4. El fallback ante una incompatibilidad MIDI sigue pendiente de decidir tras medir compatibilidad/rendimiento; por ahora no se debe afirmar que existe.
5. La generación de paquetes está verificada localmente, pero no hay una publicación o tag GitHub ni una versión 1.7.58.
6. Playwright y navegadores son opcionales para la construcción, pero necesarios para las suites visuales; no siempre están disponibles en el entorno de desarrollo.

## Fuente de verdad

- El comportamiento y sus módulos: [Arquitectura](ARQUITECTURA.md) y [Implementación](IMPLEMENTACION.md).
- Los trabajos y criterios de cierre: [Roadmap](ROADMAP.md).
- Los comandos y el alcance de las pruebas: [Pruebas](PRUEBAS.md).
- El alcance sonoro y decisiones del usuario: [Inventario sonoro](INVENTARIO-SONORO-VOYAGER.md).
- La procedencia y licencias de las muestras integradas: [Créditos de audio](AUDIO-CREDITS.md) y los manifiestos del proyecto.
