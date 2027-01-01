from pathlib import Path
import base64,gzip
P=lambda name:Path(name).read_text(encoding='utf8')
atlas=base64.b64encode(gzip.compress((Path('atlas.html') if Path('atlas.html').exists() else Path('../outputs/Leviathan-V7.html')).read_bytes(),3,mtime=0)).decode()
raw=P('page.html').replace('<!--DATA-->','<script>'+P('catalog.js')+P('ref.js')+'const ATLAS="'+atlas+'";</script>').replace('/*MAIN*/','\n'.join(P(n+'.js') for n in ['renderer','scene','ui']))
Path('Leviathan-Gabinete-V7.html').write_text(raw,encoding='utf8')
print(len(raw))
