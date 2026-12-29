// Metres per second at 1x, shared by the bestiary and the real-time globe.
export const speeds={Drift:1160,Dive:660,Breach:2470,Space:4200};
export const beatRate=(speed,error=0)=>.99+speed*.00032+Math.abs(error)*.65;

// Command targets shared by the free-steering and geographic rigs.
export const turnRate=.18,bankGain=2.95,propagation=13;
export const tiltFor={Side:Math.PI/2,Back:Math.PI};
export const breach={rise:4300,invert:6900,plunge:15000,right:9000};
