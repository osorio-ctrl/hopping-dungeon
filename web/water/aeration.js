import {point,offset} from '../magic/coordinates.js';

// Entrained air has no water mass. A bubble becomes foam on contact
// with the moving free surface.
export function aeration(random=Math.random,limit=850){
  const particles=[],currents=[];
  let anchor,carry=0;
  function entrain(q,level,depth,energy,u,v,w){
    if(!Number.isFinite(level+depth+energy+u+v+w))return;
    anchor??={lon:q.lon,lat:q.lat};
    const [x,y]=offset(anchor,q);
    if(depth>.14&&energy>.001){
      const z=level-depth,last=currents.at(-1);
      if(last&&last.age<.08&&(last.x-x)**2+(last.y-y)**2+(last.z-z)**2<.25){
        last.energy=Math.min(2,last.energy+energy);
      }else{
        if(currents.length>=18)currents.shift();
        currents.push({x,y,z,u,v,w,age:0,energy:Math.min(2,energy)});
      }
    }
    carry+=Math.min(64,energy*72);
    const count=Math.min(limit-particles.length,Math.floor(carry));
    carry-=Math.floor(carry);
    for(let i=0;i<count;i++){
      const a=random()*6.283,r=.05+.26*random(),air=depth>.14||random()<.36;
      const size=.04+random()**2*.12;
      particles.push({x:x+r*Math.cos(a),y:y+r*Math.sin(a),
        z:level-(air?Math.max(.07,depth+random()*.32):0),
        u:u*.24+Math.cos(a)*r*6,v:v*.24+Math.sin(a)*r*6,w:air?Math.min(.75,Math.abs(w)*.08):0,
        r:air?size*.78:size*1.65,age:0,life:air?Math.min(28,5+depth*1.45+random()*4):.55+random()*1.6,
        air,seed:random()*17});
    }
  }
  function tick(dt,focus,wind,surface){
    if(!anchor)return;
    const [x,y]=offset(anchor,focus);
    if(Math.hypot(x,y)>80){particles.length=currents.length=0;anchor=null;carry=0;return}
    while(currents[0]?.age>1.65)currents.shift();
    for(const c of currents){
      c.age+=dt;
      const fade=Math.exp(-1.62*c.age),travel=dt*.52*fade;
      c.x+=travel*c.u;c.y+=travel*c.v;c.z+=travel*c.w;
      c.gain=.49*fade*Math.min(1,c.energy);
      c.inv=1/(.32+.45*c.age+.18*c.energy);
    }
    let n=0;
    for(const p of particles){
      p.age+=dt;
      if(p.age>=p.life)continue;
      const k=1-Math.exp(-dt*(p.air?3:2)),f=p.air?.005:.047;
      let u=wind.u*f,v=wind.v*f,w=0;
      // Curl of a Gaussian vector potential. The core pushes the liquid
      // forward, while the outer ring carries the return current.
      if(p.air)for(const c of currents){
        const x=p.x-c.x,y=p.y-c.y,z=p.z-c.z;
        const r=(x*x+y*y+z*z)*c.inv;
        if(r>5)continue;
        const d=c.gain*Math.exp(-r),a=d*(1-r),b=d*c.inv*(x*c.u+y*c.v+z*c.w);
        u+=a*c.u+b*x;v+=a*c.v+b*y;w+=a*c.w+b*z;
      }
      p.u+=(u-p.u)*k;p.v+=(v-p.v)*k;
      p.x+=dt*(p.u+.085*Math.sin(p.age*7+p.seed));p.y+=dt*(p.v+.085*Math.cos(p.age*9+p.seed));
      const level=surface(point(anchor,p.x,p.y));
      if(!Number.isFinite(level))continue;
      if(p.air){
        p.w+=(Math.max(.22,Math.sqrt(12*p.r)+w)-p.w)*k;
        p.z+=p.w*dt;
        if(p.z>=level){p.air=false;p.r*=2.2;p.age=0;p.life=.52+random()*.7}
      }
      if(!p.air)p.z=level+p.r*.29;
      particles[n++]=p;
    }
    particles.length=n;
    if(!n&&!currents.length)anchor=null;
  }
  return {tick,entrain,particles,currents,reset(){anchor=null;carry=0;particles.length=currents.length=0},get anchor(){return anchor}};
}

export const foamVolume=`
vec4 foamVolume(vec2 p,float seed){
    float z=sqrt(max(0.,1.-dot(p,p)));
    float optical=0.,light=0.;
    for(int i=0;i<6;i++){
      vec3 q=vec3(p,z*(1.-(float(i)+.5)/3.));
      vec3 a=q*5.+seed;
      float f=dot(sin(a)*cos(a.yzx*1.73),vec3(.25))+.18*sin(dot(q,vec3(15.,18.,9.)));
      float d=max(0.,1.-dot(q,q)+f)*z*.62;
      light+=exp(-optical)*(1.-exp(-d))*(.82-.2*q.y+.16*q.z+.19*f);
      optical+=d;
    }
    float alpha=1.-exp(-optical);
    return vec4(vec3(.77,.95,1.)*light/max(.01,alpha),alpha);
}`;
