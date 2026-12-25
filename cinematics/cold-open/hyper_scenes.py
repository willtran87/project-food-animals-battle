# The rest of the film on the shared set (hyper_stage.py): ashore, the footfall, the look up, the turn, the three rivals, the beam and what it does to them, and the street afterwards. Loaded last.
E1 = Vector((1, 1, 1))
def _prints():
    P, ph = 3.0, .34; W = lambda t: walk(t, P, 11, 14, ph); return [((13.5 if ((q / P + ph) % 1) < .25 or ((q / P + ph) % 1) > .75 else -13.5), 113 - W(q)[1]) for q in [-1.0] + steps(P, ph)[:4]]
PRINTS[:] = _prints()
AIM = {n: math.atan2(y - TURN[1], x - TURN[0]) for n, (x, y) in RIVAL.items()}                   # bearing of each rival from where the titan stands to fire
FAR = {n: math.hypot(x - TURN[0], y - TURN[1]) for n, (x, y) in RIVAL.items()}
unit = lambda a: Vector((cs(a), sn(a), 0))
TOWERS = [(*(Vector((*TURN, 0)) + unit(math.radians(b)) * d).xy, v, b, d, z) for b, d, v, z in ((37.5, 296, 9, 62), (43.5, 262, 3, 55), (50, 232, 9, 60))]     # three tall blocks on the quay, past the last rival in the sweep
BACKSTOP = (*(Vector((*RIVAL['yeti'], 0)) + unit(AIM['yeti'] - .1) * 56).xy, 6)                    # the block the yeti is thrown into
SQUASH = (22.5, 25.5, 2.3, 22)                                                # the parked car the foot comes down on
CUB, CUBYAW = (20, -112, -9), -.65
def rel(o, yaw, dx, dy, z): """A place given relative to a titan that faces -Y, for one that has turned."""; v = Matrix.Rotation(yaw, 3, 'Z') @ Vector((dx, dy, 0)); return Vector((o[0] + v.x, o[1] + v.y, z))
def unblock(a, b, r=9):
    """Take out only the blocks that stand between the lens and what it looks at."""
    a, b = Vector(a), Vector(b); d = (b - a).xy
    for o in [o for o in CUR.collection.objects if o.type == 'MESH' and o.name.startswith(('building', 'street lamp'))]:
        k = max(0, min(1, (o.location.xy - a.xy).dot(d) / d.dot(d))); q = a.lerp(b, k); h = max(c[2] for c in o.bound_box) * o.scale.z; w = max(c[0] for c in o.bound_box) + 3
        if (o.location.xy - q.xy).length < w + r * (.3 + k) and h > q.z - 5 - 20 * k: bpy.data.objects.remove(o, do_unlink=True)

# ---------- additions to the set ----------
_waterfront = waterfront
def waterfront(far=False):
    _waterfront(far); own = [(x, y) for x, y, *_ in TOWERS] + [BACKSTOP[:2]]
    for o in list(CUR.collection.objects):
        if o.name.startswith('building') and min(math.hypot(o.location.x - x, o.location.y - y) for x, y in own) < 42: bpy.data.objects.remove(o, do_unlink=True)
    if CUR.get('when', 0) >= 4:
        for x, y, v, b, d, z in TOWERS: V_ = VARIANTS[v]; cut_tower(V_, (x, y, 0), z, .16, -9, math.radians(b), tuple(unit(math.radians(b + 60)).xy)); rubble(50, (x - 40, x + 30), (y - 40, y + 10), (.5, 4.0), int(b))
        x, y, v = BACKSTOP; rubble(160, (x - 26, x + 26), (y - 26, y + 26), (.8, 5.5), 9)
    elif not CUR.get('live'):
        for x, y, v, b, d, z in TOWERS: obj('tower', building(*VARIANTS[v]), (x, y, 0), (0, 0, math.radians(b)))
        obj('tower', building(*VARIANTS[BACKSTOP[2]]), (*BACKSTOP[:2], 0), (0, 0, AIM['yeti']))
def thrown(x, y, w, k):
    """Where a parked car lies after the first footfall: (x, y, z, yaw, tilt), or None if it was too far off to move."""
    d = math.hypot(x - HIT[0], y - HIT[1])
    if d >= 34: return None
    a = math.atan2(y - HIT[1], x - HIT[0]); m = k % 3; return HIT[0] + cs(a) * (d + 9), HIT[1] + sn(a) * (d + 8), (1.42, .9, 0)[m], w + 1.1, (0, (math.pi, 1.45, .1)[m])
def cars_(when, bounce=None, skip=lambda x, y: False):
    if when < 3 and not skip(*SQUASH[:2]): car(*SQUASH[:2], yaw=SQUASH[2], col=SQUASH[3])
    elif when >= 3: crushed((*SQUASH[:2], 0), SQUASH[2], -9, foot=(0, 1.0, 1.3, 1.5), low=.34, tint=PAINTS['car_saloon_a'][2])
    for x, y, w, k in PARKED + SQUARE:
        if skip(x, y): continue
        z, tilt = 0, (0, 0); q = thrown(x, y, w, k) if when >= 3 else None
        if q: x, y, z, w, tilt = q
        if bounce:
            with grab((x, y, z)) as e: car(x, y, z, yaw=w, tilt=tilt, col=k)
            anim(e, lambda t: bounce(t, x, y, z, k))
        else: car(x, y, z, yaw=w, tilt=tilt, col=k)
_stage = stage
def stage(name, w=DAWN, *a, when=0, live=False, **k):
    w = w.copy(); keep = globals()['base']
    def b(*q, **z): s = keep(*q, **z); s['when'] = when; s['live'] = live; return s
    globals()['base'] = b
    try: _stage(name, w, *a, when=when, **k)
    finally: globals()['base'] = keep

# ---------- ashore ----------
@shot(5)
def s07b():  # over the quay at the end of the street, the broken bridge behind it
    T1, T2 = 1.35, 3.75; YR, YL = 404.0, 378.0; front = lambda t: 419 - 165 * ramp(t, .2, 5.4)
    def washed(t, x, y, z, i):                                               # the wave carries the parked cars to where every later shot finds them
        if y < 80: return {'location': (x, y, z)}
        tf = next((q for _, q in times() if front(q) + abs(x) * .42 < y + 2), 99); go = lambda q: max(0, q - tf); u = go(t) - go(5.0); k = 26 / (12 + math.hypot(x, y - 392)); return {'location': (x + .8 * math.copysign(1, x) * u, y - 4.4 * u, 1.2 * k * hits(T1, T2, decay=5)(t) * abs(sn(t * 13 + i))), 'rotation_euler': (.05 * sn(t * 9 + i) * (t > tf), 0, .22 * u * (1 if i % 2 else -1))}
    stage('s07b', DAWN, (.0014, 40, .12), (.16, .13, .18), (.85, .44, .2), when=1, out='after', exposure=.03, bounce=washed); CUR['march'] = True; g = Titan('tortoise', (0, 440, -12), 0, collar=BLUEC)
    def y_(t): return 437 - 15 * ramp(t, -1.2, T1 + .4) - 28 * ramp(t, T1 - .4, T2 + .3) - 5 * ramp(t, T2, 6.4)
    def z_(t): return -13 + 6.5 * ramp(t, .2, T1) + 3.4 * ramp(t, T1 + .3, T2 - .4) - .9 * hits(T1, T2, decay=3)(t)
    def go(t):
        y, z = y_(t), z_(t); u = max(0, min(1, (t + .5) / (T1 + .5))); v = max(0, min(1, (t - T1 - .55) / (T2 - T1 - .55))); fr = y - (442 + (YR - 442) * ease(u)); fl = y - (438 + (YL - 438) * ease(v)); gr = -15 + 15 * min(1, u * 1.8); gl = -15 + 15 * min(1, v * 1.8)
        up = gait(t * 2.6 + .4, .6); return {**up, **leg('R', fr, gr + 13 * sn(math.pi * u) ** .9, z, .28 * sn(math.pi * u)), **leg('L', max(-24, fl), gl + 14 * sn(math.pi * v) ** .9, z, .28 * sn(math.pi * v)), 'torso': (.14 - .06 * ramp(t, T1, T2), .07 * sn(t * 1.3 - .6), .04 * cs(t * 1.3 - .6)), 'head': (.06, .05 * sn(t * 1.1), 0), 'loc': (0, y, z), 'yaw': 0}
    g.play(go); sea((60, 672), 500, [(lambda t: (0, y_(t), -2.5), lambda t: 74)])
    def surge(n):
        P = world_pos(n); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); val = n.new('ShaderNodeValue'); keyed(val.outputs[0], front); ax = n.math('ABSOLUTE', s.outputs[0]); edge = n.math('ADD', n.math('ADD', val.outputs[0], n.math('MULTIPLY', n.math('SUBTRACT', n.noise(P, .045, 7, .6), .5), 46)), n.math('MULTIPLY', ax, .42)); d = n.math('SUBTRACT', s.outputs[1], edge); on = n.rng(d, 0, .7); web = n.noise(P, .30, 9, .7, 1.0); k = n.math('MAXIMUM', n.rng(d, 5, .5), n.rng(web, .53, .62)); b = n.bsdf(Base_Color=n.mix(k, (.014, .022, .027), (.70, .73, .75)), Roughness=n.math('ADD', .07, n.math('MULTIPLY', k, .5)), Alpha=on); n.out(b.outputs[0], n.math('MULTIPLY', k, .3), 1, bump=True)
    _cube((0, 325, .12), (420, 188, .04), newmat('Surge', surge), name='surge')
    for x0, yF, T in ((-13.5, YR - 5, T1), (13.5, YL - 5, T2)): cracked_road((x0, yF), 11, 12.5, T, 34, 3 + int(T)); debris(70, (x0, yF, 0), 13, (.2, 1.5), CONC, T, 11, 6 + int(T)); spray(60, lambda q: (x0 + q.gauss(0, 11), yF + q.gauss(0, 9), .3), T, T + .2, lambda q: (q.gauss(0, 8), q.gauss(-3, 7), q.uniform(5, 17)), seed=31 + int(T), floor=0)
    spray(120, lambda q: (q.uniform(-60, 60), 424, -1), .2, 4.2, lambda q: (q.gauss(0, 2), -q.uniform(1, 6), q.uniform(6, 15)), seed=14); spray(170, lambda q: (q.uniform(-27, 27), 414 + q.uniform(-10, 16), q.uniform(16, 86)), 0, 4.8, lambda q: (0, -5, 0), seed=15, r0=(.05, .17), floor=0); steam(14, (0, 432, 4), (36, 9, 4), (6, 11), STEAM, 71, burst=-.6)
    sun(4.2); light('AREA', (-60, 190, 190), 1.2e6, (.80, .84, 1), (0, 410, 70), 80); cam((9, -14, 15), (-1, 410, 58), 35, to=((8, -4, 15), (-1, 400, 60), 36), shake=hits(T1, T2, size=1.8, decay=3.0))

# ---------- the footfall and the look up ----------
@shot(4)
def s08():  # the foot comes down in their street; everything parked near it is thrown
    stage('s08', DAWN, (.0024, 80, .4), (.13, .1, .14), (1.0, .47, .19), when=2, out=None, cars=False); CUR['march'] = True; X, Y = STAND; T = 1.0; r = random.Random(9); q = lambda t: min(1, t / T); lift = lambda t: 40 * (1 - q(t) ** 2.6) - 1.8 * (t >= T) * (1 - math.exp(-(t - T) * 22) if t >= T else 0); sag = lambda t: -3.0 - .6 * q(t) - 1.9 * (math.exp(-(t - T) * 1.5) * min(1, (t - T) * 9) if t > T else 0)
    g = Titan('tortoise', (X, Y, -3), 0, collar=BLUEC); g.play(lambda t: {**leg('L', 4 + 9.5 * q(t) ** 1.3, lift(t), sag(t), -.16 * (1 - q(t) ** 6)), **leg('R', -12, -.7, sag(t)), 'loc': (X, Y + 2 - 2 * q(t), sag(t)), 'yaw': 0}); C = HIT; cracked_road(C, 11.0, 12.5, T, 38, 3); cracked_road(C, 15.5, 17, T + .04, 30, 5, (.06, .24), (2.5, 5.5)); cracked_road((-9.1, 55), 11, 12.5, -9, 34, 6)
    crushed((*SQUASH[:2], 0), SQUASH[2], T - .02, foot=(0, 1.0, 1.3, 1.5), low=.34, tint=PAINTS['car_saloon_a'][2])
    for x, y, w, k in PARKED + SQUARE:
        e_ = thrown(x, y, w, k)
        if not e_: car(x, y, yaw=w, col=k); continue
        x2, y2, z2, w2, tl = e_; d = math.hypot(x - C[0], y - C[1]); t0 = T + .03 + d * .004; F = r.uniform(1.35, 1.9) * (1.15 - d / 90); Q0, Q1 = Euler((0, 0, w)).to_quaternion(), Euler((tl[0], tl[1], w2)).to_quaternion(); ax = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .4))).normalized()
        with grab((x, y, 0)) as e: car(x, y, 0, yaw=w, col=k)
        e.rotation_mode = 'QUATERNION'
        def fly(t):
            u = max(0, min(1, (t - t0) / F)); s = max(0, t - t0 - F); return {'location': (x + (x2 - x) * u, y + (y2 - y) * u, z2 * u + 4.9 * F * F * u * (1 - u) * 1.35 + .35 * abs(sn(s * 11)) * math.exp(-s * 6)), 'rotation_quaternion': (Quaternion(ax, math.tau * u) @ Q0.slerp(Q1, u) @ Q0.inverted())}
        anim(e, fly)
    rubble(70, (-12, 36), (7, 45), (.15, .8)); debris(170, (C[0], C[1] - 6, 0), 14, (.15, 1.3), CONC, T, 13, 12); steam(28, (C[0], C[1] - 4, 1.4), (17, 11, 1.2), (4, 8), DUST, burst=T); steam(16, (C[0], C[1] + 12, 3), (26, 8, 2.4), (6, 11), DUST, burst=T + .05); sun(4); light('AREA', (-1.5, -12, 18), 24000, (.92, .84, .80), (13.5, 37, 6), 16)
    cam((17, -17, 1.25), (11, 37, 15.0), 25, roll=-.045, to=((17, -17, 1.25), (10.5, 37, 9.6), 25), t1=T, shake=hits(T, size=3.0, decay=2.4))
@shot(7)
def s09():  # the look up: it stands at the end of their street, over the elevated road
    stage('s09', DAWN, (.0019, 62, .16), (.13, .1, .17), (1.05, .5, .2), when=3, out=None); CUR['march'] = True; g = Titan('tortoise', (*STAND, 0), 0, collar=BLUEC); g.play(lambda t: add(breathe(t, 1.6), {'head': (.05 + .3 * ramp(t, 4.0, 6.2), 0, 0), 'neck1': (.15 * ramp(t, 4.0, 6.2), 0, 0), 'jaw': (.12 + .1 * ramp(t, 5, 6.5), 0, 0)}))
    now, then = spread(.45), spread(.80); crowd_(lambda i, x, y: now[i], lambda i: (.02, .42, .3 + (i % 9) * .16, 2.8 + (i % 5) * .3), lambda i, x, y: dict(to=then[i], t0=-1.2 + (min(i, 52) // 4 * 5 % 11) * .32 + (i % 4) * .07, step=.36, tempo=.52 + .02 * (i % 4), face=(QUEUE + OTHERS)[i][3]), child=(2.3, -203.4, math.pi), clook=(-.02, .50, .8, 4.4)); steam(20, (0, 40, 14), (34, 9, 9), (10, 22), DUST); steam(12, (0, -60, 3), (24, 14, 2.5), (6, 12), DUST, 8); sun(4.5)
    light('AREA', (-14, -84, 84), 210000, (.45, .6, 1), (0, 50, 95), 34); light('AREA', (-4, -214, 9), 1500, (.75, .84, 1), (4, -200, 2), 5); light('POINT', (0, 33, 122), 16000, (1, .5, .15), size=3)
    cam((-.6, -211, .95), (1.2, -80, 21), 23, focus=60, f=8, to=((-.6, -210.6, .95), (.8, -60, 50), 21.5), t0=.5, t1=4.6)

# ---------- it turns, and there they are ----------
def turning(t): return ramp(t + 1.45, .5, 4.6)
@shot(6)
def s10():  # it backs out into the square and turns to face something; seen from a balcony on their street, and now they see what it carries
    stage('s10', DAWN, (.0013, 50, .15), (.17, .12, .22), (1.15, .52, .2), when=3, out='after'); sun(5.5); g = Titan('tortoise', (*STAND, 0), 0, collar=BLUEC); Y0, Y1 = STAND[1], TURN[1]
    def turn(t):
        u = turning(t); t += 1.45; k = sn(math.pi * min(1, max(0, (t - .5) / 4.1))); q = ramp(t, 4.7, 5.5); p = add(breathe(t), mul(gait(-t * 3.1, .55), k), mul(ROAR, q), {f'tail{i}': (0, -.16 * k, 0) for i in range(1, 6)}, {'neck1': (0, .22 * k, 0), 'head': (0, .25 * k + .03 * q * sn(t * 30), 0)}); return {**p, 'loc': (0, Y0 + (Y1 - Y0) * u, 1.2 * k * abs(sn(t * 3.1))), 'yaw': 1.95 * u}
    g.play(turn); light('AREA', (-12, -132, 130), 620000, (.7, .76, 1), (0, 90, 90), 55); a, b = (25, -80, 33), (-8, 98, 103); unblock(a, b, 14); cam(a, b, 17.8, roll=.02, to=((23, -77, 34), (-8, 100, 84), 22.5), shake=hits(3.4, size=.5, decay=1.2))
def rival12(n, name, turn, c, tgt, lens, key, puff, roll, act):
    """One of the three, standing where it stands for the rest of the film, facing the titan across the square."""
    stage(n, DAWN, (.0018, 60, .22), (.12, .1, .17), (1.0, .46, .2), when=3, out=None, street=False, cars=False, exposure=.05); R = RIVAL[name]; f = AIM[name] - math.pi / 2; g = Titan(name, (*R, 0), f + turn); g.play(lambda t: add(breathe(t, 1.5), act(t))); sun(4)
    p = lambda v: rel(R, f, v[0], v[1] - 60, v[2]); s = 1 if roll > 0 else -1; light('AREA', p((-30 * s, -55, 80)), 330000, key, p((0, 55, 105)), 34); steam(9, p((0, 34, 20)), (26, 14, 8), (8, 18), puff, rise=3); a, b = p(c), p(tgt); unblock(a, b, 10); cam(a, b, lens, roll, to=(p((c[0] * .8, c[1] + 9, c[2] + 5)), b, lens + 2))
@shot(4)
def s12a(): rival12('s12a', 'yeti', -.42, (26, -68, 66), (2, 55, 99), 31, (.6, .8, 1), STEAM_B, .1, lambda t: {'armL': (-.5 - .9 * q_(t, .3), 0, .5), 'armR': (-.5 - .9 * q_(t, .3), 0, -.5), 'head': (-.1 - .2 * q_(t, .3), .04 * sn(t * 28) * q_(t, .3), 0), 'jaw': (.1 + .4 * q_(t, .3), 0, 0)})
@shot(4)
def s12b(): rival12('s12b', 'hydra', -.50, (-14, -84, 60), (-3, 55, 114), 29, (.8, .65, 1), STEAM, -.08, lambda t: {'neck1': (.08 * sn(t * 1.5), .12 * sn(t), 0), 'neckL1': (.1 * sn(t * 1.3 + 1), .18 * sn(t * .9), 0), 'neckR1': (.1 * sn(t * 1.7 + 2), .18 * sn(t * 1.1 + 2), 0), 'head': (-.2 * q_(t, 1.0), 0, 0), 'jaw': (.5 * q_(t, 1.0), 0, 0), 'headL': (-.2 * q_(t, 1.2), 0, 0), 'jawL': (.5 * q_(t, 1.2), 0, 0), 'headR': (-.2 * q_(t, 1.4), 0, 0), 'jawR': (.5 * q_(t, 1.4), 0, 0)})
@shot(4)
def s12c(): rival12('s12c', 'mantis', -.45, (14, -84, 60), (0, 55, 112), 30, (.75, 1, .7), STEAM, .1, lambda t: {'armL': (-1.1 * q_(t, 1.9), 0, .35 * q_(t, 1.9)), 'armR': (-1.1 * q_(t, 1.9), 0, -.35 * q_(t, 1.9)), 'forearmL': (-.4 * q_(t, 1.9), 0, 0), 'forearmR': (-.4 * q_(t, 1.9), 0, 0), 'wingL': (0, .5 * q_(t, 1.9), 0), 'wingR': (0, -.5 * q_(t, 1.9), 0), 'head': (0, .3 * sn(t * .9), .1 * sn(t * 1.3))})

# ---------- the beam ----------
FACE0 = AIM['yeti'] + math.pi / 2                                            # the yaw that faces the first of them
@shot(4)
def s13():  # it drinks the light out of the morning
    stage('s13', DAWN, (.0012, 60, .3), (.13, .10, .17), (1.05, .5, .2), when=3, out=None, street=False, cars=False); left = lambda t: 1 - (1 - DARK) * ramp(t, .35, 2.7); dim(left); fade(sun(4.5).data, lambda t: 4.5 * left(t)); anim_val(CUR.view_settings, 'exposure', lambda t: -.42 * ramp(t, .35, 2.9)); O = (*TURN, 0); c = ramp; f = unit(AIM['yeti'])
    k_ = light('AREA', rel(O, FACE0, -75, -135, 135), 0, (1, .93, .88), rel(O, FACE0, 0, -10, 118), 40); fade(k_.data, lambda t: 210000 * left(t)); g = Titan('tortoise', O, FACE0, collar=BLUEC); g.set(ROAR); m = g.P('muzzle').copy()
    g.play(lambda t: {**add(mul(ROAR, .35 + .65 * c(t, .3, 2.6)), {'head': (.012 * sn(t * 37) * c(t, 1.5, 4), .012 * sn(t * 43) * c(t, 1.5, 4), 0)}), 'loc': O, 'yaw': FACE0}); o = ball(m - f * 1.5, 2.1, HOT); o.parent = None; anim(o, lambda t: {'scale': (max(.01, 1.7 * c(t, .7, 3.8) * (1 + .06 * sn(t * 40))),) * 3})
    p = light('POINT', m + f * 3.5, 0, (1, .50, .15), size=2); fade(p.data, lambda t: 430000 * c(t, .7, 3.8) ** 2 * (1 + .1 * sn(t * 40))); r = random.Random(6)
    for i in range(420):                                                    # embers drawn inward
        d = (Matrix.Rotation(FACE0, 3, 'Z') @ Vector((r.gauss(0, 1), r.gauss(-.5, .8), r.gauss(0, 1)))).normalized(); s0, sz, sw = r.uniform(.2, 3.3), r.uniform(.018, .065), r.uniform(-1.6, 1.6); side = d.cross(Vector((0, 0, 1))).normalized(); e = ball((0, 0, 0), sz, EMBER, 'ember', 1); anim(e, lambda t: (lambda u: {'location': m + d * (46 * (1 - min(1, max(0, u))) ** 1.4 + .6) + side * sw * 6 * sn(3 * min(1, max(0, u))), 'scale': (sz,) * 3 if 0 < u < 1 else (.001,) * 3})((t - s0) / .95))
    light('AREA', rel(O, FACE0, 90, -35, 150), 120000, (.35, .5, 1), rel(O, FACE0, 0, 0, 110), 40); light('AREA', rel(O, FACE0, -120, 5, 90), 60000, (.4, .5, .9), rel(O, FACE0, 0, 0, 100), 40); a = Vector((TURN[0] + 88, TURN[1] - 72, 104)); b = m - f * 8 + Vector((0, 0, -6)); unblock(a, b, 14); cam(a, b, 38, roll=.06, to=(a + Vector((-10, 6, 2)), m - f * 5 + Vector((0, 0, -4)), 44), shake=lambda t: .5 * c(t, 1.5, 4))
def firing(g, yaw, pose, loc):
    """The muzzle at every rendered moment of a pose(t) / loc(t)."""
    pts = {}
    for f, t in times(): g.root.location = loc(t); g.root.rotation_euler = (0, 0, yaw(t)); g.set(pose(t)); pts[round(t, 4)] = g.P('muzzle').copy()
    g.play(lambda t: {**pose(t), 'loc': loc(t), 'yaw': yaw(t)}); return lambda t: pts[min(pts, key=lambda q: abs(q - t))]
@shot(2)
def s14a():  # it fires: the recoil, seen from the rooftops under its chin; the beam goes out to the right, where they stand
    stage('s14a', DAWN, (.0012, 60, .3), (.13, .10, .17), (1.05, .5, .2), when=3, out=None, exposure=.25, street=False, cars=False); CUR['power'] = 0.0; dim(lambda t: DARK); CUR['march'] = True; T = .34; f = unit(AIM['yeti']); O = Vector((*TURN, 0)); g = Titan('tortoise', O, FACE0, collar=BLUEC); k = lambda t: 0 if t < T else math.exp(-(t - T) * 3.2) * min(1, (t - T) * 22); on = lambda t: 0 if t < T else min(1, .35 + (t - T) * 9); rum = lambda t: (t > T) * .010
    pose = lambda t: add(ROAR, {'head': (-.10 + .30 * ramp(t, 0, T) - .34 * k(t) + rum(t) * sn(t * 91), rum(t) * sn(t * 83), 0), 'neck1': (.16 * ramp(t, 0, T) - .22 * k(t), 0, 0), 'torso': (.10 * ramp(t, 0, T) - .15 * k(t), 0, 0), 'jaw': (-.18 * ramp(t, .05, T) * (t < T) + .16 * on(t), 0, 0), 'armL': (-.3 * k(t), 0, .15 * k(t)), 'armR': (-.3 * k(t), 0, -.15 * k(t))}); mz = firing(g, lambda t: FACE0, pose, lambda t: O - f * 5.5 * (1 - math.exp(-max(0, t - T) * 2.4)) + Vector((0, 0, -2.2 * k(t))))
    hit = Vector((*RIVAL['yeti'], 92)) - f * 17; aim = (hit - mz(T)).normalized(); beam(lambda t: (mz(t) - f * .8 + Vector((0, 0, .1)), hit, on(t)), 3.0); o = ball(mz(0), 2.0, HOT); anim(o, lambda t: {'location': mz(t) - f * 1.6, 'scale': (max(.01, (1.7 - 1.35 * ramp(t, 0, T)) if t < T else 2.5 + .25 * sn(t * 97)),) * 3})
    p = light('POINT', mz(0), 0, (1, .55, .18), size=2.5); anim(p, lambda t: {'location': mz(t) + aim * 7}); fade(p.data, lambda t: 430000 * (1 - .9 * ramp(t, 0, T)) if t < T else 1.5e6 * (1 + .16 * sn(t * 97)) * (1 + 1.6 * k(t)))
    for i, d in enumerate((40, 95, 170)): q = light('POINT', mz(T) + aim * d, 0, (1, .50, .15), size=8); fade(q.data, lambda t: 1.5e6 * on(t) * (1 + .15 * sn(t * 89 + i)))
    steam(10, rel(O, FACE0, 0, -35, 12), (40, 40, 8), (9, 16), STEAM, 52, burst=T + .12); light('AREA', rel(O, FACE0, -120, 5, 90), 60000, (.4, .5, .9), rel(O, FACE0, 0, 0, 100), 40); anim_val(CUR.view_settings, 'exposure', lambda t: -.42 - .38 * on(t) * (.72 + .28 * math.exp(-max(0, t - T) * 5)))
    a, b = Vector((TURN[0] + 62, TURN[1] - 112, 78)), O + f * 34 + Vector((0, 0, 112)); unblock(a, b, 16); cam(a, b, 25, roll=.05, to=(a + Vector((-2, -5, -2)), b + f * 5 + Vector((0, 0, -1)), 24), t0=T, shake=lambda t: 3.2 * k(t) + .75 * on(t))
BASE12 = {'yeti': {'armL': (-.5, 0, .5), 'armR': (-.5, 0, -.5), 'jaw': (.25, 0, 0)}, 'hydra': {'jaw': (.2, 0, 0), 'jawL': (.3, 0, 0), 'jawR': (.25, 0, 0)}, 'mantis': {'armL': (-.8, 0, .3), 'armR': (-.8, 0, -.3), 'forearmL': (-.4, 0, 0), 'forearmR': (-.4, 0, 0)}}
def wound_mat():
    """Burnt hide: charred, split by glowing cracks, fading out at a ragged edge. The object's colour is its heat, 1 while the beam is on it."""
    def f(n):
        P = n.new('ShaderNodeTexCoord').outputs['Object']; h = n.new('ShaderNodeSeparateColor'); n.set(h.inputs[0], n.new('ShaderNodeObjectInfo').outputs['Color']); heat = h.outputs[0]; flat = n.new('ShaderNodeVectorMath', operation='MULTIPLY'); n.set(flat.inputs[0], P); flat.inputs[1].default_value = (1, 1, 0); r = n.new('ShaderNodeVectorMath', operation='LENGTH'); n.set(r.inputs[0], flat.outputs[0]); rho = r.outputs['Value']
        q = n.new('ShaderNodeVectorMath', operation='ADD'); w = n.new('ShaderNodeTexNoise'); n.set(w.inputs['Vector'], P); w.inputs['Scale'].default_value = 3; w.inputs['Detail'].default_value = 5; n.set(q.inputs[0], flat.outputs[0]); n.set(q.inputs[1], n.scale(w.outputs['Color'], .5)); blot = n.noise(P, 2.6, 6, .65)
        crack = n.rng(n.voro(q.outputs[0], 3.6).outputs['Distance'], .01, .10, 1, 0, smooth=True); core = n.rng(rho, .05, .42, 1, 0, smooth=True); live = n.math('MULTIPLY', crack, n.rng(rho, .30, .72, 1, .12, smooth=True)); hot = n.math('MULTIPLY', heat, n.math('ADD', live, n.math('MULTIPLY', core, n.math('MULTIPLY', n.math('POWER', heat, 3), .30))), clamp=True)
        e = n.new('ShaderNodeEmission'); n.set(e.inputs[0], n.mix(hot, (1, .10, .008), (1, .36, .05))); n.set(e.inputs[1], n.math('MULTIPLY', n.math('POWER', hot, 1.8), 7.0)); b = n.bsdf(Base_Color=(.012, .009, .008), Roughness=.95); add = n.new('ShaderNodeAddShader'); n.set(add.inputs[0], e.outputs[0]); n.set(add.inputs[1], b.outputs[0])
        mask = n.rng(n.math('ADD', rho, n.math('MULTIPLY', n.math('SUBTRACT', blot, .5), .9)), .34, .74, 1, 0, smooth=True); x = n.new('ShaderNodeMixShader'); n.set(x.inputs[0], mask); n.set(x.inputs[1], n.new('ShaderNodeBsdfTransparent').outputs[0]); g = n.new('ShaderNodeGroup'); g.node_tree = FOG; n.set(g.inputs[0], add.outputs[0]); n.set(x.inputs[2], g.outputs[0]); n.out(x.outputs[0], fog=False)   # haze on the burn only, never on the clear part around it
    return newmat('Wound', f)
class Struck:
    """A rival taking the beam in the chest: braced, driven back over its heels, still smoking afterwards."""
    def __init__(s, name, T, hold, back=16, seed=0, fall=None):
        s.n, s.T, s.hold, s.a = name, T, hold, AIM[name]; s.u = unit(s.a); s.R = Vector((*RIVAL[name], 0)); s.g = Titan(name, s.R, s.a - math.pi / 2); side = 1 if seed % 2 else -1
        def pose(t):
            v = t - T; k = 1 - math.exp(-max(0, v) * 3.4); j = math.exp(-max(0, v) * 3.0) * min(1, max(0, v) * 18); sh = (0 < v < hold) * sn(t * 88) * .03; brace = ramp(t, T - .6, T - .1) * (1 - k); dn = ramp(t, fall, fall + 1.0) if fall is not None else 0; flail = .25 * sn(v * 7) * math.exp(-max(0, v - .3) * 1.2) * k; hd = (-.34 * k - .40 * j + .16 * brace + .45 * dn + sh, side * (.38 * k - .1 * dn), .14 * side * k); jw = (.10 + .46 * k - .2 * dn, 0, 0); nk = (-.26 * k - .22 * j + .10 * brace + .3 * dn, side * .20 * k, 0)
            p = add(BASE12[name], {'torso': (-.30 * k - .20 * j + .14 * brace + .30 * dn + sh * .5, side * .24 * k, .07 * side * k), 'neck1': nk, 'neckL1': (nk[0] * .8, -nk[1], .3 * k), 'neckR1': (nk[0] * 1.1, nk[1], -.3 * k), 'head': hd, 'headL': (hd[0], -hd[1], hd[2]), 'headR': (hd[0] * .8, hd[1] * 1.3, -hd[2]), 'jaw': jw, 'jawL': jw, 'jawR': jw, 'armL': (-.75 * k - .5 * j + flail, 0, .85 * k), 'armR': (-.60 * k - .5 * j - flail, 0, -.85 * k), 'forearmL': (-.5 * k, 0, 0), 'forearmR': (-.5 * k, 0, 0), 'wingL': (0, .8 * k, 0), 'wingR': (0, -.8 * k, 0), 'hipL': (-.50 * k + .1 * dn, 0, 0), 'kneeL': (.60 * k + .5 * dn, 0, 0), 'hipR': (.16 * k - .5 * dn, 0, 0), 'kneeR': (.22 * k + .9 * dn, 0, 0), **{f'tail{i}': (0, .2 * side * k * sn(v * 4 - i * .5), 0) for i in range(1, 6)}})
            return {**p, 'loc': tuple(s.R + s.u * (back * k + 7 * dn) + Vector((0, 0, -3.5 * k - 15 * dn))), 'yaw': s.a - math.pi / 2 + side * .14 * k, 'lean': -.17 * k - .07 * j - .05 * dn}
        s.pose = pose; s.chest = {}
        for f, t in times(): q = pose(t); s.g.root.location = q.pop('loc'); s.g.root.rotation_euler = (q.pop('lean'), 0, q.pop('yaw')); s.g.set(q); s.chest[round(t, 4)] = s.g.P('torso').lerp(s.g.P('neck1'), .50) - s.u * 15.5
        s.g.play(pose)
    def at(s, t): return s.chest[min(s.chest, key=lambda q: abs(q - t))].copy()
    def splash(s, seed, n=4):
        """Fire that keeps bursting off its chest for as long as the beam is held there."""
        r = random.Random(seed)
        for i in range(n): s.puff(s.T + s.hold * (i + .3) / n, r.uniform(9, 13), seed + i, off=(r.uniform(-4, 4), r.uniform(-4, 4), r.uniform(-5, 7)))
    def puff(s, t0, k, seed, life=.45, kind='fire', off=(0, 0, 0)):
        """One burst that stays on the body as it is driven back, and is gone within a second."""
        o = fireball(s.at(t0), (k, k, k), t0, 0, seed, 1.6, kind=kind); o.animation_data_clear(); off = Vector(off)
        def f(t): u = max(0, t - t0); return {'color': (0 if t < t0 else math.exp(-max(0, u - life * .4) / (life * .35)), math.exp(-u * 1.8), 1, seed * 3 + u * 11), 'scale': (k * (.12 + .75 * (1 - math.exp(-u * 9)) + .45 * u),) * 3, 'location': s.at(t) - s.u * 1.5 + off * (1 + u) + Vector((0, 0, 14 * u))}
        anim(o, f); show([o], lambda t: t0 <= t < t0 + life * 3.2)
    def smoke(s, seed, fire=1.0, mark=True):
        """The mark it leaves: a burning wound that stays with the body, and smoke off it."""
        T = s.T; r = random.Random(seed)
        if mark: w = ball((0, 0, 0), 1, wound_mat(), 'wound', 5, rot=tuple(s.u.to_track_quat('Z', 'Y').to_euler())); anim(w, lambda t: {'location': s.at(t) - s.u * 1.7, 'scale': [max(.001, q * (t >= T)) * (.5 + .5 * ramp(t, T, T + s.hold)) ** e for q, e in ((9.5, 1), (9.5, 1), (3.6, 0))], 'color': ((t >= T) * (.42 + .58 * math.exp(-max(0, t - T - s.hold) * 1.1)), 0, 0, 1)})
        for i in range(int(150 * fire)):                                     # sparks and burning crumbs that spray off while it is held on them
            t0 = T + s.hold * r.random() ** .8; p = s.at(t0); sd = Vector((-s.u.y, s.u.x, 0)); z = .16 + .95 * r.random() ** 4; o = obj('chunk', prim('chunk', seed=i), p, sc=z, m=EMBER if i % 3 else None); ballistic(o, p, tuple(sd * r.gauss(0, 24) - s.u * r.uniform(-4, 30) + Vector((0, 0, r.uniform(-8, 34)))), t0, [r.uniform(-5, 5) for _ in range(3)], before=False, sc=z)
def swept(m, b, T_):
    """Where a beam from m ends when it points along bearing b: on the first thing in its way, or far out on the water."""
    n = [(d, p) for a, d, w, p in T_ if abs(b - a) < math.atan2(w, d)]
    if n: return min(n, key=lambda q: q[0])[1]
    return Vector((*TURN, 0)) + unit(b) * 640 + Vector((0, 0, 2))
def beam_light(mz, end, on, e=5.0e6):
    """What the beam lights up: the thing it is touching, and the air along the way."""
    c = light('POINT', (0, 0, 0), 0, (1, .52, .18), size=6); anim(c, lambda t: {'location': end(t) - (end(t) - mz(t)).normalized() * 15 + Vector((0, 0, 4))}); fade(c.data, lambda t: e * on(t) * (1 + .2 * sn(t * 97)))
    for i, k in enumerate((.35, .65)): q = light('POINT', (0, 0, 0), 0, (1, .50, .16), size=9); anim(q, lambda t: {'location': mz(t).lerp(end(t), k)}); fade(q.data, lambda t: e * .30 * on(t))
    hot = ball((0, 0, 0), 1, HOT); anim(hot, lambda t: {'location': end(t), 'scale': (max(.001, 3.4 * on(t) * (1 + .18 * sn(t * 83))),) * 3})
@shot(3.5)
def s14c():  # it hits them: the yeti first, into the block behind it, then the hydra, then the mantis
    stage('s14c', DAWN, (.0008, 80, .3), (.13, .11, .19), (1.05, .5, .2), when=3, out=None, exposure=.3, street=False, cars=False, live=True); CUR['power'] = 0.0; CUR['march'] = True; left = lambda t: DARK + .20 * ramp(t, 2.9, 4.0); dim(left); fade(sun(4.5).data, lambda t: 4.5 * left(t))
    TT = {'yeti': (.42, .80), 'hydra': (1.52, .62), 'mantis': (2.42, .60)}; OFF = 3.05; V_ = {n: Struck(n, *TT[n], back=b, seed=i) for i, (n, b) in enumerate((('yeti', 20), ('hydra', 15), ('mantis', 15)))}; a_ = AIM; keys = [(0, a_['yeti'] - .16), (.40, a_['yeti'] - .035), (1.22, a_['yeti'] + .035), (1.50, a_['hydra'] - .030), (2.12, a_['hydra'] + .025), (2.40, a_['mantis'] - .022), (3.05, a_['mantis'] + .03), (4, a_['mantis'] + .1)]
    b_ = lambda t: float(np.interp(t, [k for k, _ in keys], [v for _, v in keys])); on = lambda t: min(1, max(0, t - .10) * 12) * max(0, 1 - max(0, t - OFF) / .20); mz = lambda t: Vector((*TURN, 0)) + unit(b_(t)) * 27 + Vector((0, 0, 119)); end = lambda t: swept(mz(t), b_(t), [(a_[n], FAR[n], 24, V_[n].at(t) + Vector((0, 0, 0))) for n in V_]) + Vector((0, 0, 2.0 * sn(t * 9)))
    beam(lambda t: (mz(t), end(t), on(t)), 3.0); beam_light(mz, end, on)
    for i, (n, v) in enumerate(V_.items()):
        T, h = TT[n]; v.smoke(40 + i, mark=n != 'yeti'); v.splash(440 + i * 9, 3); p = v.at(T + .14); v.puff(T, 21, 420 + i * 7, .30, 'steamb' if n == 'yeti' else 'fire'); v.puff(T + .05, 17, 424 + i * 7, .55, off=(0, 0, 5)); explosion(p + v.u * 40 + Vector((0, 0, -66)), T + h * .95, (60, 62, 66)[i], 520 + i * 10)
        q = light('POINT', p - v.u * 26 + Vector((0, 0, 8)), 0, (1, .5, .16), size=10); fade(q.data, lambda t: 4.2e6 * (math.exp(-max(0, t - T) * 5) * (t >= T) + .30 * math.exp(-max(0, t - T - h) * 1.0) * (t >= T + h * .8)))
    x, y, k = BACKSTOP; W = VARIANTS[k]; e = empty((x, y, 0)); o = obj('tower', building(*W), (0, 0, 0), (0, 0, AIM['yeti'])); o.parent = e; Tc = .42 + .34; ax = Vector((-sn(AIM['yeti']), cs(AIM['yeti']), 0)); anim(e, lambda t: (lambda u: {'location': (x + V_['yeti'].u.x * 5 * ramp(t, Tc, Tc + .5), y + V_['yeti'].u.y * 5 * ramp(t, Tc, Tc + .5), -6.5 * u * u), 'rotation_euler': Matrix.Rotation(.06 * ramp(t, Tc, Tc + .25) + .085 * u * u, 3, ax).to_euler()})(max(0, t - Tc)))
    crash = Vector((x, y, 0)) - V_['yeti'].u * W[3] * .5; debris(110, crash + Vector((0, 0, 52)), 17, (.5, 3.0), CONC, Tc, 15, 33); steam(16, crash + Vector((0, 0, 40)), (17, 17, 18), (8, 14), DUST, 81, burst=Tc); steam(16, (x, y, 8), (34, 30, 7), (10, 18), DUST, 82, burst=Tc + .5)
    for x, y, v, b, d, z in TOWERS: obj('tower', building(*VARIANTS[v]), (x, y, 0), (0, 0, math.radians(b)))
    light('AREA', (560, 520, 260), 1.8e6, (.50, .62, 1), (330, 250, 95), 110); light('AREA', (110, -90, 220), 1.1e6, (.45, .55, .95), (300, 230, 80), 90); th = [TT[n][0] for n in TT]; anim_val(CUR.view_settings, 'exposure', lambda t: .30 - .62 * on(t) - .10 * hits(*th, decay=3)(t))
    a, b = (206, -146, 84), (276, 170, 84); [unblock(a, v.R + Vector((0, 0, 62)) - v.u * q, 34) for v in V_.values() for q in (0, 34)]; cam(a, b, 30, roll=-.03, to=((216, -132, 86), (302, 190, 85), 31), shake=lambda t: .8 * on(t) + hits(*th, size=2.6, decay=3.2)(t))
@shot(5)
def s14b():  # the whole square: the end of the sweep goes over the last of them and through the towers on the quay, then everything it touched goes up
    stage('s14b', DAWN, (.0007, 90, .3), (.13, .11, .19), (1.05, .5, .2), when=3, out='after', exposure=.35, cars=False, far=True, live=True); CUR['power'] = 0.0; CUR['march'] = True; left = lambda t: DARK + .40 * ramp(t, 2.6, 5.0); dim(left); fade(sun(4.5).data, lambda t: 4.5 * left(t)); O = Vector((*TURN, 0)); a_ = AIM; S1 = 1.35
    B = [(0, a_['hydra'] - .02), (.30, a_['mantis'] - .04), (.62, a_['mantis'] + .03), (S1, math.radians(54)), (6, math.radians(54))]; b_ = lambda t: float(np.interp(t, [k for k, _ in B], [v for _, v in B])); on = lambda t: max(0, 1 - max(0, t - S1) / .22)
    g = Titan('tortoise', O, FACE0, collar=BLUEC); f0 = a_['mantis']; tw = lambda t: b_(min(t, S1)) - f0; pose = lambda t: add(ROAR, {'torso': (.06, .30 * tw(t), 0), 'neck1': (.04, .32 * tw(t), 0), 'head': (.14 + .008 * sn(t * 91) * on(t) - .14 * ramp(t, S1 + .1, S1 + .7), .38 * tw(t), 0), 'jaw': (-.3 * ramp(t, S1 + .2, S1 + .9), 0, 0)}); mz = firing(g, lambda t: f0 + math.pi / 2, pose, lambda t: O)
    V_ = {'yeti': Struck('yeti', -2.4, .8, 20, 0, fall=1.5), 'hydra': Struck('hydra', -.55, .75, 15, 1, fall=1.9), 'mantis': Struck('mantis', .27, .42, 17, 2, fall=2.3)}; T_ = [(a_[n], FAR[n], 24) for n in V_]; TW = []
    for x, y, v, bd, d, z in TOWERS: a = math.radians(bd); W = VARIANTS[v]; th = next((t for _, t in times() if b_(t) >= a - .02), 1); TW.append((Vector((x, y, 0)), W, th, a, z, d))
    end = lambda t: swept(mz(t), b_(t), [(a, d, w, V_[n].at(t)) for n, (a, d, w) in zip(V_, T_)] + [(a, d - W[3] * .45, W[2] * .52, P - unit(a) * W[3] * .5 + Vector((0, 0, z))) for P, W, th, a, z, d in TW]); beam(lambda t: (mz(t) - (end(t) - mz(t)).normalized() * .5, end(t), on(t)), 3.2); beam_light(mz, end, on)
    for i, (P, W, th, a, z, d) in enumerate(TW):
        cut_tower(W, P, z, .16, th, a, tuple(unit(a + 1.05).xy)); front = P - unit(a) * W[3] * .5; fireball(front + Vector((0, 0, z)), (15, 15, 13), th, 5, 300 + i, .9); spill_(front + Vector((0, 0, z)), th, 21 + i)
    V_['mantis'].smoke(47, mark=False); V_['hydra'].smoke(48, .6); V_['yeti'].smoke(49, .3, mark=False); V_['mantis'].puff(.27, 20, 460, .5); V_['mantis'].splash(462, 3); rubble(160, (BACKSTOP[0] - 26, BACKSTOP[0] + 26), (BACKSTOP[1] - 26, BACKSTOP[1] + 26), (.8, 5.5), 9)
    boom = [(V_['yeti'].R + unit(a_['yeti'] + .5) * 52, 1.50, 96), (V_['hydra'].R + Vector((22, 50, 0)), 1.68, 112), (V_['mantis'].R + Vector((20, 46, 0)), 1.90, 120)] + [(P + Vector((0, -W[3] * .3, 0)), 2.08 + .17 * i, (104, 84, 96)[i]) for i, (P, W, *_) in enumerate(TW)] + [(Vector((282, 330, 0)), 2.55, 110)]
    for i, (P, tb, sz) in enumerate(boom):
        explosion(P, tb, sz, 500 + i * 10); q = light('POINT', P + Vector((-6, -52, 46)), 0, (1, .46, .13), size=14); fade(q.data, lambda t: 2.4e6 * (t > tb) * (.26 + .74 * math.exp(-max(0, t - tb) * 1.9)) * min(1, max(0, t - tb) * 12))
    bl = lambda t: sum(math.exp(-(t - tb) * 2.4) for _, tb, _ in boom if t >= tb); light('AREA', (560, 640, 280), 1.6e6, (.55, .66, 1), (320, 250, 95), 100); light('AREA', (-250, -80, 210), 6e5, (.4, .55, 1), tuple(O + Vector((0, 0, 95))), 60); light('AREA', (150, -330, 330), 2.2e6, (.35, .48, .9), (200, 160, 0), 180)
    anim_val(CUR.view_settings, 'exposure', lambda t: .35 - .75 * on(t) - .18 * min(2.4, bl(t))); a, b = (196, -290, 122), (176, 240, 74); unblock(a, b, 60); unblock(a, (*TURN, 60), 30); unblock(a, (424, 352, 60), 30); cam(a, b, 31, roll=-.02, to=((190, -274, 118), (184, 240, 78), 31), shake=lambda t: .9 * on(t) + 1.7 * bl(t))

# ---------- the street afterwards ----------
@shot(3)
def s16a():  # the dust thins and there is something alive under the fallen road
    stage('s16a', DAWN, (.0036, 70, .35), (.17, .12, .17), (1.0, .48, .2), when=4, out=None, exposure=.05); CUR['march'] = True; g = Titan('butterback', CUB, CUBYAW, 46 / 9.67); up = lambda t: ramp(t, .5, 2.0); g.play(lambda t: add(scared(t), {'head': (.40 * (1 - up(t)), -.12 * (1 - up(t)), 0)})); rain(500, (-14, 40), (-156, -100), 44); X = CUB[0] - 9
    steam(26, (2 + X, -134, 5), (17, 7, 4.5), (4, 9), DUST, 61, burst=-1.2, clear=3.4); steam(18, (-6 + X, -146, 3), (13, 4, 2.5), (3, 6), DUST, 62, burst=-1.0, clear=2.8); sun(4.5); light('AREA', (-24 + X, -178, 30), 42000, (.62, .74, 1), (4 + X, -128, 14), 18); p = light('POINT', (-19, -146, 26), 0, (1, .46, .14), size=6); fade(p.data, lambda t: 90000 * math.exp(-t * 1.1) * (1 + .2 * sn(t * 41))); cam((-6, -161, 2.0), (3 + X, -126, 12.5), 33, roll=-.02, to=((-5, -158, 2.0), (3 + X, -126, 13.2), 35), shake=lambda t: .10 * math.exp(-t * 1.5))
WAIT = (.6, -163.2)                                                          # where the child ends up, in front of the cub
@shot(6)
def s16():  # butter rain, child and cub, and what is coming up the street behind them
    stage('s16', DAWN, (.0036, 70, .35), (.17, .12, .17), (1.0, .48, .2), when=4, out='after', exposure=.1); CUR['march'] = True; g = Titan('butterback', CUB, CUBYAW, 46 / 9.67); g.play(lambda t: scared(t)); c, he = person(WAIT[0] - 3.4, WAIT[1] - 9.2, 1.2, math.pi - .28, RED, hood=True, bowl=True); stroll(c, (WAIT[0] - 2.5, WAIT[1] - 4.8), -.5, .41, .42); lookup(he, .05, .4, 1, 4)
    w = Titan('tortoise', (*TURN, 0), 0, collar=BLUEC); w.play(lambda t: (lambda p, d, z: {**p, 'loc': (-12, 112 - d, z), 'yaw': 0})(*walk(t, 3.2, 11, 14, .2)))
    rain(900, (-24, 44), (-174, -100), 44); steam(9, (0, -90, 8), (28, 7, 4), (7, 15), STEAM); sun(4.5); light('AREA', (-16, -180, 30), 42000, (.62, .74, 1), (12, -128, 14), 18); cam((-5.4, -181.4, 1.15), (7.5, -128, 11.2), 21.5, to=((-4.6, -178, 1.1), (8, -128, 11.8), 22.5))
FOOTING = (-27, -86)                                                         # where it stands on one leg, behind the fallen road, for the rest of the scene
def astride(yaw, reach, lift, rz=-2.0, pitch=0.0, lean=0.0):
    """It stands on its right leg at FOOTING, turned to yaw, with the left foot reach metres in front of the right one and lift metres above the road; lean moves the hips that far towards the left foot."""
    return {**leg('L', reach - lean, lift, rz, pitch), **leg('R', -lean, 0, rz), 'loc': (FOOTING[0] + 13.5 * cs(yaw) + lean * sn(yaw), FOOTING[1] + 13.5 * sn(yaw) - lean * cs(yaw), rz), 'yaw': yaw}
@shot(5)
def s18():  # the foot stops
    stage('s18', DAWN, (.0026, 70, .25), (.13, .1, .17), (1.0, .47, .19), when=4, out=None, exposure=.15); CUR['march'] = True; T = 2.3; g = Titan('tortoise', (*FOOTING, 0), .45, collar=REDC); shake = lambda t: (t > T) * math.exp(-(t - T) * .5)
    def over(t):                                                             # round from the side, over the cub, down, and held there, trembling
        a, b = ramp(t, -.6, 1.25), min(1, max(0, (t - 1.05) / (T - 1.05))); p = astride(.02 + .40 * a, 38 + 10 * a, 45 + 11 * ramp(t, -.8, 1.0) - 13.5 * b ** 1.7 + .22 * sn(t * 36) * shake(t), -2.2 - .8 * b, .10 - .10 * b + .016 * sn(t * 38) * shake(t), 5 + 3 * b)
        return {**p, 'torso': (-.10, -.10 * a, 0), 'neck1': (.30, 0, 0), 'head': (.50, 0, 0), 'jaw': (.08, 0, 0), 'armL': (-.15, 0, .30), 'armR': (-.10, 0, -.45)}
    g.play(over); cub = Titan('butterback', CUB, CUBYAW, 46 / 9.67); cub.play(lambda t: scared(t, 1 + t)); c, he = person(*WAIT, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .3, .95, .1, 1.3); r = random.Random(5)
    for i in range(70): p = (r.uniform(-9, 11), r.uniform(-126, -106), r.uniform(34, 40)); s = r.uniform(.08, .5); ballistic(obj('grit', prim('chunk', seed=i % 6), p, sc=s, m=CONC), p, (0, 0, 0), T + r.uniform(-.1, 2.4), [r.uniform(-3, 3) for _ in range(3)], before=False, sc=s)
    steam(10, (0, -80, 12), (28, 6, 6), (8, 15), STEAM); s = sun(4.5); fade(s.data, lambda t: 4.5 - 2.6 * ramp(t, .6, T)); light('AREA', (-22, -166, 20), 26000, (.55, .7, 1), (0, -118, 44), 14); light('AREA', (4, -140, 3), 26000, (1, .58, .28), (2, -112, 36), 8); cam((-.9, -174.0, .9), (2.5, -110, 26.0), 14.6, roll=.03, shake=hits(T, size=.7, decay=2.5))
@shot(6)
def s20():  # it sets the foot down beside them
    stage('s20', DAWN, (.0023, 60, .22), (.15, .125, .17), (.88, .47, .25), when=4, out=None, exposure=.1); CUR['march'] = True; T = 1.5; g = Titan('tortoise', (*FOOTING, 0), .1, collar=BLUEC)
    def aside(t):                                                            # off the cub to its left, then down onto the road beside it
        a, b = ramp(t, -.7, .85), min(1, max(0, (t - .35) / (T - .35))); p = astride(.30 - .65 * a, 46 - 20 * a, 43 * (1 - b ** 1.9), -2.6 - .9 * b - 1.6 * hits(T, decay=2.5)(t), .10 * (1 - b), 7 + 5 * b)
        return {**p, **add({'torso': (-.06 + .22 * ramp(t, 1.0, 3.2), 0, 0), 'neck1': (.25, 0, 0), 'head': (.42 + .1 * ramp(t, 2.6, 4.4), .2 * ramp(t, 2.6, 4.4), 0), 'jaw': (.08, 0, 0)}, mul({k: v for k, v in breathe(t).items() if not k.startswith(('hip', 'knee', 'ankle'))}, .6))}
    g.play(aside)
    cub = Titan('butterback', CUB, CUBYAW, 46 / 9.67); cub.play(lambda t: add(mul(scared(t, 1 - ramp(t, 1, 3)), 1), {'head': (-.12 * ramp(t, 2, 4), .3 * ramp(t, 2, 4), 0)})); c, he = person(*WAIT, 1.2, math.pi, RED, hood=True, bowl=True); lookup(he, .1, .75, 1.6, 4)
    rain(700, (-40, 40), (-168, -100), 44); steam(18, (-12, -124, 2), (13, 7, 2), (2.5, 6), DUST, burst=T, clear=4.5); cracked_road((-12, -123), 11, 12.5, T, 30, 12, (.10, .34), (1.6, 3.6)); debris(60, (-12, -125, 0), 11, (.12, .7), CONC, T, 10, 4); sun(6); light('AREA', (-26, -178, 34), 34000, (.62, .74, 1), (2, -118, 18), 22); cam((-.5, -174.0, .95), (0, -112, 25.0), 14.8, to=((0, -173.5, 1.0), (-1, -118, 14.5), 17.5), t0=.1, t1=2.4, shake=hits(T, size=1.6, decay=3))
LINEUP = {'tortoise': (-68, 292, .30), 'hydra': (-26, 388, .10), 'mantis': (35, 388, -.10), 'yeti': (72, 292, -.30)}     # same left-to-right order as src/ui/title-menu.css
@shot(6)
def s21():  # sunrise, the four of them in the square it all happened in; edit.py dissolves it into pixels
    globals()['FURK'] = 1
    stage('s21', DAWN, (.0010, 42, .1), (.2, .12, .22), (1.15, .5, .18), when=5, out='after', exposure=.1, street=False, skip=lambda x, y: y > 80 and min(math.hypot(x - a, y - b) for a, b, _ in LINEUP.values()) < 34); CUR['march'] = True
    for i, (n, (x, y, w)) in enumerate(LINEUP.items()): g = Titan(n, (x, y, 0), w, collar=BLUEC if n == 'tortoise' else None); g.play(lambda t: add(breathe(t + i * 1.7, 1.4), {'jaw': (.12, 0, 0)}, {'armL': (-.35, 0, .3), 'armR': (-.35, 0, -.3)} if n == 'yeti' else {}))
    for i, (x, y, *_) in enumerate(TOWERS + [BACKSTOP]): steam(8, (x, y, 66 if i < 3 else 14), (12, 12, 20), (12, 22), DUST, 90 + i, rise=2)
    steam(20, (0, 330, 7), (120, 26, 4), (10, 20), STEAM); sun(5.5); light('AREA', (0, 90, 120), 1.5e6, (.66, .73, 1), (0, 330, 90), 90); cam((3, 46, 6), (2, 330, 84), 23, to=((3, 46, 6), (2, 330, 84), 22.2), t1=3)
S = {k: S[k] for k in sorted(S)}
