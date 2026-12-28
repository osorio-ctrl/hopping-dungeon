"""Derive a global forest mask at 8x the resolution of the habitat raster."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from subprocess import run
import gzip
import numpy as np
from PIL import Image

folder=Path('outputs/woods')
folder.mkdir(parents=True,exist_ok=True)
out=Path('web/flora/woods')
out.mkdir(exist_ok=True)
base=('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1'
      '&LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual&STYLES=&FORMAT=image/png&SRS=EPSG:4326')
def tile(i):
    x,y=i%8,i//8
    lon,lat=x*45-180,45-y*45
    p=folder/f'{x}-{y}.png'
    if not p.exists():
        url=base+f'&BBOX={lon},{lat},{lon+45},{lat+45}&WIDTH=4096&HEIGHT=4096&TIME=2024-01-01'
        run(['curl','-fsSL','--retry','3','--max-time','90',url,'-o',str(p)],check=True)
    image=Image.open(p).convert('RGB')
    assert image.size==(4096,4096)
    # Each MODIS IGBP class has a different red value in this palette.
    forest=np.isin(np.asarray(image.getchannel('R')),[33,49,152,150,141])
    data=gzip.compress(np.packbits(forest).tobytes(),compresslevel=8,mtime=0)
    (out/f'{i}.bin').write_bytes(data)
    print(i,len(data),flush=True)

with ThreadPoolExecutor(4) as pool:
    list(pool.map(tile,range(32)))
