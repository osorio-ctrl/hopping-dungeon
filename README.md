# Hopping Dungeon · Combate elemental

Dos magos comparten una sala de piedra. Las ráfagas desvían partículas, el fuego deja marcas y el agua puede congelarse o convertirse en vapor. Esta rama permite ensayar 16 símbolos y sus 120 parejas, cada una con tres formas. En entrenamiento hay maná libre. En duelo, el rival se mueve y ataca.

[Guía de integración](elemental/README.md) · [Volver a main](https://github.com/osorio-ctrl/hopping-dungeon/tree/main)

| Vendaval + Meteoro | Llama + Rayo | Chorro + Soplo |
|---|---|---|
| ![Tornados de fuego alrededor del rival](docs/media/tormenta.png) | ![Tres haces azules en abanico](docs/media/rayo.png) | ![Cristales de hielo tras el impacto](docs/media/hielo.png) |
| Tres tornados persiguen al blanco. | El haz sigue la mira al mantener pulsado. | El suelo queda helado y se lanzan fragmentos. |

Capturas de la sala de esta rama con las tres combinaciones en su tercera forma.

## Abrir la sala

Usa Python 3.9 o superior y una copia local de la versión compatible de UltimateWizard.apk. El importador comprueba los archivos antes de usarlos. Los recursos originales y el APK quedan fuera de Git.

```sh
git clone --branch feature/elemental-combat --single-branch https://github.com/osorio-ctrl/hopping-dungeon.git
cd hopping-dungeon/elemental
python build.py /ruta/a/UltimateWizard.apk
```

Abre `dist/Dungeon-Elemental.html` en un navegador moderno. La sala funciona sin servidor y sin descargas adicionales una vez generada. Si recibiste el paquete ya compilado, puedes abrir directamente el HTML incluido.

## Primer duelo

1. Pulsa **Lanzar** para probar la tormenta inicial o toca una posición de la sala para apuntar.
2. Elige otra pareja en el grimorio o traza los dos símbolos en menos de dos segundos con **Dibujar**. El primer símbolo puede cambiar el daño por afinidad.
3. Prueba las formas 1, 2 y 3. Pulsa **Iniciar duelo** para activar la IA y el coste normal de maná.

| Acción | Teclado | Pantalla táctil |
|---|---|---|
| Caminar | WASD | Arrastra Mover |
| Lanzar o canalizar | Pulsa o mantén Espacio | Pulsa o mantén Lanzar |
| Esquivar | Mayús | Esquivar |

## Qué contiene la rama

El módulo enlaza las reglas, el dibujo y los datos originales de Ultimate Wizard con un cliente de prueba. El mapa de ejemplo, los controles y la API de integración pertenecen a Hopping Dungeon. La sala funciona separada de la rama principal. El proyecto no incluye la campaña ni el audio del APK.

Tras compilar, ejecuta `node test.cjs` desde `elemental/` para verificar las combinaciones y las superficies. La [guía técnica](elemental/README.md) detalla las pruebas opcionales de controles y de igualdad de píxeles, además de la API para conectar otro mapa.
