# Macizos y pedregales

En el menú **?** hay cuatro destinos. Caldera abre una cuenca con anillos de roca inclinados. Crestas muestra grandes paredes con cumbres escalonadas. Desfiladero sigue un paso entre dos fallas. Pedregal sitúa la cámara junto a los cantos sueltos. El relieve también aparece fuera de esos destinos.

[Entrar en Caldera](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?lon=-109.484805&lat=36.197093&range=3100&heading=81&hour=10&date=2026-05-10&tilt=31&cover=35&block=1) · [Misma cámara sin rocas](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?lon=-109.484805&lat=36.197093&range=3100&heading=81&hour=10&date=2026-05-10&tilt=31&cover=35&block=1&original) · [Ver Pedregal](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?lon=-109.48377375&lat=36.19916331&range=16&heading=32&hour=9&date=2026-05-10&tilt=14&cover=35&block=1)

| Terreno base | Con los macizos |
| --- | --- |
| ![La cuenca antes del relieve](media/rocas-base.png) | ![Anillos de roca](media/rocas-caldera.png) |

![Cantos junto a la maga](media/rocas-cantos.png)

## Cómo se forma el paisaje

1. [El generador de Python](../scripts/rocks.py) recorta cada bloque con planos oblicuos, inclina los estratos, erosiona aristas y atraviesa varios bloques con fallas compartidas. Produce cinco campos de altura de 513 × 513 muestras de 16 bits y diez mallas de piedra por intersección de semiespacios. Ninguna malla requiere edición manual.
2. [El distribuidor de relieve](../web/rocks/relief.js) ubica los conjuntos mediante celdas geográficas de 3.400 y 480 metros. Varía radio, orientación, reflexión, proporciones y elevación. Los grupos de agujas en celdas de 3.400 m se convierten en crestas escalonadas. En celdas de 480 m conservan su forma original. La elección se mantiene al cambiar de zoom. La formación principal de Caldera tiene un diámetro de influencia de 4,32 km en su eje largo. Hay menos afloramientos en las llanuras. La banda polar, las cotas bajas y los recuadros de los lagos cartografiados quedan protegidos.
3. [El proveedor de Cesium](../web/terrain/provider.js) añade la altura a una copia de la tesela tras aplicar el terreno medido y las correcciones regionales. La maga, la cámara y la vegetación usan esa superficie. El paisaje es ficticio y altera las cotas del lugar. Agrega `original` a la consulta para desactivar la capa. El respaldo completo está en [backup/terreno-antes-de-rocas-ad48da6](https://github.com/osorio-ctrl/hopping-dungeon/tree/backup/terreno-antes-de-rocas-ad48da6).
4. [El pedregal](../web/rocks/scree.js) genera abanicos de fragmentos de tamaños decrecientes, agrupados en diez lotes. Sólo se dibujan de cerca, con radios de carga de 29, 82 y 235 m. La altura de apoyo se obtiene intersectando los triángulos de cada piedra con la vertical del personaje. El sistema admite una altura por coordenada horizontal, por lo que no permite caminar bajo cornisas o dentro de túneles.
5. [El material mineral](../web/rocks/stone.js) calcula en coordenadas terrestres las vetas, fracturas, manchas de óxido, musgo y nieve. Los granos más finos miden unos 8 mm en el campo de ruido. Afectan la normal y el brillo especular y se filtran a distancia.

## Verificación

Desde la raíz del repositorio, con Python 3, Node y Chromium disponibles, se puede repetir la generación y las pruebas.

```sh
npm ci
python -m pip install numpy scipy playwright
python -m playwright install chromium
python scripts/rocks.py
npm test
python scripts/check-rocks.py
npm run standalone
```

[Las pruebas de terreno](../tests/rocks.test.mjs) contrastan alturas de bordes contiguos, márgenes del atlas, amplitud de los relieves, protección de agua, volumen y contacto con las piedras. Dos ejecuciones del generador produjeron archivos idénticos en el entorno de prueba.

[La prueba de material](../scripts/check-rocks.py) dibuja en WebGL 2 una superficie de 256 × 256 con luz y cámara fijas. Aísla una contribución por vez y compara los píxeles con el sombreado completo. En Chromium con SwiftShader cambiaron 35.264 píxeles al quitar los estratos, 773 y 786 al quitar cada red de fisuras, 53.765 al quitar el relieve de la normal y 58.991 al fijar la rugosidad. Estas cifras miden la contribución del material en la prueba, no el parecido entre juegos.

Las capturas se tomaron con la versión autónoma, datos locales, controles táctiles emulados y la interfaz oculta. El terreno descargado, la hora y el nivel de detalle pueden cambiar el aspecto del visor en línea. No se midió rendimiento en un teléfono físico.

## Comparación visual

La [panorámica de la Sima](https://images.rpgsite.net/image/da49c9a1/111580/original/Genshin-Impact-Version-2-6_20220318_04.jpg) sirve para comparar la escala de la cuenca, los planos inclinados y el contraste entre roca cálida y lejanía azul. En Caldera el fondo es más verde y las paredes más continuas y redondeadas. La referencia tiene cornisas que sobresalen, puentes y vegetación rojiza. Las capturas de este proyecto corresponden al terreno generado y la imagen externa no forma parte de los recursos del juego.
