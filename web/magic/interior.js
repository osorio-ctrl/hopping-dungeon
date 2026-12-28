import {offset,point} from './field.js';
import {spring} from './walls.js';
import {shadeMap,shadeHeader,shadeSource} from '../mage/shadows.js';
import {aperture} from '../mage/visibility.js';

// One row per local stamp. Coordinates are relative to the spell field in
// east/north metres with absolute altitude. A cut subtracts only its arch.
export const volumeSource=`
void wallMaterial(inout vec3 paint,vec3 p,float own,float upFacing,sampler2D stamps,float count,float clock){
  if(count<.5||max(abs(p.x),abs(p.y))>155.)return;
  for(int i=0;i<256;i++){
    if(float(i)>=count)break;
    if(float(i)==own)continue;
    vec4 a=texelFetch(stamps,ivec2(0,i),0);
    vec3 v=p-a.xyz;
    vec4 b=texelFetch(stamps,ivec2(1,i),0);
    if(b.z>0.){
      float u=dot(v.xy,b.xy),side=dot(v.xy,vec2(b.y,-b.x));
      float pad=own<0.?.025:-.012;
      float arch=length(vec2(side,max(0.,v.z-${spring})));
      if(arch<a.w+pad&&v.z>=-pad&&u>=-pad&&u<=b.z+pad)discard;
    }else{
      float d=length(v)/a.w;
      if(d>=1.||(v.z>0.&&upFacing>.72))continue;
      float n=fract(52.982*fract(dot(floor(p*9.),vec3(.06711,.00584,.0341))));
      float k=1.-smoothstep(.48,.99,d+.14*(n-.5));
      if(b.x==1.){
        vec3 ember=vec3(1.4,.23,.015)*b.w*max(0.,n-.42+.23*sin(clock*9.+n*35.));
        paint=mix(paint,vec3(.055,.032,.043)*(.5+n)+ember,k);
      }else if(b.x==2.)paint=mix(paint,paint*vec3(.34,.55,.76)+vec3(.02,.05,.07),k);
      else if(b.x==3.)paint=mix(paint,vec3(.34,.72,.95)*(.7+.35*n),k);
      else paint*=1.-.25*k;
    }
  }
}`;

// Tessellate the inside skin independently of the DEM. Clip the lining
// against the original surface, including the far exit of a thin ridge.
export function lining(anchor,walls,height){
  const vertices=[];
  walls.forEach((e,id)=>{
    if(!e.length)return;
    const [x,y]=offset(anchor,e),s=Math.sin(e.dir),c=Math.cos(e.dir);
    const ring=[],r=e.r,segments=16;
    for(let i=0;i<=segments;i++){
      const a=i*Math.PI/segments;
      ring.push([r*Math.cos(a),spring+r*Math.sin(a)]);
    }
    ring.push([-r,0]);
    for(let i=1;i<=12;i++)ring.push([-r+2*r*i/12,0]);
    const n=Math.ceil(e.length/.42);
    function slice(u){
      const vertex=([v,z])=>{
        const a=x+s*u+c*v,b=y+c*u-s*v,q=point(anchor,a,b);
        const top=height(q.lon,q.lat);
        return [a,b,e.z+z,Number.isFinite(top)?top:e.z-1,id];
      };
      const row=ring.map(vertex);
      if(u===0||u===e.length){
        const mid=vertex([0,spring*.65]);
        row.forEach((p,i)=>vertices.push(...p,...row[(i+1)%row.length],...mid));
      }
      return row;
    }
    let last=slice(0);
    for(let j=1;j<=n;j++){
      const row=slice(j===n?e.length:e.length*j/n);
      for(let i=0;i<row.length;i++){
        const k=(i+1)%row.length;
        vertices.push(...last[i],...last[k],...row[i],...row[i],...last[k],...row[k]);
      }
      last=row;
    }
  });
  return new Float32Array(vertices);
}

export function interiors(C,scene,u,field,height){
  const {context,globe}=scene;
  const data=new Float32Array(8*256),source={width:2,height:256,arrayBufferView:data};
  u.wallMap=new C.Texture({context,source,flipY:false,pixelDatatype:C.PixelDatatype.FLOAT,
    sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
  let cmd,shader,revision=-1,key='',refresh=true,last=0;
  const off=globe.tileLoadProgressEvent.addEventListener(n=>{if(!n)refresh=true});
  function build(frame){
    cmd?.vertexArray.destroy();cmd=null;
    if(!field.cuts.length)return;
    const mesh=lining(field.anchor,field.walls,height);
    if(!mesh.length)return;
    const buffer=C.Buffer.createVertexBuffer({context,typedArray:mesh,usage:C.BufferUsage.STATIC_DRAW});
    const vertexArray=new C.VertexArray({context,attributes:[4,1].map((n,i)=>({
      index:i,vertexBuffer:buffer,componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,
      strideInBytes:20,offsetInBytes:i*16}))});
    shader??=C.ShaderProgram.fromCache({context,attributeLocations:{positionAndTop:0,slot:1},
      vertexShaderSource:`
        in vec4 positionAndTop;in float slot;
        out vec4 local;out vec3 eye;flat out float own;
        void main(){
          local=positionAndTop;own=slot;
          eye=(czm_modelView*vec4(local.xyz,1.)).xyz;
          gl_Position=czm_projection*vec4(eye,1.);
        }`,
      fragmentShaderSource:`
        in vec4 local;in vec3 eye;flat in float own;
        uniform vec4 mageWindow;uniform sampler2D wallMap;uniform float wallCount,surfTime;
        ${aperture}
${shadeHeader}
${shadeSource}
        ${volumeSource}
        void main(){
          if(local.z>local.w+.07||betweenMageAndEye(eye,mageWindow))discard;
          vec3 p=local.xyz,n=normalize(cross(dFdx(p),dFdy(p)));
          float grit=fract(sin(dot(floor(p*5.),vec3(17.7,21.3,3.6)))*349.7);
          float seam=step(.89,fract(p.z*2.+sin(p.x*.9+p.y)*.24));
          float lamp=1./(1.+dot(eye,eye)*.016);
          vec3 rock=mix(vec3(.17,.145,.16),vec3(.47,.386,.315),grit);
          rock*=(.56+.24*abs(n.z)+.65*lamp)*(1.-.36*seam);
          wallMaterial(rock,p,own,0.,wallMap,wallCount,surfTime);
          out_FragColor=vec4(rock*groundShadow(czm_inverseViewRotation*eye),1.);
        }`});
    cmd=new C.DrawCommand({vertexArray,shaderProgram:shader,count:mesh.length/5,modelMatrix:frame,
      pass:C.Pass.OPAQUE,cull:false,renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true}),
      uniformMap:{...shadeMap(u),mageWindow:()=>u.mageWindow,wallMap:()=>u.wallMap,wallCount:()=>u.wallCount,surfTime:()=>u.surfTime}});
  }
  scene.primitives.add({update(f){if(cmd&&u.wallCount&&f.passes.render)f.commandList.push(cmd)},
    isDestroyed:()=>false,destroy(){off();cmd?.vertexArray.destroy();shader?.destroy()}});
  return function sync(frame,time){
    u.wallCount=field.walls.length;
    if(!u.wallCount){key='';return}
    if(revision!==field.revision){
      revision=field.revision;
      field.walls.forEach((e,i)=>{
        const [x,y]=offset(field.anchor,e);
        data.set([x,y,e.z,e.r,e.length?Math.sin(e.dir):e.stain,e.length?Math.cos(e.dir):0,e.length||0,e.burn||0],8*i);
      });
      u.wallMap.copyFrom({source});
    }
    if(field.edits.some(e=>e.rise<1))refresh=true;
    const next=field.anchor.lon+'/'+field.anchor.lat+'/'+field.walls.map(e=>e.length?[e.lon,e.lat,e.dir,e.length,e.z,e.r].join(','):'-').join('/');
    if(next!==key||field.cuts.length&&time-last>.65&&refresh){
      key=next;last=time;refresh=false;build(frame);
    }
  };
}
