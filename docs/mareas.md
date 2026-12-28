# Playa y mar abierto

Capturas del juego con la interfaz oculta. Se fijaron la cámara, los datos de elevación y el reloj de animación en ambas versiones. La referencia anterior es `f8ca9d8`. Las coordenadas y distancias proceden de las capturas del jugador. El rumbo y la inclinación son aproximados.

| Lugar | Antes | Ahora |
| --- | --- | --- |
| Sumatra, 78 m | ![Borde luminoso anterior](media/mareas/original-sumatra-0.png) | ![Fondo de playa visible bajo el agua](media/mareas/finalshore-sumatra-0.png) |
| Nueva Zelanda, 53,9 km | ![Terreno falso en medio del mar](media/mareas/original-nz53-0.png) | ![Mar abierto y costa real a la derecha](media/mareas/finalshore-nz53-0.png) |

## Orilla

En Sumatra (4,2974°, 95,9381°), las dos versiones renderizaron los mismos 87.040 triángulos de terreno y coincidió la huella de la malla. La playa continúa visualmente bajo el agua. Se estima una pendiente sumergida y se mezcla la textura del suelo en función de la profundidad. La espuma se desplaza con el agua y desaparece al retirarse. Esta extensión visual no añade batimetría a las colisiones.

En la simulación local, cada celda de 3 m calcula hacia dónde queda la orilla mediante el gradiente de la distancia a tierra. La ola sigue esa dirección hasta 30 m de la costa. De 30 a 72 m se combina progresivamente con el viento. Mar adentro domina el viento. Las pruebas cubren islas, costas opuestas y viento contrario.

## Zoom en Nueva Zelanda

Algunas teselas Terrarium de niveles 8 a 10 traen cotas positivas mar adentro. En −37,7478°, 178,7381° a 53,9 km, la cota central pasó de +157,49 m a aproximadamente 0 m. A 18,7 km en ese punto y a 3,6 km en −37,7533°, 178,6362° el centro era mar en ambas versiones con las cámaras de prueba.

Se verificaron 12.582.912 muestras de las 192 teselas de nivel 11 que cubren las ocho entradas afectadas. Todas estaban a nivel del mar o por debajo. El lector limita únicamente las elevaciones positivas de esas ocho entradas antes de interpolar. Si el proveedor cambia los datos, repetir la verificación y revisar la lista en [dem.js](../web/terrain/dem.js). Esta corrección es específica de esa zona.

## Rendimiento

El aire y el oleaje local usan trabajadores independientes cuando están disponibles. Se evita acumular solicitudes, se reparte la transformación del océano entre fotogramas y se mantienen cuatro bandas. En móvil, la cuadrícula FFT pasa de 256 a 128 por lado, lo que puede suavizar las ondulaciones más pequeñas. En escritorio sigue en 256.

Chromium con SwiftShader, ventana móvil emulada de 393 × 852, ocho fotogramas por escena con lectura sincronizada de la GPU. En la tabla se comparan la mediana del tiempo total y el máximo hasta el evento preUpdate. Menos milisegundos es mejor. Es una muestra breve de laboratorio. El coste de renderizado en un teléfono real puede variar.

| Escena | Tiempo total anterior → nuevo | Hasta preUpdate anterior → nuevo |
| --- | --- | --- |
| Sumatra | 202,0 → 150,8 ms | 13,0 → 1,8 ms |
| Mar a 3,6 km | 199,8 → 176,1 ms | 10,2 → 0,9 ms |
| Mar a 18,7 km | 59,5 → 75,2 ms | 10,1 → 0,7 ms |
| Mar a 53,9 km | 51,7 → 53,8 ms | 12,6 → 0,4 ms |

En una segunda ejecución a distancia, las medianas pasaron de 60,9 a 56,5 ms a 18,7 km y de 53,8 a 50,2 ms a 53,9 km. La variación entre ejecuciones impide asegurar una mejora a esas dos distancias.

## Repetir la prueba

Con las dependencias del proyecto, curl, Chromium y Playwright para Python instalados, ejecutar desde la raíz. La primera descarga requiere conexión. Los resultados se guardan en `outputs/ab`.

```sh
npm test
node scripts/verify-ocean.mjs
node scripts/cache-dem.mjs --tides
npm run standalone
node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html final --tides
CHROMIUM_PATH=/ruta/a/chromium python tests/render_compare.py outputs/tides/final.html finalshore --tides --all
```
