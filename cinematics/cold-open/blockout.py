# Wordless cold open for OFF THE MENU. One animated Blender scene per shot, metre scale, real lenses.
# blender -b --factory-startup -P blockout.py -- <titanDir> <outDir> [--shots s01,s09] [--samples 96] [--width 1280] [--save file.blend]
import bpy, sys, os, json, math, random, time
import numpy as np
from mathutils import Vector, Matrix, Euler

A = sys.argv[sys.argv.index('--') + 1:]
TDIR, OUT = A[0], A[1]
opt = lambda k, d: A[A.index(k) + 1] if k in A else d
ONLY = [s for s in opt('--shots', '').split(',') if s]
SAMPLES, WIDTH, SAVE = int(opt('--samples', 96)), int(opt('--width', 1280)), opt('--save', '')
U = 142 / 37.96            # metres per game unit: Banquet Shell stands 142 m
SUN = Vector((0.12, 1, 0.10)).normalized()  # sunrise over the bay, +Y
os.makedirs(OUT, exist_ok=True)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == kind
        if any(d.use for d in prefs.devices): break
    except Exception as e: print('device', kind, e)

# ---------- shading ----------
def fog_group():
    g = bpy.data.node_groups.new('Fog', 'ShaderNodeTree')
    g.interface.new_socket('In', in_out='INPUT', socket_type='NodeSocketShader')
    g.interface.new_socket('Out', in_out='OUTPUT', socket_type='NodeSocketShader')
    n, l = g.nodes, g.links
    def nd(t, **k):
        x = n.new(t)
        for a, b in k.items(): setattr(x, a, b)
        return x
    def attr(name): return nd('ShaderNodeAttribute', attribute_type='VIEW_LAYER', attribute_name=name)
    def m(op, a, b=None):
        x = nd('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    gi, go = nd('NodeGroupInput'), nd('NodeGroupOutput')
    geo, cam, lp = nd('ShaderNodeNewGeometry'), nd('ShaderNodeCameraData'), nd('ShaderNodeLightPath')
    sep = nd('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sep.inputs[0])
    low = m('EXPONENT', m('DIVIDE', m('MULTIPLY', m('MAXIMUM', sep.outputs[2], 0), -1), attr('fog_h').outputs['Fac']))
    sig = m('MULTIPLY', attr('fog_d').outputs['Fac'], m('ADD', low, attr('fog_base').outputs['Fac']))
    fac = m('SUBTRACT', 1, m('EXPONENT', m('MULTIPLY', m('MULTIPLY', cam.outputs['View Distance'], sig), -1)))
    fac = m('MULTIPLY', fac, lp.outputs['Is Camera Ray'])
    dot = nd('ShaderNodeVectorMath', operation='DOT_PRODUCT'); l.new(geo.outputs['Incoming'], dot.inputs[0]); dot.inputs[1].default_value = -SUN
    glow = m('POWER', m('MAXIMUM', dot.outputs['Value'], 0), 11)
    mix = nd('ShaderNodeMix', data_type='RGBA'); l.new(glow, mix.inputs[0]); l.new(attr('fog_c').outputs['Color'], mix.inputs[6]); l.new(attr('fog_g').outputs['Color'], mix.inputs[7])
    em = nd('ShaderNodeEmission'); l.new(mix.outputs[2], em.inputs[0])
    ms = nd('ShaderNodeMixShader'); l.new(fac, ms.inputs[0]); l.new(gi.outputs[0], ms.inputs[1]); l.new(em.outputs[0], ms.inputs[2]); l.new(ms.outputs[0], go.inputs[0])
    return g
FOG = fog_group()

def mat(name, col=(.5, .5, .5), rough=.6, emit=0, metal=0, noise=0, nscale=1.0, bump=0, fog=True, build=None, coat=0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    M = bpy.data.materials.new(name)
    try: M.use_nodes = True
    except Exception: pass
    n, l = M.node_tree.nodes, M.node_tree.links; n.clear()
    out, b = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if noise or bump:
        tc, tx = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeTexNoise'); tx.inputs['Scale'].default_value = nscale; tx.inputs['Detail'].default_value = 8
        l.new(tc.outputs['Object'], tx.inputs['Vector'])
        if noise:
            mr = n.new('ShaderNodeMix'); mr.data_type = 'RGBA'; l.new(tx.outputs[0], mr.inputs[0])
            mr.inputs[6].default_value = (*[c * (1 - noise) for c in col], 1); mr.inputs[7].default_value = (*[min(1, c * (1 + noise)) for c in col], 1); l.new(mr.outputs[2], b.inputs['Base Color'])
        if bump:
            bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, bump); bp.inputs['Distance'].default_value = .3 / nscale; l.new(tx.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    if build: build(n, l, b)
    if fog:
        f = n.new('ShaderNodeGroup'); f.node_tree = FOG; l.new(b.outputs[0], f.inputs[0]); l.new(f.outputs[0], out.inputs[0])
    else: l.new(b.outputs[0], out.inputs[0])
    return M

def titan_nodes(n, l, b):
    c, g = n.new('ShaderNodeAttribute'), n.new('ShaderNodeAttribute'); c.attribute_name = 'col'; g.attribute_name = 'glow'
    l.new(c.outputs['Color'], b.inputs['Emission Color'])
    k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 3; l.new(g.outputs['Fac'], k.inputs[0]); l.new(k.outputs[0], b.inputs['Emission Strength'])
    tc, v, no = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeTexVoronoi'), n.new('ShaderNodeTexNoise')
    v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 5.5; no.inputs['Scale'].default_value = 2.2; no.inputs['Detail'].default_value = 10
    for x in (v, no): l.new(tc.outputs['Object'], x.inputs['Vector'])
    q = n.new('ShaderNodeMapRange'); q.interpolation_type = 'SMOOTHSTEP'; q.inputs[2].default_value = .16; q.inputs[4].default_value = .45; l.new(v.outputs['Distance'], q.inputs[0]); sc_ = n.new('ShaderNodeSeparateColor'); l.new(c.outputs['Color'], sc_.inputs[0]); em_ = n.new('ShaderNodeMapRange'); em_.inputs[1].default_value = .62; em_.inputs[2].default_value = .72; em_.inputs[3].default_value = .45; em_.inputs[4].default_value = 0; l.new(sc_.outputs[0], em_.inputs[0]); l.new(em_.outputs[0], q.inputs[4])
    s = n.new('ShaderNodeMath'); s.operation = 'ADD'; l.new(q.outputs[0], s.inputs[0]); l.new(no.outputs[0], s.inputs[1])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .22; l.new(s.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .7
    r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = .45; r.inputs[4].default_value = 1.15; l.new(no.outputs[0], r.inputs[0])
    l.new(c.outputs['Color'], mx.inputs[6]); l.new(r.outputs[0], mx.inputs[7]); l.new(mx.outputs[2], b.inputs['Base Color'])

def facade_nodes(n, l, b):
    geo, sp, sn = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeSeparateXYZ')
    l.new(geo.outputs['Position'], sp.inputs[0]); l.new(geo.outputs['Normal'], sn.inputs[0])
    def m(op, a, b_=0, c=0):
        x = n.new('ShaderNodeMath'); x.operation = op
        for i, v in enumerate((a, b_, c)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    side = m('GREATER_THAN', m('ABSOLUTE', sn.outputs[0]), .5)
    u = m('DIVIDE', m('ADD', m('MULTIPLY', sp.outputs[1], side), m('MULTIPLY', sp.outputs[0], m('SUBTRACT', 1, side))), 3.1); v = m('DIVIDE', sp.outputs[2], 3.7)
    wall = m('LESS_THAN', m('ABSOLUTE', sn.outputs[2]), .5)
    win = m('MULTIPLY', m('MULTIPLY', m('LESS_THAN', m('ABSOLUTE', m('SUBTRACT', m('FRACT', u), .5)), .34), m('LESS_THAN', m('ABSOLUTE', m('SUBTRACT', m('FRACT', v), .5)), .3)), wall)
    cb = n.new('ShaderNodeCombineXYZ'); l.new(m('FLOOR', u), cb.inputs[0]); l.new(m('FLOOR', v), cb.inputs[1]); l.new(side, cb.inputs[2])
    wn = n.new('ShaderNodeTexWhiteNoise'); l.new(cb.outputs[0], wn.inputs['Vector'])
    pw = n.new('ShaderNodeAttribute'); pw.attribute_type = 'VIEW_LAYER'; pw.attribute_name = 'power'
    b.inputs['Emission Color'].default_value = (1, .55, .22, 1); l.new(m('MULTIPLY', m('MULTIPLY', win, m('GREATER_THAN', wn.outputs[0], .955)), pw.outputs['Fac']), b.inputs['Emission Strength'])
    l.new(m('SUBTRACT', .85, m('MULTIPLY', win, .77)), b.inputs['Roughness'])
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .09; no.inputs['Detail'].default_value = 9; l.new(geo.outputs['Position'], no.inputs['Vector'])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(win, mx.inputs[0]); mx.inputs[7].default_value = (.015, .02, .03, 1)
    rr = n.new('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position = .3; rr.color_ramp.elements[0].color = (.05, .045, .05, 1); rr.color_ramp.elements[1].position = .7; rr.color_ramp.elements[1].color = (.24, .2, .185, 1); l.new(no.outputs[0], rr.inputs[0]); l.new(rr.outputs[0], mx.inputs[6]); l.new(mx.outputs[2], b.inputs['Base Color'])

def wet_nodes(n, l, b):
    geo, no = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .16; no.inputs['Detail'].default_value = 7; l.new(geo.outputs['Position'], no.inputs['Vector'])
    r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .42; r.inputs[2].default_value = .6; r.inputs[3].default_value = .05; r.inputs[4].default_value = .6; l.new(no.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Roughness'])

def puff_mat(name, col, strength=1.0, dens=.5):
    if name in bpy.data.materials: return bpy.data.materials[name]
    M = bpy.data.materials.new(name)
    try: M.use_nodes = True
    except Exception: pass
    n, l = M.node_tree.nodes, M.node_tree.links; n.clear()
    out, tr, em, mx = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeEmission'), n.new('ShaderNodeMixShader')
    em.inputs[0].default_value = (*col, 1); em.inputs[1].default_value = strength
    lw, p, no, k, tc, d = n.new('ShaderNodeLayerWeight'), n.new('ShaderNodeMath'), n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMath'), n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMath')
    lw.inputs[0].default_value = .5; inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; l.new(lw.outputs['Facing'], inv.inputs[1])
    p.operation = 'POWER'; p.inputs[1].default_value = 2.2; l.new(inv.outputs[0], p.inputs[0])
    no.inputs['Scale'].default_value = 2.4; no.inputs['Detail'].default_value = 6; l.new(tc.outputs['Object'], no.inputs['Vector'])
    k.operation = 'MULTIPLY'; l.new(p.outputs[0], k.inputs[0]); l.new(no.outputs[0], k.inputs[1]); d.operation = 'MULTIPLY'; d.inputs[1].default_value = dens * 2; l.new(k.outputs[0], d.inputs[0])
    l.new(d.outputs[0], mx.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs[0])
    return M

TITAN = mat('Titan', rough=.55, build=titan_nodes, coat=.15)
FACADE = mat('Facade', build=facade_nodes)
WET = mat('Wet asphalt', (.035, .036, .042), build=wet_nodes)
CONC = mat('Concrete', (.2, .19, .18), .85, noise=.4, nscale=.5, bump=.4)
STEEL = mat('Steel', (.09, .1, .12), .45, metal=.6)
WATER = mat('Bay', (.012, .02, .03), .12, nscale=.05, bump=.5)
TOAST = mat('Toast', (.85, .45, .12), .8, noise=.35, nscale=2.2, bump=1)
FACE = mat('Toasted face', (.55, .2, .035), .85, noise=.6, nscale=9, bump=1); CRUST = mat('Crust', (.13, .038, .008), .6, noise=.4, nscale=5, bump=.6); SOFT = mat('Torn crumb', (.95, .78, .48), .95, noise=.25, nscale=14, bump=1)
COLLAR = mat('Collar light', (.02, .62, 1), emit=4, fog=False)
COLLAR_RED = mat('Collar fault', (1, .03, .015), emit=4, fog=False)
BUTTER = mat('Butter', (1, .62, .12), .15, emit=.5, coat=1)
BEAM = mat('Broiler beam', (1, .62, .16), emit=60, fog=False)
HOT = mat('Hot core', (1, .8, .4), emit=45, fog=False)
LAMP = mat('Lamp', (1, .62, .3), emit=14, fog=False)
COATS = [mat(f'Coat {i}', c, .9, noise=.3, nscale=9) for i, c in enumerate([(.06, .065, .08), (.1, .075, .06), (.05, .07, .065), (.12, .11, .1), (.09, .05, .055)])]
SKIN = mat('Skin proxy', (.42, .27, .2), .55)
RED = mat('Child coat', (.55, .035, .03), .8, noise=.25, nscale=30)
MITT = mat('Mitten', (.5, .1, .06), .95, noise=.4, nscale=160, bump=1)
TIN = mat('Tin bowl', (.5, .5, .52), .3, metal=1)
BROTH = mat('Broth', (.2, .15, .085), .06, coat=1)

# ---------- geometry ----------
CUR = None
def link(o):
    CUR.collection.objects.link(o); return o
def obj(name, me, loc=(0, 0, 0), rot=(0, 0, 0), sc=1, m=None):
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot; o.scale = (sc,) * 3 if isinstance(sc, (int, float)) else sc
    if m and not me.materials: me.materials.append(m)
    elif m: o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = m
    return link(o)
import bmesh
def prim(kind, **k):
    key = 'p_' + kind + json.dumps(k, sort_keys=True)
    if key in bpy.data.meshes: return bpy.data.meshes[key]
    me, bm = bpy.data.meshes.new(key), bmesh.new()
    if kind == 'cube': bmesh.ops.create_cube(bm, size=1)
    if kind == 'ico': bmesh.ops.create_icosphere(bm, subdivisions=k.get('s', 3), radius=1)
    if kind == 'cone': bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=k['a'], radius2=k['b'], depth=1)
    if kind == 'torus':
        R, r = 1, k['r']
        vs = [[bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in [j * math.tau / 12 for j in range(12)]] for a in [i * math.tau / 64 for i in range(64)]]
        for i in range(64):
            for j in range(12): bm.faces.new((vs[i][j], vs[(i + 1) % 64][j], vs[(i + 1) % 64][(j + 1) % 12], vs[i][(j + 1) % 12]))
    if kind == 'chunk':
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); r = random.Random(k['seed']); f = [Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))).normalized() for _ in range(9)]
        for v in bm.verts:
            for d in f:
                e = v.co.dot(d) - .62
                if e > 0: v.co -= d * e
            v.co *= 1 + r.uniform(-.05, .05)
    if kind != 'cube':
        for f in bm.faces: f.smooth = kind != 'chunk'
    bm.to_mesh(me); bm.free(); return me
def cube(loc, size, m, rot=(0, 0, 0), name='box'): return obj(name, prim('cube'), loc, rot, size, m)
def rod(a, b, r, m, name='rod'):
    a, b = Vector(a), Vector(b); d = b - a
    return obj(name, prim('cone', a=1, b=1), (a + b) / 2, d.to_track_quat('Z', 'Y').to_euler(), (r, r, d.length), m)
def ball(loc, r, m, name='ball', s=3, rot=(0, 0, 0)): return obj(name, prim('ico', s=s), loc, rot, r, m)

def city_mesh():
    r = random.Random(7); v, f = [], []
    def add(x, y, w, d, h, z=0):
        i = len(v); v.extend([(x + sx * w / 2, y + sy * d / 2, z + sz * h) for sz in (0, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        f.extend([(i, i + 1, i + 5, i + 4), (i + 1, i + 2, i + 6, i + 5), (i + 2, i + 3, i + 7, i + 6), (i + 3, i, i + 4, i + 7), (i + 4, i + 5, i + 6, i + 7)])
    for side in (-1, 1):
        for col in range(9):
            y = -760
            while y < (130 if col < 3 else 330):
                d, w = r.uniform(26, 46), r.uniform(34, 44); h = r.uniform(24, 74) + (r.random() < .16) * 50; x = side * (36 + 22 + col * 58)
                add(x, y + d / 2, w, d, h)
                if r.random() < .6: add(x, y + d / 2, w * .62, d * .62, h * .24, h)
                for _ in range(2): add(x + r.uniform(-9, 9), y + d / 2 + r.uniform(-7, 7), 4, 4, 5, h)
                y += d + (15 if r.random() < .3 else 1.5)
    me = bpy.data.meshes.new('City'); me.from_pydata(v, [], f); me.materials.append(FACADE); me.update(); return me
CITY = city_mesh()

def car(x, y, z=0, yaw=0, tilt=(0, 0), squash=1, col=0):
    m = [mat('Car paint a', (.05, .06, .08), .25, metal=.4, coat=1), mat('Car paint b', (.2, .2, .19), .25, metal=.4, coat=1), mat('Car paint c', (.16, .04, .035), .25, metal=.4, coat=1)][col % 3]
    M = Matrix.Translation((x, y, z)) @ Euler((tilt[0], tilt[1], yaw)).to_matrix().to_4x4()
    for c, s, mm in (((0, 0, .62), (1.8, 4.4, .62), m), ((0, .15, 1.12), (1.55, 2.3, .56), mat('Glass', (.01, .012, .016), .06, coat=1)), *[((sx * .82, sy * 1.35, .34), (.24, .68, .68), mat('Tyre', (.01, .01, .01), .9)) for sx in (-1, 1) for sy in (-1, 1)]):
        o = cube((0, 0, 0), (1, 1, 1), mm, name='car'); c, s = (c[0], c[1], c[2] * squash), (s[0], s[1], s[2] * squash); o.matrix_basis = M @ Matrix.Translation(c) @ Matrix.Diagonal((*s, 1))
        b = o.modifiers.new('b', 'BEVEL'); b.width = .12; b.segments = 2

def slab(loc, rot, sc):  # corner torn off a slice of toast: crust outside, soft crumb along the tear
    r = random.Random(5); out = [(-1, .9), (-.4, 1)] + [(.35 + .65 * math.sin(a), .35 + .65 * math.cos(a)) for a in [i * math.pi / 20 for i in range(11)]] + [(.96, -.4), (.9, -1)]; T = 22; tear = [(.9 - 1.9 * i / T + .1 * r.uniform(-1, 1), -1 + 1.9 * i / T - .34 * math.sin(math.pi * i / T) + .1 * r.uniform(-1, 1)) for i in range(1, T)]
    P = out + tear; N = len(P); me = bpy.data.meshes.new('toast corner'); v = [(x, -.26, y) for x, y in P] + [(x, .26, y) for x, y in P]
    me.from_pydata(v, [], [tuple(range(N)), tuple(range(2 * N - 1, N - 1, -1))] + [(i, i + N, (i + 1) % N + N, (i + 1) % N) for i in range(N)])
    for m in (FACE, CRUST, SOFT): me.materials.append(m)
    for i, q in enumerate(me.polygons): q.material_index = 0 if i < 2 else (1 if i - 2 < len(out) - 1 else 2)
    o = obj('toast corner', me, loc, rot, sc); b = o.modifiers.new('b', 'BEVEL'); b.width = .05; b.segments = 3; return o
def crumbs(n, box, size, m=TOAST, seed=1):
    r = random.Random(seed)
    for i in range(n): obj('crumb', prim('chunk', seed=i % 6), [r.uniform(a, b) for a, b in box], [r.uniform(0, 6) for _ in range(3)], [r.uniform(*size) * r.uniform(.6, 1.1) for _ in range(3)], m)
def rubble(n, xr, yr, size=(.3, 2.2), seed=3): crumbs(n, (xr, yr, (0, .5)), size, CONC, seed)
def light(kind, loc, energy, col, target=None, size=1.0):
    d = bpy.data.lights.new('L', kind); d.energy = energy; d.color = col
    if kind == 'SUN': d.angle = math.radians(size)
    elif kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    o = link(bpy.data.objects.new('L', d)); o.location = loc
    if target is not None: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o

def world(name, horizon, mid, top, sun, clouds=.6, strength=1):
    w = bpy.data.worlds.new(name)
    try: w.use_nodes = True
    except Exception: pass
    n, l = w.node_tree.nodes, w.node_tree.links; n.clear()
    tc, sp, ra, bg, out = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB'), n.new('ShaderNodeBackground'), n.new('ShaderNodeOutputWorld')
    l.new(tc.outputs['Generated'], sp.inputs[0]); l.new(sp.outputs[2], ra.inputs[0]); e = ra.color_ramp.elements
    e[0].position = 0; e[0].color = (*horizon, 1); e[1].position = .62; e[1].color = (*top, 1); q = e.new(.2); q.color = (*mid, 1)
    mp, no, cr = n.new('ShaderNodeMapping'), n.new('ShaderNodeTexNoise'), n.new('ShaderNodeValToRGB'); mp.inputs['Scale'].default_value = (1.6, 1.6, 7); no.inputs['Scale'].default_value = 1.9; no.inputs['Detail'].default_value = 9
    l.new(tc.outputs['Generated'], mp.inputs[0]); l.new(mp.outputs[0], no.inputs['Vector']); l.new(no.outputs[0], cr.inputs[0]); cr.color_ramp.elements[0].position = .47; cr.color_ramp.elements[1].position = .66
    dt = n.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = SUN; l.new(tc.outputs['Generated'], dt.inputs[0])
    pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 7; mxm = n.new('ShaderNodeMath'); mxm.operation = 'MAXIMUM'; l.new(dt.outputs['Value'], mxm.inputs[0]); l.new(mxm.outputs[0], pw.inputs[0])
    cl = n.new('ShaderNodeMix'); cl.data_type = 'RGBA'; l.new(pw.outputs[0], cl.inputs[0]); cl.inputs[6].default_value = (*[c * .55 for c in mid], 1); cl.inputs[7].default_value = (*sun, 1)
    m1 = n.new('ShaderNodeMix'); m1.data_type = 'RGBA'; k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = clouds; l.new(cr.outputs[0], k.inputs[0]); l.new(k.outputs[0], m1.inputs[0]); l.new(ra.outputs[0], m1.inputs[6]); l.new(cl.outputs[2], m1.inputs[7])
    ad = n.new('ShaderNodeMix'); ad.data_type = 'RGBA'; ad.blend_type = 'ADD'; l.new(pw.outputs[0], ad.inputs[0]); l.new(m1.outputs[2], ad.inputs[6]); ad.inputs[7].default_value = (*[c * .7 for c in sun], 1)
    l.new(ad.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = strength; l.new(bg.outputs[0], out.inputs[0]); return w
BLUE = world('Blue hour', (.2, .17, .22), (.055, .075, .15), (.012, .02, .05), (.62, .3, .14), .7, .8)
DAWN = world('Sunrise', (1.0, .36, .1), (.34, .1, .16), (.03, .035, .12), (1.7, .72, .22), .8, .85)
BLACK = world('Lights out', (.05, .022, .02), (.012, .014, .028), (.004, .005, .012), (.12, .05, .02), .5, .6)

def bridge(y=1400, deck=48, top=128):
    for x in (-230, 230):
        for d in (-9, 9): cube((x + 0, y + d, top / 2), (11, 6, top), STEEL)
        for z in (deck - 6, 86, top - 4): cube((x, y, z), (12, 24, 5), STEEL)
    cube((0, y, deck), (1500, 22, 3), STEEL)
    for d in (-9, 9):
        prev = None
        for i in range(-60, 61):
            x = i * 12; a = abs(x); z = deck + 6 + (top - deck - 6) * (x / 230) ** 2 if a <= 230 else max(deck + 2, top - (a - 230) * .29)
            if prev: rod(prev, (x, y + d, z), .7, STEEL)
            if i % 2 == 0: rod((x, y + d, deck), (x, y + d, z), .2, STEEL)
            prev = (x, y + d, z)

def base(name, w, fog=(.0016, 60, .25), fc=(.1, .12, .19), fg=(.75, .36, .16), power=1, city=True, bay=True, exposure=0):
    global CUR
    CUR = bpy.data.scenes.new(name); CUR.world = w
    CUR['fog_d'], CUR['fog_h'], CUR['fog_base'] = [float(x) for x in fog]; CUR['fog_c'] = [float(x) for x in fc]; CUR['fog_g'] = [float(x) for x in fg]; CUR['power'] = float(power * 2.2)
    if city: obj('City', CITY); cube((0, -170, -.5), (1200, 1180, 1), WET, name='street')
    for s in (-1, 1):
        if city: cube((s * 31, -315, .1), (10, 880, .25), CONC, name='kerb')
    if bay: cube((0, 3420, -3), (9000, 6000, 1), WATER, name='bay')
    CUR.view_settings.exposure = exposure; return CUR
def lamps(on=True, ys=range(-420, 130, 45)):
    for y in ys:
        for s in (-1, 1):
            rod((s * 27, y, 0), (s * 27, y, 9), .12, STEEL); rod((s * 27, y, 9), (s * 24, y, 9.4), .09, STEEL); ball((s * 24, y, 9.25), .28, LAMP if on else STEEL)
            if on and y < 0: light('POINT', (s * 24, y, 8.8), 900, (1, .62, .32), size=.3)
def sun(e=3.5, col=(1, .5, .2), ang=2): return light('SUN', (0, 0, 0), e, col, -SUN, ang)
STEAM = puff_mat('Steam gold', (1, .55, .22), 1.0, .32); DUST = puff_mat('Dust', (.42, .27, .19), .8, .5); STEAM_B = puff_mat('Steam blue', (.35, .5, .75), .6, .3)

# ---------- animation ----------
FPS, STEP = 24, 2   # rendered on twos, the way hand-drawn anime is shot
D = 1.0             # seconds in the current shot
def ease(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def ramp(t, a, b): return ease((t - a) / (b - a))
def times(): return [(1 + i * STEP, i * STEP / FPS) for i in range(int(D * FPS / STEP))]
def anim(o, fn, only=None):
    """fn(t) returns a dict of object properties, keyed on every rendered frame."""
    for f, t in times():
        for k, v in fn(t).items(): setattr(o, k, v); o.keyframe_insert(k, frame=f)
def anim_val(d, prop, fn):
    for f, t in times(): setattr(d, prop, fn(t)); d.keyframe_insert(prop, frame=f)
def empty(loc=(0, 0, 0), rot=(0, 0, 0), parent=None, name='ctl'):
    e = link(bpy.data.objects.new(name, None)); e.location = loc; e.rotation_euler = rot; e.parent = parent; e.empty_display_size = .5; return e
class grab:
    """Everything linked inside the block is parented to one controller at the origin."""
    def __init__(s, loc=(0, 0, 0)): s.loc = Vector(loc)
    def __enter__(s): s.before = set(CUR.collection.objects); s.e = empty(s.loc); return s.e
    def __exit__(s, *a):
        for o in set(CUR.collection.objects) - s.before - {s.e}:
            if o.parent is None: o.parent = s.e; o.matrix_basis = Matrix.Translation(-s.loc) @ o.matrix_basis
def show(objs, fn):
    for o in objs:
        last = None
        for f, t in times():
            h = not fn(t)
            if h != last: o.hide_render = h; o.keyframe_insert('hide_render', frame=f); last = h

RIGS = {}
def rig_data(name):
    if name in RIGS: return RIGS[name]
    d = json.load(open(f'{TDIR}/{name}.json')); raw = np.fromfile(f'{TDIR}/{name}.bin', np.float32).reshape(-1, 10); used = set()
    for i, n in enumerate(d['nodes']):
        if 'start' not in n: continue
        a = raw[n['start']:n['start'] + n['count']]; key = np.round(np.hstack([a[:, :3] * 500, a[:, 6:9] * 50])).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); tri = inv.reshape(-1, 3)
        ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); tri = tri[ok]
        if not len(tri): continue
        me = bpy.data.meshes.new(f'{name}_{i}'); me.vertices.add(len(first)); me.vertices.foreach_set('co', a[first, :3].ravel()); me.loops.add(tri.size); me.loops.foreach_set('vertex_index', tri.ravel().astype(np.int32)); me.polygons.add(len(tri)); me.polygons.foreach_set('loop_start', np.arange(0, tri.size, 3, dtype=np.int32)); me.update(calc_edges=True)
        c = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.hstack([a[first, 6:9], np.ones((len(first), 1), np.float32)]).ravel()); g = me.attributes.new('glow', 'FLOAT', 'POINT'); g.data.foreach_set('value', a[first, 9])
        me.normals_split_custom_set(a[:, 3:6].reshape(-1, 3, 3)[ok].reshape(-1, 3).tolist()); me.materials.append(TITAN); n['me'] = me
    RIGS[name] = d; return d
class Titan:
    def __init__(s, name, loc=(0, 0, 0), yaw=0, sc=U, collar=None, pose=None):
        d = rig_data(name); s.J, s.rest, s.sc = {}, {}, sc; s.root = empty(loc, (0, 0, yaw), name=name); s.root.scale = (sc,) * 3
        up = empty((0, 0, -d['min']), (math.pi / 2, 0, 0), s.root, name + ' y-up'); obs = []
        for i, n in enumerate(d['nodes']):
            o = link(bpy.data.objects.new((n['names'] or [f'{name}_{i}'])[0], n.get('me'))); o.parent = up if n['parent'] < 0 else obs[n['parent']]; o.rotation_mode = 'ZYX'; o.location = n['p']; o.rotation_euler = n['r']; o.scale = n['s']; o.empty_display_size = .3; obs.append(o)
            for k in n['names']: s.J[k] = o; s.rest[k] = tuple(n['r'])
        s.set(pose or {}); s.collar = {}
        for key, m in (collar or {}).items(): s.collar[key] = s.ring(m)
    def set(s, pose, f=None):
        for k, r in pose.items():
            if k in s.J:
                s.J[k].rotation_euler = [a + b for a, b in zip(s.rest[k], r)]
                if f: s.J[k].keyframe_insert('rotation_euler', frame=f)
    def world(s, o):
        M = o.matrix_basis.copy()
        while o.parent: o = o.parent; M = o.matrix_basis @ M
        return M
    def P(s, k): return s.world(s.J[k]).translation
    def ring(s, m):
        a, b = s.P('neck1'), s.P('head'); up = (b - a).normalized(); c = a.lerp(b, .3); q = up.to_track_quat('Z', 'Y'); inv = s.world(s.J['neck1']).inverted(); out = []
        for dz, r, sz, mm in ((-.25, .055, 2.75, m), (.25, .055, 2.75, m), (0, .13, 2.6, STEEL)):
            o = obj('collar', prim('torus', r=r), m=mm); o.parent = s.J['neck1']; o.matrix_basis = inv @ Matrix.LocRotScale(c + up * dz * s.sc, q, Vector((sz * s.sc,) * 3)); out.append(o)
        return out
    def play(s, fn):
        """fn(t) -> pose dict; optional 'loc' and 'yaw' move the whole body."""
        for f, t in times():
            p = fn(t)
            if 'loc' in p: s.root.location = p.pop('loc'); s.root.keyframe_insert('location', frame=f)
            if 'yaw' in p: s.root.rotation_euler = (p.pop('lean', 0), 0, p.pop('yaw')); s.root.keyframe_insert('rotation_euler', frame=f)
            s.set(p, f)
sn, cs = math.sin, math.cos
def add(*ps):
    o = {}
    for p in ps:
        for k, v in p.items(): o[k] = tuple(a + b for a, b in zip(o[k], v)) if isinstance(o.get(k), tuple) and k not in ('loc',) else v
    return o
def breathe(t, a=1, w=1.6): b = sn(t * w) * a; return {'torso': (-.018 * b, 0, 0), 'neck1': (.02 * b, .03 * sn(t * .7) * a, 0), 'head': (.012 * b, .05 * sn(t * .55 + 1) * a, 0), 'armL': (.02 * b, 0, .02 * b), 'armR': (.02 * b, 0, -.02 * b), **{f'tail{i}': (0, .07 * a * sn(t * .9 - i * .6), 0) for i in range(1, 6)}}
def gait(ph, a=1): 
    s, c = sn(ph), cs(ph)
    return {'hipL': (-.42 * a * s, 0, 0), 'hipR': (.42 * a * s, 0, 0), 'kneeL': (a * (.12 + .5 * max(0, c)), 0, 0), 'kneeR': (a * (.12 + .5 * max(0, -c)), 0, 0), 'armL': (.3 * a * s, 0, 0), 'armR': (-.3 * a * s, 0, 0), 'torso': (.05, .08 * a * s, .035 * a * c), 'neck1': (.04 * abs(c), -.05 * a * s, 0), 'head': (.05, -.04 * a * s, 0), **{f'tail{i}': (0, .1 * a * sn(ph - i * .55), 0) for i in range(1, 6)}}
ROAR = {'torso': (-.12, 0, 0), 'neck1': (-.12, 0, 0), 'head': (-.22, 0, 0), 'jaw': (.55, 0, 0), 'armL': (-.45, 0, .35), 'armR': (-.45, 0, -.35)}
LOOM = {'torso': (.24, 0, 0), 'neck1': (.25, 0, 0), 'head': (.45, 0, 0), 'jaw': (.08, 0, 0)}
def mul(p, k): return {a: tuple(x * k for x in v) for a, v in p.items()}

def person(x, y, h=1.7, yaw=0, coat=None, look=0, hood=False, bowl=False, seed=0, z=0):
    """Mannequin proxy; returns (body, head) controllers. yaw 0 faces -Y, look is head pitch, up positive."""
    m = coat or COATS[seed % 5]; e = empty((x, y, z), (0, 0, yaw), name='person'); e.scale = (h / 1.7,) * 3; he = empty((0, -.01, 1.5), (-look, 0, 0), e, 'head')
    def p(me, loc, sc, mm, rot=(0, 0, 0), par=None): o = obj('person', me, loc, rot, sc, mm); o.parent = par or e
    p(prim('cone', a=.3, b=.2), (0, 0, .93), (1, .72, .98), m); p(prim('ico', s=3), (0, 0, 1.4), (.23, .16, .12), m)
    for s in (-1, 1):
        p(prim('cone', a=.08, b=.09), (s * .1, 0, .25), (1, 1, .5), COATS[0])
        if bowl: p(prim('cone', a=.055, b=.075), (s * .19, -.13, 1.12), (1, 1, .42), m, (1.0, 0, -s * .35)); p(prim('ico', s=3), (s * .1, -.31, 1.03), (.06, .07, .055), MITT)
        else: p(prim('cone', a=.055, b=.075), (s * .25, -.03, 1.12), (1, 1, .58), m, (.12, s * .1, 0))
    if bowl: p(prim('cone', a=.06, b=.12), (0, -.35, 1.05), (1, 1, .08), TIN)
    q = lambda me, loc, sc, mm: p(me, loc, sc, mm, par=he)
    q(prim('ico', s=4), (0, 0, .13), (.095, .115, .135), SKIN); q(prim('ico', s=2), (0, -.113, .118), (.014, .024, .022), SKIN); q(prim('ico', s=2), (0, -.055, .04), (.058, .052, .045), SKIN)
    p(prim('torus', r=.42), (0, 0, 1.5), (.1, .1, .1), COATS[(seed + 2) % 5])
    if hood: q(prim('ico', s=4), (0, .035, .15), (.135, .135, .165), m)
    elif seed % 3 != 2: q(prim('ico', s=3), (0, .015, .19), (.108, .125, .1), COATS[(seed + 1) % 5]); q(prim('torus', r=.2), (0, .012, .17), (.1, .115, .1), COATS[(seed + 1) % 5])
    return e, he
def lookup(he, a, b, t0, t1): anim(he, lambda t: {'rotation_euler': (-(a + (b - a) * ramp(t, t0, t1)), 0, 0)})
def cam(loc, target, lens=35, roll=0, focus=None, f=2.8, to=None, shake=None, t0=0, t1=None):
    """to=(loc, target, lens) eases there over the shot; shake(t) is a wobble size in metres."""
    d = bpy.data.cameras.new('Cam'); d.lens = lens; d.clip_end = 20000; d.clip_start = .01; o = link(bpy.data.objects.new('Cam', d))
    def aim(l, tg): return ((Vector(tg) - Vector(l)).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_euler()
    o.location = loc; o.rotation_euler = aim(loc, target)
    if focus: d.dof.use_dof = True; d.dof.focus_distance = focus; d.dof.aperture_fstop = f
    if to or shake:
        L2, T2, l2 = to or (loc, target, lens)
        def fn(t):
            u = ramp(t, t0, t1 or D * 1.02); l, g = Vector(loc).lerp(Vector(L2), u), Vector(target).lerp(Vector(T2), u)
            if shake: k = shake(t); l = l + Vector((sn(t * 47), cs(t * 41), sn(t * 53 + 1))) * k * .35; g = g + Vector((sn(t * 39 + 2), 0, cs(t * 44))) * k
            d.lens = lens + (l2 - lens) * u; return {'location': l, 'rotation_euler': aim(l, g)}
        anim(o, fn); anim_val(d, 'lens', lambda t: lens + (l2 - lens) * ramp(t, t0, t1 or D * 1.02)) if l2 != lens else None
    CUR.camera = o; return o
def hits(*ts, size=1, decay=3.5): return lambda t: size * sum(math.exp(-(t - a) * decay) for a in ts if t >= a)
def steam(n, c, spread, size, m, seed=5, rise=1.2, burst=None, clear=None):
    """Drifting puffs; burst=t0 makes them blow outward from the centre at that moment."""
    r = random.Random(seed); c = Vector(c)
    for i in range(n):
        p = Vector([r.gauss(0, spread[k]) for k in range(3)]); q = [r.uniform(*size) for _ in range(3)]; o = obj('steam', prim('ico', s=4), c + p, [r.uniform(0, 6) for _ in range(3)], q, m); o.visible_shadow = False; w = r.uniform(-.06, .06); ro = tuple(o.rotation_euler)
        if burst is None: anim(o, lambda t: {'location': c + p + Vector((.5 * t, 0, rise * t)), 'rotation_euler': (ro[0], ro[1], ro[2] + w * t)})
        else: anim(o, lambda t: (lambda u: {'location': c + p * (.15 + 1.15 * u) + Vector((0, 0, .5 * u * size[1])), 'scale': [max(.001, x * (.1 + 1.0 * u) * (1 - ramp(t, burst + clear * .3, burst + clear) if clear else 1)) if t >= burst else .001 for x in q]})(1 - math.exp(-max(0, t - burst) * 1.9)))
def ballistic(o, p0, v, t0, spin, floor=0, before=True, sc=1):
    p0, v, r0 = Vector(p0), Vector(v), tuple(o.rotation_euler); tf = (v.z + math.sqrt(v.z ** 2 + 19.62 * max(0, p0.z - floor))) / 9.81
    def fn(t):
        u = max(0, min(tf, t - t0)); q = p0 + v * u; q.z = max(floor, p0.z + v.z * u - 4.905 * u * u); out = {'location': q, 'rotation_euler': [a + b * u for a, b in zip(r0, spin)]}
        if not before: out['scale'] = (sc,) * 3 if t >= t0 else (.001,) * 3
        return out
    anim(o, fn)
def debris(n, c, spread, size, m, t0, speed, seed=1):
    r = random.Random(seed)
    for i in range(n):
        a = r.uniform(0, math.tau); s = r.uniform(*size); p = Vector(c) + Vector((cs(a) * spread * r.random(), sn(a) * spread * .6 * r.random(), .2)); k = r.uniform(.3, 1)
        ballistic(obj('chunk', prim('chunk', seed=i % 6), p, sc=s, m=m), p, (cs(a) * speed * k * .8, sn(a) * speed * k * .5, speed * r.uniform(.35, 1.1)), t0, [r.uniform(-5, 5) for _ in range(3)], before=False, sc=s)
def rain(n, xr, yr, h, m=None, speed=13, seed=11):
    r = random.Random(seed)
    for g in range(4):
        with grab() as e:
            for i in range(n // 4): x, y, z = r.uniform(*xr), r.uniform(*yr), r.uniform(0, h + speed * D); rod((x, y, z), (x + .03, y, z + r.uniform(.35, 1.1)), .02, m or BUTTER, 'butter rain')
        k = speed * (.86 + g * .09); anim(e, lambda t: {'location': (0, 0, -k * t)})
def fade(d, fn): anim_val(d, 'energy', fn)
BLUEC, REDC = {'blue': COLLAR}, {'red': COLLAR_RED}

# ---------- shots ----------
S = {}
def shot(sec):
    def w(fn): S[fn.__name__] = (fn, sec); return fn
    return w

@shot(6)
def s01():  # ration queue before dawn
    base('s01', BLUE, (.0030, 80, .3), (.075, .095, .16), (.5, .27, .15)); lamps(); r = random.Random(2)
    for i in range(46):
        x, y, t0 = 14 + sn(i * .5) * .5 + r.uniform(-.3, .3), -196 + i * 1.9, 4.6 - i * .085; e, h = person(x, y, r.uniform(1.55, 1.85), math.pi + r.uniform(-.3, .3), seed=i); anim(e, lambda t: {'location': (x, y + .55 * ramp(t, t0, t0 + .8), .03 * abs(sn(6 * t)) * (t0 < t < t0 + .8))})
    c, h = person(12.7, -198, 1.15, math.pi, RED, hood=True, bowl=True); anim(c, lambda t: {'location': (12.7, -198 + .7 * ramp(t, 4.7, 5.6), 0)})
    cube((19, -112, 2), (7, 9, 4), CONC); cube((15.4, -112, 2.3), (.2, 6, 1.6), LAMP); light('AREA', (14.8, -112, 3), 2500, (1, .66, .36), (10, -118, 1), 4); [car(-20 + (i % 2) * 5, -190 + i * 17, yaw=r.uniform(-.1, .1), col=i) for i in range(7)]
    cam((8.2, -213, 2.0), (6, -60, 15.5), 30, to=((9.2, -206, 1.8), (7, -60, 14), 30))
@shot(4)
def s02():  # bowl ripple
    base('s02', BLUE, exposure=.5); z = 1.0; NR, NA = 90, 72; k = 30
    def wave(ph): return [(0, 0, 0)] + [(q * .088 * cs(a), q * .088 * sn(a), .0046 * sn(q * k + ph) * math.exp(-q * 1.2) * min(1, q * 6)) for q in [i / NR for i in range(1, NR + 1)] for a in [j * math.tau / NA for j in range(NA)]]
    me = bpy.data.meshes.new('broth'); f = [(0, 1 + j, 1 + (j + 1) % NA) for j in range(NA)] + [(1 + i * NA + j, 1 + (i + 1) * NA + j, 1 + (i + 1) * NA + (j + 1) % NA, 1 + i * NA + (j + 1) % NA) for i in range(NR - 1) for j in range(NA)]
    me.from_pydata([(x, y, 0) for x, y, _ in wave(0)], [], f); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = obj('broth', me, (0, -211, z), m=BROTH); o.shape_key_add(name='flat')
    env = lambda t: sum(a * math.exp(-(t - q) * 1.5) * min(1, (t - q) * 6) for q, a in ((.7, .55), (2.4, 1.15)) if t > q)
    for nm, ph, fn in (('a', 0, lambda t: env(t) * cs(t * 13)), ('b', math.pi / 2, lambda t: -env(t) * sn(t * 13))):
        sk = o.shape_key_add(name=nm); sk.slider_min = -2; sk.slider_max = 2
        for i, c in enumerate(wave(ph)): sk.data[i].co = c
        anim_val(sk, 'value', fn)
    obj('rim', prim('torus', r=.035), (0, -211, z + .007), sc=.092, m=TIN); obj('bowl', prim('cone', a=.055, b=.092), (0, -211, z - .047), sc=(1, 1, .07), m=TIN)
    for s in (-1, 1): ball((s * .108, -211.015, z - .02), (.034, .062, .04), MITT, s=5, rot=(0, 0, s * .25)); ball((s * .085, -211.05, z + .012), (.017, .036, .017), MITT, s=5, rot=(0, 0, s * .9)); rod((s * .125, -211.05, z - .03), (s * .2, -211.32, z - .12), .045, RED)
    light('AREA', (.5, -210.2, 1.7), 9, (1, .68, .4), (0, -211, 1), .4); light('AREA', (-.7, -210.6, 1.8), 6, (.5, .65, 1), (0, -211, 1), .7); lamps()
    cam((0, -211.36, z + .26), (0, -210.995, z - .005), 60, focus=.44, f=4, to=((0, -211.33, z + .24), (0, -210.995, z), 64), shake=lambda t: .0012 * hits(.7, 2.4)(t))
@shot(5)
def s03():  # they smell it
    base('s03', DAWN, (.004, 80, .5), (.16, .12, .15), (1.1, .52, .2))
    for i, (x, h, lk) in enumerate([(-1.55, 1.72, .5), (-.72, 1.62, .42), (.12, 1.78, .55), (1.0, 1.66, .36), (1.85, 1.75, .48)]): e, he = person(x, -205 + (i % 2) * .35, h, math.pi / 2, seed=i + 3); lookup(he, -.32, lk, 1.0 + [1.5, .9, .5, 1.2, .2][i], 2.3 + [1.5, .9, .5, 1.2, .2][i])
    e, he = person(-.35, -205.6, 1.2, math.pi / 2, RED, hood=True); lookup(he, -.25, .65, .3, 1.4)
    for i in range(9): e, he = person(-3 + i * .9, -200 + (i % 3), 1.7, math.pi / 2, seed=i); lookup(he, -.3, .4, 1.4 + (i * 7 % 5) * .4, 2.6 + (i * 7 % 5) * .4)
    light('AREA', (3, -207.5, 3), 60, (.5, .65, 1), (0, -205, 1.4), 2); s = sun(4); fade(s.data, lambda t: 2 + 3 * ramp(t, .5, 4)); cam((-.35, -209.3, 1.42), (-.3, -205, 1.45), 50, focus=4.2, f=2, to=((.45, -209.0, 1.42), (.4, -205, 1.52), 50))
@shot(4)
def s04():  # crumbs fall like snow
    base('s04', DAWN, (.004, 80, .5), (.16, .12, .15), (1.1, .52, .2)); z = 1.0; r = random.Random(4)
    ball((0, -205, z), (.05, .06, .02), MITT, s=5); ball((.056, -205.0, z + .008), (.016, .036, .015), MITT, s=5, rot=(.2, 0, -.75)); rod((0, -205.05, z - .006), (.03, -205.4, z - .1), .042, RED)
    for i in range(4): ball(((i - 1.5) * .025, -204.93 - abs(i - 1.5) * .006, z + .003), (.0135, .036, .0135), MITT, s=5, rot=(.25, 0, (1.5 - i) * .1))
    def land(x, y, zf, t1, sc, sd, v=.16): o = obj('crumb', prim('chunk', seed=sd), sc=sc, m=TOAST); a = [r.uniform(0, 6) for _ in range(3)]; anim(o, lambda t: {'location': (x + .012 * sn(3 * max(0, t1 - t)), y, zf + max(0, t1 - t) * v), 'rotation_euler': [q + 2.2 * max(0, t1 - t) for q in a]})
    land(-.004, -204.99, z + .029, 1.7, .0125, 2)
    for i in range(16): land(r.uniform(-.032, .034), r.uniform(-205.03, -204.96), z + .021, r.uniform(1.2, 3.9), r.uniform(.002, .0055), i % 6)
    for i in range(3):
        with grab() as e: crumbs(110, ((-.5, .5), (-204.95, -203), (z - .3, z + 1.2)), (.002, .007), seed=4 + i)
        anim(e, lambda t: {'location': (.02 * sn(t + i), 0, -(.13 + .04 * i) * t)})
    sun(6); light('AREA', (-.4, -205.6, 1.6), 16, (.75, .8, 1), (0, -205, 1), .5); light('AREA', (.35, -204.6, 1.35), 5, (1, .6, .25), (0, -205, 1), .3)
    cam((-.13, -205.33, z + .17), (.004, -204.965, z + .035), 60, focus=.41, f=5.6, to=((-.11, -205.31, z + .15), (.004, -204.97, z + .034), 66))
@shot(3)
def s05():  # a corner of toast the size of a van
    base('s05', DAWN, (.003, 80, .4), (.13, .11, .16), (.9, .44, .18)); r = random.Random(4); T = .62
    with grab((.4, -190, 0)) as c: car(.4, -190, yaw=1.35, tilt=(.02, .03), col=2)
    anim(c, lambda t: {'scale': (1.0 + .08 * (t > T), 1.0 + .08 * (t > T), 1 if t < T else .46)}); o = slab((.1, -189.7, 3.5), (.2, .55, -.8), 3.5); anim(o, lambda t: {'location': (.1, -189.7, 3.5 + max(0, T - t) * 50), 'rotation_euler': (.2 + max(0, T - t) * .9, .55 + .05 * sn(max(0, t - T) * 14) * math.exp(-max(0, t - T) * 4), -.8)})
    debris(80, (.3, -190, 1), 3, (.06, .36), TOAST, T, 11, 6); debris(24, (.3, -190, 1), 2, (.03, .12), mat('Glass bits', (.5, .55, .6), .05, coat=1), T, 9, 3)
    for i in range(8):
        car(-15 + i * 3.6 + (i > 3) * 9, -170 + (i % 3) * 6, yaw=1.57 + r.uniform(-.3, .3), col=i); x, y, a = -10 + i * 2.7 + r.uniform(-1, 1), -176 + r.uniform(-2, 4), r.uniform(2.5, 4); e, h = person(x, y, 1.7, a, seed=i); anim(e, lambda t: {'rotation_euler': (.5 * ramp(t, T, T + .3) - .3 * ramp(t, T + .8, T + 2), 0, a), 'location': (x, y + 1.6 * ramp(t, T, T + 1.6), 0)})
    steam(18, (0, -187, .8), (6, 2.4, .5), (1.0, 2.4), DUST, burst=T); sun(4); lamps(ys=range(-170, 130, 45)); light('AREA', (-8, -204, 8), 4200, (.8, .85, 1), (0, -190, 3), 6); cam((-3.4, -203, 1.0), (.5, -186, 3.6), 32, roll=.05, shake=hits(T, size=.9, decay=3))
@shot(6)
def s06():  # something moves behind the bridge
    base('s06', DAWN, (.0046, 27, .03), (.3, .2, .27), (1.1, .5, .2)); bridge(); g = Titan('tortoise', (0, 1560, -40), 1.72)
    g.play(lambda t: {**gait(t * 1.9), 'loc': (-26 + 12 * t, 1560 - t, -46 + 1.8 * abs(cs(t * 1.9)) + 1.2 * t), 'yaw': 1.72}); sun(3); steam(9, (0, 1500, 30), (120, 10, 5), (26, 48), puff_mat('Fog bank', (1.0, .52, .28), .8, .25), rise=.6); cam((-90, 120, 96), (0, 1400, 92), 102, to=((-86, 120, 96), (12, 1400, 93), 110), shake=hits(1.7, 3.35, 5.0, size=.9, decay=4))
@shot(5)
def s07():  # on the bridge deck
    base('s07', DAWN, (.0022, 90, .3), (.17, .13, .2), (1.0, .48, .2), city=False); bridge(); r = random.Random(1); g = Titan('tortoise', (0, 1462, -26), .35)
    g.play(lambda t: {**add(gait(t * 2 + .6), {'jaw': (.1 + .25 * ramp(t, 2.4, 3.4), 0, 0), 'head': (.1, -.45 * ramp(t, 1.6, 3.4), 0)}), 'loc': (-22 + 7.5 * t, 1476 - 4.5 * t, -27 + 1.6 * abs(cs(t * 2 + .6))), 'yaw': .75})
    for i in range(16):
        x, y = -130 + i * 11, 1396 + (i % 2) * 7
        with grab((x, y, 49.5)) as e: car(x, y, 49.5, yaw=1.57 + r.uniform(-.12, .12), col=i)
        anim(e, lambda t: {'location': (x, y, 49.5 + .5 * hits(1.25, 2.8, 4.4, decay=6)(t) * abs(sn(t * 16 + i)))})
    steam(12, (0, 1425, 46), (30, 7, 4), (6, 13), STEAM, rise=2); sun(4); light('AREA', (-90, 1330, 110), 200000, (.55, .66, 1), (0, 1455, 70), 40); cam((-142, 1398, 52.0), (20, 1428, 78), 22, roll=-.05, to=((-138, 1398, 51.8), (20, 1426, 80), 22), shake=hits(1.25, 2.8, 4.4, size=2.2, decay=4))
@shot(4)
def s08():  # footfall
    base('s08', DAWN, (.0024, 80, .4), (.13, .1, .14), (1.0, .47, .19)); g = Titan('tortoise', (-13.5, 22, -1)); T = .7; r = random.Random(9); up = lambda t: 1 - min(1, (t / T) ** 2.2)
    g.play(lambda t: {'hipL': (-.55 - .75 * up(t), 0, 0), 'kneeL': (.45 + .65 * up(t), 0, 0), 'hipR': (.3 - .2 * up(t), 0, 0), 'kneeR': (.1, 0, 0), 'loc': (-13.5, 26 - 4 * ramp(t, 0, T), -1 + 5 * up(t) - .4 * hits(T, decay=5)(t)), 'yaw': 0})
    for i in range(13):
        a = i / 13 * math.tau; d = r.uniform(17, 27); p = (d * cs(a), 4 + d * sn(a) * .8, 0)
        with grab(p) as e: car(*p, yaw=r.uniform(0, 6), col=i)
        ballistic(e, p, (cs(a) * 3, sn(a) * 2, r.uniform(5, 12)), T + d * .006, (r.uniform(-1.4, 1.4), r.uniform(-1.4, 1.4), r.uniform(-.6, .6)))
    rubble(70, (-26, 26), (-24, 12), (.15, .8)); debris(120, (0, 4, 0), 15, (.15, 1.2), CONC, T, 17, 12); steam(28, (0, 2, 2), (20, 8, 1.6), (4, 9), DUST, burst=T); steam(9, (2, 44, 16), (12, 4, 8), (8, 15), STEAM); sun(4); light('AREA', (-15, -45, 18), 26000, (.5, .62, 1), (0, 4, 6), 16); cam((-5, -48, 1.0), (1, 4, 15.5), 26, roll=-.06, to=((-5, -48, 1.0), (1, 4, 11.5), 26), t1=T, shake=hits(T, size=2.4, decay=2.6))
@shot(7)
def s09():  # the look up: a straight-faced kaiju, no sandwich visible
    base('s09', DAWN, (.0021, 62, .16), (.13, .1, .17), (1.05, .5, .2)); g = Titan('tortoise', (0, 55, 0), collar=BLUEC); g.play(lambda t: add(breathe(t, 1.6), {'head': (.05 + .3 * ramp(t, 4.4, 6.6), 0, 0), 'neck1': (.15 * ramp(t, 4.4, 6.6), 0, 0), 'jaw': (.12 + .1 * ramp(t, 5, 6.5), 0, 0)})); lamps(ys=range(-150, 10, 45)); sun(4.5)
    c, he = person(-3.2, -106.5, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, -.1, .75, .8, 4.6); r = random.Random(3)
    for i in range(13): x, y = r.uniform(-1, 15), r.uniform(-99, -82); e, h = person(x, y, 1.7, math.pi, seed=i); lookup(h, 0, .65, .4 + r.random(), 3.5 + r.random()); s = r.uniform(.2, .8); anim(e, lambda t: {'location': (x, y - s * max(0, t - 3), 0)})
    [car(-20 + (i % 3) * 19, -76 + i * 11, yaw=r.uniform(-.5, .5), col=i) for i in range(8)]; steam(20, (0, 40, 22), (30, 9, 13), (10, 22), STEAM); light('AREA', (-14, -60, 60), 120000, (.45, .6, 1), (0, 50, 95), 30); light('POINT', (0, 33, 122), 16000, (1, .5, .15), size=3); cam((-5, -112, .85), (0, 25, 16), 20, to=((-5, -112, .85), (0, 25, 55), 16.5), t0=.6, t1=5.2)
@shot(7)
def s10():  # the turn: it is wearing a sandwich
    base('s10', DAWN, (.0013, 50, .15), (.17, .12, .22), (1.15, .52, .2)); g = Titan('tortoise', (6, 360, 0), 0, collar=BLUEC); bridge(2300, 40, 120); sun(5.5)
    def turn(t):
        u = ramp(t, .5, 4.6); k = sn(math.pi * min(1, max(0, (t - .5) / 4.1))); q = ramp(t, 4.9, 5.8); p = add(breathe(t), mul(gait(t * 3.1, .45), k), mul(ROAR, q), {f'tail{i}': (0, -.16 * k, 0) for i in range(1, 6)}, {'neck1': (0, .22 * k, 0), 'head': (0, .25 * k + .03 * q * sn(t * 30), 0)}); return {**p, 'loc': (6, 360, 1.2 * k * abs(sn(t * 3.1))), 'yaw': 1.95 * u}
    g.play(turn); r = random.Random(3)
    for i in range(11): e, h = person(-7 + i * 1.5 + r.uniform(-.5, .5), 121 + r.uniform(-2, 6), 1.7, math.pi, seed=i); lookup(h, .1, .35, 1, 3)
    person(-4.6, 110.5, 1.2, math.pi, RED, look=.45, hood=True, bowl=True); steam(18, (0, 300, 12), (60, 15, 7), (10, 22), STEAM); light('AREA', (-90, 170, 110), 700000, (.7, .76, 1), (0, 330, 95), 55); cam((-3.5, 104, 1.4), (4, 360, 68), 21.5, to=((-3.5, 104.6, 1.4), (4, 360, 69), 22.5), shake=hits(5.0, size=.5, decay=1.2))
def eye(n, soft):
    base(n, DAWN, (.0008, 60, .3), (.1, .1, .16), (1.0, .47, .19)); g = Titan('tortoise', (0, 55, 0), collar=REDC if soft else BLUEC); e = g.P('eyeL').copy(); sun(5)
    g.play(lambda t: {'eyelidL': ((.42 if soft else -.12) * ramp(t, .9, 2.0), 0, 0), 'head': (.012 * sn(t * 1.7), .008 * sn(t * 1.1), 0), 'jaw': (.02 * sn(t * 1.7), 0, 0)})
    a = light('AREA', e + Vector((14, -22, -14)), 9000, (1, .06, .03) if soft else (.1, .8, 1), e, 6); fade(a.data, (lambda t: 13000 * (1 - ramp(t, 1.0, 2.2)) * (1 + .3 * sn(t * 31)) + 300) if soft else (lambda t: 3000 + 11000 * max(0, sn(t * 3.4)) ** 3)); b = light('AREA', e + Vector((5, -26, 14)), 9000, (1, .78, .58), e, 8)
    if soft: fade(b.data, lambda t: 3500 + 9000 * ramp(t, 1.0, 2.6))
    cam(e + Vector((19, -22, 1.5)), e + Vector((-1.2, -2.2, -.6)), 60 if soft else 66, to=(e + Vector((17, -20, 1.2)), e + Vector((-.4, -1.2, -.3)), 74))
@shot(4)
def s11(): eye('s11', False)
def rival(n, name, yaw, c, tgt, lens, key, puff, roll, act):
    base(n, DAWN, (.0024, 60, .22), (.12, .1, .17), (1.0, .46, .2)); g = Titan(name, (0, 60, 0), yaw); g.play(lambda t: add(breathe(t, 1.5), act(t))); sun(4); light('AREA', (-26 if roll > 0 else 26, -45, 70), 230000, key, (0, 55, 105), 30); steam(9, (0, 40, 22), (26, 8, 8), (8, 18), puff, rise=3); cam(c, tgt, lens, roll, to=((c[0] * .8, c[1] + 9, c[2] + 5), tgt, lens + 2))
q_ = lambda t, a: ramp(t, a, a + .5) - .55 * ramp(t, a + 1.3, a + 2.2)
@shot(6)
def s12a(): rival('s12a', 'yeti', .75, (26, -68, 66), (2, 55, 99), 31, (.6, .8, 1), STEAM_B, .1, lambda t: {'armL': (-.5 - .9 * q_(t, .3), 0, .5), 'armR': (-.5 - .9 * q_(t, .3), 0, -.5), 'head': (-.1 - .2 * q_(t, .3), .04 * sn(t * 28) * q_(t, .3), 0), 'jaw': (.1 + .4 * q_(t, .3), 0, 0)})
@shot(6)
def s12b(): rival('s12b', 'hydra', .95, (-14, -84, 60), (-6, 55, 112), 31, (.8, .65, 1), STEAM, -.08, lambda t: {'neck1': (.08 * sn(t * 1.5), .12 * sn(t), 0), 'neckL1': (.1 * sn(t * 1.3 + 1), .18 * sn(t * .9), 0), 'neckR1': (.1 * sn(t * 1.7 + 2), .18 * sn(t * 1.1 + 2), 0), 'head': (-.2 * q_(t, 2.3), 0, 0), 'jaw': (.5 * q_(t, 2.3), 0, 0), 'headL': (-.2 * q_(t, 2.5), 0, 0), 'jawL': (.5 * q_(t, 2.5), 0, 0), 'headR': (-.2 * q_(t, 2.7), 0, 0), 'jawR': (.5 * q_(t, 2.7), 0, 0)})
@shot(6)
def s12c(): rival('s12c', 'mantis', .8, (14, -84, 60), (0, 55, 108), 31, (.75, 1, .7), STEAM, .1, lambda t: {'armL': (-1.1 * q_(t, 4.2), 0, .35 * q_(t, 4.2)), 'armR': (-1.1 * q_(t, 4.2), 0, -.35 * q_(t, 4.2)), 'forearmL': (-.4 * q_(t, 4.2), 0, 0), 'forearmR': (-.4 * q_(t, 4.2), 0, 0), 'wingL': (0, .5 * q_(t, 4.2), 0), 'wingR': (0, -.5 * q_(t, 4.2), 0), 'head': (0, .3 * sn(t * .9), .1 * sn(t * 1.3))})
@shot(4)
def s13():  # lights out, broiler charge
    base('s13', BLACK, (.0012, 60, .3), (.012, .014, .03), (.09, .04, .02), power=0, exposure=.3); g = Titan('tortoise', (0, 55, 0), collar=BLUEC); g.set(ROAR); m = g.P('muzzle').copy(); c = ramp
    g.play(lambda t: add(mul(ROAR, .35 + .65 * c(t, .3, 2.6)), {'head': (.012 * sn(t * 37) * c(t, 1.5, 4), .012 * sn(t * 43) * c(t, 1.5, 4), 0)})); o = ball(m + Vector((0, -2, 0)), 2.1, HOT); o.parent = None; anim(o, lambda t: {'scale': (max(.01, 2.6 * c(t, .7, 3.8) * (1 + .06 * sn(t * 40))),) * 3})
    p = light('POINT', m + Vector((0, -5, 0)), 0, (1, .55, .16), size=2); fade(p.data, lambda t: 620000 * c(t, .7, 3.8) ** 2 * (1 + .1 * sn(t * 40))); r = random.Random(6)
    for i in range(170):
        d = Vector((r.gauss(0, 1), r.gauss(-.5, .8), r.gauss(0, 1))).normalized(); s0, ln = r.uniform(.2, 3.3), r.uniform(2, 7); o = rod((0, 0, 0), d * ln, .13, BEAM); half = o.location.copy(); full = o.scale.copy()
        anim(o, lambda t: (lambda u: {'location': m + half + d * (46 * (1 - min(1, max(0, u))) ** 1.4 + 1), 'scale': full if 0 < u < 1 else (0.001,) * 3})((t - s0) / .75))
    light('AREA', (90, 20, 150), 160000, (.35, .5, 1), (0, 55, 110), 40); cam((-52, -52, 104), m + Vector((3, 10, -6)), 40, roll=.06, to=((-38, -58, 106), m + Vector((2, 6, -4)), 46), shake=lambda t: .5 * c(t, 1.5, 4))
@shot(5)
def s14():  # one gold line, then pillars of light
    base('s14', BLACK, (.0007, 90, .3), (.022, .024, .055), (.3, .13, .05), power=0, exposure=.5); g = Titan('tortoise', (-290, 470, -2), math.pi / 2, collar=BLUEC, pose=ROAR); m = g.P('muzzle').copy()
    b = rod(m, (1500, 440, 104), .8, BEAM); L = b.scale.z; dr = (Vector((1500, 440, 104)) - m).normalized(); anim(b, lambda t: (lambda u, w: {'location': m + dr * L * u / 2, 'scale': (max(.001, .8 * w), max(.001, .8 * w), max(.01, L * u))})(min(1, max(0, (t - .35) / .22)), 1 - ramp(t, 1.5, 1.8))); r = random.Random(8); fire = puff_mat('Blast', (1, .36, .07), 2.2, .55)
    for i in range(9):
        x, h, t0 = -110 + i * 78, 260 - i * 22, 2.1 + i * .09; k = lambda t: ramp(t, t0, t0 + .22) * (1 - .75 * ramp(t, t0 + 1.2, t0 + 3.4)); o = obj('pillar', prim('cone', a=1, b=.12), (x, 440, 0), m=BEAM); w = 5.5 - i * .3; anim(o, lambda t: {'location': (x, 440, h / 2 * ramp(t, t0, t0 + .22)), 'scale': (max(.001, w * k(t)), max(.001, w * k(t)), max(.001, h * ramp(t, t0, t0 + .22)))})
        steam(12, (x, 440, 22), (13, 13, 14), (7, 19), fire, i + 1, burst=t0); p = light('POINT', (x, 400, 60), 0, (1, .48, .14), size=10); fade(p.data, lambda t: 1.5e6 * k(t))
    p = light('POINT', m + Vector((8, 0, 0)), 0, (1, .6, .2), size=2); fade(p.data, lambda t: 9e5 * (.35 < t < 1.7)); light('AREA', (-330, 330, 190), 5e5, (.4, .55, 1), (-290, 470, 95), 40); cam((30, -430, 170), (40, 440, 112), 34, shake=lambda t: 5 * hits(4.6, decay=2)(t))
@shot(1)
def s15():  # source plate for the inked impact frames
    base('s15', BLACK, (0, 60, .3), city=False, bay=False); g = Titan('tortoise', (0, 0, 0), math.pi / 2, collar=BLUEC, pose=ROAR); cube((40, 260, 120), (900, 1, 600), mat('Backdrop', (1, 1, 1), emit=3, fog=False)); m = g.P('muzzle').copy()
    light('AREA', m + Vector((60, -50, 40)), 90000, (1, 1, 1), m, 10); cam(m + Vector((-6, -190, -8)), m + Vector((-6, 0, -8)), 62)
def ruins(seed=3): cube((26, -100, 30), (74, 8, 6), CONC, (.06, -.3, .16), 'viaduct'); cube((52, -92, 14), (7, 7, 30), CONC, (.1, .2, 0)); rubble(110, (-34, 34), (-140, -100), (.4, 2.4)); rubble(60, (-20, 14), (-166, -140), (.08, .45), 7)
def scared(t, k=1): return {'head': (.05 + .03 * sn(t * 2.6), .06 * sn(t * 1.2), .012 * sn(t * 34) * k), 'body': (.012 * sn(t * 2.6), 0, .004 * sn(t * 31) * k), 'jaw': (.06 + .05 * sn(t * 2.6), 0, 0)}
@shot(6)
def s16():  # butter rain, child and cub
    base('s16', DAWN, (.0036, 70, .35), (.17, .12, .17), (1.0, .48, .2), exposure=.1); g = Titan('butterback', (9, -112, -8), -.5, 46 / 9.67); g.play(lambda t: scared(t)); c, he = person(-9.6, -172, 1.2, math.pi, RED, hood=True, bowl=True); anim(c, lambda t: {'location': (-9.6 + .25 * t, -172 + .8 * min(t, 4.6), .025 * abs(sn(t * 5)) * (t < 4.6))}); lookup(he, .05, .4, 1, 4)
    ruins(); rain(900, (-34, 34), (-174, -100), 44); car(-19, -148, yaw=.8, tilt=(0, .3), col=2); steam(9, (0, -90, 8), (28, 7, 4), (7, 15), STEAM); sun(4.5); light('AREA', (-24, -178, 30), 42000, (.62, .74, 1), (4, -128, 14), 18); cam((-12.2, -181, 1.15), (-.5, -128, 11.2), 21.5, to=((-11.2, -177.4, 1.1), (0, -128, 11.8), 22.5))
@shot(3)
def s17():  # the collar turns red
    base('s17', BLACK, (.0008, 60, .3), (.03, .02, .03), (.3, .12, .05), exposure=.2); g = Titan('tortoise', (0, 55, 0), collar={**BLUEC, **REDC}); T = .9; pose = {'torso': (.22, 0, 0), 'neck1': (.2, 0, 0), 'head': (.4, 0, 0), 'jaw': (.1, 0, 0)}; g.set(pose); c = g.P('neck1').lerp(g.P('head'), .3); eR = g.P('eyeR').copy(); k = lambda t: ramp(t, T, T + .15)
    show(g.collar['blue'], lambda t: t < T); show(g.collar['red'], lambda t: t >= T); g.play(lambda t: add(pose, {'head': (-.16 * k(t) + .02 * sn(t * 45) * k(t), .1 * k(t) + .02 * sn(t * 39) * k(t), 0), 'jaw': (.3 * k(t), 0, 0), 'eyelidR': (.3 * k(t), 0, 0)})); r = random.Random(3)
    for i in range(30):
        a = r.uniform(-2.6, .2); p = c + Vector((cs(a) * 10.8, sn(a) * 10.8, r.uniform(-3, 3))); arc = []
        for _ in range(7): q = p + Vector((r.uniform(-1.4, 1.4), r.uniform(-.7, .7), r.uniform(-1.3, 1.5))); arc.append(rod(p, q, .06, COLLAR)); p = q
        t0 = r.uniform(T, 2.8); show(arc, lambda t: t0 <= t < t0 + .17)
    a = light('AREA', c + Vector((-26, -26, -12)), 0, (1, .16, .1), c, 10); fade(a.data, lambda t: 15000 * k(t) * (1 + .4 * sn(t * 37))); b = light('AREA', c + Vector((-22, -26, -8)), 0, (.1, .6, 1), c, 10); fade(b.data, lambda t: 9000 * (1 - k(t))); light('AREA', c + Vector((-10, -46, 26)), 26000, (.5, .72, 1), eR, 10); cam(c + Vector((-40, -44, 1)), c + Vector((0, -10, 3)), 46, roll=-.07, to=(c + Vector((-36, -40, 0)), c + Vector((0, -10, 4)), 48), shake=lambda t: .5 * k(t))
@shot(5)
def s18():  # the foot stops
    base('s18', DAWN, (.0026, 70, .25), (.13, .1, .17), (1.0, .47, .19), exposure=.15); T = 2.3; pose = {**LOOM, 'hipL': (-1.35, 0, 0), 'kneeL': (1.15, 0, 0)}; g = Titan('tortoise', (-23, -90, 15), .45, collar=REDC, pose=pose); z = lambda t: 15 + 46 * (1 - min(1, t / T)) ** 1.5
    g.play(lambda t: {**add(pose, {'ankleL': (.016 * sn(t * 38) * (t > T), 0, .012 * sn(t * 33) * (t > T))}), 'loc': (-23, -90, z(t) + .16 * sn(t * 36) * (t > T)), 'yaw': .45}); cub = Titan('butterback', (22, -112, -12), -.75, 46 / 9.67); cub.play(lambda t: scared(t, 1 + t)); c, he = person(-3.4, -159, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .3, .95, .1, 1.3)
    obj('ruin', prim('cube'), (-29, -105, 34), (.05, .06, .06), (23, 30, 84), FACADE); rubble(120, (-34, 34), (-140, -100), (.4, 2.4)); rubble(50, (-16, 12), (-156, -140), (.08, .45), 7); r = random.Random(5)
    for i in range(70): p = (r.uniform(-9, 11), r.uniform(-126, -106), r.uniform(34, 40)); s = r.uniform(.08, .5); ballistic(obj('grit', prim('chunk', seed=i % 6), p, sc=s, m=CONC), p, (0, 0, 0), T + r.uniform(-.1, 2.4), [r.uniform(-3, 3) for _ in range(3)], before=False, sc=s)
    steam(10, (0, -80, 12), (28, 6, 6), (8, 15), STEAM); s = sun(4.5); fade(s.data, lambda t: 4.5 - 2.6 * ramp(t, .6, T)); light('AREA', (-22, -166, 20), 26000, (.55, .7, 1), (0, -118, 44), 14); light('AREA', (4, -140, 3), 26000, (1, .58, .28), (2, -112, 36), 8); cam((-4.6, -166, .9), (1.5, -110, 21.5), 16.5, roll=.04, shake=hits(T, size=.7, decay=2.5))
@shot(3)
def s19(): eye('s19', True)
@shot(6)
def s20():  # it sets the foot down beside them
    base('s20', DAWN, (.0030, 70, .3), (.17, .12, .17), (1.05, .5, .2), exposure=.12); T = .75; hold = lambda t: 1 - min(1, t / T) ** 2; g = Titan('tortoise', (-31, -98, 0), .1, collar=BLUEC)
    g.play(lambda t: {**add(mul(LOOM, .8), {'hipL': (-.3 - .5 * hold(t), 0, 0), 'kneeL': (.3 + .5 * hold(t), 0, 0), 'hipR': (.1, 0, 0), 'head': (.1 * ramp(t, 2, 4), .2 * ramp(t, 2, 4), 0)}, mul(breathe(t), .6)), 'loc': (-31, -98, 6 * hold(t) - .5), 'yaw': .1})
    cub = Titan('butterback', (24, -110, -8), -.7, 46 / 9.67); cub.play(lambda t: add(mul(scared(t, 1 - ramp(t, 1, 3)), 1), {'head': (-.12 * ramp(t, 2, 4), .3 * ramp(t, 2, 4), 0)})); c, he = person(1.0, -163.5, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .1, .75, 1.6, 4)
    ruins(); rain(700, (-40, 40), (-160, -100), 44); steam(18, (-24, -124, 1), (12, 5, 1), (2.5, 6), DUST, burst=T, clear=2.6); debris(60, (-22, -124, 0), 11, (.12, .7), CONC, T, 10, 4); steam(9, (0, -84, 12), (34, 6, 6), (8, 15), STEAM); sun(5); light('AREA', (-14, -184, 32), 60000, (.66, .76, 1), (-4, -118, 20), 20); cam((0, -172, 1.0), (0, -118, 11.5), 20, to=((0, -173.5, 1.0), (0, -118, 15.5), 18), t0=1.6, shake=hits(T, size=1.6, decay=3))
@shot(6)
def s21():  # sunrise, title line-up; post.py dissolves it into pixels
    base('s21', DAWN, (.0010, 42, .1), (.2, .12, .22), (1.15, .5, .18), exposure=.1); bridge(2300, 40, 120)  # same left-to-right order as src/ui/title-menu.css
    for i, (n, l, y, col) in enumerate((('tortoise', (-142, 370, 0), .95, BLUEC), ('hydra', (-58, 460, 0), .6, None), ('mantis', (62, 460, 0), -.6, None), ('yeti', (150, 372, 0), -.5, None))): g = Titan(n, l, y, collar=col); g.play(lambda t: add(breathe(t + i * 1.7, 1.4), {'jaw': (.12, 0, 0)}, {'armL': (-.35, 0, .3), 'armR': (-.35, 0, -.3)} if n == 'yeti' else {}))
    steam(26, (0, 360, 9), (130, 20, 5), (10, 22), STEAM); s = sun(5.5); light('AREA', (0, 130, 130), 1.7e6, (.66, .73, 1), (0, 370, 90), 90); r = random.Random(3); [car(-60 + i * 11, 150 + r.uniform(-14, 40), yaw=r.uniform(-1.5, 1.5), col=i) for i in range(12)]; cam((10, 98, 6), (10, 370, 73), 22, to=((10, 98, 6), (10, 370, 73), 21), t1=3)

# ---------- render ----------
PROBE = [float(x) for x in opt('--probe', '').split(',') if x]
for k, (fn, sec) in S.items():
    if ONLY and k not in ONLY: continue
    D = sec; t = time.time(); fn(); s = CUR; built = time.time() - t; s.render.engine = 'CYCLES'; s.cycles.device = 'GPU'; s.cycles.samples = SAMPLES; s.cycles.use_denoising = True; s.cycles.transparent_max_bounces = 24; s.cycles.max_bounces = 4; s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x = WIDTH; s.render.resolution_y = round(WIDTH / 2.39 / 2) * 2; s.render.fps = FPS; s.frame_start = 1; s.frame_end = int(sec * FPS); s.frame_step = STEP; s.render.use_persistent_data = not PROBE; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 95
    if k.startswith('s12'): s.render.resolution_x = round(WIDTH * .42 / 2) * 2
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e: print('look', e)
    if '--norender' in A: continue
    t = time.time()
    if PROBE:
        for q in PROBE: s.frame_start = s.frame_end = 1 + int(q * sec * FPS / STEP) * STEP; s.render.filepath = f'{OUT}/{k}_{int(q * 100):02d}_'; bpy.ops.render.render(animation=True, scene=s.name)
        n = len(PROBE)
    else: s.render.filepath = f'{OUT}/{k}/'; os.makedirs(f'{OUT}/{k}', exist_ok=True); bpy.ops.render.render(animation=True, scene=s.name); n = sec * FPS / STEP
    print(f'DONE {k} build {built:.1f}s render {time.time() - t:.1f}s for {n:.0f} frames', flush=True)
if SAVE:
    for s in list(bpy.data.scenes):
        if s.name == 'Scene': bpy.data.scenes.remove(s)
    bpy.ops.wm.save_as_mainfile(filepath=SAVE, compress=True); print('SAVED', os.path.getsize(SAVE) / 1e6, 'MB')
