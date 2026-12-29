# VOYAGER __VERSION__ — edición web estática

**Pre-release para navegador.** Esta edición conserva el mismo Canvas 2D, estilo visual, partida individual, audio y recursos del XDC. No necesita Node.js, Pillow ni compilación para jugar.

## Ejecutar en Void Linux

1. Instala **Python 3** y un navegador actual desde los repositorios de Void; Chromium permite además el modo `--app`.
2. Descomprime `voyager-__VERSION__-web.zip` y entra en la carpeta resultante:

   ```sh
   unzip voyager-__VERSION__-web.zip
   cd voyager-__VERSION__-web
   python3 serve.py
   ```

3. Abre **http://localhost:8080/** en el navegador. Para usar otro puerto:

   ```sh
   python3 serve.py --port 8090
   ```

4. Opcionalmente, Chromium puede abrirlo como una ventana de aplicación:

   ```sh
   chromium --app=http://localhost:8080/
   ```

El servidor escucha **solamente en `127.0.0.1`**. Déjalo ejecutándose mientras juegas y pulsa **Ctrl+C** para detenerlo. No expongas este servidor básico a Internet.

## Alojamiento web estático

También puedes publicar **el contenido de `web/`** en cualquier servidor estático HTTPS; no hace falta backend ni `serve.py`. Todos los recursos de runtime son locales y usan rutas relativas a ese directorio. No se ha añadido service worker: esta entrega **no es una PWA instalable** ni garantiza uso offline desde un hosting; para jugar sin conexión, usa el servidor local incluido.

## Partidas y funciones no incluidas

- La edición web es **individual**. Presencia, chat, colonias y demás funciones que dependen de las APIs de Delta Chat/Webxdc no están disponibles.
- Las partidas se guardan en el `localStorage` del navegador y del origen utilizado (incluido el puerto). No se sincronizan automáticamente con Delta Chat ni con otro navegador: usa **exportar/importar JSON** para trasladarlas.
- El audio comienza después de interactuar con la página. Si AudioWorklet no está disponible, se conservan los respaldos procedural previstos; la escucha y el rendimiento reales deben comprobarse en el equipo objetivo.

## Integridad y validación

Desde la carpeta que contiene el ZIP y su checksum:

```sh
sha256sum -c voyager-__VERSION__-web.zip.sha256
```

En el repositorio, `test/web_static.py` comprueba el contenedor, la correspondencia de recursos con el XDC y el servidor local sirviendo HTML, JavaScript, manifiestos, audio y MIDI. Esto **no certifica** Void i686, un navegador físico, AudioWorklet, escucha ni rendimiento en hardware real; por eso esta edición se publica como pre-release.
