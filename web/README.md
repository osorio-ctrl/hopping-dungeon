# Mundo de Hopping Dungeon

[Volver a los controles](../README.md) · [Datos procesados](maps/atlas.json) · [Rama de combate](https://github.com/osorio-ctrl/hopping-dungeon/tree/feature/elemental-combat)

![Vista del planeta con el marcador en Brasil](../docs/media/globo.png)

## Del globo al terreno

[render.js](render.js) proyecta dos texturas globales en WebGL 2. La primera pasada dibuja el planeta o el mapa plano, su luz y nubes artísticas. La segunda usa una matriz Bayer de 4 × 4, cuantiza el color y amplía por vecino más próximo. El botón de píxeles alterna seis resoluciones.

[world.js](world.js) convierte un clic en longitud y latitud usando la proyección inversa de la cámara. [app.js](app.js) comparte la posición entre la vista orbital y el recorrido. Al salir de la exploración, el centro de la cámara corresponde al lugar alcanzado a pie o en bote.

[field.js](field.js) usa Canvas 2D para dibujar el terreno con baldosas de 16 × 16 píxeles. La cuadrícula lógica mide 14.400 × 7.200 baldosas. Se genera la zona visible a partir de coordenadas estables. La longitud se repite en el antimeridiano y la latitud se limita en los polos. Los objetos reaparecen en el mismo sitio al volver y los cristales recogidos permanecen ausentes hasta recargar la sesión.

![El mismo personaje después de embarcar](../docs/media/navegacion.png)

## Datos geográficos

| Fuente | Uso |
| --- | --- |
| [NOAA NCEI ETOPO 2022, superficie, 60 segundos](https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif) | Topografía y batimetría de 21.600 × 10.800 muestras. Alturas EGM2008. [DOI](https://doi.org/10.25921/fd45-gt74). |
| [NASA Earth Observatory, Blue Marble Next Generation](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/december/world.200412.3x5400x2700_geo.tif) | Imagen de referencia de diciembre de 2004, 5.400 × 2.700 píxeles. |
| [Natural Earth](https://www.naturalearthdata.com/) | [Máscara hidrográfica incluida](../scripts/hydro-global.png) generada con las capas de tierras, lagos y ríos de escala 1:50 millones. |

Los dos PNG globales miden 3600 × 1800. Cada celda tiene 0,1° de ancho y alto, unos 11,1 km en el ecuador. Los detalles dibujados dentro de ella son procedurales. Pueden perderse islas pequeñas y cauces estrechos. La altura de una celda costera puede diferir de la máscara de agua.

- [surface.png](maps/surface.png) contiene siete paletas de ocho tonos, con luces según la pendiente y bandas de profundidad marina.
- [terrain.png](maps/terrain.png) codifica la altura en metros como `256 × R + G − 32768`. El canal azul asigna índices de 0 a 6 a agua, bosque, pradera, arena, montaña, hielo y sabana. La clasificación es visual.

## Reconstrucción opcional

Instala GDAL con `gdal_translate` disponible en el PATH y guarda los dos GeoTIFF de la tabla en `data/source/`. Desde la raíz del repositorio ejecuta lo siguiente.

```sh
npm ci
npm run atlas -- data/source/ETOPO_2022_v1_60s_N90W180_surface.tif data/source/world.200412.3x5400x2700_geo.tif
npm test
npm run standalone
```

El [generador](../scripts/atlas.mjs) sobrescribe las dos texturas y el manifiesto de huellas SHA-256. El [empaquetador](../scripts/standalone.mjs) crea un HTML portátil en `outputs/`. Para probar ubicaciones con el servidor local, abre [Brasil](http://127.0.0.1:4173/?lon=-43.25&lat=-22.93), [Caribe](http://127.0.0.1:4173/?lon=-70&lat=16&zoom=5) o [Sáhara](http://127.0.0.1:4173/?lon=11&lat=22&zoom=4).
