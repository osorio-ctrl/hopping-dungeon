# Ciudadanos del Leviathan

Abre **DEV → Bestiarios → Ciudadanos** o la página `ciudadanos.html` en el sitio compilado. Busca por nombre, oficio o código de parcela. Selecciona un día y toca una actividad. Arrastra para orbitar, pellizca o usa la rueda para acercarte. **Girar** mueve al ciudadano y **Rostro** acerca la cámara.

![Ocho ciudadanos renderizados con el shader del bestiario](../../docs/media/ciudadanos.png)

## Ejemplos del atlas V7

- Eva Mora Robles vive en V0034. A las 10 del lunes trabaja en V0008 y a las 10 del domingo está en la iglesia V0052.
- En V0030 el panadero trabaja en el obrador. En V0031 la sala de custodia aloja al preso.
- A las 15:20 del lunes hay clientes en V0082. A las 19:50 las familias se reúnen en casa.

## Modificar la generación

Desde la raíz, ejecuta `python3 tools/citizens/compile.py` después de editar los archivos Python. El compilador usa la biblioteca estándar y convierte el subconjunto de operaciones numéricas, diccionarios, listas y control de flujo usado aquí en un módulo ES. Mantén el resultado versionado para el juego y sus workers. Verifica con `python3 tools/citizens/compile.py --check`, `node --test tests/citizens.test.mjs tests/errant.test.mjs` y `npm run build`.

- `town.py` crea el censo en orden de parcela y resuelve relaciones, roles, horas locales y destinos. Las identidades se reproducen para la misma versión del atlas. Reordenar el atlas puede cambiarlas.
- `wardrobe.py` define la paleta, las secciones de ropa y los volúmenes extra sobre la cuadrícula 1/40. Las piezas se generan en memoria. Se reutiliza la biblioteca original de la Errante, sin crear modelos externos.
- `motion.py` resuelve gestos, pasos locales y cambios de dirección. El adaptador del juego aplica los resultados al esqueleto original, las expresiones, el seguimiento de la mirada y la simulación de mangas, capa, mechones y trenzas.
- `web/citizens` contiene la integración JavaScript con el motor, el worker y las vistas WebGL 2 y Cesium. El visor dispone de un modo por software con proporciones y postura de sueño simplificadas.

## Alcance de la simulación

El censo completo vive en memoria. Los personajes se materializan cerca de la cámara, hasta seis en escritorio o tres con puntero táctil. El horario determina la parcela y la planta activas. Los pasos locales consultan las colisiones del juego. Los viajes entre edificios y los cambios de habitación se resuelven por horario, sin calcular una ruta completa puerta a puerta. Las acciones de aseo, comida y conversación usan gestos. No consumen inventario ni activan los objetos de la casa. Las alas, las astas y las colas acompañan al hueso al que están unidas.
