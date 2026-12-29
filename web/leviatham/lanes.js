// Centre lines digitised on the 1040 x 1040 TQ3280 road mask. Units in
// the simulation are metres in the rest frame of the articulated back.
const {hypot,abs,min,max,floor}=Math;
const routes=[
 [[1033,0],[1012,43],[978,121],[960,150],[938,164],[910,169],[893,236],[876,306],[859,399],[814,641],[804,685],[796,720],[762,772],[718,830],[676,873],[655,910],[614,959]],
 [[455,178],[437,232],[411,305],[340,508],[320,578],[312,624],[302,719],[299,748],[285,819],[275,874],[272,956],[272,1040]],
 [[0,803],[102,836],[161,849],[225,864],[275,874],[406,888],[468,891],[565,891],[615,886],[650,879],[676,873],[718,830],[734,830],[791,863],[877,917],[936,950]],
 [[659,236],[708,253],[777,282],[796,289],[876,306],[957,320],[1040,334]],
 [[0,64],[138,70],[178,68],[242,52],[317,31],[391,4],[461,29],[514,46],[610,79],[717,109],[807,133],[884,155],[910,169],[960,174],[1002,182],[1029,181]],
 [[0,678],[84,671],[122,678],[191,687],[265,711],[302,719],[299,748],[285,819],[275,874],[272,956],[272,1040]],
 [[312,156],[374,165],[455,178],[519,198],[579,215]],
 [[0,64],[138,70],[178,68],[242,52],[317,31],[391,4],[461,29],[514,46],[610,79],[717,109],[807,133],[884,155],[910,169],[893,236],[876,306],[859,399],[814,641],[804,685],[796,720],[762,772],[718,830],[676,873],[650,879],[615,886],[565,891],[468,891],[406,888],[275,874],[225,864],[161,849],[102,836],[0,803]]
];
const point=([u,v])=>[3000+u*2.5,-1300+v*2.5];
const clamp=(x,a,b)=>min(b,max(a,x));
export function lanes(road){
 const lanes=[];
 for(const [line,path] of routes.entries())for(let direction=0;direction<2;direction++){
   const pts=path.map(point);
   if(direction)pts.reverse();
   const samples=[];
   for(let j=1;j<pts.length;j++){
     const [x,z]=pts[j-1],dx=pts[j][0]-x,dz=pts[j][1]-z;
     const m=Math.ceil(hypot(dx,dz)/3);
     for(let k=0;k<m;k++)samples.push([x+dx*k/m,z+dz*k/m]);
   }
   samples.push(pts.at(-1));
   const at=i=>samples[clamp(i,0,samples.length-1)];
   const mid=samples.map((_,i)=>{
     let x=0,z=0;
     const w=min(6,i,samples.length-1-i);
     for(let k=-w;k<=w;k++){x+=at(i+k)[0];z+=at(i+k)[1]}
     return [x/(2*w+1),z/(2*w+1)];
   });
   let length=0;
   const nodes=[];
   for(let i=0;i<mid.length;i++){
     let [x,z]=mid[i];
     const [ax,az]=mid[max(i-3,0)],[bx,bz]=mid[min(i+3,mid.length-1)];
     const span=hypot(bx-ax,bz-az),u=(bx-ax)/span,v=(bz-az)/span;
     const across=abs(x-5092+.19*z),bridge=across<16&&abs(z)<370;
     const width=bridge?4.6+1.1*clamp((355-abs(z))/75,0,1):line===7?(z< -870?3.25:z<840?4.6:4.1):[4.6,4.1,4.1,5,3.25,4.1,5,4.1][line];
     x+=width*v;z-=width*u;
     x=clamp(x,3000.1,5599.9);z=clamp(z,-1299.9,1299.9);
     const ix=floor((x-3000)/5),iz=floor((z+1300)/5);
     let y=0,best=Infinity;
     for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
       if(ix+a<0||ix+a>=520||iz+b<0||iz+b>=520)continue;
       const h=road[ix+a+(iz+b)*520],d=a*a+b*b;
       if(h>1112&&d<best){y=h;best=d}
     }
     if(!y)y=nodes.at(-1)?.y||1130;
     if(bridge){
       const t=abs((z-.19*(x-5092))/Math.hypot(1,.19));
       if(t<356)y=max(y,1150-max(0,t-303)*.14);
     }
     if(abs(x-3948+.326*(z+277))<24&&abs(z+277)<272)y=max(y,1142.5);
     if(i)length+=hypot(x-nodes[i-1].x,z-nodes[i-1].z);
     nodes.push({x,z,y,d:length,u,v,best});
   }
   for(let i=0;i<nodes.length;i++){
     const a=nodes[max(0,i-1)],b=nodes[min(nodes.length-1,i+1)];
     nodes[i].slope=clamp((b.y-a.y)/max(1,b.d-a.d),-.18,.18);
   }
   function sample(d){
     let lo=0,hi=nodes.length-1;
     while(hi-lo>1){const k=(hi+lo)>>1;if(nodes[k].d<=d)lo=k;else hi=k}
     const a=nodes[lo],b=nodes[hi],f=clamp((d-a.d)/(b.d-a.d),0,1),mix=k=>a[k]+(b[k]-a[k])*f;
     return {x:mix('x'),y:mix('y')+.12,z:mix('z'),yaw:Math.atan2(mix('u'),mix('v')),slope:mix('slope')};
   }
   const nearest=(x,z)=>nodes.reduce((a,b)=>hypot(b.x-x,b.z-z)<hypot(a.x-x,a.z-z)?b:a);
   lanes.push({line,direction,nodes,length,sample,nearest});
 }
 return lanes;
}
