# El aire y la costa en Hopping Dungeon

Abre **? → Borrasca** para ver las líneas de viento alrededor de la baja presión de las Kuriles. Cambia la variable y el nivel sin mover el globo. En superficie, **? → Playa** sitúa la cámara en la orilla del Tirreno. Deja avanzar el oleaje unos segundos. **Clima** abre y cierra la vista sin detener el mundo.

| Viento en superficie | Temperatura en altura |
| --- | --- |
| ![Circulación sobre las Kuriles](media/clima/borrasca.png) | ![Temperatura y viento a 300 hPa](media/clima/altura.png) |

Las líneas se mueven hacia el destino del aire. La flecha del panel toma el norte como referencia. Las cifras corresponden al centro de la vista. La velocidad de las líneas está adaptada al zoom. La escala de color se ajusta a la variable y al nivel. Los niveles de 700 y 300 hPa tienen presión constante por definición, por lo que allí la capa de presión muestra el terreno y las líneas de viento. En montañas que sobrepasan un nivel, el panel avisa de que queda bajo el relieve.

## De dónde vienen las celdas

El punto de partida es el [modelo GFS de NOAA y NCEP](https://registry.opendata.aws/noaa-gfs-bdp-pds/), ciclo del 26 de diciembre de 2026 a las 00 UTC, previsión a tres horas. Se incluyen los campos ya empaquetados para jugar sin consultar servicios meteorológicos externos. Es una simulación artística con una condición inicial fija. No proporciona el tiempo actual ni pronósticos para uso real.

La representación se inspira en el [mapa de viento sobre CesiumJS](https://cesium.com/blog/2019/04/29/gpu-powered-wind/) y las [capas de nubes sobre el globo](https://community.cesium.com/t/adding-clouds-to-central-body/821). El juego usa el mismo globo de Cesium y proyecta las trayectorias sobre la cámara activa. La cobertura orbital alimenta el [volumen de nubes y la iluminación](cielo.md).

- Cada nivel contiene 360 × 181 nodos separados un grado. Las tres capas guardan viento horizontal y vertical, temperatura, humedad relativa, presión, nubosidad, altura y una estimación de turbulencia. Los vientos horizontales se expresan hacia el este y el norte. La lectura interpola los cuatro vecinos y cruza el antimeridiano.
- En superficie se usan viento a 10 m, temperatura y humedad a 2 m, cobertura total de nubes y presión ajustada a la elevación. En altura se usan los campos de cada nivel isobárico. El ascenso superficial se estima a partir del flujo sobre el relieve. La turbulencia es un índice de juego de 0 a 100.
- El transporte de humedad y nubes sigue el viento y recupera gradualmente la estructura del pronóstico. La cobertura de la columna viaja con el viento de 700 hPa. La circulación global avanza nominalmente 15 minutos por segundo de juego. Las rachas y el oleaje usan tiempo local de animación. Los pasos se limitan cuando el dispositivo se satura.
- Por debajo de 6,5 km de distancia de cámara se muestrea un entorno de 17 × 17 celdas cada 26 m. La temperatura cambia con la diferencia de elevación respecto de GFS, a razón de 6,5 °C por km. La latitud aporta una corrección polar suave. La presión disminuye con la altura. El agua próxima y los bosques aportan humedad. La inclinación del suelo desvía el flujo y genera ascensos y abrigo.
- El pasto lee la cuadrícula en cada raíz. Las copas se inclinan con la componente transversal a la cámara. AnyWater orienta su espectro según el viento de superficie con inercia. Elegir una capa alta para observarla mantiene las plantas y el agua conectadas al suelo.

## Orillas

| Llegada de una ola | Retirada de la espuma |
| --- | --- |
| ![Oleaje en la orilla italiana](media/clima/shore2.png) | ![Misma cámara unos segundos después](media/clima/shore3.png) |

[Vista de humedad en la costa italiana](media/clima/humedad.png)

La simulación de aguas someras se activa al detectar tierra y mar cerca de la cámara a menos de 650 m. Usa una cuadrícula de 129 × 129 celdas de 3 m y pasos de 80 ms. La velocidad de cada cara depende de la diferencia de nivel entre vecinos, la fricción y el viento local. Cada intercambio descuenta el agua y la espuma que aporta al vecino. La frontera de mar abierto alimenta el oleaje. La convergencia en poca profundidad genera espuma que viaja con el líquido y se disipa. La humedad tarda más en desaparecer.

La profundidad sumergida se estima a partir de la distancia a tierra porque el relieve del juego recorta el fondo en la cota del mar. El material muestra la inundación, la retirada y la arena húmeda sobre la malla original. El bote, las colisiones y las alturas del terreno conservan su comportamiento anterior. La intensidad visible depende de la pendiente y de la resolución del terreno cargado.

## Reproducción

El [empaquetador](../scripts/pack-weather.py) documenta las variables, la fecha y la codificación de cada uno de los tres archivos binarios de 521 280 bytes. Para regenerarlos se necesitan Python, NumPy, ecCodes y el GRIB2 con su índice de la fecha indicada. Si NOAA retira ese ciclo, los binarios del repositorio siguen funcionando.

Las pruebas de clima y líquido se ejecutan con `npm test`. La prueba visual usa Chromium con WebGL 2 y Playwright para Python. El paquete de prueba incorpora mosaicos locales de la costa para repetir la misma escena sin depender de la red durante el vuelo.

```sh
npm run standalone
node scripts/cache-dem.mjs --coasts
node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html weather
python tests/weather.py
python tests/flight.py
```

[Respaldo del proyecto anterior a las celdas de aire](https://github.com/osorio-ctrl/hopping-dungeon/tree/backup/antes-del-clima-4f27698)
