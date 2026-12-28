"""Build the Cesium vegetation overlay offline. Requires numpy, GDAL CLI and Pillow."""
import csv, gzip, json, subprocess, sys
from pathlib import Path
from xml.etree import ElementTree
import numpy as np
from PIL import Image

folder=Path(sys.argv[1])
out=Path('web/flora')
out.mkdir(exist_ok=True)
shape=folder/'Ecoregions2017.shp'
raw=folder/'regions.raw'
if not raw.exists():
    subprocess.run(['gdal_rasterize','-q','-ot','UInt16','-a','ECO_ID','-te','-180','-90','180','90',
                    '-ts','14400','7200','-of','ENVI',str(shape),str(raw)],check=True)
table=subprocess.check_output(['ogr2ogr','-f','CSV','/vsistdout/',str(shape),'-select','ECO_ID,ECO_NAME,REALM,BIOME_NUM']).decode()
realm={'Afrotropic':'F','Nearctic':'N','Neotropic':'S','Palearctic':'P','Indomalayan':'I',
       'Australasia':'A','Oceania':'O','Antarctica':'X','N/A':'X'}
regions={int(r['ECO_ID']):[r['ECO_NAME'],int(float(r['BIOME_NUM'])),realm[r['REALM']]] for r in csv.DictReader(table.splitlines())}
regions[0]=['Roca, hielo o mar',0,'X']
(out/'regions.js').write_text('// RESOLVE 2017, Dinerstein et al., CC BY 4.0. See docs/flora.md\nexport const regions='+
    json.dumps([regions[i] for i in range(847)],ensure_ascii=False,indent=None).replace('], [','],\n[')+';\n')
# Encode runs as end-exclusive columns and ecoregion IDs. Binary search per row.
grid=np.memmap(raw,'<u2','r',shape=(7200,14400))
runs=[];index=[0]
for row in grid:
    end=np.r_[np.flatnonzero(np.diff(row))+1,len(row)]
    runs.append(np.column_stack([end,row[end-1]]).astype('<u2'))
    index.append(index[-1]+len(end))
eco=np.array(index,dtype='<u4').tobytes()+np.concatenate(runs).tobytes()
def pack(name,data):
    v=gzip.compress(data,compresslevel=9,mtime=0)
    for i in range(2): (out/(name+str(i)+'.bin')).write_bytes(v[len(v)*i//2:len(v)*(i+1)//2])
    print(name,len(data),len(v))
pack('ecoregions',eco)
colors=np.full(1<<24,255,np.uint8)
for entry in ElementTree.parse(folder/'igbp.xml').iter('ColorMapEntry'):
    r,g,b=map(int,entry.get('rgb').split(','))
    colors[r*65536+g*256+b]=int(entry.get('sourceValue','0').split(',')[0])
img=np.asarray(Image.open(folder/'cover.png').convert('RGB'),dtype=np.uint32)
cover=colors[img[:,:,0]*65536+img[:,:,1]*256+img[:,:,2]]
assert cover.shape==(2048,4096) and np.count_nonzero(cover==255)<3000
# SpaceTime's MODIS greenness and GBIF observation index, preserving native grid.
ndvi=(folder/'vegetation.map').read_bytes()
obs=np.fromfile(folder/'fauna.map',np.uint8).reshape(512,1024)[::4,::4].tobytes()
pack('habitat',cover.tobytes()+ndvi+obs)
