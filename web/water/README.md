# Agua en Hopping Dungeon

El juego usa la misma familia de núcleos de la prueba de Leviatham. La adaptación de Fluid-Sim de Sebastian Lague y las referencias del prototipo están en [LICENSE-Lague.txt](LICENSE-Lague.txt). Las magnitudes del juego se expresan en metros, segundos y metros cúbicos.

## Escalas de simulación

- **Chorros, esferas, salpicaduras y vertidos de Leviatham.** SPH tridimensional con búsqueda espacial, densidad Spiky, presión de corto alcance y viscosidad Poly6. Las fuerzas por pareja tienen en cuenta el volumen de cada partícula. El sistema de juego aplica después gravedad, colisiones y depósitos.
- **Mar y lagos cercanos.** Una capa de 65 × 65 partículas a 40 Hz se desplaza por ventanas de 32 m. La presión del agua inferior se aproxima mediante una fuerza restauradora. Se reconstruyen 129 × 129 muestras para el material. El viento y la costa aportan energía. El océano lejano conserva el oleaje analítico para que el coste no crezca con el horizonte.
- **Costa, charcas, ríos, estanques y estela de Leviatham.** Híbrido de columnas de agua y transporte conservativo. Se predicen los centros de las columnas según su velocidad, se estima la presión hidrostática con los núcleos SPH y se amortiguan diferencias de velocidad. Se redistribuye el volumen sobre la malla original respetando el lecho, las presas y el hielo. No hay partículas 3D a todas las profundidades.

## Superficie visible

La simulación local y su dibujo pueden ejecutarse sin cargar Cesium. El juego sigue usando Cesium para el globo, la selección de teselas, la cámara, el lecho y la composición de la escena. Hay tres interfaces.

- **Física**. `simulateWater` en `simulation.js` recibe consultas de terreno, lagos, orilla y escorrentía. Cada llamada a `tick(state, height, milliseconds, eyeDepth)` actualiza `output`. Las alturas de flotación incluyen el mismo espectro de ocho olas que el dibujo. Las partículas y la espuma se transfieren solo cuando cambia `revision`.
- **WebGL 2**. `createSea(gl, mobile)` en `renderer.js` dibuja una malla continua en metros, con ejes este, norte y arriba. El anfitrión entrega el color previo, la profundidad, la textura de partículas y las matrices locales. El destino debe contener la imagen iluminada y ser distinto de las texturas de entrada. La refracción consulta el fondo visible y rechaza objetos en primer plano. Los reflejos usan la imagen en pantalla y el cielo donde faltan muestras. El detalle y las cáusticas son procedurales.
- **Integración**. `live.js` adapta la cámara y las texturas de Cesium 1.127. La capa de agua del globo se recorta dentro de la zona local de 60 m (46 m en móvil). El material planetario resuelve el horizonte, las vistas elevadas y la transición de arranque. El paso local se suspende al bucear. El integrador depende del enlace de texturas WebGL de Cesium, por lo que hay que probarlo al actualizar esa biblioteca.

`cascade.js` selecciona la malla de Surface Nets, el aerosol y el método alternativo cuando el Worker se retrasa. La ejecución de los pases del juego está en `leviatham/inkSurface.js` y la vista independiente de la ballena tiene su propio adaptador WebGL.

`contact.js` calcula cruces y velocidad con muestras sucesivas. Las estelas locales complementan el desplazamiento a gran escala de la ballena. El presupuesto de `budget.js` adapta el detalle del arrecife, la fauna y las nubes al tiempo de fotograma. El objetivo de 120 FPS equivale a 8,33 ms por fotograma. El resultado depende del equipo y de la escena.

## Inmersión

La altura del ojo se contrasta con la superficie local. Una banda de 4 cm estabiliza la transición. Al sumergirse, el pase de iluminación calcula la ventana de Snell y la absorción según la distancia. Se retira la cara superior del agua. Al sumergirse se detienen las transferencias de la textura de superficie. La capa SPH local se suspende a 1,8 m y se reactiva al ascender a 1,35 m. El oleaje analítico sigue avanzando durante el buceo. Las burbujas y las corrientes locales siguen activas. Un impulso a 8 m o más deja de agitar la superficie.

El tinte, la distorsión y los rayos de sol y luna están en `divePass.js` y `underwater.js`. Se pueden apagar con `?inmersion=0`. Las burbujas de `aeration.js` y `galleryAir.js` se apagan con `?burbujas=0`. Para apagar ambos efectos sin cambiar la física añade `?inmersion=0&burbujas=0`. Si ya hay parámetros, utiliza `&` en lugar del signo de interrogación. Los visores independientes leen estos parámetros al abrirse.

## Verificación

Desde la raíz, con las dependencias del proyecto instaladas, ejecutar `node --test tests/*.test.mjs`. Para revisar el buceo en un navegador con WebGL 2, abrir `/?lon=-38.6&lat=-3.5&range=9&buceo=1` y luego `/?lon=-70&lat=16&range=9&buceo=1`. Subir con espacio y bajar con C. Comprobar la vista hacia arriba, la costa, la salida del agua y los hechizos sumergidos. Con `debug=1`, `window.hopping.water.info` muestra la capacidad de partículas de superficie y las actualizaciones de la textura.
