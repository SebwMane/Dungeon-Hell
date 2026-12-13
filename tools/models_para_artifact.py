"""Copia los modelos de dist/models como .glb.json (base64), para publicar el juego donde no se sirven .glb.

Uso, después de `npm run build`:  python3 tools/models_para_artifact.py dist
"""
import base64, json, os, sys

d = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'dist', 'models')
man = json.load(open(os.path.join(d, 'manifest.json')))

def conv(f):
    if not f.endswith('.glb'):
        return f
    data = base64.b64encode(open(os.path.join(d, f), 'rb').read()).decode()
    json.dump({'glb': data}, open(os.path.join(d, f + '.json'), 'w'))
    os.remove(os.path.join(d, f))
    return f + '.json'

for g in ('characters', 'props'):
    for e in man.get(g, {}).values():
        e['file'] = conv(e['file'])
        for k, v in (e.get('clips') or {}).items():
            if not v.startswith('#'):
                e['clips'][k] = conv(v)
json.dump(man, open(os.path.join(d, 'manifest.json'), 'w'), indent=2)
print('ok')
