# Cielo y luz

Pulsa la nube en la esquina superior derecha del visor. **Alba** y **Ocaso** buscan la hora a la que el Sol se acerca al horizonte en tu fecha y ubicación. La cámara gira hacia él. En los polos, si el Sol no cruza el horizonte, se usa la aproximación más cercana de esa mañana o tarde.

![Cúmulos sobre el Caribe durante el ocaso](media/cielo-ocaso.png)

## Preparar una escena

1. En **? → Caribe**, abre la nube y pulsa **Ocaso**. **Encuadre** inclina la cámara sin mover a la maga. Puedes girar con dos dedos o con el botón derecho. **Volver a la maga** recupera el encuadre de juego.
2. Prueba **Cúmulos** con cobertura de 58, **Altocúmulos** con 56 o **Cirros** con 56. En **Clima local** se elige el perfil según las celdas de aire. Lleva la cobertura a cero para ver los astros sin nubes.
3. Abre **Atmósfera y color**. Elige una hora, ajusta los colores y pulsa **Fijar a esta hora**. Repite a otras horas. Para que un cambio dure poco, guarda también un punto antes y otro después con el color deseado. **Restablecer** borra las horas guardadas en ese navegador.
4. El reloj se pausa al cambiar la hora o editar un color. A 60×, un día dura 24 minutos de juego continuo. **Ahora** sincroniza el instante con el dispositivo. Se muestra hora solar media según la longitud, sin husos civiles. La deriva de las nubes tiene velocidad independiente.
5. Pulsa **Ocultar interfaz** y usa la estrella para recuperarla. En escritorio, la tecla H también alterna la interfaz.

| Cúmulos de día | Cirros frente al Sol |
| --- | --- |
| ![Cúmulos](media/cielo-dia.png) | ![Cirros](media/cielo-cirros.png) |
| Sol ampliado | Luna ampliada |
| ![Fotosfera](media/cielo-sol.png) | ![Luna llena](media/cielo-noche.png) |

Los siete colores multiplican la luz calculada. El gris `#c0c0c0` conserva la intensidad de cada canal. El cénit y el horizonte se mezclan según la elevación de cada rayo. **Hacia el Sol** y **Lado opuesto** afectan a sectores distintos del cielo. La luz, sombra y bordes de las nubes dependen de la densidad, la altura y la oclusión hacia el Sol. La interpolación entre horas guardadas pasa también por medianoche.

## Aire, temperatura y forma

El visor integra densidad tridimensional en una capa curva alrededor del elipsoide, limitada por la profundidad del terreno. Usa una pasada de resolución reducida, de 12, 22 o 36 muestras como máximo, y termina antes cuando la nube es opaca. La vista orbital simplifica la densidad y en automático usa la cobertura mundial transportada por el viento. El mapa de clima tiene prioridad para que sus datos se lean. La composición con el terreno ocurre antes del acabado pixel art.

| Nivel de viento | Perfiles |
| --- | --- |
| Superficie | Estratos, estratocúmulos y cúmulos |
| 700 hPa | Nimboestratos, altoestratos y altocúmulos |
| 300 hPa | Cirros, cirroestratos y cirrocúmulos |
| Superficie a 300 hPa | Cumulonimbos con cizalladura y parte superior ensanchada |

Cada nivel acumula el desplazamiento en coordenadas terrestres. La humedad relativa y la temperatura estiman el punto de rocío. El control térmico varía la temperatura a punto de rocío constante. Al enfriarse la capa baja, desciende la base estimada. El ascenso, el relieve y el calentamiento solar también modulan la altura. Es una aproximación visual de un perfil dominante por ubicación, con meteorología simulada a partir de los datos del juego.

## Sistema solar

En **Sistema solar · SpaceTime**, elige un cuerpo. **Centrar** conserva la escala angular y **Ampliar** agranda el disco para observarlo. Algunos cuerpos son menores que un píxel a escala natural. Si el cuerpo está bajo el horizonte, cambia la hora. Para probar la Luna usa el 3 de enero de 2026 a medianoche en el Caribe.

La adaptación web parte de [SpaceTime 8723a72](https://github.com/osorio-ctrl/spacetime/tree/8723a72a79d9a54186538e3f5eebca30029cff88). Usa las masas, radios y coeficientes de los 14 cuerpos del catálogo solar de `native/catalog.cpp`. Incluye el Sol, los ocho planetas, la Luna, Plutón, Ceres, Vesta y el cometa Halley. La Tierra sigue siendo la superficie jugable. Metis, Pan, Prometeo, Cordelia y Galatea usan las órbitas aproximadas de `native/shepherds.hpp`. El visor adapta la fotosfera, el sombreado y las bandas planetarias de `shaders/scene.frag` a WebGL. Los materiales, anillos y rotaciones son simplificados. Las estrellas de fondo son procedurales.

- Efemérides JPL DE440s y Horizons según las [fuentes de SpaceTime](https://github.com/osorio-ctrl/spacetime/blob/8723a72a79d9a54186538e3f5eebca30029cff88/docs/sources.md). El intervalo seleccionable es 2000–2050. Se aproxima UT1 con UTC y se usa una diferencia fija de 69,184 segundos para TDB. Las direcciones son geométricas, sin refracción atmosférica.
- [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/), Ernie Wright, NASA/GSFC, Arizona State University y MIT. La textura de SpaceTime con color LROC y alturas LOLA se reduce a 512 × 256 para el visor. Las normales usan el canal de altura. La fase depende del ángulo de iluminación solar.

## Reproducción

Para volver a generar los datos desde una copia de SpaceTime, ejecuta `node scripts/pack-sky.mjs ../spacetime/app/src/main/assets`. La versión web descarga solo el bloque de efemérides que necesita. El archivo autónomo lleva todos los bloques.

Ejecuta `npm test` para validar las órbitas, el movimiento y los colores. Para repetir las capturas en Chromium con Playwright para Python, ejecuta `npm run standalone` y luego `python tests/sky.py`. El guion admite la variable `CHROMIUM_PATH` y guarda las capturas en `outputs/sky`. Usa el terreno local, sin descargar teselas externas.
