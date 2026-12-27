# Hopping Dungeon · Combate elemental

Integración para JavaScript y Canvas 2D. La sala jugable usa una instancia compartida de combate para ambos magos, las superficies y los objetos. Se puede sustituir su mapa o usar la simulación sin interfaz.

[Descripción general y controles](../README.md)

![Impacto de hielo y reacción en la sala](../docs/media/hielo.png)

## Compilar

Desde esta carpeta, con Python 3.9 o superior, ejecuta

```sh
python build.py /ruta/a/UltimateWizard.apk
python build.py /ruta/a/UltimateWizard.apk --verify
node test.cjs
```

Se requiere la versión del APK que coincide con `inputs.json`. El empaquetador lee exclusivamente las entradas especificadas y comprueba sus huellas antes de copiarlas. No instala el APK ni inicia Android. El repositorio público contiene el adaptador, la sala, el importador y las pruebas. Los archivos originales del APK y las salidas generadas se mantienen locales.

- Abre `dist/Dungeon-Elemental.html` en un navegador que admita DecompressionStream con deflate-raw. Es autónomo, sin servidor ni solicitudes de red.
- Incluye `dist/combat.js` con una etiqueta script para usar la API en otro cliente web.
- `dist/original/` conserva los 15 scripts originales y el atlas original. La verificación compara sus bytes con las entradas del APK y con las partes insertadas en las dos salidas. La fuente de verdad sigue siendo el APK.

## Jugar

Empiezas en entrenamiento con Vendaval y Meteoro preparados. Pulsa Lanzar para fijar al rival o toca la sala para apuntar. Mantén pulsado para canalizar un chorro o Rayo de sol. Usa Mover arrastrando el dedo, o WASD, espacio y Mayús. Iniciar duelo activa la IA y el consumo normal de maná. Reiniciar limpia la sala.

Selecciona dos símbolos diferentes seguidos, o elige una receta en el grimorio. En modo Dibujar, traza un símbolo por gesto sobre la sala. Usa Lanzar para disparar mientras esa opción esté activa. Soltar vacía la mano. Recargar vuelve a preparar la última selección. Las defensas instantáneas actúan al completarse. Forma controla la evolución de la combinación y Magia el nivel de las habilidades individuales. El ejemplo permite probar todas las formas sin completar una campaña. Los nombres y las descripciones de las recetas conservan el portugués del APK.

## Conectar otro mapa

```js
const D = globalThis.DungeonCombat;
const room = await D.fromTiles([
  '#############',
  '#..P.....P..#',
  '#...........#',
  '#...........#',
  '#~~.......~~#',
  '#...........#',
  '#...........#',
  '#...........#',
  '#############'
], {seed: 27, onEvents(events) { /* leer los eventos de este paso */ }});
room.attach(canvas,208,143);
const player = room.addActor({x:64,y:70,team:0,level:2});
room.addActor({x:64,y:42,team:1,bot:true});
room.setForm(player,6,8,3);
room.glyph(6);
room.glyph(8);
let tick = 0;
let previous = performance.now();
function frame(now) {
  const old = room.sim.t;
  room.advance((now-previous)/1000, () => [{aimY:-1,fire:tick++===3}]);
  previous = now;
  if (room.sim.t!==old) room.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

Cada fila representa baldosas de 16 × 13 píxeles con margen superior de 24 píxeles. Para convertir el centro de una baldosa a celdas usa `x=(col+0.5)*16/1.625` e `y=(24+(fila+0.5)*13)/1.625`. Usa # para muros, . para suelo, ~ para agua, P para pilares, c para cajas, b para barriles, J para jarras y e para pólvora. El tema de piedra del APK dibuja el agua muy oscura.

Para un motor con mapa propio, construye `new D.Room({width,height,solid,water,seed})`. Las máscaras son Uint8Array de width × height celdas, en orden por filas. Consume `room.actors`, `room.sim` y los eventos desde tu renderizador. No llames a attach en este modo. Usa una sola sala por espacio físico y una sola fuente de tiempo.

- `room.glyph(id, actorIndex)` encola un símbolo del 0 al 15. `D.recognize(points)` devuelve el símbolo del trazo o −1. Para combinar importa el orden de entrada a pesar de que la clave de receta sea simétrica.
- `room.tick(inputs)` avanza 1/30 s. Cada entrada admite dx, dy, aimX, aimY, fire, hold, drawing y dodge. Los vectores de mira son relativos al personaje. El índice coincide con el orden de alta. La ausencia de entrada permite que la IA actúe.
- `room.ground.sample(x,y)` consulta quemadura, humedad, grietas, ceniza, charco, lava, hielo y barro. La tierra en suspensión está en `room.sim.f.q[3]` y el polvo sobre un cuerpo en `actor.poeira`. El original no almacena otra capa de polvo sedimentado.
- Guarda `room.ground.snapshot()` por identificador de sala y aplica `room.ground.restore(datos)` al reentrar en el mismo mapa. Conserva quemadura, humedad y grietas. Los estados temporales evolucionan en la simulación activa. No es una partida guardada completa.

## Pruebas y límites

`node test.cjs` comprueba las 120 parejas en tres formas y 45 pasos posteriores por lanzamiento, 16 trazos ideales, ventana temporal, reacciones, contacto de sustancias y memoria del terreno. El ensayo de lanzamientos no cubre toda la duración de todas las habilidades.

Para comparar el dibujo usa Node 24 con @napi-rs/canvas y ejecuta `node parity.cjs` tras verificar el APK. Se comparan los bytes RGBA de 64 fotogramas por ataque en cinco secuencias reproducibles. La referencia ejecuta directamente los scripts originales en un contexto separado. Se comprueban además el resumen de estado del motor y la cantidad de partículas. No representa una medición de Android.

El código nuevo gestiona entrada, selección de habilidades, empaquetado, consulta de terreno, pruebas y la sala de ejemplo. El combate, partículas, dibujo de símbolos, sprites, superficies, mapa y efectos se procesan con los módulos originales. El ejemplo no incluye la historia, música, guardado de campaña ni el menú del juego de origen.

La prueba opcional `node controls.cjs` usa la misma dependencia y simula botones, puntería, un trazo y el inicio de un duelo con un DOM mínimo.
