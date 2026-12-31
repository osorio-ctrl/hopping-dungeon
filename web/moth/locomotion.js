// World metres, seconds and rabbit rig units. Turbo is a separate flight mode.
export const scoutCruise=35;
export const rabbitCruise=scoutCruise/2;
export const rabbitScale=5;
export const jumpRise=42;
export const jumpDuration=6.4;
export function jumpFraction(phase){
  const u=Math.max(0,Math.min(1,(phase-.19)/.59));
  return 4*u*(1-u);
}
