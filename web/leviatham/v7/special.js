
function specialise(m){
 if(!m.plotId)return m
 let u=m.originalUse
 const kits={'Tienda de tecnología':['Tableta','Auriculares','Consola','Teléfono'],'Tienda de animales':['Terrario','Transportín','Comedero','Correa'],'Tienda de muebles':['Muestra de tapicería','Catálogo','Lámpara','Muestrario'],'Ferretería':['Estuche de brocas','Martillo','Caja de tuercas','Alicates'],'Supermercado':['Cereales','Fruta','Botella','Paquete de arroz'],'Concesionaria de carros':['Llave de muestra','Catálogo','Volante','Muestra de cuero'],'Mercado de hongos':['Setas','Cesta','Balanza','Tarro de conservas'],'Mercado de pescado':['Pescado','Caja de hielo','Balanza','Red'],'Mercado de algas':['Alga seca','Alga fresca','Tarro','Balanza'],'Feria urbana de alimentos':['Cesta','Pan','Queso','Balanza'],'Taller de bicicletas':['Pedal','Piñón','Cadena','Faro']}
 for(let f of m.floors){
 let idx=0
 for(let o of f.objects)if(kits[u]&&['Bolso','Caja de regalo','Zapatos','Prenda doblada'].includes(o.name)){
 o.previo=o.name;o.name=kits[u][idx++%4];let electronic=u==='Tienda de tecnología',metal=electronic||u==='Ferretería'||u==='Taller de bicicletas'
 o.meta.material=metal?'metal':/Mercado|Supermercado|Feria/.test(u)?'alimento':'madera'
 o.meta.color=metal?['#43667d','#758494','#273238','#ac7556'][idx%4]:['#cb8862','#557459','#d1a66c','#943e40'][idx%4]
 o.meta.breakable=electronic;o.meta.brightness=electronic?.46:.08
 }
 for(let r of f.rooms){
 let name=r.kind
 if(u==='Universidad')r.kind=({Aula:['Aula magna','Seminario','Aula de proyectos','Aula de posgrado'][f.k%4],Biblioteca:'Sala de investigación',Laboratorio:'Laboratorio universitario'})[name]||name
 if(/Iglesia|Catedral/.test(u)&&name==='Auditorio')r.kind=f.k?'Coro alto':'Nave y presbiterio'
 if(/Escuela/.test(u)&&name==='Aula')r.kind=u==='Escuela náutica'?'Aula de navegación':u==='Escuela de la cantera'?'Aula de geología':'Aula escolar'
 if(u.startsWith('Tienda de ')&&name==='Tienda')r.kind=u
 if(r.kind!==name)r.baseKind=name
 }
 }
 return m
}


export {specialise};
