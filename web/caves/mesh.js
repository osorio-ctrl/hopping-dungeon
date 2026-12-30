// Emit the exposed boundary of the air volume. Neighbouring galleries
// share an opening rather than intersecting opaque tubes.
export function shell(net){
  const {step,cells,rand,marine}=net;
  const vertices=[],indices=[];
  let drips=0,columns=0,pools=0,breakdown=0;
  const axes=[[1,0,1],[-1,0,-1],[0,1,1024],[0,-1,-1024]];
  for(const c of cells.values()){
    const {x,y,i,j,floor,ceiling,ground,light}=c,half=step*.5;
    const grain=rand(i,j,12);
    function quad(x,y,z,a,b,u,v,material,shade=1,fall=0){
      const k=vertices.length/6;
      const corner=(x,y,z)=>vertices.push(x,y,z,material,fall?Math.max(0,ceiling-floor-.74):light*shade,fall||(.2+grain*.7)*shade);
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
    const pool=!marine&&!c.open&&!c.core&&c.water>.76&&c.sediment==='silt';
    if(pool)pools++;
    quad(x-half,y-half,floor,step,0,step,0,pool?6:material);
    if(!c.open)quad(x-half,y-half,ceiling,step,0,step,0,0,.69);
    const top=c.open?Math.max(ground+.32,floor+.04):ceiling;
    let edge=false;
    for(const [dx,dy,d] of axes){
      const near=net.neighbour(c,d);
      const wall=(lo,hi,shade=1)=>{
        if(hi<=lo)return;
        quad(x+(dx-dy)*half,y+(dy-dx)*half,lo,dy*step,dx*step,0,hi-lo,0,shade);
      };
      if(!near){edge=true;wall(floor,top);continue}
      if(near.floor>floor)wall(floor,Math.min(top,near.floor),.85);
      if(near.ceiling<top)wall(Math.max(floor,near.ceiling),top,.93);
    }
    c.spire=c.pendant=c.radius=0;
    if(c.core)continue;
    if(c.broken){
      breakdown++;
      for(let n=0;n<5;n++){
        const a=rand(i,j,100+n),b=rand(i,j,105+n);
        box(x+(a-.5)*half,y+(b-.5)*half,floor-.04,.28+.55*a,.24+b*.45,7,-c.broken);
      }
    }else if((edge||c.risk>.74)&&grain>.43){
      box(x,y,floor-.04,step*(.32+.28*grain),.12+.24*grain,3);
    }
    // A common drip line creates a narrow pendant and a wider rising
    // cone. Flooded examples are relics from an earlier dry phase.
    if(c.open||c.broken||c.water<.32||rand(i,j,67)>(edge?.39:.095))continue;
    drips++;
    const span=ceiling-floor,h=Math.min(span*.57,(.66+2.55*grain)*(step>3?2.8:1));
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
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),drips,columns,pools,breakdown};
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
in vec3 stone,eye;
flat in vec3 layer;
uniform float caveTime,caveSun,subsea;
float noiseStone(vec3 p){return fract(52.982*fract(dot(floor(p),vec3(.06711,.00584,.0341))));}
void main(){
  vec3 n=normalize(cross(dFdx(stone),dFdy(stone)));
  int id=int(layer.x+.5);
  float band=floor(stone.z*2.+.095*stone.x+.043*stone.y+.54*sin(stone.y*.45));
  float strata=noiseStone(vec3(band,2.,5.));
  float grit=noiseStone(stone*3.);
  float wet=.5+.5*sin(stone.x*.67+stone.y*.3);
  vec3 rock=mix(vec3(.27,.245,.296),vec3(.61,.466,.38),strata*.63+.29*grit);
  if(id==1)rock=vec3(.65,.48,.315);
  if(id==2)rock=vec3(.31,.258,.24);
  if(id==3||id==7)rock=vec3(.39,.34,.32)*(.72+.43*grit);
  if(id==4||id==5)rock=mix(vec3(.76,.602,.44),vec3(.98,.93,.78),strata);
  if(id==6)rock=vec3(.075,.36,.39)*(.94+.12*sin(caveTime*2.+stone.x*4.+stone.y*5.));
  float d=length(eye);
  float direct=layer.y*(.24+.93*caveSun)*(.82+.23*n.z+.16*n.x-.11*n.y);
  float lamp=1.22/(1.+.011*d*d);
  vec3 col=rock*(.82+.13*grit+.17*max(0.,layer.z));
  col*=vec3(.05,.081,.137)+direct*vec3(.84,.94,1.)+lamp*vec3(1.,.81,.55);
  col+=vec3(.028,.075,.085)*wet*lamp;
  if(subsea>.5)col=mix(col,col.bgr*vec3(.65,1.,1.27),.63);
  out_FragColor=vec4(col,1.);
}`;
