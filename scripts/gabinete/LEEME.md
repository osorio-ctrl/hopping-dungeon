# Leviathan V7 · Gabinete de arquitectura

Es un visor de modelos independiente con el Atlas V7 original integrado. Abre Leviathan-Gabinete-V7.html en Chrome o Edge con WebGL 2 y la aceleración gráfica activados. Funciona desde disco. No publica, no escribe partidas y no modifica el mapa del juego.

## Para explorar

- Elige por código, distrito, edificio o producto. Prueba C0004, V0302, V0030, V0019, V0891, V0843 y V0943. En una tienda, Fachada centra la vista y Aislar rótulo abre su escultura. Ir a la tienda regresa al acceso.
- Exterior muestra el volumen completo. Interior permite elegir planta, ambiente y corte de muros relativo al ángulo. Contenido guardado aísla los objetos dentro de otros muebles. El botón solo aparece en plantas con contenido guardado.
- En Interior haz doble clic sobre el mueble o la alfombra para verlo en Objetos a las medidas y el color de esa instancia. La selección usa la caja envolvente. Una superposición puede seleccionar la pieza de delante. El catálogo general usa una muestra por tipo.
- En Objetos puedes filtrar los rótulos y los hitos. El puente y la noria son maquetas independientes. No tienen plantas ni se han instalado en el mapa.
- Arrastra para girar, usa la rueda o el gesto de pinza para ampliar, y el botón derecho o Mayús con arrastre para desplazar. Las flechas recorren la lista. El icono del personaje añade al Errante a escala. Las otras opciones activan giro, noche, viento en tejidos colgantes y cuadrícula.
- En Atlas V7, abre Interiores, busca V0302 y pulsa Intro. El botón Ver V0302 en vóxeles enlaza su interior con el gabinete. El generador libre del atlas no tiene una parcela persistente.
- Exportar OBJ descarga cajas con posiciones en metros y colores por vértice de la vista seleccionada. Incluye el Errante si está activo. Los muros se exportan completos incluso cuando la cámara los corta. Los efectos gráficos y el movimiento no se guardan en OBJ.

## Recompilar

En la carpeta extraída usa Python 3.11 o posterior y Pillow. La versión usada para la compilación es Pillow 13.0.0. Ejecuta estos comandos en orden.

```
python -m pip install Pillow
python compile.py
python audit.py
python pack.py
python pieces.py
```

Los dos últimos pasos producen el visor portátil y el ZIP con piezas de MagicaVoxel. El archivo atlas.html es una copia del Atlas V7. Los datos models.jsonl, types.json y ref.js están incluidos. Para regenerarlos a partir del repositorio original, extract.mjs y scale.mjs esperan las fuentes del juego en ../game/web y se ejecutan con Node. Son opcionales. La prueba verify.cjs usa Playwright con Chrome. No hace falta instalar Node ni Playwright para ver el HTML.

## Organización y escala

La malla del torso del Errante usa 0,8 / 40 × 2,15 = 0,043 m. El personaje ilustrativo conserva las distintas resoluciones del modelo. Los edificios usan rejillas locales orientadas a cada pared con una unidad de 4,3 cm. Los volúmenes contiguos del mismo material se expresan como prismas para evitar una llamada de dibujo por celda. Se ajustan las uniones a la cuadrícula. Las huellas fuente se conservan en metros. Los suelos y las cubiertas se rellenan por filas en scene.js. El visor instancia las piezas de Python según cada inmueble. Los letreros, cornisas y chimeneas pueden sobresalir de la altura o de la parcela de referencia. Estas maquetas necesitan una prueba de gálibos antes de incorporarse a la ciudad.

- vox.py define volúmenes, grupos de celdas, letras y mercancías. house.py contiene carpinterías, toldos, jardineras y detalles de calle. furnish.py contiene muebles y objetos domésticos. wares.py y emblems.py definen productos y esculturas. landmarks.py contiene el puente y la noria.
- compile.py combina las piezas de forma determinista según el código, perímetro, niveles y uso de cada inmueble. catalog.js se vuelve a generar. audit.py valida el catálogo contra la V7 y descarta repeticiones geométricas del exterior sin usar ni rótulo ni color. También compara los volúmenes locales de las esculturas sin colores.
- renderer.js dibuja los materiales pixelados, bordados, luz y corte. El movimiento de las telas es visual, sin simulación de colisiones. ui.js y page.html definen los controles.
- pieces.py convierte los volúmenes de cada pieza en celdas ocupadas, una por una, y guarda archivos VOX 150 con eje Z vertical y paleta estática. Las esculturas del ZIP usan su plantilla base antes de estirarla para ajustarla a la fachada. Para la escala final de un rótulo concreto usa el OBJ desde Aislar rótulo. Los edificios, el puente y la noria se exportan desde el visor.

Las fotografías y dibujos orientan la dirección artística. Los detalles ocultos y la decoración son interpretaciones. Se comparten familias de mobiliario y ornamentación, y algunos signos representan la familia del producto. La especialidad aparece escrita sobre el acceso. Las comprobaciones de geometría no garantizan una diferencia visual grande entre todas las variantes ni sustituyen la inspección artística de cada ambiente.
