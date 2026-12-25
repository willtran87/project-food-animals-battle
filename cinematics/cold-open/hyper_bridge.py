# The bridge giving way (s07), and what is left of it in every later shot. Loaded after hyper_stage.py; the fall itself is worked out in bridge_sim.py and kept in <rigDir>.
import importlib.util
_spec = importlib.util.spec_from_file_location('bridge_sim', os.path.join(HERE, 'bridge_sim.py')); bridge_sim = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(bridge_sim)
FALL = 7.0                                                                   # seconds of film
FALLKEY = 'a3'                                                               # change when the pose or the simulation changes
def wade(t, T=1.0):
    """The titan's pose and place while it goes through: a heavy walk that leans into the deck, then a roar."""
    p, d, z = walk(t, ph=.15); push = ramp(t, T - .35, T + .5); free = ramp(t, 3.0, 4.2); roar_ = ramp(t, 4.3, 5.2) * (1 - .5 * ramp(t, 6.3, 7.2)); k = push * (1 - .7 * free)
    more = {'torso': (.20 * k - .16 * roar_, .05 * sn(t * 2.2) * push, 0), 'neck1': (.12 * k - .18 * roar_, 0, 0), 'head': (.16 * k - .34 * roar_, .03 * sn(t * 31) * roar_, 0), 'jaw': (.08 + .16 * push * (1 - free) + .44 * roar_, 0, 0), 'armL': (-.95 * k - .25 * roar_, 0, .30 * k + .25 * roar_), 'armR': (-.80 * k - .25 * roar_, 0, -.30 * k - .25 * roar_)}
    return {**p, **{k_: tuple(a + b for a, b in zip(p.get(k_, (0, 0, 0)), v)) for k_, v in more.items()}, 'loc': (0, 1424 + walk(T, ph=.15)[1] - d, -27 + z), 'yaw': 0}
def body_maps(g, fn, seconds, grid=(-63.0, 1.5, -6.0, 1.5), nx=85, nz=86):
    """The front and back of the posed body, as y over (x, z), for every picture."""
    x0, dx, z0, dz = grid; F, B = [], []; parts = [o for o in CUR.collection.objects if o.type == 'MESH' and o.name.startswith('tortoise')]; mods = [(m, m.show_viewport) for o in parts for m in o.modifiers if m.type == 'SUBSURF']; [setattr(m, 'show_viewport', False) for m, _ in mods]
    for f in range(int(seconds * 24) + 1):
        g.set({k: v for k, v in fn(f / 24).items() if k not in ('loc', 'yaw')}); q = fn(f / 24); g.root.location = q['loc']; g.root.rotation_euler = (0, 0, q['yaw']); bpy.context.window.scene = CUR; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); fr, bk = np.full((nx, nz), 1e6), np.full((nx, nz), -1e6)
        for o in parts:
            e = o.evaluated_get(dg); me = e.to_mesh(); c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); c = c.reshape(-1, 3) @ np.array(e.matrix_world.to_3x3()).T + np.array(e.matrix_world.translation); e.to_mesh_clear(); i, k = np.round((c[:, 0] - x0) / dx).astype(int), np.round((c[:, 2] - z0) / dz).astype(int); ok = (i >= 0) & (i < nx) & (k >= 0) & (k < nz); np.minimum.at(fr, (i[ok], k[ok]), c[ok, 1]); np.maximum.at(bk, (i[ok], k[ok]), c[ok, 1])
        F.append(fr); B.append(bk)
    return np.array(F, np.float32), np.array(B, np.float32), np.array(grid)

# ---------- geometry from the simulation ----------
def on_rest(build):
    """A material that sticks to the undamaged position of each point instead of its place in the world."""
    def f(n):
        keep = globals()['world_pos']; globals()['world_pos'] = lambda q: q.new('ShaderNodeAttribute', attribute_name='rest').outputs['Vector']
        try: build(n)
        finally: globals()['world_pos'] = keep
    return f
def fall_data():
    """The simulation, worked out once per pose and kept next to the rigs."""
    path = os.path.join(TDIR, f'bridge-fall.{FALLKEY}.npz')
    if not os.path.exists(path):
        keep = CUR; tmp = bpy.data.scenes.new('bridge body'); globals()['CUR'] = tmp; tmp.world = keep.world; g = Titan('tortoise', (0, 1440, -27), 0); F, B, G_ = body_maps(g, wade, FALL); globals()['CUR'] = keep; bpy.context.window.scene = keep; bpy.data.scenes.remove(tmp)
        S_ = bridge_sim.simulate(F, B, G_, seconds=FALL, log=lambda *a: print(*a, flush=True)); half = path + f'.{os.getpid()}.npz'; np.savez(half, **{k: S_[k] for k in ('chunk', 'seg', 'L', 'kind', 'X', 'alive', 'R', 'C', 'events', 'q0', 'snaps')}, rest=S_['X'][0]); os.replace(half, path)
    z = np.load(path); return {k: z[k] for k in z.files}
def slab_piece(k, q, at):
    """One piece of deck: cast top and soffit, torn edges that match its neighbour's, floor beams, and at the kerb a stretch of railing."""
    key = f'deck piece {k}'
    if key in bpy.data.meshes: return bpy.data.meshes[key]
    bm = bmesh.new(); v = [bm.verts.new(tuple(p)) for p in q]; bm.faces.new((v[3], v[2], v[1], v[0])); bm.faces.new((v[4], v[5], v[6], v[7])); [bm.faces.new((v[a], v[b], v[b + 4], v[a + 4])) for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]; bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True); bm.normal_update()
    K = [Vector(p[:2]) for p in q[:4].tolist()]; out = lambda y: abs(y - 1400) > 9.9
    for x in bm.verts:
        p = x.co + Vector(at); top = abs(abs(x.co.z) - .6) < .02; s = min(abs((b - a).normalized().cross(x.co.to_2d() - a)) for a, b in zip(K, K[1:] + K[:1]))
        if s < .08 and not out(p.y): n = mathutils.noise.noise_vector(p * .55) * .55 + mathutils.noise.noise_vector(p * 1.9) * .22; x.co.x += n.x; x.co.y += n.y; x.co.z += 0 if top else n.z * .10
    for f in bm.faces: c = f.calc_center_median(); f.material_index = 0 if c.z > .58 and abs(f.normal.z) > .7 else 1
    def box(c, s, m): b = bmesh.ops.create_cube(bm, size=1)['verts']; [setattr(u, 'co', Vector(c) + Vector([a * d for a, d in zip(u.co, s)])) for u in b]; [setattr(f, 'material_index', m) for f in {f for u in b for f in u.link_faces}]
    r = random.Random(k); L = q[:, 0].max() - q[:, 0].min(); W_ = q[:, 1].max() - q[:, 1].min(); mx = (q[:, 0].max() + q[:, 0].min()) / 2; my = (q[:, 1].max() + q[:, 1].min()) / 2
    [box((mx, my + d * W_, -.98), (L * .96, .28, .75), 2) for d in (-.3, .3)]; box((mx + r.uniform(-.2, .2) * L, my, -1.15), (.32, W_ * .97, 1.0), 2)
    for s in (-1, 1):
        e = 1400 + s * 10 - at[1]
        if min(abs(e - q[:, 1].min()), abs(e - q[:, 1].max())) < .1:
            a = r.uniform(-.10, .10); [box((mx, e, .6 + z), (L * .985, .12, .10), 2) for z in (1.1 + a * .3, 1.45, 1.8 + a)]; [box((q[:, 0].min() + .3 + i * 1.5, e, 1.55), (.09, .09, 1.9), 2) for i in range(max(1, int(L / 1.5)))]; box((mx, e - s * 2.3, .75), (L * .98, .5, .32), 1)
    for x in (q[:, 0].min(), q[:, 0].max()):                                 # torn reinforcement, buried in the neighbour until it goes
        for i in range(9): y = r.uniform(q[:, 1].min() + .3, q[:, 1].max() - .3); l = r.uniform(.7, 2.0); box((x + (l / 2 - .3) * (1 if x > mx else -1), y, r.uniform(-.4, .4)), (l, .05, .05), 2)
    me = bpy.data.meshes.new(key); bm.to_mesh(me); bm.free(); a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); a.data.foreach_set('vector', (c.reshape(-1, 3) + np.array(at, np.float32)).ravel())
    [me.materials.append(m) for m in (newmat('Deck piece road', on_rest(deck_top)), newmat('Deck piece concrete', on_rest(concrete('concrete_wall_008', (.80, .78, .75), 3.2))), newmat('Deck piece steel', on_rest(steel)))]; return me
def pose_quats(R):
    """Rotation matrices (f, 3, 3) to quaternions that never jump sign."""
    out = []
    for m in R: q = Matrix(m.tolist()).to_quaternion(); q = -q if out and q.dot(out[-1]) < 0 else q; out.append(q)
    return out
def steel_verts(Z, f):
    """Every bar, hanger and cable at picture f, as rings of points."""
    X, seg, al, kind = Z['X'][f], Z['seg'], Z['alive'][f], Z['kind']; a, b = X[seg[:, 0]].copy(), X[seg[:, 1]].copy(); rad = np.array([.22, .40, .075, .62])[kind]
    if not al.all():                                                         # a torn half keeps hanging from its good end
        t0 = Z['torn']; w = np.clip((f - t0[~al]) / 24 * 1.6, 0, 1)[:, None]; d = Z['dir'][~al] * (1 - w) + np.array([0, 0, -1.0]) * w; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; b[~al] = a[~al] + d * (Z['L'][~al] * (kind[~al] < 3))[:, None]
    n = len(seg); K = 5; u = np.linspace(0, 1, K)[None, :, None]; line = a[:, None] * (1 - u) + b[:, None] * u; c = np.where(kind == 3)[0]
    if len(c):                                                               # main cables bend smoothly from clamp to clamp
        nx = {int(seg[i, 0]): i for i in c if al[i]}; pv = {int(seg[i, 1]): i for i in c if al[i]}; P0 = np.array([X[seg[pv[int(seg[i, 0])], 0]] if int(seg[i, 0]) in pv else 2 * a[i] - b[i] for i in c]); P3 = np.array([X[seg[nx[int(seg[i, 1])], 1]] if int(seg[i, 1]) in nx else 2 * b[i] - a[i] for i in c]); P1, P2 = a[c], b[c]; q = u; line[c] = .5 * (2 * P1[:, None] + (P2 - P0)[:, None] * q + (2 * P0 - 5 * P1 + 4 * P2 - P3)[:, None] * q ** 2 + (3 * P1 - P0 - 3 * P2 + P3)[:, None] * q ** 3)
    t = np.gradient(line, axis=1); t /= np.linalg.norm(t, axis=2, keepdims=True) + 1e-9; ref = np.where(np.abs(t[..., 1:2]) < .9, np.array([0, 1.0, 0]), np.array([1.0, 0, 0])); e1 = np.cross(t, ref); e1 /= np.linalg.norm(e1, axis=2, keepdims=True) + 1e-9; e2 = np.cross(t, e1); A = np.arange(8) / 8 * math.tau
    ring = line[:, :, None] + rad[:, None, None, None] * (e1[:, :, None] * np.cos(A)[None, None, :, None] + e2[:, :, None] * np.sin(A)[None, None, :, None]); return ring.reshape(-1, 3).astype(np.float32)
def fallen(Z, f=None):
    """The loose span: moving with the film (f is None), or standing still as it was left at picture f."""
    al = Z['alive']; nf = len(al); Z['torn'] = np.where(al.all(0), 1e9, (~al).argmax(0)).astype(float); k = np.clip(Z['torn'], 1, nf - 1).astype(int) - 1; i = np.arange(len(Z['seg'])); d = Z['X'][k, Z['seg'][:, 1]] - Z['X'][k, Z['seg'][:, 0]]; Z['dir'] = d / (np.linalg.norm(d, axis=1)[:, None] + 1e-9); R, C, at = Z['R'], Z['C'], Z['C'][0]; pieces = []
    for c in range(len(at)):
        if f is not None and C[f, c, 2] < -4: continue
        o = obj('deck piece', slab_piece(c, Z['q0'][c], tuple(at[c]))); o.rotation_mode = 'QUATERNION'; pieces.append(o)
        if f is not None: o.location = C[f, c].tolist(); o.rotation_quaternion = Matrix(R[f, c].tolist()).to_quaternion(); continue
        Q = pose_quats(R[:, c]); under = next((q for q in range(nf) if C[q, c, 2] < -9), nf); stay = np.abs(C[:, c] - C[0, c]).max() < .02
        if stay: o.location = C[0, c].tolist(); continue
        anim(o, lambda t: (lambda q: {'location': C[min(q, nf - 1), c].tolist(), 'rotation_quaternion': Q[min(q, nf - 1)], 'scale': (1, 1, 1) if q < under else (.001,) * 3})(round(t * 24)))
    V = steel_verts(Z, 0 if f is None else f); n = len(Z['seg']); F = [(b + j * 8 + q, b + j * 8 + (q + 1) % 8, b + j * 8 + 8 + (q + 1) % 8, b + j * 8 + 8 + q) for b in range(0, n * 40, 40) for j in range(4) for q in range(8)]; me = bpy.data.meshes.new('loose steel'); me.from_pydata(V.tolist(), [], F); me.polygons.foreach_set('use_smooth', [True] * len(F)); a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', steel_verts(Z, 0).ravel()); o = obj('loose steel', me, m=newmat('Deck piece steel', on_rest(steel)))
    if f is None:
        import struct
        path = os.path.join(TDIR, f'bridge-steel.{FALLKEY}.pc2')
        if not os.path.exists(path):
            with open(path + f'.{os.getpid()}', 'wb') as h: h.write(b'POINTCACHE2\0' + struct.pack('<iiffi', 1, len(V), 1.0, 1.0, nf)); [h.write(steel_verts(Z, q).tobytes()) for q in range(nf)]
            os.replace(path + f'.{os.getpid()}', path)
        q = o.modifiers.new('fall', 'MESH_CACHE'); q.cache_format = 'PC2'; q.filepath = path; q.frame_start = 1
    return pieces
def bridge_ends():
    """Towers, side spans and approach: everything the fall does not touch."""
    was = set(CUR.collection.objects); bridge(); CUR.view_layers[0].update(); E_ = bridge_sim.SPAN
    for o in [o for o in CUR.collection.objects if o not in was]:
        if o.name.startswith('bridge steel'):
            c = coords(o.data).reshape(-1, 20, 3); ok = np.abs(c[:, :, 0].mean(1)) > 224.5; me = bpy.data.meshes.new('bridge steel ends'); k = int(ok.sum()); me.from_pydata(c[ok].reshape(-1, 3).tolist(), [], [(b + q, b + (q + 1) % 10, b + 10 + (q + 1) % 10, b + 10 + q) for b in range(0, k * 20, 20) for q in range(10)]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); obj('bridge steel ends', me, m=STEEL); bpy.data.objects.remove(o, do_unlink=True)
        elif o.dimensions.x > 100: clip(o, -1e4, -E_); clip(o, E_, 1e4); bpy.data.objects.remove(o, do_unlink=True)
        elif abs(o.location.x) < 224: bpy.data.objects.remove(o, do_unlink=True)
def bridge_after(): bridge_ends(); fallen(fall_data(), -1)

# ---------- the shot ----------
def gather(E_, dt, dr, most):
    """Group nearby events: (time, position, how many)."""
    out = []
    for t, x, y, z in sorted(E_.tolist()):
        g = next((g for g in out if t - g[0] < dt and math.dist(g[1], (x, y, z)) < dr), None)
        if g: g[2] += 1
        else: out.append([t, (x, y, z), 1])
    return sorted(sorted(out, key=lambda g: -g[2])[:most])
@shot(7)
def s07():  # it does not go round: the bridge bows against it, tears, and comes down from the middle outwards
    base('s07', DAWN, (.0011, 46, .10), (.16, .13, .18), (.80, .42, .20), city=False, exposure=.05); CUR['march'] = True; r = random.Random(2); Z = fall_data(); ev = Z['events']; kind = lambda k: ev[ev[:, 4] == k][:, :4]; g = Titan('tortoise', (0, 1440, -27), 0, collar=BLUEC); g.play(wade); bridge_ends(); P = fallen(Z)
    yb = lambda t: wade(t)['loc'][1]; nf = len(Z['C']); C, R = Z['C'], Z['R']; top = [c for c in range(len(P)) if abs(C[0, c, 1] - 1400) > 3]
    for i, x in enumerate((-172, -121, -96, -61, -38, -17, 13, 33, 58, 84, 118, 151, 190)):       # morning traffic, stopped
        c = min(top, key=lambda c: abs(C[0, c, 0] - x) + (5 if (C[0, c, 1] > 1400) == bool(i % 2) else 0)); p0 = Vector(C[0, c]) + Vector((0, 0, .62)); up = lambda q: R[q, c, 2, 2]; rel = next((q for q in range(nf) if up(q) < .90 or C[q, c, 2] < 41), nf); w = 1.57 + r.uniform(-.12, .12) + (math.pi if i % 2 else 0)
        with grab(tuple(p0)) as e: car(p0.x, p0.y, p0.z, yaw=w, col=i * 3 + 1)
        e.rotation_mode = 'QUATERNION'; ride = lambda q: Vector((R[q, c] @ np.array([0, 0, .62]) + C[q, c]).tolist()); q1 = min(rel, nf - 1); pr = ride(q1); vr = (pr - ride(max(0, q1 - 3))) * 8; Q = pose_quats(R[:, c]); spin = Vector((r.uniform(-1, 1), r.uniform(-.5, .5), r.uniform(-.3, .3)))
        def go(t):
            q = min(round(t * 24), nf - 1)
            if q <= rel: return {'location': ride(q), 'rotation_quaternion': Q[q], 'scale': (1, 1, 1)}
            u = (q - rel) / 24; z = pr.z + vr.z * u - 4.905 * u * u; return {'location': (pr.x + vr.x * u, pr.y + vr.y * u, z), 'rotation_quaternion': Quaternion(spin.normalized(), spin.length * u) @ Q[q1], 'scale': (1, 1, 1) if z > -6 else (.001,) * 3}
        anim(e, go)
    falls = gather(kind(3), .5, 26, 11); sea((-10, 1420), 750, [(lambda t: (0, yb(t) - 8, -2.5), lambda t: 62)] + [((lambda t, p=p: (p[0], p[1], -2.5)), (lambda t, a=a, n=n: .01 + (22 + 3 * min(n, 10)) * ramp(t, a, a + 1.4))) for a, p, n in falls])
    for i, (a, p, n) in enumerate(falls): k = min(1, .45 + n * .08); spray(int(18 + 22 * k), lambda q: (p[0] + q.gauss(0, 7), p[1] + q.gauss(0, 5), -2), a - .02, a + .30, lambda q: (q.gauss(0, 5), q.gauss(-1, 5), q.uniform(9, 14 + 14 * k)), seed=20 + i); steam(6, (p[0], p[1], 4), (9 * k, 6 * k, 6 * k), (4, 8), STEAM, 40 + i, burst=a, clear=4)
    spray(46, lambda q: (q.uniform(-30, 30), yb(0) - 26 + q.gauss(0, 5), -2), 0, 6.6, lambda q: (q.gauss(0, 3), -q.uniform(2, 8), q.uniform(3, 9)), seed=9); spray(90, lambda q: (q.uniform(-26, 26), yb(0) - 34 + q.uniform(-6, 8), q.uniform(20, 78)), 0, 5, lambda q: (0, -6, 0), seed=10, r0=(.05, .16))
    tears = kind(0); chips = tears[tears[:, 3] > 5]
    for i in range(260): t, x, y, z = chips[r.randrange(len(chips))]; p = Vector((x + r.gauss(0, 1.2), y + r.gauss(0, 1.5), z)); s = .10 + .75 * r.random() ** 4; ballistic(obj('chip', prim('chunk', seed=i), p, sc=s, m=CONC if i % 3 else None), p, (r.gauss(0, 3), -r.uniform(1, 9), r.uniform(-2, 6)), t + r.uniform(0, .12), [r.uniform(-5, 5) for _ in range(3)], floor=-4, before=False, sc=s)
    for i, (a, p, n) in enumerate(gather(chips, .45, 24, 12)): steam(5, (p[0], p[1] - 3, p[2]), (3.2 + .5 * n, 2.6, 2.0), (2, 4), STEAM if i % 2 else DUST, 70 + i, burst=a - .03, clear=2.2)
    for i, (t, x, y, z) in enumerate(kind(1).tolist() * 3): p = Vector((x, y, z)); o = ball(p, .10, HOT, 'spark', 1); ballistic(o, p, (r.gauss(0, 7), -r.uniform(1, 9), r.uniform(-2, 9)), t + r.uniform(0, .08), (0, 0, 0), floor=-3, before=False, sc=r.uniform(.05, .13)) if z > 8 else bpy.data.objects.remove(o)
    snaps = Z['snaps'].tolist(); sun(4.2); light('AREA', (-150, 1180, 150), 1.1e6, (.80, .84, 1), (0, 1420, 70), 80); cam((-64, 1192, 10), (4, 1400, 60), 24.5, roll=-.015, to=((-66, 1176, 10), (-2, 1392, 66), 21.5), shake=lambda t: .7 * hits(1.0, *snaps, size=1, decay=1.8)(t) + sum(hits(a, size=.06 * min(n, 9), decay=2)(t) for a, _, n in falls))
S = {k: S[k] for k in sorted(S)}
