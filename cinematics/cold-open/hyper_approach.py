# The approach, in one line down the same street: behind the bridge, through it, over the quay, up to the people. Loaded after hyper_shots.py.

# ---------- walking on planted feet ----------
def walk(t, P=3.4, A=10.0, H=9.0, ph=0.0, sag=-3.2):
    """One frame of a heavy walk facing -Y: (pose, metres advanced, body height). A foot on the ground does not slide."""
    k = t / P + ph; out = gait(k * math.tau + math.pi, .55)
    rz = sag - .9 * cs(k * 2 * math.tau)
    for side, o in (('L', 0), ('R', .5)):
        f = (k + o) % 1
        if f < .6: fwd, lift, pit = A - 2 * A * f / .6, 0, 0
        else: u = (f - .6) / .4; fwd, lift, pit = -A + 2 * A * ease(u), H * sn(math.pi * u) ** .85, .30 * sn(math.pi * u)
        out.update(leg(side, fwd, lift, rz, pit))
    return out, 2 * A / (.6 * P) * t, rz
def steps(P=3.4, ph=0.0, n=8): return sorted(t for k in range(-1, n) for t in ((k - ph) * P, (k - ph - .5) * P) if t > 0)

# ---------- sea ----------
FOAM = newmat('Foam', lambda n: n.out(n.bsdf(Base_Color=(.80, .82, .84), Roughness=.55, Subsurface_Weight=.4, Subsurface_Scale=.3).outputs[0]))
def keyed(sock, fn):
    for f, t in times(): sock.default_value = fn(t); sock.keyframe_insert('default_value', frame=f)
def sea(c, size, sources, wake=None):
    """Real swell around the camera, with foam that spreads out from each (location fn, radius fn)."""
    for o in CUR.collection.objects:
        if o.name.startswith('bay'): o.location.z -= 2.2
    es = []
    for loc, rad in sources: e = empty((0, 0, 0), name='foam source'); anim(e, lambda t: {'location': loc(t)}); es.append((e, rad))
    def f(n):
        P = world_pos(n); mask = 0.0
        for e, rad in es:
            tc = n.new('ShaderNodeTexCoord'); tc.object = e; v = n.new('ShaderNodeVectorMath', operation='LENGTH'); n.set(v.inputs[0], tc.outputs['Object']); val = n.new('ShaderNodeValue'); keyed(val.outputs[0], rad); mask = n.math('MAXIMUM', mask, n.math('SUBTRACT', 1, n.math('DIVIDE', v.outputs['Value'], n.math('MAXIMUM', val.outputs[0], .01))))
        web = n.math('ADD', n.math('MULTIPLY', n.noise(P, .10, 9, .68, 1.2), .75), n.math('MULTIPLY', n.noise(P, .9, 6, .6), .25)); k = n.rng(n.math('ADD', web, n.math('MULTIPLY', n.math('MAXIMUM', mask, 0), .55)), .66, .80)
        h = n.math('ADD', n.math('MULTIPLY', n.noise(P, .4, 6, .6), .14), n.math('MULTIPLY', k, .25)); n.out(n.bsdf(Base_Color=n.mix(k, (.010, .020, .026), (.72, .75, .77)), Roughness=n.math('ADD', .08, n.math('MULTIPLY', k, .5)), Specular_IOR_Level=.6).outputs[0], h, 1, bump=True)
    o = obj('sea', bpy.data.meshes.new('sea'), (c[0], c[1], -2.5), m=None); o.data.from_pydata([(0, 0, 0), (1, 0, 0), (0, 1, 0)], [], [(0, 1, 2)]); o.data.materials.append(newmat(f'Sea {CUR.name}', f)); q = o.modifiers.new('swell', 'OCEAN'); q.geometry_mode = 'GENERATE'; q.spatial_size = 125; q.resolution = q.viewport_resolution = 13; q.repeat_x = q.repeat_y = max(1, round(size / 125)); q.wave_scale = 1.1; q.choppiness = 1.15; q.wind_velocity = 9; q.wave_scale_min = .2; anim_val(q, 'time', lambda t: 3 + t * .9); o.location.x -= (q.repeat_x - 1) * 62.5; o.location.y -= (q.repeat_y - 1) * 62.5
    if wake: w = o.modifiers.new('bow wave', 'WAVE'); w.start_position_object = wake; w.height = 1.5; w.width = 15; w.narrowness = .16; w.speed = .55; w.time_offset = -260; w.falloff_radius = 210
    return o
def spray(n, src, t0, t1, v, m=FOAM, seed=1, r0=(.06, .30), spread=4.0, floor=-3):
    """Clumps of drops: src(random) gives a start point, v(random) a velocity."""
    r = random.Random(seed); kinds = []
    for k in range(6):
        V, F = [], []; q = prim('ico', s=1); vs = [x.co.copy() for x in q.vertices]; fs = [tuple(p.vertices) for p in q.polygons]
        for i in range(26): c = Vector([r.gauss(0, spread * .5) for _ in range(3)]); s = r.uniform(*r0) * (2.2 if r.random() < .08 else 1); j = len(V); V += [tuple(c + Vector((x.x * s, x.y * s, x.z * s * 1.8))) for x in vs]; F += [tuple(a + j for a in p) for p in fs]
        me = bpy.data.meshes.new('drops'); me.from_pydata(V, [], F); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.materials.append(m); kinds.append(me)
    for i in range(n):
        p, vel, a = Vector(src(r)), Vector(v(r)), r.uniform(t0, t1); o = obj('spray', kinds[i % 6], p, (0, 0, r.uniform(0, 6)))
        def fn(t): u = t - a; z = p.z + vel.z * u - 4.9 * u * u; k = 0 if u < 0 or z < floor else 1; return {'location': (p.x + vel.x * u, p.y + vel.y * u, z), 'scale': (k * (.45 + .55 * min(1, u * 1.5)),) * 3 if k else (.001,) * 3}
        anim(o, fn)

# ---------- the bridge, in pieces ----------
def clip(o, a, b):
    """A copy of o between the planes x=a and x=b, in world space; None if nothing is there."""
    M = o.matrix_world.copy(); xs = [(M @ Vector(c)).x for c in o.bound_box]
    if max(xs) <= a or min(xs) >= b: return None
    me = o.data.copy(); me.transform(M); c = o.copy(); c.data = me; c.animation_data_clear(); c.matrix_basis = Matrix(); CUR.collection.objects.link(c)
    if min(xs) >= a and max(xs) <= b: return c
    bm = bmesh.new(); bm.from_mesh(me)
    for x, s in ((a, -1), (b, 1)):
        if min(xs) < x < max(xs):
            g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(s, 0, 0), clear_outer=True)
            if len(bm.faces) < 4000: bmesh.ops.holes_fill(bm, edges=[e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bm.to_mesh(me); bm.free(); return c if len(me.polygons) else None
def broken_bridge(cuts, move, y=1400, deck=48, top=128, load=lambda i, a, b: None):
    """Build the bridge, cut it at x=cuts, and give piece i between two cuts to move(i, a, b, controller); None removes it."""
    was = set(CUR.collection.objects); bridge(y, deck, top); parts = [o for o in CUR.collection.objects if o not in was]; CUR.view_layers[0].update(); r = random.Random(4); X = [-1e4, *cuts, 1e4]
    for i, (a, b) in enumerate(zip(X, X[1:])):
        mid = i not in (0, len(X) - 2)
        with grab((a if i <= len(X) // 2 - 1 and mid and b - a > 90 else b if mid and b - a > 90 else (a + b) / 2 if mid else 0, y, deck)) as e:
            for o in parts: clip(o, a, b)
            for x, s in ((a, 1), (b, -1)):
                if abs(x) < 200:
                    for k in range(9): q = r.uniform(.8, 2.6); obj('broken edge', shard(k % 7), (x + s * r.uniform(-1.2, .6), y + r.uniform(-9.5, 9.5), deck - r.uniform(0, 1.0)), (r.gauss(0, .5), r.gauss(0, .5), r.uniform(0, 6)), q, CONC if k % 2 else None)
                    for k in range(14): p = Vector((x, y + r.uniform(-9.6, 9.6), deck - r.uniform(.2, 1.0))); rod(p, p + Vector((-s * r.uniform(.8, 3.4), r.uniform(-.6, .6), r.uniform(-1.6, .5))), r.uniform(.04, .10), STEEL)
            load(i, a, b)
        move(i, a, b, e)
    for o in parts: bpy.data.objects.remove(o, do_unlink=True)
GAP = (-224, -52, 50, 224)
def bridge_after(droop=.105):
    """The same bridge in every later shot: the middle is gone and both ends hang."""
    def move(i, a, b, e):
        if i == 2: [bpy.data.objects.remove(o, do_unlink=True) for o in list(e.children)]
        elif i in (1, 3): e.rotation_euler = (0, droop if i == 1 else -droop * .8, 0)
    broken_bridge(GAP, move)

def square(n):
    """The harbour square: big paving slabs, damp in patches, with tram rails and painted bays."""
    P = world_pos(n); c, ro, h = scan(n, 'cracked_concrete', P, 9.0, 0); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); x, y, z = s.outputs; seam = lambda v, w, q: n.math('LESS_THAN', n.math('FRACT', n.math('DIVIDE', v, w)), q); line = n.math('MAXIMUM', seam(x, 8, .035), seam(y, 8, .035)); ax = n.math('ABSOLUTE', x); rail = n.math('MULTIPLY', n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', n.math('ABSOLUTE', n.math('SUBTRACT', ax, 44)), 1.2)), .22), 1.0); bay_ = n.math('MULTIPLY', n.math('MULTIPLY', seam(y, 6, .05), n.math('GREATER_THAN', ax, 58)), n.math('LESS_THAN', ax, 70)); road = n.math('LESS_THAN', ax, 25)
    damp = n.rng(n.noise(P, .035, 8, .62, .4), .47, .55); c = n.mix(1, c, n.mix(road, (.40, .39, .40), (.17, .17, .19)), 'MULTIPLY'); c = n.mix(n.math('MULTIPLY', line, .75), c, (.03, .03, .032)); c = n.mix(bay_, c, (.55, .53, .47)); c = n.mix(n.math('MULTIPLY', damp, .6), c, (.02, .02, .023)); c = n.mix(rail, c, (.05, .05, .055)); n.out(n.bsdf(Base_Color=c, Roughness=n.math('SUBTRACT', n.math('ADD', .52, n.math('MULTIPLY', ro, .4)), n.math('MULTIPLY', n.math('MAXIMUM', damp, rail), .55), clamp=True)).outputs[0], h, .05, bump=True)

# ---------- shots ----------
_s01 = S['s01']
@shot(6)
def s01():  # the queue; at the end of their street, the lit bridge, until its lights go out
    _s01[0](); CUR['fog_d'], CUR['fog_h'], CUR['fog_base'] = .0030, 36.0, .10; bridge(); glow = newmat('Bridge lamp', lambda n: n.out(n.bsdf(Base_Color=(0, 0, 0), Emission_Color=(1, .66, .34), Emission_Strength=60).outputs[0], fog=False))
    for i in range(-19, 20): x = i * 12.0; o = ball((x, 1389, 52.5), .85, glow, 'bridge lamp', 2); T0 = 3.3 + abs(i - 1) * .055; show([o], lambda t: t < T0)
S['s01'] = (S['s01'][0], 6)
@shot(4)
def s06():  # what they see: something is coming up behind the bridge
    base('s06', DAWN, (.0030, 34, .05), (.15, .125, .17), (.62, .34, .18), exposure=-.12); bridge(); r = random.Random(11); g = Titan('tortoise', (0, 1620, -27), .12, collar=BLUEC)
    def go(t): p, d, z = walk(t, ph=.1); return {**p, 'loc': (-6 - d * .1, 1610 - d, -27 + z), 'yaw': .10}
    g.play(go); c, he = person(5.4, -187, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .05, .16, .4, 1.8); e, he = person(6.7, -185.6, 1.72, math.pi + .1, seed=21); lookup(he, .0, .12, .6, 2.0); e, he = person(2.4, -181, 1.66, math.pi - .1, seed=22); lookup(he, .0, .12, .9, 2.3)
    crowd(r); lamps(ys=range(-170, 130, 45)); steam(9, (0, 1490, 26), (150, 12, 6), (26, 48), STEAM, rise=.6); sun(3.8); light('AREA', (-10, -206, 8), 2600, (.8, .85, 1), (0, -188, 3), 6)
    cam((8.6, -213, 1.9), (-9, 1400, 92), 60, focus=70, f=5.6, to=((8.2, -211.5, 1.9), (-5, 1400, 94), 68))
def crowd(r, back=0.0, T=0.0):
    for i in range(9): x, y = (-9.5, -6.2, -4.4, 3.4, 5.6, 7.6, 10.5, 13, -12)[i], -163 + r.uniform(-5, 9); q, he = person(x, y, 1.7, math.pi + r.uniform(-.25, .25), seed=i); lookup(he, .0 if not back else .12, .12 if not back else .34, .6 + r.random(), 2.4); s = r.uniform(.0, .5) if not back else -back * r.uniform(.4, 1.0); a = T + r.uniform(0, 1.2); anim(q, lambda t: {'location': (x, y + s * max(0, t - max(a, .4)), .03 * abs(sn(t * 5 + i)) * (t > a) * (back > 0))})
@shot(6)
def s07():  # it does not go round: the bridge gives way across its belly
    base('s07', DAWN, (.0011, 46, .10), (.16, .13, .18), (.80, .42, .20), city=False, exposure=.05); CUR['march'] = True; T = 1.25; r = random.Random(2); g = Titan('tortoise', (0, 1440, -27), 0, collar=BLUEC); W = lambda t: walk(t, ph=.15); Y0 = 1430 + W(T)[1]
    push = lambda t: ramp(t, T - .25, T + .6); g.play(lambda t: (lambda p, d, z: {**p, **{k: tuple(a + b for a, b in zip(p.get(k, (0, 0, 0)), v)) for k, v in {'torso': (.16 * push(t) - .20 * ramp(t, 2.6, 3.6), 0, 0), 'neck1': (.10 * push(t) - .20 * ramp(t, 2.6, 3.6), 0, 0), 'head': (.14 * push(t) - .36 * ramp(t, 2.6, 3.6), .03 * sn(t * 31) * ramp(t, 3.0, 3.6), 0), 'jaw': (.08 + .50 * ramp(t, 2.8, 3.5), 0, 0), 'armL': (-.75 * push(t), 0, .25 * push(t)), 'armR': (-.6 * push(t), 0, -.25 * push(t))}.items()}, 'loc': (0, Y0 - d, -27 + z), 'yaw': 0})(*W(t)))
    cuts = (-224, -52, -31, -11, 9, 29, 50, 224); hitsat = []
    def load(i, a, b):
        for k in range(1 if 1 < i < 7 else 4 if i in (1, 7) else 0): x = r.uniform(a + 5, b - 5) if i in (1, 7) else (a + b) / 2 + r.uniform(-4, 4); car(x, 1400 + r.choice((-3.6, 3.6)), 48.6, yaw=1.57 + r.uniform(-.2, .2), col=i * 3 + k)
    def move(i, a, b, e):
        c = Vector(e.location)
        if i in (0, len(cuts)): return
        if i in (1, 7):
            s = 1 if i == 1 else -.8; anim(e, lambda t: {'rotation_euler': (0, s * .105 * (0 if t < T + .15 else 1 - math.exp(-(t - T - .15) * 1.5) * cs((t - T - .15) * 2.6)), 0)}); return
        w = 1 - abs((a + b) / 2) / 90; tb = T + .10 + abs((a + b) / 2) * .009 + r.uniform(0, .08); shove = lambda t: 9.0 * w * max(0, min(t, tb) - (T - .35)); v = Vector(((a + b) / 2 * .10 + r.uniform(-1.5, 1.5), -9.5 * w - r.uniform(0, 3), r.uniform(-1.0, 2.0))); sp = (r.uniform(-.30, -.12), r.uniform(-.22, .22), r.uniform(-.14, .14)); fall = tb + (v.z + math.sqrt(v.z ** 2 + 19.6 * 51)) / 9.8; hitsat.append((c.x + v.x * (fall - tb), c.y - shove(9) + v.y * (fall - tb), fall))
        anim(e, lambda t: (lambda u: {'location': c + Vector((v.x * u, -shove(t) + v.y * u, v.z * u - 4.9 * u * u if t < fall else -51 - 9 * (t - fall))), 'rotation_euler': [q * u * (1 + .25 * u) for q in sp]})(max(0, t - tb)))
    broken_bridge(cuts, move, load=load); legs = empty((0, 0, 0)); anim(legs, lambda t: {'location': (0, Y0 - W(t)[1], -2.5)})
    sea((-10, 1420), 750, [(lambda t: (0, Y0 - W(t)[1] - 8, -2.5), lambda t: 62)] + [((lambda t, x=x, y=y: (x, y, -2.5)), (lambda t, f=f: .01 + 46 * ramp(t, f, f + 1.6))) for x, y, f in hitsat], wake=legs)
    for i, (x, y, f) in enumerate(hitsat): spray(26, lambda q: (x + q.gauss(0, 5), y + q.gauss(0, 5), -2), f - .02, f + .18, lambda q: (q.gauss(0, 5), q.gauss(-1, 5), q.uniform(9, 25)), seed=20 + i); steam(8, (x, y, 5), (9, 7, 7), (5, 9), STEAM, 40 + i, burst=f)
    spray(46, lambda q: (q.uniform(-30, 30), Y0 - 26 + q.gauss(0, 5), -2), 0, 5.6, lambda q: (q.gauss(0, 3), -q.uniform(2, 8), q.uniform(3, 9)), seed=9); spray(90, lambda q: (q.uniform(-26, 26), Y0 - 34 + q.uniform(-6, 8), q.uniform(20, 78)), 0, 5, lambda q: (0, -6, 0), seed=10, r0=(.05, .16))
    debris(120, (0, 1404, 48), 34, (.2, 1.5), CONC, T + .08, 15, 5); steam(16, (0, 1398, 50), (30, 6, 4), (5, 10), DUST, 50, burst=T + .05, clear=3.2)
    for i in range(46): p = Vector((r.uniform(-34, 34), 1390 + r.uniform(-3, 3), 50)); o = ball(p, .16, HOT, 'spark', 1); ballistic(o, p, (r.gauss(0, 9), -r.uniform(4, 16), r.uniform(-2, 14)), T + .05 + r.uniform(0, .35), (0, 0, 0), before=False, sc=.16)
    sun(4.2); light('AREA', (-150, 1180, 150), 1.1e6, (.80, .84, 1), (0, 1420, 70), 80); cam((-64, 1192, 10), (4, 1400, 60), 24.5, roll=-.015, to=((-60, 1186, 10), (2, 1398, 57), 23.5), shake=lambda t: hits(T, size=1.6, decay=1.6)(t) + sum(hits(f, size=.5, decay=2)(t) for _, _, f in hitsat))
@shot(5)
def s07b():  # ashore: over the quay at the end of the street, the broken bridge behind it
    base('s07b', DAWN, (.0014, 40, .12), (.16, .13, .18), (.85, .44, .2), exposure=.03); CUR['march'] = True; bridge_after(); r = random.Random(8); T1, T2 = 1.35, 3.75; YR, YL = 404.0, 378.0; g = Titan('tortoise', (0, 440, -12), 0, collar=BLUEC)
    def y_(t): return 437 - 15 * ramp(t, -1.2, T1 + .4) - 28 * ramp(t, T1 - .4, T2 + .3) - 5 * ramp(t, T2, 6.4)
    def z_(t): return -13 + 6.5 * ramp(t, .2, T1) + 3.4 * ramp(t, T1 + .3, T2 - .4) - .9 * hits(T1, T2, decay=3)(t)
    def go(t):
        y, z = y_(t), z_(t); u = max(0, min(1, (t + .5) / (T1 + .5))); v = max(0, min(1, (t - T1 - .55) / (T2 - T1 - .55))); fr = y - (442 + (YR - 442) * ease(u)); fl = y - (438 + (YL - 438) * ease(v)); gr = -15 + 15 * min(1, u * 1.8); gl = -15 + 15 * min(1, v * 1.8)
        up = gait(t * 2.6 + .4, .6); return {**up, **leg('R', fr, gr + 9 * sn(math.pi * u) ** .9, z, .28 * sn(math.pi * u)), **leg('L', max(-24, fl), gl + 10 * sn(math.pi * v) ** .9, z, .28 * sn(math.pi * v)), 'torso': (.14 - .06 * ramp(t, T1, T2), .07 * sn(t * 1.3 - .6), .04 * cs(t * 1.3 - .6)), 'head': (.06, .05 * sn(t * 1.1), 0), 'loc': (0, y, z), 'yaw': 0}
    g.play(go); cube((0, 418.6, -6.2), (1200, 3.2, 12), CONC, name='quay'); [cube((x, 417.8, .35), (1.1, 1.1, .8), STEEL, name='bollard') for x in range(-170, 171, 17)]; sea((60, 672), 500, [(lambda t: (0, y_(t), -2.5), lambda t: 74)]); front = lambda t: 419 - 165 * ramp(t, .2, 5.4)
    def surge(n):
        P = world_pos(n); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); val = n.new('ShaderNodeValue'); keyed(val.outputs[0], front); ax = n.math('ABSOLUTE', s.outputs[0]); edge = n.math('ADD', n.math('ADD', val.outputs[0], n.math('MULTIPLY', n.math('SUBTRACT', n.noise(P, .045, 7, .6), .5), 46)), n.math('MULTIPLY', ax, .42)); d = n.math('SUBTRACT', s.outputs[1], edge); on = n.rng(d, 0, .7); web = n.noise(P, .30, 9, .7, 1.0); k = n.math('MAXIMUM', n.rng(d, 5, .5), n.rng(web, .53, .62)); b = n.bsdf(Base_Color=n.mix(k, (.014, .022, .027), (.70, .73, .75)), Roughness=n.math('ADD', .07, n.math('MULTIPLY', k, .5)), Alpha=on); n.out(b.outputs[0], n.math('MULTIPLY', k, .3), 1, bump=True)
    _cube((0, 325, .12), (420, 188, .04), newmat('Surge', surge), name='surge')
    for x0, yF, T in ((-9.2, YR - 5, T1), (9.2, YL - 5, T2)): cracked_road((x0, yF), 11, 12.5, T, 34, 3 + int(T)); debris(70, (x0, yF, 0), 13, (.2, 1.5), CONC, T, 11, 6 + int(T)); spray(60, lambda q: (x0 + q.gauss(0, 11), yF + q.gauss(0, 9), .3), T, T + .2, lambda q: (q.gauss(0, 8), q.gauss(-3, 7), q.uniform(5, 17)), seed=31 + int(T), floor=0)
    spray(120, lambda q: (q.uniform(-60, 60), 424, -1), .2, 4.2, lambda q: (q.gauss(0, 2), -q.uniform(1, 6), q.uniform(6, 15)), seed=14); spray(170, lambda q: (q.uniform(-27, 27), 414 + q.uniform(-10, 16), q.uniform(16, 86)), 0, 4.8, lambda q: (0, -5, 0), seed=15, r0=(.05, .17), floor=0); steam(14, (0, 432, 4), (36, 9, 4), (6, 11), STEAM, 71, burst=-.6)
    for i in range(20):
        x, y = next((a, b) for a, b in ((r.uniform(-60, 60), r.uniform(90, 400)) for _ in range(99)) if abs(a) > 24 or b < 350); w = r.uniform(0, 6)
        with grab((x, y, 0)) as e: car(x, y, 0, yaw=w, col=i)
        tf = next((t for _, t in times() if front(t) + abs(x) * .42 < y + 2), 99); k = 26 / (12 + math.hypot(x, y - 392)); anim(e, lambda t: {'location': (x + (.8 * math.copysign(1, x) * max(0, t - tf)), y - 5.5 * max(0, t - tf) * .8, 1.2 * k * hits(T1, T2, decay=5)(t) * abs(sn(t * 13 + i))), 'rotation_euler': (.05 * sn(t * 9 + i) * (t > tf), 0, .22 * max(0, t - tf) * (1 if i % 2 else -1))})
    for x in range(-150, 151, 30): obj('street lamp', scan_mesh('street_lamp_01'), (x, 409, 0), (0, 0, x), 1.75) if abs(x) > 26 else None
    sun(4.2); light('AREA', (-60, 190, 190), 1.2e6, (.80, .84, 1), (0, 410, 70), 80); district(lambda x, y: abs(x) > 92 and y < 384, (-420, 420), (96, 404), 6, lambda x, y: 58); cube((0, 414.5, .12), (1200, 5.0, .42), PAVE, name='quay edge'); _cube((0, 238, -.03), (190, 350, .12), newmat('Harbour square', square), name='harbour square'); lamps(ys=range(80, 400, 36)); lamps(ys=range(-20, 60, 40)); cam((9, -14, 15), (-1, 410, 58), 35, to=((8, -4, 15), (-1, 400, 60), 36), shake=hits(T1, T2, size=1.8, decay=3.0))
@shot(5)
def s07c():  # up their street: from behind its legs, the people it is walking towards
    base('s07c', DAWN, (.0016, 46, .08), (.16, .135, .19), (.85, .44, .2), exposure=.12); CUR['march'] = True; r = random.Random(11); P, ph = 3.0, .34; ST = steps(P, ph); Y0 = 128; g = Titan('tortoise', (0, Y0, 0), 0, collar=BLUEC); W = lambda t: walk(t, P, 11, 10, ph)
    g.play(lambda t: (lambda p, d, z: {**p, **{f'tail{i}': (.05, .13 * sn(t * 2.1 - i * .5), 0) for i in range(1, 6)}, 'loc': (0, Y0 - d, z), 'yaw': 0})(*W(t)))
    c, he = person(-1.2, 4, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .14, .5, .2, 4.0)
    for i in range(34): x, y = r.gauss(-1, 6.0), r.uniform(-38, 0); e, h = person(x, y, r.uniform(1.6, 1.85), math.pi + r.uniform(-.3, .3), seed=i); lookup(h, .1, .5, .3 + r.random(), 2 + r.random()); v = r.uniform(1.2, 2.6); a = ST[0] + r.uniform(0, 1.2); anim(e, lambda t: {'location': (x, y - v * max(0, t - a), .04 * abs(sn(t * 6 + i)) * (t > a))})
    for i in range(18):
        y = 52 - i * 15; x = (-1) ** i * r.uniform(15, 21); w = r.uniform(-.25, .25); k = 30 / (30 + abs(70 - y))
        with grab((x, y, 0)) as e: car(x, y, 0, yaw=w, col=i + 1)
        anim(e, lambda t: {'location': (x, y, 1.1 * k * hits(*ST, decay=6)(t) * abs(sn(t * 15 + i))), 'rotation_euler': (.05 * k * hits(*ST, decay=5)(t) * sn(t * 17 + i), 0, 0)})
    was = set(CUR.collection.objects); lamps(ys=range(-305, 60, 45)); new = [o for o in CUR.collection.objects if o not in was and (o.type == 'LIGHT' or o.name.startswith('mantle'))]
    for o in new: y = o.location.y; T0 = next((q for i, q in enumerate(ST) if y > 5 - i * 60), 99); show([o], lambda t: t < T0 or (t < T0 + .35 and int(t * 24) % 5 < 2))
    for side in (-1, 1):
        for i in range(44): p = Vector((side * r.uniform(34.5, 36.5), r.uniform(-60, 60), r.uniform(30, 60))); q = r.uniform(.15, .9); o = obj('cornice', prim('chunk', seed=i), p, sc=q); ballistic(o, p, (-side * r.uniform(.4, 2.2), 0, 0), r.choice(ST[:3]) + r.uniform(0, .3), [r.uniform(-3, 3) for _ in range(3)], before=False, sc=q)
    for i, q in enumerate([-1.0] + ST[:4]): L = ((q / P + ph) % 1) < .25 or ((q / P + ph) % 1) > .75; x0, y0 = (9.2 if L else -9.2), Y0 - W(q)[1] - 15; cracked_road((x0, y0), 11, 12.5, q, 26, 3 + i, (.10, .34), (1.6, 3.6)); debris(50, (x0, y0, 0), 13, (.2, 1.3), CONC, q, 9, 9 + i) if q > 0 else None
    sun(4.6); light('AREA', (6, -78, 11), 90000, (1, .78, .54), (0, -10, 0), 10); light('AREA', (0, 34, 26), 42000, (1, .86, .72), (0, -10, 1), 14); light('AREA', (-30, 190, 60), 160000, (1, .80, .66), (0, 70, 25), 30); cam((-5, 206, 9.5), (-1, -60, 21), 32, roll=.015, to=((-3, 184, 9.0), (-1, -70, 21), 36), shake=hits(*ST, size=1.1, decay=4))
@shot(6)
def s10():  # it turns to face something; seen from a balcony on their street, and now they see what it carries
    base('s10', DAWN, (.0013, 50, .15), (.17, .12, .22), (1.15, .52, .2)); bridge_after(); sun(5.5); g = Titan('tortoise', (2, 122, 0), 0, collar=BLUEC)
    def turn(t):
        t += 1.45; u = ramp(t, .5, 4.6); k = sn(math.pi * min(1, max(0, (t - .5) / 4.1))); q = ramp(t, 4.7, 5.5); p = add(breathe(t), mul(gait(t * 3.1, .45), k), mul(ROAR, q), {f'tail{i}': (0, -.16 * k, 0) for i in range(1, 6)}, {'neck1': (0, .22 * k, 0), 'head': (0, .25 * k + .03 * q * sn(t * 30), 0)}); return {**p, 'loc': (2, 122, 1.2 * k * abs(sn(t * 3.1))), 'yaw': 1.95 * u}
    g.play(turn); [car(x, y, yaw=w, col=i) for i, (x, y, w) in enumerate(((-18, 10, .3), (15, 26, -.2), (-8, 66, 1.2), (24, 84, .1), (-30, 90, -.5), (12, -30, .1)))]; lamps(ys=range(-60, 330, 45)); cracked_road((2, 60), 24, 15, -9, 46, 6)
    light('AREA', (-10, -110, 130), 620000, (.7, .76, 1), (0, 110, 90), 55); cam((25, -58, 33), (-6, 122, 82), 21.5, roll=.02, to=((23, -55, 34), (-8, 122, 84), 22.5), shake=hits(3.4, size=.5, decay=1.2))
S.pop('s05')                                                                # cut: nothing falls on the street before it gets there
S = {k: S[k] for k in sorted(S)}
