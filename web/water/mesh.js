export function grid(n){
 const points=new Float32Array(n*n*2),index=new Uint16Array(6*(n-1)*(n-1))
 for(let i=0,j=0;i<n*n;i++){
   const x=i%n,y=(i/n)|0
   points[2*i]=(x/(n-1)-.5)*32
   points[2*i+1]=(y/(n-1)-.5)*32
   if(x&&y){index[j++]=i-n-1;index[j++]=i-n;index[j++]=i;index[j++]=i;index[j++]=i-1;index[j++]=i-n-1}
 }
 return {points,index}
}
