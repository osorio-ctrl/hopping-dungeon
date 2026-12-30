[![Jugar a Hopping Dungeon](docs/media/jugar.svg)](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/)

[**Abrir el juego**](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/) · Requiere WebGL 2 y acceso al sitio.

# Hopping Dungeon · Tierra 3D

Elige un punto del planeta y acerca la cámara hasta ver al Errante corriendo por la ladera. Nada en lagos y mares o aléjate hasta ver la Tierra completa. Abre el menú con **Esc** en ordenador o **☰** en celular. Allí encontrarás los controles de cámara, los destinos, la hora, el clima y los créditos de Cesium.

## Bestiarios · Fauna marina y aves

[Visor 3D](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/mar.html) · [Morsa](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/mar.html?animal=walrus) · [Narval](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/mar.html?animal=narwhal)

Abre **☰ → Bestiarios → Bestiario · Aves** o **Bestiario · Fauna marina**. El [visor de aves](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/mar.html?grupo=aves) incluye 107 fichas. En **Catálogo** filtra por familia o por **Con variantes**. Pulsa el nombre del plumaje para cambiar de paleta. Pulsa **Pausar** y después **Avanzar un fotograma** para revisar el movimiento. Pulsa **Boca** para acercarte a la estructura oral y repite la pulsación para recuperar el encuadre. Arrastra para girar, pellizca para acercarte y usa **Errante** para comparar tamaños. **Huesos** muestra la armadura de control. Pulsa **Color** para recorrer las paletas de los 37 modelos con variantes. Elige **Tierra** con la morsa o un pingüino adulto y vuelve al agua con **Nado**. En el mapa la orilla determina su marcha automáticamente.

| Especie | Medida de referencia del modelo |
|---|---:|
| Ballena azul | 25 m |
| Orca | 6,3 m |
| Cachalote | 15 m |
| Delfín mular | 2,8 m |
| Narval | 4,6 m más unos 1,95 m de colmillo |
| Morsa | 3,2 m |
| Manatí | 3,1 m |
| Tiburón ballena | 8,1 m |
| Tiburón blanco | 4,7 m |
| Tiburón martillo | 3,2 m |
| Mantarraya gigante | 5,4 m de envergadura |
| Estrella de mar | 29 cm de diámetro |
| Ortiga de mar | 1,1 m con tentáculos |
| Sepia común | 45 cm |
| Calamar de aleta larga | 53 cm |
| Pulpo común | 1,1 m |
| Atún de aleta amarilla | 1,54 m |
| Dragón de mar foliado | 34 cm |
| Caballito de mar | 16 cm de alto |
| Pez payaso | 8 cm |

Las 132 fichas restantes incluyen siete cangrejos, trece babosas marinas, la tortuga verde, la serpiente marina, cuatro especies de pingüinos y un polluelo, el rape de aletas en abanico, el sifonóforo gigante, el calamar vampiro y 102 aves con alas articuladas. En el bestiario usa **Tierra** para plegar las alas y **Flotar** para ver remar a las acuáticas. El control **Ritmo** en cero permite observar la postura en reposo. Consulta la [tabla de medidas, paletas y profundidades](docs/fauna-marina.md#distribución-y-tamaños-del-catálogo). Las miniaturas tienen encuadres independientes.

![Modelos del litoral y de aguas profundas](docs/media/litoral.png)

En el mapa las orcas pueden converger sobre una misma presa, los tiburones blancos eligen objetivos independientes y las morsas descansan en colonias costeras. La medusa arrastra 24 filamentos, la sepia y el calamar lanzan dos tentáculos de captura y el pulpo flexiona ocho brazos. Consulta [anatomía, comportamiento y fuentes por especie](docs/fauna-marina.md).

Se eligieron ejemplares representativos. La referencia humana mide 1,697 m. La Tierra conserva las variaciones individuales y el crecimiento. Las especies se distribuyen por hábitat y profundidad. Los modelos tienen dos niveles de detalle y pesos explícitos por vértice. La columna, la cabeza, la mandíbula y las aletas se animan con osciladores y resortes controlados por velocidad, cabeceo y giro. El salto terrestre se resuelve con gravedad y apoyo sobre el terreno.

Con las dependencias instaladas, `node tools/marine/build.mjs` regenera los diez modelos HDW2 y los diez HDW3. Las 132 mallas restantes se construyen al cargarlas mediante `web/fauna/voxel.js`. El comando `node tools/marine/export.mjs` escribe los GLB con armadura en `outputs/Marine` y `node scripts/marine.mjs` genera el visor autónomo. Los GLB llevan la pose de reposo. El módulo de movimiento se distribuye aparte. Consulta [la guía de integración](tools/marine/LEEME.md).

## Leviatham · La ballena fantasma

[**Seguir a Leviatham en vivo**](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?leviatham=1) o abre **☰ → Leviatham → Seguir en vivo**. Mueve la cámara para soltar el seguimiento. Pulsa **F** o **Errante** para regresar al personaje.

Leviatham completa una vuelta en unas **7 h 30 min reales**. Conserva la ruta Antártida, Caribe, Londres y Hawái, con regreso por el Pacífico. El reloj UTC mantiene la misma posición al reabrir el juego. En el mapa usa las velocidades del bestiario a 1×, con 1.160 m/s en vuelo, 660 m/s en inmersión, 2.470 m/s durante el salto y 4.200 m/s en viaje espacial. Durante el recorrido se ladea, gira en ambas direcciones, se pone boca arriba y alterna saltos y ascensos orbitales. Es una ruta fantástica que reúne zonas de distintas [poblaciones de jorobadas](https://www.fisheries.noaa.gov/species/humpback-whale).

Los ojos siguen al Errante desde lejos. Con la cámara libre o en el bestiario miran al observador. En [Ojo espectral](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=-2) arrastra la cámara para ver cómo se mueve la pupila.

En 54 zonas de mar abierto se sumerge hasta 2,5 km. En 27 de ellas toma impulso bajo la superficie, [salta fuera del mar](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?leviatham=1&maniobra=WaterBreach), gira y vuelve a sumergirse. En **Leviatham → Ver maniobra** la cámara adelanta la vista al siguiente tramo elegido. **Seguir en vivo** restablece el reloj compartido. En el bestiario pulsa **Océano** y después **Salto marino** para ejecutar el salto desde el agua.

Al atravesar una nube abre un surco, desplaza vapor hacia los bordes y modifica la sombra. La estela se reconstruye con los últimos 140 segundos de trayectoria y se disipa gradualmente.

[Explorar la ballena y Londres](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html) o abre **☰ → Leviatham → Bestiario**. El visor muestra la maqueta 3D del primer jefe y su nivel dorsal. Puedes volver a la partida con la flecha. Requiere WebGL 2.

- Arrastra para orbitar. Usa la rueda, el pellizco o **+ / −** para acercarte. Elige un barrio en **Cuerpo completo** o desliza de la cabeza a la cola. En Londres, desplaza el foco con dos dedos, botón derecho o WASD. **H** oculta los controles.
- **Izquierda** y **Derecha** gobiernan la cabeza. **De lado** y **Invertir** inclinan el lomo. **Salto** enlaza inmersión, ascenso invertido y recuperación según la altura. **Cumbres** y **Espacio** buscan 3,6 y 83,5 km. **Libre** devuelve el control al vuelo automático.
- La columna mide 14,4 km. Sus 72 tramos de 200 m siguen la trayectoria y transmiten la inclinación con retraso. La piel se deforma por vértice. El relieve y las mallas urbanas siguen la misma columna. El visor usa una escala de tiempo acelerada y un paisaje de referencia. En el mapa puedes observar su migración. Las colisiones con el jefe, la destrucción del relieve y el recorrido jugable por las calles quedan pendientes.
- El lomo tiene unos 30,6 km² en planta. El Támesis conecta el manantial con el lago de los Ecos a través de cuatro puentes. Elige **Londres · AccuCities**, **The Shard** o **Támesis y lago** en el selector de vistas.
- La geometría urbana procede de [AccuCities TQ3280](https://accucities.com/product/tq3280-free-3d-london-samples/). La [adaptación](web/leviatham/CREDITS.md) cubre la muestra original de 1 km² ampliada 2,6 veces y se comparte bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Londres en cubos** conserva el trazado de la muestra y estiliza sus edificios por alturas. Visita el [puente de fantasía](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=3), el [paseo con tiendas](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=13), los [escaparates](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=14), el [reloj](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=15), el [autobús](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=16) y la [torre en espiral](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=17). Pulsa **H** para ocultar los controles. En la vista urbana puedes desplazarte arrastrando con el botón derecho o con **Mayús**.
- [**Tráfico en London Bridge**](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=26). Hasta 224 vehículos circulan por la izquierda en ocho recorridos de doble sentido trazados sobre las calles de la muestra. Frenan en las colas, respetan los semáforos y se empujan según su masa en los choques entre vehículos. El mapa y el bestiario comparten la misma simulación.
- Desde el selector puedes seguir el compacto, la berlina, el todoterreno, el deportivo, el autobús de dos pisos, el patrullero, la furgoneta, el camión de bomberos o el recolector. Las proporciones se estimaron a partir de las fotos, tomando como referencia los 1,70 m del Errante y el factor de escala común de 2,15.
- Prueba una [inmersión siguiendo al autobús](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=16&dive=1) o pulsa **Invertir** y después **Libre**. Cada vehículo pierde contacto según la inclinación y la altura de su tramo de calle. Los que tocan el océano flotan a la deriva. Los que se desprenden se retiran al cabo de 9 a 17 segundos y entran otros cuando hay espacio en una vía seca y estable.
- El visor usa los árboles de la Tierra en los parques y la banda de ondas cortas de AnyWater en equipos compatibles. Sin soporte para renderizar en texturas flotantes utiliza la iluminación y el oleaje de viento compartidos.

### Piel, agua y jardines

- **Traslúcida** cambia la visibilidad del manto, las aletas pectorales y la cola. Los ojos quedan visibles. **Órganos** retira la mitad próxima del esqueleto para ver las vísceras. **Esqueleto** aísla los huesos. Las vistas rápidas admiten enlaces como `leviatham.html?view=-4` (tórax), `?view=-5` (abdomen), `?view=8` (cascada), `?view=10` (fuente) y `?view=11` (orilla del lago).
- La anatomía es una interpretación de fantasía a partir de [una necropsia de jorobada](https://www.mdpi.com/2076-2615/12/4/527) y del [corte de ballena gris de Oregon State](https://mmi.prod.oregonstate.edu/sites/agsci.oregonstate.edu/files/great_whales_6-30-08_3.pdf#page=102). La escala de las vísceras y el ritmo de animación se ajustaron para verlos desde el exterior.
- Visita la [Pradera alpina](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=12), el [Bosque de luto](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=6) y el [Lago de los ecos](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=5). Las cumbres, las orillas y los jardines son mallas continuas. El valle procede del modelo de Blender y comparte con la Tierra los modelos botánicos y el atlas de hojas. Las plantas se apoyan en los triángulos del terreno y acompañan el giro de la ballena.
- El [Támesis](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/leviatham.html?view=3), el lago y la fuente comparten los cálculos de iluminación y reflejos de AnyWater con la Tierra. En el bestiario, pulsa **Océano** para iniciar una inmersión y ver la salida. Usa 4× para recorrer el ciclo o 0.25× para observar la entrada. También puedes abrir `leviatham.html?dive=1`. En el mapa la fuente dorsal genera agua continuamente mientras está fuera del mar. El caudal repone el lecho cuando se vacía y la bomba recircula el agua al llenarse el lago.
- Cada tramo del cuerpo desplaza agua en función de la variación de su sección sumergida. La velocidad de entrada determina la energía disponible para las salpicaduras. El cauce, el lago y la fuente intercambian agua con el mar al quedar cubiertos. Al emerger, el desnivel y la inclinación determinan por dónde rebosan. El agua que cabe en las depresiones puede permanecer en el lomo.
- En Blender 4.3 usa la previsualización de materiales o el render para ver la transparencia. La colección **05 / Agua y bruma** contiene los emisores editables.

El mapa, el bestiario y el exportador de Blender leen las mismas mallas comprimidas de `web/leviatham/`. Para regenerarlas a partir de la escena fuente v4, ejecuta `blender -b Leviatham-v4-Londres.blend --python-exit-code 1 -P tools/leviatham/chart.py` y después `node tools/leviatham/pack.mjs`. La exportación de juego usa mallas simplificadas.

Para generar el visor autónomo ejecuta `node scripts/leviatham.mjs`. También se incluye en `npm run standalone`. Para crear la escena editable desde la raíz del proyecto, ejecuta `node tools/leviatham/model.mjs` y después `blender -b --factory-startup -P tools/leviatham/blender.py`. El resultado es `outputs/Leviatham.blend`. La armadura incluye controles de onda, viraje y balanceo. El seguimiento dinámico y la navegación se calculan en JavaScript.

La versión predeterminada recupera el relieve de [TerraGenesis anterior a las formaciones añadidas](https://github.com/osorio-ctrl/hopping-dungeon/tree/backup/terreno-antes-de-rocas-ad48da6). Conserva las piedras 3D, sus colisiones y las modificaciones locales de magia. Puedes comparar con [terreno Genshin](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/&terreno=genshin).

Al alejarte más de 120 m, mueve el mapa con WASD o arrastrando. El Errante se queda en su posición. Vuelve a ella con **Inicio** o **Errante**. Para trasladarla al punto que estás mirando, elige **Viajar al centro del mapa**.

La sombra principal sigue al Sol o la Luna. Tres proyecciones más tenues completan la iluminación. Los árboles proyectan las máscaras de sus hojas sobre el suelo y los arbustos dejan la cara y la ropa del Errante sin esa proyección. El agua y el viento mágicos actúan en las celdas cercanas. El cielo sigue el pronóstico regional.

El juego amplía al triple el radio de detalle cercano con niveles de detalle progresivos y menor densidad a distancia. Los equipos con 16 unidades de textura usan una variante del océano con desplazamiento de la banda larga y las cuatro bandas de normales.

[Comparar el relieve de los Alpes](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/relieve.html) permite deslizar la separación entre las capturas y abrir cada encuadre en 3D. La pared fracturada solo se activa con `?paredes=1`.

Con el terreno Genshin, en **Guía → Caldera, Crestas, Desfiladero o Pedregal** puedes recorrer los nuevos macizos y acercarte a las piedras sueltas. [Comparación con el terreno anterior y generador en Python](docs/rocas.md).

Inspecciona los modelos en [Follaje 3D](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/follaje.html). Puedes cambiar la iluminación, el viento y el nivel de detalle. [Controles, distancias y pruebas de luz](docs/follaje.md).

Abre **Guía → Amazonia** para recorrer la selva, **Guía → Dosel** para verla desde arriba y **Guía → Herbario** para consultar la ecorregión, la cobertura vegetal y la fauna característica. En el [herbario ilustrado](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/herbario.html) puedes girar los 70 árboles y las 70 plantas. [Catálogo, capturas y datos de origen](docs/flora.md).

| Entre las plantas | Mirando hacia arriba | A 740 m sobre el bosque |
| --- | --- | --- |
| ![Heliconias](docs/media/woods-floor.png) | ![Luz entre las ramas](docs/media/woods-branches.png) | ![Copas agrupadas](docs/media/woods-high.png) |

| Amazonia | Alpes | Sabana |
| --- | --- | --- |
| ![Selva](docs/media/flora-amazon.png) | ![Pradera de altura](docs/media/flora-alps.png) | ![Sabana](docs/media/flora-savanna.png) |

Pulsa el icono de nube y elige **Ocaso** para mirar hacia el Sol. Puedes editar siete zonas de luz por hora, probar diez tipos de nube y observar la Luna o los planetas. [Guía de Cielo y luz con capturas](docs/cielo.md).

![Cielo del Caribe al atardecer](docs/media/cielo-ocaso.png)

Prueba **Guía → Borrasca** para seguir el viento a tres alturas y **Guía → Playa** para observar las olas. En **Guía → Córcega** puedes ver cómo vuelve el agua al mar y en **Guía → Lago Lemán** puedes comparar las ondulaciones del lago. [Ver la secuencia de la resaca](docs/resaca.md). [Cómo funcionan las celdas de aire y agua, con capturas](docs/clima.md). [Comparación de la costa, el zoom y el rendimiento](docs/mareas.md).

![Relieve de Montenvers con el mago en la cresta](docs/media/montenvers.png)

| Desde la órbita | A 24 metros del mago |
| --- | --- |
| ![Globo terrestre visto desde el espacio](docs/media/orbita.png) | ![Mago en la ladera de Montenvers](docs/media/mago.png) |

![Oleaje y espuma de AnyWater en el Caribe](docs/media/caribe.png)

En Montenvers, camina por la ladera para ver cómo el viento y el personaje mueven las plantas. Para probar el oleaje pulsa **Guía → Caribe**. El control de tamaño de píxel afecta a toda la imagen.

Capturas de Chromium de la versión anterior a los controles de pasto y giro. También puedes ver el [globo](docs/media/mobile-orbita.png) y la [ladera](docs/media/mobile-mago.png) en pantalla móvil emulada, junto con el [oleaje del Caribe](docs/media/mobile-caribe.png).

[Texturas del pasto y de la nieve antes y después](docs/texturas.md)

[Comparación de las uniones del terreno en los Alpes](docs/uniones.md)

[Relieve y costas en cinco lugares, antes y después](docs/costas.md)

[Comparación de rendimiento y capturas antes y después](docs/renderizado.md) · [Mediciones por fotograma](docs/mediciones.json)

## Errante

Abre **Errante 3D** en el menú para caminar, correr, saltar, caer, esquivar, sentarte o nadar. El deslizador de viento lateral permite observar el movimiento del poncho, las mangas y las trenzas. Puedes pausar la vista, avanzar por fotogramas y descargar el GLB con las ocho acciones.

En el mapa la zancada depende de la distancia recorrida. Los pies se adaptan al terreno y la postura responde a los giros, al salto y al aterrizaje. La ropa se genera por separado y queda fuera de la cuadrícula de heridas. El esqueleto y algunas poses base proceden de la biblioteca de animación original.

La magia está desactivada. El Errante empieza con las manos libres. Los enlaces antiguos de dibujo, hechizos y carga se abren sin equipar nada. El agua acumulada y los cambios de terreno guardados se conservan.

### Herramientas

Usa **Mayús + rueda** o desliza los iconos sobre los cuernos para recorrer manos libres, espada, arco y flauta. El escudo tiene un botón fijo a la derecha. Durante la selección, el mundo se ralentiza y pierde nitidez. La selección se confirma al dejar de girar la rueda durante 560 ms o al soltar el dedo. El arma activa aparece en dorado y el escudo equipado en turquesa. Los iconos desaparecen después de unos dos segundos. En **Errante 3D** también puedes ver el agarre y el recorrido de las armas con WebGL 2. Los impactos y la cámara al hombro se prueban en el mapa.

| Tecla | Equipo | Cómo se usa |
| --- | --- | --- |
| 1 | Manos libres | Recupera el movimiento normal de los brazos. |
| 2 | Espada | El ratón mueve la hoja sin girar al personaje. Con el escudo equipado, el Errante empuña la espada con una mano. La dirección y la velocidad del gesto cambian la guardia, la torsión y la flexión de las piernas. Acerca el filo a una mata, un tronco o una piedra. Los objetos grandes requieren varios golpes. |
| 3 | Arco | Haz clic para disparar sin cambiar de vista. Mantén el botón o el dedo unos 240 ms para apuntar desde el hombro y caminar más despacio. El personaje conserva el rumbo y la mira sigue la línea de las manos. Suelta para disparar. La tensión cambia la velocidad y el viento desvía la flecha. |
| 4 | Escudo | Equípalo junto con el arma. Mantén el botón derecho para bloquear de frente o mantén pulsado el icono equipado en pantalla táctil. Usa Mayús + botón derecho para girar la cámara. |
| 5 | Flauta | Pulsa en la escena para llamar a Giyerno. Toca fuera de él para cancelar la llamada. Cuando se pose en el antebrazo, tócalo para volar. Tócalo durante el vuelo y elige liberarlo para volver al Errante. |

Giyerno empieza suspendido. Mantén **W/S** para avanzar o retroceder, **Q/E** para bajar o subir y **A/D** para girar. Suelta las teclas para quedar suspendido. Puedes combinar desplazamiento y altura. **Mayús** acelera el avance. Mantén **C** para aterrizar. En tierra, **WASD** mueve a Giyerno respecto a la cámara y **Espacio** permite despegar. Arrastra para mirar alrededor sin cambiar el rumbo de vuelo. La rueda cambia el zoom y **Mayús + rueda** recorre la barra. Selecciona el icono de regreso para volver al Errante. En móvil, usa la palanca y los botones Subir y Bajar, pellizca para ajustar el zoom y desliza los iconos sobre Giyerno para cambiar la selección.

Durante el vuelo recto a velocidad normal, Giyerno comprueba el espacio disponible antes de hacer una maniobra automática. Puedes interrumpirla girando, cambiando de altura, frenando o acelerando. En **Leviatanes → Giyerno · Visor de vuelo** se pueden repetir los cinco modos de vuelo y las seis maniobras, girar la cámara, pausar y reducir la velocidad.

### Combate con la fauna

El aro naranja señala la dirección del ataque más próximo. Cuando cambie a amarillo, pulsa C para esquivar en tierra o Espacio mientras avanzas para impulsarte al nadar. Los bloqueos frontales aparecen en turquesa. Un enemigo que pierde el alcance durante la preparación puede fallar el golpe.

El bestiario permite probar las dos técnicas de cada especie y su variante espectral. La polilla y el conejo gigantes tienen un selector de ataques en su visor de presas. El único ataque de la ballena Leviathan es el Grito de ruptura, disponible en el visor web.

Para la postura se tomaron como referencias la [guía de espada larga del Higgins Armory](https://www.annarborsword.com/PDF/Higgins_Museum_longsword_handout.pdf) y la [guía técnica de arco recurvo de World Archery](https://extranet.worldarchery.sport/documents/index.php/Media/Information_Sheets/003_Guide_to_Recurve_Technique.pdf). Los ángulos y alcances se adaptan a las proporciones del Errante.

<details>
<summary>Archivo del sistema anterior de magia y animación, desactivado en el juego</summary>

## Maga de rubí

El visor usa el personaje animado de `web/mage/maga.glb` sobre el terreno. En pantalla táctil, a 120 m o menos aparecen la palanca y los botones de movimiento. El desplazamiento devuelve el selector a **Auto**. Puedes girar la cámara mientras caminas y saltar sin soltar la palanca. En el agua, mantén **C** o **Bajar** para sumergirte y **Espacio** o **Subir** para ascender. Usa **Mayús** o **Rápido** para acelerar. [Bucear en el arrecife](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?magia=1&hour=14&date=2026-07-03&range=9&block=2&lon=-38.6&lat=-3.5&heading=0&tilt=13&buceo=1). Prueba la [natación en el Caribe](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?lon=-70&lat=16&range=11). Si el modelo aún está cargando, aparece el personaje 2D temporalmente.

Abre **Maga 3D** para girarla, comprobar sus huesos y recorrer las 13 acciones fotograma por fotograma. Prueba [Sacar el bastón](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/maga.html?action=Draw) para ver el gesto completo. Al desplazarse y atacar físicamente, la maga tiene las manos libres. Al lanzar magia, gira el torso, busca el mango detrás del hombro derecho y lleva el bastón al frente. Al terminar lo guarda. El selector del mapa permite repetir una acción sin modificar las físicas del terreno. El visor de detalle también está en `/maga.html` y se puede empaquetar por separado con `npm run mage`.

### Gestos y motion matching

En [Saltar](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/maga.html?action=Jump), selecciona **0.25×** e invierte **Viento lateral** durante el ascenso. Cambia a **Caer** para observar cómo cada tramo conserva su movimiento. El viento, la gravedad y los cambios de velocidad de la maga actúan juntos desde el despegue hasta después del aterrizaje. La pausa conserva la simulación. Mover la barra de tiempo vuelve a calcularla desde el inicio de la acción.

En el mapa se usa la velocidad real de la maga y el viento local. En el visor el salto sigue el desplazamiento de la cadera y la caída aislada simula un descenso de 8 m/s. El GLB descargable deja libres los ocho huesos de las coletas en **Saltar** y **Caer**. La simulación se ejecuta en el visor y el juego.

Abre [Rayo en el visor de magia](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/maga.html?magic=170). Cambia a **Esfera** para ver el báculo suspendido y a **Haz** para observar el agarre a dos manos. Pausa a mitad del lanzamiento y mueve **Dirección** y **Altura**. Puedes girar la cámara, acercarla y activar **Huesos**. En el mapa, equipa una magia, pulsa **Caminar** y abre **Maga 3D** para inspeccionar esa magia y su forma.

El controlador comparte 14 familias de gestos entre las 136 recetas. En cada búsqueda compara la postura y la velocidad de palmas, codos, pies y rubí con 258 muestras de siete clips del GLB a 24 Hz. También contrasta la trayectoria solicitada a dos y cinco fotogramas. El pie del visor indica el gesto, el clip de base y su fotograma. Los brazos se ajustan por cinemática inversa, con un punto de apoyo en la mano derecha, un segundo agarre opcional y un modo de suspensión para liberar ambas manos. Las muñecas giran y cada palma se mueve como una pieza. El modelo carece de huesos individuales en los dedos.

Los gestos se calculan en tiempo real. El botón **Descargar GLB** del visor de acciones genera 13 clips con el movimiento de los brazos y el bastón a 48 muestras por segundo. El modelo fuente conserva las 12 tomas originales para la búsqueda de poses. Los gestos que dependen del objetivo se calculan en el juego. Para añadir una receta, reutiliza su familia o define otra intención en `web/mage/gestures.js`. Las pruebas de agarre, entrada desde carrera y canalización están en `tests/gestures.test.mjs`.

### Escribir y lanzar magia

En ordenador, mantén el botón izquierdo para dibujar cerca de la maga, incluso con Mayús pulsado. En celular, activa **Dibujar** y usa la palanca con el otro pulgar. Traza **∧** para fuego, una **onda** para agua, un **círculo** para aire o **V** para tierra. En **Magia** puedes consultar los 16 trazos. El signo toma el color del elemento y vuela al bastón mientras la maga usa la animación **Cargar**. La magia queda en órbita hasta que la lances, la cambies o la guardes.

- **Combinar**. Dibuja otro símbolo distinto antes de lanzar. Por ejemplo, ∧ seguido de V crea Lava. La combinación usa el nivel que hayas seleccionado en el grimorio.
- **Apuntar**. Con magia en órbita, mantén pulsado unos 130 ms y arrastra. La maga apunta en la dirección que trazas en pantalla, aunque corra en otro sentido. La puntería compensa la inclinación de la vista en los trazos diagonales. Cuanto más lejos arrastres, mayor será el alcance, entre 2 y 40 m. Puedes caminar, correr o nadar mientras apuntas y lanzas. Los escudos y las curaciones personales permanecen centrados en ti.
- **Regular el área**. Usa la rueda mientras mantienes el botón izquierdo o pulsa − y + con otro dedo. El radio va del 50 % al 200 %. El círculo marca la zona prevista. El viento y los obstáculos pueden desviar el proyectil.
- **Lanzar o cancelar**. Suelta para lanzar. El botón derecho o × cancelan antes de la salida del proyectil y conservan el hechizo en órbita. Arrastra con el botón derecho para girar la cámara. Al terminar un símbolo puedes esperar la flecha y arrastrar directamente. Si sueltas sin arrastrar, la magia queda en órbita.
- **Lanzar rápido**. Desliza en línea recta con una magia en órbita. Desliza a la derecha para lanzar hacia la derecha de la pantalla, o hacia abajo para lanzar hacia ti. La cámara y el zoom no modifican el alcance. Con la onda de agua, un deslizamiento lanza una bola y la puntería mantenida prepara un chorro.
- **Explorar**. Gira la cámara con dos dedos o el botón derecho. **Caminar** recupera el control normal y conserva la magia. Puedes mirar hacia arriba desde tercera persona. La cámara se acerca ante paredes y obstáculos y recupera la distancia al despejarse la vista. Los árboles y las plantas conservan su tamaño y muestran en dorado la parte de su silueta que ocultan.
- **Perforar una pared**. Apunta al pie de una ladera empinada hasta que aparezca **Pared**. Lanza Tierra (V o tecla 3) para abrir una galería con suelo, paredes y techo. En una montaña gruesa, vuelve a disparar al fondo para prolongarla. Si hay poca roca encima, la abertura puede quedar a cielo abierto. Fuego (∧ o tecla 1) deja una quemadura localizada a la altura del impacto.

El [reconocedor](web/magic/wizard/symbols.js), el [trazo](web/magic/wizard/trace.js) y el [simulador de fluidos](web/magic/wizard/fluid.js) proceden del APK de Ultimate Wizard facilitado por el autor. Se usan los 16 signos elementales y las 120 fusiones del juego 3D. Los dos signos secretos del duelo 2D quedan fuera de este grimorio.

El [volumen local](web/magic/wizard/volume.js) aplica el cálculo de presión, transporte, vorticidad y reacciones de Ultimate Wizard en 12 capas de 44 × 44 celdas, 30 veces por segundo. Las capas intercambian densidad según el viento vertical, la flotabilidad y la caída de agua y polvo. La ventana sigue las emisiones, con 22 m de lado y 7,8 m de altura. El material fuera de la ventana deja de simularse en estas capas. El terreno, los chorros, la trayectoria y la iluminación conservan sus cálculos 3D. Para probar el reconocimiento, la puntería y las reacciones, ejecuta `node --test tests/wizard.test.mjs`.

### Cuatro proyectiles elementales

Abre **Magia**, toca un elemento de la primera fila, elige la potencia y pulsa **Equipar**. Desliza para apuntar o pulsa **Lanzar** para disparar hacia delante. En teclado, 1–4 equipan el elemento y **R** lo lanza.

| 1 · Fire Ball | 2 · Water Ball | 3 · Earth Ball | 4 · Wind Ball |
| --- | --- | --- | --- |
| ![Bola de fuego](docs/media/fire-ball.png) | ![Agua recogida del mar](docs/media/water-ball.png) | ![Extracción de roca](docs/media/earth-ball.png) | ![Vórtice de viento](docs/media/wind-ball.png) |
| Una chispa prende, deja una estela y enciende suelo seco. | Busca agua líquida en un radio de 13 m. Sin una fuente, la humedad regula el tamaño de la bola. | Deja una cavidad y lanza la roca extraída. Necesita suelo firme. | La rotación y el impulso desvían gotas, polvo y brasas. |

Prueba primero fuego y luego agua contra el mismo punto en [Pradera](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?hour=12). En el [Caribe](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?lon=-70&lat=16&hour=12), observa cómo las gotas salen del mar y la onda se expande tras el impacto.

Los proyectiles avanzan en pasos de 1/60 s. Comprueban contacto con el relieve y las piedras cargadas en cada paso. El terreno conserva la excavación y la malla depositada en tierra. La huella usa los mismos atlas de roca del mundo y la roca pasa por el mismo material y la misma prueba de apoyo de los pies que el pedregal natural.

El emisor y la curva de opacidad adaptan [three-particle-fire de Yomotsu](https://github.com/yomotsu/three-particle-fire/tree/2e3b72ad8731877a8a7456140ddf067edb604db3) a Cesium. La [licencia MIT](web/magic/combustion.js) acompaña al código. El combustible, el enfriamiento, la flotación, el humo y las brasas se calculan en el juego.

La simulación local del aire usa una cuadrícula de 20 × 20 × 14 celdas a 20 Hz con transporte de velocidad y nueve iteraciones de presión. Los remolinos, chorros y pulsos añaden impulso. La bola de agua usa 96 partículas con presión de corto alcance, cohesión y viscosidad. Una fuerza de confinamiento mantiene unida la bola hasta el contacto. La superficie visible se ajusta a la dispersión de las gotas. Son aproximaciones para juego en tiempo real. 
### Agua acumulada, desbordes y estados

1. Abre un cráter con **Meteoro** y mantén **Chorro** apuntando al interior. Repite hasta que el nivel supere el borde más bajo. Las gotas rebotan al chocar con una cara de roca. En un desnivel pronunciado vuelven a caer en vuelo libre.
2. Lanza **Soplo**, **Hielo**, **Llama** o **Desagüe del mundo** sobre el agua acumulada. El viento modifica el flujo, el frío inmoviliza el agua, el calor derrite y evapora y el desagüe retira volumen. La maga puede nadar si hay más de 75 cm de agua líquida.
3. Prueba **Water Ball** junto a la acumulación. La bola usa primero el volumen disponible y puede completar la carga con humedad. Cancelarla antes del lanzamiento devuelve el agua extraída.

El [núcleo hidráulico](web/water/basin.js) transporta volumen entre celdas en función de la altura de la superficie. Lo comparten el terreno, los cauces de Leviatham y su zona de impacto. Las partículas en vuelo se integran a 60 Hz, el agua en tierra a 30 Hz y el agua a escala de la ballena a 12,5 Hz. El renderizado usa espesor, refracción, reflejos y espuma cuando hay soporte para texturas flotantes.

**Alcance.** Es un modelo híbrido de aguas someras y partículas. La ventana de la maga mide 97 × 97 m. Las celdas que salen de ella guardan volumen de agua y hielo, y reanudan el cálculo al regresar. Si hay almacenamiento local disponible, se guardan al salir y cada cinco segundos. Restaurar el terreno las elimina. El océano profundo actúa como reserva abierta. La costa mantiene su malla local y AnyWater calcula el oleaje de fondo. La simulación de Leviatham se actualiza cerca del observador y usa secciones elípticas del casco y una aproximación de los cauces.

Ejecuta `node --test tests/liquid.test.mjs tests/environment.test.mjs tests/leviatham-dorsal.test.mjs` para verificar conservación, desbordamiento, colisiones y la inmersión del modelo.

### Interacciones con el entorno

- Abre **Clima → Viento** y lanza **Remolino**. Compara los dos lados del vórtice y cambia a temperatura. La malla local de 49 × 49 muestras a 5 m alimenta la vegetación, las partículas, el oleaje y la resaca.
- Levanta **Cordillera** y apunta **Chorro** detrás de la cresta. Mantén **Lanzar** para ver el rebote y el suelo mojado. Chorro y Corriente viva emiten de 185 a 295 gotas por segundo. Cada paso de 1/60 s comprueba el recorrido en tramos de hasta 16 cm contra el mapa de alturas y las piedras cargadas. El impulso normal se amortigua y parte del tangencial se conserva. El viento desvía las gotas.
- Prueba **Volcán** y mira desde arriba. La boca, el borde y los surcos usan los atlas de roca del terreno. El perfil se suma o resta en una capa de altura de 1 m compartida por el renderizado, el apoyo y los impactos. La geometría visible depende del detalle de la malla cargada. Los cambios de altura se conservan en el dispositivo. Las películas de agua del trayecto se evaporan y son locales a la sesión.
- Lanza fuego al anochecer cerca del agua. Hasta tres focos cálidos iluminan el suelo, las rocas, las plantas y el agua. Los reflejos, la transmisión y la concentración de luz se aproximan en los materiales. La humedad superficial se seca por separado del agua que llena las excavaciones.

Las pruebas de interacciones se ejecutan con `node --test tests/environment.test.mjs`.

### Magia en el mapa

Pulsa **Magia** o **M**, elige uno o dos símbolos y selecciona una forma. **Equipar** prepara la magia en órbita y activa los trazos. **Lanzar** o **R** apunta hacia delante. Mantén el botón para canalizar Chorro o Rayo de sol hasta cuatro segundos. **Caminar** devuelve el control táctil al desplazamiento. Para desequipar el hechizo y recuperar la barra de zoom en el móvil, abre el grimorio y pulsa **Guardar**. **Impacto y cámara** desactiva el golpe de contraste y la sacudida. Por defecto respeta la preferencia de movimiento reducido.

| Prueba | Resultado |
|---|---|
| Meteoro y después Chorro | Crea un cráter, enciende el suelo y apaga las llamas con agua. |
| Piedra + Temblor III | Eleva tres crestas de roca. Acércate caminando para observar el apoyo de las botas. |
| Vendaval + Meteoro III | Tres columnas de ceniza y fuego aceleran el viento. Abre Clima para ver la lectura local. |
| Chorro + Soplo | Enfría el suelo y deja hielo temporal, incluso en el agua. |
| Cura | Regenera vegetación y suaviza las modificaciones en el punto elegido. |

Los 16 símbolos y las 120 combinaciones de `feature/elemental-combat` tienen una adaptación 3D con tres formas y gestos por familia. Los efectos que en la sala de duelo precisaban adversarios se reinterpretan sobre la maga y el entorno. No se distribuyen el APK, sus recursos ni los scripts de combate. El mapa añade movimiento procedural con dos cadenas de cuatro huesos para las coletas y apoyo de pies sobre la superficie local.

Los últimos 256 cambios de terreno se guardan en el almacenamiento local del navegador cuando está disponible. Se reconstruye una ventana de 256 m alrededor del observador sobre la malla de Cesium. La resolución visual depende del nivel de detalle del terreno. El fuego se propaga con el viento, pierde fuerza con la humedad y deja carbón. El clima se modifica en las celdas de superficie cercanas hasta 100 m y luego vuelve al modelo meteorológico. **Restaurar** limpia los cambios de magia en el dispositivo tras pedir confirmación.

</details>

## Abrir el juego

Usa Node.js 22 o posterior y un navegador con WebGL 2. Desde la terminal ejecuta

```sh
git clone --branch main https://github.com/osorio-ctrl/hopping-dungeon.git
cd hopping-dungeon
npm ci
npm start
```

Abre [el juego](http://127.0.0.1:4173/). El visor abre en **Pradera**, a 11 m del Errante en los Alpes franceses. Activa **Giro** para observar el horizonte y alterna **Pasto** para comparar la vegetación con el suelo. Pulsa **Órbita** para alejarte y **Errante** para volver a bajar. Puedes detener o invertir el zoom con la barra en cualquier momento. Prueba a inclinar la cámara a media altura para ver la profundidad del valle.

## Buceo

En el menú (Esc o el botón del celular), elige **Arrecife** o **Mar profundo** para empezar a nadar junto al fondo. También puedes entrar en el agua desde cualquier costa. [Explorar el fondo del Caribe](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/&lon=-70&lat=16&range=9&tilt=13&heading=0&hour=14&buceo=1).

Con el Errante, mantén **C** para bajar y **Espacio** para subir. Al soltar, flotas hacia la superficie. El indicador muestra los metros bajo el agua.

## Cámara en tercera persona

La cámara sigue al Errante, compara el espacio disponible a ambos lados y ajusta la inclinación y la distancia ante desniveles, vegetación y edificios. Arrastra con el botón derecho o usa Q y E para cambiar de rumbo. Pulsa F para centrar la vista. Usa la rueda o los botones de zoom para pasar del personaje al mapa. Los modos de observación de fauna se conservan por separado.

## Cómo jugar

| Acción | Controles |
| --- | --- |
| Acercar y alejar | Rueda, pellizco, barra del menú o + y − |
| Caminar | Palanca izquierda o WASD. Desde lejos puedes arrastrar el terreno |
| Correr | Pulsa **Correr** para alternar o mantén Mayús |
| Saltar | **Saltar** o Espacio. Puedes dirigir el salto en el aire |
| Esquivar hacia atrás | **Esquivar** o C |
| Elegir un punto | De lejos, toca el planeta para centrar la cámara. En modo Caminar, a 120 m o menos, toca el suelo para caminar |
| Probar la vegetación | **Pasto** muestra u oculta las plantas y la cobertura lejana. **Giro** rota la cámara hasta que vuelvas a pulsarlo o gires a mano |
| Girar e inclinar | Cerca del Errante usa el botón derecho, dos dedos o un dedo en modo Caminar. Desde lejos usa dos dedos o el botón derecho. También sirven Q/E y las flechas |
| Nadar | El Errante nada automáticamente al entrar en un lago o en el mar. Mantén C para bajar o Espacio para subir. En móvil usa **Bajar** o **Subir**. Sobre el hielo camina |
| Consultar el clima | **Clima** muestra viento, temperatura, humedad, presión, nubes, ascenso y turbulencia. Elige superficie, 700 o 300 hPa |
| Ajustar la imagen | Cambia el tamaño del píxel entre 1× y 4× |
| Cielo y luz | Pulsa la nube para controlar el reloj, las nubes, la cámara y el sistema solar |
| Destinos y ayuda | Pulsa ? para volver a Pradera o ir a Montenvers, Aconcagua, Río, el Caribe, el Himalaya o la Antártida. H oculta los controles |

## Versión portátil y sitio estático

- `npm run standalone` genera `outputs/Hopping-Dungeon-3D.html`. Abre el archivo en un navegador con WebGL 2. Incluye Cesium, los mapas globales y el detalle local de tres zonas.
- `npm run build` genera el sitio en `outputs/site/`. Sirve esa carpeta por HTTP, con sus recursos de Cesium incluidos.
- `npm test` verifica los datos y el cálculo del terreno. La [guía técnica](web/README.md) explica cómo repetir la prueba visual de ida y vuelta.

## Cobertura y límites

El relieve usa elevaciones geográficas a escala vertical 1:1. El motor conserva las mallas visibles mientras prepara las siguientes. El detalle se refina en segundo plano y puede variar con el dispositivo y la conexión. El primer arranque requiere leer los recursos incluidos.

Toda la Tierra está disponible sin conexión. Montenvers, Aconcagua y Río de Janeiro tienen mosaicos adicionales incluidos. En otras zonas, el juego solicita los datos de mayor resolución a medida que avanzas. Si faltan datos utiliza el atlas ETOPO. La [guía de geografía y materiales](web/README.md) detalla la resolución y las fuentes.

El Errante es una malla 3D animada. Los árboles y las plantas del herbario son mallas 3D. Las rocas son vóxeles. Al cortar un árbol, el tronco cae y rueda según el terreno. El [prototipo de combate elemental](https://github.com/osorio-ctrl/hopping-dungeon/tree/feature/elemental-combat) se mantiene en su propia rama.

## Vegetación y agua

La hierba usa el atlas de [Beyond the Last Dawn](https://github.com/osorio-ctrl/Beyond-the-Last-Dawn/tree/0067c0a14864329d796e4768dce9ed3605f24105/src/vegetation), con su distribución y animación adaptadas para Cesium. Grass assets by Dylearn, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El juego extrae y empaqueta las siluetas al cargar. [Licencia](web/grass/LICENSE.txt).

[API y shaders de AnyWater](https://github.com/apekshik/anywater/tree/071bc0677d5ba1b7ea256d70b07f2433492bf678/web) de Apekshik Panigrahi, con código de Ultra Water y Dave Hoskins. [Licencia MIT](web/anywater/LICENSE.txt) y [avisos de terceros](web/anywater/ultra-water.txt). La simulación de olas necesita WebGL 2 y soporte de texturas renderizables de punto flotante. En dispositivos sin esa extensión se ve el material de agua en reposo.

Consulta la [verificación del relieve](web/README.md#verificación-del-relieve) para conocer las zonas comparadas y repetir el ensayo.
