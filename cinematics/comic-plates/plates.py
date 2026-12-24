# Paints the side story comic backgrounds from the game's own maps.
#   node cinematics/comic-plates/export-scenes.mjs <scenes>
#   blender -b --factory-startup -P cinematics/comic-plates/plates.py -- <scenes> <outDir> [plate,plate...|all] [samples]
# With 0 samples the last render is kept and only painted again.
# Blender lights each map; the pixels are then smoothed into brush strokes, inked along edges and graded.
import math
import os
import sys
import time

import bpy
import numpy as np
import OpenImageIO as oiio

ARGS = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = ARGS[0], ARGS[1]
ONLY = ARGS[2].split(',') if len(ARGS) > 2 and ARGS[2] != 'all' else None
SAMPLES = int(ARGS[3]) if len(ARGS) > 3 else 96
W, H = 1440, 810
os.makedirs(OUT, exist_ok=True)

NIGHT = dict(zenith=(.006, .014, .045), horizon=(.05, .11, .24), cloud=(.03, .06, .13), clouds=.55, stars=1, sun=(.55, .72, 1), power=1.1, elev=38, turn=-50, fog=(.028, .062, .15), haze=.0020, floor=.005, mountains='snow')
DAWN = dict(zenith=(.05, .13, .36), horizon=(.95, .55, .32), cloud=(.42, .27, .30), clouds=.5, stars=0, sun=(1, .80, .60), power=3.2, elev=16, turn=62, fog=(.62, .54, .56), haze=.0019, floor=.004, mountains='snow')
ARK = dict(zenith=(.035, .055, .12), horizon=(.17, .23, .37), cloud=(.13, .17, .28), clouds=.85, stars=0, sun=(.66, .80, 1), power=1.8, elev=30, turn=-40, fog=(.20, .27, .40), haze=.0022, floor=.006, mountains='snow')
CAVE = dict(zenith=(.002, .005, .006), horizon=(.004, .013, .012), cloud=(0, 0, 0), clouds=0, stars=0, sun=(.55, 1, .82), power=.35, elev=74, turn=20, fog=(.008, .036, .032), haze=.0042, floor=.008, mountains='cave')
STORM = dict(zenith=(.030, .042, .070), horizon=(.13, .17, .23), cloud=(.10, .125, .17), clouds=.95, stars=0, sun=(.62, .74, .95), power=1.0, elev=40, turn=-35, fog=(.13, .17, .23), haze=.0026, floor=.002, mountains='')
ASH = dict(zenith=(.045, .022, .022), horizon=(.55, .20, .075), cloud=(.20, .075, .045), clouds=.9, stars=0, sun=(1, .55, .28), power=1.9, elev=13, turn=140, fog=(.30, .125, .065), haze=.0026, floor=.005, mountains='rock')
MARKET = dict(zenith=(.020, .016, .055), horizon=(.30, .13, .17), cloud=(.13, .065, .12), clouds=.7, stars=.6, sun=(.60, .62, 1), power=.9, elev=36, turn=-45, fog=(.11, .050, .085), haze=.0024, floor=.005, mountains='')
RANGE = dict(zenith=(.05, .19, .42), horizon=(.60, .72, .76), cloud=(.80, .83, .84), clouds=.7, stars=0, sun=(1, .95, .85), power=3.4, elev=48, turn=-55, fog=(.52, .60, .63), haze=.0018, floor=.002, mountains='')
SMOKE = dict(RANGE, zenith=(.07, .06, .10), horizon=(.70, .36, .20), cloud=(.24, .15, .15), clouds=.95, sun=(1, .66, .40), power=2.2, elev=17, turn=-130, fog=(.46, .28, .21), haze=.0026, floor=.006)

# eye and look are game coordinates: x, height, z
PLATES = {
    'quay': dict(NIGHT, eye=(24, 11, 142), look=(-9, 9, 62), lens=27, lift=1.25),
    'ice-road': dict(NIGHT, scene='ice_road', eye=(3, 11, 72), look=(-1, 7, -30), lens=27, lift=1.2),
    'fallen-towers': dict(NIGHT, scene='towers', eye=(3, 11, -40), look=(-8, 8, -110), lens=26, lift=1.3),
    'far-shore': dict(NIGHT, scene='far_shore', eye=(-13, 10, -136), look=(5, 7, -70), lens=26, lift=1.3),
    'spore-depot': dict(DAWN, scene='depot', eye=(-7, 9, 8), look=(3, 8, 76), lens=25),
    'kettle-wells': dict(DAWN, scene='wells', eye=(16, 9, 14), look=(-6, 5, -40), lens=28),
    'ridge-road': dict(ARK, scene='ridge', eye=(44, 11, 112), look=(12, 9, 34), lens=26, lift=1.2),
    'ark-hatch': dict(ARK, scene='hatch', eye=(34, 9, -52), look=(-1, 8, -122), lens=28, lift=1.1),
    'vat-gallery': dict(CAVE, scene='gallery', eye=(0, 9, -26), look=(0, 9, -100), lens=26, lift=1.5),
    'empty-vats': dict(CAVE, scene='empty_vats', eye=(-24, 12, 2), look=(-70, 3, 1), lens=27, lift=1.9),
    'radio-span': dict(STORM, scene='span', eye=(4, 9, 6), look=(-3, 9, -80), lens=26, lift=1.15),
    'freight-cars': dict(ASH, scene='cars', eye=(-1, 9, 44), look=(6, 5, -30), lens=26, lift=1.1),
    'lantern-district': dict(MARKET, scene='district', eye=(22, 10, 82), look=(-12, 10, 0), lens=25, lift=1.25),
    'calibration-range': dict(RANGE, scene='range', eye=(0, 11, 106), look=(0, 9, 0), lens=26, exposure=.85),
    'cut-wire': dict(SMOKE, scene='cut_wire', eye=(-57, 12, -46), look=(8, 6, -100), lens=26),
    'inner-gate': dict(ARK, scene='inner_gate', eye=(0, 10, 34), look=(0, 13, -60), lens=25, lift=1.15),
}


def to_blender(p):
    return (p[0], -p[2], p[1])


class Nodes:
    """Short names for building materials."""

    def __init__(self, tree):
        self.t = tree
        tree.nodes.clear()

    def new(self, kind, **props):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        if hasattr(a, 'links') or hasattr(a, 'is_linked'):
            self.t.links.new(a, b)
        else:
            b.default_value = a if not isinstance(a, tuple) or len(a) != 3 or b.type != 'RGBA' else (*a, 1)

    def math(self, op, a, b=0.0, c=None):
        n = self.new('Math', operation=op)
        self.link(a, n.inputs[0])
        self.link(b, n.inputs[1])
        if c is not None:
            self.link(c, n.inputs[2])
        return n.outputs[0]

    def noise(self, vec, scale, detail=6, rough=.6):
        n = self.new('TexNoise')
        self.link(vec, n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        return n.outputs[0]

    def span(self, v, a, b, lo=0.0, hi=1.0):
        n = self.new('MapRange')
        for sock, val in zip(n.inputs, (v, a, b, lo, hi)):
            self.link(val, sock)
        return n.outputs[0]

    def mix(self, k, a, b, mode='MIX'):
        n = self.new('Mix', data_type='RGBA', blend_type=mode)
        self.link(k, n.inputs[0])
        self.link(a, n.inputs[6])
        self.link(b, n.inputs[7])
        return n.outputs[2]

    def attr(self, name):
        return self.new('Attribute', attribute_name=name)


def pattern(n, img):
    """The game's own surface detail: a strip of 16 tiles picked by the third number of `fx`."""
    s = n.new('SeparateXYZ')
    n.link(n.attr('fx').outputs['Vector'], s.inputs[0])
    tile = n.math('SUBTRACT', n.math('FLOORED_MODULO', n.math('ADD', s.outputs[2], .5), 32), .5)
    tile = n.math('FLOOR', n.math('ADD', tile, .5))
    c = n.new('CombineXYZ')
    n.link(n.math('DIVIDE', n.math('ADD', n.math('SUBTRACT', tile, 1), n.math('FRACT', s.outputs[0])), 16), c.inputs[0])
    n.link(n.math('FRACT', s.outputs[1]), c.inputs[1])
    tex = n.new('TexImage', image=img, interpolation='Linear', extension='EXTEND')
    n.link(c.outputs[0], tex.inputs[0])
    has = n.math('GREATER_THAN', tile, .5)
    return n.math('ADD', n.math('MULTIPLY', n.math('SUBTRACT', tex.outputs[0], .5), has), .5)


def material(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = Nodes(m.node_tree)
    out = n.new('OutputMaterial')
    pos = n.new('NewGeometry').outputs['Position']
    col = n.attr('col').outputs['Color']
    if name == 'glow':
        e = n.new('Emission')
        n.link(col, e.inputs[0])
        seen = n.new('LightPath').outputs['Is Camera Ray']      # a lamp lights the ground far more than it dazzles the eye
        n.link(n.math('ADD', 26, n.math('MULTIPLY', seen, -23.6)), e.inputs[1])
        n.link(e.outputs[0], out.inputs[0])
        return m
    b = n.new('BsdfPrincipled')
    n.link(b.outputs[0], out.inputs[0])
    bump = n.new('Bump')
    n.link(bump.outputs[0], b.inputs['Normal'])
    if name == 'water':
        n.link(n.mix(.72, col, (.006, .016, .030)), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .10
        n.link(n.math('ADD', n.noise(pos, .16, 5, .6), n.math('MULTIPLY', n.noise(pos, .9, 4), .25)), bump.inputs['Height'])
        bump.inputs['Distance'].default_value = 1.1
        return m
    grain = n.noise(pos, .55, 8, .66)
    fine = n.noise(pos, 3.2, 5, .6)
    pat = pattern(n, img)
    if name == 'snow':
        drift = n.noise(pos, .09, 5, .55)
        n.link(n.mix(n.span(grain, .35, .65), n.mix(1, col, (.80, .88, 1.0), 'MULTIPLY'), col), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .62
        n.link(n.math('ADD', n.math('MULTIPLY', drift, 5), n.math('ADD', grain, n.math('MULTIPLY', fine, .2))), bump.inputs['Height'])
        bump.inputs['Distance'].default_value = .55
        return m
    shade = n.span(pat, .15, .85, .45, 1.45)
    dirt = n.span(grain, .30, .70, .62, 1.18)
    v = n.math('MULTIPLY', shade, dirt)
    tone = n.new('CombineColor')
    for i in range(3):
        n.link(v, tone.inputs[i])
    n.link(n.mix(1, col, tone.outputs[0], 'MULTIPLY'), b.inputs['Base Color'])
    n.link(n.math('ADD', n.math('MULTIPLY', pat, .9), n.math('ADD', n.math('MULTIPLY', grain, .7), n.math('MULTIPLY', fine, .25))), bump.inputs['Height'])
    bump.inputs['Distance'].default_value = .16 if name != 'leaf' else .5
    if name == 'metal':
        b.inputs['Metallic'].default_value = .55
        b.inputs['Roughness'].default_value = .38
    elif name == 'glass':
        b.inputs['Roughness'].default_value = .16
        n.link(col, b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = .16
    else:
        n.link(n.span(grain, .35, .65, .42, .92), b.inputs['Roughness'])
    return m


CLASS = {2: 'metal', 4: 'leaf', 6: 'snow', 8: 'glass', 9: 'glow', 10: 'water', 11: 'snow'}
KINDS = ['stone', 'metal', 'leaf', 'snow', 'glass', 'glow', 'water']


def load_map(name, mats):
    pos, col, fx = (np.fromfile(f'{SRC}/{name}.{k}', dtype=np.float32).reshape(-1, 3) for k in ('pos', 'col', 'fx'))
    n = len(pos)
    me = bpy.data.meshes.new(name)
    me.vertices.add(n)
    me.vertices.foreach_set('co', np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1).ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    me.polygons.add(n // 3)
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    cls = np.floor((fx[::3, 2] + .5) / 32).astype(int)
    me.polygons.foreach_set('material_index', np.array([KINDS.index(CLASS.get(c, 'stone')) for c in cls], dtype=np.int32))
    me.attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([np.clip(col, 0, 6), np.ones((n, 1), np.float32)], 1).ravel())
    me.attributes.new('fx', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', fx.ravel())
    for k in KINDS:
        me.materials.append(mats[k])
    me.update()
    me.validate()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)


def ridged(x, y, seed):
    """Layered ridges for far mountains and cave walls."""
    rng = np.random.default_rng(seed)
    out = np.zeros_like(x)
    amp, freq = 1.0, 1.0
    for _ in range(6):
        a, p, q = rng.uniform(0, 6.28, 3)
        u, v = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        out += amp * (1 - np.abs(np.sin(u * freq + p + 1.3 * np.sin(v * freq * .7 + q))))
        amp *= .52
        freq *= 2.05
    return out


def backdrop(kind):
    m = bpy.data.materials.new('far')
    m.use_nodes = True
    n = Nodes(m.node_tree)
    b = n.new('BsdfPrincipled')
    n.link(b.outputs[0], n.new('OutputMaterial').inputs[0])
    b.inputs['Roughness'].default_value = .85
    geo = n.new('NewGeometry')
    s = n.new('SeparateXYZ')
    n.link(geo.outputs['Normal'], s.inputs[0])
    grain = n.noise(geo.outputs['Position'], .06, 8, .7)
    rock = {'snow': (.085, .10, .14), 'rock': (.10, .060, .045), 'cave': (.055, .068, .066)}[kind]
    k = n.span(n.math('ADD', s.outputs[2], n.math('MULTIPLY', n.math('SUBTRACT', grain, .5), .8)), .50, .66)
    n.link(n.mix(k if kind == 'snow' else 0, n.mix(n.span(grain, .3, .7), rock, tuple(c * 2.1 for c in rock)), (.72, .80, .92)), b.inputs['Base Color'])
    bump = n.new('Bump')
    n.link(grain, bump.inputs['Height'])
    bump.inputs['Distance'].default_value = 6
    n.link(bump.outputs[0], b.inputs['Normal'])
    A, R = 420, 46
    ang = np.linspace(0, math.tau, A, endpoint=False)
    verts = np.zeros((R, A, 3))
    u = np.linspace(0, 1, R)
    if kind == 'cave':
        for i, k_ in enumerate(u):
            up = k_ * math.pi / 2
            r = 150 + 26 * ridged(np.cos(ang) * 3 * math.cos(up), np.sin(ang) * 3 + k_ * 4, 5) - 26
            verts[i] = np.stack([np.cos(ang) * r * math.cos(up), np.sin(ang) * r * math.cos(up), np.full(A, -4.0) + r * .62 * math.sin(up)], 1)
    else:
        for i, k_ in enumerate(u):
            r = 250 + k_ * 420
            x, y = np.cos(ang) * r, np.sin(ang) * r
            rise = np.clip(k_ * 2.4, 0, 1) ** 1.3 * (60 if kind == 'snow' else 44)
            verts[i] = np.stack([x, y, rise * (ridged(x / 105, y / 105, 11) - .55) - 8], 1)
    faces = [(i * A + j, i * A + (j + 1) % A, (i + 1) * A + (j + 1) % A, (i + 1) * A + j) for i in range(R - 1) for j in range(A)]
    me = bpy.data.meshes.new('far')
    me.from_pydata(verts.reshape(-1, 3).tolist(), [], faces)
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('far', me))


def sky(p):
    w = bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    n = Nodes(w.node_tree)
    d = n.new('TexCoord').outputs['Generated']
    s = n.new('SeparateXYZ')
    n.link(d, s.inputs[0])
    up = n.math('POWER', n.math('MAXIMUM', s.outputs[2], 0.0), .55)
    col = n.mix(up, p['horizon'], p['zenith'])
    if p['clouds']:
        # Clouds lie on a flat layer, so they crowd together toward the horizon
        flat = n.new('CombineXYZ')
        z = n.math('ADD', n.math('MAXIMUM', s.outputs[2], 0.0), .16)
        n.link(n.math('DIVIDE', s.outputs[0], z), flat.inputs[0])
        n.link(n.math('DIVIDE', s.outputs[1], z), flat.inputs[1])
        c = n.noise(flat.outputs[0], .85, 9, .62)
        lo = .62 - p['clouds'] * .24
        col = n.mix(n.math('MULTIPLY', n.span(c, lo, lo + .20), .92), col, n.mix(n.span(n.noise(flat.outputs[0], 1.7, 7, .6), .35, .65), p['cloud'], tuple(min(1.5, k * 2.2) for k in p['cloud'])))
    if p['stars']:
        v = n.new('TexVoronoi')
        n.link(d, v.inputs['Vector'])
        v.inputs['Scale'].default_value = 190
        star = n.math('MULTIPLY', n.math('LESS_THAN', v.outputs['Distance'], .055), n.math('GREATER_THAN', s.outputs[2], .06))
        col = n.mix(n.math('MULTIPLY', star, p['stars'] * .5), col, (1, 1, 1))
    bg = n.new('Background')
    n.link(col, bg.inputs[0])
    n.link(bg.outputs[0], n.new('OutputWorld').inputs[0])


def light(p):
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = p['power']
    sun.color = p['sun']
    sun.angle = .03
    ob = bpy.data.objects.new('sun', sun)
    # `turn` is measured from the way the camera looks: 0 is behind the viewer, 180 is ahead
    dx, dz = p['look'][0] - p['eye'][0], p['look'][2] - p['eye'][2]
    ahead = math.atan2(-dz, dx)
    ob.rotation_euler = (math.radians(90 - p['elev']), 0, ahead - math.pi / 2 + math.radians(p['turn']))
    bpy.context.scene.collection.objects.link(ob)


def camera(p):
    from mathutils import Vector
    cam = bpy.data.cameras.new('cam')
    cam.lens = p['lens']
    cam.clip_end = 2000
    ob = bpy.data.objects.new('cam', cam)
    ob.location = to_blender(p['eye'])
    ob.rotation_euler = (Vector(to_blender(p['look'])) - ob.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    return ob


def box_blur(a, r):
    """Mean over a square, by running sums."""
    for ax in (0, 1):
        pad = [(0, 0)] * a.ndim
        pad[ax] = (r + 1, r)
        c = np.cumsum(np.pad(a, pad, mode='edge'), axis=ax, dtype=np.float64)
        n = a.shape[ax]
        hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=ax)
        lo = np.take(c, np.arange(0, n), axis=ax)
        a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a


def brush(img, r):
    """Kuwahara filter: every pixel takes the colour of its calmest neighbourhood, which leaves flat strokes and sharp edges."""
    h = max(1, r // 2)
    img = np.pad(img, ((16, 16), (16, 16), (0, 0)), mode='edge')  # so strokes do not wrap round the picture
    mean = box_blur(img, h)
    lum = img @ np.array([.3, .59, .11], np.float32)
    var = box_blur(lum * lum, h) - box_blur(lum, h) ** 2
    best = np.full(lum.shape, 1e9, np.float32)
    out = mean.copy()
    for k in range(8):
        dy, dx = int(round(h * 1.25 * math.sin(k * math.pi / 4))), int(round(h * 1.25 * math.cos(k * math.pi / 4)))
        v = np.roll(var, (dy, dx), (0, 1))
        pick = v < best
        best = np.where(pick, v, best)
        out = np.where(pick[..., None], np.roll(mean, (dy, dx), (0, 1)), out)
    return out[16:-16, 16:-16]


def ink(depth, normal):
    """Dark lines where one thing ends and another begins. 0 to 1."""
    d = np.log(np.clip(depth, .5, 900))
    jump = np.zeros_like(d)
    bend = np.zeros_like(d)
    for ax, s in ((0, 1), (1, 1), (0, -1), (1, -1)):
        # Compared with the slope on the other side, so a floor seen at a low angle is not an edge
        a, b = np.roll(d, s, ax), np.roll(d, -s, ax)
        jump = np.maximum(jump, np.abs(a + b - 2 * d))
        bend = np.maximum(bend, 1 - np.sum(np.roll(normal, s, ax) * normal, -1))
    near = np.clip(1.25 - np.log(np.clip(depth, 12, 900) / 12) / 3.4, .12, 1)
    line = np.maximum(np.clip((jump - .018) / .05, 0, 1), np.clip((bend - .22) / .4, 0, 1) * .8) * near
    line[depth > 880] = 0
    line[:2] = line[-2:] = 0
    line[:, :2] = line[:, -2:] = 0
    return np.clip(box_blur(line.astype(np.float32), 1) * 1.55, 0, 1)


def soft_noise(seed, cells):
    rng = np.random.default_rng(seed)
    g = rng.random((cells + 1, cells * 2 + 1), np.float32)
    y, x = np.linspace(0, cells - 1e-3, H), np.linspace(0, cells * 2 - 1e-3, W)
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = (y - yi)[:, None], (x - xi)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx) * (1 - fy) + (g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx) * fy


def paint(name, p, exr):
    src = oiio.ImageInput.open(exr)
    layers = {}
    while src.seek_subimage(len(layers), 0):
        spec = src.spec()
        kind = spec.channelnames[0].split('.')[1]
        layers[kind] = src.read_image(len(layers), 0, 0, spec.nchannels, 'float').reshape(H, W, spec.nchannels).astype(np.float32)
    src.close()
    img, depth, normal = layers['Combined'][..., :3], layers['Depth'][..., 0], layers['Normal']

    # Mist gathers with distance, and near the ground
    eye, look = np.array(to_blender(p['eye'])), np.array(to_blender(p['look']))
    f = (look - eye) / np.linalg.norm(look - eye)
    right = np.cross(f, (0, 0, 1))
    right /= np.linalg.norm(right)
    up = np.cross(right, f)
    half = 18 / p['lens']
    xs, ys = np.linspace(-half, half, W), np.linspace(half * H / W, -half * H / W, H)
    height = eye[2] + depth * (f[2] + ys[:, None] * up[2] + xs[None] * right[2])
    far = depth > 880
    wisps = .55 + .9 * soft_noise(3, 7) * soft_noise(4, 15) * 2
    d = np.where(far, 420, np.minimum(depth, 900))
    amount = 1 - np.exp(-np.maximum(d - 30, 0) * (p['haze'] + p['floor'] * np.exp(-np.maximum(height, 0) / 9) * wisps))
    amount[far] = np.clip(.85 * np.exp(-np.maximum(ys, 0) / .16), 0, 1)[:, None].repeat(W, 1)[far]
    img = img * (1 - amount[..., None]) + np.array(p['fog'], np.float32) * amount[..., None]

    img = .35 * img + .65 * brush(img, 4)

    # Lights spill over
    hot = np.maximum(img - 1.0, 0)
    hot /= 1 + .35 * hot
    img = img + sum(k * box_blur(box_blur(box_blur(hot, r), r), r) for r, k in ((4, .30), (16, .38), (54, .42)))

    img = img * p.get('lift', 1) * p.get('exposure', 1)
    img = img * (1 + img / 5.5) / (1 + img)                     # keep highlights from clipping
    img = np.clip(img * 1.32, 0, 1)
    img = np.where(img <= .0031308, img * 12.92, 1.055 * np.power(np.maximum(img, 1e-6), 1 / 2.4) - .055)
    grey = (img @ np.array([.3, .59, .11], np.float32))[..., None]
    img = np.clip(grey + (img - grey) * 1.16, 0, 1)
    img = img + (img - box_blur(img, 14)) * .35                 # a little local contrast, as a painter would add

    line = ink(depth, normal) * (.72 + .5 * soft_noise(8, 40))
    dark = np.array(p.get('ink', (.030, .035, .060)), np.float32)
    k = np.clip(line, 0, 1)[..., None] * .70
    img = img * (1 - k) + dark * k

    grain = (soft_noise(9, 260) - .5) * .012 + (soft_noise(10, 90) - .5) * .014
    img = img + grain[..., None]
    yy, xx = np.mgrid[-1:1:H * 1j, -1:1:W * 1j]
    img = img * (1 - .30 * np.clip(xx ** 2 * .7 + yy ** 2 * .7 - .35, 0, 1))[..., None]
    img = np.clip(img, 0, 1).astype(np.float32)

    buf = oiio.ImageBuf(oiio.ImageSpec(W, H, 3, 'float'))
    buf.set_pixels(oiio.ROI(), img)
    small = oiio.ImageBufAlgo.resize(buf, filtername='lanczos3', roi=oiio.ROI(0, 960, 0, 540, 0, 1, 0, 3))
    small.specmod().attribute('Compression', 'jpeg:88')
    small.specmod().attribute('jpeg:subsampling', '4:4:4')
    small.write(f'{OUT}/bg-story-{name}.jpg', 'uint8')


def main():
    raw = np.fromfile(f'{SRC}/patterns.raw', dtype=np.uint8).reshape(128, 2048, 4)
    for name, p in PLATES.items():
        if ONLY and name not in ONLY:
            continue
        t0 = time.time()
        exr = f'{OUT}/{name}.exr'
        if not SAMPLES:
            paint(name, p, exr)
            print(f'PLATE {name} painted again {time.time() - t0:.0f}s', flush=True)
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene
        img = bpy.data.images.new('patterns', 2048, 128)
        img.colorspace_settings.name = 'Non-Color'
        img.pixels.foreach_set((raw.astype(np.float32) / 255).ravel())
        mats = {k: material(k, img) for k in KINDS}
        load_map(p.get('scene', name), mats)
        if p['mountains']:
            backdrop(p['mountains'])
        sky(p)
        light(p)
        camera(p)
        sc.render.engine = 'CYCLES'
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'OPTIX'
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type == 'OPTIX'
        sc.cycles.device = 'GPU'
        sc.cycles.samples = SAMPLES
        sc.cycles.use_denoising = True
        sc.cycles.max_bounces = 5
        sc.cycles.sample_clamp_indirect = 4
        sc.render.resolution_x, sc.render.resolution_y = W, H
        sc.render.resolution_percentage = 100
        vl = sc.view_layers[0]
        vl.use_pass_z = True
        vl.use_pass_normal = True
        fmt = sc.render.image_settings
        if hasattr(fmt, 'media_type'):
            fmt.media_type = 'MULTI_LAYER_IMAGE'
        fmt.file_format = 'OPEN_EXR_MULTILAYER'
        fmt.color_depth = '32'
        sc.render.filepath = exr
        bpy.ops.render.render(write_still=True)
        t1 = time.time()
        paint(name, p, exr)
        print(f'PLATE {name} render {t1 - t0:.0f}s paint {time.time() - t1:.0f}s', flush=True)


main()
