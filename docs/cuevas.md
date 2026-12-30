# Cuevas de Hopping Dungeon

Esta guía separa la formación geológica observada, las decisiones de esta versión y las ampliaciones posibles. Las entradas del juego son sintéticas. Las coordenadas de visita no indican que exista una cueva real en ese punto.

## Recorrido de prueba

Abre el menú de destinos del visor principal o añade uno de estos parámetros a la URL. El personaje empieza cerca del primer arco, mirando hacia el interior. Avanza con W, sigue las curvas y regresa con S o girando. En el mar usa C para bajar y Espacio para subir. En una sima, el camino de regreso es la rampa de entrada.

| Parámetro | Geometría característica | Ancho nominal de boca | Desarrollo longitudinal de la cuadrícula |
|---|---|---:|---:|
| `?cueva=gruta` | Refugio corto sin lucernario | 4 m | 43 m |
| `?cueva=karst` | Dos ensanchamientos, ramales y ventana de luz | 12 m | 250,5 m |
| `?cueva=barranco` | Grieta ondulante abierta durante los primeros 130 m | 12 a 20 m | 368 m |
| `?cueva=gigante` | Trinchera de acceso amplia, salas y pasos secundarios | 300 m | 1.035 m |
| `?cueva=marina` | Galería sumergida excavada bajo el lecho | 15 m | 165 m |

El desarrollo de la cuadrícula mide la proyección norte-sur e incluye el acceso. La distancia caminada depende de los giros. El arco tiene una altura variable limitada por el relieve. Los 300 m miden el ancho del acceso gigante, no su altura ni la longitud de una sección de techo uniforme.

## Cómo se forman y transforman

### Agua, fracturas y tiempo

En un macizo de caliza, el agua infiltrada incorpora dióxido de carbono, especialmente en el suelo. La disolución del carbonato ensancha juntas, planos entre estratos y discontinuidades. Una fisura que transporta más agua puede ensancharse más rápido y captar caudal de otras fisuras. De ahí la coexistencia de conductos dominantes, afluentes pequeños y rutas abandonadas. El espesor y la continuidad de una capa menos permeable pueden cambiar la llegada de agua a la cavidad.

Un conducto completamente inundado puede disolverse por todas sus paredes y dejar una sección redondeada. Cuando queda aire encima del arroyo, la incisión se concentra cerca del lecho y puede formar un cañón estrecho y alto. Si desciende el nivel del río exterior, antiguos conductos quedan elevados y se desarrolla una red inferior. La superposición de una sección tubular y una incisión estrecha da una sección parecida a una cerradura. Los pozos verticales conectan niveles. Esto explica por qué un pasillo pequeño puede desembocar en una sala enorme y por qué el tamaño de una entrada predice mal el volumen interior.

Fuentes — [National Park Service, formación de Mammoth Cave](https://www.nps.gov/maca/learn/nature/how-mammoth-cave-formed.htm) y [USGS, geología del parque](https://www.usgs.gov/geology-and-ecology-of-national-parks/geology-mammoth-cave-national-park).

### Rocas transportadas, barro y sedimentos

Conviene distinguir tres depósitos. El agua arrastra grava, arena y finos desde sumideros y deja residuos insolubles de la propia roca. La caída del techo deja bloques angulosos, muchas veces cerca de la pared de origen. La precipitación química produce revestimientos y espeleotemas.

La energía y el historial del flujo importan. Las crecidas pueden arrastrar grava y erosionar rellenos anteriores. En una curva o ensanchamiento donde el agua pierde velocidad se acumula arena. El agua remansada deposita limo y arcilla al retirarse y deja capas finas incluso por encima del cauce activo. El barro puede sellar un paso. En la paragénesis, un lecho protegido por sedimento favorece la disolución hacia arriba en un conducto inundado. Esta evolución puede cambiar la sección sin hundir el techo.

En el juego un índice espacial de energía reparte grava, arena y limo. La madurez longitudinal y la energía modulan el espesor en incrementos de 25 cm. Algunas depresiones húmedas de limo tienen una película brillante. Es una apariencia de charco. No almacena volumen ni permite nadar. El cálculo de energía es sintético y no transporta granos durante las crecidas.

Fuentes — [W. B. White, sedimentos de cuevas](https://caves.org/wp-content/uploads/Publications/JCKS/v69/cave-69-01-76.pdf) y [Farrant y Smart, sedimentación y paragénesis](https://www.sciencedirect.com/science/article/pii/S0169555X11002893).

### Goteo y calcita

Al llegar a una cámara con aire, una gota rica en bicarbonato puede perder CO₂ y precipitar calcita. El anillo en torno a la gota puede prolongarse como un tubo hueco. Si el conducto se obstruye, una película exterior contribuye a engrosar la estalactita. El agua que cae puede seguir depositando mineral y levantar una estalagmita más ancha. Ambos extremos pueden unirse en una columna. Una película que corre por una pared crea coladas o cortinas. El crecimiento depende del aporte de agua, la química y la ventilación. No hay una tasa universal por año.

El generador alinea ambas puntas con una misma filtración, reserva corredores libres y crea algunas columnas completas. Las formaciones sumergidas representan restos de un período anterior con aire. Su tamaño se genera al cargar la zona, sin acelerar el crecimiento en tiempo de juego.

Fuente — [NPS, espeleotemas](https://home.nps.gov/subjects/caves/speleothems.htm).

### Derrumbes

La resistencia depende de la geometría de bloques, discontinuidades, estratificación, soporte y propiedades de la roca. La infiltración, la meteorización y el hielo cerca de una boca pueden contribuir al desprendimiento. Las cicatrices, la caída reciente de fragmentos y la evolución de grietas aportan más información que la anchura aislada. Una acumulación puede elevar el piso, cerrar un ramal o terminar abriendo una dolina al exterior.

En el juego la susceptibilidad combina fracturación sintética, relación entre bóveda y cobertura, y humedad. Las ponderaciones 0,58, 0,27 y 0,15 son parámetros de diseño. No dan una probabilidad anual ni sirven para evaluar una cueva real. Un aterrizaje fuerte puede desprender hasta cuatro celdas vulnerables. Se eleva el techo local, caen bloques con una breve animación de rebote, cambia el apoyo y desaparecen las formaciones rotas. El paso central queda protegido. Los cambios se recuerdan durante la sesión. Los fragmentos no son cuerpos rígidos independientes.

Fuentes — [NPS, seguimiento de grietas y desprendimientos](https://www.nps.gov/articles/caves-and-karst-geological-monitoring.htm) y [National Speleological Society, derrubios](https://caves.org/virtualcave/breakdown/).

### Luz, oscuridad y agua

La boca recibe luz directa. Más adentro domina la penumbra y, cuando la geometría bloquea suficientes trayectos, la luz solar se vuelve imperceptible. Un segundo pozo puede iluminar una sala lejana aunque el camino desde la entrada sea oscuro. Cerca de las aberturas varían más la temperatura y humedad. La ventilación también depende de la diferencia de altura y temperatura entre accesos.

En el visor una propagación desde todas las celdas abiertas atenúa la luz según recorrido y altura disponible. Cada cara conserva el color de sus estratos y una variación de humedad. La cámara aporta una luz cálida de corto alcance para que el jugador lea el suelo. En inmersión, la cobertura reduce los haces solares y la claridad azul. Es una aproximación de visibilidad difusa, sin trazado de rayos ni simulación de ventilación.

Es importante distinguir una galería kárstica inundada por un cambio del nivel freático o marino, una cueva litoral labrada por oleaje en una debilidad de la costa y un tubo volcánico abandonado al drenar la lava bajo una costra solidificada. Un agujero azul puede conectar el fondo marino con cavidades profundas. En una poza anquialina el intercambio subterráneo con el mar permite oscilaciones de marea. Cuando el agua dulce flota sobre la salada, la transición de salinidad puede modificar la visibilidad.

Esta versión incorpora galerías completamente sumergidas que consultan la batimetría independiente del fondo. Se conserva la natación y se comprueban suelo y techo. No hay todavía mezcla de salinidades, tubos volcánicos diferenciados, sifones con bolsas de aire ni inundación dinámica de las galerías secas.

Fuentes — [NPS, zonas de luz](https://www.nps.gov/ozar/learn/education/cave-biology.htm), [NOAA, aguas anquialinas](https://oceanservice.noaa.gov/facts/anchialine.html), [NOAA, agujeros azules](https://oceanexplorer.noaa.gov/multimedia/daily-image-media-20201226/), [NPS, cuevas litorales](https://home.nps.gov/subjects/caves/sea-or-littoral-caves.htm) y [NPS, tubos de lava](https://www.nps.gov/subjects/caves/lava-caves-or-tubes.htm).

### Escala de referencia

Hay que medir por separado la luz libre de un arco, la altura de la bóveda, el ancho de sala y la longitud total de una red. En Sơn Đoòng se describen dimensiones de unos 150 m de ancho y 200 m de altura en un gran pasaje de al menos 6,5 km. El levantamiento de Sarawak Chamber permite inscribir en planta un círculo de 325 m de diámetro. Ninguna de esas cifras implica una puerta exterior de 300 m. Esa abertura en Hopping Dungeon es una elección fantástica deliberada. La gruta pequeña admite al Errante de pie. Una boca de gatera requeriría agacharse o reptar y otra cámara.

Fuentes — [Sơn Đoòng](https://www.guinnessworldrecords.com/world-records/66739-largest-cave), [levantamiento de Sarawak Chamber](https://mulucaves.org.uk/articles/measuring-sarawak-chamber) y [UNESCO, Gunung Mulu](https://whc.unesco.org/en/list/1013).

## Qué aporta Minecraft y cómo adaptarlo

La documentación pública de Mojang para la actualización 1.18 describe la convivencia de excavadores tradicionales y cañones con cavidades producidas mediante ruido espacial. Las familias *cheese*, *spaghetti* y *noodle* sirven respectivamente para grandes huecos, corredores sinuosos y pasos más delgados. Una intersección con el exterior crea una entrada. El sistema de acuíferos permite niveles locales de agua independientes del nivel del mar. La instantánea 21w06a describe una etapa experimental. Sus cotas provisionales no son reglas para esta implementación.

| Objetivo | Solución original del visor | Posible extensión |
|---|---|---|
| Grandes vacíos | Dos ensanchamientos suaves por eje, bóveda modulada por la profundidad disponible | Campo de densidad tridimensional para pilares naturales, puentes y salientes |
| Corredores y fisuras | Centro sinuoso, anchura variable y bifurcaciones que vuelven al colector | Ramales secundarios guiados por fracturas y pendientes del drenaje |
| Barrancos | Grieta que cambia de rumbo y ancho, comunica la superficie con el primer arco | Variar el rumbo regional, generar paredes asimétricas, cornisas y puentes parciales |
| Acuíferos | Océano real en la variante marina y humedad superficial en seco | Conectar cámaras por umbrales hidráulicos, guardar masa y resolver el rebose |
| Verticalidad | Un intervalo vacío por columna y superficie independiente | Ordenar varios intervalos verticales y unirlos solo donde se solapan o existe un pozo |

Fuentes — [notas oficiales de Java 1.18](https://feedback.minecraft.net/hc/en-us/articles/4415128577293-Minecraft-Java-Edition-1-18), [instantánea 21w06a](https://www.minecraft.net/en-us/article/minecraft-snapshot-21w06a), [notas de Bedrock 1.18](https://feedback.minecraft.net/hc/en-us/articles/4414284658701-Minecraft-Caves-Cliffs-Part-II-1-18-0-Bedrock) y [descripción comunitaria de los cañones](https://minecraft.wiki/w/Canyon).

### Arquitectura y límites del visor

1. `web/caves/network.js` divide el mundo en regiones y elige candidatos por coordenadas. Comprueba altura o profundidad, descarta pendientes extremas y reserva cinco destinos reproducibles. La variante gigante se reserva al destino especial. La semilla no acredita presencia real de caliza. En la versión actual los ejes principales avanzan hacia el norte.
2. La red solo almacena celdas excavadas. Al unirse dos ramales se comparte el espacio. El límite de desnivel entre vecinos es 0,75 m antes de depósitos por derrumbe. La vía central se mantiene despejada. Se conserva la superficie existente sobre el techo.
3. `web/caves/portal.js` recorta boca y lucernario en la representación del terreno o del lecho. `mesh.js` emite piso, techo, desniveles y paredes expuestas en una malla local. `world.js` sincroniza las consultas de apoyo, percibe impactos y libera los búferes lejanos. Solo hay una red activa a la vez. Cada derrumbe reconstruye la malla de esa red.
4. Para extender a varias plantas, primero se podrían dividir las redes en sectores con un borde de muestras compartidas. Dentro de cada sector, combinar distancias a corredores con un campo 3D para salas, recortar contra el relieve y comprimir cada columna en intervalos vacíos. El mismo conjunto debe alimentar colisión, cámara, sonido y caras visibles. Antes de decorar, recorrer el grafo con la altura y el radio del personaje, validando salidas y puntos de respiración.
5. Para el agua, agrupar intervalos comunicados bajo una misma cota, asignar una reserva de agua a cada cuenca y transferir el exceso solo al alcanzar un umbral. Toda conexión nueva por derrumbe exigiría recalcular la conectividad local. Es una propuesta posterior, sin replicar el código de Minecraft ni llenar de vóxeles todo el planeta.

### Persistencia y comprobación

El visor retira los registros antiguos `hd:elemental:2` y `hopping.water.1` al arrancar. No hay procedencia fiable por impacto en el registro antiguo, de modo que también se reinician las excavaciones previas mezcladas con magia. Las nuevas modificaciones por herramientas y fauna son independientes de las cuevas. Los ejemplos de hechizos conservados para pruebas de regresión viven fuera de la web en `tests/fixtures/elemental`.

Pruebas específicas desde la raíz del repositorio

```sh
node --test tests/caves.test.mjs tests/underground.test.mjs tests/physics.test.mjs
```

Las pruebas recorren el eje de cada red por vecinos, validan el ancho gigante y las mallas, verifican la conservación del agua desplazada y comprueban la eliminación selectiva de datos antiguos. No miden el rendimiento en dispositivos móviles.
