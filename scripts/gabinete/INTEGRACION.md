# Gabinete V7: candidato a integración

La carpeta `web/leviatham/v7/gabinete/` contiene el Gabinete V7 portátil original, con el catálogo intacto de 2.247 parcelas y recetas comprimidas de mobiliario, rótulos, fachadas y cubiertas. `gabinete.js` comparte ese catálogo con el escenario jugable y reproduce las instancias de `Abrir.html` a 4,3 cm; `gabineteView.js` las proyecta en el marco local de Leviatham con comandos Cesium instanciados. La prueba de paridad compara el generador con el código del visor portátil, a nivel de Float32Array.

El compilador original está aquí. Se puede regenerar su entrada desde el atlas del juego con `cd scripts/gabinete && node extract.mjs && node scale.mjs`. Los scripts Python originales requieren Python y Pillow. Para el paquete monolítico, copiar el `atlas.html` del juego a esta carpeta antes de ejecutar pack.py. Los archivos de datos portátiles de producción se conservan sin recompresión.

## Límites pendientes de QA
- El detalle se carga por proximidad: hasta dos exteriores cercanos o el piso en el que está el jugador; el resto utiliza el LOD original. La geometría conserva los tamaños del atlas. La proyección y la iluminación del material se hacen en el contexto Cesium, no con la cámara ni el framebuffer de sombras del gabinete aislado.
- Si un piso sufre cambios físicos o un edificio se derrumba, vuelve a la geometría física del juego para evitar que aparezcan mobiliario o paredes fantasma. El detalle voxel en objetos desplazados/destruidos aún requiere integración adicional.
- El motor de colisiones y el terreno existentes se mantienen; los adornos del catálogo no añaden colisiones independientes. No se ha cambiado la ciudad del lomo, el agua, ni las rutas subterráneas.
- La auditoría de las 2.247 huellas coincide con el atlas. La prueba de geometría original y las pruebas nuevas pasan. La compilación web pasa. El navegador de pruebas no inició WebGL 2 incluso con el sitio publicado sin estos cambios, por lo que NO se ha verificado aún el render en una partida real, los cambios de planta, combate, físicas ni rendimiento. No fusionar a main ni desplegar antes de esa validación.

La siguiente fase reutilizará este mismo catálogo y generador para construir las nuevas parcelas sobre la superficie (comercios inéditos, iglesias, noria, castillos victorianos y templo sud con jardines), conservando intacto el interior V7. No se incluye en este candidato.
