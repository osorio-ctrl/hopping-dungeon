function cross2(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function signed(q){return q.reduce((s,p,i)=>s+cross2(q[0],p,q[(i+1)%q.length]),0)/2}
function triangles(q){
 const sign=Math.sign(signed(q)),seq=q.map((_,i)=>i),out=[]
 while(seq.length>2){
 let i=seq.findIndex((b,j)=>{
 const a=seq[(j+seq.length-1)%seq.length],c=seq[(j+1)%seq.length]
 return sign*cross2(q[a],q[b],q[c])>1e-8&&!seq.some(k=>k!==a&&k!==b&&k!==c&&
 [[a,b],[b,c],[c,a]].every(([l,r])=>cross2(q[l],q[r],q[k])*sign>=-1e-8))
 })
 if(i<0)throw Error('Polígono inválido '+JSON.stringify(q))
 out.push([seq[(i+seq.length-1)%seq.length],seq[i],seq[(i+1)%seq.length]])
 seq.splice(i,1)
 }
 return out
}
export {triangles};
