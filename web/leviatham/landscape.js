// Static geometry stays in metres in the whale's chart. The two renderers
// deform its anchors with the same spine used by the houses and streets.
import {shoots} from '../grass/shoots.js';
import {biomes} from '../flora/catalog.js';
import {foliage} from '../flora/particles.js';

export function grid(nx,nz,vertex){
 const points=new Float32Array((nx+1)*(nz+1)*11),indices=new Uint32Array(nx*nz*6);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const a=i+j*(nx+1),b=a+nx+1;
   points.set(vertex(i/nx,j/nz,i,j),a*11);
   if(i<nx&&j<nz)indices.set([a,b,a+1,a+1,b,b+1],6*(j*nx+i));
 }
 return {points,indices};
}

export function meadow(close=false){
 const {vertices,order}=shoots(),points=[];
 for(let i=0;i<(close?16:8)*4;i+=4){
   const h=vertices[i+2];
   points.push(vertices[i],vertices[i+1],h-.024,.125+h*.33,.285+h*.36,.086+h*.073,6,0,0,0,-2);
 }
 const indices=new Uint32Array(order.slice(0,close?60:30));
 for(let i=0;i<indices.length;i+=6){
   // Rotate the second triangle so all indexed quads share the same diagonal layout.
   const last=indices[i+5];indices[i+5]=indices[i+4];indices[i+4]=indices[i+3];indices[i+3]=last;
 }
 return {points:new Float32Array(points),indices};
}

function surveyGrass(){
 const points=[];
 for(let i=0;i<9;i++){
   const a=i*2.4,x=Math.cos(a),z=Math.sin(a);
   const radius=.12+i*.044,h=1-.32*(i%3)/2;
   for(const [w,t] of [[-.072,0],[.072,0],[0,1]]){
     const d=radius+t*.27;
     points.push(d*x-z*w,d*z+x*w,t*h-.06,.14+t*.24,.29+t*.25,.16+t*.09,6,0,1,0,0);
   }
 }
 return {points:new Float32Array(points)};
}

export function landscape(){
 const surfaces=[],groves=new Map();
 function surface(name,x,pin,mesh,reach=0){
   surfaces.push({name,x,reach,mesh,roots:new Float32Array([0,0,0,1,0,pin])});
 }
 function plant(id,x,y,z,size,yaw,pin){
   const slice=Math.floor(x/1200),key=slice*100+id;
   if(!groves.has(key))groves.set(key,{id,x:(slice+.5)*1200,roots:[]});
   groves.get(key).roots.push(x,y,z,size,yaw,pin);
 }
 function finish(){
   const meshes=new Map();
   for(const {id,x,roots} of groves.values()){
     const instances=new Float32Array(roots),tree=id%10<5;
     if(!id){
       if(!meshes.has(0))meshes.set(0,surveyGrass());
       surfaces.push({name:'grass',x,reach:600,mesh:meshes.get(0),roots:instances,until:1550});
       continue;
     }
     const spec=biomes[Math.floor(id/10)].species[id%10];
     for(const far of tree?[false,true]:[false]){
       const key=id+(far?100:0);
       if(!meshes.has(key)){
         // Temperate and alpine crowns are generated directly by Earth's
         // botanical model. Only desert succulents need imported stem data.
         const data=foliage([],spec,id,far);
         let n=0;
         for(let i=0;i<data.length;i+=11)if(data[i+6]<=2){
           data.copyWithin(n,i,i+11);n+=11;
         }
         meshes.set(key,{points:data.subarray(0,n),blocks:data.blocks});
       }
       surfaces.push({species:id,name:tree?'trees':'understory',x,reach:600,mesh:meshes.get(key),roots:instances,
         from:far?1450:0,until:far?30000:tree?1450:1200});
     }
   }
   return surfaces;
 }
 return {surface,plant,finish};
}

export function withinPatch(patch,station,distance){
 const d=Math.hypot(distance,Math.max(0,Math.abs(patch.x-station)-patch.reach));
 return d>=(patch.from??0)&&d<(patch.until??Infinity);
}

// Only the draw list gets a distant representation. The street sampler,
// collisions, visits and destruction always use the original survey.
export function terrainViews(patches){
 return patches.flatMap(p=>p.mesh.distant?[
   {...p,nearTerrain:true,until:4200},
   {...p,farTerrain:true,mesh:p.mesh.distant,from:4200}
 ]:[p]);
}
