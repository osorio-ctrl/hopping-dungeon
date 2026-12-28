import {seed} from '../world.js';
import {distance,shift} from '../fauna/ecology.js';
import {depthAt} from './depth.js';

// The same ENU grid supplies sand, rooted models and submerged meadow stems.
// Snap to geographical cells so turns and camera motion never reseed a reef.
export const reefModels={
 'brain-coral':1.4,'table-coral':2.65,'elkhorn-coral':2.1,'staghorn-coral':1.75,
 'sea-fan-coral':2.3,'sea-pen-coral':1.38,'sea-anemone':.92,'purple-sea-urchin':.45,
 'orange-starfish':.51,seaweed:2.4
};
export function reefAt(data,p,lake=false,shore){
  const items=[],j=Math.round(p.lat*111195/6);
  const reef=!lake&&Math.abs(p.lat)<34;
  for(let y=j-10;y<=j+10;y++){
    const lat=y*6/111195,scale=Math.max(.0001,Math.cos(lat*Math.PI/180))*111195;
    const mid=Math.round(p.lon*scale/6);
    for(let x=mid-10;x<=mid+10;x++){
      if(seed(x,y,15)>.48)continue;
      const q={lon:x*6/scale,lat},depth=depthAt(data,q,lake,shore);
      if(depth<2.4)continue;
      const options=lake?['seaweed']:depth>52?
        ['sea-fan-coral','sea-pen-coral','sea-anemone','purple-sea-urchin','orange-starfish','staghorn-coral']:
        reef?Object.keys(reefModels):['seaweed','seaweed','sea-anemone','sea-pen-coral','orange-starfish','purple-sea-urchin'];
      for(let k=0;k<3;k++){
        const a=shift(q,4*seed(x,y,28+k)-2,4*seed(x,y,31+k)-2);
        const kind=options[Math.floor(seed(x,y,48+k)*options.length)];
        if(shore&&shore.shoreDistance(a)<4)continue;
        items.push({...a,kind,variation:seed(x,y,52+k),heading:seed(x,y,60+k)*6.283,
          speed:0,phase:seed(x,y,70+k)*6.283,turn:0,alt:-depthAt(data,a,lake,shore),fixed:true});
      }
    }
  }
  return items;
}

const vs=`
in vec3 bedPosition;
in vec3 plant;
uniform float seconds;
out vec3 local;
out vec3 leaf;
void main(){
  vec3 p=bedPosition;
  p.xy+=plant.x*plant.x*vec2(.19*sin(seconds*1.1+p.x*.4+p.y*.29),.12*cos(seconds+p.y*.3));
  local=p;leaf=plant;
  gl_Position=czm_modelViewProjection*vec4(p,1.);
}`;
const fs=`
in vec3 local;
in vec3 leaf;
uniform float seconds;
uniform vec2 bedOffset;
float speck(vec2 p){return fract(52.982*fract(dot(floor(p),vec2(.06711,.00584))));}
void main(){
  vec2 p=local.xy+bedOffset;
  // Filter out details smaller than a pixel, especially at grazing angles.
  float footprint=length(fwidth(p));
  float grit=mix(speck(p*35.),.5,smoothstep(.016,.052,footprint));
  float drift=sin(dot(p,vec2(.21,.49)))+.54*sin(dot(p,vec2(-.83,.17)));
  float ripple=sin(p.x*4.+p.y*2.+drift*2.)*(1.-smoothstep(.18,.78,footprint));
  vec3 n=normalize(cross(dFdx(local),dFdy(local)));
  float slope=1.-abs(n.z);
  vec3 sand=vec3(.69,.61,.44)*(.88+.10*grit+.08*ripple);
  vec3 col=mix(sand,vec3(.19,.31,.24)*(.76+.38*grit),smoothstep(.035,.19,slope));
  if(leaf.y>0.)col=mix(vec3(.022,.115,.085),mix(vec3(.16,.55,.25),vec3(.49,.58,.13),leaf.z),.22+.78*leaf.x);
  vec2 q=p+.5*vec2(drift,cos(.72*p.y-.42*p.x+.37*seconds));
  float wave=sin(dot(q,vec2(1.7,.41))+.67*seconds)+cos(dot(q,vec2(-.58,1.92))-.53*seconds)
    +.66*sin(dot(q,vec2(1.24,-1.71))+.47*seconds);
  float blur=.17+fwidth(wave)*.6;
  float caustic=exp(-abs(wave)/blur)*.17/blur;
  float deep=smoothstep(25.,92.,-local.z);
  col=mix(col,col*vec3(.51,.64,.79),deep);
  col*=.89+.36*(1.-deep)*caustic+.11*abs(dot(n,normalize(vec3(.52,.46,1.))));
  out_FragColor=vec4(col,1.);
}`;
export function seabed(C,scene,data,mobile,shore){
  const {context}=scene;
  const shader=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,
    attributeLocations:{bedPosition:0,plant:1}});
  const offset=new C.Cartesian2();
  let coastFrame,anchor,cmd,clock=0,active=false,destroyed=false,level,lakeHere,items=[];
  function rebuild(p,h,lake){
    const cy=Math.round(p.lat*111195/12)*12,lat=cy/111195;
    const scale=Math.max(.0001,Math.cos(lat*Math.PI/180))*111195,cx=Math.round(p.lon*scale/12)*12;
    anchor={lat,lon:cx/scale};level=h;lakeHere=lake;
    offset.x=cx%4096;offset.y=cy%4096;
    const frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(anchor.lon,lat,h));
    const verts=[],indices=[],step=mobile?2:1.5,half=mobile?44:64;
    const floor=(x,y)=>-depthAt(data,shift(anchor,x,y),lake,shore);
    for(let y=-half;y<=half;y++)for(let x=-half;x<=half;x++){
      const k=verts.length/6;
      verts.push(x*step,y*step,floor(x*step,y*step),0,0,0);
      if(y<half&&x<half){
        const a=k+half*2+1;
        indices.push(k,k+1,a,a,k+1,a+1);
      }
    }
    // Segmented ribbons of eelgrass and tall kelp in separate colonies.
    for(let x=-15;x<=15;x++)for(let y=-15;y<=15;y++){
      const i=cx/4+x,j=cy/4+y;
      const site=floor(4*x,4*y);
      if(seed(i,j,5)>.39||site< -48||site> -1.5)continue;
      const tall=site< -5&&seed(i,j,4)<.17;
      for(let m=0;m<(mobile?6:12);m++){
        const a=x*4+seed(i,j,311+m)*3-1.5,b=y*4+seed(i,j,91+m)*3-1.5;
        const z=floor(a,b)-.12,angle=seed(i,j,53+m)*6.283,shade=seed(i,j,77+m);
        const size=(tall?3.7:1.22)*(.5+shade*.65);
        for(let n=0;n<=3;n++){
          const f=n/3,w=(tall?.14:.047)*(1-.91*f),k=verts.length/6;
          for(const sign of [-1,1])verts.push(a+w*Math.cos(angle)*sign+f*f*.23,b+w*Math.sin(angle)*sign,z+size*f,f,1,shade);
          if(n)indices.push(k-2,k-1,k,k,k-1,k+1);
        }
      }
    }
    const vertexBuffer=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:new Float32Array(verts)});
    const indexBuffer=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:new Uint32Array(indices),indexDatatype:C.IndexDatatype.UNSIGNED_INT});
    const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1].map(index=>({index,vertexBuffer,
      componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:index*12}))});
    cmd?.vertexArray.destroy();
    cmd=new C.DrawCommand({vertexArray,modelMatrix:frame,shaderProgram:shader,pass:C.Pass.OPAQUE,cull:false,
      renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}}),
      uniformMap:{seconds:()=>clock,bedOffset:()=>offset}});
    coastFrame=shore.coastFrame;items=reefAt(data,anchor,lake,shore);
  }
  scene.primitives.add({update(f){if(active&&cmd&&f.passes.render)f.commandList.push(cmd);},
    isDestroyed:()=>destroyed,destroy(){destroyed=true;cmd?.vertexArray.destroy();shader.destroy();}});
  function tick(p,h,depth,t,lake){
    active=depth>.001;clock=t*.001;
    if(active&&(!anchor||distance(anchor,p)>18||Math.abs(h-level)>.35||lakeHere!==lake||coastFrame!==shore.coastFrame))rebuild(p,h,lake);
    scene.reef=active?items:null;
  }
  return {tick,get active(){return active},get count(){return items.length}};
}
