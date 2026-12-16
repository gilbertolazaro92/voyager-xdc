# Decisiones de diseño vigentes

## Producto y distribución

- VOYAGER se distribuye como Webxdc y los adjuntos deben poder jugarse sin depender de una conexión de Internet.
- La experiencia compartida se limita a las APIs Webxdc del host; no introducir un backend externo en este paquete.
- El lema español de portada es **«Descubre el universo»** (inglés: **“Discover the universe”**).

## Gráficos

- Preservar pixel art nítido, contenido, densidad, capas, animación y efectos visuales.
- Se aceptan cachés que consuman más memoria si aceleran el juego, siempre con límite e invalidación correcta.
- No afirmar una mejora de rendimiento sin medirla y documentar método/entorno.
- El preset de máxima calidad se denomina **Original**, conserva su aspecto actual y no se añade un preset adicional.
- En presets inferiores, no modificar la salida visual sin consultarlo; priorizar optimizaciones internas visualmente equivalentes.

## Audio: alcance y lógica

- Reemplazo aprobado para efectos, tonos directos, camas ambientales y música.
- Efectos descargados con carácter retro/pixelado; una muestra distinta por ID de cue siempre que la fuente encaje y la licencia se verifique.
- Los 51 puntos de tonos simples se agrupan según función/contexto; conservar clips específicos para herramientas, combate y navegación. Compartir sonidos sólo entre eventos realmente equivalentes.
- Reemplazar turbina, jet y ambiente de habitación por loops, conservando la respuesta dinámica de turbina/jet al estado/potencia.
- Mantener disparadores, sincronía, distancia, paneo, variación, buses, niveles, pausa y transiciones. Cambiar la fuente, no la mecánica.
- Si no se encuentra un recurso con licencia adecuada que encaje, dejar el cue sintetizado temporalmente.

## Música aprobada, aún no implementada

- Doce archivos MIDI: diez biomas, cuevas y presentación.
- Arquitectura confirmada para Fase C tras la evaluación en [Evaluación MIDI/SF2](EVALUACION-MIDI-SF2.md): **`spessasynth_lib` (Apache-2.0)** + **sub-banco SF2 recortado (MIT)** con únicamente los presets usados por las 12 piezas, para evitar el bug SF3 de Chromium en `AudioWorklet` y mantener el XDC muy por debajo de ~20 MiB (relay chatmail). Aún **no implementado**.
- Síntesis MIDI en tiempo real con recursos locales; no Web MIDI ni servicios externos.
- Loop por contexto y fundido cruzado de tres segundos al cambiar de tema; seguir el carácter musical de los perfiles actuales.
- Respaldo ante incompatibilidad del sintetizador: decidir sólo después de medir compatibilidad y rendimiento.

## Formatos y licencias de audio

- Enfoque mixto: WAV PCM para efectos cortos; OGG Vorbis para beds; MIDI para música. Validar todo dentro del Webxdc.
- Se aceptan CC0 y CC-BY; atribución/documentación para CC-BY en un archivo del proyecto.
- Se autorizan recorte de silencios, normalización, pitch/velocidad, fundidos y edición de loops si se conservan originales y se registran cambios.
- Sin tope de tamaño fijado; informar tamaño de una selección antes de decidir otra cosa.

## Licencia del repositorio

- El usuario eligió MIT para el código, con titular indicado como **VOYAGER contributors**.
- Las licencias del audio y otros recursos de terceros continúan siendo sus propias licencias; MIT no reemplaza ni amplía permisos de terceros.
