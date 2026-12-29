// One design grid unit = 1/40 model unit. The animation library supplies
// the skeleton, equipment and takes only. No old character surface is kept.
const {sin,cos,PI,abs,hypot,floor,round,atan2,max,min}=Math;
const limit=x=>max(0,min(1,x)),tau=2*PI;
const tones={
 snow:0xfffae6,ivory:0xf4e9cc,flax:0xe4d5b7,shade:0xc5b496,
 face:0xffefd9,blush:0xf3c2a0,ink:0x281e22,iris:0x9e5b36,honey:0xe6a459,
 umber:0x634a40,bark:0x795c4d,fold:0x57423b,trim:0x382c2b,sole:0x242126,
 gold:0xd5985c,light:0xffda97,leather:0x9e6942,boot:0x4a3835,
 coal:0x31282b,pants:0x392f31,teal:0x54716c,moss:0x75958b,deep:0x374a4a,
 horn:0x625246,ring:0x8f775c
};
const linear=v=>(v<.04045?v/12.92:((v+.055)/1.055)**2.4);
const colors=Object.fromEntries(Object.entries(tones).map(([k,c])=>[k,[16,8,0].map(b=>linear(((c>>b)&255)/255))]));
const layers=()=>({p:[],n:[],c:[],j:[],w:[],ix:[],min:[9,9,9],max:[-9,-9,-9]});
function sculpture(mesh,step){
 const cells=new Map(),key=(x,y,z)=>x+256*y+65536*z;
 function shape(cx,cy,cz,rx,ry,rz,power,tone,joint){
   for(let i=Math.ceil((cx-rx)/step);i<=(cx+rx)/step;i++)
   for(let j=Math.ceil((cy-ry)/step);j<=(cy+ry)/step;j++)
   for(let k=Math.ceil((cz-rz)/step);k<=(cz+rz)/step;k++){
     const x=i*step,y=j*step,z=k*step;
     if((abs(x-cx)/rx)**power+(abs(y-cy)/ry)**power+(abs(z-cz)/rz)**power>1.001)continue;
     const color=typeof tone==='function'?tone(x,y,z):tone;
     if(color)cells.set(key(i,j,k),{i,j,k,color,joint});
   }
 }
 function finish(){
   for(const {i,j,k,color,joint} of cells.values()){
     const id=key(i,j,k),grain=1+.026*sin(73*i+41*j+97*k);
     for(let a=0;a<3;a++)for(const s of [-1,1]){
       const b=(a+1)%3,c=(a+2)%3,d=s*256**a;
       if(cells.has(id+d))continue;
       const start=mesh.p.length/3,n=[0,0,0];n[a]=s;
       const shade=grain*(a===0?(s>0?.72:.87):a===1?(s>0?1.16:.51):s>0?1:.84);
       for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
         const p=[i,j,k];p[a]+=s*.5;p[b]+=u*.5;p[c]+=v*s*.5;
         const adj=u*256**b,other=v*s*256**c;
         const ambient=1-.10*(+cells.has(id+d+adj)+cells.has(id+d+other))-.05*cells.has(id+d+adj+other);
         const weights=typeof joint==='function'?joint(...p.map(v=>v*step)):[[joint,1]];
         let sum=0;
         for(let h=0;h<4;h++){
           
           const w=h===weights.length-1?255-sum:floor(255*(weights[h]?.[1]||0));
           mesh.j.push(w?weights[h][0]:0);mesh.w.push(w);sum+=w;
         }
         for(let h=0;h<3;h++){
           const value=p[h]*step/40;
           mesh.min[h]=min(mesh.min[h],value);mesh.max[h]=max(mesh.max[h],value);
           mesh.p.push(value);mesh.n.push(n[h]);mesh.c.push(round(65535*min(1,colors[color][h]*shade*ambient)));
         }
         mesh.c.push(65535);
       }
       mesh.ix.push(start,start+1,start+2,start,start+2,start+3);
     }
   }
 }
 return {shape,finish};
}
// The face is a continuous shaded surface. Thin curved panels follow its
// contour, with the eyes weighted to the original blinking joint.
function portrait(mesh){
 const pow=(x,n)=>Math.sign(x)*abs(x)**n;
 const rgb=c=>[16,8,0].map(b=>linear(((c>>b)&255)/255));
 function patch(nx,ny,bone,at,paint,reverse=false){
   const first=mesh.p.length/3;
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
     const u=i/nx,v=j/ny,p=at(u,v),q=at(u+.0001,v),r=at(u,v+.0001);
     const a=q.map((x,k)=>x-p[k]),b=r.map((x,k)=>x-p[k]);
     const n=a.map((x,k)=>a[(k+1)%3]*b[(k+2)%3]-a[(k+2)%3]*b[(k+1)%3]);
     const l=(hypot(...n)||1)*(reverse?-1:1);
     const color=paint(u,v,p);
     for(let k=0;k<3;k++){
       const x=p[k]/40;mesh.p.push(x);mesh.n.push(n[k]/l);
       mesh.c.push(round(65535*limit(color[k])));
       mesh.min[k]=min(mesh.min[k],x);mesh.max[k]=max(mesh.max[k],x);
     }
     mesh.c.push(65535);mesh.j.push(bone,0,0,0);mesh.w.push(255,0,0,0);
     if(i&&j){
       const d=first+j*(nx+1)+i,c=d-1,b=d-nx-1,a=b-1;
       mesh.ix.push(...(reverse?[a,d,b,a,c,d]:[a,b,d,a,d,c]));
     }
   }
 }
 const width=y=>7.66*(1-.12*limit((48-y)/6));
 const front=(x,y)=>.65+6.84*max(.001,1-abs(x/width(y))**3-abs((y-49.64)/7.69)**3)**(1/3);
 const skin=rgb(0xffefdb);
 patch(80,44,4,(u,v)=>{
   const a=tau*u,t=(v-.5)*PI,y=49.64+7.69*pow(sin(t),2/3),r=pow(cos(t),2/3);
   return [width(y)*pow(sin(a),2/3)*r,y,.65+6.84*pow(cos(a),2/3)*r];
 },(u,v,[x,y,z])=>{
   const blush=Math.exp(-((abs(x)-4.48)**2+(y-46.08)**2*3)/2.1);
   const light=.80+.21*limit(z/6.2)-.11*limit((y-49)/2)-.08*limit((44-y)/2);
   return skin.map((c,i)=>c*(light-blush*[0,.16,.20][i]));
 });
 function panel(x,y,w,h,z,c,bone=6,tilt=0,corner=.16){
   const base=rgb(c);
   patch(16,10,bone,(u,v)=>{
     const a=u*2-1,b=v*2-1;
     const X=x+w*a*(1-corner*abs(b)**4),Y=y+h*b+tilt*a;
     return [X,Y,front(X,Y)+z];
   },(u,v)=>base.map(k=>k*(bone===6?.99-.1*v:1)));
 }
 for(const s of [-1,1]){
   const x=s*3.5;
   panel(x,48.03,2.01,1.87,.075,0xfffcf3,6,-s*.025,.22);
   panel(x-.21*s,48,1.42,1.83,.127,0x57372b,6,0,.21);
   const amber=rgb(0xe4a657),brown=rgb(0x65361e);
   patch(16,10,6,(u,v)=>{
     const X=x-.21*s+1.23*(2*u-1)*(1-.23*(2*v-1)**4),Y=46.36+3.26*v;
     return [X,Y,front(X,Y)+.17];
   },(u,v)=>amber.map((a,i)=>a+(brown[i]-a)*v));
   panel(x-.2*s,48.12,.91,.22,.23,0x291c1b,6,0,.25);
   panel(x-.84,48.85,.17,.18,.29,0xfff4d8);
   panel(x,49.72,2.14,.35,.22,0x2b2024,6,-s*.12,.07);
   panel(x+1.94*s,49.3,.18,.43,.21,0x2b2024);
   panel(x-.19*s,50.73,1.38,.105,.12,0x987d67,4,-s*.2);
 }
 panel(.16,44.5,.48,.105,.075,0x87574a,4,-.055);
 panel(-.12,45.76,.19,.09,.07,0xfff9e8,4);
}
function head(mesh){
 portrait(mesh);
 const {shape:q,finish}=sculpture(mesh,.65);
 // A tapered cup below each horn, with a rolled rim and recessed concha.
 for(const s of [-1,1]){
   for(let i=0;i<12;i++){
     const t=i/11,r=.87+1.07*sin(PI*t)-.66*t;
     const y=48.1-2.45*t-.4*sin(PI*t),z=2.85-2.35*t;
     q(s*(6.64+6.48*t),y,z,.92,r,1.18*r,2.6,(x,Y,Z)=>{
       const u=(Y-y)/r;
       if(Z>z+.15&&abs(u)<.53&&t>.18&&t<.91)return null;
       return abs(u)<.52&&t>.18&&t<.92?'leather':u<-.6?'flax':'ivory';
     },4);
   }
   q(s*7.6,46.9,4,1.13,1.48,1,3,'leather',4);
   q(s*7.6,46.4,4.2,1.24,.37,1,3,'light',4);
 }
 // Layered hair cap, staggered fringe, winged locks and a short nape.
 q(0,52,-1,8.8,7.55,8.15,2.65,(x,y,z)=>z>2&&y<50.7&&abs(x)<6.5?null:y<47?'shade':y<50?'flax':y>56?'snow':'ivory',4);
 for(const s of [-1,1]){
   for(let j=0;j<3;j++)for(let k=0;k<8;k++){
     const t=k/7;
     q(s*(1+2.25*j+1.8*t),53.2-8*t+.4*j,-7.4+.23*j*j-1.85*t,
       2.9-2.45*t,2.5-2*t,1.84-t,3,t>.86?'flax':j===1?'snow':'ivory',4);
   }
   for(let j=0;j<3;j++)for(let h=0;h<8;h++)
     q(s*(6.3+.72*h),53-2.7*j-.42*h+.07*max(0,h-4)**2,-1.8-j*.65,
       2.1-h*.17,3-h*.35,4.1-h*.47,2.5,h>5?'flax':j===0?'snow':'ivory',4);
   for(let h=0;h<9;h++)q(s*(6.5+.18*h),54-h*.98,4.2,2.2-h*.18,2.6-h*.23,2.45-h*.16,3,h>6?'flax':'ivory',4);
 }
 for(let j=-2;j<=2;j++)for(let k=0;k<=10;k++){
   const t=k/10;
   q(3.2*j+1-2.3*t,54.7-(j===0?7.8:j===1?5.8:5.1)*t,6.25+2.15*t-.38*abs(j),
     2.8-2.38*t,2.6-2.15*t,1.53-.82*t,3,k===10?'flax':j%2?'ivory':'snow',4);
 }
 for(const s of [-1,1])for(let i=0;i<=16;i++){
   const t=i/16,r=2.2-1.83*t,band=i<3||i===8||i===9;
   const color=i===3||i===7||i===10||i===14?'trim':band?(i===8&&s<0?'teal':i===1?'light':'gold'):i%3===0?'ring':'horn';
   q(s*(4.6+3.6*t+3.3*t*t),56.8+11.8*t-3.6*t*t,-1-4*t,r,r+.4,r,2.5,color,4);
 }
 finish();
}
function body(mesh){
 const {shape:q,finish}=sculpture(mesh,.8);
 q(0,34,0,5.5,7.8,3.9,3,'coal',3);
 q(0,41.85,0,3.8,2.22,4.43,5,(x,y)=>y>42?'gold':abs(x%1.6)<.3?'leather':'ring',3);
 q(0,25.5,0,5.95,4.8,3.98,4,'coal',1);
 q(0,25,0,6.9,1.1,4.55,5,'boot',1);
 q(0,25,4.6,1.4,1.1,.6,6,'gold',1);
 q(0,25,5,.7,.45,.4,5,'trim',1);
 q(-5.6,23,3.4,2.65,2.6,1.84,5,(x,y,z)=>y>24?'leather':z>4.5&&abs(x+5.6)<.65?'light':'gold',1);
 finish();
 for(const s of [-1,1]){
   const base=s<0?7:19;
   const {shape:q,finish}=sculpture(mesh,.8);
   const leg=(_,y)=>{const t=limit((16-y)/3);return [[base,1-t],[base+1,t]]};
   for(let i=0;i<14;i++)q(s*(3.5+i*.14),23.5-1.2*i,-i*.07,2.9-.064*i,2.45,2.85-.042*i,4,i%5===3?'coal':'pants',leg);
   q(s*5.45,8.3,-.6,2.68,3.6,2.85,6,(x,y,z)=>y>10.6?'gold':y>9.85?'teal':abs(y-8.6-.6*cos(3*x+z))<.38?'gold':'boot',base+1);
   q(s*5.7,4.2,-.6,2.6,2.4,2.9,4,'boot',base+2);
   q(s*5.85,2.2,1.5,2.95,1.8,5.05,4,(x,y,z)=>y<1?'sole':z>2?'leather':'boot',base+2);
   q(s*5.85,.8,1.5,3.1,.61,5.18,5,'deep',base+2);
   q(s*5.9,2.4,5.75,1.8,.42,.56,4,'gold',base+2);
   q(s*7.25,35.1,0,2.28,4,2.16,3,'pants',base+4);
   q(s*10.4,29.4,0,2.36,4.1,2.06,3,'trim',base+5);
   finish();
   // A closed wrist seam, four offset fingertips and an opposing thumb.
   const glove=sculpture(mesh,.4),g=glove.shape;
   const link=(x,y)=>{
     const t=limit((26.32-y)/1.78);
     return [[base+6,1-t],[base+7,t]];
   };
   g(s*12.47,26.35,0,1.82,1.42,1.97,4,'boot',base+6);
   g(s*12.16,27.21,0,2.05,.44,2.07,5,'trim',base+6);
   g(s*13.71,24.56,.07,1.38,1.88,1.87,3.6,'boot',link);
   for(let k=0;k<4;k++){
     const z=1.37-k*.87,y=22.91+[0,-.24,-.08,.38][k];
     g(s*(14.32+.09*k),y,z,.77,1.3,.39,3.5,k%2?'coal':'trim',base+7);
     g(s*(14.02+.09*k),y-.97,z,.64,.55,.39,3,'coal',base+7);
   }
   g(s*12.49,24.02,1.47,.64,1.12,.64,3,'trim',link);
   g(s*12.16,23.42,1.65,.55,.63,.53,3,'coal',base+7);
   for(const a of [-1,1])for(let n=-1;n<=1;n++)
     g(s*(13.16+.4*n),25.61+.4*n*a,1.92,.23,.23,.28,4,'gold',link);
   glove.finish();
 }
 head(mesh);
}
const hem=(phase,t)=>t>.94?'deep':t>.87?(cos(phase*2)>.68?'deep':'teal'):
 abs(t-.79-.056*Math.asin(sin(phase))*2/PI)<.038?'light':
 abs(t-.79-.056*Math.asin(sin(phase))*2/PI)<.085?'leather':
 t>.56&&t<.66&&sin(phase)>.62?'teal':null;
// The same circular coordinates drive the surface weights and simulation.
export function patterns(){
 const parts=[];let first=41;
 for(const s of [0,-1,1]){
   const count=s?8:14;
   const point=(a,t)=>s?[s*(6.6+6.3*t)+(2.55+2.56*t)*sin(a),38.5-11.3*t,(2.65+2*t)*cos(a)]:
     [(5.9+3.35*t)*sin(a),40.9-14.25*t,(4.45+2.38*t)*cos(a)];
   parts.push({first,count,s,point,parent:s?(s<0?11:23):3,name:s?'Manga'+s:'Poncho'});
   first+=count*2;
 }
 for(const s of [-1,1]){
   parts.push({first,count:1,s,point:(_,t)=>[s*(7.55-1.94*t),46-12.9*t,5.05+4.2*Math.sin(t*1.8)],parent:4,name:'Trenza'+s});
   first+=5;
 }
 return parts;
}
function garments(mesh,parts){
 for(const {s,point,count,first,parent} of parts){
   const {shape:q,finish}=sculpture(mesh,count===1?.55:.72);
   if(count===1){
     for(let k=0;k<=15;k++){
       const t=k/15,[x,y,z]=point(0,t),r=k===11?.98:k>11?1.43-(k-12)*.28:1;
       q(x+.36*sin(k*2.1),y,z,r,1.13,r,2.5,k===11?'gold':k%3===0?'flax':k%2?'snow':'ivory',(_,y)=>{
         const u=limit((46-y)/12.9)*5,i=min(4,floor(u));return [[i?first+i-1:parent,1-u+i],[first+i,u-i]];
       });
     }
   }else{
     const coords=(x,y,z)=>{
       const t=limit(s?(38.5-y)/11.3:(40.9-y)/14.25);
       const [cx,,rz]=point(0,t),rx=point(PI/2,t)[0]-cx;
       const a=atan2((x-cx)/rx,z/rz);
       return [t,a,hypot((x-cx)/rx,z/rz)];
     };
     const weights=(x,y,z)=>{
       const [t,a]=coords(x,y,z),u=(a/tau+1)*count,i=floor(u)%count,b=(i+1)%count,f=u-floor(u);
       const high=t<.5,h=high?t*2:t*2-1,j=high?first:first+count;
       return high?[[parent,1-h],[j+i,h*(1-f)],[j+b,h*f]]:[[first+i,(1-h)*(1-f)],[first+b,(1-h)*f],[j+i,h*(1-f)],[j+b,h*f]];
     };
     q(s*9.6,s?32.85:33.8,0,s?9:10,s?5.78:7.39,s?5:7.2,64,(x,y,z)=>{
       const [t,a,r]=coords(x,y,z),phase=a*(s?6:10),edge=1+.033*cos(phase);
       if(r>edge||r<edge-(s?.26:.175))return;
       return hem(phase,t)||(t<.1?'trim':cos(phase)>.76?'bark':cos(phase)<-.8?'fold':'umber');
     },weights);
     if(!s){
       // High folded hood, dark V binding and enamel clasp.
       q(0,40.2,-2.1,7.6,2.6,4.75,3,(x,y,z)=>y>41?'trim':'fold',3);
       for(const side of [-1,1])for(let k=0;k<7;k++)q(side*k*.8,37+k*.65,5-k*.31,.97,.9,.89,4,k%2?'coal':'trim',3);
       q(0,36.6,5.76,1.83,1.82,.78,1.45,'ink',3);
       q(0,36.6,6.48,1.36,1.36,.48,1.5,'light',3);
       q(0,36.6,6.48,.55,.62,.48,2,'teal',3);
     }
   }
   finish();
 }
}
export const actions={Idle:'Reposo',Walk:'Caminar',Run:'Correr',Jump:'Saltar',Fall:'Caer',Dodge:'Esquivar',Sit:'Sentarse',Swim:'Nadar'};
export const duration=(rig,name)=>name==='Walk'?.88:rig.clips[name].duration;
export function errantGlb(source,compact=false){
 const length=new DataView(source.buffer,source.byteOffset).getUint32(12,true),offset=28+length;
 const d=JSON.parse(new TextDecoder().decode(source.subarray(20,20+length)));
 const parts=patterns(),skin=d.skins[0],base=skin.joints.length;
 if(base!==41||d.nodes[4].name!=='Head')throw Error('Unexpected animation library');
 const old=d.nodes.splice(base),matrices=d.accessors[skin.inverseBindMatrices];
 const view=d.bufferViews[matrices.bufferView],bind=new Float32Array(source.buffer,source.byteOffset+offset+view.byteOffset,base*16);
 const add=new Map(),newBind=[...bind];
 for(const p of parts)for(let k=0;k<(p.count===1?5:p.count*2);k++){
   const i=d.nodes.length;
   d.nodes.push({name:p.name+'.'+k,translation:[0,0,0]});
   (d.nodes[p.parent].children??=[]).push(i);skin.joints.push(i);
   newBind.push(...bind.subarray(16*p.parent,16*(p.parent+1)));
 }
 matrices.count=skin.joints.length;add.set(matrices.bufferView,new Float32Array(newBind));
 for(const scene of d.scenes)scene.nodes=scene.nodes.map(n=>n<base?n:n+skin.joints.length-base);
 d.nodes.push(...old);
 const core=layers(),cloth=layers();body(core);garments(cloth,parts);
 // The small animal comparison renderers accept only the original 41 joints.
 if(compact){
   const parents=parts.flatMap(g=>Array(g.count===1?5:g.count*2).fill(g.parent));
   for(let i=0;i<cloth.j.length;i+=4){
     const id=cloth.j[i+cloth.w.slice(i,i+4).indexOf(max(...cloth.w.slice(i,i+4)))];
     const joint=id>=base?parents[id-base]:id;
     cloth.j.splice(i,4,joint,0,0,0);cloth.w.splice(i,4,255,0,0,0);
   }
   const start=core.p.length/3;
   for(const k of ['p','n','c','w','j'])core[k]=core[k].concat(cloth[k]);
   core.ix=core.ix.concat(cloth.ix.map(i=>i+start));
   core.min=core.min.map((x,i)=>min(x,cloth.min[i]));core.max=core.max.map((x,i)=>max(x,cloth.max[i]));
 }
 const template=d.meshes[2].primitives[0];
 d.nodes.push({name:'Atuendo',mesh:d.meshes.length,skin:0});d.scenes[0].nodes.push(d.nodes.length-1);
 d.meshes.push({name:'Atuendo',primitives:[{material:0,attributes:{}}]});
 for(const [idx,m] of [[2,core],[d.meshes.length-1,cloth]]){
   const prim=d.meshes[idx].primitives[0];
   for(const [key,arr,T,width] of [['POSITION',m.p,Float32Array,3],['NORMAL',m.n,Float32Array,3],['COLOR_0',m.c,Uint16Array,4],['JOINTS_0',m.j,Uint8Array,4],['WEIGHTS_0',m.w,Uint8Array,4],['indices',m.ix,Uint32Array,1]]){
     const indices=key==='indices',id=indices?template.indices:template.attributes[key];
     let a=d.accessors[id];
     if(m===cloth){
       a={...a,bufferView:d.bufferViews.push({buffer:0})-1};
       (indices?prim:prim.attributes)[key]=d.accessors.push(a)-1;
     }
     a.count=arr.length/width;
     if(key==='POSITION')Object.assign(a,{min:m.min,max:m.max});
     add.set(a.bufferView,new T(arr));
   }
 }
 // Keep the seat and animated body. Strip weapon, gem and VFX geometry,
 // their animation takes and their binary buffers from the playable model.
 d.meshes[2].name='Errante';d.nodes.find(n=>n.mesh===2).name='Errante';
 const keep=compact?[0,2]:[0,2,5];
 d.meshes=keep.map(i=>d.meshes[i]);
 const visible=d.nodes.filter(n=>keep.includes(n.mesh));
 d.nodes=d.nodes.slice(0,skin.joints.length).concat(visible);
 d.scenes[0].nodes=[0,...visible.map((n,i)=>{n.mesh=keep.indexOf(n.mesh);return i+skin.joints.length})];
 for(const i of [2,15,16,17,18,27,28,29,30,31,32,34,35,36,37,38,39,40])d.nodes[i].name='Reserved'+i;
 d.animations=d.animations.filter(a=>Object.hasOwn(actions,a.name));
 const used=new Map();
 function use(id){if(!used.has(id))used.set(id,used.size);return used.get(id)}
 skin.inverseBindMatrices=use(skin.inverseBindMatrices);
 for(const m of d.meshes)for(const prim of m.primitives){
   for(const key in prim.attributes)prim.attributes[key]=use(prim.attributes[key]);
   prim.indices=use(prim.indices);
 }
 for(const a of d.animations){
   const samplers=a.samplers;a.samplers=[];
   a.channels=a.channels.filter(c=>!d.nodes[c.target.node].name.startsWith('Reserved'));
   for(const c of a.channels){
     const sampler=samplers[c.sampler];
     c.sampler=a.samplers.push({...sampler,input:use(sampler.input),output:use(sampler.output)})-1;
   }
 }
 d.accessors=[...used.keys()].map(id=>d.accessors[id]);
 const views=d.accessors.map(a=>a.bufferView);
 d.bufferViews=views.map(id=>d.bufferViews[id]);
 d.accessors.forEach((a,i)=>a.bufferView=i);
 let size=0;
 const chunks=d.bufferViews.map((v,i)=>{
   const a=add.get(views[i])??source.subarray(offset+v.byteOffset,offset+v.byteOffset+v.byteLength);
   v.byteOffset=size;v.byteLength=a.byteLength;size+=(a.byteLength+3)&~3;
   return new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
 });
 d.buffers[0].byteLength=size;
 const json=new TextEncoder().encode(JSON.stringify(d)),pad=(json.length+3)&~3;
 const out=new Uint8Array(28+pad+size);
 new Uint32Array(out.buffer,0,5).set([0x46546c67,2,out.length,pad,0x4e4f534a]);
 out.fill(32,20,20+pad);out.set(json,20);
 new Uint32Array(out.buffer,20+pad,2).set([size,0x004e4942]);
 chunks.forEach((a,i)=>out.set(a,28+pad+d.bufferViews[i].byteOffset));
 return out;
}
