# Hopping Dungeon · Mundo explorable

Elige un punto de la Tierra y baja a explorarlo con un pequeño mago. Cruza el bosque a pie, recoge cristales dorados y llega al océano para continuar en bote. Al volver al globo verás dónde terminó el viaje.

![El mago en la costa brasileña, junto al bosque y la playa](docs/media/costa.png)

[Cómo jugar](#cómo-jugar) · [Construir el HTML sin conexión](#versión-portátil) · [Geografía y materiales](web/README.md) · [Rama de combate elemental](https://github.com/osorio-ctrl/hopping-dungeon/tree/feature/elemental-combat)

## Abrir el juego

Usa Node.js 22 o posterior y un navegador con WebGL 2. Los datos y las texturas están incluidos. Para jugar basta con clonar la rama principal e iniciar el servidor.

```sh
git clone --branch main https://github.com/osorio-ctrl/hopping-dungeon.git
cd hopping-dungeon
npm start
```

Abre [127.0.0.1:4173](http://127.0.0.1:4173/). Si ya tienes un servidor HTTP, también puedes servir la carpeta `web/` directamente.

## Cómo jugar

1. Pulsa **Explorar aquí** para comenzar en la costa de Brasil. También puedes tocar otro punto del globo o del mapa para entrar directamente allí.
2. Camina hacia los cristales para recogerlos. Prueba a ir hacia el sur desde el inicio. Al llegar al agua, el mago sube al bote automáticamente.
3. Pulsa **Volver al globo** para situarte en la posición alcanzada. Abre **?** para saltar a otra región y explorarla.

| Globo y punto de llegada | Mapa del mundo |
| --- | --- |
| ![Sudamérica y la ubicación inicial](docs/media/globo.png) | ![Mapa mundial con relieve y aguas](docs/media/atlas.png) |
| **Navegación desde la playa** | **Exploración del Sáhara** |
| ![Mago sobre una barca entre cristales](docs/media/navegacion.png) | ![Arena, cactus y cristales](docs/media/sahara.png) |

Las capturas muestran el juego en Chromium. [Vista vertical en pantalla móvil emulada](docs/media/movil.png).

| Acción | Ratón o pantalla táctil | Teclado |
| --- | --- | --- |
| Girar o desplazar el mapa | Arrastrar | Flechas |
| Acercar o alejar | Rueda, pellizco o + y − | + y − |
| Explorar el centro | Explorar aquí | Enter |
| Caminar y navegar | Tocar un destino o arrastrar | WASD o flechas, Mayús para correr |
| Regresar al globo | Volver al globo | Esc |
| Cambiar proyección, nubes o píxel | Botones superiores | M, N, P |
| Mostrar ayuda o destinos | ? | ? |
| Restaurar la vista inicial | Flecha circular | R |

## Versión portátil

Ejecuta `npm run standalone`. Copia `outputs/Hopping-Dungeon.html` a tu dispositivo y ábrelo con un navegador que admita WebGL 2. Incluye la Tierra y la exploración local en un solo archivo. La versión portátil no necesita servidor ni conexión.

## Alcance

La rama `main` contiene el mundo explorable. El [prototipo de combate elemental](https://github.com/osorio-ctrl/hopping-dungeon/blob/feature/elemental-combat/elemental/README.md) se mantiene en su propia rama. Esta versión se centra en el recorrido y la recolección. Los cristales recogidos duran una sesión. La vegetación y las rocas son decorativas y se pueden atravesar.

El atlas usa 6.480.000 celdas geográficas. El terreno jugable divide cada celda en 16 baldosas y dibuja únicamente la zona visible. La posición de los continentes, el relieve y las aguas se basan en datos geográficos. La escala de los personajes, la vegetación, las nubes y los cristales es artística.

## Verificación

```sh
npm ci
npm test
```

Las pruebas cubren las texturas, las coordenadas, los polos, el antimeridiano, los puntos de llegada, el relieve y el paso de tierra a agua. Consulta la [guía del mundo](web/README.md) para regenerar los mapas.
