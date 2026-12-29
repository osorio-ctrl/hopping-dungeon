// Integer coordinates, with y pointing toward the swimming bells or beak.
const {sin,cos,PI,abs,round,max}=Math;
const sides=[-1,1];

export function siphon(id,{joint,oval,line,dot}){
 // Two opposed nectophores, then a succession of feeding units.
 let parent=0;
 for(let i=1;i<=44;i++)parent=joint('spine',parent,0,86-4*i,0,2,0,i);
 for(const d of sides){
   const b=joint('bell',0,0,86,d*2,0,d);
   oval(0,92,d*3,4.8,8,3.8,(x,y,z)=>{
     const rim=abs(x)>=4||abs(z-d*3)>=3||y>=98;
     return rim?3:abs(x)<2&&y>90?1:2;
   },b);
   line([0,86,d],[0,97,d*3],1,5,b);
 }
 for(let i=0;i<=44;i++){
   const y=86-i*4;
   oval(0,y,0,2.1,2.35,2.35,(x,j,z)=>z>0?(i%3===1?3:2):1,i);
   line([0,y,0],[0,y-2,0],.8,4,i);
   for(const d of sides){dot(2*d,y,-1,4,i);dot(2*d,y-1,-1,5,i)}
   if(i%2)continue;
   const d=i%4?1:-1,b=joint('thread',i,0,y,-2,0,d,i);
   const h=round(17+5*sin(i*.7)+3*cos(i*1.9));
   let link=b;
   for(let k=2;k<=h;k++){
     if(i>0&&i%8===0&&k===9)link=joint('thread',b,d,y-2,-9,0,d,i);
     const x=round(d*(1+sin(k*.34+i))),j=y-round((k-2)*.24+sin(i+k*.35));
     dot(x,j,-k,k===h?5:k%4===0?4:3,link);
     if(k%5===0)dot(x+d,j,-k,5,link);
   }
 }
 // One representative gastrozooid under the stem, not a head or an eye.
 const mouth=joint('oral',4,0,70,-2);
 oval(0,70,-3,1.7,2,2,4,mouth);dot(0,71,-5,7,mouth);
}

export function vampire(id,{joint,oval,line,dot}){
 // Paired ear-like fins and a rounded mantle. The mouth is between the arms.
 oval(0,-11,0,8.6,14,9,(x,y,z)=>z>4?3:y< -18?2:1);
 oval(0,-2,0,9,7,8.4,(x,y,z)=>z< -4?1:2);
 for(const d of sides){
   const fin=joint('ear',0,d*6,-15,1,1,d);
   for(let i=0;i<11;i++)oval(d*(6+i),-15-i*.38,1+.04*i*i,1.2,5-i*.33,1.5,i>8?4:3,fin);
   dot(9*d,-2,1,8);dot(9*d,-1,1,8);dot(9*d,-2,0,8);
 }
 const jaw=joint('jaw',0,0,4,0);
 oval(0,4,0,3,2,3,0);oval(0,5,-1,2.4,2,1.4,6,jaw);
 // A scalloped membrane shares radial weights between adjacent arms.
 for(let i=0;i<8;i++){
   const a=i*PI/4,b=joint('cloak',0,6*cos(a),1,6*sin(a),0,0,a);
   for(let j=0;j<22;j++){
     const u=j/21,r=6.3+9*u;
     const cells=round(16*(1-Math.pow(u,3.4)));
     for(let k=0;k<=cells;k++){
       const f=k/16,t=a+f*PI/4;
       if(j>14+7*(1-sin(PI*f)))continue;
       const v=r*(1-.13*sin(f*PI)*u);
       dot(v*cos(t),1+j,v*sin(t),k===0?4:j>=13+7*(1-sin(PI*f))?3:1,b);
     }
     if(j%3===0)dot((r-1)*cos(a),1+j,(r-1)*sin(a),6,b);
   }
   line([15*cos(a),22,15*sin(a)],[16*cos(a),27,16*sin(a)],.75,3,b);
   dot(16*cos(a),27,16*sin(a),5,b);
 }
 for(const d of sides){
   let t=joint('filament',0,d*6,0,3,2,d);
   for(let i=0;i<=22;i++){
     const p=[d*(6+i*.95),i*.38,3+3*sin(i*.23)];
     if(i&&i%4===0)t=joint('filament',t,...p,2,d);
     dot(...p,i===22?5:4,t);
   }
 }
}

export function seabird(id,{joint,oval,line,dot}){
 const giant=id==='giant-petrel',small=id==='wilson',ful=id==='fulmar',brow=id==='black-browed';
 const w=giant?6:ful?6.5:small?4.6:5,l=giant?16:ful?15:small?12:13;
 const h=ful?7:giant?6:5;
 oval(0,0,0,w,l,h,(x,y,z)=>small&&y< -8&&z>0?4:z>1?1:4);
 // A rounded tail on the petrels, white rump and trailing feet on Wilson's.
 oval(0,-l-2,0,w+.6,small?8:6,1.55,(x,y)=>small&&y> -l-2?4:ful?2:0);
 const neck=joint('neck',0,0,l-6,1);
 line([0,l-6,0],[0,l+2,5],w*.65,giant||small?2:4,neck);
 oval(0,l+2,5,w*.77,ful?6:5,w*.8,(x,y,z)=>brow&&z===7&&y<=l+4?0:giant||small?2:3,neck);
 const bill=small?4:ful?6:giant?10:9,tip=l+6+bill,base=l+5;
 line([0,base,5],[0,tip,4],giant?2.45:small?1:1.65,6,neck,small?.8:1.15);
 dot(0,tip,3,5,neck);
 if(!brow)line([0,base,7],[0,base+3,7],.8,5,neck);
 const jaw=joint('beak',neck,0,base,4);
 line([0,base,3],[0,tip-1,2],giant?1.6:.98,5,jaw,.7);
 for(const d of sides){
   dot(d*round(w*.76),l+3,6,8,neck);
   const b=joint('wing',0,d*4,3,2,1,d);
   const elbow=joint('elbow',b,d*17,5,4,1,d);
   const wrist=joint('wrist',elbow,d*30,6,5,1,d);
   const tips=joint('primaries',wrist,d*44,0,3,1,d);
   for(let i=3;i<=58;i++){
     const y=i<30?3+.12*i:6.6-(i-30)*(small?.63:ful?.55:.42);
     const z=i<28?2+i*.12:5-(i-28)*.13;
     const chord=(brow?6.7:small?7:8.5)*(i<28?1-.004*i:.89-.025*(i-28));
     oval(d*i,y,z,1,max(chord,1),1.55,(x,j,k)=>{
       if(i>46||abs(j-y)>chord-1)return 0;
       if(small)return i>21&&j<y-1?3:1;
       if(giant)return j<y-2?2:1;
       return k<z?4:brow?0:2;
     },i<17?b:i<30?elbow:i<44?wrist:tips);
   }
 }
}
