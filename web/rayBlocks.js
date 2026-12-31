// Coarse and fill tiles lack voxel heights. Accelerate repeated Cesium
// picks by grouping consecutive triangles into conservative ECEF boxes.
// A box can only reject candidates. The final test is Cesium's own ray
// against the original exaggerated triangle, including skirts.
export function rayBlocks(C,earth){
 const cache=new WeakMap(),stride=48;
 const ray=new C.Ray(),pos=new C.Cartesian3(),geo=new C.Cartographic();
 const a=new C.Cartesian3(),b=new C.Cartesian3(),c=new C.Cartesian3();
 function build(mesh){
   const {encoding,indices,vertices}=mesh;
   const bounds=new Float64Array(Math.ceil(indices.length/stride)*6);
   for(let i=0,k=0;i<indices.length;i+=stride,k+=6){
     let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X;
     const end=Math.min(i+stride,indices.length);
     for(let j=i;j<end;j++){
       encoding.getExaggeratedPosition(vertices,indices[j],a);
       x=Math.min(x,a.x);y=Math.min(y,a.y);z=Math.min(z,a.z);
       X=Math.max(X,a.x);Y=Math.max(Y,a.y);Z=Math.max(Z,a.z);
     }
     bounds[k]=x-.001;bounds[k+1]=y-.001;bounds[k+2]=z-.001;
     bounds[k+3]=X+.001;bounds[k+4]=Y+.001;bounds[k+5]=Z+.001;
   }
   return {bounds,vertices,indices,encoding,scale:encoding.exaggeration,base:encoding.exaggerationRelativeHeight};
 }
 return (mesh,p)=>{
   const {encoding,vertices,indices}=mesh;
   if(!encoding?.getExaggeratedPosition||!indices||indices.length<192||indices.length>300000)return;
   let rec=cache.get(mesh);
   if(!rec||rec.vertices!==vertices||rec.indices!==indices||rec.encoding!==encoding||
      rec.scale!==encoding.exaggeration||rec.base!==encoding.exaggerationRelativeHeight){
     rec=build(mesh);cache.set(mesh,rec);
   }
   C.Cartesian3.fromRadians(p.longitude,p.latitude,0,earth,pos);
   earth.geodeticSurfaceNormal(pos,ray.direction);
   if(!earth.getSurfaceNormalIntersectionWithZAxis(pos,11500,ray.origin))return;
   const {bounds}=rec,o=ray.origin,d=ray.direction;
   const u=1/d.x,v=1/d.y,w=1/d.z;
   let near=Infinity;
   for(let i=0,k=0;i<indices.length;i+=stride,k+=6){
     const t0=(bounds[k]-o.x)*u,t1=(bounds[k+3]-o.x)*u;
     const t2=(bounds[k+1]-o.y)*v,t3=(bounds[k+4]-o.y)*v;
     const t4=(bounds[k+2]-o.z)*w,t5=(bounds[k+5]-o.z)*w;
     if(Math.max(0,Math.min(t0,t1),Math.min(t2,t3),Math.min(t4,t5))>
        Math.min(near,Math.max(t0,t1),Math.max(t2,t3),Math.max(t4,t5)))continue;
     const end=Math.min(i+stride,indices.length);
     for(let j=i;j<end;j+=3){
       encoding.getExaggeratedPosition(vertices,indices[j],a);
       encoding.getExaggeratedPosition(vertices,indices[j+1],b);
       encoding.getExaggeratedPosition(vertices,indices[j+2],c);
       const t=C.IntersectionTests.rayTriangleParametric(ray,a,b,c,false);
       if(t>=0&&t<near)near=t;
     }
   }
   if(near<Infinity)return earth.cartesianToCartographic(C.Ray.getPoint(ray,near,pos),geo)?.height;
 };
}
