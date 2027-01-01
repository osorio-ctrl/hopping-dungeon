"""Run node extract.mjs once, then node extract.mjs --surface and python crown.py."""
from compile import boutiques,compile_model,kit,rle,json,Path
from crownArt import ornament
from base64 import b64decode
import gzip
out=Path('../../web/leviatham/v7/gabinete/crown')
out.mkdir(exist_ok=True)
base=(out.parent/'datos/catalogo.js').read_text(encoding='utf8')
shared=json.loads(gzip.decompress(b64decode(base.split('window.LIB="')[1].split('"')[0])))[0]
idx=[];records=[];extra=set()
for line in Path('surface.jsonl').read_text(encoding='utf8').splitlines():
 p=json.loads(line)
 if p.get('product'):
  icon,name=p['product']
  boutiques[p['use']]=(icon,[name])
 a,r=compile_model(p,0)
 ornament(p,a,r)
 groups=r[1]+r[2]+[g for walls,items in r[3] for g in walls+items]
 for g in groups:
  for part in g[-1]:
   if part[0] not in shared:extra.add(part[0])
 idx.append(a)
 records.append(rle(r))
def write(name,s):(out/name).write_text(s,encoding='utf8')
write('catalogo.js','{const INDEX='+json.dumps(idx,ensure_ascii=False,separators=(',',':'))+';window.LIB="'+rle([{k:kit[k] for k in sorted(extra)}])+'";window.CROWN={index:INDEX,lib:window.LIB}}')
for i in range(0,len(records),32):
 write(f'zona{i//32}.js',f'crownZones[{i//32}]='+json.dumps(records[i:i+32])+';')
print(len(records),len(extra),len([a for a in idx if a[4]]))


