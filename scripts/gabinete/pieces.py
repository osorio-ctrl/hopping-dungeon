"""Exportación MagicaVoxel 150, con la resolución física del gabinete sin reescalar para encajar."""
import base64,gzip,json,struct,re,math
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
def chunk(name,data,children=b''):
 return name+struct.pack('<II',len(data),len(children))+data+children
def vox(prefab,dims):
 sx,sy,sz,parts=prefab;X,Y,Z=(a/b for a,b in zip(dims,(sx,sy,sz)))
 R=lambda v:math.floor(v+.5)
 runs=[]
 for x,y,z,w,h,d,c,m in parts:
  a,b,t=R((x-w/2)*X),R((y-h/2)*Y),R((z-d/2)*Z)
  runs.append((a,b,t,max(a+1,R((x+w/2)*X)),max(b+1,R((y+h/2)*Y)),max(t+1,R((z+d/2)*Z)),c,m))
 lo=[min(r[i] for r in runs) for i in range(3)]
 W,H,D=[max(r[i+3] for r in runs)-lo[i] for i in range(3)]
 if max(W,H,D)>256:raise ValueError((W,H,D))
 colors={'@':'873c38','+':'b75847','#':'c2814e','%':'374953','*':'8c4d40'}
 pal={};grid=bytearray(W*D*H)
 for x,y,z,x1,y1,z1,c,m in runs:
  c=colors.get(c,c)
  for j in range(y,y1):
   for k in range(z,z1):
    start=(j-lo[1])*D*W+(D-1-(k-lo[2]))*W+x-lo[0]
    rgb=c
    if m in (4,11) and (k+j)%7==0:rgb=bytes(min(255,round(i*1.125)) for i in bytes.fromhex(c)).hex()
    idx=pal.setdefault(rgb,len(pal)+1)
    grid[start:start+x1-x]=bytes([idx])*(x1-x)
 pixels=bytearray()
 for a,idx in enumerate(grid):
  if idx:
   v,u=divmod(a,W);h,r=divmod(v,D)
   pixels.extend((u,r,h,idx))
 palette=b''.join(bytes.fromhex(c+'ff') for c in pal).ljust(1024,b'\0')
 n=len(pixels)//4
 chunks=chunk(b'SIZE',struct.pack('<iii',W,D,H))+chunk(b'XYZI',struct.pack('<I',n)+pixels)+chunk(b'RGBA',palette)
 return b'VOX '+struct.pack('<I',150)+chunk(b'MAIN',b'',chunks),[W,D,H,n]
if __name__=='__main__':
 lib=Path('catalog.js').read_text('utf8').split(';const LIB=')[1].split(';const PACK=')[0]
 kit,inv,assets=json.loads(gzip.decompress(base64.b64decode(json.loads(lib))))
 deco=Path('ui.js').read_text('utf8').split('const deco={')[1].split('}')[0]
 symbols=dict(re.findall(r"(\w+):'([^']+)'",deco))
 symbols.update({key:key[5:] for key in kit if key.startswith("sign:")})
 record={}
 with ZipFile('Leviathan-Piezas-VOX.zip','w',ZIP_DEFLATED,compresslevel=7) as z:
  for key,value in [*inv.items(),*symbols.items()]:
   if key in ('bridge','wheel'):continue
   name='Interiores/'+key if key in inv else ('Rotulos/' if key.startswith('sign:') else 'Fachadas/')+value
   raw=kit[assets.get(key,key)]
   dims=[i/.043 for i in value[1:4]] if key in inv else [86,1,63] if key=='rug' else raw[:3]
   data,description=vox(raw,dims)
   assert data[:4]==b'VOX ' and len(data)==20+struct.unpack_from('<I',data,16)[0] and description[-1]>0
   z.writestr(name+'.vox',data);record[name]=description
  z.writestr('Indice.json',json.dumps({'metros_por_celda':.043,'orden':['X','Y','Z vertical','celdas ocupadas'],'piezas':record},indent=2,ensure_ascii=False))
  z.writestr('LEEME.txt','Piezas unitarias en MagicaVoxel 150. Un vóxel equivale a 4,3 cm. Paleta base sin los sombreadores, bordados dinámicos o viento del visor. Las medidas varían al colocar la pieza en un edificio. Para los edificios, el puente y la noria usa Exportar OBJ desde el visor web.')
 print(len(record),sum(v[-1] for v in record.values()))
