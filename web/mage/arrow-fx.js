// One view-local pool. Coordinates follow the moving deck or the Earth ENU
// frame, independently of the camera. Art attribution in particles/CREDITS.md.
const images=['smoke_03','flame_04','light_03','circle_03','spark_07'].map(n=>new URL('./particles/'+n+'.png',import.meta.url).href);
export function arrowFX(C,scene){
 const pool=[],live=[],V=C.Cartesian3,random=Math.random;
 let cloud;
 function puff(p,i,color,size,life,speed,rise,alpha=.9){
   if(live.length>=144)return;
   cloud??=scene.primitives.add(new C.BillboardCollection({scene,blendOption:C.BlendOption.TRANSLUCENT}));
   const b=pool.pop()??cloud.add({sizeInMeters:true});
   b.show=true;b.image=images[i];b.rotation=i===1?(random()-.5)*.5:random()*6.28;
   const angle=random()*6.28,velocity=speed*(.3+.7*random());
   const tint=C.Color.fromCssColorString(color);
   live.push({p:p.slice(),v:[Math.sin(angle)*velocity,Math.cos(angle)*velocity,rise*(.48+random())],
     i,b,tint,size,life,age:0,alpha});
 }
 function dust(p,burst=false){
   for(let j=0;j<(burst?28:3);j++){
     puff(p,0,j%2?'#d7a673':'#ae835a',burst?5+random()*6:2+random()*2,burst?1.65:.95,burst?9:2,burst?5:1.6,.75);
   }
 }
 function fire(p,scale=1){
   puff(p,1,'#ff7220',2.4*scale,.48,.8*scale,3*scale);
   puff(p,1,'#ffe681',1.4*scale,.32,.55*scale,2.8*scale);
   puff(p,2,'#ff620e',3*scale,.32,0,1,.44);
   if(random()<.46)puff(p,0,'#574957',2.3*scale,1.4,1,3,.54);
 }
 function blast(p){
   puff(p,2,'#fff3c8',18,.28,0,0);
   puff(p,3,'#ffcf74',16,.46,0,0);
   for(let j=0;j<18;j++){
     puff(p,1,j%2?'#ffba31':'#ff6120',5+random()*3,.38+random()*.5,10,5);
     puff(p,4,'#ffe896',1.2,.65,19,8);
     puff(p,0,j%2?'#61555a':'#393440',6+random()*5,1.6+random(),5.8,4.4,.89);
   }
 }
 function draw(dt,m,shift,wind){
   if(!cloud)return;
   cloud.modelMatrix=C.Matrix4.clone(m);
   for(let j=live.length-1;j>=0;j--){
     const a=live[j],{p,v,b,tint,i}=a;
     a.age+=dt;
     const t=a.age/a.life;
     if(t>=1||!shift){b.show=false;pool.push(b);live.splice(j,1);continue}
     for(let k=0;k<3;k++)p[k]+=shift[k]+dt*(v[k]+(i===0?wind[k]*.17:0));
     if(i===4)v[2]-=dt*19;
     else for(let k=0;k<2;k++)v[k]*=Math.exp(-dt*1.65);
     b.position=new V(...p);
     b.width=b.height=a.size*(i===3?.1+1.3*Math.sqrt(t):i===0?.32+t:i===1?1.1-t:.9+t*.6);
     tint.alpha=a.alpha*(1-t*t);b.color=tint;
   }
 }
 function zap(p){
   puff(p,2,'#57dfff',3.5,.18,0,0,.66);
   for(let i=0;i<4;i++)puff(p,4,'#beffff',.48,.24,3,1.3);
 }
 return {draw,blast,fire,dust,zap,clear(){for(const a of live){a.b.show=false;pool.push(a.b)}live.length=0}};
}
