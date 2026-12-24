# Dressed people for the cold open, from the CC0 MakeHuman base mesh: posed anatomy, cloth-simulated coats, knitwear, boots.
# blender -b --factory-startup -P build-people.py -- <humanDir> <outDir> <name,name,...>      writes <outDir>/person-<name>.blend
import bpy, bmesh, sys, os, json, math, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion, kdtree
H, OUT, WHO = sys.argv[sys.argv.index('--') + 1:][:3]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
SC = bpy.context.scene

# ---------- base mesh ----------
V0, G, g = [], {}, None
for line in open(f'{H}/base.obj'):
    if line.startswith('v '): V0.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '): g = line.split()[1]
    elif line.startswith('f '): G.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in line.split()[1:]])
V0 = np.array(V0); SK = json.load(open(f'{H}/default.mhskel')); WT = json.load(open(f'{H}/default_weights.mhw'))['weights']
def target(n):
    out = np.zeros_like(V0)
    for l in open(f'{H}/{n}.target'):
        q = l.split()
        if len(q) == 4 and q[0].isdigit(): out[int(q[0])] = [float(x) for x in q[1:]]
    return out
UP = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)               # faces -Y, Z up
def human(mix):
    v = V0.copy()
    for n, k in mix.items(): v += target(n) * k
    v = UP(v) * .1; body = sorted({i for f in G['body'] for i in f}); v[:, 2] -= v[body, 2].min(); return v * (1.7 / v[body, 2].max())
def pose(v, want):
    J = lambda b, e: v[SK['joints'][SK['bones'][b][e]]].mean(0); X = {}
    def xf(b):
        if b in X: return X[b]
        B = SK['bones'][b]; R, h0, h1 = xf(B['parent']) if B['parent'] else (np.eye(3), np.zeros(3), np.zeros(3)); h = J(b, 'head'); nh = R @ (h - h0) + h1
        if b in want: d = Vector(R @ (J(b, 'tail') - h)).normalized(); R = np.array(d.rotation_difference(Vector(want[b]).normalized()).to_matrix()) @ R
        X[b] = (R, h, nh); return X[b]
    out, tot = np.zeros_like(v), np.zeros(len(v))
    for b, w in WT.items():
        if b not in SK['bones']: continue
        R, h, nh = xf(b); i = np.array([int(x[0]) for x in w]); k = np.array([x[1] for x in w]); np.add.at(out, i, ((v[i] - h) @ R.T + nh) * k[:, None]); np.add.at(tot, i, k)
    ok = tot > 1e-6; out[ok] /= tot[ok][:, None]; out[~ok] = v[~ok]; return out, {b: xf(b)[2] for b in SK['bones']}
def wmask(pred):
    m = np.zeros(len(V0))
    for b, w in WT.items():
        if pred(b):
            for i, k in w: m[int(i)] += k
    return m
HEADW = wmask(lambda b: b in ('head', 'jaw', 'neck03') or any(q in b for q in ('eye', 'oris', 'levator', 'tongue', 'special', 'risorius', 'temporalis', 'oculi', 'orbic'))); ARMW = wmask(lambda b: 'arm' in b); HANDW = wmask(lambda b: any(q in b for q in ('wrist', 'finger', 'metacarp'))); LEGW = wmask(lambda b: 'leg' in b); FOOTW = wmask(lambda b: 'foot' in b or 'toe' in b); LIPS = wmask(lambda b: 'oris' in b); CHEEK = wmask(lambda b: 'levator' in b or 'risorius' in b); LOWLEG = wmask(lambda b: 'lowerleg' in b)

# ---------- mesh tools ----------
def mesh(name, v, f, smooth=True): me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], f); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); me.update(); return me
def sub(v, faces, keep): ids = sorted({i for f in faces if all(keep[j] for j in f) for i in f}); m = {i: k for k, i in enumerate(ids)}; return v[ids], [[m[i] for i in f] for f in faces if all(keep[j] for j in f)], ids
def co(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
def nrm(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', a); return a.reshape(-1, 3).astype(float)
def put(me, v): me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); me.update()
def ev(o): dg = bpy.context.evaluated_depsgraph_get(); dg.update(); return bpy.data.meshes.new_from_object(o.evaluated_get(dg))
def add(me): o = bpy.data.objects.new(me.name, me); SC.collection.objects.link(o); return o
def voxel(me, s, it=4):
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = add(me); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = s; m.use_smooth_shade = True
    if it: q = o.modifiers.new('s', 'SMOOTH'); q.iterations = it; q.factor = .5
    r = ev(o); bpy.data.objects.remove(o); return r
def inflate(me, k): put(me, co(me) + nrm(me) * k); return me
def join(ms):
    bm = bmesh.new(); [bm.from_mesh(m) for m in ms]; out = bpy.data.meshes.new('join'); bm.to_mesh(out); bm.free(); return out
def cut(me, pred):
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if pred(v.co)], context='VERTS'); bm.to_mesh(me); bm.free(); return me
def lathe(prof, n=64, c=(0, 0, 0)): v = [(r * math.cos(a) + c[0], r * math.sin(a) + c[1], z + c[2]) for r, z in prof for a in [i / n * math.tau for i in range(n)]]; return mesh('lathe', v, [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(prof) - 1) for i in range(n)])
def solid(me, t):
    o = add(me); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = t; m.offset = 0; r = ev(o); bpy.data.objects.remove(o); return r
def drape(coat, body, frames, grow, pin):
    """Slightly oversized wool settling on the body: this is where the folds come from."""
    c = add(body); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .004; c.collision.cloth_friction = 12; o = add(coat); g = o.vertex_groups.new(name='pin'); g.add([i for i, v in enumerate(coat.vertices) if pin(v.co)], 1, 'REPLACE'); m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 6; s.mass = .5; s.tension_stiffness = s.compression_stiffness = 25; s.shear_stiffness = 12; s.bending_stiffness = 1.6; s.shrink_min = -grow; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.air_damping = 3; m.collision_settings.distance_min = .004; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .003; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): SC.frame_set(f)
    r = ev(o); bpy.data.objects.remove(o); bpy.data.objects.remove(c); SC.frame_set(1); return r
def scarf(c, r, seed, turns=2.2, w=.038):
    g = random.Random(seed); n, m = 220, 14; v = []
    for i in range(n):
        u = i / (n - 1); a = u * turns * math.tau + 1.2; R = r * (1.12 + .16 * u + .05 * math.sin(a * 2 + seed)); p = Vector((R * math.sin(a), -R * .95 * math.cos(a), .045 * math.sin(a * .5 + seed) + .05 * u - .02)); t = Vector((math.cos(a), math.sin(a), 0)); nn = Vector((math.sin(a), -math.cos(a), 0)); tap = min(1, 9 * u, 9 * (1 - u)) ** .5
        for k in range(m): b = k / m * math.tau; q = p + nn * math.cos(b) * .024 * tap + Vector((0, 0, 1)) * math.sin(b) * w * tap * (1 + .12 * math.sin(a * 5 + seed)) + nn * .008 * math.sin(3 * b + a * 4); v.append(Vector(c) + q)
    return mesh('scarf', v, [[i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k] for i in range(n - 1) for k in range(m)])
def sphere(c, r): bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=r); me = bpy.data.meshes.new('eye'); bm.to_mesh(me); bm.free(); v = co(me); put(me, np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) + np.array(c)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return me

def bundle(name, parts, pivot, extra=()):
    """parts: [(mesh, slot)] -> one mesh whose material slots are the slot names."""
    slots = []; bm = bmesh.new()
    for me, s in parts:
        if s not in slots: slots.append(s)
        n0 = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]: f.material_index = slots.index(s); f.smooth = True
    out = bpy.data.meshes.new(name); bm.to_mesh(out); bm.free(); v = co(out); a = out.attributes.new('zh', 'FLOAT', 'POINT'); a.data.foreach_set('value', v[:, 2].astype(np.float32)); put(out, v - np.array(pivot))
    for s in slots: out.materials.append(bpy.data.materials.get(s) or bpy.data.materials.new(s))
    out['pivot'] = [float(x) for x in pivot]; return out

IDLE = {'upperarm01.L': (.20, .04, -1), 'upperarm02.L': (.18, .03, -1), 'lowerarm01.L': (.06, -.26, -1), 'lowerarm02.L': (.04, -.30, -1), 'wrist.L': (0, -.32, -1)}
POCK = {'upperarm01.L': (.34, .16, -1), 'upperarm02.L': (.32, .14, -1), 'lowerarm01.L': (-.24, -.55, -.80), 'lowerarm02.L': (-.26, -.55, -.80), 'wrist.L': (-.3, -.5, -.8)}
BOWL = {'upperarm01.L': (.20, -.10, -1), 'upperarm02.L': (.18, -.12, -1), 'lowerarm01.L': (-.36, -1, .06), 'lowerarm02.L': (-.40, -1, .08), 'wrist.L': (-.30, -1, .22)}
LEGS = {'upperleg01.L': (.030, -.02, -1), 'upperleg02.L': (.030, -.02, -1), 'lowerleg01.L': (.012, .05, -1), 'lowerleg02.L': (.012, .05, -1)}
def mirror(p): return {**p, **{k.replace('.L', '.R'): (-v[0], v[1], v[2]) for k, v in p.items()}}
E, A_ = 'caucasian', 'averagemuscle-averageweight'
def mk(e, g_, a, k=1): return {f'{e}-{g_}-{a}': k, f'universal-{g_}-{a}-{A_}': k}
PEOPLE = {'child': dict(mix={'caucasian-female-child': .42, 'caucasian-female-baby': .58, f'universal-female-child-{A_}': .42}, pose=BOWL, child=True, hood=True, bowl=True, coat=.50, scarf='Scarf a'),
          'a': dict(mix=mk('caucasian', 'male', 'old'), pose=POCK, hat='beanie', coat=.42, slot='Coat 0', scarf='Scarf b'), 'b': dict(mix=mk('asian', 'female', 'young'), pose=IDLE, hood=True, coat=.40, slot='Coat 1', scarf='Scarf c'), 'c': dict(mix=mk('african', 'male', 'young'), pose=IDLE, hat='beanie', coat=.52, slot='Coat 2', scarf='Scarf a'),
          'd': dict(mix=mk('caucasian', 'female', 'old'), pose=BOWL, bowl=True, hat='wrap', coat=.38, slot='Coat 3', scarf='Scarf b'), 'e': dict(mix=mk('asian', 'male', 'old'), pose=IDLE, hat='beanie', coat=.55, slot='Coat 4', scarf='Scarf c'), 'f': dict(mix=mk('african', 'female', 'young'), pose=POCK, hat='wrap', coat=.42, slot='Coat 0', scarf='Scarf a')}
def make(name):
    P = PEOPLE[name]; seed = sum(map(ord, name)); kid = P.get('child'); v, J = pose(human(P['mix']), mirror({**P['pose'], **LEGS})); B = G['body']; dz = v[sorted({i for f in B for i in f}), 2].min(); v[:, 2] -= dz; J = {a: b - np.array([0, 0, dz]) for a, b in J.items()}; piv = J['neck02']; hd = v[HEADW > .9]; top = hd[:, 2].max(); hc = np.array([0, np.median(hd[:, 1]), 0]); k = (top - piv[2]) / .30           # k: head size relative to a typical adult
    # coat: torso and sleeves pushed out, plus a skirt, fused then draped
    tv, tf, _ = sub(v, B, (HEADW < .35) & (HANDW < .5) & (LEGW + FOOTW < .75) & ((v[:, 2] > J['upperleg01.L'][2] + .13) | (ARMW + HANDW > .3))); torso = inflate(mesh('t', tv, tf), .026 if kid else .018); hip = J['upperleg01.L'][2]; hem = P['coat'] * 1.0; trunk = v[(HEADW < .35) & (ARMW + HANDW < .1) & (LEGW + FOOTW < .9) & (np.arange(len(v)) < 13380)]; w = np.abs(trunk[trunk[:, 2] < hip + .25][:, 0]).max() + .035; yc = (trunk[:, 1].min() + trunk[:, 1].max()) / 2; dp = (np.ptp(trunk[:, 1]) / 2 + .03) / w
    prof = [(.90, hip + .34), (1.0, hip + .16), (1.05, hip), (1.12, (hip + hem) / 2), (1.20, hem), (.05, hem)]; sk = lathe([(.01, hip + .34)] + prof, 72); q = co(sk); q[:, 0] *= w; q[:, 1] = q[:, 1] * w * max(.72, min(.95, dp)) + yc; put(sk, q); coat = voxel(join([torso, sk]), .013 if kid else .014, 5); cut(coat, lambda p: p.z < hem + .012)
    legs, lf, _ = sub(v, B, (LEGW + FOOTW > .3)); whole = voxel(mesh('b', v, B), .011, 2); solidbody = inflate(voxel(mesh('b', v, B), .016, 2), .016); neckz = piv[2]; coat = drape(coat, solidbody, 34, .028 if kid else .022, lambda p: p.z > neckz - .05); coat = solid(coat, .009); parts = [(coat, 'Child wool' if kid else P['slot'])]
    front = lambda z: min((p.co.y for p in coat.vertices if abs(p.co.x) < .03 and abs(p.co.z - z) < .02), default=-.1)
    for i in range(4): z = hip + .02 + i * (neckz - hip - .16) / 3.4; b = lathe([(.001, .004), (.010, .005), (.013, .002), (.013, -.004)], 20); q = co(b); put(b, np.stack([q[:, 0] + .022, -q[:, 2] + front(z) - .003, q[:, 1] + z], 1)); parts.append((b, 'Button'))
    kb = kdtree.KDTree(len(v)); [kb.insert(p, i) for i, p in enumerate(v)]; kb.balance(); tr = cut(whole.copy(), lambda p: p.z > hem + .07 or p.z < .05 or ARMW[kb.find(p)[1]] + HANDW[kb.find(p)[1]] > .3); q = co(tr); n = nrm(tr); u = q[:, 2]; fold = np.sin(u * 95 + 6 * np.sin(q[:, 0] * 30 + seed)) * np.sin(q[:, 0] * 41 + u * 20) * .0045 * np.exp(-((u - .13) / .16) ** 2 * .8); put(tr, q + n * ((.006 if kid else .026 + .014 * np.clip((u - .12) / .3, 0, 1)) + fold * (1 if kid else 2.2))[:, None]); parts.append((tr, 'Tights' if kid else 'Trousers'))
    ank = .15 if kid else .17; bv, bf, _ = sub(v, B, (v[:, 2] < ank) & (LOWLEG + FOOTW > .3)); bt = inflate(voxel(mesh('f', bv, bf), .008, 6), .013); q = co(bt); q[:, 2] = np.where(q[:, 2] < .012, 0, q[:, 2]); put(bt, q); parts.append((bt, 'Boot leather'))
    for s in (-1, 1): m = bv[:, 0] * s > 0; c = bv[m]; lo, hi = c.min(0), c.max(0); so = lathe([(.001, .0), (1, 0), (1.02, .02), (.98, .030), (.001, .030)], 48); q = co(so); a = np.arctan2(q[:, 1], q[:, 0]); r = np.hypot(q[:, 0], q[:, 1]); put(so, np.stack([(lo[0] + hi[0]) / 2 + r * np.cos(a) * ((hi[0] - lo[0]) / 2 + .008) * (1 - .12 * np.sin(a)), (lo[1] + hi[1]) / 2 + r * np.sin(a) * ((hi[1] - lo[1]) / 2 + .018), q[:, 2] - .008], 1)); parts.append((so, 'Rubber'))
    hv, hf, _ = sub(v, B, HANDW > .45)
    if kid or P.get('bowl'): mt = inflate(voxel(inflate(voxel(mesh('h', hv, hf), .005, 0), .012), .0035, 6), -.003 if kid else -.007); parts.append((mt, 'Mitten knit' if kid else 'Glove'))
    else: parts.append((mesh('h', hv, hf), 'Skin'))
    for s in (-1, 1): w0 = Vector(J['wrist.L' if s > 0 else 'wrist.R']); d = (w0 - Vector(J['lowerarm02.L' if s > 0 else 'lowerarm02.R'])).normalized(); cf = lathe([(.030, -.055), (.043, -.05), (.045, -.01), (.043, .012), (.030, .014)], 40); q = co(cf) * (.86 if kid else 1); M = d.to_track_quat('Z', 'Y').to_matrix(); put(cf, np.array([M @ Vector(x) + w0 for x in q])); parts.append((cf, 'Mitten knit' if kid else P['slot']))
    if P.get('bowl'): hands = v[HANDW > .9]; bc = (0, hands[:, 1].min() + .035, np.median(hands[:, 2]) + .022); br = .082 if kid else .088; c, r = bc, br; parts.append((lathe([(.001, -.066), (.50 * r, -.066), (.84 * r, -.040), (.97 * r, -.004), (r, .004), (1.03 * r, .006), (1.02 * r, .002), (.94 * r, -.006), (.81 * r, -.038), (.47 * r, -.061), (.001, -.061)], 96, c), 'Tin')); parts.append((lathe([(.001, -.014), (.90 * r, -.014)], 64, c), 'Soup'))
    parts.append((scarf((0, (piv[1] + hc[1]) / 2 + .012, piv[2] - (.018 if kid else .022)), (.064 if kid else .068) * (1.06 if kid else 1), seed), P['scarf'])); body = bundle(f'{name} body', parts, (0, 0, 0)); body['bowl'] = [float(x) for x in c] if P.get('bowl') else [0, 0, 0]; body['bowl_r'] = float(r) if P.get('bowl') else 0.0
    # head
    f0, ff, ids = sub(v, B, HEADW > .30); fm = mesh('head', f0, ff)
    for an, w_ in (('lips', LIPS), ('cheek', CHEEK)): a = fm.attributes.new(an, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.clip(w_[ids], 0, 1).astype(np.float32))
    parts = [(fm, 'Skin')]
    for s in ('l', 'r'): e = np.array(sorted({i for f in G[f'helper-{s}-eye'] for i in f})); c = v[e].mean(0); parts.append((sphere(c, np.ptp(v[e], axis=0).max() * .495), 'Human eye'))
    sku = voxel(mesh('s', f0, ff), .007, 5); ez = np.mean([v[sorted({i for f in G[f'helper-{s}-eye'] for i in f})].mean(0) for s in ('l', 'r')], axis=0); fy = f0[:, 1].min()
    if P.get('hood'):
        q = co(sku); hh = inflate(sku.copy(), .030 * k); q = co(hh); up = np.clip((q[:, 2] - ez[2]) / (.12 * k), 0, 1); bk = np.clip((q[:, 1] - hc[1]) / (.09 * k), 0, 1); q[:, 1] += bk * up * .030 * k; q[:, 2] += up * .012 * k + bk * up * .010; q[:, 0] *= 1 + .05 * bk; put(hh, q); hh = voxel(hh, .009, 10); q = co(hh); n = nrm(hh); put(hh, q + n * (.0045 * np.sin(q[:, 2] * 70 + 8 * np.sin(q[:, 1] * 26)) * np.sin(q[:, 0] * 34 + 1) - .006 * np.exp(-(q[:, 0] / .004) ** 2))[:, None]); cut(hh, lambda p: (p.y < ez[1] + .040 * k and ((p.x / (.070 * k)) ** 2 + ((p.z - ez[2] + .018 * k) / (.100 * k)) ** 2) < 1) or p.y < fy + .004 or p.z < piv[2] - .02)
        rim = lathe([(1 + .16 * math.cos(b), .16 * math.sin(b)) for b in [i / 12 * math.tau for i in range(13)]], 90); q = co(rim); th = np.arctan2(q[:, 1], q[:, 0]); rr = np.hypot(q[:, 0], q[:, 1]); hq = co(hh); fr = np.array([min([p[1] for p in hq[(np.abs(hq[:, 0] - math.cos(t) * .088 * k) < .016) & (np.abs(hq[:, 2] - (ez[2] - .016 * k + math.sin(t) * .116 * k)) < .016)]] or [ez[1]]) for t in np.linspace(-math.pi, math.pi, 73)]); fr = np.convolve(np.r_[fr[-9:-1], fr, fr[1:9]], np.ones(9) / 9, 'same')[8:-8]; put(rim, np.stack([rr * np.cos(th) * .086 * k, np.interp(th, np.linspace(-math.pi, math.pi, 73), fr) + .002 + q[:, 2] * .10 * k, ez[2] - .016 * k + rr * np.sin(th) * .114 * k], 1)); parts += [(solid(hh, .010), 'Child wool' if kid else P['slot']), (rim, 'Fur trim')]
    else:
        wrap = P.get('hat') == 'wrap'; hh = inflate(sku.copy(), .012 * k if not wrap else .016 * k); q = co(hh); up = np.clip((q[:, 2] - ez[2] - .03) / (.10 * k), 0, 1); q[:, 2] += up ** 2 * (.022 if not wrap else .006) * k; put(hh, q); hh = voxel(hh, .008, 8); line = ez[2] + .034 * k
        cut(hh, (lambda p: p.z < line - .055 * k * max(0, min(1, (p.y - ez[1]) / (.1 * k)))) if not wrap else (lambda p: p.y < ez[1] + .055 * k and p.z < line + .012 or p.z < piv[2])); parts.append((solid(hh, .009), 'Beanie knit' if not wrap else P['scarf']))
    for s in (-1, 1):                                                       # brows: individual hairs
        r = random.Random(seed + s); e = v[sorted({i for f in G['helper-l-eye' if s > 0 else 'helper-r-eye'] for i in f})].mean(0); kd = kdtree.KDTree(len(f0)); [kd.insert(p, i) for i, p in enumerate(f0)]; kd.balance(); vs, fs = [], []
        for i in range(260): u = r.random(); p = Vector((e[0] + s * (-.018 + .040 * u) * k, e[1] - .02, e[2] + (.0165 + .006 * math.sin(u * 2.4) + r.gauss(0, .0016)) * k)); q = kd.find(p)[0]; p.y = q.y - .0012; d = Vector((s * (.5 + u), 0, .55 - 1.1 * u)).normalized() * .0065 * k; i0 = len(vs); vs += [p + Vector((0, 0, .00022)), p - Vector((0, 0, .00022)), p + d + Vector((0, .0004, 0))]; fs.append([i0, i0 + 1, i0 + 2])
        parts.append((mesh('brow', vs, fs), 'Brow'))
    head = bundle(f'{name} head', parts, piv); bpy.data.libraries.write(f'{OUT}/person-{name}.blend', {body, head}, fake_user=True); print('PERSON', name, len(body.vertices), len(head.vertices), 'pivot', [round(float(x), 3) for x in piv], flush=True)
def open_hand():
    """The child's upturned mitten: palm up, fingers along +Y, wrist at -Y, slightly cupped."""
    v = human(PEOPLE['child']['mix']) * (1.2 / 1.7); JJ = lambda b, e: v[SK['joints'][SK['bones'][b][e]]].mean(0); w = JJ('wrist.L', 'head'); tip = JJ('finger3-3.L', 'tail'); y = JJ('finger3-1.L', 'head') - w; y /= np.linalg.norm(y); x = JJ('finger2-1.L', 'head') - JJ('finger5-1.L', 'head'); x -= y * (x @ y); x /= np.linalg.norm(x); z = np.cross(x, y); z = z if (tip - JJ('finger3-1.L', 'head')) @ z > 0 else -z
    hv, hf, ids = sub(v, G['body'], (HANDW + ARMW * (np.linalg.norm(v - w, axis=1) < .05) > .45) & (v[:, 0] * w[0] > 0)); fw = wmask(lambda b: b.startswith(('finger2', 'finger3', 'finger4', 'finger5')))[ids]; q = (hv - (w + (JJ('finger3-1.L', 'head') - w) * .72)) @ np.stack([x, y, z], 1); th = np.clip((q[:, 1] - .012) / .06, 0, 1) * .55; xc = np.average(q[:, 0], weights=fw + 1e-9); q[:, 0] = xc + (q[:, 0] - xc) * (1 - .36 * fw * np.clip((q[:, 1] + .005) / .03, 0, 1)); piv = np.array([0, .012, 0]); d = q - piv; q = np.stack([q[:, 0], piv[1] + d[:, 1] * np.cos(th) - d[:, 2] * np.sin(th), d[:, 1] * np.sin(th) + d[:, 2] * np.cos(th)], 1) * 1.0
    m = inflate(voxel(inflate(voxel(mesh('h', q, hf), .0022, 0), .0100), .0016, 10), -.0055); a = co(m); top = a[(np.abs(a[:, 0]) < .008) & (np.abs(a[:, 1]) < .008), 2].max(); a[:, 2] += .018 - top; put(m, a); wy = q[:, 1].min(); cz = float(np.median(a[a[:, 1] < wy + .02, 2]))
    def tube(prof, sq=.80): t = lathe(prof, 160); b = co(t); put(t, np.stack([b[:, 0], b[:, 2], cz + b[:, 1] * sq], 1)); return t
    y0 = wy + .016; cuff = tube([(.022, y0 + .012), (.0285, y0 + .010)] + [(.0290 + .0008 * math.sin(i * 1.9), y0 + .008 - i * .0035) for i in range(12)] + [(.026, y0 - .036)]); sleeve = tube([(.026, y0 - .012), (.036, y0 - .013), (.0385, y0 - .018)] + [(.040 + .0016 * math.sin(i * 1.3) + i * .0011, y0 - .024 - i * .012) for i in range(18)])
    me = bundle('open hand', [(m, 'Mitten knit'), (cuff, 'Mitten knit'), (sleeve, 'Child wool')], (0, 0, 0)); bpy.data.libraries.write(f'{OUT}/person-hand.blend', {me}, fake_user=True); print('HAND', len(me.vertices), np.ptp(co(me), axis=0).round(3), flush=True)
for w_ in WHO.split(','): open_hand() if w_ == 'hand' else make(w_)
