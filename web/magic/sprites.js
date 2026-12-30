import {waterScreen} from '../water/screen.js';
import {lightUniforms,fireSource} from './surface.js';
import {offset,point} from './field.js';
import {flameAlpha} from './combustion.js';
import {clamp} from '../world.js';

// Premultiplied alpha permits dark soot and luminous fire in one draw.
// The water normals are reconstructed on the surface of each drop.
const fragmentShaderSource=`
in vec4 props;
in vec3 wetLight;
in vec3 sunlight;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 h=fract(sin(dot(i,vec2(17.73,51.61))+vec4(0.,17.73,51.61,69.34))*4199.);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float rr=dot(p,p);
  if(rr>1.)discard;
  float k=props.x,t=props.y,a=props.z,phase=props.w;
  float edge=1.-smoothstep(.65,1.,rr);
  vec3 c;
  // Ultimate Wizard · palco.js. The fluid depth controls the same
  // stepped colour ramps, with the globe supplying light and occlusion.
  if(k>6.5){
    float n=noise(p*2.+phase),h=t*(.74+.5*n);
    if(k<7.5){
      c=h>=1.30?vec3(.50,.80,1.):h>=1.10?vec3(.80,.95,1.):
        h>=.98?vec3(1.,.96,.80):h>=.76?vec3(1.,.85,.45):
        h>=.56?vec3(.98,.64,.22):h>=.38?vec3(.92,.40,.12):
        h>=.24?vec3(.74,.20,.08):h>=.13?vec3(.50,.10,.07):vec3(.24,.05,.07);
      a*=h<.13?.42:h<.24?.78:1.;
    }else if(k<8.5){
      c=h>.62&&n>.55?vec3(.90,.98,1.):h>.42?vec3(.42,.74,.98):
        h>.22?vec3(.22,.50,.86):vec3(.12,.30,.62);
      c+=wetLight*.3;
      a*=h>.62?.95:h>.42?.90:h>.22?.84:.62;
    }else if(k<9.5){
      c=vec3(.80,.94,.94);
      a*=h*2.3<.14?0.:h*2.3<.30?.13:h*2.3<.55?.20:.28;
    }else if(k<10.5){
      float s=h>.70?(n>.55?1.:.84):h>.40?(n>.5?.80:.64):.54;
      c=vec3(.90,.67,.37)*s+wetLight*.14;
      a*=h>.70?.94:h>.40?.84:h>.20?.62:.32;
    }else{
      c=k<11.5?vec3(.82,.89,.98):vec3(.16,.147,.163);
      a*=min(.72,h*.8);
    }
    a*=edge*smoothstep(.04,.18,h);
  }else if(k<.5){
    float n=noise(4.*p+phase+t*vec2(.7,4.));
    float fire=clamp(t-.47*rr+.3*(n-.45),0.,1.);
    c=mix(vec3(.67,.044,.012),vec3(1.,.39,.025),smoothstep(.28,.83,fire));
    c=mix(c,vec3(1.,.91,.41),smoothstep(.83,1.,fire));
    a*=edge*(1.-rr)*smoothstep(.08,.55,n+.35-rr*.52);
    out_FragColor=vec4(c*a*1.34,a*.88);
    return;
  }else if(k<1.5){
    vec3 N=vec3(p.x,-p.y,sqrt(max(.001,1.-rr)));
    vec3 V=vec3(0.,0.,1.);
    float fresnel=.02+.98*pow(1.-N.z,5.);
    vec3 ray=refract(-V,N,.75);
    vec3 R=reflect(-V,N);
    vec3 sky=mix(vec3(.11,.31,.53),vec3(.82,.94,1.),.5+.5*R.y);
    float glint=pow(max(dot(R,sunlight),0.),36.);
    float through=pow(max(dot(ray,sunlight),0.),12.);
    float focus=pow(max(0.,1.-abs(rr-.51-.11*sin(phase+p.x*7.))),7.);
    c=mix(vec3(.037,.39,.6),sky,.24+.7*fresnel);
    c+=wetLight*(.42+1.5*focus+fresnel)+vec3(1.,.94,.79)*(glint*1.8+through*.86);
    c+=vec3(.4,.76,.9)*focus*.41;
    a*=(1.-smoothstep(.87,1.,rr))*(.24+.64*fresnel+.21*focus);
  }else if(k<2.5){
    c=vec3(.69,1.,.95);
    a*=edge;
  }else if(k<3.5){
    c=mix(vec3(.22,.14,.095),vec3(.83,.61,.36),phase);
    a*=edge;
  }else{
    float n=noise(3.*p+phase+vec2(0.,t));
    c=k<4.5?mix(vec3(.42,.28,.16),vec3(.91,.76,.56),n):
      k<5.5?vec3(.12,.105,.136)+.24*n:vec3(.97,.98,1.);
    a*=edge*(.25+.65*n)*(1.-rr);
  }
  out_FragColor=vec4(c*a,a);
}`;

export function sprites(C,scene,simulation){
  const renderLiquid=waterScreen(C,scene,simulation);
  const cap=6400,data=new Float32Array(cap*8),context=scene.context;
  const buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:data.byteLength,usage:C.BufferUsage.STREAM_DRAW});
  const va=new C.VertexArray({context,attributes:[0,1].map(index=>({index,vertexBuffer:buffer,
    componentsPerAttribute:4,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:32,offsetInBytes:index*16}))});
  const program=C.ShaderProgram.fromCache({context,attributeLocations:{center:0,material:1},fragmentShaderSource,
    vertexShaderSource:`
      in vec4 center;
      in vec4 material;
      out vec4 props;
      out vec3 wetLight;
      out vec3 sunlight;
      uniform vec3 sunWorld,spellFocus;
      uniform vec4 fireOne,fireTwo,fireThree;
      ${fireSource}
      void main(){
        vec4 eye=czm_modelView*vec4(center.xyz,1.);
        gl_Position=czm_projection*eye;
        gl_PointSize=clamp(center.w*czm_projection[1][1]*czm_viewport.w/max(.2,-eye.z),1.4,240.);
        props=material;
        sunlight=czm_viewRotation*sunWorld;
        wetLight=fireLight(center.xy+spellFocus.xy);
      }`});
  const u=scene.globe.material.uniforms;
  const cmd=new C.DrawCommand({uniformMap:{...lightUniforms(u),sunWorld:()=>u.sunWorld,spellFocus:()=>u.spellFocus},vertexArray:va,shaderProgram:program,primitiveType:C.PrimitiveType.POINTS,
    pass:C.Pass.OPAQUE,cull:false,modelMatrix:new C.Matrix4(),renderState:C.RenderState.fromCache({
      depthTest:{enabled:true},depthMask:false,blending:{...C.BlendingState.PRE_MULTIPLIED_ALPHA_BLEND,
        functionSourceAlpha:C.BlendFunction.ZERO}})});
  let count=0;
  scene.primitives.add({isDestroyed:()=>va.isDestroyed(),update(frame){
    if(count&&frame.passes.render){
      cmd.count=count;buffer.copyFromArrayView(data.subarray(0,count*8));frame.commandList.push(cmd);
    }
  },destroy(){va.destroy();program.destroy()}});
  return function render(focus,h,casts,glow){
    count=0;
    const smooth=renderLiquid(focus);
    const anchor=simulation.anchor;
    if(!anchor||focus.range>500||!Number.isFinite(h))return;
    const [ox,oy]=offset(focus,anchor);
    if(Math.hypot(ox,oy)>500)return;
    C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(focus.lon,focus.lat,h),C.Ellipsoid.WGS84,cmd.modelMatrix);
    function add(x,y,z,r,k,t,a,f){
      if(a<.002||r<=0||count>=cap||!Number.isFinite(x+y+z+r))return;
      data.set([x+ox,y+oy,z-h,r,k,t,a,f],8*count++);
    }
    const sand=scene.sand;
    if(sand?.anchor){
      const [sx,sy]=offset(anchor,sand.anchor);
      for(const volume of sand.volumes)for(const c of volume.visible){
        if(count>=460)break;
        if(c.n===3)add(sx+c.x,sy+c.y,c.z,.38,10,c.value,.79,c.x*3.4+c.y*1.9+c.z);
      }
    }
    // Devices without float attachments still see the stored liquid.
    if(!smooth&&simulation.water.active&&!scene.diveDepth){
      const w=simulation.water,{nx,dx:cell,bed,h:depth,ice}=w.grid;
      const [dx,dy]=offset(anchor,w.anchor);
      for(let i=0;i<depth.length&&count<3200;i++){
        if(depth[i]+ice[i]<.004)continue;
        add(dx+(i%nx-(nx>>1))*cell,dy+(Math.floor(i/nx)-(nx>>1))*cell,
            bed[i]+depth[i]+ice[i]+.04,.71*cell,1,0,.68,i*.17);
      }
    }
    let lamp;
    for(const {x,y,z,n,value} of simulation.wizard.visible){
      // Keep a budget for the jet's individual drops and wind streaks.
      if(count>=2200)break;
      add(x,y,z,.38,7+n,value,.79,x*3.4+y*1.9+z);
    }
    for(const p of simulation.particles){
      const {x,y,z,r,kind}=p,f=p.age/p.life,m=1-f;
      const phase=p.life%1;
      if(kind==='flame')add(x,y,z,r*(1.4-.45*f),0,p.heat*.91,flameAlpha(f)*1.29,phase*12);
      else if(kind==='spark')glow(x+ox,y+oy,z-h,r*3,[1,.21+.45*m,.025],1.8*m);
      else if(kind==='chip')add(x,y,z,r,3,f,m,phase);
      else if(kind==='drop'){
        if((smooth||scene.diveDepth)&&p.m3)continue;
        const stream=p.jet&&!p.bounces;
        add(x,y,z,r,1,f,stream?.87:p.owner?.74:m,phase+f*6);
        if(stream)for(let j=1;j<=2;j++){
          const dt=Math.min(p.age,j/180);
          add(x-p.u*dt,y-p.v*dt,z-p.w*dt,r*.94,1,f,.49,phase+f*6);
        }
      }
      else if(kind==='wind'){
        const path=p.path||[];
        for(let i=0;i<path.length;i++){
          const a=path[i],b=path[i+1]||a,w=m*(1-i/7);
          add(...a,r,2,f,w*.47,phase);
          add((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,2,f,w*.4,phase);
        }
      }else add(x,y,z,r*(1+f*2.5),kind==='dust'?4:kind==='smoke'?5:6,f,.57*m,phase*18);
    }
    for(const e of casts){
      const b=e.ball;
      if(!b)continue;
      const {x,y,z,r,op}=b;
      if(op==='fire'){
        const intensity=e.struck?Math.max(0,1-(e.age-e.hit)*1.9):clamp(b.age*3,.16,1);
        if(intensity>0){
          if(!e.wall)lamp={q:point(anchor,x,y),rgb:[1,.29,.045],strength:intensity*(e.struck?1.8:.72),size:e.struck?62:18};
          glow(x+ox,y+oy,z-h,e.struck?5:2.7*r,[1,.42,.06],intensity*.75);
          if(!e.struck)add(x,y,z,r*.82,0,1.17,.95,b.age*5);
        }
      }
      if(e.struck)continue;
      if(op==='water'&&!scene.diveDepth&&!smooth&&b.liquid.length){
        // Fit the specular surface to the confined particles. When the
        // constraint breaks, only free droplets continue rendering.
        let cx=0,cy=0,cz=0,spread=0;
        for(const p of b.liquid){cx+=p.x;cy+=p.y;cz+=p.z}
        const n=b.liquid.length;cx/=n;cy/=n;cz/=n;
        for(const p of b.liquid)spread+=(p.x-cx)**2+(p.y-cy)**2+(p.z-cz)**2;
        const size=Math.min(r,Math.sqrt(spread/n)*1.49);
        add(cx,cy,cz,size,1,0,.97,b.age*4);
      }
    }
    return lamp;
  };
}
