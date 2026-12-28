# Uniones del terreno en los Alpes

[Respaldo de Hopping Dungeon antes del cambio](https://github.com/osorio-ctrl/hopping-dungeon/tree/backup/terreno-antes-de-unir-7fd0a57) · [Código de unión](../web/joins.js)

Las capturas muestran 45,9951° N y 7,5452° E, con la cámara a 233 m del mago, inclinación de 23° y escala de píxel 1×. Se usaron las coordenadas y distancia de la captura original. Los dos rumbos permiten inspeccionar la misma ladera desde sentidos opuestos.

| Antes | Después |
| --- | --- |
| ![Franjas entre las celdas, rumbo 215°](media/uniones/antes.png) | ![Uniones corregidas, rumbo 215°](media/uniones/despues.png) |
| ![Franjas en primer plano, rumbo 35°](media/uniones/antes-inverso.png) | ![La misma ladera hacia el valle, rumbo 35°](media/uniones/despues-inverso.png) |

## Qué cambia

- Las teselas cercanas de Cesium comparten un perímetro al dibujarse. En una unión entre dos niveles de detalle, los vértices intermedios del borde fino se alinean sobre el segmento grueso. Las esquinas utilizan una única posición de referencia.
- El relieve procedural también produce franjas en los límites de las celdas de elevación que atraviesan una misma tesela. Las caras afectadas reciben la orientación interpolada de las dos caras intactas contiguas para calcular la luz. Esa corrección conserva las alturas. Se excluyen el agua, el terreno por debajo de 20 m y las teselas con detalle LiDAR regional.
- Las correcciones son visuales. Los mapas, las texturas originales, la rugosidad procedural, los índices y las alturas usadas para caminar siguen intactos. Una diferencia grande entre niveles puede dejar una pequeña discrepancia entre la superficie visual del borde y la altura de colisión. A lo lejos pueden persistir franjas en niveles de menor resolución.

## Verificación

La comparación se hizo en Chromium con WebGL 2 y pantalla móvil emulada de 393 × 852. Se suministraron los mismos 58 mosaicos Terrarium a ambas versiones. En cada par coincidieron la posición de cámara, la cota del mago y el SHA-256 de identificadores, vértices e índices de las mallas base visibles antes de aplicar la corrección gráfica.

| Rumbo | Teselas | Triángulos | SHA-256 de la malla base |
| --- | ---: | ---: | --- |
| 215° | 103 | 896 512 | `23c02c1701e9a67f8a9d85f8395834c63984be06838fb848f7592087e79a2a45` |
| 35° | 101 | 879 104 | `68555b405f1ee5deaa2d22f5daaa4cc8512edf7eb2a412a848e5686b3ace0b9f` |

Para repetir la prueba se necesitan Node, curl, Python con Playwright y Chromium con WebGL 2. Guarda la compilación autónoma de la rama de respaldo en `outputs/seam/before.html`. Los datos de prueba se guardan en `outputs/seam/` y quedan fuera del juego.

```sh
npm ci
npm test
npm run standalone
node scripts/cache-dem.mjs --seams
node tests/coast-fixtures.mjs outputs/seam/before.html ref --seams
node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html current --seams
python tests/render_compare.py outputs/seam/ref.html ref --seams --all
python tests/render_compare.py outputs/seam/current.html current --seams --all
```

La prueba genera PNG y JSON en `outputs/ab/`. Las [pruebas de bordes](../tests/joins.test.mjs) también cubren las esquinas, el antimeridiano y las uniones con relaciones de resolución 2, 4 y 8.

## Volver a la versión anterior

La rama de respaldo apunta al commit `7fd0a57ee495327c67dcc84013114c1be503b3fa`. Para deshacer únicamente esta intervención, revierte el commit de las uniones en Hopping Dungeon y vuelve a publicar el visor. El repositorio original de TerraGenesis permanece independiente.
