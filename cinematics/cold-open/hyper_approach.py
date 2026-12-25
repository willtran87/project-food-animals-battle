# What the approach needs: a walk whose feet stay planted, the sea around a wading titan, spray, cutting the bridge, the harbour square. Loaded after hyper_shots.py.

# ---------- walking on planted feet ----------
def walk(t, P=3.4, A=10.0, H=13.0, ph=0.0, sag=-3.2):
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

def square(n):
    """The harbour square: big paving slabs, damp in patches, with tram rails and painted bays."""
    P = world_pos(n); c, ro, h = scan(n, 'cracked_concrete', P, 9.0, 0); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); x, y, z = s.outputs; seam = lambda v, w, q: n.math('LESS_THAN', n.math('FRACT', n.math('DIVIDE', v, w)), q); line = n.math('MAXIMUM', seam(x, 8, .035), seam(y, 8, .035)); ax = n.math('ABSOLUTE', x); rail = n.math('MULTIPLY', n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', n.math('ABSOLUTE', n.math('SUBTRACT', ax, 44)), 1.2)), .22), 1.0); bay_ = n.math('MULTIPLY', n.math('MULTIPLY', seam(y, 6, .05), n.math('GREATER_THAN', ax, 58)), n.math('LESS_THAN', ax, 70)); road = n.math('LESS_THAN', ax, 25)
    damp = n.rng(n.noise(P, .035, 8, .62, .4), .47, .55); c = n.mix(1, c, n.mix(road, (.40, .39, .40), (.17, .17, .19)), 'MULTIPLY'); c = n.mix(n.math('MULTIPLY', line, .75), c, (.03, .03, .032)); c = n.mix(bay_, c, (.55, .53, .47)); c = n.mix(n.math('MULTIPLY', damp, .6), c, (.02, .02, .023)); c = n.mix(rail, c, (.05, .05, .055)); n.out(n.bsdf(Base_Color=c, Roughness=n.math('SUBTRACT', n.math('ADD', .52, n.math('MULTIPLY', ro, .4)), n.math('MULTIPLY', n.math('MAXIMUM', damp, rail), .55), clamp=True)).outputs[0], h, .05, bump=True)

S.pop('s05')                                                                # cut: nothing falls on the street before it gets there
S = {k: S[k] for k in sorted(S)}
