# Relieve, hielo y orillas

Las capturas comparan [la versión anterior](https://github.com/osorio-ctrl/hopping-dungeon/commit/1b202043fe42282fbaf86d4c0494e3fb97e4ec8b) con la mezcla de color actual. En los Alpes se distinguen mejor las laderas que antes quedaban bajo grandes rectángulos verdes y violetas. La arena de la costa italiana conserva textura hasta la zona húmeda. En el fiordo se mantiene el desnivel real de la malla y se distingue la roca junto a la espuma.

| Lugar y distancia al personaje | Antes | Ahora |
| --- | --- | --- |
| Alpes · 124,8 km <br>44,9034° N, 6,5976° E | ![Celdas de colores sobre las montañas](media/costas/antes-cordillera.png) | ![Laderas y cumbres resaltadas](media/costas/ahora-cordillera.png) |
| Valle alpino · 8,7 km <br>44,8875° N, 6,5813° E | ![Límite rectangular de roca](media/costas/antes-valle.png) | ![Roca según la pendiente](media/costas/ahora-valle.png) |
| Groenlandia · 64 m <br>71,0494° N, 49,6998° O | ![Terreno verde a 1569 metros](media/costas/antes-hielo.png) | ![Hielo con variaciones de luz y textura](media/costas/ahora-hielo.png) |
| Italia · 138 m <br>41,4867° N, 12,5892° E | ![Franja turquesa lisa](media/costas/antes-italia.png) | ![Arena húmeda y espuma](media/costas/ahora-italia.png) |
| Fiordo de Groenlandia · 125 m <br>70,8345° N, 52,8873° O | ![Pared uniforme](media/costas/antes-fiordo.png) | ![Roca, orilla irregular y espuma](media/costas/ahora-fiordo.png) |

## Qué se comprobó

Las dos compilaciones usaron las mismas coordenadas, distancia y orientación en cada par. Se fijó el tiempo de animación. Las imágenes salen del lienzo WebGL en Chromium con SwiftShader y pantalla táctil emulada de 393 × 852 píxeles CSS. La escala fue 1× en Italia y 2× en las demás vistas. Los encuadres son aproximaciones a las vistas del teléfono. El cliente puede mostrar otra selección de teselas según la red, el tamaño de pantalla y el ángulo de cámara.

Los [resultados por lugar](mallas-costas.json) coinciden en las cinco comparaciones. La prueba ordena las teselas visibles por nivel y coordenadas, concatena sus identificadores, vértices e índices y calcula SHA-256. Se verificaron 89 teselas visibles entre las cinco vistas, con 774 656 triángulos en total por versión. También coincidieron las cotas y la posición de la cámara. El oleaje avanzó durante las pruebas costeras. El cálculo de las alturas, los mapas originales y la escala vertical siguen intactos.

La mezcla de materiales suaviza las fronteras visuales. Los cambios bruscos de altura que ya contiene el modelo siguen formando acantilados, especialmente donde hay pocas muestras de costa. Si faltan mosaicos de elevación, el respaldo global puede producir uniones visibles entre resoluciones.

## Repetir la comparación

Se necesita Node, curl, Python con Playwright y Chromium compatible con WebGL 2. Guarda una compilación autónoma de la versión anterior en `outputs/coast/before.html`. Para obtenerla, ejecuta `npm ci` y `npm run standalone` en una copia del commit anterior y copia su `outputs/Hopping-Dungeon-3D.html`. Desde la versión actual, ejecuta lo siguiente.

```sh
npm ci
npm test
npm run standalone
node scripts/cache-dem.mjs --coasts
node tests/coast-fixtures.mjs outputs/coast/before.html prev
node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html done
python tests/render_compare.py outputs/coast/prev.html prev --coasts --all
python tests/render_compare.py outputs/coast/done.html done --coasts --all
node tests/verify-coasts.mjs prev done
```

Las teselas Terrarium de Mapzen se descargan a una carpeta temporal para aislar las pruebas de la red. La cobertura ampliada de los Alpes incluye las laderas del fondo. Los paquetes que distribuye el juego se mantienen intactos.
