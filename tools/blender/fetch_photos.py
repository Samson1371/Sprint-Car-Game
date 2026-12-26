"""Downloads the CC0 photo textures and skies that textures.mjs and render-world.mjs are fed with.

python -I tools/blender/fetch_photos.py <empty folder outside the repository>

Each one gets its own folder. All of them are CC0: Poly Haven (https://polyhaven.com/a/<id>) and ambientCG
(https://ambientcg.com/a/<id>). Links are in docs/ASSETS.md.
"""
import concurrent.futures as cf
import io
import json
import os
import re
import sys
import urllib.request
import zipfile

SURFACES = ('dirt', 'brown_mud_03', 'brown_mud_dry', 'sparse_grass', 'garage_floor', 'worn_corrugated_iron', 'painted_metal_shutter', 'weathered_planks')
SKIES = ('moonless_golf', 'qwantani_dusk_2')
AMBIENT = ('Rubber004', 'Metal009', 'Metal038', 'Scratches002', 'Scratches005', 'SurfaceImperfections007', 'Fence003', 'Concrete042A', 'PaintedMetal006')
OUT = sys.argv[1]


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'texture-fetch/1.0'}), timeout=120).read()


def folder(name):
    path = os.path.join(OUT, name)
    os.makedirs(path, exist_ok=True)
    return path


def surface(name):
    files, to = json.loads(get('https://api.polyhaven.com/files/' + name)), folder(name)
    for kind in ('Diffuse', 'nor_gl', 'Rough', 'Displacement'):
        if kind in files:
            open(os.path.join(to, kind + '.jpg'), 'wb').write(get(files[kind]['1k']['jpg']['url']))


def sky(name):
    files = json.loads(get('https://api.polyhaven.com/files/' + name))
    open(os.path.join(folder(name), name + '.hdr'), 'wb').write(get(files['hdri']['2k']['hdr']['url']))


def ambient(name):
    pack, to = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={name}_1K-JPG.zip'))), folder(name)
    for item in pack.namelist():
        found = re.fullmatch(re.escape(name) + r'_1K-JPG_(\w+)\.jpg', item)
        if found:
            open(os.path.join(to, found.group(1) + '.jpg'), 'wb').write(pack.read(item))


jobs = [(surface, n) for n in SURFACES] + [(sky, n) for n in SKIES] + [(ambient, n) for n in AMBIENT]
with cf.ThreadPoolExecutor(5) as pool:
    for (_, name), done in zip(jobs, [pool.submit(fn, n) for fn, n in jobs]):
        done.result()
        print('got', name)
