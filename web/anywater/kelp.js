import {offset} from '../magic/coordinates.js';

// The sea floor is a triangle mesh. Sample its actual two planes so a root
// stays embedded even where the bathymetry changes rapidly near a shore.
export function plantReef(verts,indices,anchor,items,step,half,mobile){
  const row=half*2+1;
  function bed(x,y){
    const u=x/step+half,v=y/step+half,i=Math.floor(u),j=Math.floor(v);
    const a=u-i,b=v-j,k=(j*row+i)*6+2;
    const l=verts[k+6],r=verts[k+row*6];
    return a+b<=1?verts[k]*(1-a-b)+l*a+r*b:
      l*(1-b)+r*(1-a)+verts[k+row*6+6]*(a+b-1);
  }
  const faces=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
  let count=0;
  for(const p of items){
    const [x,y]=offset(anchor,p),r=x*x+y*y;
    if(r>(mobile?46:61)**2||Math.max(Math.abs(x),Math.abs(y))>=step*half-1.5)continue;
    const z=bed(x,y)-.09;
    if(!(z< -1.5&&z> -53))continue;
    const v=p.variation,tall=v>.71,fan=!tall&&v>.34;
    const h=Math.min(-z-.45,tall?2.6+v:fan?1.1+v:.65+v);
    const cell=h/(tall?17:10),swap=Math.sin(p.heading)>0;
    const shade=.5+.45*Math.sin(p.phase),near=r<(mobile?21:33)**2;
    // All adjoining faces use the same height-dependent bend in the shader.
    function block(dx,dy,base,w,d,top,tint=0){
      const k=verts.length/6,cx=x+cell*(swap?dy:dx),cy=y+cell*(swap?dx:dy);
      const a=cell*(swap?d:w)/2,b=cell*(swap?w:d)/2;
      for(const f of [base,top]){
        const height=z+h*f;
        verts.push(cx-a,cy-b,height,f,1,shade+tint, cx+a,cy-b,height,f,1,shade+tint,
          cx+a,cy+b,height,f,1,shade+tint, cx-a,cy+b,height,f,1,shade+tint);
      }
      for(const index of faces)indices.push(k+index);
    }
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
