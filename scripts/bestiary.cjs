const fs=require('node:fs'),path=require('node:path').posix;
const root='web/';
const read=p=>fs.readFileSync(root+p,'utf8');
const assets={};
for(const p of ['leviatham/valley.bin','terrain/regions/aconcagua/metadata.json','terrain/regions/aconcagua/elevation.bin',...fs.readdirSync(root+'fauna/models').map(n=>'fauna/models/'+n)]){
 assets[p]='data:application/octet-stream;base64,'+fs.readFileSync(root+p).toString('base64');
}
function page(name,entry){
 const imports={};
 function collect(file){
  const key='hd/'+file;
  if(key in imports)return key;
  imports[key]=null;
  const js=read(file).replace(/((?:from\s*|import\s*(?:\(\s*)?)['"])(\.{1,2}\/[^'"]+\.js)(['"])/g,(_,prefix,spec,quote)=>{
   return prefix+collect(path.join(path.dirname(file),spec))+quote;
  });
  imports[key]='data:text/javascript;base64,'+Buffer.from(js).toString('base64');
  return key;
 }
 const first=collect(entry);
 console.log(first,Object.keys(imports).length);
 let html=read(name).replace('<link rel="stylesheet" href="./leviatham/viewer.css">',()=>'<style>'+read('leviatham/viewer.css')+'</style>');
 const whale=name==='leviatham.html';
 html=html.replace('</head>','<style>#live,#exit,#backMap{display:none!important}</style></head>');
 const code=(whale?'<script>window.HD_FILES=parent.HD_FILES</script>':'')+'<script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "'+first+'";</script>';
 return html.replace('<script type="module" src="./'+entry+'"></script>',()=>code);
}
function setup(mage,whale){
 const raw=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 async function unzip(s){
  const stream=new Blob([raw(s)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
 }
 window.mageBytes=async()=>{
  const [length,head,parts]=mage,b=new Uint8Array(length);
  b.set(raw(head));
  for(const [p,n,stride,data] of parts){
    const a=new Uint8Array(await unzip(data));
    for(let k=stride;k<n;k++)a[k]+=a[k-stride];
    b.set(a,p);
  }
  return b.buffer;
 };
 let whaleFrame;
 async function switchAnimal(){
  if(location.hash!=='#whale'){whaleFrame?.remove();whaleFrame=null;return}
  const [files,html]=JSON.parse(new TextDecoder().decode(await unzip(whale)));
  window.HD_FILES=files;
  if(location.hash!=='#whale'||whaleFrame)return;
  whaleFrame=document.createElement('iframe');
  whaleFrame.title='Leviatham ballena';
  whaleFrame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100;background:#101224';
  whaleFrame.srcdoc=html;document.body.append(whaleFrame);
 }
 window.addEventListener('message',e=>{if(e.source===whaleFrame?.contentWindow&&(e.data?.bossPage==='moth'||e.data?.closeMage))location.hash='moth'});
 window.addEventListener('hashchange',switchAnimal);switchAnimal();
}
const zlib=require('node:zlib');
const pack=buf=>zlib.gzipSync(buf,{level:9}).toString('base64');
const whale=pack(JSON.stringify([assets,page('leviatham.html','leviatham/viewer.js')]));
const glb=fs.readFileSync('web/mage/maga.glb'),len=glb.readUInt32LE(12);
const meta=JSON.parse(glb.subarray(20,20+len)),extra=[];
const mesh=meta.meshes.find(m=>m.name==='Maga').primitives[0];
const indices=['POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0'].map(n=>mesh.attributes[n]).concat(mesh.indices);
for(const j of indices){
 const v=meta.bufferViews[meta.accessors[j].bufferView],p=28+len+v.byteOffset;
 const bytes=Buffer.from(glb.subarray(p,p+v.byteLength)),stride=v.byteLength/meta.accessors[j].count;
 for(let k=bytes.length-1;k>=stride;k--)bytes[k]-=bytes[k-stride];
 extra.push([p,bytes.length,stride,pack(bytes)]);
}
const mage=[glb.length,glb.subarray(0,len+28).toString('base64'),extra];
const runtime='('+setup.toString()+')('+JSON.stringify(mage)+','+JSON.stringify(whale)+');const modules={};\n';
const visited=new Set();
let body='';
function compile(file){
 if(visited.has(file))return file;
 visited.add(file);
 let js=fs.readFileSync('web/'+file,'utf8').replace(/\r/g,'').replace(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/g,(_,names,spec)=>{
  const key=compile(path.join(path.dirname(file),spec));
  return 'const {'+names+'}=modules['+JSON.stringify(key)+'];';
 });
 const exports=[];
 js=js.replace(/export (class|function|const|let) (\w+)/g,(_,type,name)=>{exports.push(name);return type+' '+name});


 body+='modules['+JSON.stringify(file)+']=(()=>{\n'+js+'\nreturn {'+exports.join(',')+'}})();\n';
 return file;
}
compile('moth/viewer.js');
new Function(runtime+body);
const doc=fs.readFileSync('web/polilla.html','utf8').replace('./leviatham.html','#whale').replace('<a id="backMap"','<a hidden id="backMap"').replace('<script type="module" src="./moth/viewer.js"></script>',()=>'<script>(()=>{\n'+runtime+body+'})();</script>');
fs.mkdirSync('outputs',{recursive:true});
fs.writeFileSync('outputs/Bestiario-Polillas.html',doc);
fs.writeFileSync('outputs/Bestiario-Presas.html',doc.replace(whale,'').replace('<a id="switchWhale"', '<a hidden id="switchWhale"'));
console.log({mage:JSON.stringify(mage).length,whale:whale.length,doc:doc.length});
