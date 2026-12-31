// Tinta Viva / Volume: same XYZ drops, velocity state, curl lattice and jets.
// World in metres, Y up. No target positions or spring back to the whale.
const {sin,cos,abs,floor,min,max,sqrt}=Math;
const step=16,W=920,D=278,mid=D>>1,spacing=30;
const clamp=(x,a,b)=>max(a,min(x,b));
const key=(x,z)=>floor(x/step)+(floor(z/step)+mid)*W;
export function chart(model){
  const floorY=new Float32Array(W*D).fill(-5000),wet=new Float32Array(W*D),roof=new Float32Array(W*D).fill(-5000);
  // Rasterise the actual dorsal triangles once. Water footprints only seed
  // the initial pour. They are neither obstacles nor a rendered surface.
  function project({points:p,indices:id},grid){
    for(let i=0;i<id.length;i+=3){
      const a=id[i]*11,b=id[i+1]*11,c=id[i+2]*11;
      const x=p[a]/step-.5,z=p[a+2]/step+mid-.5;
      const dx=(p[b]-p[a])/step,dz=(p[b+2]-p[a+2])/step,ex=(p[c]-p[a])/step,ez=(p[c+2]-p[a+2])/step;
      const det=dx*ez-dz*ex;if(abs(det)<1e-6)continue;
      for(let r=Math.ceil(z+min(0,dz,ez));r<=z+max(0,dz,ez);r++)
        for(let k=Math.ceil(x+min(0,dx,ex));k<=x+max(0,dx,ex);k++){
          const u=((k-x)*ez-(r-z)*ex)/det,v=((r-z)*dx-(k-x)*dz)/det;
          if(u<-.0001||v<-.0001||u+v>1.0001)continue;
          const h=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]);
          grid[k+r*W]=max(h,grid[k+r*W]);
        }
    }
  }
  for(const {name,mesh} of model.landscape){
    if(!mesh.indices||/falls|jet|pool|BRIDGE/.test(name))continue;
    project(mesh,mesh.points[6]===4?wet:/Barrios|WALL/.test(name)?roof:floorY);
  }
  const seed=[];
  for(let x=300;x<12350;x+=spacing)for(let z=-1620;z<1620;z+=spacing){
    const k=key(x,z);
    if(wet[k]<1||floorY[k]<0||floorY[k]>wet[k]+3||roof[k]>wet[k]+20)continue;
    seed.push(x,max(wet[k],floorY[k]+10),z);
  }
  return restoreChart({floorY,wet,roof,seed});
}
export function restoreChart({floorY,wet,roof,seed}){
  const height=(x,z)=>abs(z)<2100&&x>0&&x<14400?max(floorY[key(x,z)],roof[key(x,z)]):-5000;
  return {floorY,wet,roof,height,seed};
}
// Spatial hash for pressure, cohesion and exchange of momentum.
const hash=(x,y,z)=>((x*73856093)^(y*19349663)^(z*83492791))&65535;
const capacity=16000,reach=spacing*1.49;
export class Ink {
  constructor(map){
    this.map=map;
    for(const a of ['x','y','z','u','v','w','foam','life'])this[a]=new Float32Array(capacity);
    this.first=new Int32Array(65536);this.next=new Int32Array(capacity);
    this.buf=new Float32Array(capacity*4);
    this.curl=[new Float32Array(128),new Float32Array(128),new Float32Array(128)];
    this.wind=0;this.cohesion=.54;this.energy=.43;this.reset();
  }
  random(){this.state=(Math.imul(1664525,this.state)+1013904223)>>>0;return this.state/4294967296}
  put(X,Y,Z,U,V,L){
    if(this.n>=capacity)return;
    const i=this.n++;
    this.x[i]=X;this.y[i]=Y;this.z[i]=Z;this.u[i]=U;this.v[i]=V;this.w[i]=L;
    this.foam[i]=.15;this.life[i]=0;this.poured++;
  }
  reset(){
    this.n=this.poured=this.lost=this.air=this.time=this.angle=this.goal=this.omega=0;
    this.state=3701;
    const p=this.map.seed;
    for(let k=0;k<p.length;k+=3)this.put(p[k]+this.random()*9-4.5,p[k+1]+this.random()*6,p[k+2]+this.random()*9-4.5,13+this.random()*6,0,this.random()*4-2);
    this.initial=this.n;
  }
  pour(cx=7330,cz=0,r=345){
    const start=this.n,c=cos(this.angle),s=sin(this.angle),h=max(this.map.height(cx,cz),500);
    for(let j=0;j<5;j++)for(let a=-r;a<=r;a+=spacing)for(let b=-r;b<=r;b+=spacing){
      if(a*a+b*b>r*r)continue;
      this.put(cx+a+this.random()*3,c*(h+465+j*spacing)-s*(cz+b),s*(h+465+j*spacing)+c*(cz+b),(this.random()-.5)*45,-120,this.random()*54-27);
    }
    this.life.fill(.24,start,this.n);this.air+=this.n-start;
  }
  contacts(dt){
    const {n,x,y,z,u,v,w,first,next}=this;
    first.fill(-1);
    const tension=this.cohesion;
    for(let i=0;i<n;i++){
      const xi=x[i],yi=y[i],zi=z[i],a=floor(xi/reach),b=floor(yi/reach),c=floor(zi/reach);
      for(let dx=a-1;dx<=a+1;dx++)for(let dy=b-1;dy<=b+1;dy++)for(let dz=c-1;dz<=c+1;dz++){
        for(let j=first[hash(dx,dy,dz)];j>=0;j=next[j]){
          const X=xi-x[j],Y=yi-y[j],Z=zi-z[j],d2=X*X+Y*Y+Z*Z;
          if(d2>=reach*reach||d2<.000001)continue;
          const d=sqrt(d2),f=(reach-d)/(reach-spacing),du=u[i]-u[j],dv=v[i]-v[j],dw=w[i]-w[j];
          const impact=(du*X+dv*Y+dw*Z)/d;
          const force=d<spacing?(spacing-d)*560-15*min(0,impact):-tension*125*f*(1-f);
          const impulse=dt*force/d,mu=min(.055,dt*(.32+tension*1.4)*f*f);
          const A=X*impulse-mu*du,B=Y*impulse-mu*dv,C=Z*impulse-mu*dw;
          u[i]+=A;v[i]+=B;w[i]+=C;u[j]-=A;v[j]-=B;w[j]-=C;
        }
      }
      const h=hash(a,b,c);next[i]=first[h];first[h]=i;
    }
  }
  wave(cx=7300){
    // Impulse at one bank. Only the initial local velocity is prescribed.
    const c=cos(this.angle),s=sin(this.angle);
    for(let i=0;i<this.n;i++){
      const reach=cx>10500?10:cx<5500?155:330;
      const a=(this.x[i]-cx)/685,b=(this.z[i]*c-this.y[i]*s+reach)/(cx>10500?72:158);
      const power=Math.exp(-a*a*a*a-b*b);
      if(this.life[i]>.23||power<.002)continue;
      this.w[i]+=power*(440*c+307*s);
      this.v[i]+=power*(307*c-440*s);
      this.foam[i]=max(this.foam[i],.37*power);
    }
  }
  step(dt){
    this.time+=dt;
    const time=this.time;
    const delta=this.goal-this.angle,prev=this.angle;
    this.omega=clamp(this.omega+clamp(delta*5-4.4*this.omega,-.36,.36)*dt,-.40,.40);
    this.angle+=clamp(this.omega,-.40,.40)*dt;
    if(abs(delta)<.00015&&abs(this.omega)<.001)this.angle=this.goal;
    const cs=cos(this.angle),sn=sin(this.angle),omega=(this.angle-prev)/dt;
    const oldC=cos(prev),oldS=sin(prev);
    const {x,y,z,u,v,w,life,foam,energy}=this,{floorY,roof}=this.map;
    this.contacts(dt);
    // Tinta Viva 3D curl field, sampled in world units.
    const [a,b,c]=this.curl;
    for(let k=0;k<128;k++){
      a[k]=Math.sin((k-64)*.253+time*1.38)+.39*Math.sin(k*.72-time*.94);
      b[k]=Math.cos((k-64)*.189-time*.89)+.45*Math.sin(k*.58+time*1.52);
      c[k]=Math.sin((k-64)*.215+time*.91)+.35*Math.cos(k*.67+time*.83);
    }
    this.air=0;
    for(let i=this.n-1;i>=0;i--){
      const X=x[i],Y=y[i],Z=z[i],A=a[(64+X*.016)&127],B=b[(64+Y*.016)&127],C=c[(64+Z*.016)&127];
      const force=energy*42;
      let U=u[i]+dt*force*(B-C*.51),V=v[i]+dt*(force*(C+A*.68)-530),L=w[i]+dt*force*(A-B*.8);
      if(this.wind&&life[i]<.38){
        const gust=.6+.4*sin(time*2.35+X*.0012);
        L+=dt*this.wind*gust*102;
      }
      let xx=X+U*dt,yy=Y+V*dt,zz=Z+L*dt;
      // Contact in the moving chart; transform the impulse back to the
      // inertial frame. Never rotate the airborne grains with the terrain.
      let py=yy*cs+zz*sn,pz=zz*cs-yy*sn,contact=false;
      foam[i]*=1-1.36*dt;
      if(xx>220&&xx<12400&&abs(pz)<2100&&py>170){
        const k=key(xx,pz),bed=floorY[k],h=max(bed,roof[k]),gap=py-h-11;
        if(gap<0){
          const oy=Y*oldC+Z*oldS,oz=Z*oldC-Y*oldS;
          const oldKey=key(X,oz),oldH=max(floorY[oldKey],roof[oldKey]);
          // A bank or wall can block a droplet laterally, never propel it
          // to a rooftop. Water can flow under bridges.
          let nx=0,ny=1,nz=0;
          if(gap< -14&&h>oldH+10&&oy<h+3){
            const side=key(xx,oz);
            ny=0;
            if(max(floorY[side],roof[side])>=py-11){nx=xx>X?-1:1;xx=X}
            else {nz=pz>oz?-1:1;pz=oz}
            // Prevent tunnelling at corners of buildings and steep banks.
            if(this.sph&&this.map.height(xx,pz)>py+2){xx=X;pz=oz;py=max(py,oldH+11)}
          }else if(gap> -46||oy>=h-4){
            const t=key(xx,pz),cx=clamp((floorY[t-1]-floorY[t+1])/32,-1.55,1.55);
            const cz=clamp((floorY[t-W]-floorY[t+W])/32,-1.55,1.55);
            if(h===bed){ny=1/sqrt(1+cx*cx+cz*cz);nx=cx*ny;nz=cz*ny}
            py=h+11;
          }else ny=0;
          if(nx||ny||nz){
            contact=true;
            const gy=ny*cs-nz*sn,gz=nz*cs+ny*sn;
            yy=py*cs-pz*sn;zz=pz*cs+py*sn;
            const sy=-omega*zz,sz=omega*yy;
            const impact=min(0,nx*U+gy*(V-sy)+gz*(L-sz));
            const friction=1/(1+dt*(this.sph?.32:.78+this.cohesion*.41));
            // Fluid-Planet, ResolveCollisionsSDF adapted to a height field.
            // Project away the inward velocity in the moving surface frame.
            const r=this.sph?impact:impact*(1.03+min(.14,-impact*.00027));
            U=(U-r*nx)*friction;V=(V-sy-r*gy)*friction+sy;L=(L-sz-r*gz)*friction+sz;
            foam[i]=max(foam[i],min(1,-impact*.004));
          }
        }
      }
      life[i]=contact?0:life[i]+dt;
      if(life[i]>.23)this.air++;
      u[i]=U;v[i]=V;w[i]=L;
      x[i]=xx;y[i]=yy;z[i]=zz;
      if(yy< -6000||abs(zz)>18000||xx< -7000||xx>23000){
        if(life[i]>.23)this.air--;
        const l=--this.n;
        for(const ar of [x,y,z,u,v,w,foam,life])ar[i]=ar[l];
        this.lost++;
      }
    }
  }
  pack(){
    for(let i=0;i<this.n;i++){
      const j=i*4;this.buf[j]=this.x[i];this.buf[j+1]=this.y[i];this.buf[j+2]=this.z[i];
      this.buf[j+3]=this.foam[i]+min(.46,this.life[i]*.24);
    }
    return this.buf.subarray(0,this.n*4);
  }
}
