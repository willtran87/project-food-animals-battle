# Downloads the source material for the photoreal cold open: scans and sky from Poly Haven and the human base mesh from MakeHuman (CC0), two cars from Sketchfab via Objaverse (CC BY, see CREDITS.md).
# python cinematics/cold-open/fetch-assets.py <folder>      writes <folder>/scans (hyper.py's <assetDir>) and <folder>/human (build-people.py's <humanDir>)
import concurrent.futures as cf, hashlib, json, os, sys, time, urllib.request

ROOT = sys.argv[1]; AGENT = {'User-Agent': 'blender-lookdev/1.0'}
MODELS = {'hamburger_buns': '4k', 'street_lamp_01': '2k', 'covered_car': '2k', 'moon_rock_01': '2k', 'moon_rock_03': '2k', 'moon_rock_05': '2k'}
TEXTURES = {'asphalt_02': '4k', 'concrete_debris': '4k', 'cracked_concrete': '2k', 'concrete_slab_wall': '2k', 'concrete_wall_008': '2k', 'factory_brick': '2k', 'cracked_red_ground': '4k', 'caban': '2k', 'brown_leather': '2k', 'knitted_fleece': '2k'}
SKY = ('belfast_sunset_puresky', '4k')
CARS = {'car_saloon_a': ('000-077/564fc37061494294889ef420bdade877', 'a37a5a5b39dbb15d6679b653258f394bb773ba89b3357c359dc1ab523ed69948'), 'car_saloon_b': ('000-047/a73b3cdeddd846209bf7c73d5f04d20f', '2086fef5fb43328b8c2859109da5f5af51f87893847a6de3ac5995e26058058f')}
MAKEHUMAN = 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482'
AGES = [f'{k}-{s}-{a}' for k in ('african', 'asian', 'caucasian') for s in ('female', 'male') for a in ('child', 'young', 'old')] + ['asian-female-baby', 'caucasian-female-baby', 'caucasian-male-baby'] + [f'universal-{s}-{a}-averagemuscle-averageweight' for s in ('female', 'male') for a in ('child', 'young', 'old')]
HUMAN = ['LICENSE.md', 'LICENSE.ASSETS.md', 'makehuman/data/3dobjs/base.obj', 'makehuman/data/rigs/default.mhskel', 'makehuman/data/rigs/default_weights.mhw'] + [f'makehuman/data/targets/macrodetails/{a}.target' for a in AGES]

def get(url, tries=5):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60).read()
        except OSError:                                                    # timeouts, resets, 5xx: wait and try again
            if k == tries - 1: raise
            time.sleep(2 ** k)
def scans(item):
    """Every file of one Poly Haven asset as (url, path, check)."""
    slug, res, kind = item; f = json.loads(get(f'https://api.polyhaven.com/files/{slug}')); out = []
    def add(e, rel):
        rel = rel.replace('\\', '/'); assert e['url'].startswith('https://dl.polyhaven.org/') and '..' not in rel.split('/') and not rel.startswith('/') and ':' not in rel, rel   # never write outside the folder
        out.append((e['url'], os.path.join(ROOT, 'scans', slug, rel), ('md5', e['md5'])))
    if kind == 'model': g = f['gltf'][res]['gltf']; add(g, os.path.basename(g['url'])); [add(e, rel) for rel, e in g['include'].items()]
    elif kind == 'sky': add(f['hdri'][res]['hdr'], 'sky.hdr')
    else:
        for m, ext in (('Diffuse', 'jpg'), ('nor_gl', 'jpg'), ('Rough', 'jpg'), ('Displacement', 'png')):
            if m in f and res in f[m]: e = f[m][res].get(ext) or next(iter(f[m][res].values())); add(e, m + os.path.splitext(e['url'])[1])
    return out
def people():
    tree = {x['path']: x['sha'] for x in json.loads(get(f'https://api.github.com/repos/makehumancommunity/makehuman/git/trees/{MAKEHUMAN}?recursive=1'))['tree']}
    return [(f'https://raw.githubusercontent.com/makehumancommunity/makehuman/{MAKEHUMAN}/{p}', os.path.join(ROOT, 'human', os.path.basename(p)), ('git', tree[p])) for p in HUMAN]
def cars(): return [(f'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/{p}.glb', os.path.join(ROOT, 'scans', slug, 'model.glb'), ('sha256', h)) for slug, (p, h) in CARS.items()]
def good(data, check): kind, want = check; return (hashlib.md5(data) if kind == 'md5' else hashlib.sha256(data) if kind == 'sha256' else hashlib.sha1(b'blob %d\0' % len(data) + data)).hexdigest() == want
def fetch(job):
    url, path, check = job
    if os.path.exists(path) and good(open(path, 'rb').read(), check): return 0
    data = get(url); assert good(data, check), f'checksum mismatch: {url}'
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(data); return len(data)

with cf.ThreadPoolExecutor(8) as ex:
    items = [(s, r, 'model') for s, r in MODELS.items()] + [(s, r, 'texture') for s, r in TEXTURES.items()] + [(*SKY, 'sky')]
    jobs = [j for part in ex.map(scans, items) for j in part] + people() + cars(); sizes = list(ex.map(fetch, jobs))
print(f'{len(jobs)} files checked, {sum(sizes) / 1e6:.0f} MB downloaded')
