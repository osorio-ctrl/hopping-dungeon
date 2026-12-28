import {slopeField} from './rocks/relief.js';
// Draw-time joins for Cesium 1.127 regular 65 x 65 heightmaps. Never write
// into terrain data, decoded positions, indices, or the TerraGenesis cache.
import {bbox,mercator} from './terrain/dem.js';
import {regionsForMesh} from './terrain/regional-terrain.js';
const N=64,W=N+1,MIN_LEVEL=13;
const stride=4*W,rows=N+4;
const at=(edge,i)=>edge===0?i:edge===1?i*W+N:edge===2?N*W+i:i*W;
const opposite=[2,3,0,1];

// The finite differences in the procedural guide straddle an original DEM
// sample line at most one mesh step away. Mark only faces touching that
// stencil. Return the two flanking intact faces for a common tangent.
export function crossings(axis){
  const borders=new Array(N);
  for(let i=0;i<N;i++){
    const lo=i?axis[i-1]:2*axis[0]-axis[1];
    const hi=i+2<=N?axis[i+2]:2*axis[N]-axis[N-1];
    if(Math.floor(lo+1e-8)<Math.ceil(hi-1e-8)-1)borders[i]=true;
  }
  for(let i=0;i<N;){
    if(!borders[i]){i++;continue;}
    const first=i;
    while(i<N&&borders[i])i++;
    if(first===0&&i===N)return [];
    const a=first===0?i:first-1,b=i===N?a:i;
    for(let j=first;j<i;j++)borders[j]=[a,b,a===b?0:(j-a)/(b-a)];
  }
  return borders;
}

// Red/green store the east and north gradients. A zero blue channel means
// the original triangle normal must be used, with no filtering or blending.
export function faceJoins(x,y,z,h,out){
  if(z<16||regionsForMesh(bbox(z,x,y),z,true).length)return 0;
  const [w,s,e,n]=bbox(z,x,y),d=(e-w)/N,lat=(n+s)*.5;
  const dy=111195*d,dx=dy*Math.cos(lat*Math.PI/180);
  const col=crossings(Array.from({length:W},(_,i)=>mercator(w+d*i,lat,12)[0]));
  const row=crossings(Array.from({length:W},(_,i)=>mercator(w,n-d*i,12)[1]));
  const gx=p=>(h[p+1]+h[p+W+1]-h[p]-h[p+W])/(2*dx);
  const gy=p=>(h[p]+h[p+1]-h[p+W]-h[p+W+1])/(2*dy);
  let count=0;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    if(!col[i]&&!row[j])continue;
    const k=j*W+i;
    if(Math.min(h[k],h[k+1],h[k+W],h[k+W+1])<20)continue;
    const [a,b,u]=col[i]||[i,i,0],[c,f,v]=row[j]||[j,j,0];
    const blend=g=>(1-v)*((1-u)*g(c*W+a)+u*g(c*W+b))+v*((1-u)*g(f*W+a)+u*g(f*W+b));
    const ex=blend(gx),ny=blend(gy);
    if(Math.abs(ex-gx(k))+Math.abs(ny-gy(k))<.035)continue;
    out[4*k]=ex;out[4*k+1]=ny;out[4*k+2]=1;count++;
  }
  return count;
}

function key(x,y,z){return z+'/'+x+'/'+y;}
function neighbor(map,t,edge){
  let x=t.x+[0,1,0,-1][edge],y=t.y+[-1,0,1,0][edge];
  const period=2**(t.level+1);
  x=(x+period)%period;
  for(let z=t.level;z>=MIN_LEVEL-1;z--,x>>=1,y>>=1){
    const other=map.get(key(x,y,z));
    if(other)return other;
  }
}

// Process coarser tiles first. Coincident corners all reuse the first
// canonical position. Fine vertices in between lie on the coarse segment.
export function joinPerimeters(tiles){
  const map=new Map(),corners=new Map();
  let joined=0,finest=0;
  for(const t of tiles)finest=Math.max(finest,t.level);
  for(const t of tiles){
    t.data.fill(0,N*stride);
    map.set(key(t.x,t.y,t.level),t);
    t.edges??=Array.from({length:4},()=>new Array(W));
    t.original??=Array.from({length:4},(_,edge)=>Array.from({length:W},(_,i)=>t.point(at(edge,i))));
    const scale=2**(18-t.level);
    // Only possible tile corners need the global canonical point map.
    // Interior points of a shared side are already in the neighbour strip.
    const step=Math.max(1,N/2**(finest-t.level));
    for(let edge=0;edge<4;edge++){
      const other=neighbor(map,t,edge);
      const ratio=other?2**(t.level-other.level):1;
      const start=((edge%2?t.y:t.x)%ratio)*N;
      for(let i=0;i<W;i++){
        let id,target;
        if(i%step===0){
          const index=at(edge,i),col=index%W,row=Math.floor(index/W);
          const px=((t.x*N+col)*scale)%(2**19*N),py=(t.y*N+row)*scale;
          id=py*2**25+px;
          target=corners.get(id);
        }
        if(!target&&other){
          const q=(start+i)/ratio,l=Math.floor(q),r=Math.ceil(q),u=q-l;
          const strip=other.edges[opposite[edge]];
          target=l===r?strip[l]:strip[l].map((a,j)=>a+(strip[r][j]-a)*u);
        }
        const p=t.original[edge][i];
        if(!target)target=p;
        else{
          const offset=(N+edge)*stride+4*i;
          for(let j=0;j<4;j++)t.data[offset+j]=target[j]-p[j];
          if(Math.abs(target[3]-p[3])>.001)joined++;
        }
        if(id!==undefined)corners.set(id,target);
        t.edges[edge][i]=target;
      }
    }
  }
  return joined;
}

export const joinSource=`
vec3 hdJoined(vec3 original,vec3 east,vec3 north,vec3 up,vec2 st){
  if(textureSize(joinGrid,0).x!=65)return original;
  ivec2 face=ivec2(clamp(floor(vec2(st.x,1.-st.y)*64.),vec2(0.),vec2(63.)));
  vec3 g=texelFetch(joinGrid,face,0).xyz;
  if(g.b==0.)return original;
  if(g.b>1.5){
    vec2 p=clamp(vec2(st.x,1.-st.y)*64.-.5,vec2(0.),vec2(62.9999));
    ivec2 at=ivec2(p);
    vec2 f=fract(p);
    vec2 a=texelFetch(joinGrid,at,0).xy,b=texelFetch(joinGrid,at+ivec2(1,0),0).xy;
    vec2 c=texelFetch(joinGrid,at+ivec2(0,1),0).xy,d=texelFetch(joinGrid,at+ivec2(1),0).xy;
    g.xy=mix(g.xy,mix(mix(a,b,f.x),mix(c,d,f.x),f.y),.88);
  }
  return normalize(up-east*g.x-north*g.y);
}`;

// Vertex IDs 0..4224 form the regular surface. Temporary fill
// meshes retain Cesium's own fallback. No texture lookup for inner vertices.
function attachVertexJoin(globe,sampler){
  const sources=globe._surfaceShaderSet.baseVertexShaderSource.sources;
  const marker='vec3 position3DWC = position + u_center3D;';
  const i=sources.findIndex(s=>s.includes(marker)&&s.includes('compressed0'));
  if(i<0||!sampler)return false;
  sources[i]='uniform highp sampler2D '+sampler+';\n'+sources[i].replace(marker,`
    int colHD=gl_VertexID%65, rowHD=gl_VertexID/65;
    if((colHD==0||rowHD==0||colHD==64||rowHD>=64) &&
       textureSize(${sampler},0).x==65){
      int edgeHD=rowHD==0?0:colHD==64?1:rowHD==64?2:3;
      if(rowHD>64){
        // Skirts follow the displacement of their corresponding edge
        // vertices. HeightmapTessellator orders them W, S, E, N.
        edgeHD=68-rowHD;
        if(edgeHD>=2)colHD=64-colHD;
        rowHD=colHD;
      }
      vec4 seamHD=texelFetch(${sampler},ivec2(edgeHD%2==0?colHD:rowHD,64+edgeHD),0);
      position+=seamHD.xyz;
      height+=seamHD.w;
    }
    ${marker}`);
  return true;
}

export function installJoins(C,scene,material,rocks=false){
  const globe=scene.globe,provider=globe._surface._tileProvider,context=scene.context;
  const sampler=Object.keys(material._uniforms).find(k=>k.startsWith('joinGrid_'));
  const info={active:false,faces:0,joined:0,updates:0};
  if(!context.floatingPointTexture||!attachVertexJoin(globe,sampler))return info;
  const end=provider.endUpdate,cache=new Map(),scratch=new C.Cartesian3();
  const empty=()=>context.defaultTexture;
  const nearest=new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,
    magnificationFilter:C.TextureMagnificationFilter.NEAREST});
  function record(tile,mesh){
    const {encoding,vertices}=mesh;
    // Distant unmodified tiles only use the perimeter, not all 4225 heights.
    const h=rocks||tile.level>=16?new Float32Array(W*W):null;
    if(h)for(let i=0;i<h.length;i++)h[i]=encoding.decodeHeight(vertices,i);
    const data=new Float32Array(rows*stride);
    // Only the legacy bilinear guide needs DEM sample-line repairs.
    const faces=rocks?slopeField(bbox(tile.level,tile.x,tile.y),h,data):
      faceJoins(tile.x,tile.y,tile.level,h,data);
    return {x:tile.x,y:tile.y,level:tile.level,faces,data,point(i){
      const p=encoding.decodePosition(vertices,i,scratch);
      return [p.x,p.y,p.z,h?h[i]:Math.fround(encoding.decodeHeight(vertices,i))];
    }};
  }
  provider.endUpdate=function(state){
    end.call(this,state);
    const visible=new Set();
    for(let i=0;i<this._usedDrawCommands;i++){
      const cmd=this._drawCommands[i],tile=cmd.owner,mesh=tile.data.mesh;
      cmd.uniformMap[sampler]=empty;
      if(tile.level<MIN_LEVEL-1||mesh?.vertexCountWithoutSkirts!==W*W||!tile.data.vertexArray)continue;
      visible.add(mesh);
      if(!cache.has(mesh))cache.set(mesh,record(tile,mesh));
      const t=cache.get(mesh);
      cmd.uniformMap[sampler]=t.bind??=()=>t.texture??context.defaultTexture;
    }
    let changed=false;
    for(const [mesh,t] of cache){
      if(!visible.has(mesh)){t.texture?.destroy();cache.delete(mesh);changed=true;}
      else if(!t.ready)changed=true;
    }
    if(!changed)return;
    const tiles=[...cache.values()].sort((a,b)=>a.level-b.level||a.y-b.y||a.x-b.x);

    info.joined=joinPerimeters(tiles);
    info.faces=0;info.updates++;
    for(const t of tiles){
      info.faces+=t.faces;
      // The first 64 rows depend only on the immutable mesh. Re-upload
      // just the four perimeter rows if the neighbouring LOD changed.
      const rim=t.data.subarray(N*stride);
      if(t.texture){
        let i=0;
        while(i<rim.length&&rim[i]===t.uploaded[i])i++;
        if(i<rim.length){
          t.texture.copyFrom({yOffset:N,source:{width:W,height:4,arrayBufferView:rim}});
          t.uploaded.set(rim);
        }
      }else if(t.faces||rim.some(v=>v!==0)){
        const source={width:W,height:rows,arrayBufferView:t.data};
        t.texture=new C.Texture({context,source,flipY:false,sampler:nearest,pixelDatatype:C.PixelDatatype.FLOAT});
        t.uploaded=rim.slice();
      }
      t.ready=true;
    }
  };
  // Release the auxiliary textures even if the widget is closed mid-flight.
  const destroy=provider.destroy;
  provider.destroy=function(){
    for(const t of cache.values())t.texture?.destroy();
    cache.clear();
    return destroy.call(this);
  };
  info.active=true;
  return info;
}
