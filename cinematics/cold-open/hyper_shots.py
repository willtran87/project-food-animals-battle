import re
# Shot-level lighting and set changes for the photoreal version. Anything not redefined here plays exactly as in blockout.py.
def ruins(seed=3):  # an elevated road that has come down: one end in the street, the other propped on the block behind the cub
    deck((25, -92, 15.5), 78, (.05, -.40, .10)); deck((-16, -86, 2.6), 17, (.20, .16, .55)); cube((47, -84, 12), (6.5, 6.5, 30), CONC, (.06, .10, 0)); rubble(110, (-34, 34), (-136, -98), (.3, 2.6)); rubble(60, (-24, 20), (-164, -138), (.05, .42), 7)
@shot(6)
def s20():  # it sets the foot down beside them
    base('s20', DAWN, (.0023, 60, .22), (.15, .125, .17), (.88, .47, .25), exposure=.1); T = .75; hold = lambda t: 1 - min(1, t / T) ** 2; g = Titan('tortoise', (-31, -98, 0), .1, collar=BLUEC)
    g.play(lambda t: {**add(mul(LOOM, .8), {**leg('L', 4.8 + 3.5 * hold(t), 12 * hold(t) - .6, -2.5), **leg('R', -1.5, -.4, -2.5), 'head': (.1 * ramp(t, 2, 4), .2 * ramp(t, 2, 4), 0)}, mul(breathe(t), .6)), 'loc': (-31, -98, -2.5), 'yaw': .1})
    cub = Titan('butterback', (24, -110, -8), -.7, 46 / 9.67); cub.play(lambda t: add(mul(scared(t, 1 - ramp(t, 1, 3)), 1), {'head': (-.12 * ramp(t, 2, 4), .3 * ramp(t, 2, 4), 0)})); c, he = person(1.0, -163.5, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .1, .75, 1.6, 4)
    ruins(); rain(700, (-40, 40), (-168, -100), 44); steam(18, (-24, -122, 2), (13, 6, 2), (2.5, 6), DUST, burst=T, clear=4.5); debris(60, (-22, -124, 0), 11, (.12, .7), CONC, T, 10, 4); sun(6); light('AREA', (-26, -178, 34), 34000, (.62, .74, 1), (2, -118, 18), 22)
    cam((0, -172, 1.0), (0, -118, 11.5), 20, to=((0, -173.5, 1.0), (0, -118, 15.5), 18), t0=1.6, shake=hits(T, size=1.6, decay=3))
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
@shot(4)
def s13():  # lights out, broiler charge
    base('s13', DAWN, (.0012, 60, .3), (.13, .10, .17), (1.05, .5, .2)); left = lambda t: 1 - (1 - DARK) * ramp(t, .35, 2.7); dim(left); fade(sun(4.5).data, lambda t: 4.5 * left(t)); anim_val(CUR.view_settings, 'exposure', lambda t: -.42 * ramp(t, .35, 2.9)); k_ = light('AREA', (-75, -80, 135), 0, (1, .93, .88), (0, 45, 118), 40); fade(k_.data, lambda t: 210000 * left(t)); g = Titan('tortoise', (0, 55, 0), collar=BLUEC); g.set(ROAR); m = g.P('muzzle').copy(); c = ramp
    g.play(lambda t: add(mul(ROAR, .35 + .65 * c(t, .3, 2.6)), {'head': (.012 * sn(t * 37) * c(t, 1.5, 4), .012 * sn(t * 43) * c(t, 1.5, 4), 0)})); o = ball(m + Vector((0, 1.5, 0)), 2.1, HOT); o.parent = None; anim(o, lambda t: {'scale': (max(.01, 1.7 * c(t, .7, 3.8) * (1 + .06 * sn(t * 40))),) * 3})
    p = light('POINT', m + Vector((0, -3.5, 0)), 0, (1, .50, .15), size=2); fade(p.data, lambda t: 430000 * c(t, .7, 3.8) ** 2 * (1 + .1 * sn(t * 40))); r = random.Random(6)
    for i in range(420):                                                    # embers drawn inward: fine, curved, motion-blurred
        d = Vector((r.gauss(0, 1), r.gauss(-.5, .8), r.gauss(0, 1))).normalized(); s0, sz, sw = r.uniform(.2, 3.3), r.uniform(.018, .065), r.uniform(-1.6, 1.6); side = d.cross(Vector((0, 0, 1))).normalized(); o = ball((0, 0, 0), sz, EMBER, 'ember', 1); anim(o, lambda t: (lambda u: {'location': m + d * (46 * (1 - min(1, max(0, u))) ** 1.4 + .6) + side * sw * 6 * sn(3 * min(1, max(0, u))), 'scale': (sz,) * 3 if 0 < u < 1 else (.001,) * 3})((t - s0) / .95))
    light('AREA', (90, 20, 150), 120000, (.35, .5, 1), (0, 55, 110), 40); light('AREA', (-120, 60, 90), 60000, (.4, .5, .9), (0, 55, 100), 40); cam((-52, -52, 104), m + Vector((3, 10, -6)), 40, roll=.06, to=((-38, -58, 106), m + Vector((2, 6, -4)), 46), shake=lambda t: .5 * c(t, 1.5, 4))
_cam = cam
def _reframed(fn, **over):
    """Replay a blockout shot with a different lens."""
    def go():
        global cam
        def cam(loc, target, lens=35, *a, **k): cam_ = _cam; t = k.get('to'); d = over.get('lens', 0); k['to'] = (t[0], t[1], t[2] + d) if t else t; return cam_(loc, target, lens + d, *a, **k)
        try: fn()
        finally: cam = _cam
    return go
_facade_obj = obj
def obj(name, me, loc=(0, 0, 0), rot=(0, 0, 0), sc=1, m=None):
    if name == 'ruin' and m is FACADE: return _facade_obj('ruin', building(90, 0, 24, 30, 86), (loc[0], loc[1], loc[2] - 42), rot)   # s18: the leaning block
    return _facade_obj(name, me, loc, rot, sc, m)

def _patched(k, *subs):
    """Re-run a blockout shot with a few literal replacements in its source."""
    src = SRC[k]
    for a, b in subs: assert src.count(a) == 1, (k, a); src = src.replace(a, b)
    ns = {}; exec(src, globals(), ns); S[k] = (ns[k], S[k][1])
_all = open(os.path.join(HERE, 'blockout.py'), encoding='utf8').read().split('# ---------- ' + 'render')[0]
SRC = {m.group(1): m.group(0) for m in re.finditer(r'^def (s\d+\w*)\(\):.*?(?=^@shot|^def |\Z)', _all, re.S | re.M)}
_patched('s17', ("lambda t: 15000 * k(t)", "lambda t: 5200 * k(t)"), ("a = light('AREA', c + Vector((-26, -26, -12)), 0, (1, .16, .1), c, 10)", "a = light('AREA', c + Vector((-5, -19, -15)), 0, (1, .10, .05), c + Vector((0, -6, 6)), 7)"), ("26000, (.5, .72, 1)", "34000, (.80, .88, 1)"))
S['s17'] = (_reframed(S['s17'][0], lens=-15), S['s17'][1])

# ---------- second cut: weight, contact, and one city from start to finish ----------
CARX, CARY, CARW = .4, -190, 1.35                                           # the parked car that gets it
def rest_on(me, rot, sc, at, z):
    """Where to put a mesh so its lowest part sits at height z above `at`."""
    M = Euler(rot).to_matrix(); c = coords(me) * sc @ np.array(M).T; low = c[c[:, 2] < np.quantile(c[:, 2], .03)].mean(0); return Vector((at[0] - low[0], at[1] - low[1], z - c[:, 2].min()))
BUNROT, BUNSC = (.26, -.20, .42), 3.9
def bun_on_car(T=None):
    me = bun_piece(); p = rest_on(me, BUNROT, BUNSC, (CARX + .75, CARY + .35), .30); h = empty(p, (0, 0, 0), name='bun ctl'); o = obj('toast corner', me, (0, 0, 0), BUNROT, BUNSC); o.parent = h; return h, p
@shot(3)
def s05():  # a piece of the bun the size of a van
    base('s05', DAWN, (.003, 80, .4), (.13, .11, .16), (.9, .44, .18), exposure=-.1); CUR['march'] = True; r = random.Random(4); T = .75; crushed((CARX, CARY, 0), CARW, T - .045, foot=(0, -1.0, 1.3, 1.25), low=.50, snap=.06); h, p = bun_on_car(); V = 34
    def fall(t):
        u = t - T
        if u < 0: return {'location': p + Vector((.9 * -u, 1.5 * -u, -u * V - 4.9 * u * u)), 'rotation_euler': (.9 * -u, -.7 * -u, .5 * -u), 'scale': (1, 1, 1)}
        k = math.exp(-u * 7) * cs(u * 21); q = math.exp(-u * 2.6); return {'location': p + Vector((0, 0, .10 * q - .16 * (1 - q) + .22 * sn(min(u * 9, math.pi)) * (u < .35))), 'rotation_euler': (.075 * q * sn(u * 6.5), -.05 * q * sn(u * 5.5), .02 * (1 - q)), 'scale': (1 + .07 * k, 1 + .07 * k, 1 - .13 * k)}
    anim(h, fall); spill(90, (CARX, CARY, .7), 2.2, (.05, .55), T, 9.5, 6); spill(26, p + Vector((0, 0, 3.4)), 2.0, (.05, .32), T, 5, 9, (-.1, .4)); debris(150, (CARX, CARY, .8), 1.7, (.012, .05), mat('Glass bits', (.5, .55, .6), .05, coat=1), T, 8, 3); cracked_road((CARX, CARY + .3), 2.6, 2.2, T, 16, 8, (.05, .22), (.35, .9))
    for i in range(8):
        car(-15 + i * 3.6 + (i > 3) * 9, -168 + (i % 3) * 6, yaw=1.57 + r.uniform(-.3, .3), col=i + 1); x, y, a = -10 + i * 2.7 + r.uniform(-1, 1), -176 + r.uniform(-2, 4), r.uniform(2.5, 4); e, he = person(x, y, 1.7, a, seed=i); lookup(he, .2, .9, .0, .35); anim(e, lambda t: {'rotation_euler': (.45 * ramp(t, T, T + .35) - .25 * ramp(t, T + .8, T + 2), 0, a), 'location': (x, y + 2.2 * ramp(t, T, T + 1.6), 0)})
    steam(14, (CARX, CARY + 3.4, .5), (5.2, 1.6, .30), (.9, 1.8), DUST, burst=T); sun(4); lamps(ys=range(-170, 130, 45)); light('AREA', (-9, -203, 7), 6800, (1, .90, .80), (0, -190, 2.5), 5)
    cam((-3.2, -203.5, 1.05), (.9, -188, 2.35), 33, roll=.03, shake=hits(T, size=1.1, decay=3))
@shot(5)
def s06():  # what they see: at the end of their own street, something moves behind the bridge
    base('s06', DAWN, (.0030, 34, .05), (.15, .125, .17), (.62, .34, .18), exposure=-.12); bridge(); r = random.Random(11); g = Titan('tortoise', (0, 1560, -40), 1.72); g.play(lambda t: {**gait(t * 1.9), 'loc': (-44 + 13 * t, 1560 - t, -30 + 1.8 * abs(cs(t * 1.9)) + 1.2 * t), 'yaw': 1.72})
    c, he = person(5.4, -187, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .05, .16, .6, 2.4); e, he = person(6.7, -185.6, 1.72, math.pi + .1, seed=21); lookup(he, .0, .12, .9, 2.6); e, he = person(2.4, -181, 1.66, math.pi - .1, seed=22); lookup(he, .0, .12, 1.3, 2.9)
    for i in range(9): x, y = (-9.5, -6.2, -4.4, 3.4, 5.6, 7.6, 10.5, 13, -12)[i], -163 + r.uniform(-5, 9); q, he = person(x, y, 1.7, math.pi + r.uniform(-.25, .25), seed=i); lookup(he, .0, .12, .6 + r.random(), 2.4); s = r.uniform(.0, .5); anim(q, lambda t: {'location': (x, y + s * max(0, t - 1.5), 0)})
    for i in range(7): car((-17, 16, -19, 18, -16, 19, 17)[i], -150 + i * 27, yaw=r.uniform(-.2, .2), col=i + 1)
    lamps(ys=range(-170, 130, 45)); steam(9, (0, 1490, 26), (150, 12, 6), (26, 48), STEAM, rise=.6); sun(3.8); light('AREA', (-10, -206, 8), 2600, (.8, .85, 1), (0, -188, 3), 6)
    cam((8.6, -213, 1.9), (-9, 1400, 92), 62, focus=70, f=5.6, to=((8.2, -211.5, 1.9), (-3, 1400, 94), 67), shake=hits(1.7, 3.35, size=.0, decay=4))
def _s07():
    district(lambda x, y: True, (600, 1300), (520, 2900), 4, ground=True)
_patched('s07', ("bridge(); r = random.Random(1)", "bridge(); _s07(); r = random.Random(1)"))
@shot(4)
def s08():  # footfall
    base('s08', DAWN, (.0024, 80, .4), (.13, .1, .14), (1.0, .47, .19)); CUR['march'] = True; g = Titan('tortoise', (-13.5, 22, -3), 0); T = 1.0; r = random.Random(9); q = lambda t: min(1, t / T); lift = lambda t: 27 * (1 - q(t) ** 2.6) - 1.3 * (t >= T) * (1 - math.exp(-(t - T) * 22) if t >= T else 0); sag = lambda t: -3.0 - .6 * q(t) - 1.9 * (math.exp(-(t - T) * 1.5) * min(1, (t - T) * 9) if t > T else 0)
    g.play(lambda t: {**leg('L', 3 + 6.5 * q(t) ** 1.3, lift(t), sag(t), -.16 * (1 - q(t) ** 6)), **leg('R', -8.5, -.45, sag(t)), 'loc': (-13.5, 24 - 2 * q(t), sag(t)), 'yaw': 0}); C = (-4.4, 4.5); cracked_road(C, 11.0, 12.5, T, 38, 3); cracked_road(C, 15.5, 17, T + .04, 30, 5, (.06, .24), (2.5, 5.5))
    crushed((9.0, -7.5, 0), 2.3, T - .02, foot=(0, 1.0, 1.3, 1.5), low=.34, tint=PAINTS['car_saloon_a'][2])
    for i in range(13):
        a = i / 13 * math.tau + .2; d = r.uniform(20, 31); p = (C[0] + d * cs(a), C[1] + d * sn(a) * .85, 0); w = r.uniform(0, 6)
        with grab(p) as e: car(*p, yaw=w, col=i)
        ballistic(e, p, (cs(a) * 3.2, sn(a) * 2.4, r.uniform(4.5, 10)), T + .03 + d * .004, (r.uniform(-1.1, 1.1), r.uniform(-1.1, 1.1), r.uniform(-.5, .5)))
    rubble(70, (-26, 26), (-26, 12), (.15, .8)); debris(170, (C[0], C[1] - 6, 0), 14, (.15, 1.3), CONC, T, 13, 12); steam(28, (C[0], C[1] - 4, 1.4), (17, 11, 1.2), (4, 8), DUST, burst=T); steam(16, (C[0], C[1] + 12, 3), (26, 8, 2.4), (6, 11), DUST, burst=T + .05); sun(4); light('AREA', (-15, -45, 18), 24000, (.92, .84, .80), (0, 4, 6), 16)
    cam((3.5, -50, 1.25), (-2.5, 4, 15.0), 25, roll=-.045, to=((3.5, -50, 1.25), (-3.0, 4, 9.6), 25), t1=T, shake=hits(T, size=3.0, decay=2.4))

def harbour(t0, r0=92, xr=(-640, 640), yr=(165, 900), low=46, seed=5, extra=lambda x, y: True):
    """City all round an open square at t0 = (x, y), with a gap behind it where the sun comes up over the bay."""
    def ok(x, y): d = math.hypot(x - t0[0], y - t0[1]); return d > r0 and not (abs(x - t0[0] * .3) < 50 + max(0, y - t0[1]) * .20 and y > t0[1] - 20) and not (abs(x) < 58 and y < t0[1]) and extra(x, y)
    district(ok, xr, yr, seed, lambda x, y: low if math.hypot(x - t0[0], y - t0[1]) < r0 + 95 else 104)
DARK = .075                                                                  # how much daylight is left once it has drawn the light in
def dim(fn):
    """Daylight as a function of time: the same sunrise, turned down."""
    w = CUR.world = CUR.world.copy(); sc = next(n for n in w.node_tree.nodes if n.type == 'VECT_MATH' and n.operation == 'SCALE').inputs['Scale']; k0 = sc.default_value; fog = {k: list(CUR[k]) for k in ('fog_c', 'fog_g')}
    for f, t in times():
        k = fn(t); sc.default_value = k0 * k; sc.keyframe_insert('default_value', frame=f)
        for a, v in fog.items(): CUR[a] = [x * k for x in v]; CUR.keyframe_insert(f'["{a}"]', frame=f)
def _s09():                                                                  # the same street seconds after the footfall
    CUR['march'] = True
    cracked_road((0, 47), 24, 15, -9, 46, 6); rubble(60, (-32, 32), (14, 34), (.2, 1.6), 5)
_patched('s09', ("lamps(ys=range(-150, 10, 45))", "_s09(); lamps(ys=range(-150, 10, 45))"))
@shot(6)
def s10():  # it turns to face something, seen from roof height with the city around its knees
    base('s10', DAWN, (.0013, 50, .15), (.17, .12, .22), (1.15, .52, .2)); harbour((6, 360), 98); bridge(2300, 40, 120); sun(5.5); lamps(ys=range(150, 330, 45)); g = Titan('tortoise', (6, 360, 0), 0, collar=BLUEC)
    def turn(t):
        t += 1.45; u = ramp(t, .5, 4.6); k = sn(math.pi * min(1, max(0, (t - .5) / 4.1))); q = ramp(t, 4.7, 5.5); p = add(breathe(t), mul(gait(t * 3.1, .45), k), mul(ROAR, q), {f'tail{i}': (0, -.16 * k, 0) for i in range(1, 6)}, {'neck1': (0, .22 * k, 0), 'head': (0, .25 * k + .03 * q * sn(t * 30), 0)}); return {**p, 'loc': (6, 360, 1.2 * k * abs(sn(t * 3.1))), 'yaw': 1.95 * u}
    g.play(turn); steam(18, (0, 300, 12), (60, 15, 7), (10, 22), STEAM); light('AREA', (-90, 170, 110), 700000, (.7, .76, 1), (0, 330, 95), 55); cam((-34, 186, 41), (12, 360, 88), 20.5, roll=.02, to=((-24, 190, 42), (16, 360, 90), 21.5), shake=hits(3.4, size=.5, decay=1.2))
_patched('s12a', ("rival(", "rival12("), ); _patched('s12b', ("rival(", "rival12("), ); _patched('s12c', ("rival(", "rival12("), )
def rival12(*a): rival(*a); harbour((0, 60), 74, (-560, 560), (120, 1100), 38, extra=lambda x, y: y > 330 or abs(x) < 215)
def _s21():
    T4 = ((-142, 370), (-58, 460), (62, 460), (150, 372))
    def ok(x, y): return min(math.hypot(x - a, y - b) for a, b in T4) > 47 and not (abs(x - 4) < 74 + max(0, 330 - y) * .10 and y < 420) and not (abs(x - 4) < 30 + (y - 460) * .16 and y > 440)
    district(ok, (-820, 820), (205, 1000), 8, lambda x, y: 38 if y < 345 and abs(x) < 260 else 46 if y < 520 else 70 if y < 640 else 104)
_patched('s21', ("bridge(2300, 40, 120)", "bridge(2300, 40, 120); _s21(); lamps(ys=range(140, 330, 45))"))

@shot(2)
def s14a():  # it fires: the recoil, seen from the rooftops under its chin
    base('s14a', DAWN, (.0012, 60, .3), (.13, .10, .17), (1.05, .5, .2), power=0, exposure=.25); dim(lambda t: DARK); CUR['march'] = True; T = .34; g = Titan('tortoise', (0, 55, 0), collar=BLUEC); k = lambda t: 0 if t < T else math.exp(-(t - T) * 3.2) * min(1, (t - T) * 22); on = lambda t: 0 if t < T else min(1, .35 + (t - T) * 9); rum = lambda t: (t > T) * .010
    pose = lambda t: add(ROAR, {'head': (-.10 + .30 * ramp(t, 0, T) - .34 * k(t) + rum(t) * sn(t * 91), rum(t) * sn(t * 83), 0), 'neck1': (.16 * ramp(t, 0, T) - .22 * k(t), 0, 0), 'torso': (.10 * ramp(t, 0, T) - .15 * k(t), 0, 0), 'jaw': (-.18 * ramp(t, .05, T) * (t < T) + .16 * on(t), 0, 0), 'armL': (-.3 * k(t), 0, .15 * k(t)), 'armR': (-.3 * k(t), 0, -.15 * k(t))}); loc = lambda t: (0, 55 + 5.5 * (1 - math.exp(-max(0, t - T) * 2.4)), -2.2 * k(t))
    pts = {}
    for f, t in times(): g.root.location = loc(t); g.set(pose(t)); pts[round(t, 4)] = g.P('muzzle').copy()
    g.play(lambda t: {**pose(t), 'loc': loc(t)}); mz = lambda t: pts[min(pts, key=lambda q: abs(q - t))]; aim = Vector((.62, -1, -.13)).normalized(); beam(lambda t: (mz(t) + Vector((0, .8, .1)), mz(t) + aim * 900, on(t)), 3.0)
    o = ball(mz(0), 2.0, HOT); anim(o, lambda t: {'location': mz(t) + Vector((0, 1.6, 0)), 'scale': (max(.01, (1.7 - 1.35 * ramp(t, 0, T)) if t < T else 2.5 + .25 * sn(t * 97)),) * 3})
    p = light('POINT', mz(0), 0, (1, .55, .18), size=2.5); anim(p, lambda t: {'location': mz(t) + aim * 7}); fade(p.data, lambda t: 430000 * (1 - .9 * ramp(t, 0, T)) if t < T else 1.5e6 * (1 + .16 * sn(t * 97)) * (1 + 1.6 * k(t)))
    for i, d in enumerate((40, 95, 170)): q = light('POINT', mz(T) + aim * d, 0, (1, .50, .15), size=8); fade(q.data, lambda t: 1.5e6 * on(t) * (1 + .15 * sn(t * 89 + i)))
    m0 = mz(T); steam(10, (0, 20, 12), (46, 20, 8), (9, 16), STEAM, 52, burst=T + .12); light('AREA', (-120, 60, 90), 60000, (.4, .5, .9), (0, 55, 100), 40)
    anim_val(CUR.view_settings, 'exposure', lambda t: -.42 - .38 * on(t) * (.72 + .28 * math.exp(-max(0, t - T) * 5))); cam((-47, -66, 76), (13, 20, 103), 25, roll=.05, to=((-50, -70, 74), (17, 20, 102), 24), t0=T, shake=lambda t: 3.2 * k(t) + .75 * on(t))
ROW = [(-2, 190, 2), (-10, 262, 3), (-17, 336, 6), (-22.5, 414, 9), (-27, 492, 3)]                              # bearing from the titan, distance, tower
@shot(5)
def s14b():  # it drags the beam across the harbour between itself and the three; every tower it cut goes up a beat later
    base('s14b', DAWN, (.0007, 90, .3), (.13, .11, .19), (1.05, .5, .2), power=0, exposure=.35, city=False, bay=False); CUR['march'] = True; dim(lambda t: DARK + .40 * ramp(t, 2.6, 5.0)); fade(sun(4.5).data, lambda t: 4.5 * (DARK + .40 * ramp(t, 2.6, 5.0))); O = Vector((-215, 360, 0)); B0, B1, S1 = 6, -33, 1.35; bear = lambda t: math.radians(B0 + (B1 - B0) * (.35 * min(1, t / S1) + .65 * ramp(t, 0, S1))); on = lambda t: max(0, 1 - max(0, t - S1) / .22); face = math.radians(-14)
    g = Titan('tortoise', tuple(O), math.pi / 2 + face, collar=BLUEC); tw = lambda t: bear(t) - face; pose = lambda t: add(ROAR, {'torso': (.06, .34 * tw(t), 0), 'neck1': (.04, .30 * tw(t), 0), 'head': (.18 + .008 * sn(t * 91) * on(t) - .14 * ramp(t, S1 + .1, S1 + .7), .36 * tw(t), 0), 'jaw': (-.3 * ramp(t, S1 + .2, S1 + .9), 0, 0)}); pts = {}
    for f, t in times(): g.set(pose(t)); pts[round(t, 4)] = g.P('muzzle').copy()
    g.play(pose); mz = lambda t: pts[min(pts, key=lambda q: abs(q - t))]; T_ = []; cutz = [VARIANTS[v][4] * (.60, .55, .66, .50, .58)[i] for i, (_, _, v) in enumerate(ROW)]
    for i, (b, d, v) in enumerate(ROW): a = math.radians(b); T_.append((O + Vector((cs(a), sn(a), 0)) * d + Vector((0, 0, 4)), VARIANTS[v], next((t for _, t in times() if bear(t) <= a), 1), d, a, cutz[i]))
    bs = [-math.radians(b) for b, _, _ in ROW]; aimd, aimz = (lambda a: float(np.interp(-a, bs, [d for _, d, _ in ROW]))), (lambda a: float(np.interp(-a, bs, cutz)) + 4)
    def end(t):
        a = bear(t); m = mz(t); u = Vector((cs(a), sn(a), 0)); t0 = O + u * aimd(a) + Vector((0, 0, aimz(a))); v = t0 - m; hit = [d - V_[3] * .45 for P, V_, th, d, at, zc in T_ if abs(a - at) < math.atan2(V_[2] * .52, d)]; L = v.xy.length; far = L * (m.z - 1) / max(1, m.z - t0.z); q = min(hit) - (m.xy - O.xy).dot(u.xy) if hit else far; return m + v * (q / L)
    beam(lambda t: (mz(t) - (end(t) - mz(t)).normalized() * .5, end(t), on(t)), 3.0)
    c = light('POINT', (0, 0, 0), 0, (1, .55, .2), size=6); anim(c, lambda t: {'location': end(t) - (end(t) - mz(t)).normalized() * 14 + Vector((0, 0, 5))}); fade(c.data, lambda t: 5.0e6 * on(t) * (1 + .2 * sn(t * 97))); c2 = light('POINT', (0, 0, 0), 0, (1, .55, .2), size=4); anim(c2, lambda t: {'location': mz(t) + (end(t) - mz(t)).normalized() * 9}); fade(c2.data, lambda t: 1.8e6 * on(t)); hot = ball((0, 0, 0), 4.0, HOT); anim(hot, lambda t: {'location': end(t), 'scale': (max(.01, on(t) * (1 + .15 * sn(t * 83))),) * 3})
    for i in range(7):                                                      # where it rakes the water the harbour boils
        t = .06 + i * .19; e = end(t)
        if e.z < 8: fireball(e, (15, 15, 34), t, 16, 400 + i, kind='steamb', quick=4)
    for i, (P, V_, th, d, a, zc) in enumerate(T_):
        sd = Vector((sn(a), -cs(a), 0)); cut_tower(V_, P, zc, .16, th, a, (sd.x * .6 + cs(a) * .5, sd.y * .6 + sn(a) * .5)); cube((P.x, P.y, 1.6), (V_[2] + 14, V_[3] + 16, 5), CONC, (0, 0, a), 'quay'); front = P - Vector((cs(a), sn(a), 0)) * V_[3] * .5; fireball(front + Vector((0, 0, zc)), (15, 15, 13), th, 5, 300 + i, .9); spill_(front + Vector((0, 0, zc)), th, 21 + i); tb = 1.62 + (0, .10, .27, .37, .58)[i]; explosion(P + Vector((0, -V_[3] * .3, 0)), tb, (72, 108, 84, 126, 98)[i], 500 + i * 10)
        p = light('POINT', P + Vector((0, -46, 48)), 0, (1, .46, .13), size=14); fade(p.data, lambda t: 2.2e6 * ((t > tb) * (.30 + .70 * math.exp(-max(0, t - tb) * 1.9)) * min(1, max(0, t - tb) * 12) + .10 * (t > th) * math.exp(-max(0, t - th) * 1.4)))
    RIV = (('yeti', 62, 524, 1.0), ('hydra', 178, 530, .96), ('mantis', 292, 512, 1.0)); flinch = lambda t, a: ramp(t, 1.5 + a, 1.85 + a) - .7 * ramp(t, 3.2 + a, 4.6 + a)
    for i, (n, x, y, w_) in enumerate(RIV): v_ = Titan(n, (x, y, 0), -w_ - .12); v_.play(lambda t: add(breathe(t + i, 1.3), {'torso': (-.16 * flinch(t, i * .09), 0, 0), 'head': (-.10 * flinch(t, i * .09), .10 * flinch(t, i * .09), 0), 'jaw': (.10 + .35 * ramp(t, 3.4 + i * .12, 4.1), 0, 0), 'armL': (-1.0 * flinch(t, i * .09) - .2, 0, .4), 'armR': (-1.0 * flinch(t, i * .09) - .2, 0, -.4)}))
    light('AREA', (230, 760, 250), 1.5e6, (.55, .66, 1), (180, 520, 95), 90)
    basin = lambda x, y: -170 < x < 372 and 66 < y < 478
    def ok(x, y): return math.hypot(x - O.x, y - O.y) > 60 and not basin(x, y) and min(math.hypot(x - a, y - b) for _, a, b, _ in RIV) > 46
    cube((101, 272, -.2), (542 - 56, 412 - 56, 1), WATER, name='harbour'); district(ok, (-640, 860), (-20, 900), 9, lambda x, y: 34 if y < 60 and abs(x - 90) < 120 else 46 if y < 330 else 62 if y < 560 else 104); district(lambda x, y: abs(x - 92) > 30, (-300, 480), (-150, -70), 12, lambda x, y: 38, ground=False); cube((90, -160, -.6), (1500, 400, 1), WET, name='street'); lamps(on=False, ys=range(40, 70, 45))
    light('AREA', (-300, 160, 200), 5e5, (.4, .55, 1), tuple(O + Vector((0, 0, 95))), 50); light('AREA', (100, -260, 330), 1.6e6, (.35, .48, .9), (100, 200, 0), 160); bl = lambda t: sum(math.exp(-(t - 1.62 - q_) * 2.4) for q_ in (0, .10, .27, .37, .58) if t >= 1.62 + q_); anim_val(CUR.view_settings, 'exposure', lambda t: .35 - .75 * on(t) - .20 * min(2.2, bl(t)))
    cam((95, -205, 100), (55, 300, 62), 27, roll=-.02, to=((88, -188, 96), (66, 300, 66), 27), shake=lambda t: .9 * on(t) + 1.7 * bl(t))
@shot(3)
def s16a():  # the dust thins and there is something alive under the fallen road
    base('s16a', DAWN, (.0036, 70, .35), (.17, .12, .17), (1.0, .48, .2), exposure=.05); CUR['march'] = True; g = Titan('butterback', (9, -112, -8), -.5, 46 / 9.67); up = lambda t: ramp(t, .5, 2.0); g.play(lambda t: add(scared(t), {'head': (.40 * (1 - up(t)), -.12 * (1 - up(t)), 0)})); ruins(); rain(500, (-24, 26), (-156, -100), 44)
    steam(26, (2, -134, 5), (17, 7, 4.5), (4, 9), DUST, 61, burst=-1.2, clear=3.4); steam(18, (-6, -146, 3), (13, 4, 2.5), (3, 6), DUST, 62, burst=-1.0, clear=2.8); sun(4.5); light('AREA', (-24, -178, 30), 42000, (.62, .74, 1), (4, -128, 14), 18); p = light('POINT', (-30, -146, 26), 0, (1, .46, .14), size=6); fade(p.data, lambda t: 90000 * math.exp(-t * 1.1) * (1 + .2 * sn(t * 41))); cam((-10, -160, 2.0), (3, -126, 12.5), 33, roll=-.02, to=((-9, -157, 2.0), (3, -126, 13.2), 35), shake=lambda t: .10 * math.exp(-t * 1.5))
def _s16():                                                                  # and what is coming up the street behind it
    CUR['march'] = True
    w = Titan('tortoise', (-17, 250, 0), 0, collar=BLUEC); w.play(lambda t: {**gait(t * 2.2 + .5, .75), 'loc': (-17, 250 - 7 * t, 1.4 * abs(cs(t * 2.2 + .5)) - 1.5), 'yaw': 0})
_patched('s16', ("ruins(); rain(900", "ruins(); _s16(); rain(900"))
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
