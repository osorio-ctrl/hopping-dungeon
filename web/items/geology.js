// Depth below local rock cover in metres. These are exposure bands for
// exploration, not formation pressures or absolute elevations.
export const strata={
 iron:[6,180],copper:[45,350],gold:[140,540],lapis:[250,670],
 emerald:[390,830],ruby:[560,1050],diamond:[900,2100]
};
export function veins(net){
 const best=new Map(),result=[];
 for(const c of net.cells.values()){
   if(c.open||c.shelf||c.broken||c.cap||c.pool>c.floor||c.pendant)continue;
   const depth=c.land-c.floor-.9;
   if(depth<6)continue;
   // Pick a wall with solid rock behind it. The centre of the route
   // remains free. One vein per local pocket, with a seeded host rock.
   let wall;
   for(const d of [1,-1,1024,-1024])if(!net.neighbour(c,d)){wall=d;break}
   if(!wall)continue;
   const zone=Math.floor(c.i/13)+Math.floor(c.j/9)*64;
   const roll=net.rand(c.i,c.j,775);
   if(best.has(zone)&&best.get(zone).roll>=roll)continue;
   const keys=Object.keys(strata).filter(k=>depth>=strata[k][0]&&depth+1<=strata[k][1]);
   if(!keys.length)continue;
   const key=keys[Math.floor(net.rand(zone,42,310)*keys.length)];
   const dx=wall%1024,dy=Math.trunc(wall/1024),h=net.step/2-.16;
   best.set(zone,{id:net.site.id+'/'+c.i+'/'+c.j,key,roll,c,dx,dy,
     x:c.x+dx*h,y:c.y+dy*h,z:c.floor+.06,depth});
 }
 for(const n of best.values())result.push(n);
 return result;
}

// A contiguous stair folded through uncut rock behind the last chamber.
// Each traverse has different endpoints, bends, landings and pockets.
// Leave solid pillars between adjacent levels of the folded passage.
export function descend({rows,centres,rand,carve,cells}){
 let x=Math.floor(centres.at(-1)),y=rows-1;
 const entry=cells.get(x+y*1024);
 if(!entry)return rows;
 let z=entry.floor,sign=rand(0,0,801)<.5?1:-1;
 const last=rows+3+7*6;
 function stamp(i,j,side=0){
   const c=carve(i,j,6+3*rand(i,j,440),side===0,true,z,false,0,true);
   if(c&&j>=rows){c.deep=true;c.floor=Math.min(c.floor,z);c.core||=!side}
 }
 function bridge(to){
   for(;y<to;){
     y++;for(let i=-1;i<=1;i++)stamp(x+i,y,i);
   }
 }
 for(let k=0;k<8;k++,sign=-sign){
   const base=rows+3+k*6,end=sign*(102+Math.floor(17*rand(k,1,811)));
   bridge(base);
   const start=x;
   for(;;){
     const t=(x-start)/(end-start);
     const bend=Math.round(Math.sin(t*Math.PI)*Math.sin(x*.064+k)*.95);
     const previous=y;
     y=base+bend;
     if(y!==previous)stamp(x,previous);
     const wide=rand(k,Math.floor(x/12),820)>.73&&bend===0;
     for(let j=-1;j<=1;j++)stamp(x,y+j,j);
     if(wide)stamp(x,y+2,2);
     if(x===end)break;
     x+=sign;
     z-=rand(x,k,821)>.18?.75:.5;
   }
 }
 bridge(last+2);
 return last+3;
}
