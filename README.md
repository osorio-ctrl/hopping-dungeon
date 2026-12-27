# Hopping Dungeon · Tierra 3D

Elige un punto del planeta y acerca la cámara hasta ver al mago caminando por la ladera. Recoge cristales a pie, navega en bote o aléjate hasta ver la Tierra completa. La cámara sigue las coordenadas del personaje sobre una única superficie 3D con el relieve de TerraGenesis y texturas pixel art.

![Relieve de Montenvers con el mago en la cresta](docs/media/montenvers.png)

| Desde la órbita | A 24 metros del mago |
| --- | --- |
| ![Globo terrestre visto desde el espacio](docs/media/orbita.png) | ![Mago en la ladera de Montenvers](docs/media/mago.png) |

Capturas de Chromium durante un mismo recorrido. También puedes ver el [globo](docs/media/mobile-orbita.png) y la [ladera](docs/media/mobile-mago.png) en pantalla móvil emulada.

## Abrir el juego

Usa Node.js 22 o posterior y un navegador con WebGL 2. Desde la terminal ejecuta

```sh
git clone --branch main https://github.com/osorio-ctrl/hopping-dungeon.git
cd hopping-dungeon
npm ci
npm start
```

Abre [el juego](http://127.0.0.1:4173/). El punto inicial está en los Alpes franceses. Pulsa **Mago** para descender y **Órbita** para alejarte. Puedes detener o invertir el zoom con la barra en cualquier momento. Prueba a inclinar la cámara a media altura para ver la profundidad del valle.

## Cómo jugar

| Acción | Controles |
| --- | --- |
| Acercar y alejar | Rueda, pellizco, barra inferior o + y − |
| Desplazarte | Arrastra el terreno o usa WASD. Mayús acelera el movimiento |
| Elegir un punto | De lejos, toca el planeta para centrarlo. A menos de 450 m, toca el suelo para caminar |
| Girar e inclinar | Arrastra con dos dedos o con el botón derecho. También sirven Q/E y las flechas |
| Recoger cristales | Pasa a menos de 3,5 m. El contador se conserva durante la sesión |
| Navegar | El mago usa el bote automáticamente al llegar al agua |
| Ajustar la imagen | Cambia el tamaño del píxel entre 1× y 4× o pulsa la nube para alternar las nubes orbitales |
| Destinos y ayuda | Pulsa ? para ir a Montenvers, Aconcagua, Río, el Caribe, el Himalaya o la Antártida. H oculta los controles |

## Versión portátil y sitio estático

- `npm run standalone` genera `outputs/Hopping-Dungeon-3D.html`. Abre el archivo en un navegador con WebGL 2. Incluye Cesium, los mapas globales y el detalle local de tres zonas.
- `npm run build` genera el sitio en `outputs/site/`. Sirve esa carpeta por HTTP, con sus recursos de Cesium incluidos.
- `npm test` verifica los datos y el cálculo del terreno. La [guía técnica](web/README.md) explica cómo repetir la prueba visual de ida y vuelta.

## Cobertura y límites

El relieve usa elevaciones geográficas a escala vertical 1:1. El motor conserva las mallas visibles mientras prepara las siguientes. El detalle se refina en segundo plano y puede variar con el dispositivo y la conexión. El primer arranque requiere leer los recursos incluidos.

Toda la Tierra está disponible sin conexión. Montenvers, Aconcagua y Río de Janeiro tienen mosaicos adicionales incluidos. En otras zonas, el juego solicita los datos de mayor resolución a medida que avanzas. Si faltan datos utiliza el atlas ETOPO. La [guía de geografía y materiales](web/README.md) detalla la resolución y las fuentes.

El mago y los objetos son sprites pixel art orientados hacia la cámara y colocados en coordenadas 3D. Las rocas y plantas son decorativas. El [prototipo de combate elemental](https://github.com/osorio-ctrl/hopping-dungeon/tree/feature/elemental-combat) se mantiene en su propia rama.
