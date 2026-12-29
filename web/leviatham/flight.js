// Metres per second at 1x, shared by the bestiary and the real-time globe.
export const speeds={Drift:1160,Dive:660,Breach:2470,Space:4200};
export const beatRate=(speed,error=0)=>.99+speed*.00032+Math.abs(error)*.65;
