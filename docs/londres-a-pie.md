# Londres a pie · visor provisional

Abre `/londres.html` desde el sitio compilado. Para verlo sin red, desde la raíz del proyecto ejecuta `node scripts/london-offline.mjs` y abre el archivo HTML de la carpeta de salida. El visor tiene su propia escena y no sustituye a TQ3280 en la partida.

## Escala y suelo

El visor utiliza la relación entre el centro del iris y la altura máxima del Errante exportado. Normaliza la altura a 1,70 m, con ojos a 1,236 m por las proporciones estilizadas. El juego principal conserva su escala. El eje de la avenida de 360 m recorre x = 5600 a 5960, z = 110 en la ballena en reposo. Los barrios comerciales adyacentes siguen las franjas a ambos lados. Las aproximaciones escalonadas y los cimientos se generan por parcela. Se conserva la cota alta de cada terraza. La ciudad es una interpretación compacta, con interiores originales y direcciones ficticias.

Al cambiar el relieve o el personaje, regenera el muestreo con `node scripts/london-survey.mjs`. La vista completa reutiliza el cuerpo de la ballena y un muestreo a 120 m. No se reproduce el balanceo del animal en este visor.

## Recorrido y materiales

- El selector superior permite visitar los monumentos, la librería, los teatros, la ribera seca, la vista aérea o la ballena completa.
- WASD mueve al visitante. Arrastra para mirar o usa las flechas. Mayús acelera y Espacio salta o sube a un obstáculo bajo. V cambia entre vuelo y paseo. Q y E controlan la altura en vuelo. N alterna la iluminación.
- La geometría define volúmenes, puertas, cornisas, huecos de escalera, mobiliario, farolas y relieves. El muestreo de colisión usa las cajas sólidas cercanas y deja libres los adornos menores.
- El ladrillo, la piedra labrada, la veta de madera, el asfalto, las esferas de reloj y los rótulos son texturas fijas con mipmaps. Las cuatro caras del reloj muestran una hora ilustrativa.
- No hay balanceo de cámara, desenfoque de movimiento ni cambios de campo visual al correr. El autobús y la noria están detenidos para inspeccionar su escala.
- Las pruebas de trayecto se ejecutan con `node --test tests/london-walk.test.mjs`.

En el juego normal, la aproximación a pie activa el apoyo al estar dentro de 12 m de la superficie. En vuelo con Giyerno mantén C al acercarte a menos de 32 m. El transporte queda ligado al sistema de coordenadas de la espalda. El océano global deja de inundar el personaje y el agua local exterior se mide en la cuenca de la propia ballena.
