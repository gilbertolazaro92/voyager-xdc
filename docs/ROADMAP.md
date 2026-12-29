# Roadmap VOYAGER

La versión de la fuente es **1.8.5 pre-release** (`Voyager: 1.8`). Este roadmap sólo mantiene objetivos actuales y criterios de cierre; el detalle de lotes y microversiones queda en el historial Git y en `src/game/changelog.js`.

## Objetivo vigente

Mantener VOYAGER jugable offline en Webxdc y como web estática individual, conservar generación, controles, persistencia, gameplay y presentación, y validar el audio integrado en navegadores y hosts objetivo antes de declarar compatibilidad o retirar respaldos.

## A · Documentación y estructura del proyecto

**Estado:** documentación consolidada en 1.8.5, incluida la guía de la edición web.

- README y documentos vigentes describen SF3/MP3, 146 recursos y 13 MIDI, sin enlaces a informes eliminados.
- Se conservan licencias, créditos, procedencia, fixtures vivos y verificadores de compatibilidad.
- Se eliminaron sólo `EVALUACION-MIDI-SF2.md`, `INVENTARIO-SONORO-VOYAGER.md` y las nueve utilidades/pruebas 0.x aprobadas expresamente; su trazabilidad permanece en Git.
- Los scripts históricos restantes se identifican en [Pruebas](PRUEBAS.md); no se presenta `package.json` como suite universal ni como certificación de navegador.

## B · Efectos, tonos y camas

**Estado:** 146 recursos mono integrados y verificados por hash; validación real pendiente.

- 120 efectos, 5 camas y 21 tonos; 144 MP3 y dos WAV, con respaldo procedural.
- Los 11 ZIP fuente, manifiesto, procedencia y créditos permiten auditar y regenerar las muestras.

**Pendiente:**

1. Escuchar niveles, duraciones, loops y transiciones en altavoces y dispositivos objetivo.
2. Probar carga en frío, offline, pausa, silencio, pérdida de foco, error de decodificación y cambio de contexto en Webxdc real.
3. Ejecutar las cuatro suites actualizadas y `npm run sonido` en un entorno con Playwright y navegadores; el mapeo actual de `sonido_web.py` no cubre por sí solo MIDI/SF3.

**Criterio de salida:** origen/autor/licencia/hash/transformación documentados; build y pruebas headless verdes; comportamiento offline y escucha validados sin cambiar disparadores ni mecánica.

## C · Música MIDI/SF3

**Estado:** integrada en la fuente; no certificada en navegador/Delta Chat.

- 13 partituras: diez biomas, cueva, combate e intro.
- SpessaSynth local y `voyager-gm.sf3` recortado, con licencias y avisos empaquetados.
- Loops, transiciones, reloj de intro, invalidación de cargas y respaldo procedural cubiertos por pruebas headless.

**Pendiente:**

1. Validar AudioWorklet, decodificación SF3, arranque asíncrono, seek, pausa/reanudación y cambio de contexto en Chromium, WebKit y Delta Chat.
2. Medir memoria/CPU y escuchar loops, fundidos, combate e intro en dispositivos modestos.
3. Documentar cualquier limitación del motor con versión y reproducción; no ocultar fallos detrás del respaldo.

**Criterio de salida:** reproducción offline y sincronía validadas en hosts objetivo, licencias completas y resultados de rendimiento/escucha registrados. Retirar `biome_music.js` o `intro_score.js` como respaldo requiere una decisión expresa después de esa validación.

## D · Integración, compatibilidad y publicación

**Estado:** 1.8.5 con XDC y web estática; validación física pendiente. El estado de publicación se consulta en GitHub Releases.

- CI ejecuta build, sintaxis, pruebas headless e integridad de ambos ZIP; no ejecuta Playwright.
- El workflow de release exige tag=versión de `package.json` y publica XDC, ZIP web y sus SHA-256 en GitHub Releases.
- El ZIP web incluye servidor loopback e instrucciones para Void; la edición web es individual y sin service worker.
- Un build local, una CI verde o un tag no certifican navegador, escucha ni comportamiento en dispositivos.

**Pendiente:**

1. Ejecutar las cuatro suites actuales modernizadas y las pruebas históricas con sus bases concretas cuando sean pertinentes.
2. Probar el ZIP web en navegador y Void i686 reales; comprobar nueva partida, semillas, guardar/cargar, importar/exportar, entradas, audio, pausa, AudioWorklet y pantallas pequeñas.
3. Reprobar el XDC y el modo compartido en Delta Chat/Webxdc objetivo; medir memoria/CPU y escuchar el audio en hardware modesto.
4. Conservar la correspondencia entre versión, tag y artefacto en futuras entregas; toda publicación requiere una petición expresa.

## Límites de cambios no autorizados

Una revisión documental no autoriza por sí misma:

- Cambiar resolución, densidad, objetos, efectos, capas, animaciones, presets o la apariencia de **Original**.
- Alterar gameplay, semillas, guardados, input o generación.
- Convertir golden masters o migraciones históricas en pruebas genéricas de la versión actual.
- Añadir dependencias online en runtime.
- Crear commit, tag o publicación.

Cualquier cambio de ese alcance requeriría una petición y una decisión específicas.
