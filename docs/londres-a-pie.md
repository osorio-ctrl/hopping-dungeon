# Londres modular

Para reutilizar edificios y mobiliario importa **`web/london/infinite.js`**. Este módulo se ejecuta bajo demanda. No inicializa una escena ni se conecta a la ballena. No necesita Cesium, un DOM, un modelo de terreno ni datos de vegetación o agua. El juego sigue usando su ciudad original.

## Generar un barrio

```js
import {createLondon} from './web/london/infinite.js';

const london = createLondon({seed: 'Londres'});
const [i, j] = london.sectorAt(42, -3);
const plano = london.plan(i, j);    // Metadatos sin construir la geometría
const barrio = london.chunk(i, j);
const suelo = barrio.sample(42 - plano.x, -3 - plano.z, 0.12);
console.log(barrio.stats, barrio.addresses, suelo);
```

Cada sector mide 128 × 144 m. Su origen es `(plan.x, 0, plan.z)`. Las coordenadas locales abarcan X de 0 a 128 y Z de −72 a 72, excluyendo el extremo superior. Coloca el conjunto una sola vez en ese origen. El eje Y apunta hacia arriba. Las distancias están normalizadas para un Errante de 1,70 m.

- `batches` es un Map. Cada `batch.data` agrupa cajas de diez números en el orden `x, y, z, ancho, alto, fondo, RGB24, material, yaw, pitch`. Los ángulos están en radianes. Consulta el material en `barrio.tiles` del mismo sector. El material 7 indica vidrio. El navegador reutiliza los lienzos del atlas y Node entrega descriptores para los rótulos.
- `addresses` contiene una clave estable por parcela, nombre (`label`), lado (`s`), altura (`y`) y plantas (`L`, incluida la baja). La entrada está en `(x, y, lane + s * 6.07)`. Hay 3,42 m entre plantas. Guarda la persistencia por `key` y planta.
- `sample(xLocal, zLocal, pies)` devuelve `height` y `ceiling` de los objetos. En un hueco devuelve `-Infinity` e `Infinity`. Combina estas medidas con la colisión del entorno anfitrión. La función no rellena el espacio libre.
- Los sectores (0, 0) y (1, 0) reservan Westminster, Big Ben, London Eye y St Paul’s. Usa `landmarks: false` para omitirlos. Las demás direcciones varían tiendas, viviendas, mobiliario, plazas, fuentes secas y balcones con la semilla.

## Conectar un mapa existente

Pasa estas opciones a `createLondon` cuando ya conozcas el emplazamiento. Usa funciones estables para regenerar siempre el mismo barrio.

- `heightAt(x,z)` devuelve la cota de referencia de la vía en metros globales. Por defecto es cero. Se interpola entre cruces y se mantienen nivelados los conjuntos monumentales. Las aceras quedan 12 cm por encima. Las escaleras de plaza consultan la cota en la salida. El anfitrión debe seleccionar cotas transitables y comprobar las pendientes pronunciadas.
- `allow({kind,x,z,w,d})` recibe el centro mundial y el tamaño de cada parcela. Devuelve `false` para reservarla sin construir. Los tipos son `house`, `square`, `westminster`, `eye` y `cathedral`. Este filtro deja intactas las vías y su mobiliario.
- `bridgeAt(x,z)` decide si el paso transversal lleva puente en el punto medio. Ambos sectores consultan la misma coordenada y cada uno genera su mitad. Si falta la función, la semilla distribuye puentes secos. Usa `bridgeAt: () => false` para mantener solo pasarelas o `paving: false` para omitir vías y puentes cuando el mapa ya los tenga.

## Carga progresiva

```js
let activos = [];
const cargados = new Map();
function actualizar(x, z) {
  const paso = london.windowAround(x, z, 1, activos);
  for (const {key} of paso.remove) cargados.delete(key);
  for (const {i, j, key} of paso.add) cargados.set(key, london.chunk(i, j));
  activos = paso.active;
}
```

Con radio 1 se mantienen nueve sectores. `add` empieza por el más cercano. El ejemplo gestiona solo datos en CPU. Al integrarlo, distribuye la construcción entre fotogramas y libera los recursos gráficos de `remove`. El generador no guarda los sectores anteriores ni recorre el mapa completo. Para verificar la integración ejecuta `node --test tests/london-infinite.test.mjs`.

## Visor provisional independiente

Abre `/londres.html` desde el sitio compilado. Para verlo sin red, desde la raíz del proyecto ejecuta `node scripts/london-offline.mjs` y abre el archivo HTML de la carpeta de salida. El visor tiene su propia escena y no sustituye a TQ3280 en la partida.

### Escala y suelo

El visor utiliza la relación entre el centro del iris y la altura máxima del Errante exportado. Normaliza la altura a 1,70 m, con ojos a 1,236 m por las proporciones estilizadas. El juego principal conserva su escala. El eje de la avenida de 360 m recorre x = 5600 a 5960, z = 110 en la ballena en reposo. Los barrios comerciales adyacentes siguen las franjas a ambos lados. Las aproximaciones escalonadas y los cimientos se generan por parcela. Se conserva la cota alta de cada terraza. La ciudad es una interpretación compacta, con interiores originales y direcciones ficticias.

Al cambiar el relieve o el personaje, regenera el muestreo con `node scripts/london-survey.mjs`. La vista completa reutiliza el cuerpo de la ballena y un muestreo a 120 m. No se reproduce el balanceo del animal en este visor.

### Recorrido y materiales

- El selector superior permite visitar los monumentos, la librería, los teatros, la ribera seca, la vista aérea o la ballena completa.
- WASD mueve al visitante. Arrastra para mirar o usa las flechas. Mayús acelera y Espacio salta o sube a un obstáculo bajo. V cambia entre vuelo y paseo. Q y E controlan la altura en vuelo. N alterna la iluminación.
- La geometría define volúmenes, puertas, cornisas, huecos de escalera, mobiliario, farolas y relieves. El muestreo de colisión usa las cajas sólidas cercanas y deja libres los adornos menores.
- El ladrillo, la piedra labrada, la veta de madera, el asfalto, las esferas de reloj y los rótulos son texturas fijas con mipmaps. Las cuatro caras del reloj muestran una hora ilustrativa.
- No hay balanceo de cámara, desenfoque de movimiento ni cambios de campo visual al correr. El autobús y la noria están detenidos para inspeccionar su escala.
- Las pruebas de trayecto se ejecutan con `node --test tests/london-walk.test.mjs`.

En el juego normal, la aproximación a pie activa el apoyo al estar dentro de 12 m de la superficie. En vuelo con Giyerno mantén C al acercarte a menos de 32 m. El transporte queda ligado al sistema de coordenadas de la espalda. El océano global deja de inundar el personaje y el agua local exterior se mide en la cuenca de la propia ballena.
