# Hopping Dungeon · Fauna marina

Importa cada GLB en Blender desde Archivo → Importar → glTF 2.0. Usa la vista previa de materiales para ver los colores. Cada archivo contiene la malla de detalle alto a escala métrica, los pesos y una armadura de hasta 76 articulaciones. La maga equivale a 1,697 m. La referencia del narval mide 4,6 m de cuerpo más unos 1,95 m de colmillo.

Los GLB se abren en posición de reposo. El bestiario ejecuta el movimiento en vivo. No se hornearon secuencias de fotogramas. La morsa salta al detectar suelo firme y se propulsa con las aletas en agua.

## Control en JavaScript

Para los diez modelos HDW3, el catálogo está en `reefNames` de `soft.mjs`. Para reproducir la deformación completa, usa `decode` y `pose` de `web/fauna/rig.js` en el repositorio. Descomprime el archivo .bin con gzip antes de llamar a `decode`. La pose escribe tres filas de cuatro componentes por articulación, en el orden de la armadura. Los nombres de los huesos pueden repetirse en los brazos. Usa el índice para diferenciarlos. La dinámica de los filamentos y la extensión de los tentáculos requieren esas matrices, incluidas las escalas y traslaciones.

El ejemplo siguiente corresponde a los diez modelos HDW2. En ambas familias pon `a.openMouth=true` para inspeccionar la apertura y vuelve a `false` para devolver el control a la alimentación autónoma.

El módulo incluido usa segundos y metros. Conserva el mismo objeto de estado entre pasos para mantener la inercia. El identificador coincide con el nombre del GLB sin extensión. El tipo para los tres tiburones es `fish`. Para el resto usa `whale`, que identifica la familia de movimiento vertical en el motor.

```js
import {marineRig,driveMarine} from './marine.mjs';
const s={id:'walrus',body:'whale',size:3.2};
const a={dry:false,speed:1.2,turn:0,pitch:0,variation:.4,phase:0};
const joints=marineRig(s,0).joints;
function step(dt,contact,applyRotation){
  a.dry=contact;
  const state=driveMarine(s,a,dt);
  joints.forEach((joint,i)=>{
    const axis=[[1,0,0],[0,0,-1],[0,1,0]][joint.axis];
    applyRotation(joint.name,axis,state.angle[i],state.yaw[i]);
  });
  return state.lift;
}
```

En glTF la vertical es +Y y el frente es −Z. Implementa `applyRotation` aplicando la rotación local de eje y ángulo en radianes seguida de la rotación local de guiñada sobre +Y. Para la morsa en tierra, apoya la parte más baja de la malla deformada sobre el suelo y suma la elevación devuelta por `step`. Al cambiar de superficie, conserva el estado. En Hopping Dungeon esto se integra en la resolución de pose y en las consultas de altura del terreno. El control de giro acepta valores entre −1 y 1.
