# Agua Ink sobre Leviatham

[Visor privado](https://leviatham-agua-ink.davids-villamedianao.chatgpt.site) · [Créditos del paisaje](../leviatham/CREDITS.md)

Este experimento vive en una página independiente. El juego y su sistema de agua permanecen intactos. Para abrirlo desde la raíz del repositorio, ejecuta `python -m http.server 8000 --directory web` y visita [el visor local](http://localhost:8000/leviatham-ink.html).

## Prueba de vuelco

1. Selecciona **Ballena** y pulsa **Invertir**. Usa **Giro** para ensayar pendientes parciales o cambiar el sentido.
2. Pausa a mitad del vuelco. Alterna **Agua** y **Gotas** para inspeccionar las mismas posiciones. Arrastra para orbitar y usa la rueda o dos dedos para acercarte.
3. Pulsa **Volver**. Las gotas que salieron de la escena siguen fuera. **Verter** suelta una carga en la zona seleccionada. **Reiniciar** recupera la distribución original.
4. En ajustes, baja la cohesión para observar granos más sueltos o súbela para mantener el agua agrupada. Repite la prueba con la misma turbulencia y velocidad.

## Funcionamiento

Cada gota de Tinta Viva mantiene posición y velocidad XYZ. El campo de remolinos da movimiento al líquido. Eliminamos la atracción hacia la silueta y añadimos gravedad mundial, contacto con el terreno en rotación, repulsión, cohesión e intercambio de velocidad entre vecinas. La búsqueda usa una tabla espacial y el paso fijo es de 1/60 s. El navegador calcula cada trayectoria en vivo.

La página importa la geometría existente de la ballena y la ciudad. Los contornos originales del agua sirven para distribuir las 5.789 gotas iniciales. Las superficies de agua del juego se excluyen del dibujo. El visor combina densidad, reflejos y espuma con WebGL 2, o utiliza un rasterizador de CPU si WebGL 2 no está disponible.

**En el lomo** incluye contactos de los últimos 0,23 s. **En vuelo** muestra las gotas separadas y **Caídas** cuenta las que salieron de la simulación, normalmente por debajo de −6.000 m. El límite es de 16.000 gotas activas.

## Alcance y pruebas

La gravedad de 530 m/s² acelera la demostración a escala kilométrica. La colisión usa alturas del valle y los edificios a intervalos de 16 m. Omite los tableros de los puentes, los árboles, las aletas y la parte inferior de la ballena. Los granos separados unos 30 m representan volúmenes grandes. La superficie reconstruida es visual y el líquido es compresible.

Ejecuta `node --test tests/leviatham-ink.test.mjs` con Node 24 para verificar el balance de gotas, ambos sentidos de giro, el retorno en seco, el reinicio y el vertido.

La malla de Londres TQ3280 procede de [AccuCities](https://accucities.com/product/tq3280-free-3d-london-samples/). La adaptación del proyecto conserva la licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
