# One set for the whole film. Every street-level shot is a camera on this set, so people, cars and buildings stay where they were. Loaded after hyper_approach.py.
#
#   y -224..-156  the queue, x=14, facing the sea; the soup truck at its head (19.6, -150); the child at its tail
#   y  -92        the elevated road across the street: standing until the blast, fallen on the cub afterwards
#   y  37         where the foot comes down; the titan stands over it at (0, 55), then backs out to TURN (0, 100)
#   y  62..417    the harbour square, |x| < 92, with waterfront blocks either side; the three rivals stand among the blocks to the east
#   y  418, 1400  the quay, and the bridge out in the bay
STAND, TURN = (0, 55), (0, 100)
RIVAL = {'yeti': (218, 138), 'hydra': (330, 240), 'mantis': (436, 352)}
QUEUE_Y, TRUCK = -224, (19.7, -150)

# ---------- who is there ----------
_r = random.Random(2)
QUEUE = [(14 + sn(i * .5) * .5 + _r.uniform(-.3, .3), QUEUE_Y + i * 1.5, _r.uniform(1.55, 1.85), math.pi + _r.uniform(-.3, .3)) for i in range(46)]
OTHERS = [(-17.2, -212.5, 1.74, 3.0), (-16.1, -211.6, 1.62, 3.4), (-18.0, -199, 1.80, 3.1), (-15.4, -190, 1.68, 3.3), (-14.6, -188.8, 1.77, 2.95), (-17.6, -176, 1.70, 3.2), (6.5, -181, 1.72, 3.05), (5.2, -180.2, 1.6, 3.3)]
CHILD, ASIDE, AHEAD = (12.7, -225.8), (10.95, -224.8), (8.35, -219.4)            # the child: in line, one pace out of it to look, and further up the street
def crowd_(place=lambda i, x, y: (x, y), look=None, walk=lambda i, x, y: None, child=None, clook=None, cwalk=None):
    """Everybody. place(i, x, y) says where they stand when the shot starts, look(i) -> (from, to, start, end) is a head going up, walk(i, x, y) -> stroll() arguments for those who walk. child: (x, y, yaw), with cwalk the same for the child."""
    out = []
    for i, (x, y, h, w) in enumerate(QUEUE + OTHERS):
        x, y = place(i, x, y); e, he = person(x, y, h, w, seed=i); go = walk(i, x, y); lookup(he, *look(i)) if look else None; stroll(e, **go) if go else None; out.append((e, he))
    if child: e, he = person(*child[:2], 1.2, child[2], RED, hood=True, bowl=True); lookup(he, *(clook or (.0, .1, 1, 2))); stroll(e, **cwalk) if cwalk else None; out.append((e, he))
    return out

# ---------- what is there ----------
def bevelled(size, w, m, name):
    key = f'{name} {size}'
    if key not in bpy.data.meshes: bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector([a * b for a, b in zip(v.co, size)])) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=w, segments=3, affect='EDGES', profile=.6); me = bpy.data.meshes.new(key); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(m)
    return bpy.data.meshes[key]
def truck(x, y, yaw=0.0, on=True):
    """The soup truck: a boxy old kitchen van with its hatch open to the queue (-X side)."""
    body = newmat('Truck paint', paint((.16, .19, .15))); trim = newmat('Truck trim', paint((.05, .052, .055))); dark = newmat('Truck glass', lambda n: n.out(n.bsdf(Base_Color=(.01, .012, .014), Roughness=.06, Coat_Weight=1.0).outputs[0])); tyre = newmat('Tyre rubber', lambda n: n.out(n.bsdf(Base_Color=(.014, .014, .014), Roughness=.8).outputs[0])); inner = newmat('Truck kitchen', lambda n: n.out(n.bsdf(Base_Color=(.55, .42, .28), Roughness=.6, Emission_Color=(1, .62, .30), Emission_Strength=5.0 if on else .0).outputs[0]))
    with grab((x, y, 0)) as e:
        def b(c, s, m, w=.06, rot=(0, 0, 0)): return obj('truck', bevelled(s, w, m, 'truck ' + m.name), (x + c[0], y + c[1], c[2]), rot)
        b((0, -.6, 2.55), (2.35, 5.0, 2.7), body, .16); b((0, 2.75, 1.75), (2.2, 1.75, 1.75), body, .22); b((0, 3.75, 1.15), (2.1, .8, .95), body, .16); b((0, 3.30, 2.12), (1.95, .55, .78), dark, .10, (.42, 0, 0)); [b((s * 1.09, 2.75, 2.08), (.06, 1.15, .66), dark, .02) for s in (-1, 1)]
        b((0, .2, .72), (2.0, 7.4, .28), trim, .05); b((0, 4.22, .72), (2.3, .22, .30), trim, .06); [b((s * .82, 4.17, 1.12), (.26, .10, .26), newmat('Headlamp', lambda n: n.out(n.bsdf(Base_Color=(.55, .55, .52), Roughness=.08, Coat_Weight=1.0).outputs[0])), .05) for s in (-1, 1)]; [b((0, -.6, z), (2.40, 5.04, .07), trim, .02) for z in (1.42, 3.72)]
        b((-1.16, -.7, 2.62), (.10, 2.9, 1.15), inner, .02); b((-1.35, -.7, 1.98), (.62, 3.1, .07), trim, .02); b((-1.75, -.7, 3.62), (1.35, 3.1, .06), trim, .02, (0, .30, 0)); [rod((x - 1.2, y - .7 + s * 1.5, 3.1), (x - 2.25, y - .7 + s * 1.5, 3.75), .02, STEEL) for s in (-1, 1)]; b((.5, -2.2, 4.05), (.5, .5, .5), trim, .05)
        for wy in (-2.0, 2.75):
            for s in (-1, 1): obj('wheel', prim('cone', a=1, b=1), (x + s * .98, y + wy, .46), (0, math.pi / 2, 0), (.46, .46, .30), tyre); obj('hub', prim('cone', a=1, b=.7), (x + s * 1.10, y + wy, .46), (0, math.pi / 2, 0), (.24, .24, .12), STEEL)
    e.rotation_euler = (0, 0, yaw)
    if on: light('AREA', (x - 1.7, y - .7, 2.75), 1500, (1, .66, .36), (x - 7, y - 4, 1), 2.4)
    return e
_c = random.Random(17)
PARKED = [(s * _c.uniform(21.6, 23.2), y + _c.uniform(-2, 2), (0 if s > 0 else math.pi) + _c.uniform(-.09, .09), k + (s > 0) * 3) for s in (-1, 1) for k, y in enumerate(range(-238, 62, 13)) if _c.random() < .62 and not (s > 0 and abs(y - TRUCK[1]) < 12)] + [(-6.5, -44, .5, 1), (8.5, -8, 2.7, 4), (-9, 18, .2, 2), (5, 52, 2.9, 6), (15, 24, .5, 5), (-17, 40, 1.9, 0)]
SQUARE = [(x, y, _c.uniform(0, 6.2), i + 2) for i, (x, y) in enumerate([(_c.choice((-1, 1)) * _c.uniform(30, 66), _c.uniform(88, 385)) for _ in range(20)])]
HIT = (9.1, 37.5)                                                           # where the first foot lands
def cars_(when, bounce=None, skip=lambda x, y: False):
    """The same parked cars everywhere; after the footfall the ones around it lie where it threw them."""
    for x, y, w, k in PARKED + SQUARE:
        if skip(x, y): continue
        d = math.hypot(x - HIT[0], y - HIT[1]); z, tilt = 0, (0, 0)
        if when >= 3 and d < 34: a = math.atan2(y - HIT[1], x - HIT[0]); x, y, w = HIT[0] + cs(a) * (d + 9), HIT[1] + sn(a) * (d + 8), w + 1.1; tilt = (0, (math.pi if k % 3 == 0 else 1.45 if k % 3 == 1 else .1)); z = 1.42 if k % 3 == 0 else .9 if k % 3 == 1 else 0
        if bounce:
            with grab((x, y, z)) as e: car(x, y, z, yaw=w, tilt=tilt, col=k)
            anim(e, lambda t: bounce(t, x, y, z, k))
        else: car(x, y, z, yaw=w, tilt=tilt, col=k)
def overpass():
    """The elevated road, still up: the span that later lies on the cub (see ruins)."""
    deck((0, -92, 17.4), 77, (0, 0, 0)); _cube((0, -92, 17.9), (77, 8.5, 2.6), CONC, name='core'); [_cube((0, -92 + s * 4.23, 19.1), (76, .34, .9), CONC, name='parapet') for s in (-1, 1)]; [cube((x, -92 + s * 2.4, 7.6), (2.7, 2.6, 15.6), CONC, name='pier') for x in (-27.6, 27.6) for s in (-1, 1)]; [cube((x, -92, 14.9), (3.4, 9.2, 1.9), CONC, name='pier cap') for x in (-27.6, 27.6)]
PRINTS = []                                                                  # filled by the walk up to the street (s07c)
def waterfront(far=False):
    clear = lambda x, y: min(math.hypot(x - a, y - b) for a, b in RIVAL.values()) > 47
    for o in list(CUR.collection.objects):
        if o.name.startswith('building') and o.location.y > 66: bpy.data.objects.remove(o, do_unlink=True)      # city() runs its outer rows down to the water; the waterfront has its own blocks
    district(lambda x, y: abs(x) > 92 and y < 392 and clear(x, y), (-700, 760), (96, 404), 6, lambda x, y: 58, ground=False)
    cube((0, -170, -.60), (4400, 1180, 1), WET, name='street far'); cube((0, 418.6, -6.2), (4400, 3.2, 12), CONC, name='quay'); cube((0, 414.5, .12), (4400, 5.0, .42), PAVE, name='quay edge'); _cube((0, 238, -.03), (190, 350, .12), newmat('Harbour square', square), name='harbour square'); [cube((x, 417.8, .35), (1.1, 1.1, .8), STEEL, name='bollard') for x in range(-170, 171, 17)]
    if far: district(lambda x, y: abs(x) > 440, (-1100, 1100), (-560, 60), 21, ground=False)
def stage(name, w=DAWN, fog=(.0016, 60, .25), fc=(.15, .125, .17), fg=(.85, .44, .2), when=0, exposure=0, over='ruins', out='whole', cars=True, bounce=None, skip=lambda x, y: False, far=False, street=True, marks=True):
    """when: 0 dawn, 1 ashore, 2 crossing, 3 the foot is down, 4 after the blast. out: the bridge (whole, after, None)."""
    base(name, w, fog, fc, fg, exposure=exposure); waterfront(far); lamps(when == 0, range(-420, 60, 45)); lamps(False, range(80, 400, 36)); [obj('street lamp', scan_mesh('street_lamp_01'), (x, 409, 0), (0, 0, x), 1.75) for x in range(-150, 151, 30) if abs(x) > 26]
    if out == 'whole': bridge()
    elif out == 'after': bridge_after()
    if street: truck(*TRUCK, on=when < 3); overpass() if when < 4 else ruins()
    if cars: cars_(when, bounce, skip)
    if marks and when >= 3: cracked_road(HIT, 11, 12.5, -9, 38, 3); cracked_road((-9.1, 55), 11, 12.5, -9, 34, 6)
    if marks and when >= 2: [cracked_road(p, 11, 12.5, -9, 24, 9 + i, (.10, .34), (1.6, 3.6)) for i, p in enumerate(PRINTS)]

# ---------- shots ----------
@shot(6)
def s01():  # the queue; at the end of their street, the lit bridge, until its lights go out
    stage('s01', BLUE, (.0030, 36, .10), (.075, .095, .16), (.5, .27, .15), when=0); T0 = lambda i: 3.3 + abs(i - 1) * .055
    glow = newmat('Bridge lamp', lambda n: n.out(n.bsdf(Base_Color=(0, 0, 0), Emission_Color=(1, .66, .34), Emission_Strength=60).outputs[0], fog=False)); [show([ball((i * 12.0, 1389, 52.5), .85, glow, 'bridge lamp', 2)], lambda t: t < T0(i)) for i in range(-19, 20)]
    r = random.Random(41); late = [r.uniform(-.14, .14) for _ in range(46)]                                                    # the queue moves up by one place: two short steps each, from the truck back to the child
    crowd_(lambda i, x, y: (x, y - .55 * (i < 46)), walk=lambda i, x, y: dict(to=(x, y + .55), t0=4.45 - i * .08 + late[i], step=.30, tempo=.37) if i < 46 else None, child=(CHILD[0], CHILD[1] - .55, math.pi), cwalk=dict(to=CHILD, t0=4.7, step=.20, tempo=.27), clook=(-.1, -.1, 0, 1))
    cam((8.2, -241, 2.0), (4.5, -88, 11.0), 32, to=((9.2, -234, 1.8), (4.5, -88, 10.0), 32))
@shot(4)
def s03():  # at the child's height, among the same people: heads lift, all of them out to sea, and the child steps out of line to look
    stage('s03', DAWN, (.0030, 34, .05), (.15, .125, .17), (.70, .37, .18), when=0, exposure=.05); s = sun(4); fade(s.data, lambda t: 2.4 + 1.6 * ramp(t, .5, 4)); order = {0: 1.0, 1: .55, 2: 1.3, 3: .8, 4: .4}
    crowd_(look=lambda i: (-.40, .10 + .02 * (i % 3), order.get(i, .5 + (i * 7 % 11) * .13), order.get(i, .5 + (i * 7 % 11) * .13) + .8), child=(*CHILD, math.pi), cwalk=dict(to=ASIDE, t0=1.25, step=.42, tempo=.36), clook=(-.34, .14, 1.0, 1.9))
    steam(9, (0, 1490, 26), (150, 12, 6), (26, 48), STEAM, rise=.6); light('AREA', (4, -234, 4), 260, (.75, .84, 1), (12, -224, 1.2), 3); cam((9.9, -233.4, 1.02), (11.2, -222, 1.62), 50, focus=9.0, f=2.2, to=((9.5, -232.6, 1.02), (10.6, -222, 1.66), 52))
@shot(4)
def s06():  # from behind the same people: what they are looking at is coming up behind the bridge
    stage('s06', DAWN, (.0030, 34, .05), (.15, .125, .17), (.62, .34, .18), when=0, exposure=-.10); g = Titan('tortoise', (0, 1620, -27), .12, collar=BLUEC)
    def go(t): p, d, z = walk(t, ph=.1); return {**p, 'loc': (-6 - d * .1, 1610 - d, -27 + z), 'yaw': .10}
    g.play(go); out_ = {0: (11.0, -221.8, -1.2), 2: (10.2, -216.6, -2.2), 4: (12.0, -215.2, -.9), 7: (9.0, -209.6, -1.9), 9: (12.3, -208.2, .3), 12: (10.4, -202.4, -1.4), 16: (8.6, -195.6, -.4), 21: (10.2, -189.0, .5)}     # who leaves the queue: to where, from when
    crowd_(look=lambda i: (.03, .10, .4 + (i % 7) * .2, 2.2 + (i % 5) * .2), walk=lambda i, x, y: dict(to=out_[i][:2], t0=out_[i][2], step=.60 + .01 * (i % 5), tempo=.50 + .01 * (i % 4)) if i in out_ else None, child=(*ASIDE, math.pi), cwalk=dict(to=AHEAD, t0=-1.5, step=.43, tempo=.33), clook=(.04, .14, .4, 1.8))
    steam(9, (0, 1490, 26), (150, 12, 6), (26, 48), STEAM, rise=.6); sun(3.8); light('AREA', (-10, -236, 8), 2600, (.8, .85, 1), (4, -218, 3), 6)
    cam((7.0, -241, 1.9), (-9, 1400, 74), 60, focus=60, f=5.6, to=((6.7, -239.5, 1.9), (-5, 1400, 76), 67))
@shot(5)
def s07c():  # across the square: from behind its legs, their street, the elevated road and the truck still lit
    P, ph = 3.0, .34; ST = steps(P, ph); Y0 = 128.4; W = lambda t: walk(t, P, 11, 14, ph); foot = lambda q: ((13.5 if ((q / P + ph) % 1) < .25 or ((q / P + ph) % 1) > .75 else -13.5), Y0 - W(q)[1] - 15.4); PRINTS[:] = []
    jolt = lambda t, x, y, z, k: (lambda q: {'location': (x, y, z + 1.1 * q * hits(*ST, decay=6)(t) * abs(sn(t * 15 + k))), 'rotation_euler': (.05 * q * hits(*ST, decay=5)(t) * sn(t * 17 + k), 0, 0)})(30 / (30 + math.hypot(x, y - Y0 + W(t)[1])))
    stage('s07c', DAWN, (.0014, 46, .08), (.16, .135, .19), (.85, .44, .2), when=1, out=None, exposure=.12, bounce=jolt, skip=lambda x, y: abs(x) < 24 and 28 < y < 150); CUR['march'] = True; r = random.Random(11); g = Titan('tortoise', (0, Y0, 0), 0, collar=BLUEC)
    g.play(lambda t: (lambda p, d, z: {**p, **{f'tail{i}': (.05, .13 * sn(t * 2.1 - i * .5), 0) for i in range(1, 6)}, 'loc': (0, Y0 - d, z), 'yaw': 0})(*W(t)))
    crowd_(lambda i, x, y: scatter(i, x, y, .33), child=(*AHEAD, math.pi), clook=(.14, .3, .2, 4))
    for i, q in enumerate([-1.0] + ST[:4]): x0, y0 = foot(q); PRINTS.append((x0, y0)); cracked_road((x0, y0), 11, 12.5, q, 26, 3 + i, (.10, .34), (1.6, 3.6)); debris(50, (x0, y0, 0), 13, (.2, 1.3), CONC, q, 9, 9 + i) if q > 0 else None
    sun(4.6); light('AREA', (0, 34, 26), 42000, (1, .86, .72), (0, -10, 1), 14); light('AREA', (-30, 190, 60), 160000, (1, .80, .66), (0, 70, 25), 30); cam((-5, 206, 9.5), (-1, -60, 21), 32, roll=.015, to=((-3, 184, 9.0), (-1, -70, 21), 36), shake=hits(*ST, size=1.1, decay=4))
def scatter(i, x, y, k):
    """How far person i has drifted back from the queue: k=0 in line, k=1 a loose crowd backing up the street."""
    r = random.Random(100 + min(i, 52)); return x - k * r.uniform(1, 11) * (1 if x > 0 else -.6), y - k * r.uniform(0, 7) - k * (y - QUEUE_Y) * .18 * (i < 46)
def spread(k, gap=.95):
    """Where everybody stands at scatter k, with nobody inside anybody else."""
    P = [list(scatter(i, *p[:2], k)) for i, p in enumerate(QUEUE + OTHERS)]
    for _ in range(60):
        for a in range(len(P)):
            for b in range(a):
                dx, dy = P[a][0] - P[b][0], P[a][1] - P[b][1]; d = math.hypot(dx, dy) or .01
                if d < gap: q = (gap - d) / d * .5; P[a][0] += dx * q; P[a][1] += dy * q; P[b][0] -= dx * q; P[b][1] -= dy * q
    return P
