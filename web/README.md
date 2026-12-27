# Tierra 3D de Hopping Dungeon

[Volver al juego y los controles](../README.md) · [Atlas](maps/atlas.json) · [Proveedor de terreno](terrain/provider.js)

![Vista a media altura sobre el relieve de los Alpes](../docs/media/montenvers.png)

## Una superficie para todo el recorrido

[app.js](app.js) crea un único `CesiumWidget` en modo 3D. La cámara sigue un punto geográfico con longitud, latitud y cota interpolada en la malla visible. El zoom varía la distancia al punto entre 16 m y 20.500 km en escala logarítmica. La inclinación se aproxima gradualmente a la vertical al alejarse. Al acercarse, se muestrea el terreno entre el personaje y la cámara para evitar que una ladera tape la vista.

Los controles **Mago** y **Órbita** fijan distancias objetivo. El movimiento continúa mientras el [gestor de teselas](terrain/terrain-stream.js) anticipa el descenso, comparte solicitudes y mantiene en memoria el terreno cercano. La resolución de malla se ajusta durante el movimiento y vuelve a aumentar al detenerse. El límite de teselas es menor en pantallas táctiles.

## Relieve de TerraGenesis

La integración parte de la revisión `3f653c2` de `atmosphere-seamless-preview`. Conserva el modelado [procedural](terrain/procedural-terrain.js), el [perfil de Montenvers](terrain/montenvers-profile.js), las [formas rocosas](terrain/lithic-relief.js) y la [interpolación regional](terrain/regional-height.js). El cargador se adaptó al empaquetado local y al funcionamiento sin red.

1. [dem.js](terrain/dem.js) toma elevaciones Terrarium y las interpola en mallas geográficas de 65 × 65 sobre WGS84. La calidad de altura de Cesium es 0,58. La elevación se representa a escala 1:1 y el agua queda al nivel del mar.
2. [regional-terrain.js](terrain/regional-terrain.js) integra la guía Copernicus del Aconcagua. El algoritmo calibrado añade relieve de pequeña escala con intensidad 0,65. En Montenvers se mezclan al final las cotas del LiDAR, incluso en las mallas más finas. Los polos usan [ETOPO](terrain/polar-terrain.js).
3. [render.js](render.js) aplica las texturas y el sombreado de hierba, roca, nieve y agua según la posición y la pendiente. El posprocesado usa 32 niveles por canal y tramado. El botón de píxel ajusta la resolución de salida y mantiene intactos los vértices.
4. [field.js](field.js) coloca los sprites en posiciones cartesianas 3D sobre el globo. Se reutilizan los objetos cercanos y la semilla depende de sus coordenadas. Los cristales recogidos permanecen ausentes hasta recargar la página.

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

La [prueba](../tests/flight.py) usa escritorio y móvil emulado. Comprueba que se mantengan escena, cámara, lienzo, modo 3D y escala vertical durante el descenso, el desplazamiento y la vuelta. Cuenta los fotogramas sin teselas visibles tras el arranque y guarda las capturas en `outputs/`. Ese recuento no mide la tasa de fotogramas. Para usar otro ejecutable de Chromium, define `CHROMIUM_PATH`.

La versión portátil incorpora [CesiumJS 1.127.0](https://github.com/CesiumGS/cesium/tree/1.127) bajo Apache 2.0. El [empaquetador](../scripts/standalone.mjs) integra los workers y recursos del motor en el HTML para poder abrirlo localmente.
