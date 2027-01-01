# Gabinete V7 y Londres en el lomo

El juego y el gabinete portátil comparten las 2.247 parcelas originales de la ballena y las 161 nuevas del lomo. Las nuevas parcelas tienen identificadores S0001 a S0161 y se almacenan por separado en `web/leviatham/v7/gabinete/crown`. La biblioteca adicional hereda la paleta, las piezas y los muebles originales. La unidad del generador es 0,043 m.

## Visita

En el juego, abrir Leviathan V7 y buscar el nombre del destino o su código. Los 24 barrios de superficie admiten vista de conjunto. Una pulsación, la rueda o un toque devuelven el control al Errante. En el mapa ampliado se puede elegir el destino y acercarse para ver la planta de los inmuebles.

| Destino | Viaje a la plaza | Interior y ficha |
| --- | --- | --- |
| Jardines del Templo | D5 | S0035 |
| Paseo de la Noria | D13 | S0086 |
| Bastión de Ópalo | D4 | S0030 |
| San Clemente | D2 | S0017 |

Los enlaces del juego admiten `?magia=1&leviatham=ciudad&atlas7=D5`. El gabinete permite abrir `leviatham/v7/gabinete/Abrir.html#S0035`. El templo se inspira en el [Templo de Londres](https://www.churchofjesuschrist.org/temples/details/london-england-temple?lang=por). El jardín y el interior son una composición de juego. La noria es un elemento arquitectónico estático.

## Funcionamiento

El mundo selecciona la ciudad de superficie al construir el mapa dorsal. El módulo antiguo permanece disponible para las pruebas de compatibilidad. El relieve original aporta los datos de elevación, la cubierta, la excavación y el agua. Los barrios tienen explanaciones con una franja de transición de 56 m en tierra seca. El mapa de superficie comparte la sesión, las plantas de Fit6, las colisiones de Trial y los comandos instanciados del gabinete. La visibilidad depende de estar de pie sobre la ballena. El bestiario externo no presenta la ciudad.

Los modelos en primer plano usan las recetas del gabinete. Se muestran hasta cinco fachadas cercanas en el lomo, dos en el atlas interior o una planta durante la visita. El juego vuelve a la geometría física cuando una planta tiene cambios físicos o el edificio se derrumba. Las piezas decorativas pequeñas no tienen colisión individual. La iluminación del juego depende de Cesium. La verificación WebGL se hizo sobre una muestra de destinos. Las pruebas geométricas recorren todas las plantas nuevas. El rendimiento depende del dispositivo.

## Regeneración y pruebas

Desde `scripts/gabinete`, con las dependencias de Node del proyecto y Python con Pillow, ejecutar en este orden.

```sh
node extract.mjs
node extract.mjs --surface
python crown.py
```

El primer comando prepara el inventario de mobiliario original. El segundo utiliza el mismo constructor de planos para el lomo. El tercero usa compile_model, añade las piezas especiales de crownArt.py y escribe las seis zonas nuevas y su índice. Los archivos de datos originales quedan intactos.

Desde la raíz, ejecutar `node --test tests/*-v7.test.mjs tests/leviathan-atlas.test.mjs tests/leviatham-valley.test.mjs` y `npm run build`.
