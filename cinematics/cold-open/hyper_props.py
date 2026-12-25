# Real cars and how they crush, a torn piece of the bun, planted feet, the waterfront city and the broiler beam.
# exec'd by hyper.py after hyper_people.py. Car models are CC BY (see CREDITS.md); everything else is built here.
import mathutils.bvhtree

# ---------- cars ----------
def _grime(n, c, k=.75):                                                   # road dirt, heaviest along the sills
    P = n.new('ShaderNodeTexCoord').outputs['Object']; s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); d = n.math('MULTIPLY', n.rng(n.noise(P, 2.4, 9, .72), .36, .66), n.rng(s.outputs[2], 1.25, .15, .10, k)); return n.mix(d, c, (.085, .070, .054)), d
def _tint(n, c, tint, whole):
    if tint is None: return c
    h = n.new('ShaderNodeSeparateColor', mode='HSV'); n.set(h.inputs[0], c); v = n.math('MULTIPLY', h.outputs[2], 1.55 if whole else 1.9)
    cb = n.new('ShaderNodeCombineColor'); [n.set(cb.inputs[i], n.math('MULTIPLY', v, tint[i], clamp=True)) for i in range(3)]; red = n.math('MULTIPLY', n.rng(h.outputs[1], .45, .70), n.math('GREATER_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', h.outputs[0], .5)), .43)); return n.mix(1.0 if whole else red, c, cb.outputs[0])
FINISH = {'Chrome': dict(Metallic=1.0, Roughness=.16), 'Headlights': dict(Roughness=.12, Coat_Weight=1.0), 'Plastic': dict(Roughness=.5), 'Wheel_steel': dict(Metallic=.8, Roughness=.34), 'Metal': dict(Metallic=.5, Roughness=.5), 'Rubber': dict(Roughness=.85), 'Leather': dict(Roughness=.6), 'Seats': dict(Roughness=.8), 'Wood': dict(Roughness=.5)}
def car_glass(n): f = n.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.5; t = n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.20, .23, .22, 1); g = n.new('ShaderNodeBsdfAnisotropic'); g.inputs['Roughness'].default_value = .03; g.inputs[0].default_value = (1, 1, 1, 1); m = n.new('ShaderNodeMixShader'); n.set(m.inputs[0], n.math('ADD', f.outputs[0], .05)); n.l.new(t.outputs[0], m.inputs[1]); n.l.new(g.outputs[0], m.inputs[2]); n.out(m.outputs[0])
def car_mat(k, src, tint):
    """Paint, chrome, rubber and glass rebuilt around the model's own textures."""
    nm = src.name.split('.')[0]
    if nm.lower() == 'glass': return newmat('Car window', car_glass)
    ims = [x for x in src.node_tree.nodes if x.type == 'TEX_IMAGE']; b0 = next((x for x in src.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None); body = nm in ('Body', 'Steel'); key = f'{k} {nm} {tint if body else ""}'
    def pick(sock): l = b0.inputs[sock].links if b0 else (); q = l[0].from_node if l else None; q = q if q is None or q.type == 'TEX_IMAGE' else next((i.links[0].from_node for i in q.inputs if i.links and i.links[0].from_node.type == 'TEX_IMAGE'), None); return (q.image, next((l.from_node.uv_map for l in q.inputs[0].links if l.from_node.type == 'UVMAP'), '')) if q else None
    base, orm, nor = (pick('Base Color'), pick('Roughness'), pick('Normal')) if b0 else ((ims[0].image, '') if ims else None, None, None)
    def f(n):
        tex = lambda q: n.image(q[0], n.new('ShaderNodeUVMap', uv_map=q[1]).outputs[0], 0); c = tex(base) if base else (.5, .5, .5); c = _tint(n, c, tint, k.endswith('b')) if body else c; c, d = _grime(n, c, .85 if body else .5); kw = dict(FINISH.get(nm, {})) if not b0 else {}
        if orm: s = n.new('ShaderNodeSeparateColor'); n.set(s.inputs[0], tex(orm)); kw = dict(Roughness=n.math('MULTIPLY', s.outputs[1], .85), Metallic=s.outputs[2])
        if body: kw.update(Coat_Weight=n.rng(d, 0, .5, .75, .05), Coat_Roughness=.07, **({} if orm else dict(Roughness=.38, Metallic=.15)))
        b = n.bsdf(Base_Color=c, **kw)
        if nor: q = n.new('ShaderNodeNormalMap'); q.uv_map = nor[1]; n.set(q.inputs['Color'], tex(nor)); n.l.new(q.outputs[0], b.inputs['Normal'])
        n.out(b.outputs[0])
    for im in (orm, nor):
        if im: im[0].colorspace_settings.name = 'Non-Color'
    return newmat(key, f)
CARP = {}
CARFIT = {'car_saloon_a': (4.34 / 5.48, math.pi / 2, (.08, 0, 0)), 'car_saloon_b': (4.17 / 4.38, math.pi, (-.04, 0, -.795))}     # scale, turn, origin in the source file
def car_parts(k):
    """The model joined into shell, windows and four wheels, nose along +Y, tyres on z = 0."""
    if k in CARP: return CARP[k]
    bpy.context.window.scene = CUR; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ASSETS}/{k}/model.glb'); new = [o for o in bpy.data.objects if o not in before]; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); sc, turn, org = CARFIT[k]; M = Matrix.Scale(sc, 4) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Translation(-Vector(org)); G = {}
    for o in new:
        if o.type != 'MESH' or not len(o.data.materials) or not o.data.materials[0]: continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(M @ o.matrix_world); c = coords(me); a, b = c.min(0), c.max(0); m = me.materials[0].name.split('.')[0]; wheel = k == 'car_saloon_a' and m == 'Body' and len(me.polygons) == 12712
        g = 'glass' if m.lower() == 'glass' and (b - a)[2] > .2 else f'wheel{int(a[0] + b[0] > 0)}{int(a[1] + b[1] > 0)}' if wheel else 'shell'; G.setdefault(g, []).append(me)
    out = {}
    for g, ms in G.items():
        os_ = [bpy.data.objects.new('join', m) for m in ms]; [CUR.collection.objects.link(o) for o in os_]
        with bpy.context.temp_override(scene=CUR, view_layer=CUR.view_layers[0], active_object=os_[0], object=os_[0], selected_objects=os_, selected_editable_objects=os_): bpy.ops.object.join()
        me = os_[0].data; me.name = f'{k} {g}'; me.use_fake_user = True; bpy.data.objects.remove(os_[0]); out[g] = me
    for o in new: bpy.data.objects.remove(o)
    lo = min(coords(m)[:, 2].min() for m in out.values()); [m.transform(Matrix.Translation((0, 0, -lo))) for m in out.values()]; CARP[k] = out; return out
PAINTS = {'car_saloon_a': (None, (.52, .49, .41), (.075, .125, .185), (.05, .092, .068), (.27, .28, .285), (.025, .026, .030)), 'car_saloon_b': (None, (.12, .165, .19), (.34, .10, .07), (.40, .41, .40), (.09, .12, .085), (.42, .36, .19))}
def dress(o, k, tint):
    for s in o.material_slots: src = o.data.materials[s.slot_index]; s.link = 'OBJECT'; s.material = car_mat(k, src, tint)
    return o
def car(x, y, z=0, yaw=0, tilt=(0, 0), squash=1, col=0):
    if col % 7 == 3: return covered(x, y, z, yaw, tilt, squash, col)
    k = 'car_saloon_b' if col % 2 else 'car_saloon_a'; tint = PAINTS[k][0 if col == 2 else (col * 5 // 2 + 1) % 6]; M = Matrix.LocRotScale(Vector((x, y, z)), Euler((tilt[0], tilt[1], yaw)), Vector((1, 1, squash)))
    for me in car_parts(k).values(): o = dress(obj('car', me), k, tint); o.matrix_basis = M
def fr(v, sc, H=.7, oc=4): return mathutils.noise.fractal(v * sc, H, 2.1, oc)
def crushed(loc, yaw, T, foot=(0, -.05, 1.15, 1.15), low=.44, tint=None, settle=.35, k='car_saloon_a', snap=.085):
    """A car that gives way under something: foot = (x, y, half width, half length) of the load in car space, low = height it is pressed to."""
    P = car_parts(k); src = P['shell']; bm = bmesh.new(); bm.from_mesh(src)
    for lim in (.22, .11): bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > lim], cuts=1)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); me = bpy.data.meshes.new('crushed shell'); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in src.materials]; [me.attributes.remove(a) for a in [me.attributes.get('custom_normal')] if a]; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
    co = coords(me); gx, gy = np.clip(((co[:, 0] + 1.1) / 2.2 * 14).astype(int), 0, 13), np.clip(((co[:, 1] + 2.4) / 4.8 * 30).astype(int), 0, 29); top = np.full((14, 30), .5); np.maximum.at(top, (gx, gy), co[:, 2])
    for _ in range(3): q = np.pad(top, 1, mode='edge'); top = (q[1:-1, 1:-1] * 2 + q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 6
    Zt = np.maximum(top[gx, gy], co[:, 2] + .01); fx, fy, hx, hy = foot; d = np.hypot(np.maximum(0, np.abs(co[:, 0] - fx) - hx), np.maximum(0, np.abs(co[:, 1] - fy) - hy)); u = np.clip(d / .85, 0, 1); u = u * u * (3 - 2 * u); wob = np.array([fr(Vector((a, b, 0)), 1.3) for a, b in co[:, :2]]); H = (low + .13 * wob) * (1 - u) + 1.7 * u
    s = np.clip((H - .2) / (Zt - .2), .05, 1); w = 1 - s; new = co.copy(); up = co[:, 2] > .2; new[up, 2] = .2 + (co[up, 2] - .2) * s[up]; mid = np.sin(np.pi * np.clip(co[:, 2] / Zt, 0, 1)); new[:, 0] *= 1 + .20 * w * mid; new[:, 1] = fy + (co[:, 1] - fy) * (1 + .05 * w)
    nz = np.array([[fr(Vector(p) + Vector((9 * j, 0, 3)), 2.3) * .085 + (.5 - abs(fr(Vector(p) + Vector((4, 9 * j, 0)), 5.5))) * .05 for j in range(3)] for p in co]); near = np.exp(-(d / .9) ** 2); new += nz * (np.maximum(w, .45 * near))[:, None]; new[:, 2] = np.maximum(new[:, 2] - .11 + .085 * np.maximum(0, np.abs(co[:, 1]) - 1.2) ** 1.3, .03)
    e = empty(loc, (0, 0, yaw), name='crushed car'); o = dress(obj('car', me), k, tint); o.parent = e; o.shape_key_add(name='flat'); sk = o.shape_key_add(name='crush'); sk.data.foreach_set('co', new.astype(np.float32).ravel()); q = o.modifiers.new('e', 'EDGE_SPLIT'); q.split_angle = .62
    v = lambda t: 0 if t < T else min(1, (t - T) / snap) * (1 - settle) + settle * (1 - math.exp(-max(0, t - T - .05) * 3.2)); anim_val(sk, 'value', v)
    for g, m in P.items():
        if g.startswith('wheel'):
            c = coords(m); ctr = Vector((c.min(0) + c.max(0)) / 2); sx, sy = (1 if g[5] == '1' else -1), (1 if g[6] == '1' else -1); w_ = dress(obj('car', m), k, tint); w_.parent = e; r = .30 + .10 * sy
            def pose(t, ctr=ctr, sx=sx, sy=sy, r=r): a = v(t); return {'rotation_euler': (0, sx * r * a, sx * sy * .22 * a), 'location': ctr + Vector((sx * .10 * a, sy * .03 * a, -.02 * a)) - Euler((0, sx * r * a, sx * sy * .22 * a)).to_matrix() @ ctr}
            anim(w_, pose)
        elif g == 'glass': x = dress(obj('car', m), k, tint); x.parent = e; show([x], lambda t: t < T)
    return e, v

# ---------- a torn piece of the bun ----------
def torn(n):
    """Fresh crumb: open pores at three sizes, stretched toward the tear, browning where it meets the crust."""
    P = n.new('ShaderNodeTexCoord').outputs['Object']; wn = n.new('ShaderNodeTexNoise'); n.set(wn.inputs['Vector'], P); wn.inputs['Scale'].default_value = 5; w = n.new('ShaderNodeVectorMath', operation='ADD'); n.set(w.inputs[0], P); n.set(w.inputs[1], n.scale(wn.outputs['Color'], .05)); W = w.outputs[0]
    def pores(sc, a, b): return n.rng(n.voro(W, sc, 'SMOOTH_F1').outputs['Distance'], a, b, smooth=True)
    a, b_, c_ = pores(15, .14, .36), pores(38, .16, .42), pores(92, .15, .45); h = n.math('MULTIPLY', n.math('ADD', .35, n.math('MULTIPLY', a, .65)), n.math('MULTIPLY', n.math('ADD', .3, n.math('MULTIPLY', b_, .7)), n.math('ADD', .4, n.math('MULTIPLY', c_, .6)))); hole = n.math('SUBTRACT', 1, h); fine = n.noise(P, 95, 6, .7); rim = n.attr('rim').outputs['Fac']
    c = n.mix(n.rng(hole, .30, .85), (.93, .80, .57), (.80, .57, .30)); c = n.mix(n.rng(n.noise(P, 3.1, 6, .6), .45, .70, 0, .35), c, (.80, .56, .28)); c = n.mix(n.rng(rim, .11, .0), c, (.36, .135, .032)); b = n.bsdf(Base_Color=c, Roughness=.88, Subsurface_Weight=.5, Subsurface_Scale=.05); b.inputs['Subsurface Radius'].default_value = (1, .55, .22); n.out(b.outputs[0], n.math('ADD', n.math('MULTIPLY', h, .024), n.math('MULTIPLY', fine, .004)), 1)
def bun_piece(name='bun piece', seed=5, c0=(.30, -.05, .24), tears=(((-1, -.30, .16), .40), ((.35, 1, .05), .62)), s=8, tall=.78):
    """Rays from inside the scanned bun: each stops at the crust, the cut base or a ragged tear, whichever comes first."""
    if name in bpy.data.meshes: return bpy.data.meshes[name]
    bun_mesh(1); src = bpy.data.meshes['hamburger_buns_01']; uvl = src.uv_layers.active.data; V = coords(src); V[:, 2] *= tall; F = [tuple(p.vertices) for p in src.polygons]; L = [tuple(p.loop_indices) for p in src.polygons]; bvh = mathutils.bvhtree.BVHTree.FromPolygons([Vector(v) for v in V], F); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=s, radius=1); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); D_ = coords(me); C = Vector(c0); T_ = [(Vector(n).normalized(), q) for n, q in tears]; off = Vector((seed * 3.7, seed, 0)); pos, kind, rim, uv = [], [], [], []
    for d in D_:
        d = Vector(d); hit, _, fi, far = bvh.ray_cast(C, d); far = far or 1.2; r, k = far, 0
        if d.z < -1e-3 and -C.z / d.z < r: r, k = (-C.z / d.z) * (1 + .02 * fr(d + off, 5)), 1
        for j, (nn, q) in enumerate(T_):
            a = d.dot(nn)
            if a > .05:
                p = d * (q / a); t = (q / a) * (1 + .20 * fr(p + off * (j + 1), 2.3, .8, 5) + .055 * (1 - 2 * abs(fr(p + off, 7.5, .8, 3))))
                if t < r: r, k = t, 2
        pos.append(C + d * r); kind.append(k); rim.append(far - r); u = (0, 0)
        if fi is not None and hit: li = L[fi]; tri = [Vector(V[i]) for i in F[fi][:3]]; w = mathutils.interpolate.poly_3d_calc(tri, hit); u = tuple(sum(w[j] * uvl[li[j]].uv[i] for j in range(3)) for i in (0, 1))
        uv.append(u)
    pos = np.array(pos); me.vertices.foreach_set('co', pos.astype(np.float32).ravel()); kind = np.array(kind); uv = np.array(uv); tri = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', tri); tri = tri.reshape(-1, 3); uu = uv[tri]; bad = np.ptp(uu, axis=1).max(1) > .06; uu[bad] = uu[bad][:, :1]; lay = me.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv', uu.astype(np.float32).ravel()); at = me.attributes.new('rim', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.array(rim, np.float32))
    [me.materials.append(m) for m in (newmat('Bun', bun), newmat('Torn crumb real', torn))]; me.polygons.foreach_set('material_index', (np.median(kind[tri], axis=1) > 0).astype(np.int32)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update(); return me
def crumb_lump(i):
    key = f'crumb lump {i}'
    if key not in bpy.data.meshes:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1); o = Vector((i * 5.1, 0, i)); me = bpy.data.meshes.new(key)
        for v in bm.verts: d = v.co.normalized(); v.co = d * (.66 + .24 * fr(d + o, 1.4) + .03 * fr(d + o, 4.5)) * (1 if i % 3 else .8)
        bm.to_mesh(me); bm.free(); a = me.attributes.new('rim', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.full(len(me.vertices), .06 if i % 4 == 0 else .4, np.float32)); me.materials.append(newmat('Torn crumb real', torn)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
    return bpy.data.meshes[key]
def spill(n, c, spread, size, T, speed, seed=2, up=(.3, 1.0)):
    r = random.Random(seed)
    for i in range(n): a = r.uniform(0, math.tau); s = size[0] + (size[1] - size[0]) * r.random() ** 3; p = Vector(c) + Vector((cs(a) * spread * r.random(), sn(a) * spread * r.random(), r.uniform(0, 1.6))); k = r.uniform(.25, 1); ballistic(obj('crumb lump', crumb_lump(i % 8), p, sc=s), p, (cs(a) * speed * k, sn(a) * speed * k * .7, speed * r.uniform(*up)), T + r.uniform(0, .05), [r.uniform(-6, 6) for _ in range(3)], floor=s * .35, before=False, sc=s)

# ---------- feet that stand on the ground ----------
L1, L2 = 1.48 * 4.35 * U, 1.48 * 4.05 * U                                  # thigh and shin in metres; the game model scales its whole rig by 1.48
def leg(side, fwd, lift, root, pitch=0.0):
    """Hip, knee and ankle angles that put a level sole `lift` metres above the road and `fwd` metres ahead of the hip, for a body lowered by -root."""
    lift -= .3                                                               # press the sole into the road, never above it
    d = L1 + L2 + root - lift; q = min(math.hypot(fwd, d), (L1 + L2) * .9995); phi = math.atan2(fwd, d); al = math.acos(max(-1, min(1, (L1 * L1 + q * q - L2 * L2) / (2 * L1 * q)))); kn = math.pi - math.acos(max(-1, min(1, (L1 * L1 + L2 * L2 - q * q) / (2 * L1 * L2)))); hip = -(phi + al); return {f'hip{side}': (hip, 0, 0), f'knee{side}': (kn, 0, 0), f'ankle{side}': (-(hip + kn) + pitch, 0, 0)}
def cracked_road(c, rx, ry, T, n=34, seed=3, up=(.22, .62), size=(2.0, 4.6)):
    """Road plates levered up around a footfall."""
    r = random.Random(seed)
    for i in range(n):
        a = i / n * math.tau + r.uniform(-.08, .08); k = r.uniform(.98, 1.32); s = r.uniform(*size) * (1.25 - .45 * (k - .98) / .34); x, y = c[0] + cs(a) * rx * k, c[1] + sn(a) * ry * k; ti = r.uniform(*up) * (1.35 - k * .55); ax = Vector((-sn(a), cs(a), 0)); R1 = (Matrix.Rotation(-ti, 3, ax) @ Matrix.Rotation(a + r.uniform(-.4, .4), 3, 'Z')).to_euler(); z = s * ti * .42; o = obj('plate', shard(i % 7), (x, y, -1), R1, (s, s, s * .8), CONC if r.random() < .35 else WET)
        anim(o, lambda t: (lambda u: {'location': (x, y, -s * .5 + (z + s * .5 - .12) * u)})(0 if t < T else 1 - .5 * math.exp(-(t - T) * 26)))

# ---------- the waterfront: the same city, seen from its square ----------
def district(ok, xr, yr, seed=5, tall=lambda x, y: 104, cell=(56, 54), ground=True):
    """City blocks wherever ok(x, y) allows, no higher than tall(x, y)."""
    r = random.Random(seed); y = yr[0]; bx = bpy.data.meshes
    if ground: cube(((xr[0] + xr[1]) / 2, (yr[0] + yr[1]) / 2, -.565), (xr[1] - xr[0] + 400, yr[1] - yr[0] + 260, 1), WET, name='street')
    while y < yr[1]:
        x = xr[0] + r.uniform(0, 14)
        while x < xr[1]:
            v = r.choice([q for q in VARIANTS if q[4] <= tall(x, y)] or [VARIANTS[0]]); px, py = x + r.uniform(-3, 3), y + r.uniform(-4, 4)
            if ok(px, py): obj('building', building(*v), (px, py, 0), (0, 0, r.choice((0, math.pi))))
            x += cell[0] + (12 if r.random() < .2 else 0)
        y += cell[1]

# ---------- the broiler beam ----------
def beam_core(n):
    """White-hot centre, orange skin, knots racing along it (object colour alpha is the clock)."""
    P = n.new('ShaderNodeTexCoord').outputs['Object']; oi = n.new('ShaderNodeObjectInfo'); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); cb = n.new('ShaderNodeCombineXYZ'); n.set(cb.inputs[0], n.math('MULTIPLY', s.outputs[0], .8)); n.set(cb.inputs[1], n.math('MULTIPLY', s.outputs[1], .8)); n.set(cb.inputs[2], n.math('SUBTRACT', n.math('MULTIPLY', s.outputs[2], 46), n.math('MULTIPLY', oi.outputs['Alpha'], 30))); q = n.noise(cb.outputs[0], 1.0, 5, .62, .4); lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; f = n.math('SUBTRACT', 1, lw.outputs['Facing']); hot = n.math('ADD', n.math('MULTIPLY', f, 1.15), n.math('MULTIPLY', n.math('SUBTRACT', q, .5), 1.3)); c = n.mix(n.rng(hot, .15, .75), (1.0, .20, .018), n.mix(n.rng(hot, .6, 1.05), (1.0, .58, .17), (1.0, .93, .78))); e = n.new('ShaderNodeEmission'); n.set(e.inputs[0], c); n.set(e.inputs[1], n.math('ADD', 1.3, n.math('MULTIPLY', n.math('POWER', n.rng(hot, .1, 1.15), 2.6), 15))); t = n.new('ShaderNodeBsdfTransparent'); m = n.new('ShaderNodeMixShader'); n.set(m.inputs[0], n.rng(hot, .02, .22)); n.l.new(t.outputs[0], m.inputs[1]); n.l.new(e.outputs[0], m.inputs[2]); n.out(m.outputs[0], n.math('MULTIPLY', n.math('SUBTRACT', q, .5), .55), 1, fog=False)
def beam_halo(n):
    """Glow that falls off as a bell curve across the tube, so it has no visible edge."""
    lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; f = n.math('SUBTRACT', 1, lw.outputs['Facing']); x2 = n.math('SUBTRACT', 1, n.math('MULTIPLY', f, f)); g = n.math('MAXIMUM', n.math('SUBTRACT', n.math('POWER', 2.718, n.math('MULTIPLY', x2, -6.0)), .0025), 0); P = n.new('ShaderNodeTexCoord').outputs['Object']; oi = n.new('ShaderNodeObjectInfo'); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); cb = n.new('ShaderNodeCombineXYZ'); n.set(cb.inputs[2], n.math('SUBTRACT', n.math('MULTIPLY', s.outputs[2], 22), n.math('MULTIPLY', oi.outputs['Alpha'], 20))); n.set(cb.inputs[0], s.outputs[0]); n.set(cb.inputs[1], s.outputs[1]); q = n.noise(cb.outputs[0], 1.3, 6, .65); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (1, .30, .04, 1); n.set(e.inputs[1], n.math('MULTIPLY', g, n.rng(q, .30, .72, .10, 1.1))); t = n.new('ShaderNodeBsdfTransparent'); a = n.new('ShaderNodeAddShader'); n.l.new(e.outputs[0], a.inputs[0]); n.l.new(t.outputs[0], a.inputs[1]); n.out(a.outputs[0], fog=False)
def tube_unit(nu=48, nv=520):
    if 'beam tube' not in bpy.data.meshes: tube_mesh('beam tube', np.array([(math.cos(a), math.sin(a), v / nv) for v in range(nv + 1) for a in [u / nu * math.tau for u in range(nu)]]), nu, nv + 1)
    return bpy.data.meshes['beam tube']
def beam(fn, R=3.4):
    """fn(t) -> (from, to, strength 0..1); strength 0 hides it."""
    core, halo = obj('beam', tube_unit(), m=newmat('Beam core', beam_core)), obj('beam halo', tube_unit().copy(), m=None); halo.data.materials.clear(); halo.data.materials.append(newmat('Beam halo', beam_halo)); halo.visible_shadow = core.visible_shadow = False
    for o, k in ((core, 1.0), (halo, 3.3)):
        o.rotation_mode = 'QUATERNION'
        def f(t, k=k): a, b, s = fn(t); d = Vector(b) - Vector(a); w = max(.001, R * k * s * (1 + .07 * sn(t * 71) + .05 * sn(t * 113 + 1))); return {'location': a, 'rotation_quaternion': d.to_track_quat('Z', 'Y'), 'scale': (w, w, max(.01, d.length)), 'color': (1, 1, 1, t)}
        anim(o, f); show([o], lambda t: fn(t)[2] > .004)
    return core
def ember_cut(n): oi = n.new('ShaderNodeObjectInfo'); P = world_pos(n); q = n.noise(P, .35, 7, .7); h = n.math('MULTIPLY', oi.outputs['Alpha'], n.rng(q, .30, .62)); e = n.new('ShaderNodeEmission'); n.set(e.inputs[0], n.mix(n.rng(h, .1, .8), (.8, .05, .004), (1, .62, .2))); n.set(e.inputs[1], n.math('MULTIPLY', n.math('POWER', h, 1.6), 34)); n.out(e.outputs[0], fog=False)
def cut_tower(v, loc, zc, slope, T, turn=0.0, away=(1, 0)):
    """A tower the beam goes through: the top slides off along a molten cut and comes down."""
    src = building(*v); Rz = Matrix.Rotation(turn, 3, 'Z'); wa = away; away = tuple(Rz.transposed() @ Vector((wa[0], wa[1], 0)))[:2]; nrm = Vector((slope * away[0], slope * away[1], 1)).normalized(); w, d = v[2], v[3]; crot = (Rz @ Vector((0, 0, 1)).rotation_difference(nrm).to_matrix()).to_euler()
    for up in (0, 1):
        key = f'{src.name} {zc:.0f} {slope:.2f} {away[0]:.2f} {up}'
        if key not in bpy.data.meshes: bm = bmesh.new(); bm.from_mesh(src); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, zc), plane_no=nrm, clear_outer=not up, clear_inner=bool(up)); me = bpy.data.meshes.new(key); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in src.materials] if not len(me.materials) else None
        o = obj('tower', bpy.data.meshes[key], loc, (0, 0, turn)); q = cube((loc[0], loc[1], loc[2] + zc + (.35 if up else -.35)), (w * 1.004, d * 1.004, .8), newmat('Molten cut', ember_cut), crot, 'cut'); anim(q, lambda t: {'color': (1, 1, 1, 0 if t < T else math.exp(-(t - T) * .55))}); show([q], lambda t: t >= T)
        if up:
            e = empty((loc[0], loc[1], loc[2] + zc), name='top'); [(setattr(x, 'parent', e), setattr(x, 'matrix_basis', Matrix.Translation(-e.location) @ x.matrix_basis)) for x in (o,)]; q.parent = e; q.animation_data_clear(); q.location = (0, 0, .35); anim(q, lambda t: {'color': (1, 1, 1, 0 if t < T else math.exp(-(t - T) * .55))}); show([q], lambda t: t >= T); a = Vector((wa[0], wa[1], 0)).normalized(); ax = Vector((-a.y, a.x, 0))
            def fall(t): u = max(0, t - T - .12); s = 1.9 * u * u; return {'location': Vector((loc[0], loc[1], loc[2] + zc)) + a * s * 1.1 - Vector((0, 0, s * (slope * 1.1 + .45) + .9 * max(0, u - .8) ** 2 * 2)), 'rotation_euler': Matrix.Rotation(min(1.2, .055 * u * u + .03 * u ** 3), 3, ax).to_euler()}
            anim(e, fall)
def fireball(c, R, T, climb, seed, heat=.55, fire=6.5, kind='fire', quick=5.0):
    """One rolling cloud that bursts out fast, then climbs and cools to smoke."""
    c = Vector(c); R = Vector(R); col, dens = CLOUD[kind]; M = cloud_mat(f'ball {seed} {len(bpy.data.materials)}', col, dens * (5 / (max(R) * .34)) ** .8 * 1.5, True, max(R) * .36, fire if kind == 'fire' else 0); o = obj('cloud', prim('ico', s=4), c, (0, 0, 0), R, M)
    def f(t): u = max(0, t - T); k = .10 + .72 * (1 - math.exp(-u * quick)) + .30 * (1 - math.exp(-u * .8)); return {'color': (0 if t < T else 1, math.exp(-u * heat), 1, seed * 3 + u * 11), 'scale': [max(.01, x * k) for x in R], 'location': c + Vector((0, 0, climb * (1 - math.exp(-u * 1.25))))}
    anim(o, f); show([o], lambda t: t >= T); return o
def explosion(P, T, size, seed, wind=0):
    """Base flash, body and rising head overlap so they read as a single blast."""
    r = random.Random(seed); P = Vector(P); g = lambda a, b: r.uniform(a, b) * size; fireball(P + Vector((0, 0, size * .16)), (size * .66, size * .58, size * .36), T, size * .10, seed)
    fireball(P + Vector((g(-.10, .10), 0, size * .32)), (g(.42, .54), size * .44, g(.46, .62)), T + .03, g(.22, .34), seed + 1); fireball(P + Vector((g(-.26, .26), g(-.1, .1), size * .46)), (g(.30, .42), size * .36, g(.34, .52)), T + r.uniform(.05, .2), g(.34, .62), seed + 2, .75)
    for k in range(3): fireball(P + Vector((g(-.42, .42), g(-.2, .1), g(.12, .42))), (g(.18, .30), size * .24, g(.20, .36)), T + r.uniform(.02, .28), g(.10, .48), seed + 4 + k, r.uniform(.8, 1.5))
    fireball(P + Vector((0, 0, size * .05)), (size * 1.25, size * 1.05, size * .13), T + .05, 0, seed + 3, kind='dust', quick=3.2)
