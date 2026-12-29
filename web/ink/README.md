# Leviatham · SPH e Ink

[Visor privado](https://leviatham-agua-ink.davids-villamedianao.chatgpt.site) · [Código y licencias de Sebastian Lague](LICENSE-Lague.txt) · [Créditos del paisaje](../leviatham/CREDITS.md)

Esta página es un experimento independiente de Hopping Dungeon. Desde la raíz del repositorio ejecuta `python -m http.server 8000 --directory web` y abre [el visor local](http://localhost:8000/leviatham-ink.html).

## Cómo comparar

1. Elige **Lago** y pulsa **Reiniciar**. El primer impulso ocurre a los 1,3 segundos de simulación y se repite cada siete segundos con el lomo horizontal. Puedes desactivarlo en ajustes o aplicar un pulso en la zona seleccionada con **Ola**.
2. Pausa y alterna **Agua** y **Gotas** para inspeccionar las mismas posiciones. Arrastra para orbitar y usa la rueda o dos dedos para acercarte.
3. Cambia de **SPH** a **Ink**. La simulación vuelve a las mismas 5.789 posiciones, con los mismos ajustes de impulso, viento e inclinación inicial. Se mantienen la cámara, la velocidad y la transparencia. La cohesión ajusta la densidad objetivo en SPH y la atracción entre pares en Ink.
4. Selecciona **Ballena** y pulsa **Invertir**. Usa **Giro** para ensayar pendientes parciales. **Volver** recupera la orientación. **Verter** añade una carga y **Reiniciar** recupera el agua inicial.

## Qué se ha portado

**SPH** adapta [Fluid-Sim](https://github.com/SebLague/Fluid-Sim) de Sebastian Lague. Los archivos originales y sus identificadores de contenido constan en [LICENSE-Lague.txt](LICENSE-Lague.txt). Se usan las licencias MIT originales, con las modificaciones siguientes.

- `sph.js` y `gpu.js` traducen de HLSL los cálculos de densidad y densidad cercana, gradientes Spiky de grados dos y tres, las presiones compartidas y la viscosidad Poly6. Cada partícula se predice a 1/120 s. El radio vecinal es de 1,85 separaciones. Normalizamos las distancias tomando 30 m como unidad. Limitamos la presión negativa y calibramos la fuerza para la capa poco profunda del valle. La CPU recorre cada par una vez. En WebGPU dos pasadas calculan densidades y fuerzas por gota. Ambas usan una tabla espacial enlazada y velocidades de entrada separadas de las salidas.
- `sph.js` adapta la emisión de aire atrapado por velocidad relativa y energía y la actualización de partículas blancas. Las salpicaduras tienen resistencia y gravedad. La espuma sigue la velocidad vecinal. Las burbujas tienen flotabilidad. Todas caducan y tienen un límite de 4.200 partículas aparte del agua.
- `fluid.js` comparte gravedad, viento, impulso local y colisión con el terreno en movimiento. La proyección de velocidad entrante de [Fluid-Planet](https://github.com/SebLague/Fluid-Planet) se aplica en el marco de la ballena con normales de la cuadrícula de alturas. La escena conserva la gravedad vertical fija.
- `render.js` y `software.js` reconstruyen la profundidad frontal y adaptan el filtrado bilateral horizontal y vertical de Fluid-Sim. El gradiente dirige el brillo y la refracción. Las pequeñas ondulaciones añadidas a la luz son decorativas. La cresta, el desplazamiento y la caída proceden de las posiciones simuladas.

**Ink** conserva las fuerzas de contacto y cohesión por parejas de Tinta Viva y la superficie por espesor. Ambos motores avanzan en pasos de 1/60 s. Los contornos de agua del paisaje sirven para distribuir las gotas iniciales.

## Límites y verificación

El indicador SPH · GPU se activa solo cuando WebGPU reproduce un paso de control de 384 partículas dentro de la tolerancia. La integración, los contactos y la espuma se ejecutan en CPU. El dibujo usa WebGL 2 o un rasterizador JavaScript. La gravedad acelerada de 530 m/s² y la malla de alturas de 16 m son aproximaciones. Se omiten aletas, vientre, árboles y tableros de puentes. La separación de 30 m puede dejar huecos cuando la capa se estira. La comparación es a escala reducida y el límite de agua es de 16.000 partículas.

**En el lomo** incluye los contactos de los últimos 0,23 s. **En vuelo** enumera las gotas sin contacto reciente y **Caídas** las que salieron de la escena. **Espuma** incluye todas las partículas blancas, excluidas del balance de agua.

Ejecuta `node --test tests/leviatham-ink.test.mjs` con Node 24 para comprobar el balance, ambos giros, la caída, el retorno en seco, la presión, la viscosidad y el impulso común.

La malla adaptada de Londres TQ3280 procede de [AccuCities](https://accucities.com/product/tq3280-free-3d-london-samples/) y conserva la licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
