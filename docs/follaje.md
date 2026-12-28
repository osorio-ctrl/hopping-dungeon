# Follaje 3D y luz del bosque

Abre [Follaje 3D](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/follaje.html) o pulsa el botón junto a **Maga 3D**. Elige un bioma y una especie, o usa las flechas para recorrer los 140 ejemplares. Arrastra para inclinar y girar. Pellizca para acercarte y ajusta **Altura** para pasar de las raíces a la copa. Con **Detalle alto** y **Detalle lejano** puedes comparar ambos modelos bajo el mismo viento y la misma luz. **Centrar** recupera el encuadre. Si abres el visor desde la partida, **Volver al mapa** conserva la posición.

| Visor de la ceiba | Caminando bajo las copas |
| --- | --- |
| ![Ceiba](media/inspection-viewer.png) | ![Sotobosque](media/inspection-walk.png) |
| A 195 m | A 10,2 km |
| ![Dosel](media/inspection-woods.png) | ![Bosque seco chiquitano](media/inspection-distance.png) |

[Visitar el bosque de la captura](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/?lon=-62.0092&lat=-14.5168&range=10200&hour=10&date=2026-03-20&block=2&cover=43) · [Catálogo de especies y mapas](flora.md)

## Qué se carga al acercarse

Las distancias de la primera columna numérica se miden en horizontal. El rango del visor controla el cambio de representación al alejar la cámara. Cada ejemplar varía hasta un 16 % los umbrales de detalle alto para repartir los cambios.

| Capa | Radio móvil / escritorio | Rango de cámara |
| --- | --- | --- |
| Árbol con detalle alto | 65 / 89 m | Hasta unos 260 m |
| Planta con detalle alto | 26 / 39 m | Hasta unos 118 m |
| Árbol individual | 232 / 296 m | Hasta 950 m |
| Sotobosque individual | 58 / 80 m | Hasta 315 m |
| Copas agrupadas | Hasta 33,5 km | Se atenúan de 16,8 a 24 km |

La máscara regional prolonga la cobertura sobre las montañas lejanas. Las celdas de plantación usan semillas geográficas. El visor mantiene los lotes previos durante la carga y espera a que estén listas las mallas nuevas. Al refinarse el terreno todavía puede cambiar la altura de las raíces.

## Aire, nubes y agua

Las tres capas GFS de 360 × 181 celdas avanzan completas durante la partida. Cada coordenada acumula el desplazamiento del aire y conserva su propio historial de viento para el oleaje. El perfil de la nube usa humedad, temperatura, altura del relieve y corriente vertical. La cámara selecciona la región que se dibuja. Para acotar el coste, se calcula el detalle local de laderas y ráfagas a intervalos de 26 m, el espectro FFT del mar y la resaca solo en la zona activa. La simulación parte de datos almacenados y se ejecuta en el dispositivo.

La densidad varía dentro del volumen. El mapa de transmisión integra seis muestras en dirección a la fuente de luz y aplica la atenuación exponencial de Beer–Lambert. Las sombras y los haces usan ese mapa, con una proyección local de 24 km de lado. La luz lunar depende de la fase y de la altura de la Luna. El dosel aporta otra máscara de sombra. La oclusión ambiental compara ocho vecinos de profundidad en pantalla con un radio de contacto de 1,5 m. Añade `&noao` al enlace de la partida para comparar.

Como referencia se estudiaron [Medium.h](https://github.com/AlerianEmperor/LuxRenderer/blob/2f9a73d17f6b1e83ed8280eb2345bc813437d937/Lux_Renderer/Medium.h) y [PhaseFunction.h](https://github.com/AlerianEmperor/LuxRenderer/blob/2f9a73d17f6b1e83ed8280eb2345bc813437d937/Lux_Renderer/PhaseFunction.h) de LuxRenderer. Esta implementación WebGL usa dispersión simple y muestreo reducido para tiempo real. Las sombras de las copas son aproximaciones y la oclusión depende de la geometría visible.

## Reproducir las comprobaciones

Ejecuta `npm test` y `npm run standalone`. Las siguientes pruebas usan Playwright y Chromium con WebGL por software. Se puede indicar el navegador con `CHROMIUM_PATH`.

- `python tests/inspector.py` recorre 140 especies en ambos niveles y comprueba la vuelta a la partida.
- `python tests/distance.py` visita tres escalas, camina durante 24 fotogramas y compara la oclusión sobre la misma imagen de profundidad.
- `python tests/lighting.py` lee la textura de transmisión de día, con Luna y sin nubes. También verifica el descenso por enfriamiento, la deriva de las nubes y el cambio de dirección del oleaje.
