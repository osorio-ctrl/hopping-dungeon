# Fauna y hongos

En el menú, abre **Fauna cercana** y selecciona un individuo para observarlo con la cámara libre. Pulsa F para volver a la maga.

El mundo mantiene hasta 25 celdas próximas de unos 168 metros de lado. El registro de individuos se guarda en IndexedDB en el navegador. Si el almacenamiento está deshabilitado, el registro dura la sesión. El sistema conserva las celdas vacías para evitar reponer animales muertos al volver a entrar.

El hábitat, la región, la época y el grupo influyen en la presencia y el comportamiento. Los desplazamientos, la alimentación, la depredación y el cortejo se simulan en las celdas activas. Las rutas migratorias y la reproducción son aproximaciones para el juego. La edad y la descomposición se actualizan al regresar.

## Catálogo de animales

El mundo y el [bestiario marino](fauna-marina.md) comparten las 49 fichas de `web/fauna/species.js`. Para inspeccionarlas abre **Bucear → Bestiario → Fauna marina → Catálogo**. Las miniaturas se dibujan a partir de las mismas mallas articuladas del mapa. Cada animal tiene dos niveles de detalle.

Al cargar una celda se retiran los animales antiguos y sus objetivos de caza obsoletos. Los individuos conservados mantienen su identidad. Los lagos y el interior terrestre quedan sin animales hasta disponer de modelos propios. Las morsas pueden salir a la costa ártica. Los pingüinos adultos alternan tierra y agua, los polluelos permanecen en la colonia y el cocotero adulto vive en tierra. La tabla del bestiario distingue las profundidades de fondo y de nado, y señala los modelos con varias paletas. Leviatham se mantiene como jefe con su propio visor.

Al incorporar otra especie, añade su geometría al generador de cubos, registra su hábitat y conducta y comprueba los dos niveles de detalle en el mapa y en el visor. Ejecuta `node --test tests/fauna.test.mjs tests/population.test.mjs tests/marine*.test.mjs tests/littoral.test.mjs` para verificar la correspondencia del catálogo con los archivos.

## Vegetación y hongos

Se conservan tres modelos de entorno de Mint con licencia CC0. Son el [champiñón](https://mint.gg/free-3d-models/brown-mushroom), la [seta de ostra](https://mint.gg/free-3d-models/oyster-mushroom) y las [algas](https://mint.gg/free-3d-models/seaweed). Están fuera del catálogo de animales.
