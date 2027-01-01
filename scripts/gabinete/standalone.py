"""Build a single file:// cabinet with the atlas and both complete catalogues."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
src = root / 'web/leviatham/v7/gabinete'
output = root / 'outputs/Leviathan-Catalogo-V7.html'
output.parent.mkdir(exist_ok=True)
page = (src / 'Abrir.html').read_text('utf8')

def include(match):
    script = (src / match[1]).read_text('utf8')
    assert '</script' not in script.lower(), match[1]
    return '<script>\n' + script + '\n</script>'

page = re.sub(r'<script src="([^"]+)"[^>]*></script>', include, page)
a = page.index('function recurso(archivo){')
b = page.index('async function modelo(i)', a)
files = sorted(src.glob('*/zona*.js')) + [src / 'datos/atlas.js']
data = '\n'.join(p.read_text('utf8') for p in files)
assert '</script' not in data.lower()
page = page[:a] + data + '\nasync function recurso(file){if(file!=="atlas")throw Error(file)}\n' + page[b:]
assert '<script src=' not in page
output.write_text(page, 'utf8', newline='\n')
print(output.name, output.stat().st_size)
