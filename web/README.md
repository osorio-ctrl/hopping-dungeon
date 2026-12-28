# Tierra 3D de Hopping Dungeon

[Volver al juego y los controles](../README.md) · [Atlas](maps/atlas.json) · [Proveedor de terreno](terrain/provider.js)

[Rocas y macizos](../docs/rocas.md) · [Generador en Python](../scripts/rocks.py) · [Distribución geográfica](rocks/relief.js) · [Material mineral](rocks/stone.js)

![Vista a media altura sobre el relieve de los Alpes](../docs/media/montenvers.png)

## Vegetación por ecorregión

[Follaje 3D](follaje.html) · [Celdas, sombras y detalle](../docs/follaje.md) · [Herbario](herbario.html) · [Generador de mallas en Python](../scripts/flora.py) · [Fuentes, inventario y pruebas](../docs/flora.md)

La capa [flora/system.js](flora/system.js) crea lotes de instancias sobre la superficie residente de Cesium. El [mapa de hábitats](flora/habitat.js) combina las regiones de RESOLVE, MODIS, el relieve local y el mapa de lagos. El material de las plantas lee la misma celda de aire que el pasto.

[Partículas](flora/particles.js) distribuye los grupos de hojas sobre ramas 3D. [El atlas](flora/leaves.js) genera las siluetas al iniciar. [La iluminación](flora/light.js) proyecta la vegetación hacia el suelo y calcula los haces de luz. [La cobertura forestal](flora/woodland.js) selecciona las teselas MODIS alrededor de la cámara y agrupa las copas lejanas. Prueba **? → Dosel** para ver la transición al acercarte.

## Una superficie para todo el recorrido

[app.js](app.js) crea un único `CesiumWidget` en modo 3D. La cámara sigue un punto geográfico con longitud, latitud y cota interpolada en la malla visible. El zoom varía la distancia al punto entre 16 m y 20.500 km en escala logarítmica. La inclinación se aproxima gradualmente a la vertical al alejarse. Al acercarse, se muestrea el terreno entre el personaje y la cámara para evitar que una ladera tape la vista.

Los controles **Maga** y **Órbita** fijan distancias objetivo. El movimiento continúa mientras el [gestor de teselas](terrain/terrain-stream.js) anticipa el descenso, comparte solicitudes y mantiene en memoria el terreno cercano. La resolución de malla se ajusta durante el movimiento y vuelve a aumentar al detenerse. El límite de teselas es menor en pantallas táctiles.

En modo **Libre**, [free-camera.js](free-camera.js) conserva una posición geográfica propia para la cámara. El clima, el agua, el pasto y el detalle del terreno siguen al observador. La posición de la maga se mantiene aparte. La altura mínima se calcula respecto de la última cota disponible, con 1,65 m de margen. Con teselas pendientes, la altura puede corregirse al recibir el relieve. Para comprobar la entrada, el vuelo con dos pulgares y el regreso, ejecuta `npm run standalone` y `python tests/free_camera.py` con Playwright y Chromium.

## Relieve de TerraGenesis

La integración parte de la revisión `3f653c2` de `atmosphere-seamless-preview`. Conserva el modelado [procedural](terrain/procedural-terrain.js), el [perfil de Montenvers](terrain/montenvers-profile.js), las [formas rocosas](terrain/lithic-relief.js) y la [interpolación regional](terrain/regional-height.js). El cargador se adaptó al empaquetado local y al funcionamiento sin red.

1. [dem.js](terrain/dem.js) toma elevaciones Terrarium y las interpola en mallas geográficas de 65 × 65 sobre WGS84. La calidad de altura de Cesium es 0,58. La elevación se representa a escala 1:1 y el agua queda al nivel del mar.
2. [regional-terrain.js](terrain/regional-terrain.js) integra la guía Copernicus del Aconcagua. El algoritmo calibrado añade relieve de pequeña escala con intensidad 0,65. En Montenvers se mezclan al final las cotas del LiDAR, incluso en las mallas más finas. Los polos usan [ETOPO](terrain/polar-terrain.js).
3. [render.js](render.js) aplica las texturas y el sombreado de hierba, roca, nieve y agua según la posición y la pendiente. El posprocesado usa 32 niveles por canal y tramado. El botón de píxel ajusta la resolución de salida y mantiene intactos los vértices.
4. [mage/world.js](mage/world.js) orienta el modelo GLB según el rumbo geográfico. [field.js](field.js) coloca los sprites en posiciones cartesianas 3D sobre el globo. Se reutilizan los objetos cercanos y la semilla depende de sus coordenadas. Los cristales recogidos permanecen ausentes hasta recargar la página.

## Uniones de la malla

[joins.js](joins.js) trata las uniones al dibujar el terreno con Cesium 1.127. El ajuste de posición se limita al perímetro de las teselas regulares de nivel 12 o superior. El modo `?original` conserva la [corrección visual anterior](../docs/uniones.md). Con los macizos activos, a partir del nivel 13 se interpola el modelo de elevación mediante un B-spline cúbico antes de calcular las pendientes. El peso aumenta gradualmente entre 20 y 120 m de cota. Esto cambia las alturas interpoladas de la malla, incluidas las que se usan al desplazarse. La capa de bosque distante modula el color de la vegetación según la pendiente y conserva los tonos de roca y nieve.

### Prueba de pared rocosa

El [comparador](relieve.html) usa capturas WebGL 2 en Chromium con pantalla móvil emulada de 385 × 680. Para las vistas de nieve y valle se cargaron mosaicos Terrarium adicionales en la prueba. El visor en línea los solicita a AWS. El botón de cada vista abre el mismo rumbo e inclinación. Con `free=1`, `altura` indica metros sobre el suelo y `pitch` la inclinación en grados. El primer desplazamiento devuelve el control completo al usuario.

Solo `paredes=1` activa el [tallado experimental](rocks/walls.js) en las teselas de nivel 14 en adelante. Se modela un anillo adicional alrededor de la malla, se estima la pendiente tras integrar los macizos y se recorta a 65 × 65. En pendientes superiores a 0,73 m/m aparecen salientes y hendiduras. El material añade juntas y estratos filtrados según el tamaño del píxel. Quita el parámetro para volver a la pared normal.

## Color del suelo y línea de costa

El [atlas de color](land.js) se interpola entre celdas. El [material compartido por la tierra y las briznas](grass/ground.js) varía la mezcla con la posición en el planeta, la altura y la orientación de la ladera. El tamaño del píxel sigue siendo un control independiente.

La [costa](shore.js) usa una cuadrícula auxiliar de 129 × 129 muestras a intervalos de tres metros. Solo se calcula cerca del nivel del mar, con una exploración inicial para descartar el océano abierto y el interior. La distancia al agua y a los desniveles controla la roca y el lecho estimado. El [flujo entre celdas](weather/surf.js) genera espuma y moja la playa al avanzar y retroceder. La cuadrícula se actualiza por partes y se desvanece al alejarse. Las alturas, las colisiones y los triángulos siguen siendo los originales. Consulta la [comparación visual y las pruebas de malla](../docs/costas.md).

## Atmósfera

El [modelo de aire](weather/air.js) interpola tres niveles de NOAA GFS y refina el viento sobre la topografía local. La [vista de clima](weather/view.js) muestra las variables sobre la misma cámara. Consulta la [guía de datos, simulación y pruebas](../docs/clima.md).

## Verificación del relieve

Se comparó la rama `web` de TerraGenesis en `e9b8938ae190fba12859f6a5b313607069ea4eeb` con Hopping Dungeon, antes y después de integrar la vegetación y el agua. En aquella comparación, el árbol Git de `web/terrain` era `173a4f7b2510364c76394e5d73efc40e7b3ac622`. Desde entonces, [dem.js](terrain/dem.js) corrige ocho teselas de altitud con [tierra espuria en el mar de Nueva Zelanda](../docs/mareas.md). La referencia del visor utiliza las mismas opciones predeterminadas de relieve calibrado, intensidad 0,65 y batimetría desactivada.

| Prueba en Chromium con los mismos mosaicos de entrada | Mallas |
| --- | ---: |
| Todas las teselas geográficas de los niveles 0 al 4 | 682 |
| Montenvers, Aconcagua y Río, una por nivel del 5 al 18 en cada zona | 42 |
| Cerca de ambos polos, niveles 8 y 13 | 4 |
| **Total** | **728** |

Los dos cálculos produjeron los mismos 12.303.200 bytes para 3.075.800 alturas Float32. La huella SHA-256 de la secuencia fue `3f0e9e3efd50f93d2bdb0c0840637eaf795626cfceef0fcb194ae3e24e43d0fd`. La prueba cubre la ruta de cálculo de alturas. El visor también puede omitir teselas completamente marinas y conservar una malla padre al fallar una descarga. La caché, el respaldo ETOPO y la selección de niveles del juego son distintos. El resultado no garantiza identidad de todas las teselas de alta resolución del planeta ni de las dos aplicaciones completas.

Con Playwright y una copia de la revisión mencionada, ejecuta desde la raíz de Hopping Dungeon

```sh
python tests/terrain_parity.py /ruta/a/terragenesis-earth/web
```

## Pasto y agua sobre la malla

El [pasto](grass/system.js) se dibuja mediante instancias independientes en un marco tangente local. Cada grupo de 16 m consulta las alturas visibles, interpola las raíces y se vuelve a calcular al terminar de refinar el terreno. El [atlas de Beyond](grass/grass-atlas.png) y [grassGrid.js](grass/grassGrid.js) conservan los bytes originales. El port de Three.js a Cesium incluye [extracción de siluetas](grass/atlas.js), [ruido periódico](grass/noise.js), tres densidades de población, [viento y reacción al movimiento](grass/material.js). Se descartan zonas de agua, pendientes excesivas y terrenos por encima de 2.950 m.

El [perfil del horizonte](grass/horizon.js) avanza por pasos sobre las alturas residentes de Cesium en 25 direcciones desde la cámara, o 15 en pantallas táctiles. El muestreo alcanza unos 12 km. Conserva la mayor inclinación encontrada a lo largo de cada rayo para distinguir una ladera visible de un valle oculto. Ante una altura desconocida mantiene la parcela. El procedimiento consulta las mallas disponibles sin modificarlas ni solicitar nuevos mosaicos.

| Cobertura alrededor del personaje | Escritorio | Táctil |
| --- | ---: | ---: |
| Anillo preparado en todas las direcciones | 76 m | 60 m |
| Distancia máxima de las plantas individuales | 142 m | 96 m |
| Preparación de parcelas hasta 60° adicionales a cada lado de la vista | 164 m | 118 m |

Cada raíz toma la muestra de [surface.png](maps/surface.png) en sus coordenadas y aplica el mismo [sombreado](grass/ground.js) de altura, pendiente y luz que el suelo. El viento y la luz modulan las puntas. A distancia, las siluetas filtradas del atlas se mezclan con manchas de vegetación sobre el terreno hasta perderse en la bruma. La cobertura se atenúa entre 12 y 50 km. Las plantas cercanas se preparan al descender y aparecen gradualmente. Los giros bruscos y los cambios de resolución del relieve pueden hacer visibles algunas actualizaciones.

El visor abre en **Pradera**. Con **Giro** se recorre la vista alrededor del personaje. **Pasto** alterna tanto las plantas como la cobertura distante. Con `?debug`, `window.hopping.grass.info` informa de las muestras de altura, las parcelas previstas y las instancias residentes. Ejecuta `npm test` para comprobar la oclusión, el margen angular y la planificación de un giro de 45°.

[OceanSim](anywater/ocean.js) ejecuta en la GPU los [shaders de AnyWater](anywater/fft.js) de espectro JONSWAP, evolución, transformada inversa y cálculo de pendientes. Las cuatro bandas abarcan 600, 85, 12 y 2,1 metros. Las texturas de desplazamiento alimentan el paralaje, el brillo de crestas y la espuma del [material de agua](anywater/surface.js). La simulación cercana se limita a 30 actualizaciones por segundo en escritorio y 20 en pantallas táctiles. La vista lejana y los equipos sin `EXT_color_buffer_float` usan el mismo material en reposo. Las olas son visuales y la maga sigue la cota del agua al nadar. El posprocesado de [render.js](render.js) se aplica al fotograma completo.

## Rendimiento del visor

La [comparación con b90298a](../docs/renderizado.md) incluye capturas, huellas de las mallas visibles y tiempos por fotograma. Con `?debug`, `window.hopping.heights.stats` muestra aciertos y fallos de la caché. En `window.hopping.grass.info`, `instances` cuenta las plantas residentes, `submitted` las enviadas a dibujar y `pending` las parcelas pendientes de preparación.

## Resolución y conexión

| Cobertura | Recursos incorporados |
| --- | --- |
| Mundo completo | 85 mosaicos [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) en los niveles de fuente 0 a 3, más ETOPO global y polar. [Créditos del conjunto](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| Montenvers, Aconcagua y Río | 100 mosaicos adicionales repartidos entre los niveles de fuente 4 a 12 |
| Montenvers | [IGN LiDAR HD](https://www.data.gouv.fr/datasets/mnt-lidar-hd), cuadrícula a 2,5 m, Licence Ouverte Etalab 2.0. [Metadatos](terrain/chamonix/metadata.json) |
| Aconcagua | [Copernicus DEM GLO-30](https://copernicus-dem-30m.s3.amazonaws.com/readme.html), unos 30 m. © DLR e.V. 2010–2014 y © Airbus Defence and Space GmbH 2014–2018. [Metadatos](terrain/regions/aconcagua/metadata.json) |

Fuera de la cobertura local, el motor obtiene los mosaicos que faltan desde AWS. Si la red falla, usa las alturas del atlas ETOPO mientras mantiene el recorrido. Una malla de nivel 18 puede contener detalle procedural. Ese nivel de malla no implica una medición LiDAR mundial. Las montañas y costas pueden cambiar de aspecto al refinarse. Para usar exclusivamente los datos incluidos, añade `?offline` a la URL.

## Datos geográficos

| Fuente | Uso |
| --- | --- |
| [NOAA NCEI ETOPO 2022, superficie, 60 segundos](https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif) | Topografía y batimetría de 21.600 × 10.800 muestras. Alturas EGM2008. [DOI](https://doi.org/10.25921/fd45-gt74). |
| [NASA Earth Observatory, Blue Marble Next Generation](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/december/world.200412.3x5400x2700_geo.tif) | Imagen de referencia de diciembre de 2004, 5.400 × 2.700 píxeles. |
| [Natural Earth](https://www.naturalearthdata.com/) | [Máscara hidrográfica incluida](../scripts/hydro-global.png) generada con las capas de tierras, lagos y ríos de escala 1:50 millones. |

Los dos PNG globales miden 3600 × 1800. Cada celda tiene 0,1° de ancho y alto, unos 11,1 km en el ecuador. Los detalles dibujados dentro de ella son procedurales. Pueden perderse islas pequeñas y cauces estrechos. La altura de una celda costera puede diferir de la máscara de agua.

- [surface.png](maps/surface.png) contiene siete paletas de ocho tonos, con luces según la pendiente y bandas de profundidad marina.
- [terrain.png](maps/terrain.png) codifica la altura en metros como `256 × R + G − 32768`. El canal azul asigna índices de 0 a 6 a agua, bosque, pradera, arena, montaña, hielo y sabana. La clasificación es visual.

## Reconstrucción opcional de datos

Los datos necesarios para jugar ya están en el repositorio. Para regenerar el atlas instala GDAL con `gdal_translate` en el PATH y descarga los dos GeoTIFF de la tabla a `data/source/`. Los comandos de caché requieren curl y conexión a AWS. Desde la raíz ejecuta

```sh
npm ci
npm run atlas -- data/source/ETOPO_2022_v1_60s_N90W180_surface.tif data/source/world.200412.3x5400x2700_geo.tif
node scripts/cache-dem.mjs --global
node scripts/pack.mjs --global
node scripts/cache-dem.mjs
node scripts/pack.mjs
npm test
```

## Prueba del zoom

Con el servidor de `npm start` puedes abrir [Montenvers](http://127.0.0.1:4173/?range=850), [Río](http://127.0.0.1:4173/?lon=-43.25&lat=-22.93&range=2800) o [Aconcagua](http://127.0.0.1:4173/?lon=-70.011&lat=-32.653&range=4400). La opción `debug` expone la escena en `window.hopping` para la prueba automatizada.

Para repetir el recorrido sin red con Python y Playwright en Chromium, ejecuta

```sh
npm run standalone
python -m pip install playwright
python -m playwright install chromium
python tests/flight.py
```

La [prueba](../tests/flight.py) usa escritorio y móvil emulado. Comprueba que se mantengan escena, cámara, lienzo, modo 3D y escala vertical durante el descenso, el desplazamiento y la vuelta. Cuenta los fotogramas sin teselas visibles tras el arranque y guarda las capturas en `outputs/`. También verifica que se generen plantas, que se retiren al alejarse y que cambien los píxeles del mar entre fotogramas en un dispositivo con simulación habilitada. El recuento de fotogramas no mide la tasa de refresco. Para usar otro ejecutable de Chromium, define `CHROMIUM_PATH`.

La versión portátil incorpora [CesiumJS 1.127.0](https://github.com/CesiumGS/cesium/tree/1.127) bajo Apache 2.0. El [empaquetador](../scripts/standalone.mjs) integra los workers y recursos del motor en el HTML para poder abrirlo localmente.
