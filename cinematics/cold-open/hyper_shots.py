import re
# Close-ups for the photoreal version, and shared light helpers. Shots on the big set are in hyper_stage.py, hyper_bridge.py and hyper_scenes.py; anything redefined nowhere plays exactly as in blockout.py.
def ruins(seed=3):  # an elevated road that has come down: one end in the street, the other propped on the block behind the cub
    deck((25, -92, 15.5), 78, (.05, -.40, .10)); deck((-16, -86, 2.6), 17, (.20, .16, .55)); cube((47, -84, 12), (6.5, 6.5, 30), CONC, (.06, .10, 0)); rubble(110, (-34, 34), (-136, -98), (.3, 2.6)); rubble(60, (-24, 20), (-164, -138), (.05, .42), 7)
EMBER = newmat('Ember', lambda n: (lambda b: (setattr(b.inputs[0], 'default_value', (1, .22, .03, 1)), setattr(b.inputs[1], 'default_value', 26), n.out(b.outputs[0], fog=False)))(n.new('ShaderNodeEmission')))
@shot(4)
def s02():  # bowl ripple, seen the way the child sees it
    base('s02', BLUE, exposure=.55); body, head = person_mesh('child'); k = 1.2 / 1.7; bc, br = Vector(body['bowl']) * k, body['bowl_r'] * k; e, he = person(bc.x, -211 + bc.y, 1.2, math.pi, RED, hood=True, bowl=True); B = Vector((0, -211, bc.z)); [o.__setattr__('hide_render', True) for o in he.children_recursive]; mk = obj('mittens', near_mitten('child', bc / k, .34)); mk.parent = e; mk.matrix_basis = Matrix.Identity(4); fuzz(mk, 2600, .0013 / k); NR, NA = 120, 120; q = 30
    def wave(ph): return [(0, 0, 0)] + [(a_ * .088 * cs(a), a_ * .088 * sn(a), .0046 * sn(a_ * q + ph) * math.exp(-a_ * 1.2) * min(1, a_ * 6)) for a_ in [i / NR for i in range(1, NR + 1)] for a in [j * math.tau / NA for j in range(NA)]]
    me = bpy.data.meshes.new('broth'); f = [(0, 1 + j, 1 + (j + 1) % NA) for j in range(NA)] + [(1 + i * NA + j, 1 + (i + 1) * NA + j, 1 + (i + 1) * NA + (j + 1) % NA, 1 + i * NA + (j + 1) % NA) for i in range(NR - 1) for j in range(NA)]
    me.from_pydata([(x, y, 0) for x, y, _ in wave(0)], [], f); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = obj('broth', me, B + Vector((0, 0, -.0062)), sc=br * .955 / .088, m=newmat('Wear Soup', CLOTH['Soup'])); o.shape_key_add(name='flat')
    env = lambda t: sum(a * math.exp(-(t - q_) * 1.5) * min(1, (t - q_) * 6) for q_, a in ((.7, .30), (2.4, .62)) if t > q_)
    for nm, ph, fn in (('a', 0, lambda t: env(t) * cs(t * 13)), ('b', math.pi / 2, lambda t: -env(t) * sn(t * 13))):
        sk = o.shape_key_add(name=nm); sk.slider_min = -2; sk.slider_max = 2
        for i, c in enumerate(wave(ph)): sk.data[i].co = c
        anim_val(sk, 'value', fn)
    light('AREA', B + Vector((.55, .8, .75)), 14, (1, .66, .38), B, .45); light('AREA', B + Vector((-.8, .35, .9)), 9, (.5, .65, 1), B, .7); lamps()
    cam(B + Vector((0, -.115, .285)), B + Vector((0, .012, -.01)), 42, focus=.30, f=5.6, to=(B + Vector((0, -.105, .255)), B + Vector((0, .010, -.01)), 44), shake=lambda t: .0010 * hits(.7, 2.4)(t))
@shot(4)
def s04():  # crumbs fall like snow onto a knitted palm
    base('s04', DAWN, (.004, 80, .5), (.13, .11, .14), (.85, .46, .24)); z = 1.0; r = random.Random(4); fuzz(obj('hand', hand_mesh(), (0, -205, z), (.06, 0, .12)), 3600)
    def land(x, y, zf, t1, sc, sd, v=.16): o = obj('crumb', prim('chunk', seed=sd), sc=sc, m=FACE if sc > .008 else TOAST); a = [r.uniform(0, 6) for _ in range(3)]; anim(o, lambda t: {'location': (x + .012 * sn(3 * max(0, t1 - t)), y, zf + max(0, t1 - t) * v), 'rotation_euler': [q + 2.2 * max(0, t1 - t) for q in a]})
    land(.002, -204.996, z + .0265, 1.7, .0125, 2)
    for i in range(20): x, y = r.uniform(-.026, .028), r.uniform(-205.022, -204.972); land(x, y, z + .0195 + 9 * x * x, r.uniform(1.2, 3.9), r.uniform(.0014, .0042), i % 6)
    for i in range(3):
        with grab() as e: crumbs(170, ((-.5, .5), (-204.95, -203), (z - .3, z + 1.2)), (.0015, .0055), seed=4 + i)
        anim(e, lambda t: {'location': (.02 * sn(t + i), 0, -(.13 + .04 * i) * t)})
    sun(6); light('AREA', (-.4, -205.6, 1.6), 13, (.72, .8, 1), (0, -205, 1), .5); light('AREA', (.35, -204.6, 1.35), 6, (1, .6, .25), (0, -205, 1), .3)
    cam((-.115, -205.27, z + .165), (.004, -204.985, z + .020), 60, focus=.335, f=5.6, to=((-.095, -205.25, z + .145), (.004, -204.988, z + .020), 66))
_cam = cam
def _reframed(fn, **over):
    """Replay a blockout shot with a different lens."""
    def go():
        global cam
        def cam(loc, target, lens=35, *a, **k): cam_ = _cam; t = k.get('to'); d = over.get('lens', 0); k['to'] = (t[0], t[1], t[2] + d) if t else t; return cam_(loc, target, lens + d, *a, **k)
        try: fn()
        finally: cam = _cam
    return go

def _patched(k, *subs):
    """Re-run a blockout shot with a few literal replacements in its source."""
    src = SRC[k]
    for a, b in subs: assert src.count(a) == 1, (k, a); src = src.replace(a, b)
    ns = {}; exec(src, globals(), ns); S[k] = (ns[k], S[k][1])
_all = open(os.path.join(HERE, 'blockout.py'), encoding='utf8').read().split('# ---------- ' + 'render')[0]
SRC = {m.group(1): m.group(0) for m in re.finditer(r'^def (s\d+\w*)\(\):.*?(?=^@shot|^def |\Z)', _all, re.S | re.M)}
_patched('s17', ("lambda t: 15000 * k(t)", "lambda t: 5200 * k(t)"), ("a = light('AREA', c + Vector((-26, -26, -12)), 0, (1, .16, .1), c, 10)", "a = light('AREA', c + Vector((-5, -19, -15)), 0, (1, .10, .05), c + Vector((0, -6, 6)), 7)"), ("26000, (.5, .72, 1)", "34000, (.80, .88, 1)"))
S['s17'] = (_reframed(S['s17'][0], lens=-15), S['s17'][1])

# ---------- light, ruins, burning crumbs ----------

DARK = .075                                                                  # how much daylight is left once it has drawn the light in
def dim(fn):
    """Daylight as a function of time: the same sunrise, turned down."""
    w = CUR.world = CUR.world.copy(); sc = next(n for n in w.node_tree.nodes if n.type == 'VECT_MATH' and n.operation == 'SCALE').inputs['Scale']; k0 = sc.default_value; fog = {k: list(CUR[k]) for k in ('fog_c', 'fog_g')}
    for f, t in times():
        k = fn(t); sc.default_value = k0 * k; sc.keyframe_insert('default_value', frame=f)
        for a, v in fog.items(): CUR[a] = [x * k for x in v]; CUR.keyframe_insert(f'["{a}"]', frame=f)

_f17 = S['s17']
def _dawn17(): 
    keep = globals()['BLACK']; globals()['BLACK'] = DAWN
    try: _f17[0]()
    finally: globals()['BLACK'] = keep
    CUR['fog_c'], CUR['fog_g'] = [.17, .13, .20], [1.05, .5, .2]; dim(lambda t: .40)
S['s17'] = (_dawn17, _f17[1])
def spill_(c, T, seed):
    r = random.Random(seed)
    for i in range(46): a = r.uniform(0, math.tau); s = .4 + 3.2 * r.random() ** 3; p = c + Vector((cs(a) * 5, sn(a) * 5, r.uniform(-4, 4))); k = r.uniform(.3, 1); o = obj('chunk', prim('chunk', seed=i), p, sc=s, m=EMBER if i % 4 == 0 else None); ballistic(o, p, (cs(a) * 26 * k, sn(a) * 26 * k, r.uniform(-2, 26)), T + r.uniform(0, .10), [r.uniform(-3, 3) for _ in range(3)], before=False, sc=s)
del S['s14']; S = {k: S[k] for k in sorted(S)}
