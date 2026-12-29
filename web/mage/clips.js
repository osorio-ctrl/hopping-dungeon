// Stable glTF clip identifiers shared by the terrain and the close-up viewer.
export const labels={
  Idle:'Reposo',Run:'Correr',Jump:'Saltar',Attack:'Atacar',Dodge:'Esquivar',Sit:'Sentarse',
  Charge:'Cargar',Spell:'Hechizo',Shield:'Escudo',Fly:'Volar',Fall:'Caer',Swim:'Nadar'
};

// Swim carries baked voxel splashes in Efectos. The water simulation
// already owns the surface and the glTF should only draw the swimmer.
export function magePartVisible(name,action,staff,casting=false){
  if(name==='Vara'||name==='Gema')return action!=='Swim'&&!!staff;
  if(name==='Asiento')return !casting&&action==='Sit';
  if(name==='Efectos')return !casting&&['Attack','Charge','Spell','Shield'].includes(action);
  return true;
}
