import {apertureMap,obstacleHeader} from '../mage/visibility.js';
import {portalHeader} from '../caves/portal.js';
import {shadeMap,shadeSource,shadeHeader} from '../mage/shadows.js';
import {bedUniforms,bedCut,bedCuts} from '../fauna/den-view.js';
import {sandBed,stoneReef} from './reef.js';
import {offset as offsetFrom} from '../magic/coordinates.js';
import {marineCuts} from './cuts.js';
import {plantReef} from './kelp.js';
import {seed} from '../world.js';
import {distance,shift} from '../fauna/ecology.js';
import {depthAt} from './depth.js';

// The same ENU grid supplies sand, rooted models and submerged meadow stems.
// Snap to geographical cells so turns and camera motion never reseed a reef.
export const reefModels={seaweed:2.4};
export function reefAt(data,p,lake=false,shore){
  const items=[],j=Math.round(p.lat*111195/6);
  for(let y=j-10;y<=j+10;y++){
    const lat=y*6/111195,scale=Math.max(.0001,Math.cos(lat*Math.PI/180))*111195;
    const mid=Math.round(p.lon*scale/6);
    for(let x=mid-10;x<=mid+10;x++){
      if(seed(x,y,15)>.54)continue;
      const q={lon:x*6/scale,lat},depth=depthAt(data,q,lake,shore);
      if(depth<2.4||depth>52)continue;
      for(let k=0;k<3;k++){
        const a=shift(q,4*seed(x,y,28+k)-2,4*seed(x,y,31+k)-2);
        const kind='seaweed',patch=seed(x,y,100),choice=seed(x,y,120+k);
        const garden=!lake&&depth>4&&patch<.60;
        const form=garden&&k<2?['antler','cups','table','fan','bloom'][Math.floor(choice*5)]:
          patch>.86&&!lake&&k===0?'kelp':choice<.34?'ribbon':choice<.76?'grass':null;
        const palette=(Math.floor(seed(x,y,132)*7)+k)%7;
        if(shore&&shore.shoreDistance(a)<4)continue;
        items.push({...a,kind,form,palette,variation:seed(x,y,52+k),heading:seed(x,y,60+k)*6.283,
          speed:0,phase:seed(x,y,70+k)*6.283,turn:0,alt:-depthAt(data,a,lake,shore),fixed:true});
      }
    }
  }
  return items;
}

const vs=`
in vec3 bedPosition;
in vec3 plant;
uniform vec2 bedOffset;
uniform float seconds;
out vec3 bedFromEye;
out vec3 local;
out vec3 leaf;
void main(){
  vec3 p=bedPosition;
  if(plant.y>0.&&plant.y<5.){
    vec2 q=(p.xy+bedOffset)*.00153398079;
    p.xy+=(plant.y==2.?.75:plant.y==3.?.08:.26)*plant.x*plant.x*vec2(sin(seconds*1.1+q.x*158.+q.y*91.),.63*cos(seconds+q.y*120.));
  }
  local=p;leaf=plant;
  bedFromEye=mat3(czm_model)*(p-czm_inverseModelView[3].xyz);
  gl_Position=czm_modelViewProjection*vec4(p,1.);
}`;
const fs=obstacleHeader+`
${portalHeader}
${shadeHeader}
${shadeSource}
in vec3 bedFromEye;
in vec3 local;
in vec3 leaf;
uniform float seconds;
uniform vec2 bedOffset;
${bedUniforms}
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
  if((leaf.y!=0.||slope>.45)&&hdForeground(mageWindow))discard;
  vec3 sand=vec3(.91,.84,.65)*(.91+.12*grit+.065*ripple);
  vec3 col=mix(sand,vec3(.62,.61,.64),smoothstep(.18,.83,slope));
  if(leaf.y==0.)col*=1.-leaf.z;
  float face=.76+.26*n.z+.16*n.x-.12*n.y;
  if(leaf.y<0.){
    // Basalt layers, cool side faces and a chalky rim in the shallows.
    float strata=speck(vec2(floor(local.z*2.),floor((p.x+p.y)*.6)));
    float chip=speck(floor(p*3.)+floor(local.z*3.));
    vec3 rock=mix(vec3(.106,.112,.247),vec3(.42,.45,.76),.48*leaf.z+.30*strata+.22*chip);
    col=rock*face;
    if(n.z>.5)col=mix(rock,vec3(.58,.68,.72),.24+.23*chip);
  }else if(leaf.y>=9.5){
    int id=int(leaf.y+.5)-10;
    vec3 hue=id==0?vec3(1.,.27,.055):id==1?vec3(1.,.083,.35):
      id==2?vec3(.77,.18,1.):id==3?vec3(.07,.94,1.):
      id==4?vec3(1.,.76,.06):id==5?vec3(1.,.42,.31):vec3(.42,.35,1.);
    float lit=clamp(.62*leaf.x+.49*leaf.z+.4,0.,1.);
    vec3 root=hue*vec3(.37,.25,.47)+vec3(.038,.024,.092);
    vec3 tip=mix(hue,vec3(1.),smoothstep(.78,1.,lit)*.34);
    col=mix(root,tip,lit)*face;
    col+=hue*(id==3?.26:.24)*smoothstep(.26,.97,lit);
    col.r*=1.43;
    col.b+=.085*lit;
  }else if(leaf.y>0.){
    vec3 tip=leaf.y<1.5?mix(vec3(.09,.66,.42),vec3(.64,.71,.12),clamp(leaf.z,0.,1.)):
      leaf.y<2.5?vec3(.65,.94,.075):leaf.y<3.5?vec3(.17,.89,.49):vec3(.16,.77,.77);
    col=mix(vec3(.02,.14,.12),tip,clamp(.25+.71*leaf.x+.32*leaf.z,0.,1.))*face;
  }
  vec2 q=p+.5*vec2(drift,cos(.72*p.y-.42*p.x+.37*seconds));
  float wave=sin(dot(q,vec2(1.7,.41))+.67*seconds)+cos(dot(q,vec2(-.58,1.92))-.53*seconds)
    +.66*sin(dot(q,vec2(1.24,-1.71))+.47*seconds);
  float blur=.17+fwidth(wave)*.6;
  float caustic=exp(-abs(wave)/blur)*.17/blur;
  float deep=smoothstep(25.,92.,-local.z);
  col=mix(col,col*vec3(.51,.64,.79),deep);
  col*=.94+.42*(1.-deep)*caustic+.11*abs(dot(n,normalize(vec3(.52,.46,1.))));
  if(caveEye.w<0.&&caveOpen(bedFromEye))discard;
  if(leaf.y==0.){${bedCut}}
  out_FragColor=vec4(col*mix(groundShadow(bedFromEye),1.,.25+.72*deep),1.);
}`;
export function seabed(C,scene,data,mobile,shore){
  const {context}=scene;
  const shader=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,
    attributeLocations:{bedPosition:0,plant:1}});
  const offset=new C.Cartesian2();
  const cuts=marineCuts();
  let support;
  scene.reefStrike=(q,r,weapon)=>active&&support?cuts.strike(q,r,weapon,support):undefined;
  let reef,coastFrame,anchor,cmd,clock=0,active=false,destroyed=false,level,lakeHere,count=0;
  function rebuild(p,h,lake){
    const cy=Math.round(p.lat*111195/12)*12,lat=cy/111195;
    const scale=Math.max(.0001,Math.cos(lat*Math.PI/180))*111195,cx=Math.round(p.lon*scale/12)*12;
    anchor={lat,lon:cx/scale};level=h;lakeHere=lake;
    offset.x=cx%4096;offset.y=cy%4096;
    const frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(anchor.lon,lat,h));
    const verts=[],indices=[],step=mobile?2:1.5,half=mobile?44:64;
    cuts.reset(anchor,h,step);
    const floor=(x,y)=>-depthAt(data,shift(anchor,x,y),lake,shore);
    const bed=sandBed(verts,indices,floor,step,half,cuts.deformation),sandEnd=verts.length;
    support=bed;
    reef=stoneReef(verts,indices,anchor,bed,mobile,lake,cuts);
    const items=reefAt(data,anchor,lake,shore).filter(p=>{
      const [x,y]=offsetFrom(anchor,p);
      return reef.passage(x,y,0,.16).floor===-Infinity;
    });
    reef.contacts(sandEnd,items);
    count=plantReef(verts,indices,anchor,items.concat(reef.gardens),step,half,mobile,bed,cuts);
    reef.stats.triangles=indices.length/3;
    const vertexBuffer=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:new Float32Array(verts)});
    const indexBuffer=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:new Uint32Array(indices),indexDatatype:C.IndexDatatype.UNSIGNED_INT});
    const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1].map(index=>({index,vertexBuffer,
      componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:index*12}))});
    cmd?.vertexArray.destroy();
    const bounds=C.BoundingSphere.fromVertices(verts,C.Cartesian3.ZERO,6);
    bounds.radius+=1; // animated kelp tips
    cmd=new C.DrawCommand({vertexArray,modelMatrix:frame,shaderProgram:shader,pass:C.Pass.OPAQUE,cull:false,
      boundingVolume:C.BoundingSphere.transform(bounds,frame),
      renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}}),
      uniformMap:{...apertureMap(scene),...shadeMap(scene.globe.material.uniforms),...bedCuts(C,scene,frame),seconds:()=>clock,bedOffset:()=>offset}});
    coastFrame=shore.coastFrame;
  }
  scene.primitives.add({update(f){if(active&&cmd&&f.passes.render)f.commandList.push(cmd);},
    isDestroyed:()=>destroyed,destroy(){destroyed=true;cmd?.vertexArray.destroy();shader.destroy();}});
  function tick(p,h,depth,t,lake,visible=false){
    active=visible||depth>.001;clock=t*.001;
    if(active&&(cuts.dirty||!anchor||distance(anchor,p)>18||Math.abs(h-level)>.35||lakeHere!==lake||coastFrame!==shore.coastFrame))rebuild(p,h,lake);
    scene.reefCount=active?count:0;
  }
  function passage(p,z,r=0){
    if(!active||!reef||lakeHere)return {floor:-Infinity,ceiling:Infinity};
    const room=scene.caves?.net?.marine&&scene.caves.locate(p,z,r);
    if(room)return {floor:room.height,ceiling:room.ceiling,cave:true};
    const [x,y]=offsetFrom(anchor,p);
    return reef.passage(x,y,z,r);
  }
  return {tick,passage,extraDepth:cuts.extra,get stats(){return reef?.stats},get active(){return active},get count(){return count}};
}
