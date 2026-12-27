"""Package the supplied APK's combat files unchanged. Python 3.9+, stdlib only."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

HERE = Path(__file__).resolve().parent
DIST = HERE / 'dist'
VENDOR = DIST / 'original'
SCRIPTS = ('magias nucleo mentes fusoes pesos evolui simbolos palco efeitos '
           'ui traco montagem formas vista encanto').split()
FILES = [name+'.js' for name in SCRIPTS]+['arte.json']


def read_original(apk):
    expected = json.loads((HERE / 'inputs.json').read_text())
    result = {}
    with zipfile.ZipFile(apk) as src:
        for name in FILES:
            info = src.getinfo('assets/' + name)
            if info.file_size > 8000000:
                raise ValueError(name)
            raw = src.read(info)
            if hashlib.sha256(raw).hexdigest() != expected[name]:
                raise ValueError('Unsupported APK revision in ' + name)
            result[name] = raw
    return result


def verify(apk):
    original = read_original(apk)
    bundle = (DIST/'combat.js').read_bytes()
    client = (DIST/'Dungeon-Elemental.html').read_bytes()
    for name,raw in original.items():
        if raw != (VENDOR/name).read_bytes() or bundle.count(raw)!=1 or client.count(raw)!=1:
            raise ValueError('Byte comparison failed for '+name)
        print('Identical',name,len(raw))
    if client.count(bundle)!=1:
        raise ValueError('Wrong runtime in client')


def build(apk):
    original = read_original(apk)
    VENDOR.mkdir(parents=True, exist_ok=True)
    for name,raw in original.items():
        (VENDOR/name).write_bytes(raw)
    # Local namespace. No changes to the input scripts, atlas, palette or decoder.
    parts = [b'globalThis.DungeonCombat = (()=>{', b"'use strict';",
             b'const window = {}, globalThis = window, module = undefined, require = undefined;']
    parts.extend(original[n+'.js'] for n in SCRIPTS)
    parts += [b'const {Nucleo,Simbolos,Palco,Arte,Efeitos,Tema,UI,Traco,Montagem,Formas,Mapa,Vista,Sala,Encanto}=window;',
              b'const atlas='+original['arte.json']+b';']
    parts.extend((HERE / name).read_bytes() for name in ('terrain.js','combat.js'))
    parts.append(b'})();')
    engine = b'\n'.join(parts)
    (DIST/'combat.js').write_bytes(engine)
    html = (HERE/'index.html').read_bytes()
    js = (HERE/'client.js').read_bytes()
    (DIST/'Dungeon-Elemental.html').write_bytes(html.replace(b'/*ENGINE*/',engine).replace(b'/*CLIENT*/',js))
    verify(apk)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    parser.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    (verify if args.verify else build)(args.apk)
