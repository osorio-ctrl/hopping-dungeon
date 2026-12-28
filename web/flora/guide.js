import {foliage} from './particles.js';
import {leafAtlas} from './leaves.js';
import {biomes} from './catalog.js';
import {models,fauna} from './habitat.js';

function plate(canvas,vertices,angle){
  const ctx=canvas.getContext('2d');
  const c=Math.cos(angle),s=Math.sin(angle),faces=[];
  let l=0,r=0,b=0,t=0;
  for(let i=0;i<vertices.length;){
    const tile=vertices[i+10],step=tile<0?33:66;
    if(vertices[i+6]>2){i+=step;continue;}
    const f={depth:0,points:[],tile,roll:vertices[i+9],
      color:'rgb('+Array.from(vertices.subarray(i+3,i+6),x=>Math.round(255*x)).join(',')+')'};
    for(let j=i;j<i+(tile<0?33:11);j+=11){
      const x=vertices[j]*c+vertices[j+1]*s,z=vertices[j+2],d=vertices[j+1]*c-vertices[j]*s;
      const h=z*.96+d*.28;
      f.w=Math.abs(vertices[j+7]);f.h=Math.abs(vertices[j+8]);
      l=Math.min(l,x-f.w);r=Math.max(r,x+f.w);t=Math.max(t,h+f.h);b=Math.min(b,h-f.h);
      f.depth+=(d*.96-z*.28)/(tile<0?3:1);
      f.points.push([x,h]);
    }
    faces.push(f);
    i+=step;
  }
  ctx.resetTransform();ctx.clearRect(0,0,320,320);
  const scale=270/Math.max(r-l,t-b);
  ctx.translate(160-(l+r)*scale*.5,155+(t+b)*scale*.5);
  ctx.beginPath();ctx.ellipse(0,0,(r-l)*scale*.33,10,0,0,Math.PI*2);
  ctx.fillStyle='#456d4a38';ctx.fill();
  ctx.scale(scale,-scale);
  ctx.lineWidth=.75/scale;
  ctx.lineJoin='round';
  const stamp=document.createElement('canvas');
  stamp.width=stamp.height=128;
  const g=stamp.getContext('2d');
  for(const f of faces.sort((a,b)=>b.depth-a.depth)){
    if(f.tile>=0){
      g.globalCompositeOperation='copy';
      g.drawImage(leafAtlas(),(f.tile%4)*256,Math.floor(f.tile/4)*256,256,256,0,0,128,128);
      g.globalCompositeOperation='source-atop';
      g.fillStyle=f.color;
      g.globalAlpha=.84;
      g.fillRect(0,0,128,128);
      g.globalAlpha=1;
      ctx.save();ctx.translate(...f.points[0]);ctx.rotate(f.roll);ctx.scale(1,-1);
      ctx.drawImage(stamp,-f.w,-f.h,f.w*2,f.h*2);
      ctx.restore();continue;
    }
    ctx.beginPath();
    for(const p of f.points)ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle=ctx.strokeStyle=f.color;ctx.fill();ctx.stroke();
  }
}
const cover=['Agua','Coníferas perennes','Frondosas perennes','Coníferas caducas','Frondosas caducas',
  'Bosque mixto','Matorral cerrado','Matorral abierto','Sabana arbolada','Sabana','Pastizal',
  'Humedal','Cultivos','Zona urbana','Mosaico agrícola','Hielo','Suelo desnudo'];
export function guide(root,site){
  root.innerHTML=`<div class="folio"><small>HOPPING DUNGEON · ATLAS DE CAMPO</small>
    <h2>Herbario</h2><p class="location"></p>
    <select aria-label="Bioma"></select>
    <p class="fauna"></p><div class="sheets" aria-live="polite"></div>
    <div class="source">Toca una ilustración para girar el modelo. Cada ficha tiene su propia escala.
    Las especies son referencias del bioma y los animales son grupos posibles. El índice de observaciones refleja el esfuerzo de registro, no el tamaño de las poblaciones.
    <p>Ecorregiones de <a href="https://doi.org/10.1093/biosci/bix014" target="_blank" rel="noopener">Dinerstein et al. · RESOLVE 2017</a> adaptadas a una cuadrícula terrestre
    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>).
    Cobertura y verdor de NASA MODIS. Observaciones de GBIF vía SpaceTime, 2024.</p></div></div>`;
  const select=root.querySelector('select'),sheets=root.querySelector('.sheets');
  if(site){
    root.querySelector('.location').textContent=site.name+' · '+(cover[site.cover]??'Sin clasificar')+
      ' · NDVI relativo '+Math.round(site.green*100)+' % · Índice de observaciones de fauna '+site.observations+'/255';
  }
  for(let i=1;i<biomes.length;i++)select.add(new Option(String(i).padStart(2,'0')+' · '+biomes[i].name,i));
  select.value=site?.biome||1;
  let generation=0;
  select.onchange=async()=>{
    const id=+select.value,n=++generation,group=biomes[id];
    root.querySelector('.fauna').textContent='Fauna típica del bioma · '+fauna(id,site)+'.';
    sheets.textContent='Preparando ilustraciones…';
    let meshes;
    try{meshes=await models(id);}
    catch{if(n===generation)sheets.textContent='No se pudo cargar este bioma. Intenta seleccionarlo otra vez.';return;}
    if(n!==generation)return;
    sheets.replaceChildren();
    for(const start of [0,5]){
      const h=document.createElement('h3'),grid=document.createElement('div');
      h.textContent=start?'Sotobosque y otras plantas':'Árboles'+(id===11?' del límite forestal':'');
      sheets.append(h,grid);
      for(let i=start;i<start+5;i++){
        const item=group.species[i],card=document.createElement('article');
        card.innerHTML=`<button aria-label="Girar ${item.name}"><canvas width="320" height="320"></canvas></button>
          <b>${item.name}</b><i>${item.latin}</i><span>${item.height.toLocaleString('es')} m</span>
          <a href="https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=${encodeURIComponent(item.latin)}" target="_blank" rel="noopener">Ver fotos ↗</a>`;
        grid.append(card);
        let angle=.33;
        const mesh=foliage(meshes[i],item,id*10+i,false);
        const render=()=>plate(card.querySelector('canvas'),mesh,angle);
        card.querySelector('button').onclick=()=>{angle+=Math.PI/4;render();};
        render();
      }
    }
  };
  select.onchange();
}
export function installGuide(help,info){
  const container=document.getElementById('guide'),entry=document.getElementById('botany');
  function toggle(on){
    container.hidden=!on;
    help.classList.toggle('catalog',on);
    document.getElementById('instructions').hidden=on;
    entry.textContent=on?'← Destinos':'Herbario';
    help.scrollTop=0;
    if(on)guide(container,info.site);
    else container.replaceChildren();
  }
  entry.onclick=()=>toggle(container.hidden);
  help.addEventListener('close',()=>toggle(false));
}
