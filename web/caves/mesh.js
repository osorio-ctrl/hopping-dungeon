import {obstacleHeader} from '../mage/visibility.js';
import {attachRim} from './rim.js';
// Emit the exposed boundary of the air volume. Neighbouring galleries
// share an opening rather than intersecting opaque tubes.
export function shell(net,sample){
  const {step,cells,rand,marine}=net;
  // Emit directly into upload storage. Avoid repeatedly growing two
  // boxed arrays and converting millions of numbers on the arrival frame.
  let v=new Float32Array(Math.max(96,cells.size*144)),iBuf=new Uint32Array(v.length/4);
  let vi=0,ii=0;
  const edges=[];
  const vertices={
    get length(){return vi},
    push(x,y,z,m,l,t){
      if(vi+6>v.length){const next=new Float32Array(v.length*2);next.set(v);v=next}
      v[vi++]=x;v[vi++]=y;v[vi++]=z;v[vi++]=m;v[vi++]=l;v[vi++]=t;
    }
  };
  const indices={
    push(a,b,c,d,e,f,g,h,j,k,l,m){
      if(ii+12>iBuf.length){const next=new Uint32Array(iBuf.length*2);next.set(iBuf);iBuf=next}
      iBuf[ii++]=a;iBuf[ii++]=b;iBuf[ii++]=c;iBuf[ii++]=d;iBuf[ii++]=e;iBuf[ii++]=f;
      if(g!==undefined){
        iBuf[ii++]=g;iBuf[ii++]=h;iBuf[ii++]=j;iBuf[ii++]=k;iBuf[ii++]=l;iBuf[ii++]=m;
      }
    }
  };
  let drips=0,columns=0,pools=0,breakdown=0;
  const axes=[[1,0,1],[-1,0,-1],[0,1,1024],[0,-1,-1024]];
  for(const c of cells.values()){
    const {x,y,i,j,floor,ceiling,ground,light}=c,half=step*.5;
    const grain=rand(i,j,12);
    function quad(x,y,z,a,b,u,v,material,shade=1,fall=0){
      const k=vertices.length/6;
      const corner=(x,y,z)=>vertices.push(x,y,z,material,fall?Math.max(0,ceiling-floor-.74):(material===8?1:light)*shade,fall||(.2+grain*.7)*shade);
      corner(x,y,z);corner(x+a,y+b,z);corner(x+a,y+b+u,z+v);corner(x,y+u,z+v);
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    function box(px,py,z,size,h,id,fall=0){
      const a=px-size/2,b=py-size/2;
      quad(a,b,z+h,size,0,size,0,id,1,fall);
      quad(a,b,z,size,0,size,0,id,.68,fall);
      for(const d of [0,size]){
        quad(a+d,b,z,0,size,0,h,id,.89,fall);
        quad(a,b+d,z,size,0,0,h,id,.95,fall);
      }
    }
    const material=c.sediment==='sand'?1:c.sediment==='silt'?2:3;
    const pool=Number.isFinite(c.pool)&&c.pool>floor;
    if(pool)pools++;
    quad(x-half,y-half,floor,step,0,step,0,material);
    if(c.shelf){
      const {bottom,top}=c.shelf;
      quad(x-half,y-half,top,step,0,step,0,0);
      quad(x-half,y-half,bottom,step,0,step,0,0,.39);
      for(const [dx,dy,d] of axes)if(!net.neighbour(c,d)?.shelf)
        quad(x+(dx-dy)*half,y+(dy-dx)*half,bottom,dy*step,dx*step,0,top-bottom,0,.77);
    }
    if(c.cap)quad(x-half,y-half,ground,step,0,step,0,8);
    if(!c.open)quad(x-half,y-half,ceiling,step,0,step,0,0,.69);
    const top=c.open?Math.max(ground,floor):ceiling;
    let edge=false;
    for(const [dx,dy,d] of axes){
      const near=net.neighbour(c,d);
      const wall=(lo,hi,shade=1)=>{
        if(hi<=lo)return;
        quad(x+(dx-dy)*half,y+(dy-dx)*half,lo,dy*step,dx*step,0,hi-lo,0,shade);
      };
      const border=(c.open||c.cap)&&!near?.open&&!near?.cap;
      if(border)edges.push({c,near,dx,dy,d});
      if(c.cap&&!border){
        const lower=near?.open?ceiling:Math.max(ceiling,(near?.ground??c.land)-(near?.cap?0:.45));
        if(ground>lower)quad(x+(dx-dy)*half,y+(dy-dx)*half,lower,dy*step,dx*step,0,ground-lower,8,.82);
      }
      if(!near){
        edge=true;
        if(!c.open)wall(floor,top);
        continue;
      }
      if(near.floor>floor)wall(floor,c.open?near.floor:Math.min(top,near.floor),.85);
      if(!c.open&&near.ceiling<top)wall(Math.max(floor,near.ceiling),top,.93);
    }
    c.spire=c.pendant=c.radius=0;
    if(c.ore){
      const n=c.ore;
      n.from=vertices.length;
      for(const [a,b,z,w,,h,id] of n.blocks)box(a,b,z-h/2,w,h,id);
      n.to=vertices.length;
    }
    if(c.pier){
      c.radius=step*.48;c.spire=c.shelf.bottom-floor;
      box(x,y,floor,2*c.radius,c.spire,0);
    }
    if(c.core||c.shelf||c.ore)continue;
    if(c.broken){
      breakdown++;
      for(let n=0;n<5;n++){
        const a=rand(i,j,100+n),b=rand(i,j,105+n);
        box(x+(a-.5)*half,y+(b-.5)*half,floor-.04,.28+.55*a,.24+b*.45,7,-c.broken);
      }
    }else if(!c.open&&(edge||c.risk>.74)&&grain>.43){
      box(x,y,floor-.04,step*(.32+.28*grain),.12+.24*grain,3);
    }
    // A common drip line creates a narrow pendant and a wider rising
    // cone. Flooded examples are relics from an earlier dry phase.
    if(c.open||c.broken||c.water<.32||rand(i,j,67)>(edge?.39:.095))continue;
    drips++;
    const span=ceiling-floor,h=Math.min(span*.57,(.66+2.55*grain)*(step>3?c.cap?5:2.8:1));
    const joined=span<10&&rand(i,j,31)<.115;
    if(joined)columns++;
    const w=Math.min(step*.73,.34+.17*h),rise=joined?span-h:Math.min(span-h-.2,h*(.18+rand(i,j,32)*.63));
    const tiers=step>3?6:4;
    for(let n=0;n<tiers;n++){
      const t=n/tiers;
      box(x,y,ceiling-h*(n+1)/tiers,w*(1-.81*t),h/tiers,4);
      box(x,y,floor+rise*t,w*1.25*(1-.78*t),rise/tiers,5);
    }
    c.spire=rise;c.pendant=h;c.radius=w*.63;
  }
  const refresh=attachRim(edges,step,vertices,indices,sample);
  return {refresh,vertices:v.subarray(0,vi),indices:iBuf.subarray(0,ii),drips,columns,pools,breakdown};
}

export const vertex=`
in vec3 rockPosition,detail;
uniform float caveTime;
out vec3 stone,eye;
flat out vec3 layer;
void main(){
  stone=rockPosition;
  if(detail.z<0.){
    float t=max(0.,caveTime+detail.z);
    float impact=sqrt(detail.y/4.9),bounce=max(0.,t-impact);
    stone.z+=max(0.,detail.y-4.9*t*t)+max(0.,bounce*(1.65-4.9*bounce));
  }
  eye=(czm_modelView*vec4(stone,1.)).xyz;
  gl_Position=czm_projection*vec4(eye,1.);
  layer=detail.z<0.?vec3(detail.x,.08,.3):detail;
}`;
export const fragment=`
${obstacleHeader}
uniform float floorOffset;
uniform vec4 sectionLens;
in vec3 stone,eye;
flat in vec3 layer;
uniform float caveTime,caveSun,subsea;
float noiseStone(vec3 p){
  p=fract(floor(p)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void main(){
  vec3 n=normalize(cross(dFdx(stone),dFdy(stone)));
  int id=int(layer.x+.5);
  if(sectionLens.w>.5){
    vec3 delta=stone-sectionLens.xyz;
    if(delta.z>-.96&&dot(delta.xy,czm_inverseModelView[3].xy-sectionLens.xy)>0.||delta.z>2.8)discard;
  }else if((abs(n.z)<.55||stone.z>czm_inverseModelView[3].z-floorOffset+.08)&&hdForeground(mageWindow))discard;
  float band=floor(stone.z*2.+.095*stone.x+.043*stone.y+.54*sin(stone.y*.45));
  float strata=noiseStone(vec3(band,2.,5.));
  float grit=noiseStone(stone*3.);
  float wet=.5+.5*sin(stone.x*.67+stone.y*.3);
  vec3 rock=mix(vec3(.27,.245,.296),vec3(.61,.466,.38),strata*.63+.29*grit);
  float bed=.5+.23*sin(stone.x*.32+stone.y*.14)+.18*sin(stone.y*.62-grit)+.12*grit;
  if(id>=1&&id<=3){
    rock=mix(vec3(.24,.24,.26),vec3(.46,.382,.304),bed*.71+grit*.21+(id==1?.12:id==2?-.1:0.));
  }
  if(id==7)rock=vec3(.39,.34,.32)*(.72+.43*grit);
  if(id==4||id==5)rock=mix(vec3(.46,.40,.34),vec3(.78,.73,.61),strata);
  if(id==8||id==0){
    float moss=smoothstep(.63,.88,bed+.19*grit+.12*n.z)*layer.y;
    rock=mix(rock,vec3(.184,.286,.18)*(.62+.58*grit),moss);
  }
  float d=length(eye);
  float direct=layer.y*(.24+.93*caveSun)*(.82+.23*n.z+.16*n.x-.11*n.y);
  float lamp=.76/(1.+.008*d*d);
  vec3 col=rock*(.82+.13*grit+.17*max(0.,layer.z));
  col*=vec3(.115,.173,.265)+direct*vec3(.84,.94,1.)+lamp*vec3(1.,.81,.55);
  col+=vec3(.028,.075,.085)*wet*lamp;
  if(id>=10){
    vec3 ore=id==10?vec3(.75,.76,.84):id==11?vec3(1.,.44,.16):id==12?vec3(1.,.76,.08):
      id==13?vec3(.32,.91,1.):id==14?vec3(.06,.95,.56):id==15?vec3(1.,.09,.24):vec3(.18,.32,1.);
    float glint=pow(max(0.,dot(reflect(normalize(eye),normalize(cross(dFdx(eye),dFdy(eye)))),normalize(vec3(-.45,.6,.66)))),10.);
    col=ore*(.54+lamp*.55+direct*.3)*(.8+.15*n.x+.22*n.z+.14*grit)+.39*glint;
  }
  if(subsea>.5)col=mix(col,col.bgr*vec3(.65,1.,1.27),.63);
  col+=vec3(.056,.109,.157)*smoothstep(14.,100.,d)*(.28+.72*layer.y);
  out_FragColor=vec4(col,1.);
}`;
