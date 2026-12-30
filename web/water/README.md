# Agua en Hopping Dungeon

El juego usa la misma familia de núcleos de la prueba de Leviatham. La adaptación de Fluid-Sim de Sebastian Lague y las referencias del prototipo están en [LICENSE-Lague.txt](LICENSE-Lague.txt). Las magnitudes del juego se expresan en metros, segundos y metros cúbicos.

## Escalas de simulación

- **Chorros, esferas, salpicaduras y vertidos de Leviatham.** SPH tridimensional con búsqueda espacial, densidad Spiky, presión de corto alcance y viscosidad Poly6. Las fuerzas por pareja tienen en cuenta el volumen de cada partícula. El sistema de juego aplica después gravedad, colisiones y depósitos.
- **Mar y lagos cercanos.** Una capa de 65 × 65 partículas a 40 Hz se desplaza por ventanas de 32 m. La presión del agua inferior se aproxima mediante una fuerza restauradora. Se reconstruyen 129 × 129 muestras para el material. El viento y la costa aportan energía. El océano lejano conserva el oleaje analítico para que el coste no crezca con el horizonte.
- **Costa, charcas, ríos, estanques y estela de Leviatham.** Híbrido de columnas de agua y transporte conservativo. Se predicen los centros de las columnas según su velocidad, se estima la presión hidrostática con los núcleos SPH y se amortiguan diferencias de velocidad. Se redistribuye el volumen sobre la malla original respetando el lecho, las presas y el hielo. No hay partículas 3D a todas las profundidades.

## Superficie visible

El mar y los lagos se dibujan en el material del globo. Cada píxel visible de agua aporta el punto de partida del rayo. El shader busca el primer cruce entre cresta y valle con hasta seis pasos y dos refinamientos. La rejilla SPH aporta altura y espuma sin recortar el globo. El oleaje de 5,6, 12 y 84 metros de longitud de onda continúa fuera de la rejilla y se filtra según el tamaño de cada píxel.

El desplazamiento visual por ray marching se atenúa entre 5,2 y 8 km. La iluminación de las olas llega hasta 10 km. El búfer de profundidad conserva la geometría del globo. La transmisión en aguas someras se aproxima con el color del fondo, la distancia a la costa y el ángulo de visión.

La malla continua de Gerstner de `mesh.js` se proyecta a una textura local de desplazamiento y alimenta el mismo material del globo. `coast.js` comparte la óptica con los visores y las cascadas. `isosurface.js` reconstruye con Surface Nets la superficie de los vertidos SPH en un Worker. Se conservan los núcleos de transporte de agua, el relieve y las colisiones. En el globo, si la malla de la cascada se retrasa, se usa temporalmente la reconstrucción en pantalla.

`contact.js` calcula cruces y velocidad con muestras sucesivas. Las estelas locales complementan el desplazamiento a gran escala de la ballena. El presupuesto de `budget.js` adapta el detalle del arrecife, la fauna y las nubes al tiempo de fotograma. El objetivo de 120 FPS equivale a 8,33 ms por fotograma. El resultado depende del equipo y de la escena.

## Inmersión

La altura del ojo se contrasta con la superficie local. Una banda de 4 cm estabiliza la transición. Al sumergirse, el pase de iluminación calcula la ventana de Snell y la absorción según la distancia. Se retira la cara superior del agua. Al sumergirse se detienen las transferencias de la textura de superficie. La capa SPH local se suspende a 1,8 m y se reactiva al ascender a 1,35 m. El oleaje analítico sigue avanzando durante el buceo. Las burbujas y las corrientes locales siguen activas. Un impulso a 8 m o más deja de agitar la superficie.

El tinte, la distorsión y los rayos de sol y luna están en `divePass.js` y `underwater.js`. Se pueden apagar con `?inmersion=0`. Las burbujas de `aeration.js` y `galleryAir.js` se apagan con `?burbujas=0`. Para apagar ambos efectos sin cambiar la física añade `?inmersion=0&burbujas=0`. Si ya hay parámetros, utiliza `&` en lugar del signo de interrogación. Los visores independientes leen estos parámetros al abrirse.

## Verificación

Desde la raíz, con las dependencias del proyecto instaladas, ejecutar `node --test tests/*.test.mjs`. Para revisar el buceo en un navegador con WebGL 2, abrir `/?lon=-38.6&lat=-3.5&range=9&buceo=1` y luego `/?lon=-70&lat=16&range=9&buceo=1`. Subir con espacio y bajar con C. Comprobar la vista hacia arriba, la costa, la salida del agua y los hechizos sumergidos. Con `debug=1`, `window.hopping.water.info` muestra la capacidad de partículas de superficie y las actualizaciones de la textura.
