# Comparación de renderizado

Se usó la [versión anterior b90298a](https://github.com/osorio-ctrl/hopping-dungeon/commit/b90298a1f6ad633c8d84a10454cc4fb9f6206483) como referencia. Para las dos versiones se generó el HTML portátil de Hopping Dungeon con Cesium 1.127 y se dejaron cargar las teselas locales antes de medir.

## Geometría e imagen

| Escena | Teselas visibles | Triángulos del terreno | Vértices e índices | Fotogramas |
| --- | ---: | ---: | --- | --- |
| Pradera, 24 m | 99 | 861.696 | Idénticos | Coinciden con la máscara corregida |
| Caribe, 24 m | 42 | 365.568 | Idénticos | Idénticos al original |
| Alpes, 850 m | 89 | 774.656 | Idénticos | Coinciden con la máscara corregida |
| Órbita, 20.500 km | 6 | 52.224 | Idénticos | Idénticos al original |

La comparación SHA-256 incluye el nivel, la columna y la fila de cada tesela visible, sus vértices codificados y sus índices, en orden estable. El directorio de terreno conserva el árbol Git `173a4f7b2510364c76394e5d73efc40e7b3ac622` y los mapas conservan `db36419c422c9e0d7de617acb03315aec5908ac2`. Las pruebas comprueban las cuatro vistas. La misma geometría puede refinarse de manera distinta con otras fuentes o tiempos de descarga.

En la referencia, WebGL 2 devolvió el error 1281 al cargar la máscara de biomas. Para aislarlo, se ejecutó también la referencia cambiando solo el formato interno de esa carga a R8. La nueva versión agrupa cuatro muestras en RGBA8 con el mismo tamaño total. En tierra vuelve a aparecer la cobertura lejana de pasto. La prueba compara dos instantes por vista, con la cámara fija, animación sincronizada y el objetivo del Caribe fijado al nivel del mar para eliminar variaciones submilimétricas en la altura de apoyo.

| Escena | Antes | Optimizado |
| --- | --- | --- |
| Pradera | ![Pradera original](media/render/old-pradera.png) | ![Pradera optimizada](media/render/new-pradera.png) |
| Alpes | ![Alpes originales](media/render/old-alpes.png) | ![Alpes optimizados](media/render/new-alpes.png) |
| Caribe | ![Mar original](media/render/old-mar.png) | ![Mar optimizado](media/render/new-mar.png) |
| Órbita | ![Órbita original](media/render/old-orbita.png) | ![Órbita optimizada](media/render/new-orbita.png) |

## Coste medido

Prueba local con Chromium 158, SwiftShader, pantalla táctil emulada de 393 × 852 y píxel a 2×. Se midieron ocho fotogramas con la escena estable y la cámara quieta. La tabla muestra la mediana de los últimos siete, incluida una lectura sincronizada de WebGL. Las consultas son las llamadas a `globe.getHeight` en los ocho fotogramas, con la caché ya caliente. El reloj de juego avanza 160 ms por paso para incluir la actualización periódica de objetos. Las olas avanzan 80 ms por paso. Este ensayo fuerza trabajo en cada paso y no mide los FPS de un dispositivo físico.

| Escena | Antes (ms) | Ahora (ms) | Consultas antes | Consultas ahora |
| --- | ---: | ---: | ---: | ---: |
| Pradera | 607,4 | 448,0 | 568 | 0 |
| Caribe | 173,1 | 136,3 | 520 | 0 |
| Alpes | 173,5 | 127,7 | 568 | 0 |
| Órbita | 38,8 | 37,7 | 8 | 0 |

En la pradera se conservaron 92.419 instancias. La última vista requirió enviar 24.215 a la GPU. Las demás quedan disponibles para los giros. El ensayo con la corrección aislada de la máscara y los resultados completos se pueden consultar en [mediciones.json](mediciones.json).

## Qué cambió

- Las consultas de altura se reutilizan únicamente con la misma posición y la misma malla de Cesium. Al cambiar de malla, la nueva altura se obtiene con el cálculo original. Los objetos fijos conservan sus posiciones y los cristales siguen animándose.
- Un trabajador calcula las plantas de cada parcela. Los bordes entre biomas conservan el muestreo individual. Las parcelas que ocupan un solo texel reutilizan su color. Se conservan las tres densidades, el viento, la interacción y la precarga lateral.
- Se reutilizan buffers de la GPU y se filtran raíces fuera del alcance o del campo visual con un margen para el movimiento. Al girar, la selección se recalcula antes de dibujar.
- AnyWater mantiene cuatro bandas de 256 × 256. El material solo usa las pendientes de la banda más fina. Se eliminan su salida de desplazamiento, la espuma que nadie leía y su historial. Las demás bandas conservan sus cálculos. La superficie marina evita calcular el color de tierra que antes se descartaba.

## Repetir el ensayo

Se necesitan las dependencias de Node, Python con Playwright y Chromium. Si tu instalación de Chromium está en otra ubicación, define `CHROMIUM_PATH`. Desde la raíz, en Bash, usa una carpeta temporal para compilar la referencia.

```sh
set -eu
npm ci
npm test
npm run standalone
mkdir -p outputs/ab
reference=$(mktemp -d)
git archive b90298a web scripts package.json | tar -x -C "$reference"
ln -s "$PWD/node_modules" "$reference/node_modules"
(cd "$reference" && npm run standalone)
old="$reference/outputs/Hopping-Dungeon-3D.html"
python tests/render_compare.py "$old" old
python tests/render_compare.py "$old" fixed --repair-mask pradera alpes
python tests/render_compare.py outputs/Hopping-Dungeon-3D.html new
node tests/verify-render.mjs old new fixed
python tests/flight.py
```

El verificador compara las mallas, la posición de la cámara y los píxeles leídos del lienzo. También imprime las diferencias frente al original sin corregir. En otra versión de Chromium, con otro controlador o con una selección de teselas distinta, una discrepancia requiere revisar las capturas y sus metadatos.
