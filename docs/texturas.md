# Textura del suelo a dos escalas

La proyección anterior comprimía la textura hasta formar líneas paralelas en algunas regiones del globo. Ahora las variaciones del suelo, la nieve y el pasto se calculan en tres dimensiones. Las matas se proyectan desde tres ejes con un peso que depende de la orientación del terreno. Al alejar la cámara se filtran los detalles demasiado pequeños para el área que cubre cada píxel. El posprocesado pixel art se mantiene.

| Vista | [Antes](https://github.com/osorio-ctrl/hopping-dungeon/commit/3d31317e09b77b52266f3bc7853e32f90e171203) | Después |
| --- | --- | --- |
| Llanura a 272 m · 1×<br>27,5558° S, 65,4153° O | ![Franjas sobre la hierba](media/texturas/antes-llanura.png) | ![Suelo con variación irregular](media/texturas/despues-llanura.png) |
| Meseta a 692,1 km · 2×<br>38,5976° N, 91,4714° E | ![Líneas diagonales sobre la nieve](media/texturas/antes-meseta.png) | ![Nieve y roca sin bandas diagonales](media/texturas/despues-meseta.png) |

## Cómo se comprobó

Las imágenes provienen del juego en Chromium con WebGL 2 y una pantalla móvil emulada de 393 × 852. Los ángulos son aproximados respecto a las capturas del teléfono. En cada par se fijaron la cámara, el reloj y los datos de elevación. Coincidieron los vértices e índices de las mallas base, la cota, la posición de la cámara y los conteos de pasto. Se compararon 478 720 triángulos en la llanura y 121 856 en la meseta. El código de unión de bordes sigue intacto.

La [prueba de textura](../tests/verify-stripes.mjs) mide cuánto se alinean los cambios de luminosidad en dos zonas fijas. Una puntuación cercana a 1 indica una dirección dominante. En el primer fotograma pasó de 0,635 a 0,131 en la llanura y de 0,539 a 0,235 en la meseta. El ensayo también exige que siga habiendo contraste y repite la medición en un segundo fotograma. La puntuación incluye los rasgos naturales del terreno y solo describe esas zonas.

## Reproducir

Se necesitan Node, curl, Python con Playwright y Chromium con WebGL 2. Guarda la compilación autónoma del commit anterior en `outputs/stripes/before.html`. Los mosaicos de prueba se descargan fuera de los paquetes del juego.

```sh
npm ci
npm test
npm run standalone
node scripts/cache-dem.mjs --stripes
node tests/coast-fixtures.mjs outputs/stripes/before.html ref --stripes
node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html after --stripes
python tests/render_compare.py outputs/stripes/ref.html ref --stripes --all
python tests/render_compare.py outputs/stripes/after.html after --stripes --all
node tests/verify-stripes.mjs ref after
```
