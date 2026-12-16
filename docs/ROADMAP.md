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

**Estado:** parcial.

### Hecho en el lote inicial
- Cargador offline y empaquetado de recursos con fallback a síntesis.
- 17 de los 100 cues nombrados tienen muestra única CC0; tres camas continuas tienen loops CC0.
- Manifiesto, hashes, fuentes y procedimiento de conversión documentados.

### Pendiente
1. Auditar cada efecto restante y asignar clip distinto por ID cuando haya una fuente adecuada.
2. Mantener provisionalmente sintetizados los IDs para los que no se encuentre fuente licenciada y apropiada; no forzar reemplazos.
3. Resolver los 51 puntos de tono directo por función/contexto; pueden compartir clip cuando los eventos sean equivalentes, con clips específicos para herramientas, combate y navegación.
4. Revisar clipping, loudness relativo, duraciones, variación, panorama, mezcla y transiciones sin alterar disparadores ni niveles de juego sin prueba.
5. Probar el audio local dentro de Webxdc real, incluida carga en frío, offline, pausa, silencio, pérdida de foco y error de decodificación.

**Criterio de salida:** cada asset empaquetado tiene origen/autor/licencia, hash y transformación; IDs cubiertos están listados; huecos se mantienen sintetizados; build y pruebas pasan; validación web y en dispositivos objetivo se documenta sin exagerar resultados.

## Fase C · Música MIDI y banco GM

**Estado:** pendiente de implementación.

- Seleccionar 12 archivos MIDI CC0 o CC-BY: diez biomas, cueva y presentación, cada uno acorde con la paleta actual.
- Seleccionar y verificar un SF2 General MIDI de carácter clásico; revisar autoría de samples derivados y texto de licencia del archivo concreto.
- Integrar un sintetizador MIDI local en tiempo real compatible con Web Audio/Webxdc. Registrar también licencia, NOTICE y dependencias del propio código del motor.
- Conservar loop por contexto, fundidos cruzados de tres segundos, bus de Música, volumen, pausa y cues que ya se sincronizan con la presentación.
- Medir memoria, arranque, decodificación, CPU y cortes en Webxdc/Android; el comportamiento fallback se decide tras esas mediciones.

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
