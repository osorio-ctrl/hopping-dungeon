export async function atlasData(raw,registryOnly=false){const blobs=JSON.parse(raw.split('const blobs=')[1].split(';')[0]);const layout=[[0,0,-1],[22,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[24,1,-1],[4,1,-1],[0,0,-1],[68,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,12],[0,0,13],[0,0,14],[0,0,15],[0,0,2],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[12,0,-1],[0,0,-1]];
async function data(i,t){
 let s=atob(blobs[i]),b=new Uint8Array(s.length)
 for(let j=0;j<s.length;j++)b[j]=s.charCodeAt(j)
 let u=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 const [stride,d,ref]=layout[i]
 if(stride){
 let a=new Uint8Array(u.length),o=0
 for(let k=0;k<stride;k++)for(let j=k;j<u.length;j+=stride){
 let last=j<stride?0:a[j-stride],v=u[o++];a[j]=d===1?v+last:d===2?v^last:v
 }
 u=a
 }
 if(ref>=0){let other=await data(ref,Uint8Array);for(let j=0;j<u.length;j++)u[j]^=other[j]}
 if(i===1){
 let n=new Int16Array(u.buffer)
 for(let j=11;j<n.length;j++)n[j]+=n[j-11]
 u=new Uint8Array(Float32Array.from(n,(v,i)=>v===-32768?-0:i%11?v/4:v).buffer)
 }
 if(i===4||i===5){
 let v=await data(10,Float32Array),list=[]
 for(let j=0;j<v.length;j+=17){
 let k=v[j+15]
 if(i===4&&k>=10&&k<=12)list.push(...v.subarray(j,j+12))
 if(i===5&&k===8)list.push(v[j],v[j+2])
 }
 u=new Uint8Array((i===4?new Float32Array(list):new Int16Array(list)).buffer)
 }
 if(i===26){
 let n=new Int16Array(u.buffer),list=[]
 for(let j=6;j<n.length;j++)n[j]+=n[j-6];for(let j=0;j<n.length;j+=6)list.push(Array.from(n.subarray(j,j+6)))
 u=new TextEncoder().encode(JSON.stringify(list))
 }
 if(i===22){
 let d=JSON.parse(new TextDecoder().decode(u)),base=await data(0)
 for(let k in d)if(d[k]==='@shared')d[k]=base[k]
 d.plots=base.plots.slice(0,1532)
 if(!t)return d
 u=new TextEncoder().encode(JSON.stringify(d))
 }
 return t?new t(u.buffer):JSON.parse(new TextDecoder().decode(u))
}
if(registryOnly){
 const [city,spec]=await Promise.all([data(0),data(25)]);
 const extra=JSON.parse(raw.split('const extra6=')[1].split('\n')[0]);
 return [...city.plots,...extra.towns.flatMap(t=>t.plots)].filter(p=>p.spec||spec[p.id]);
}
return Promise.all([data(0),data(1,Float32Array),data(5,Int16Array),data(9),data(24),data(25),data(2,Uint8Array),data(3,Uint8Array),...[12,13,14,15].map(i=>data(i,Uint8Array))])}