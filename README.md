# Hopping Dungeon · Tierra 3D

Elige un punto del planeta y acerca la cámara hasta ver a la maga corriendo por la ladera. Recoge cristales a pie, nada en el mar o aléjate hasta ver la Tierra completa. La cámara sigue las coordenadas del personaje sobre una única superficie 3D con el relieve de TerraGenesis y texturas pixel art.

![Relieve de Montenvers con el mago en la cresta](docs/media/montenvers.png)

| Desde la órbita | A 24 metros del mago |
| --- | --- |
| ![Globo terrestre visto desde el espacio](docs/media/orbita.png) | ![Mago en la ladera de Montenvers](docs/media/mago.png) |

![Oleaje y espuma de AnyWater en el Caribe](docs/media/caribe.png)

En Montenvers, camina por la ladera para ver cómo el viento y el personaje mueven las plantas. Para probar el oleaje pulsa **? → Caribe**. El control de tamaño de píxel afecta a toda la imagen.

Capturas de Chromium de la versión anterior a los controles de pasto y giro. También puedes ver el [globo](docs/media/mobile-orbita.png) y la [ladera](docs/media/mobile-mago.png) en pantalla móvil emulada, junto con el [oleaje del Caribe](docs/media/mobile-caribe.png).

[Texturas del pasto y de la nieve antes y después](docs/texturas.md)

[Comparación de las uniones del terreno en los Alpes](docs/uniones.md)

[Relieve y costas en cinco lugares, antes y después](docs/costas.md)

[Comparación de rendimiento y capturas antes y después](docs/renderizado.md) · [Mediciones por fotograma](docs/mediciones.json)

## Probar las animaciones en esta rama

Pulsa **Maga 3D** en el mapa para abrir el personaje a pantalla completa. Elige una de las doce acciones, arrastra para girar y usa la rueda o dos dedos para acercar la cámara. **Huesos** superpone el esqueleto. La barra de tiempo pausa el clip al arrastrar. Los botones **−1 f** y **+1 f** avanzan en pasos de 1/24 s.

**Volver al mapa** conserva la ubicación y la última acción elegida. El selector junto a **Maga 3D** también permite reproducir un clip sobre el terreno. Con **Auto**, la maga alterna entre reposo, carrera y natación según el movimiento y la altura. Las otras acciones son demostraciones visuales en bucle. No modifican las colisiones, el daño ni la elevación del personaje en la simulación.

| Movimiento | Combate y magia | Otras poses |
| --- | --- | --- |
| Correr | Atacar | Reposo |
| Saltar | Cargar | Sentarse |
| Volar | Hechizo | Esquivar |
| Nadar | Escudo | Caer |

Tras iniciar el servidor puedes abrir [solo la maga](http://127.0.0.1:4173/maga.html) o [ver el hechizo en el terreno](http://127.0.0.1:4173/?action=Spell&range=16&block=1). Para usar solo el visor sin conexión, ejecuta `npm run mage` y abre `outputs/Hopping-Dungeon-Maga.html`. Para incluir la Tierra, usa `npm run standalone`.

El [modelo GLB](web/mage/maga.glb) incluye el esqueleto, los efectos y las acciones. Consulta [cómo editarlo en Blender y regenerarlo](web/README.md#maga-de-rubí).

## Abrir el juego

Usa Node.js 22 o posterior y un navegador con WebGL 2. Desde la terminal ejecuta

```sh
git clone --branch feature/maga-3d https://github.com/osorio-ctrl/hopping-dungeon.git
cd hopping-dungeon
npm ci
npm start
```

Abre [el juego](http://127.0.0.1:4173/). El visor abre en **Pradera**, a 24 m de la maga en los Alpes franceses. Activa **Giro** para observar el horizonte y alterna **Pasto** para comparar la vegetación con el suelo. Pulsa **Órbita** para alejarte y **Maga** para volver a bajar. Puedes detener o invertir el zoom con la barra en cualquier momento. Prueba a inclinar la cámara a media altura para ver la profundidad del valle.

## Cómo jugar

| Acción | Controles |
| --- | --- |
| Acercar y alejar | Rueda, pellizco, barra inferior o + y − |
| Desplazarte | Arrastra el terreno o usa WASD. Mayús acelera el movimiento |
| Elegir un punto | De lejos, toca el planeta para centrarlo. A menos de 450 m, toca el suelo para caminar |
| Probar la vegetación | **Pasto** muestra u oculta las plantas y la cobertura lejana. **Giro** rota la cámara hasta que vuelvas a pulsarlo o gires a mano |
| Girar e inclinar | Arrastra con dos dedos o con el botón derecho. También sirven Q/E y las flechas |
| Recoger cristales | Pasa a menos de 3,5 m. El contador se conserva durante la sesión |
| Nadar | En Auto, la maga nada al llegar al agua |
| Ajustar la imagen | Cambia el tamaño del píxel entre 1× y 4× o pulsa la nube para alternar las nubes orbitales |
| Destinos y ayuda | Pulsa ? para volver a Pradera o ir a Montenvers, Aconcagua, Río, el Caribe, el Himalaya o la Antártida. H oculta los controles |

## Versión portátil y sitio estático

- `npm run standalone` genera `outputs/Hopping-Dungeon-3D.html`. Abre el archivo en un navegador con WebGL 2. Incluye Cesium, los mapas globales y el detalle local de tres zonas.
- `npm run build` genera el sitio en `outputs/site/`. Sirve esa carpeta por HTTP, con sus recursos de Cesium incluidos.
- `npm test` verifica los datos y el cálculo del terreno. La [guía técnica](web/README.md) explica cómo repetir la prueba visual de ida y vuelta.

## Cobertura y límites

El relieve usa elevaciones geográficas a escala vertical 1:1. El motor conserva las mallas visibles mientras prepara las siguientes. El detalle se refina en segundo plano y puede variar con el dispositivo y la conexión. El primer arranque requiere leer los recursos incluidos.

Toda la Tierra está disponible sin conexión. Montenvers, Aconcagua y Río de Janeiro tienen mosaicos adicionales incluidos. En otras zonas, el juego solicita los datos de mayor resolución a medida que avanzas. Si faltan datos utiliza el atlas ETOPO. La [guía de geografía y materiales](web/README.md) detalla la resolución y las fuentes.

A menos de 500 m se muestra el modelo animado de la maga. A distancias mayores o si el modelo no carga se conserva el sprite original. Las rocas y plantas son decorativas. El [prototipo de combate elemental](https://github.com/osorio-ctrl/hopping-dungeon/tree/feature/elemental-combat) se mantiene en su propia rama.

## Vegetación y agua

La hierba usa el atlas de [Beyond the Last Dawn](https://github.com/osorio-ctrl/Beyond-the-Last-Dawn/tree/0067c0a14864329d796e4768dce9ed3605f24105/src/vegetation), con su distribución y animación adaptadas para Cesium. Grass assets by Dylearn, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El juego extrae y empaqueta las siluetas al cargar. [Licencia](web/grass/LICENSE.txt).

[API y shaders de AnyWater](https://github.com/apekshik/anywater/tree/071bc0677d5ba1b7ea256d70b07f2433492bf678/web) de Apekshik Panigrahi, con código de Ultra Water y Dave Hoskins. [Licencia MIT](web/anywater/LICENSE.txt) y [avisos de terceros](web/anywater/ultra-water.txt). La simulación de olas necesita WebGL 2 y soporte de texturas renderizables de punto flotante. En dispositivos sin esa extensión se ve el material de agua en reposo.

Consulta la [verificación del relieve](web/README.md#verificación-del-relieve) para conocer las zonas comparadas y repetir el ensayo.
