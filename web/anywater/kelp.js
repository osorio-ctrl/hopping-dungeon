import {offset} from '../magic/coordinates.js';

// Callers supplying a continuous test or preview grid may omit the sampler.
export function plantReef(verts,indices,anchor,items,step,half,mobile,surface,cuts){
  const row=half*2+1;
  function sample(x,y){
    const u=x/step+half,v=y/step+half,i=Math.floor(u),j=Math.floor(v);
    const a=u-i,b=v-j,k=(j*row+i)*6+2;
    const l=verts[k+6],r=verts[k+row*6];
    return a+b<=1?verts[k]*(1-a-b)+l*a+r*b:
      l*(1-b)+r*(1-a)+verts[k+row*6+6]*(a+b-1);
  }
  const bed=surface??sample;
  const faces=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
  let count=0;
  for(const p of items){
    const [x,y]=offset(anchor,p),r=x*x+y*y;
    if(r>(mobile?46:61)**2||Math.max(Math.abs(x),Math.abs(y))>=step*half-1.5)continue;
    const z=(p.root??bed(x,y))-.09;
    if(!(z< -1.5&&z> -53))continue;
    const v=p.variation,tall=v>.71,fan=!tall&&v>.34;
    const h=Math.min(-z-.45,tall?2.6+v:fan?1.1+v:.65+v);
    const blade=p.form==='kelp',grass=p.form==='grass',ribbon=p.form==='ribbon';
    const flexible=blade||grass||ribbon;
    const units=blade?20:ribbon?12:10;
    const size=blade?4.1+v*3.4:grass?.48+.46*v:ribbon?1.4+1.15*v:1.02+1.37*v;
    const cell=p.form?Math.min(size,-z-.5)/units:h/(tall?17:10),swap=Math.sin(p.heading)>0;
    const material=!p.form?1:flexible?(blade?2:grass?3:4):10+p.palette;
    const shade=.5+.45*Math.sin(p.phase),near=r<(mobile?21:33)**2;
    // All adjoining faces use the same height-dependent bend in the shader.
    function block(dx,dy,base,w,d,top,tint=0){
      const k=verts.length/6,cx=x+cell*(swap?dy:dx),cy=y+cell*(swap?dx:dy);
      const a=cell*(swap?d:w)/2,b=cell*(swap?w:d)/2;
      if(cuts){
        const scale=p.form?cell:h;
        const boxes=cuts.split([cx,cy,z+scale*(base+top)/2,a*2,b*2,(top-base)*scale,1,material]);
        if(boxes){
          for(const [u,v,t,w,d,e] of boxes){
            const start=verts.length/6;
            for(const l of [t-e/2,t+e/2]){
              const f=(l-z)/scale,lift=p.form?f/units:f,ink=p.form?tint+.15*Math.cos(p.phase):shade+tint;
              for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]])
                verts.push(u+dx*w/2,v+dy*d/2,l,lift,material,ink);
            }
            for(const index of faces)indices.push(start+index);
          }
          return;
        }
      }
      for(const f of [base,top]){
        const height=z+(p.form?cell:h)*f;
        const lift=p.form?f/units:f,ink=p.form?tint+.15*Math.cos(p.phase):shade+tint;
        verts.push(cx-a,cy-b,height,lift,material,ink, cx+a,cy-b,height,lift,material,ink,
          cx+a,cy+b,height,lift,material,ink, cx-a,cy+b,height,lift,material,ink);
      }
      for(const index of faces)indices.push(k+index);
    }
    if(p.form){colony(p,near,block);count++;continue}
    block(0,0,0,1,1,1);
    if(tall){
      for(let j=0;j<5;j++){
        if(!near&&j%3)continue;
        const sign=j%2?1:-1,f=.19+j*.15;
        block(sign*1.5,0,f,2,1,f+.085,.035);
        if(near)block(sign*2,0,f+.085,1,1,f+.19,.17);
      }
    }else{
      for(const side of [-1,1]){
        const end=(side===1?.8:.65)+.06*Math.cos(p.phase);
        block(side,0,fan?.23:0,1,1,end,-.05);
        if(near){
          block(side*2,0,fan?.39:0,1,1,end-.09,.11);
          block(0,side,0,1,1,end-.18,-.04);
        }
      }
    }
    // A low skirt of seagrass gives nearby colonies a clustered silhouette.
    if(near&&fan){
      const shoots=mobile?3:7;
      for(let j=0;j<shoots;j++){
        const theta=p.phase+j*2.4,radius=.57+j*.11;
        const dx=Math.cos(theta)*radius,dy=Math.sin(theta)*radius;
        const base=(bed(x+dx,y+dy)-.055-z)/h;
        block((swap?dy:dx)/cell,(swap?dx:dy)/cell,base,.72,.72,base+.18+.036*j,.14);
      }
    }
    count++;
  }
  return count;
}

// Build on a small integer lattice. Each box shares the bottom light
// gradient of its colony. Hard coral has zero wave displacement.
function colony(p,near,block){
  const v=p.variation,mirror=Math.cos(p.phase)<0?-1:1;
  if(p.form==='kelp'){
    const stems=near?3:1;
    for(let s=0;s<stems;s++){
      const side=s===0?0:s===1?1:-1,h=s===0?19:s===1?14:11;
      let x=side*1.45;
      for(let j=0;j<h;j+=4){
        const a=Math.min(h,j+4);
        block(x,side,j,1.1,1.15,a,.01);
        const sign=(j%8?1:-1)*mirror;
        if(j+1<h){
          block(x+sign*1.25,side,j+1,1.5,1,Math.min(h,j+2.25),.12);
          if(near)block(x+sign*1.65,side,j+2,.85,1,Math.min(h+.4,j+3.9),.24);
        }
        x+=.48*sign;
      }
      block(x,side,h-.5,1.5,1.2,h+1,.2);
    }
  }else if(p.form==='ribbon'||p.form==='grass'){
    const n=near?9:4;
    for(let i=0;i<n;i++){
      const x=i%3-1,y=Math.floor(i/3)-1,h=5+((i*7+Math.floor(v*9))%6);
      const f=p.form==='grass'?1:1.6;
      block(x*f,y,0,.86,1,h,.16*Math.cos(i));
      if(near&&p.form==='ribbon'){
        block(x*f+.65*mirror,y,h-2,1.6,.96,h+.7,.13);
        block(x*f+1.2*mirror,y,h+.7,.9,.96,h+2,.29);
      }
    }
  }else if(p.form==='table'){
    block(0,0,0,2.1,2,7,-.14);
    for(let j=0;j<3;j++){
      const x=j===2?0:j===1?2.6:-2.4,y=j===2?0:j===1?-1:1,h=2+j*2.5;
      block(x,y,h,6,4,h+1,.11*j);
      block(x,y,h,4,6,h+1,.11*j);
      if(near)block(x,y,h+1,3,3,h+1.65,.2*j);
    }
  }else if(p.form==='cups'||p.form==='bloom'){
    for(let i=0;i<(near?5:3);i++){
      const x=i===0?0:i%2?2.45:-2.45,y=i===0?0:i<3?1.2:-1.55;
      const h=i===0?9:3+((i*3+Math.floor(v*6))%5);
      block(x,y,0,1.65,1.65,h-1,-.09);
      block(x,y,h-1,2.24,2.24,h,.13);
      if(p.form==='bloom')block(x,y,h,1.15,1.15,h+1,.52);
      else if(near){
        for(const d of [-1,1]){
          block(x+d*.82,y,h,.6,2.24,h+.58,.34);
          block(x,y+d*.82,h,1.04,.6,h+.58,.34);
        }
      }
    }
  }else{
    const fan=p.form==='fan';
    block(0,0,0,2,2,3,-.16);
    block(0,0,3,1.25,1.25,9,.06);
    for(const sign of [-1,1]){
      const y=sign===mirror?0:.36,h=sign===mirror?6:7;
      block(sign*1.65,y,2,3,1.4,3.3,-.08);
      block(sign*2.8,y,3,1.32,1.4,h,.08);
      block(sign*3.75,y,h-1,2.8,1.35,h+.22,.12);
      block(sign*4.66,y,h,1.12,1.12,h+2,.27);
      if(near){
        block(sign*2.32,y,h,1.23,1.2,h+2.55,.29);
        block(sign*1.04,0,5,1.22,1,6.4,.18);
        if(fan){
          block(sign*5.6,y,h+1,1.6,1,h+2,.31);
          block(sign*6.2,y,h+2,.95,1,h+3,.39);
        }else{
          block(0,sign*1.42,3,1.4,2.5,4.4,.01);
          block(0,sign*2.36,4,1.3,1.25,6.15,.24);
        }
      }
    }
    if(near)block(0,0,9,1.15,1.15,10,.35);
  }
}
