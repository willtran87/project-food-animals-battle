# Dressed people: loads the meshes made by build-people.py and gives them cloth, skin and leather. Same person() contract as blockout.py.
def cloth(tint, slug='caban', size=.16, knit=0, sheen=.5, h=.0016):
    def f(n):
        P = n.new('ShaderNodeTexCoord').outputs['Object']; c, r, d = scan(n, slug, P, size); g = n.lum(c); g = n.rng(g, .05, .45, .45, 1.35); q = n.noise(P, 9, 8, .7); c = n.mix(n.rng(q, .3, .7), tuple(x * .72 for x in tint), tuple(min(1, x * 1.2) for x in tint)); cm = n.new('ShaderNodeCombineColor'); [n.set(cm.inputs[i], g) for i in range(3)]; c = n.mix(1, c, cm.outputs[0], 'MULTIPLY')
        s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); c = n.mix(n.math('MULTIPLY', n.rng(n.attr('zh').outputs['Fac'], .62, .05), n.rng(n.noise(P, 14, 7, .7), .40, .62)), c, (.10, .082, .062)); H = n.math('MULTIPLY', d, 1.0)
        if knit: a = n.math('ARCTAN2', s.outputs[1], s.outputs[0]); rib = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', a, knit))); row = n.math('ABSOLUTE', n.math('SINE', n.math('ADD', n.math('MULTIPLY', s.outputs[2], 980), n.math('MULTIPLY', rib, 1.4)))); H = n.math('ADD', n.math('MULTIPLY', rib, 1.4), n.math('MULTIPLY', row, .5)); c = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, rib), .55), c, tuple(x * .25 for x in tint))
        b = n.bsdf(Base_Color=c, Roughness=.92, Sheen_Weight=sheen, Sheen_Roughness=.45, Specular_IOR_Level=.2); b.inputs['Sheen Tint'].default_value = (*[min(1, x * 1.6 + .12) for x in tint], 1); n.out(b.outputs[0], H, h, bump=True)
    return f
def skin_(n):
    P = n.new('ShaderNodeTexCoord').outputs['Object']; q = n.noise(P, 26, 8, .65); lip, ck = n.attr('lips').outputs['Fac'], n.attr('cheek').outputs['Fac']; rnd = n.new('ShaderNodeObjectInfo').outputs['Random']; tone = n.mix(rnd, (.62, .37, .26), (.24, .115, .068)); c = n.mix(n.rng(q, .3, .7), n.mix(1, tone, (.84, .72, .68), 'MULTIPLY'), tone); c = n.mix(n.math('MULTIPLY', ck, .30), c, (.55, .13, .09)); c = n.mix(n.rng(lip, .55, .95, 0, .5), c, (.42, .10, .085)); c = n.mix(n.rng(n.noise(P, 130, 4, .6), .62, .74, 0, .28), c, (.20, .07, .04))
    b = n.bsdf(Base_Color=c, Roughness=n.rng(n.noise(P, 60, 5), .3, .7, .36, .54), Subsurface_Weight=.35, Subsurface_Scale=.006, Specular_IOR_Level=.45, Coat_Weight=.08); b.inputs['Subsurface Radius'].default_value = (1, .35, .18); pore = n.math('ADD', n.math('MULTIPLY', n.rng(n.voro(P, 620, 'F1').outputs['Distance'], 0, .5), .4), n.noise(P, 210, 6, .7)); n.out(b.outputs[0], pore, .0011, bump=True)
def heye(n):
    N = n.new('ShaderNodeVectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='OBJECT'); n.set(N.inputs[0], n.new('ShaderNodeNewGeometry').outputs['Normal']); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], N.outputs[0]); x, y, z = s.outputs; r = n.math('SQRT', n.math('ADD', n.math('POWER', x, 2), n.math('POWER', z, 2))); a = n.math('ARCTAN2', z, x); cb = n.new('ShaderNodeCombineXYZ'); n.set(cb.inputs[0], n.math('MULTIPLY', a, 4)); n.set(cb.inputs[1], r); fib = n.noise(cb.outputs[0], 6, 6); front = n.math('LESS_THAN', y, 0); iris = n.mix(fib, (.030, .012, .005), (.17, .080, .032)); iris = n.mix(n.rng(r, .20, .17), iris, (.001, .001, .001)); c = n.mix(n.math('MULTIPLY', n.rng(r, .47, .43), front), (.62, .55, .52), iris); n.out(n.bsdf(Base_Color=c, Roughness=.25, Coat_Weight=1.0, Coat_Roughness=.01, Subsurface_Weight=.05, Subsurface_Scale=.003).outputs[0])
def leather(n): P = n.new('ShaderNodeTexCoord').outputs['Object']; c, r, d = scan(n, 'brown_leather', P, .32); c = n.mix(1, c, (.34, .30, .28), 'MULTIPLY'); c = n.mix(n.rng(n.noise(P, 12, 8, .7), .44, .66, 0, .7), c, (.13, .11, .085)); n.out(n.bsdf(Base_Color=c, Roughness=n.rng(r, 0, 1, .28, .75), Coat_Weight=.12).outputs[0], n.math('ADD', d, n.math('MULTIPLY', n.noise(P, 22, 6), .8)), .004, bump=True)
def tin_(n): P = n.new('ShaderNodeTexCoord').outputs['Object']; q = n.noise(P, 30, 9, .72); n.out(n.bsdf(Base_Color=n.mix(n.rng(q, .5, .7), (.58, .57, .55), (.20, .15, .11)), Metallic=n.rng(q, .74, .60, .1, 1), Roughness=n.rng(q, .3, .7, .20, .58)).outputs[0], n.math('ADD', n.math('MULTIPLY', n.noise(P, 20, 3), 1.0), n.math('MULTIPLY', q, .25)), .004, bump=True)
def soup(n): P = n.new('ShaderNodeTexCoord').outputs['Object']; q = n.noise(P, 34, 7, .6, 1.2); fat = n.rng(n.voro(P, 95, 'F1').outputs['Distance'], .34, .28); n.out(n.bsdf(Base_Color=n.mix(n.math('MULTIPLY', fat, .55), n.mix(q, (.17, .095, .035), (.27, .165, .065)), (.62, .36, .08)), Roughness=.05, Specular_IOR_Level=.5, Subsurface_Weight=.3, Subsurface_Scale=.004, Coat_Weight=.6, Coat_Roughness=.02).outputs[0], n.math('MULTIPLY', fat, .4), .0009, bump=True)
plain = lambda c, r, **k: (lambda n: n.out(n.bsdf(Base_Color=c, Roughness=r, **k).outputs[0]))
def fur_base(n): P = n.new('ShaderNodeTexCoord').outputs['Object']; n.out(n.bsdf(Base_Color=n.mix(n.noise(P, 60, 7), (.20, .14, .09), (.52, .42, .31)), Roughness=.9, Sheen_Weight=.8).outputs[0], n.noise(P, 190, 8, .8), .012, bump=True)
CLOTH = {'Child wool': cloth((.36, .020, .016), h=.0022, sheen=.3), 'Coat 0': cloth((.070, .078, .10)), 'Coat 1': cloth((.17, .115, .075)), 'Coat 2': cloth((.065, .085, .070)), 'Coat 3': cloth((.22, .20, .175)), 'Coat 4': cloth((.12, .055, .060)), 'Trousers': cloth((.045, .048, .058), 'caban', .10, sheen=.2), 'Tights': cloth((.055, .055, .075), knit=26, h=.0012), 'Scarf a': cloth((.36, .27, .15), 'knitted_fleece', .11, knit=52, h=.0018), 'Scarf b': cloth((.13, .155, .185), knit=52, h=.0018), 'Scarf c': cloth((.22, .085, .065), knit=52, h=.0018), 'Beanie knit': cloth((.075, .075, .09), knit=56, h=.0016), 'Mitten knit': cloth((.52, .43, .31), 'knitted_fleece', .085, h=.0042), 'Glove': cloth((.05, .05, .055), h=.0016),
         'Skin': skin_, 'Human eye': heye, 'Boot leather': leather, 'Rubber': plain((.018, .017, .016), .62), 'Button': plain((.10, .055, .028), .28, Coat_Weight=.6), 'Tin': tin_, 'Soup': soup, 'Fur trim': fur_base, 'Brow': plain((.030, .018, .012), .6)}
def person_mesh(who):
    if f'{who} body' not in bpy.data.meshes:
        with bpy.data.libraries.load(f'{TDIR}/person-{who}.blend') as (a, b): b.meshes = list(a.meshes)
        for me in b.meshes:
            for i, m in enumerate(me.materials): me.materials[i] = newmat('Wear ' + m.name.split('.')[0], CLOTH[m.name.split('.')[0]])
    return bpy.data.meshes[f'{who} body'], bpy.data.meshes[f'{who} head']
def hand_mesh():
    if 'open hand' not in bpy.data.meshes:
        with bpy.data.libraries.load(f'{TDIR}/person-hand.blend') as (a, b): b.meshes = ['open hand']
        me = b.meshes[0]
        for i, m in enumerate(me.materials): me.materials[i] = newmat('Wear ' + m.name.split('.')[0], CLOTH[m.name.split('.')[0]]) if 'Mitten' not in m.name else newmat('Mitten palm', knit(WOOL))
    return bpy.data.meshes['open hand']
def knit(tint, ang=0.0, mirror=False, w=.0050, h=.0040):
    """Stockinette: rows of little V stitches in real yarn, projected on the palm plane."""
    def f(n):
        P = n.new('ShaderNodeTexCoord').outputs['Object']; wn = n.new('ShaderNodeTexNoise'); n.set(wn.inputs['Vector'], P); wn.inputs['Scale'].default_value = 55; wp = n.new('ShaderNodeVectorMath', operation='ADD'); n.set(wp.inputs[0], P); n.set(wp.inputs[1], n.scale(wn.outputs['Color'], .0034)); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], wp.outputs[0]); x = n.math('ABSOLUTE', s.outputs[0]) if mirror else s.outputs[0]; y = s.outputs[1]
        u = n.math('DIVIDE', n.math('ADD', n.math('MULTIPLY', x, cs(ang)), n.math('MULTIPLY', y, sn(ang))), w); v = n.math('DIVIDE', n.math('SUBTRACT', n.math('MULTIPLY', y, cs(ang)), n.math('MULTIPLY', x, sn(ang))), h); fu = n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', u), .5)), 2)
        leg = n.math('SQRT', n.math('MAXIMUM', n.math('SUBTRACT', 1, n.math('POWER', n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', fu, .5)), 2), 2)), 0)); row = n.math('SINE', n.math('MULTIPLY', n.math('FRACT', n.math('ADD', v, n.math('MULTIPLY', fu, -1.0))), math.pi)); H = n.math('MULTIPLY', n.math('POWER', leg, .8), n.math('POWER', row, .6)); fib = n.noise(P, 1500, 4, .7); q = n.noise(P, 60, 6, .7)
        c = n.mix(n.rng(H, .05, .85), tuple(x_ * .22 for x_ in tint), n.mix(q, tuple(x_ * .78 for x_ in tint), tuple(min(1, x_ * 1.25) for x_ in tint))); c = n.mix(n.math('MULTIPLY', n.rng(fib, .45, .7), .35), c, tuple(min(1, x_ * 1.4) for x_ in tint)); c = n.mix(n.rng(n.noise(P, 22, 7, .7), .54, .74, 0, .55), c, (.12, .095, .065)); b = n.bsdf(Base_Color=c, Roughness=.95, Sheen_Weight=.25, Sheen_Roughness=.4, Specular_IOR_Level=.1); b.inputs['Sheen Tint'].default_value = (*[min(1, x_ * 1.5) for x_ in tint], 1); n.out(b.outputs[0], n.math('ADD', H, n.math('MULTIPLY', fib, .22)), .0022, bump=True)
    return f
def fuzz_mat(n): h = n.new('ShaderNodeHairInfo'); n.out(n.bsdf(Base_Color=n.mix(h.outputs['Random'], (.36, .26, .15), (.62, .48, .30)), Roughness=.7).outputs[0])
def fuzz(o, count, length=.0017):
    """Loose wool fibres standing off the knit."""
    o.data.materials.append(newmat('Wool fibre', fuzz_mat)); m = o.modifiers.new('fuzz', 'PARTICLE_SYSTEM'); st = m.particle_system.settings; st.type = 'HAIR'; st.count = count; st.hair_length = length; st.hair_step = 3; st.render_step = 3; st.use_advanced_hair = True; st.emit_from = 'FACE'; st.normal_factor = length * .5; st.tangent_factor = length * .3; st.factor_random = length * .6; st.child_type = 'SIMPLE'; st.rendered_child_count = 26; st.child_radius = .004; st.clump_factor = 0; st.roughness_2 = length * .9; st.roughness_2_size = .004; st.length_random = .7; st.root_radius = .00003; st.tip_radius = .00001; st.radius_scale = 1; st.material = len(o.data.materials); return o
WOOL = (.50, .36, .20)
def near_mitten(who, B, rad):
    """Just the mittens of a dressed figure, close to the bowl, as their own object for the insert shot."""
    me = person_mesh(who)[0].copy(); bm = bmesh.new(); bm.from_mesh(me); slot = [i for i, m in enumerate(me.materials) if 'Mitten' in m.name]; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in slot or (f.calc_center_median() - B).length > rad], context='FACES'); [setattr(f, 'material_index', 0) for f in bm.faces]; bm.normal_update(); nrm_ = [(v, v.normal.copy()) for v in bm.verts]; [setattr(v, 'co', v.co + q * .0012) for v, q in nrm_]; print('mitten faces', len(bm.faces)); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(newmat('Mitten close', knit(WOOL, .42, True))); return me
ADULTS = 'abcef'
def person(x, y, h=1.7, yaw=0, coat=None, look=0, hood=False, bowl=False, seed=0, z=0):
    who = 'child' if coat is RED else 'd' if bowl else ADULTS[seed % 5]; body, head = person_mesh(who); e = empty((x, y, z), (0, 0, yaw), name='person'); e.scale = (h / 1.7,) * 3; piv = Vector(head['pivot']); he = empty(piv, (-look, 0, 0), e, 'head')
    b = obj('person body', body); b.parent = e; k = 1 if who == 'child' or seed % 2 else -1; b.scale = (k, 1, 1); q = obj('person head', head); q.parent = he; q.scale = (k, 1, 1); fur_trim(q, head) if who in ('child', 'b') else None; return e, he
def fur_trim(o, me):
    """Short curved hairs around the hood opening."""
    key = me.name + ' fur'
    if key not in bpy.data.hair_curves:
        slot = [m.name for m in me.materials].index('Wear Fur trim'); r = np.random.default_rng(3); ps = [p for p in me.polygons if p.material_index == slot]; n = 9000; c = np.array([tuple(p.center) for p in ps]); nn = np.array([tuple(p.normal) for p in ps]); i = r.integers(0, len(ps), n); mid = c.mean(0); p0 = c[i] + r.normal(0, .0012, (n, 3)); out = c[i] - mid; out[:, 1] = -.03; out /= np.linalg.norm(out, axis=1)[:, None]; d = nn[i] * .8 + out * .5 + r.normal(0, .28, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; L = r.uniform(.010, .021, n)[:, None]; g = np.array([0, 0, -1.0]); pts = np.stack([p0, p0 + d * L * .4, p0 + d * L * .75 + g * L * .10, p0 + d * L + g * L * .32], 1); h = bpy.data.hair_curves.new(key); h.add_curves([4] * n); h.attributes['position'].data.foreach_set('vector', pts.astype(np.float32).ravel()); a = h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.tile([.00022, .00018, .00012, .00002], n).astype(np.float32)); h.materials.append(newmat('Fur hair', lambda q: q.out(q.bsdf(Base_Color=(.40, .31, .22), Roughness=.6, Sheen_Weight=.3).outputs[0])))
    f = link(bpy.data.objects.new('fur', bpy.data.hair_curves[key])); f.parent = o

# ---------- people who walk ----------
from mathutils import Quaternion
JOINT = {'hip': (.105, 0, .87), 'knee': (.130, -.012, .47), 'ankle': (.130, .010, .10)}      # left leg of the 1.7 m figures, metres
def soft(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def leg_rig():
    """One armature for everybody. The bones are loose (no parents): stroll() places each of them itself."""
    if 'walker' not in bpy.data.objects:
        A_ = bpy.data.armatures.new('walker'); o = bpy.data.objects.new('walker', A_); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
        for n, p in [('body', (0, 0, .95)), ('chest', (0, 0, 1.1))] + [(f'{b} {s}', (JOINT[j][0] * k, *JOINT[j][1:])) for b, j in (('thigh', 'hip'), ('shin', 'knee'), ('foot', 'ankle')) for s, k in (('L', 1), ('R', -1))]: q = A_.edit_bones.new(n); q.head = p; q.tail = (p[0], p[1], p[2] + .1)
        bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
    return bpy.data.objects['walker']
def leg_weights(b):
    """Boots turn with the foot, trousers bend at the knee, the skirt of the coat follows both thighs. Stored in the mesh, so once per figure."""
    if b.vertex_groups: return
    me = b.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); x, _, z = v.reshape(-1, 3).T; kind = np.zeros(len(x), int); names = [m.name for m in me.materials]
    for p in me.polygons:
        n = names[p.material_index]; kind[list(p.vertices)] = 1 if 'Boot' in n or 'Rubber' in n else 2 if 'Trousers' in n or 'Tights' in n else 3 if any(w in n for w in ('Skin', 'Glove', 'Mitten', 'Tin', 'Soup')) else 0
    W = {n: np.zeros(len(x)) for n in leg_rig().data.bones.keys()}; left = x > 0
    foot = np.where(kind == 1, 1 - soft(.10, .17, z), np.where(kind == 2, 1 - soft(.05, .12, z), 0)); thigh = np.where(kind == 2, soft(.40, .54, z), 0); low = (kind == 1) | (kind == 2)
    for s, on in (('L', left), ('R', ~left)): W['foot ' + s] = foot * on * low; W['shin ' + s] = (1 - foot) * (1 - thigh) * on * low; W['thigh ' + s] = (1 - foot) * thigh * on * low
    skirt = np.where(kind == 0, .94 * (1 - soft(.46, .82, z)), 0); side = soft(-.11, .11, x); W['thigh L'] += skirt * side; W['thigh R'] += skirt * (1 - side); up = np.where(kind == 3, 1, soft(.95, 1.2, z)) * ~low; W['chest'] = up * (1 - skirt); W['body'] = (1 - up) * (1 - skirt) * ~low
    for n, w in W.items():
        g = b.vertex_groups.new(name=n); q = np.round(w, 2)
        for lv in np.unique(q[q > 0]): g.add(np.nonzero(q == lv)[0].tolist(), float(lv), 'REPLACE')
def stroll(e, to, t0, step=.62, tempo=.52, turn=None, face=None):
    """Walk person e to a point, starting at t0: feet are planted and stay planted, the body travels between them. turn: which way they face at the end (default: as before). face: keep facing that way on the way there (backing off). Returns when they arrive."""
    b = next(c for c in e.children if c.name.startswith('person body')); sc, k = e.scale.x, b.scale.x; p0 = Vector(e.location[:2]); p1 = Vector(to); y0 = e.rotation_euler.z; D_ = (p1 - p0).length
    if D_ < .05: return t0
    leg_weights(b); rig = link(leg_rig().copy()); rig.parent = e; rig.scale = b.scale; rig.hide_render = True; m = b.modifiers.new('walk', 'ARMATURE'); m.object = rig; [setattr(q, 'rotation_mode', 'QUATERNION') for q in rig.pose.bones]
    near = lambda a, c: c + (a - c + math.pi) % math.tau - math.pi; h_ = near(math.atan2(p1.x - p0.x, p0.y - p1.y), y0) if face is None else face; y1 = near(y0 if turn is None else turn, h_); n = max(1, round(D_ / step)); w = JOINT['ankle'][0] * sc; back = face is not None
    spot = lambda s, p, y: (p.x + cs(y) * s * k * w, p.y + sn(y) * s * k * w, y)                                      # s: +1 left, -1 right leg of the mesh
    F = {s: [(-99, -99, spot(s, p0, y0))] for s in (1, -1)}; s = (1 if h_ > y0 else -1) * k; s = -s if back else s; long = {}                   # (lift, land, where)
    for j in range(1, n + 2):
        q = p0.lerp(p1, min(1, (j - .4) / (n - .4))); y = y0 + .6 * (h_ - y0) if j == 1 else h_ if j < n else h_ + .6 * (y1 - h_) if j == n and n > 1 else y1; F[s].append((t0 + (j - 1) * tempo, t0 + (j - 1 + .80) * tempo, spot(s, q, y))); s = -s
    end = t0 + (n + 1) * tempo; roll = (.16 if back else .50) * min(1, step / .6)
    def foot(s, t):
        """x, y, yaw, height of the sole, pitch (+ heel up) of one foot."""
        i = max(j for j, a in enumerate(F[s]) if t >= a[0]); a, l, q = F[s][i]; nx = F[s][i + 1] if i + 1 < len(F[s]) else None
        if t < l: o = F[s][i - 1][2]; u = (t - a) / (l - a); v = u * u * (3 - 2 * u); full = math.hypot(q[0] - o[0], q[1] - o[1]) / (2 * step); return (*[o[j] + (q[j] - o[j]) * v for j in range(3)], (.035 + .055 * full) * sc * sn(math.pi * u) ** .8, roll * full * ((1 + .5 * sn(math.pi * min(1, u / .4))) * (1 - min(1, u / .55)) - .55 * max(0, (u - .55) / .45)) if i > 1 else -.5 * roll * full * u)
        full = 1 if i > 1 else .5; p = -.55 * roll * full * max(0, 1 - (t - l) / (.16 * tempo)) if i else 0
        if nx and i: p = max(p, 0) + roll * max(0, 1 - (nx[0] - t) / (.42 * tempo)) ** 1.5 if nx[0] - t < .42 * tempo else p
        return (*q, 0, p)
    def body(t):
        c = [0, 0, 0]
        for j in range(9):
            for s in (1, -1): q = foot(s, t + (j - 4) / 8 * tempo); c = [c[i] + q[i] / 18 for i in range(3)]
        return c
    H, K, A_ = (Vector(JOINT[j]) for j in ('hip', 'knee', 'ankle')); la, lb = (K - H).length, (A_ - K).length; reach = (la + lb) * .9985
    def ankle(s, t, bx, by, yb):
        """Where the ankle is, in the mesh's own space (body height left out), and how the foot is turned."""
        x, y, yf, zf, p = foot(s, t); dx, dy = x - bx, y - by; lx, ly = (cs(yb) * dx + sn(yb) * dy) / sc * k, (-sn(yb) * dx + cs(yb) * dy) / sc; ty = (yf - yb) * k; R_ = Matrix.Rotation(ty, 3, 'Z') @ Matrix.Rotation(p, 3, 'X'); piv = Vector((0, -.11 if p > 0 else .05, 0)); a = Matrix.Rotation(ty, 3, 'Z') @ piv + R_ @ (Vector((0, A_.y, A_.z)) - piv); return Vector((lx, ly, zf / sc)) + a, R_, ty
    def drop(t):
        bx, by, yb = body(t); z = 0
        for s in (1, -1): a = ankle(s, t, bx, by, yb)[0]; z = min(z, a.z + math.sqrt(max(.01, reach ** 2 - (a.x - H.x * s) ** 2 - a.y ** 2)) - H.z)
        return z
    bones = rig.pose.bones; rest = {q.name: q.bone.matrix_local.copy() for q in bones}
    def put_(n, J, J2, R_, f): M = rest[n].inverted() @ (Matrix.Translation(J2) @ R_.to_4x4() @ Matrix.Translation(-J)) @ rest[n]; q = bones[n]; q.location = M.to_translation(); q.rotation_quaternion = M.to_quaternion(); q.keyframe_insert('location', frame=f); q.keyframe_insert('rotation_quaternion', frame=f)
    T_ = times(); dt = T_[1][1] - T_[0][1]; T_ = [x for x in T_ if t0 - tempo - dt <= x[1] <= end + tempo + dt] or [T_[0] if T_[0][1] > end else T_[-1]]
    for f, t in T_:
        bx, by, yb = body(t); zb = sum(drop(t + j * .03) for j in (-1, 0, 1)) / 3 - .004 * (t0 < t < end); e.location = (bx, by, zb * sc); e.rotation_euler = (0, 0, yb); e.keyframe_insert('location', frame=f); e.keyframe_insert('rotation_euler', frame=f); ahead = {}
        for s, S_ in ((1, 'L'), (-1, 'R')):
            a, Rf, ty = ankle(s, t, bx, by, yb); a.z -= zb; ahead[s] = -a.y; h, kn, an = (Vector((q.x * s, q.y, q.z)) for q in (H, K, A_)); v = a - h; r = min(v.length, reach); v.normalize(); a = h + v * r if (a - h).length > reach else a
            x = (la * la - lb * lb + r * r) / (2 * r); pole = Matrix.Rotation(ty * .5, 3, 'Z') @ Vector((0, -1, 0)); pole = (pole - v * pole.dot(v)).normalized(); k2 = h + v * x + pole * math.sqrt(max(0, la * la - x * x)); tw = [Matrix.Rotation(ty * g_, 3, 'Z') for g_ in (.35, .8)]
            for n_, J, J2, d0, d1, Z in (('thigh ', h, h, kn - h, k2 - h, tw[0]), ('shin ', kn, k2, an - kn, a - k2, tw[1])): put_(n_ + S_, J, J2, (Z @ d0).rotation_difference(d1).to_matrix() @ Z, f)
            put_('foot ' + S_, an, a, Rf, f)
        put_('chest', Vector((0, 0, 1.1)), Vector((0, 0, 1.1)), Matrix.Rotation(.11 * (ahead[1] - ahead[-1]) / .6, 3, 'Z'), f)
    return end
