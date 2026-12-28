# Cómo se mueven las olas en Hopping Dungeon

Abre **? → Córcega**. Mira la orilla más cercana a la cámara y sigue el borde del agua a ambos lados de la lengua de arena. La siguiente secuencia salió del juego con la cámara fija en 41,3883° N y 9,1394° E, a 135 m.

| Avance | Máxima extensión | Regreso | Arena expuesta |
| --- | --- | --- | --- |
| ![Avance](media/resaca/corsica-6.png) | ![Extensión](media/resaca/corsica-19.png) | ![Regreso](media/resaca/corsica-27.png) | ![Arena húmeda](media/resaca/corsica-35.png) |

En esa ejecución el frente del sur recorrió dos celdas de 3 m. La prueba sigue la primera celda con menos de 8 cm de agua, independientemente de su brillo. Después se movió al mago unos 40 m al norte. La dirección del espectro mar adentro varió unos 0,4° durante el desplazamiento.

## Qué controla cada ola

- **Mar abierto.** El espectro de AnyWater utiliza el viento de las celdas regionales de 0,1°. Antes la orientación de una sola orilla junto al personaje giraba todo el espectro.
- **Costa.** Cada punto consulta la distancia y dirección de su propia orilla. Hasta 30 m domina la orilla. Entre 30 y 72 m se mezcla con el oleaje que trae el viento. Dos lados de una isla pueden recibir olas en sentidos opuestos. El cálculo detallado usa una ventana local de 129 × 129 celdas, activa a distancias de cámara inferiores a 650 m. El área de cálculo acompaña al jugador y conserva el agua de las celdas compartidas al desplazarse.
- **Resaca.** El flujo entre celdas transporta agua y espuma en ambos sentidos. La velocidad cambia de signo durante la retirada. La altura de la lámina determina la posición del frente y la humedad residual oscurece el suelo. El perfil sumergido se estima para el juego. No se modifica la malla del terreno.

## Lago Lemán

| Antes | Ahora |
| --- | --- |
| ![Vegetación sobre el lago](media/resaca/prior-leman-0.png) | ![Bote en el lago](media/resaca/shorecycle-leman-0.png) |

Se revisaron [los controles de AnyWater](https://github.com/apekshik/anywater/blob/2d8aae2e7b09f4c605b950ff10f2d75d5a7905d3/web/fft.js) y [su espectro de viento y mar de fondo](https://github.com/apekshik/anywater/blob/2d8aae2e7b09f4c605b950ff10f2d75d5a7905d3/web/vendor/sea.js). La adaptación usa la misma simulación para mar y lago. En el lago se anulan el desplazamiento oceánico, las dos bandas largas y la espuma marina. Las ondas cortas conservan entre el 4,5 % y el 15,5 % de su inclinación según el viento. La máscara también permite navegar y evita generar vegetación acuática accidental.

La máscara proviene de [Natural Earth, lagos a escala 1:10 millones](https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_lakes.zip), versión 5.0.0. Contiene 1.355 registros de lagos y embalses, con contornos generalizados. Pueden faltar cuerpos pequeños y las orillas pueden diferir de las del modelo de elevación. Para regenerarla, descomprime el archivo y ejecuta `node scripts/pack-lakes.mjs ruta/ne_10m_lakes.shp`.

## Comprobación

Chromium con SwiftShader y pantalla móvil emulada de 393 × 852. En Córcega y en el lago coincidieron las huellas de las mallas con la versión anterior. La ejecución de referencia fue sobre la versión autónoma del juego.

```sh
npm test
node scripts/cache-dem.mjs --tides
npm run standalone
node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html shorecycle --tides
export CHROMIUM_PATH=/ruta/a/chromium
python tests/render_compare.py outputs/tides/shorecycle.html shorecycle --tides corsica leman sumatra nz3
python tests/backwash.py outputs/tides/shorecycle.html
```
