// UltimateWizard.apk · assets/nucleo.js · Fluido
const FOGO=0,AGUA=1,AR=2,TERRA=3,VAPOR=4,FUMACA=5,NQ=6;
class Fluido{
  constructor(W,H,aberto=true){
    this.W=W;this.H=H;const n=this.n=W*H,F=()=>new Float32Array(n);
    this.u=F();this.v=F();this.u0=F();this.v0=F();this.p=F();this.div=F();this.rot=F();this.exp=F();
    this.q=[];this.q0=[];for(let i=0;i<NQ;i++){this.q.push(F());this.q0.push(F());}
    this.sol=new Uint8Array(n);this.agua=null;this.tem=new Uint8Array(n);this.tem0=new Uint8Array(n);this.aberto=aberto;this.it=14;this.giro=.22;
    this.quei=F();this.umi=F();this.trin=F();this.lava=F();this.lama=F();this.gelo=F();this.poca=F();this.cinza=F();
    this.perda=[.019,.055,.040,.019,.009,.020];this.atrito=.992;this.sobe=0;this.reage=true;
    this.conta=new Float64Array(6);
    this.x0=W;this.y0=H;this.x1=0;this.y1=0;
  }
  zera(){for(const k of ['u','v','p','lava','lama','gelo','poca','cinza'])this[k].fill(0);for(const q of this.q)q.fill(0);this.tem.fill(0);this.conta.fill(0);this.x0=this.W;this.y0=this.H;this.x1=0;this.y1=0;}
  acorda(x,y,r){this.x0=Math.max(1,Math.min(this.x0,(x-r)|0));this.y0=Math.max(1,Math.min(this.y0,(y-r)|0));this.x1=Math.max(this.x1,Math.min(this.W-1,(x+r+2)|0));this.y1=Math.max(this.y1,Math.min(this.H-1,(y+r+2)|0));}
  // despeja substância e/ou velocidade num ponto
  sopra(x,y,r,vx,vy,k=-1,qt=0,mix=1){
    const W=this.W,H=this.H,ir=1/(r*r);this.acorda(x,y,r+2);
    const X0=Math.max(1,Math.ceil(x-r)),X1=Math.min(W-2,Math.floor(x+r)),Y0=Math.max(1,Math.ceil(y-r)),Y1=Math.min(H-2,Math.floor(y+r));
    for(let j=Y0;j<=Y1;j++)for(let i=X0;i<=X1;i++){const d=((i-x)*(i-x)+(j-y)*(j-y))*ir;if(d>1)continue;const c=j*W+i;if(this.sol[c])continue;const w=(1-d)*(1-d)*mix;if(k>=0)this.tem[c]=1;
      this.u[c]+=(vx-this.u[c])*w;this.v[c]+=(vy-this.v[c])*w;if(k>=0){const q=this.q[k];q[c]=Math.min(k===0?Math.max(q[c],1.02):1.5,q[c]+qt*(1-d));}}
  }
  // o chão guarda o que aconteceu: queimado, molhado, trincado. o vento varre as marcas soltas
  marca_(q,x,y,r,k,max=1){const W=this.W,H=this.H;for(let j=Math.max(1,Math.ceil(y-r));j<=Math.min(H-2,y+r);j++)for(let i=Math.max(1,Math.ceil(x-r));i<=Math.min(W-2,x+r);i++){const d=((i-x)*(i-x)+(j-y)*(j-y)*1.4)/(r*r);if(d>1)continue;const c=j*W+i;if(!this.sol[c])q[c]=Math.min(max,q[c]+k*(1-d*.7));}}
  queima_(x,y,r,k){this.marca_(this.quei,x,y,r,k,.9);}
  molha(x,y,r,k){this.marca_(this.umi,x,y,r,k,1);}
  trinca(x,y,r,k){this.marca_(this.trin,x,y,r,k,1);}
  varre(x,y,r){const W=this.W,H=this.H;for(let j=Math.max(1,Math.ceil(y-r));j<=Math.min(H-2,y+r);j++)for(let i=Math.max(1,Math.ceil(x-r));i<=Math.min(W-2,x+r);i++){if((i-x)*(i-x)+(j-y)*(j-y)>r*r)continue;const c=j*W+i;this.quei[c]*=.90;this.umi[c]*=.86;this.cinza[c]*=.8;this.poca[c]*=.8;}}
  empurra(x,y,r,f){const W=this.W,H=this.H;this.acorda(x,y,r+2);for(let j=Math.max(1,Math.ceil(y-r));j<=Math.min(H-2,y+r);j++)for(let i=Math.max(1,Math.ceil(x-r));i<=Math.min(W-2,x+r);i++){const dx=i-x,dy=j-y,d=Math.sqrt(dx*dx+dy*dy);if(d>r||d<.5)continue;const c=j*W+i;if(this.sol[c])continue;const w=(1-d/r)*f/d;this.u[c]+=dx*w;this.v[c]+=dy*w;}}
  gira(x,y,r,f,puxa=0){const W=this.W,H=this.H;this.acorda(x,y,r+2);for(let j=Math.max(1,Math.ceil(y-r));j<=Math.min(H-2,y+r);j++)for(let i=Math.max(1,Math.ceil(x-r));i<=Math.min(W-2,x+r);i++){const dx=i-x,dy=j-y,d=Math.sqrt(dx*dx+dy*dy);if(d>r||d<.5)continue;const c=j*W+i;if(this.sol[c])continue;const w=(d<r*.5?d/(r*.5):2-2*d/r);const tx=-dy/d*f*w-dx/d*puxa*w,ty=dx/d*f*w-dy/d*puxa*w;this.u[c]+=(tx-this.u[c])*.35*w;this.v[c]+=(ty-this.v[c])*.35*w;}}
  passo(){
    const W=this.W,H=this.H,{u,v,u0,v0,p,div,rot,sol,q,q0,tem,tem0}=this;
    // só a região viva é calculada
    let X0=Math.max(1,this.x0-4),Y0=Math.max(1,this.y0-4),X1=Math.min(W-1,this.x1+4),Y1=Math.min(H-1,this.y1+4);if(X1<=X0||Y1<=Y0)return;
    // 1. mover: cada quadrado pergunta de onde veio o seu ar e copia o que havia lá
    for(let j=Y0-1;j<=Y1&&j<H;j++){const a=j*W+X0-1,b=j*W+Math.min(W,X1+1);u0.set(u.subarray(a,b),a);v0.set(v.subarray(a,b),a);for(let k=0;k<NQ;k++)q0[k].set(q[k].subarray(a,b),a);tem0.set(tem.subarray(a,b),a);}
    const ld=this.perda,at=this.atrito,Mx=W-1.001,My=H-1.001;let nx0=W,ny0=H,nx1=0,ny1=0;
    const [a0,a1,a2,a3,a4,a5]=q0,[b0,b1,b2,b3,b4,b5]=q;const k0=1-ld[0],k1=1-ld[1],k2=1-ld[2],k3=1-ld[3],k4=1-ld[4],k5=1-ld[5];
    for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++){
      if(sol[c]){u[c]=v[c]=0;b0[c]=b1[c]=b2[c]=b3[c]=b4[c]=b5[c]=0;tem[c]=0;continue;}
      let x=i-u0[c],y=j-v0[c];x=x<0?0:x>Mx?Mx:x;y=y<0?0:y>My?My:y;const xi=x|0,yi=y|0,fx=x-xi,fy=y-yi,d=yi*W+xi;
      const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy,d1=d+1,d2=d+W,d3=d2+1;
      const nu=(u0[d]*w00+u0[d1]*w10+u0[d2]*w01+u0[d3]*w11)*at,nv=(v0[d]*w00+v0[d1]*w10+v0[d2]*w01+v0[d3]*w11)*at;
      u[c]=nu;v[c]=nv;
      if(!(tem0[d]|tem0[d1]|tem0[d2]|tem0[d3])){if(tem0[c]){b0[c]=b1[c]=b2[c]=b3[c]=b4[c]=b5[c]=0;}tem[c]=0;if(nu>.03||nu<-.03||nv>.03||nv<-.03){if(i<nx0)nx0=i;if(i>nx1)nx1=i;if(j<ny0)ny0=j;if(j>ny1)ny1=j;}continue;}
      const f=(a0[d]*w00+a0[d1]*w10+a0[d2]*w01+a0[d3]*w11)*k0-.004,g=(a1[d]*w00+a1[d1]*w10+a1[d2]*w01+a1[d3]*w11)*k1-.003,h=(a2[d]*w00+a2[d1]*w10+a2[d2]*w01+a2[d3]*w11)*k2-.003,t=(a3[d]*w00+a3[d1]*w10+a3[d2]*w01+a3[d3]*w11)*k3-.003,s=(a4[d]*w00+a4[d1]*w10+a4[d2]*w01+a4[d3]*w11)*k4-.002,m=(a5[d]*w00+a5[d1]*w10+a5[d2]*w01+a5[d3]*w11)*k5-.002;
      if(g>.02){const w=1-.20*(g>1?1:g);u[c]=nu*w;v[c]=nv*w;}
      b0[c]=f>0?f:0;b1[c]=g>0?g:0;b2[c]=h>0?h:0;b3[c]=t>0?t:0;b4[c]=s>0?s:0;b5[c]=m>0?m:0;
      const vv=f>0||g>0||h>0||t>0||s>0||m>0;tem[c]=vv?1:0;if(vv||nu>.03||nu<-.03||nv>.03||nv<-.03){if(i<nx0)nx0=i;if(i>nx1)nx1=i;if(j<ny0)ny0=j;if(j>ny1)ny1=j;}
    }
    this.x0=nx0;this.y0=ny0;this.x1=nx1+1;this.y1=ny1+1;if(nx1<nx0)return;
    if(this.reage)this.reacoes(X0,Y0,X1,Y1);
    if(this.sobe)for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++)if(!sol[c])v[c]-=(b0[c]+b4[c]*.6+b5[c]*.35)*this.sobe;
    // redemoinhos: devolve o giro que a grade apaga
    const g=this.giro;if(g>0){for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++)rot[c]=(v[c+1]-v[c-1]-u[c+W]+u[c-W])*.5;
      for(let j=Y0+1;j<Y1-1;j++)for(let i=X0+1,c=j*W+X0+1;i<X1-1;i++,c++){if(sol[c])continue;const r=rot[c]*(b1[c]>.04?0:1);if(r<.01&&r>-.01)continue;const A=rot[c-1],B=rot[c+1],C=rot[c-W],D=rot[c+W];const gx=((B<0?-B:B)-(A<0?-A:A)),gy=((D<0?-D:D)-(C<0?-C:C)),l=Math.sqrt(gx*gx+gy*gy)+1e-4;u[c]+=gy/l*r*g;v[c]-=gx/l*r*g;}}
    // 2. equilibrar: onde entra mais do que sai, o quadrado empurra de volta
    const ex=this.exp;for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++){div[c]=sol[c]?0:(u[c+1]-u[c-1]+v[c+W]-v[c-W])*.5-ex[c];ex[c]=0;p[c]*=.7;}
    if(!this.aberto){}
    const om=1.6;for(let it=this.it;it--;)for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++){if(sol[c])continue;const pc=p[c];const s=(sol[c-1]?pc:p[c-1])+(sol[c+1]?pc:p[c+1])+(sol[c-W]?pc:p[c-W])+(sol[c+W]?pc:p[c+W]);p[c]=pc+om*((s-div[c])*.25-pc);}
    for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++){if(sol[c])continue;const pc=p[c];u[c]-=((sol[c+1]?pc:p[c+1])-(sol[c-1]?pc:p[c-1]))*.5;v[c]-=((sol[c+W]?pc:p[c+W])-(sol[c-W]?pc:p[c-W]))*.5;}
  }
  reacoes(X0,Y0,X1,Y1){
    const W=this.W,[f,a,r,t,s]=this.q,tem=this.tem,{exp,lava,lama,gelo,poca,cinza,u,v,sol,conta}=this;
    for(let j=Y0;j<Y1;j++)for(let i=X0,c=j*W+X0;i<X1;i++,c++){if(sol[c]||!(tem[c]||lava[c]>0))continue;
      let F=f[c],A=a[c],R=r[c],T=t[c];
      if(F>.03&&A>.03){const m=(F<A?F:A)*.55;F-=m;A-=m*.55;s[c]=Math.min(1.8,s[c]+m*2.4);exp[c]+=m*.62;conta[0]+=m;}
      if(F>.05&&R>.05){const m=(F<R?F:R)*.5;F=Math.min(1.75,F+m*1.35);R-=m*.30;exp[c]+=m*.20;conta[1]+=m;}
      if(F>.08&&T>.08){const m=(F<T?F:T)*.5;F-=m*.35;T-=m;lava[c]=Math.min(1,lava[c]+m*.9);conta[2]+=m;}
      if(A>.05&&R>.05){const m=(A<R?A:R)*.5;A-=m*.9;R-=m*.5;gelo[c]=Math.min(1,gelo[c]+m*1.9);conta[3]+=m;}
      if(A>.05&&T>.05){const m=(A<T?A:T)*.5;A-=m;T-=m;lama[c]=Math.min(1,lama[c]+m*1.8);conta[4]+=m;}
      if(R>.05&&T>.05){const m=(R<T?R:T)*.5;T=Math.min(1.5,T+m*1.2);R-=m*.25;u[c]*=1+m*.16;v[c]*=1+m*.16;conta[5]+=m;}
      if(F>.25){if(cinza[c]<1)cinza[c]=Math.min(1,cinza[c]+F*.05);this.umi[c]*=.9;if(this.quei[c]<.7)this.quei[c]+=F*.012;if(lama[c]>0)lama[c]=Math.max(0,lama[c]-F*.02);}
      if(A>.12){poca[c]=Math.min(1,poca[c]+A*.06);if(this.umi[c]<1)this.umi[c]+=A*.09;if(this.quei[c]>0)this.quei[c]*=.985;}
      if(this.agua&&this.agua[c]&&R>.06)gelo[c]=Math.min(1,gelo[c]+R*.12); // vento sobre água parada vira gelo
      if(lava[c]>0){if(A>.05){const m=Math.min(lava[c],A*.4);lava[c]-=m;A-=m*.6;s[c]=Math.min(1.6,s[c]+m);exp[c]+=m*.3;}else if(lava[c]>.25&&F<.16)F=.16;}
      if(gelo[c]>0&&F>.06){const m=Math.min(gelo[c],F*.25);gelo[c]-=m;F-=m*.4;poca[c]=Math.min(1,poca[c]+m);}
      f[c]=F>0?F:0;a[c]=A>0?A:0;r[c]=R>0?R:0;t[c]=T>0?T:0;if(F>0||s[c]>0)tem[c]=1;}
  }
  chao(){const n=this.n,{lava,lama,gelo,poca,cinza,umi}=this;for(let c=0;c<n;c++){if(lava[c]>0){lava[c]-=.0042;if(lava[c]<=0){lava[c]=0;cinza[c]=1;this.quei[c]=.85;}else if(lava[c]>.1)this.acorda(c%W0(this),(c/this.W)|0,1);}if(lama[c]>0)lama[c]=Math.max(0,lama[c]-.0026);if(gelo[c]>0)gelo[c]=Math.max(0,gelo[c]-(this.agua&&this.agua[c]?.0016:.0030));if(poca[c]>0)poca[c]=Math.max(0,poca[c]-.0035);if(cinza[c]>0)cinza[c]=Math.max(0,cinza[c]-.0012);if(umi[c]>0)umi[c]=Math.max(0,umi[c]-.00055);}}
}
const W0=f=>f.W;

export {Fluido};
