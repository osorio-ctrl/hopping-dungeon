// Port of Sebastian Lague's Fluid-Sim compute kernels. See LICENSE-Lague.txt.
// Length unit = initial spacing (30 m). h = 1.85 units. Density includes self.
import {Ink} from './fluid.js';
const {min,max,floor,sqrt}=Math;
const H=1.85,R=30*H,K2=15/(2*Math.PI*H**3),K3=2*K2,K6=315/(64*Math.PI*H**3);
const hash=(a,b,c)=>(a*73856093^b*19349663^c*83492791)&65535;
const saturate=x=>max(0,min(1,x));
const whiteLimit=4200;

export class SPH extends Ink {
  constructor(map){
    super(map);
    this.sph=true;
    const n=this.x.length;
    this.buf=new Float32Array((n+whiteLimit)*4);
    for(const key of ['px','py','pz','rho','near','turb','ax','ay','az'])this[key]=new Float32Array(n);
    this.whiteBudget=whiteLimit;
    this.white=new Float32Array(whiteLimit*8);
    this.pairs=new Uint16Array(n*40);
    this.dist=new Float32Array(n*20);
    this.generation=0;
    // Hash addresses depend only on the cell coordinates, not on time or
    // the particles in them. Small direct-mapped cache, validated on hit.
    this.cellKeys=new Int32Array(8192*3);
    this.cellValid=new Uint8Array(8192);
    this.cellHashes=new Uint16Array(8192*27);
  }
  reset(){
    super.reset();
    this.whiteN=0;this.generation=(this.generation||0)+1;
  }
  cellAddress(a,b,c){
    const slot=hash(a,b,c)&8191,key=slot*3,base=slot*27;
    const {cellKeys:k,cellValid:v,cellHashes:h}=this;
    if(v[slot]&&k[key]===a&&k[key+1]===b&&k[key+2]===c)return base;
    v[slot]=1;k[key]=a;k[key+1]=b;k[key+2]=c;
    let i=base;
    for(let l=a-1;l<=a+1;l++)for(let m=b-1;m<=b+1;m++)for(let o=c-1;o<=c+1;o++)h[i++]=hash(l,m,o);
    return base;
  }
  // Linked 3D grid, valid both for calculating SPH and transporting foam.
  indexGrid(pairs){
    const {px,py,pz,x,y,z,u,v,w,first,next,rho,near}=this;
    first.fill(-1);
    let k=0;
    for(let i=0;i<this.n;i++){
      const X=px[i]=x[i]+u[i]/120,Y=py[i]=y[i]+v[i]/120,Z=pz[i]=z[i]+w[i]/120;
      const a=floor(X/R),b=floor(Y/R),c=floor(Z/R);
      if(pairs){
        rho[i]=K2;near[i]=K3;
        const base=this.cellAddress(a,b,c),end=base+27;
        for(let t=base;t<end;t++){
          for(let j=first[this.cellHashes[t]];j>=0;j=next[j]){
            const dx=X-px[j],dy=Y-py[j],dz=Z-pz[j],r2=dx*dx+dy*dy+dz*dz;
            if(r2>=R*R)continue;
            const d=sqrt(r2),q=1-d/R,density=K2*q*q,densityNear=K3*q*q*q;
            rho[i]+=density;rho[j]+=density;
            near[i]+=densityNear;near[j]+=densityNear;
            if(k===this.dist.length){
              const p=new Uint16Array(k*4),s=new Float32Array(k*2);
              p.set(this.pairs);s.set(this.dist);this.pairs=p;this.dist=s;
            }
            this.pairs[2*k]=i;this.pairs[2*k+1]=j;this.dist[k++]=d;
          }
        }
      }
      const key=hash(a,b,c);next[i]=first[key];first[key]=i;
    }
    return k;
  }
  solve(dt){
    const count=this.indexGrid(true);
    const {n,px,py,pz,u,v,w,rho,near,turb,ax,ay,az,pairs,dist}=this;
    for(const a of [ax,ay,az,turb])a.fill(0,0,n);
    const target=.775+.10*this.cohesion;
    for(let k=0;k<count;k++){
      const i=pairs[2*k],j=pairs[2*k+1],d=max(.001,dist[k]),q=1-d/R;
      const dx=(px[i]-px[j])/d,dy=(py[i]-py[j])/d,dz=(pz[i]-pz[j])/d;
      // Shared pressure and near pressure. The negative-pressure floor
      // limits tensile instability along the free surface.
      const P=.5*(max(-.025,rho[i]-target)+max(-.025,rho[j]-target));
      const NP=(near[i]+near[j])*.5;
      const force=4600/H*(2*K2*q*P/(rho[i]*rho[j])+3*K3*q*q*.09*NP/(near[i]*near[j]));
      const du=u[j]-u[i],dv=v[j]-v[i],dw=w[j]-w[i];
      const viscosity=9*K6*(1-d*d/(R*R))**3;
      const fx=dx*force+du*viscosity,fy=dy*force+dv*viscosity,fz=dz*force+dw*viscosity;
      ax[i]+=fx;ay[i]+=fy;az[i]+=fz;ax[j]-=fx;ay[j]-=fy;az[j]-=fz;
      const trapping=(sqrt(du*du+dv*dv+dw*dw)+du*dx+dv*dy+dw*dz)*q;
      turb[i]+=trapping;turb[j]+=trapping;
    }
    for(let i=0;i<n;i++){u[i]+=ax[i]*dt;v[i]+=ay[i]*dt;w[i]+=az[i]*dt}
  }
  contacts(dt){
    if(!this.gpuReady)this.solve(dt);
    // The GPU path already populated the grid before dispatch.
    this.gpuReady=false;
    this.updateWhite(dt);
  }
  async advance(dt,gpu){
    const gen=this.generation;
    if(gpu&&this.n){
      const result=await gpu.solve(this,dt);
      if(gen!==this.generation)return;
      for(let i=0;i<this.n;i++){
        this.u[i]=result[4*i];this.v[i]=result[4*i+1];this.w[i]=result[4*i+2];this.turb[i]=result[4*i+3];
      }
      this.gpuReady=true;
    }
    this.step(dt);
  }
  // Port of CalculatePressureForce's trapped-air emission and
  // UpdateWhiteParticles. White water is secondary, never counted as mass.
  updateWhite(dt){
    const {n,x,y,z,u,v,w,px,py,pz,turb,first,next,white:a}=this;
    for(let i=0;i<n&&this.whiteN<min(whiteLimit,this.whiteBudget);i++){
      const speed2=u[i]**2+v[i]**2+w[i]**2;
      const chance=dt*6*saturate((turb[i]-95)/375)*saturate((speed2-2250)/27500);
      if(chance<=0||this.random()>=chance)continue;
      const p=8*this.whiteN++;
      a[p]=x[i]+(this.random()-.5)*30;a[p+1]=y[i]+this.random()*36;a[p+2]=z[i]+(this.random()-.5)*30;
      a[p+3]=u[i]+(this.random()-.5)*92;a[p+4]=v[i]+this.random()*150;a[p+5]=w[i]+(this.random()-.5)*92;
      a[p+6]=.65+1.4*this.random();a[p+7]=1;
    }
    for(let p=8*(this.whiteN-1);p>=0;p-=8){
      const X=a[p],Y=a[p+1],Z=a[p+2];
      const l=floor(X/R),m=floor(Y/R),o=floor(Z/R);
      let total=0,vx=0,vy=0,vz=0,num=0;
      const base=this.cellAddress(l,m,o),end=base+27;
      for(let k=base;k<end;k++){
        for(let t=first[this.cellHashes[k]];t>=0;t=next[t]){
          const q=1-((X-px[t])**2+(Y-py[t])**2+(Z-pz[t])**2)/(R*R);
          if(q<=0)continue;
          const wt=q*q*q;total+=wt;vx+=wt*u[t];vy+=wt*v[t];vz+=wt*w[t];num++;
        }
      }
      if(num<=2){
        const drag=1/(1+.00055*dt*Math.hypot(a[p+3],a[p+4],a[p+5]));
        a[p+3]*=drag;a[p+4]=a[p+4]*drag-530*dt;a[p+5]*=drag;a[p+7]=1;
      }else if(num>=13){
        a[p+3]+=dt*3*(vx/total-a[p+3]);a[p+4]+=dt*(155+3*(vy/total-a[p+4]));
        a[p+5]+=dt*3*(vz/total-a[p+5]);a[p+7]=.45;
      }else{
        a[p+3]=vx/total;a[p+4]=vy/total;a[p+5]=vz/total;a[p+7]=.81;
      }
      a[p]+=dt*a[p+3];a[p+1]+=dt*a[p+4];a[p+2]+=dt*a[p+5];
      a[p+6]-=dt;
      if(a[p+6]<=0||a[p+1]<-6000){const last=8*--this.whiteN;a.copyWithin(p,last,last+8)}
    }
  }
  pack(){
    super.pack();
    for(let i=0;i<this.whiteN;i++){
      const k=4*(this.n+i),p=8*i;
      this.buf[k]=this.white[p];this.buf[k+1]=this.white[p+1];this.buf[k+2]=this.white[p+2];
      this.buf[k+3]=-this.white[p+7]*min(1,4*this.white[p+6]);
    }
    return this.buf.subarray(0,(this.n+this.whiteN)*4);
  }
}
