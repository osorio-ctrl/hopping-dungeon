import gzip,base64,json,hashlib,collections
from pathlib import Path
def unpack(s):return json.loads(gzip.decompress(base64.b64decode(s)))
text=Path('catalog.js').read_text('utf8')
ids,x=text.removeprefix('const INDEX=').split(';const LIB=')
lib,pack=x.split(';const PACK=')
kit,inv,objects=unpack(json.loads(lib))
I=json.loads(ids);K=json.loads(pack.rstrip(';'))
assert len(I)==len(K)==len(set(t[0] for t in I))
assert not set(objects.values())-kit.keys()
used=collections.Counter()
def walk(groups):
 for x,z,a,tag,base,entries in groups:
  for k,i,j,r,w,h,d,*etc in entries:
   assert k in kit,k
   assert min(w,h,d)>0
   used[k]+=1
def signature(item):
 P,S,T,F,rooms,mid=item
 def shape(groups):
  return [[x,z,a,base,[(w,h,d,i,j,r) for k,i,j,r,w,h,d,*_ in nodes if k not in lettering]] for x,z,a,tag,base,nodes in groups]
 return hashlib.sha256(json.dumps([shape(T),[shape([g for g in walls if g[3]==1]) for walls,_ in F]]).encode()).hexdigest()
lettering={k for k in kit if k.startswith('txt:') or k.startswith('text:')}
unique=set();products=set();signs=set();nf=0;nr=0
with open('models.jsonl',encoding='utf-8-sig') as f:
 for meta,entry,source in zip(I,K,f,strict=True):
  old=json.loads(source)
  m=unpack(entry)
  P,S,T,F,rooms,mid=m
  assert len(F)==len(rooms)==meta[8]==len(old['levels'])
  assert P==old['foot'] and old['id']==meta[0] and abs(meta[6]-old['height'])<.001
  if meta[4]:
   assert meta[4] not in products and any(meta[14]==part[0] for g in S for part in g[5])
   products.add(meta[4])
   key='sign:'+meta[4]
   assert any(key==part[0] for g in S for part in g[5])
   signs.add(hashlib.sha256(json.dumps([v[:6] for v in kit[key][3]]).encode()).digest())
  walk(S);walk(T)
  for walls,props in F:walk(walls);walk(props)
  nf+=len(F);nr+=sum(map(len,rooms));unique.add(signature(m))
print('Edificios',len(I),'geometrias exteriores distintas sin color ni cartel',len(unique),'plantas',nf,'ambientes',nr,'tipos',len(inv),'especialidades',len(products),'usos',len(set(i[1] for i in I)),'instancias',sum(used.values()))
print('Esculturas comerciales diferentes sin color',len(signs))
assert len(signs)==len(products)
assert len(unique)==len(I)
