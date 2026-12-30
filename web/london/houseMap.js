// Draw the same partitions, landings and open thresholds as the builder.
export function houseMap(button,canvas){
 const g=canvas.getContext('2d');
 let open=false,stamp;
 button.onclick=()=>{open=!open;button.setAttribute('aria-expanded',String(open));stamp=null;canvas.hidden=!open};
 return ({scale},room,q)=>{
   button.disabled=!room;canvas.hidden=!open||!room;
   if(canvas.hidden)return;
   const {p,j}=room,u=(q.x-p.x)/scale,v=(q.z-p.z)*p.s/scale;
   const key=[p.id,j,Math.round(u*20),Math.round(v*20)].join('/');
   if(key===stamp)return;
   stamp=key;
   g.setTransform(1,0,0,1,0,0);g.fillStyle='#14202f';g.fillRect(0,0,448,416);
   g.translate(224,p.s<0?388:28);g.scale(40,40*p.s);
   const rect=(x,z,w,d,c)=>{g.fillStyle=c;g.fillRect(x,z,w,d)};
   rect(-4.95,0,9.9,9,'#746452');
   rect(2.93,1.874,1.92,5.225,'#293945');
   for(let i=0;i<19;i++)rect(3,1.88+i*.275,1.81,.054,'#dcb074');
   if(j){
     rect(-4.86,5,4.17,3.88,'#305966');rect(-.59,5,1.91,3.88,'#527e86');
     for(const x of [-.67,1.36])rect(x,4.95,.14,4,'#ffeacd');
     for(const [x,w] of [[-4.87,2.53],[-1.1,.86],[.96,.47]])rect(x,4.881,w,.14,'#ffeacd');
   }else rect(-.75,-.09,1.5,.16,'#a0f2bd');
   g.fillStyle='#fff0a2';g.beginPath();g.arc(u,v,.158,0,Math.PI*2);g.fill();
 };
}
