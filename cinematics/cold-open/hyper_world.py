# Photoreal world: scanned sky, wet asphalt with puddles, buildings with real window reveals, broken concrete, volumetric dust.
# exec'd by hyper.py after blockout.py and hyper_titan.py; redefines their helpers so every shot picks the upgrade up.

# ---------- sky ----------
def sky(name, strength, gamma, tint, haze=1.0, sat=1.0):
    w = bpy.data.worlds.new(name + ' scan'); w.use_nodes = True; n = NT(w); tc = n.new('ShaderNodeTexCoord').outputs['Generated']; m = n.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, math.radians(-120.9)); n.set(m.inputs[0], tc); e = n.new('ShaderNodeTexEnvironment', image=bpy.data.images.load(f'{ASSETS}/belfast_sunset_puresky/sky.hdr', check_existing=True)); n.set(e.inputs[0], m.outputs[0])
    g = n.new('ShaderNodeGamma'); n.set(g.inputs[0], e.outputs[0]); g.inputs[1].default_value = gamma; h = n.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; n.set(h.inputs['Color'], g.outputs[0]); c = n.mix(1, h.outputs[0], tint, 'MULTIPLY'); sc = n.new('ShaderNodeVectorMath', operation='SCALE'); n.set(sc.inputs[0], c); sc.inputs['Scale'].default_value = strength
    s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], tc); dot = n.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); n.set(dot.inputs[0], tc); dot.inputs[1].default_value = SUN; glow = n.math('POWER', n.math('MAXIMUM', dot.outputs['Value'], 0), 11); fogc = n.mix(glow, n.attr('fog_c', 'VIEW_LAYER').outputs['Color'], n.attr('fog_g', 'VIEW_LAYER').outputs['Color'])
    k = n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', n.math('MAXIMUM', s.outputs[2], 0), -9)), haze); lp = n.new('ShaderNodeLightPath'); k = n.math('MULTIPLY', k, lp.outputs['Is Camera Ray']); b = n.new('ShaderNodeBackground'); n.set(b.inputs[0], n.mix(k, sc.outputs[0], fogc)); o = n.new('ShaderNodeOutputWorld'); n.l.new(b.outputs[0], o.inputs[0]); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 512; return w
DAWN = sky('Sunrise', .34, 1.25, (1.0, .93, .92)); BLUE = sky('Blue hour', .16, 1.35, (.36, .52, 1.0), sat=.55); BLACK = sky('Lights out', .0042, 1.35, (.36, .50, 1.0), sat=.5)

# ---------- surfaces ----------
def world_pos(n): return n.new('ShaderNodeNewGeometry').outputs['Position']
def scan(n, slug, P, size, box=.3):
    v = n.scale(P, 1 / size); return n.image(img(slug, 'Diffuse'), v, box), n.lum(n.image(img(slug, 'Rough', True), v, box)), n.lum(n.image(img(slug, 'Displacement', True), v, box))
def asphalt(n, disp=False):                                                # flat mapping: box mapping smears inside the bump pass
    P = world_pos(n); c, r, h = scan(n, 'asphalt_02', P, 5.2, 0); c2, r2, h2 = scan(n, 'cracked_concrete', P, 7.0, 0); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); x, y, z = s.outputs
    patch = n.rng(n.noise(P, .11, 5, .6), .56, .60); c = n.mix(patch, c, n.mix(1, c2, (.40, .40, .42), 'MULTIPLY')); h = n.math('ADD', n.math('MULTIPLY', h, n.math('SUBTRACT', 1, patch)), n.math('MULTIPLY', h2, patch)); c = n.mix(1, c, (.50, .50, .53), 'MULTIPLY')
    wear = n.rng(n.noise(P, 2.3, 9, .75), .46, .56); ax = n.math('ABSOLUTE', x); dash = n.math('MULTIPLY', n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', n.math('PINGPONG', ax, 7.0), 7.0)), .085), n.math('LESS_THAN', n.math('FRACT', n.math('DIVIDE', y, 9)), .40)); mid = n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', ax, .22)), .07); zeb = n.math('MULTIPLY', n.math('LESS_THAN', n.math('ABSOLUTE', n.math('ADD', y, 148)), 1.9), n.math('LESS_THAN', n.math('FRACT', n.math('DIVIDE', x, 1.1)), .5)); on = n.math('MULTIPLY', n.math('LESS_THAN', ax, 24), n.math('MAXIMUM', n.math('MAXIMUM', dash, mid), zeb)); c = n.mix(n.math('MULTIPLY', n.math('MULTIPLY', on, wear), .72), c, (.58, .56, .50))
    dirt = n.rng(n.noise(P, .45, 8, .7), .45, .70, 0, .6); c = n.mix(dirt, c, (.075, .062, .048)); low = n.math('ADD', n.math('MULTIPLY', n.noise(P, .13, 4, .5), 1.0), n.math('MULTIPLY', n.math('SUBTRACT', h, .5), .06)); water = n.rng(low, .475, .455); damp = n.rng(low, .56, .46)
    c = n.mix(n.math('MULTIPLY', damp, .55), c, (.012, .012, .013)); c = n.mix(water, c, (.006, .006, .006)); rough = n.math('ADD', n.math('MULTIPLY', r, n.math('SUBTRACT', 1, n.math('MULTIPLY', damp, .55))), 0); rm = n.new('ShaderNodeMix'); n.set(rm.inputs[0], water); n.set(rm.inputs[2], rough); rm.inputs[3].default_value = .025
    H = n.math('ADD', n.math('MULTIPLY', h, .030), n.math('MULTIPLY', n.noise(P, 24, 6, .7), .006)); hm = n.new('ShaderNodeMix'); n.set(hm.inputs[0], water); n.set(hm.inputs[2], H); n.set(hm.inputs[3], n.math('ADD', .013, n.math('MULTIPLY', n.noise(P, 1.6, 2), .0016))); H = n.math('ADD', hm.outputs[0], n.math('MULTIPLY', n.rng(low, .475, .7), .045))
    n.out(n.bsdf(Base_Color=c, Roughness=rm.outputs[0], Specular_IOR_Level=.5).outputs[0], H, 1, bump=not disp)
WET = newmat('Wet street', asphalt); STREET_NEAR = newmat('Wet street near', lambda n: asphalt(n, True))
def concrete(slug, tint=(1, 1, 1), size=3.0, coords='Position', dirt=.7, h=.03, box=.3):
    def f(n):
        P = world_pos(n) if coords == 'Position' else n.new('ShaderNodeTexCoord').outputs['Object']; c, r, d = scan(n, slug, P, size, box); c = n.mix(1, c, tint, 'MULTIPLY'); c = n.mix(n.rng(n.noise(P, 1.3 / size, 9, .72), .44, .70, 0, dirt), c, (.045, .038, .030)); c = n.mix(n.rng(n.noise(P, 7 / size, 8, .75), .60, .75, 0, .5), c, (.22, .115, .055)); n.out(n.bsdf(Base_Color=c, Roughness=n.rng(r, 0, 1, .35, 1)).outputs[0], n.math('ADD', d, n.math('MULTIPLY', n.noise(P, 18 / size, 9, .7), .5)), h, bump=True)
    return f
CONC = newmat('Broken concrete', concrete('concrete_wall_008', (.80, .78, .75), 3.2)); CHUNK = newmat('Rubble', concrete('concrete_debris', (.40, .37, .335), 1.5, 'Object', .75, .10)); PAVE = newmat('Pavement', concrete('cracked_concrete', (.52, .51, .50), 3.4, h=.02, box=0)); 
def steel(n): P = world_pos(n); q = n.noise(P, 1.1, 9, .7); c = n.mix(n.rng(q, .45, .62), (.055, .062, .070), (.115, .050, .026)); n.out(n.bsdf(Base_Color=c, Roughness=n.rng(q, .3, .7, .38, .85), Metallic=n.rng(q, .62, .45, 0, .7)).outputs[0], q, .04, bump=True)
STEEL = newmat('Weathered steel', steel); REBAR = STEEL
def bay(n): P = world_pos(n); h = n.math('ADD', n.math('MULTIPLY', n.noise(P, .035, 8, .62, .6), 2.2), n.math('MULTIPLY', n.noise(P, .4, 6, .6), .12)); n.out(n.bsdf(Base_Color=(.008, .016, .022), Roughness=.09, Specular_IOR_Level=.6).outputs[0], h, 1, bump=True)
WATER = newmat('Sea', bay)
def molten(n): P = n.new('ShaderNodeTexCoord').outputs['Object']; b = n.bsdf(Base_Color=(1.0, .60, .10), Roughness=.05, Coat_Weight=1.0, Coat_Roughness=.02, Subsurface_Weight=.6, Subsurface_Scale=.02, Emission_Color=(1.0, .52, .08), Emission_Strength=.35); n.out(b.outputs[0])
BUTTER = newmat('Molten butter', molten)
def toast_(n):
    P = n.new('ShaderNodeTexCoord').outputs['Object']; v = n.rng(n.voro(P, 3.2, 'F1').outputs['Distance'], .05, .55); v2 = n.rng(n.voro(P, 9, 'F1').outputs['Distance'], .05, .5); h = n.math('MULTIPLY', v, v2); q = n.noise(P, 1.6, 8, .7); c = n.mix(n.rng(q, .32, .66), (.88, .58, .24), (.36, .125, .025)); c = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, h), .5), c, (.20, .07, .015)); n.out(n.bsdf(Base_Color=c, Roughness=.82, Subsurface_Weight=.25, Subsurface_Scale=.15).outputs[0], h, .28, bump=True)
TOAST = newmat('Toast scan', toast_)

# ---------- scanned props ----------
def scan_mesh(slug, pick=0, unit=False, ratio=1):
    key = f'scan {slug} {pick} {unit}'
    if key not in bpy.data.meshes:
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{ASSETS}/{slug}/*.gltf')[0]); new = [o for o in bpy.data.objects if o not in before]; ms = sorted([o for o in new if o.type == 'MESH'], key=lambda o: o.name); o = ms[pick]; me = o.data.copy(); me.name = key
        if unit: co = coords(me); a, b = co.min(0), co.max(0); co = (co - (a + b) / 2) / (b - a).max() * 2; me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.materials.clear(); me.materials.append(CHUNK); me.update()
        else: [fogged(m) for m in me.materials]
        for x in new: bpy.data.objects.remove(x)
    return bpy.data.meshes[key]
def fogged(M):
    """Imported scan material: add the shared aerial haze in front of its output."""
    if M is None or M.get('fogged'): return
    t = M.node_tree; o = next(x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'); l = o.inputs[0].links[0]; src = l.from_socket; g = t.nodes.new('ShaderNodeGroup'); g.node_tree = FOG; t.links.new(src, g.inputs[0]); t.links.new(g.outputs[0], o.inputs[0]); M['fogged'] = 1
_prim2 = prim
def prim(kind, **k):
    if kind == 'chunk': return scan_mesh(('moon_rock_01', 'moon_rock_03', 'moon_rock_05')[k['seed'] % 3], 0, True)
    return _prim2(kind, **k)

# ---------- buildings ----------
def glass(n):
    a = n.attr('rnd'); r = n.new('ShaderNodeSeparateColor'); wn = n.new('ShaderNodeTexWhiteNoise', noise_dimensions='2D'); cb = n.new('ShaderNodeCombineXYZ'); n.set(cb.inputs[0], a.outputs['Fac']); n.set(cb.inputs[1], n.new('ShaderNodeObjectInfo').outputs['Random']); n.set(wn.inputs['Vector'], cb.outputs[0]); n.set(r.inputs[0], wn.outputs['Color']); q, q2, q3 = r.outputs
    P = n.new('ShaderNodeTexCoord').outputs['Object']; cur = n.math('MULTIPLY', n.math('GREATER_THAN', q, .62), n.math('GREATER_THAN', n.noise(P, .9, 2), .42)); c = n.mix(cur, (.010, .012, .014), n.mix(q2, (.16, .145, .12), (.30, .28, .25))); lit = n.math('MULTIPLY', n.math('GREATER_THAN', q3, .955), n.attr('power', 'VIEW_LAYER').outputs['Fac'])
    b = n.bsdf(Base_Color=c, Roughness=.6, Specular_IOR_Level=0.0, Coat_Weight=1.0, Coat_Roughness=.03, Coat_IOR=1.75, Emission_Color=(1, .58, .26)); n.set(b.inputs['Emission Strength'], n.math('MULTIPLY', lit, 1.2)); n.out(b.outputs[0])
def wall(slug, tint, size, h):
    def f(n):
        P = n.new('ShaderNodeTexCoord').outputs['Object']; c, r, d = scan(n, slug, P, size); rnd = n.new('ShaderNodeObjectInfo').outputs['Random']; c = n.mix(1, c, n.mix(rnd, tuple(x * .72 for x in tint), tuple(min(1, x * 1.18) for x in tint)), 'MULTIPLY'); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); st = n.new('ShaderNodeCombineXYZ'); [n.set(st.inputs[i], n.math('MULTIPLY', s.outputs[i], k)) for i, k in enumerate((1.3, 1.3, .07))]; streak = n.rng(n.noise(st.outputs[0], 1, 7, .7), .46, .70, 0, .75); c = n.mix(streak, c, (.030, .027, .024)); c = n.mix(n.rng(n.noise(P, .16, 7, .65), .5, .75, 0, .5), c, (.055, .045, .038)); n.out(n.bsdf(Base_Color=c, Roughness=n.rng(r, 0, 1, .4, 1)).outputs[0], d, h, bump=True)
    return f
TRIM = lambda: newmat('Window frame', lambda n: n.out(n.bsdf(Base_Color=(.045, .047, .050), Roughness=.45).outputs[0])); GLASS = lambda: newmat('Window glass', glass)
STYLES = [('factory_brick', (.80, .62, .55), 2.4, .03, 3.0, 3.5, .52, .80, .32, 0), ('concrete_slab_wall', (.66, .65, .63), 3.4, .03, 3.6, 3.6, .30, .95, .55, 1), ('concrete_wall_008', (.74, .69, .60), 3.0, .02, 2.7, 3.2, .50, .85, .28, 0), ('concrete_slab_wall', (.40, .42, .45), 3.0, .01, 1.6, 3.9, .10, .55, .16, 2), ('concrete_wall_008', (.62, .60, .60), 3.2, .03, 4.2, 3.4, .42, 1.0, .9, 3)]
def building(seed, style, w, d, h):
    key = f'building {seed}'
    if key in bpy.data.meshes: return bpy.data.meshes[key]
    r = random.Random(seed); slug, tint, size, bh, bw, fh, side, sill, rev, kind = STYLES[style]; V, F, M, R = [], [], [], []
    def quad(a, b, c, e, m, rnd=0): i = len(V); V.extend((a, b, c, e)); F.append((i, i + 1, i + 2, i + 3)); M.append(m); R.append(rnd)
    def box(x0, y0, z0, x1, y1, z1, m): p = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; [quad(*[p[i] for i in f], m) for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7))]
    nf = max(4, round(h / fh)); H = nf * fh
    for o, u, nrm, L in (((-w / 2, -d / 2), (1, 0), (0, -1), w), ((w / 2, -d / 2), (0, 1), (1, 0), d), ((w / 2, d / 2), (-1, 0), (0, 1), w), ((-w / 2, d / 2), (0, -1), (-1, 0), d)):
        nb = max(3, round((L - 1.6) / bw)); bb = (L - 1.6) / nb; p = lambda a, z, q=0: (o[0] + u[0] * a - nrm[0] * q, o[1] + u[1] * a - nrm[1] * q, z); wq = lambda a0, z0, a1, z1, q=0, m=0, rnd=0: quad(p(a0, z0, q), p(a1, z0, q), p(a1, z1, q), p(a0, z1, q), m, rnd)
        wq(0, 0, .8, H); wq(L - .8, 0, L, H)
        for f in range(nf):
            z0 = f * fh; shop = f == 0; blank = r.random() < .02
            for b in range(nb):
                a0 = .8 + b * bb; a1 = a0 + bb; sd = .12 if shop else side * bb / bw; x0, x1 = a0 + sd, a1 - sd; s0, s1 = z0 + (.5 if shop else sill), z0 + fh - (.7 if shop else .45); q = rev; rd = r.random()
                wq(a0, z0, a1, s0); wq(a0, s1, a1, z0 + fh); wq(a0, s0, x0, s1); wq(x1, s0, a1, s1)
                if blank: wq(x0, s0, x1, s1, .08); continue
                quad(p(x0, s0), p(x1, s0), p(x1, s0, q), p(x0, s0, q), 0); quad(p(x0, s1, q), p(x1, s1, q), p(x1, s1), p(x0, s1), 0); quad(p(x0, s0, q), p(x0, s1, q), p(x0, s1), p(x0, s0), 0); quad(p(x1, s0), p(x1, s1), p(x1, s1, q), p(x1, s0, q), 0)
                if shop and r.random() < .55: wq(x0, s0 - .4, x1, s1, q * .6, 2); continue
                nm = 1 if x1 - x0 < 1.3 else 2 if x1 - x0 < 2.4 else 3; ww = (x1 - x0) / nm
                for k in range(nm): t = [q + r.uniform(-.012, .012) for _ in range(4)]; e0, e1 = x0 + k * ww, x0 + (k + 1) * ww; quad(p(e0, s0, t[0]), p(e1, s0, t[1]), p(e1, s1, t[2]), p(e0, s1, t[3]), 1, rd + k * .01)
                for k in range(nm + 1): c = min(x1 - .04, max(x0 + .04, x0 + k * ww)); wq(c - .04, s0, c + .04, s1, q - .06, 2)
                for zz in (s0 + .04, s1 - .04) + ((s0 + (s1 - s0) * .62,) if kind != 1 else ()): wq(x0, zz - .035, x1, zz + .035, q - .07, 2)
                if kind in (0, 3) and not shop: quad(p(x0 - .1, s0, -.12), p(x1 + .1, s0, -.12), p(x1 + .1, s0, q), p(x0 - .1, s0, q), 0); wq(x0 - .1, s0 - .12, x1 + .1, s0, -.12); quad(p(x0 - .1, s0 - .12, 0), p(x1 + .1, s0 - .12, 0), p(x1 + .1, s0 - .12, -.12), p(x0 - .1, s0 - .12, -.12), 0)
                if kind == 3 and not shop and (b * 7 + f * 3 + seed) % 5 < 3: wq(a0 + .1, z0 + .1, a1 - .1, z0 + 1.1, -1.1, 0); quad(p(a0 + .1, z0 + .1, 0), p(a1 - .1, z0 + .1, 0), p(a1 - .1, z0 + .1, -1.1), p(a0 + .1, z0 + .1, -1.1), 0); [quad(p(c, z0 + .1, 0), p(c, z0 + .1, -1.1), p(c, z0 + 1.1, -1.1), p(c, z0 + 1.1, 0), 0) for c in (a0 + .1, a1 - .1)]
                if r.random() < .10 and not shop and kind != 2: c = (x0 + x1) / 2; box(*[min(t) for t in zip(p(c - .4, s0 - .75, -.5), p(c + .4, s0 - .2, 0))], *[max(t) for t in zip(p(c - .4, s0 - .75, -.5), p(c + .4, s0 - .2, 0))], 2)
        for z, t in ((fh - .25, .22), (H, .45)): wq(-t, z, L + t, z + .4, -t); quad(p(-t, z + .4, -t), p(L + t, z + .4, -t), p(L + t, z + .4, 1), p(-t, z + .4, 1), 0); quad(p(-t, z, 0), p(L + t, z, 0), p(L + t, z, -t), p(-t, z, -t), 0)
    quad((-w / 2, -d / 2, H), (w / 2, -d / 2, H), (w / 2, d / 2, H), (-w / 2, d / 2, H), 0)
    for _ in range(9): x, y, a, b, c = r.uniform(-.36, .36) * w, r.uniform(-.36, .36) * d, r.uniform(1, 4), r.uniform(1, 3.5), r.uniform(.8, 2.8); box(x - a / 2, y - b / 2, H, x + a / 2, y + b / 2, H + c, r.choice((0, 2)))
    box(-w * .2, -d * .15, H, w * .05, d * .2, H + r.uniform(3, 6), 0)
    for _ in range(3): x, y = r.uniform(-.4, .4) * w, r.uniform(-.4, .4) * d; box(x - .05, y - .05, H, x + .05, y + .05, H + r.uniform(4, 11), 2)
    me = bpy.data.meshes.new(key); me.from_pydata(V, [], F); me.polygons.foreach_set('material_index', M); a = me.attributes.new('rnd', 'FLOAT', 'FACE'); a.data.foreach_set('value', R); [me.materials.append(m) for m in (newmat(f'Wall {style}', wall(slug, tint, size, bh)), GLASS(), TRIM())]; me.update(); return me
VARIANTS = [(i, i % 5, 34 + (i * 7) % 10, 27 + (i * 11) % 17, [30, 46, 62, 88, 38, 54, 70, 34, 58, 104][i]) for i in range(10)]
def city():
    r = random.Random(7)
    for side in (-1, 1):
        for col in range(7):
            y = -700
            while y < (62 if col < 3 else 300):
                v = r.choice(VARIANTS[:9] if col < 1 else VARIANTS); me = building(*v); turn = r.random() < .5; w, d = v[2], v[3]; obj('building', me, (side * (37 + w / 2 + col * 56), y + d / 2, 0), (0, 0, math.pi if turn else 0)); y += d + (13 if r.random() < .22 else .6)
def city_mesh(): return None
def pavement(): 
    for s in (-1, 1):
        me = _prim2('cube'); cube((s * 31.5, -300, .02), (11, 900, .32), PAVE, name='kerb'); cube((s * 25.9, -300, .04), (.32, 900, .34), CONC, name='kerbstone')

def base(name, w, fog=(.0016, 60, .25), fc=(.1, .12, .19), fg=(.75, .36, .16), power=1, city=True, bay=True, exposure=0):
    global CUR
    CUR = bpy.data.scenes.new(name); CUR.world = w; CUR['fog_d'], CUR['fog_h'], CUR['fog_base'] = [float(x) for x in fog]; CUR['fog_c'] = [float(x) for x in fc]; CUR['fog_g'] = [float(x) for x in fg]; CUR['power'] = float(power * 2.2); CUR['street'] = bool(city)
    if city: globals()['city'](); cube((0, -170, -.56), (1200, 1180, 1), WET, name='street'); pavement()
    if bay: cube((0, 40420, -3), (90000, 80000, 1), WATER, name='bay')
    CUR.view_settings.exposure = exposure; return CUR

# ---------- broken concrete ----------
_cube = cube
def cube(loc, size, m, rot=(0, 0, 0), name='box'):
    if m is not CONC or min(size) < 2.5: return _cube(loc, size, m, rot, name)
    me, bm = bpy.data.meshes.new('ruin'), bmesh.new(); bmesh.ops.create_cube(bm, size=1); S = Vector(size)
    for v in bm.verts: v.co = Vector([a * b for a, b in zip(v.co, S)])
    bm.to_mesh(me); bm.free(); o = obj(name, me, loc, rot, 1, CONC); q = o.modifiers.new('grid', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = max(.16, max(size) / 260); q.use_smooth_shade = False
    for i, (sc, k) in enumerate(((3.4, .55), (1.1, .26), (.35, .09))): t = bpy.data.textures.new(f'break {i}', 'VORONOI' if i < 2 else 'CLOUDS'); t.noise_scale = sc; x = o.modifiers.new('d', 'DISPLACE'); x.texture = t; x.strength = k * (1 if i else -1); x.mid_level = .35; x.texture_coords = 'GLOBAL'
    r = random.Random(int(abs(loc[0]) * 7)); ax = max(range(3), key=lambda i: size[i]); M = Matrix.LocRotScale(Vector(loc), Euler(rot), None)     # torn reinforcing bars at the broken ends
    for i in range(26):
        e = r.choice((-1, 1)); p = [r.uniform(-.42, .42) * s for s in size]; p[ax] = e * size[ax] * .47; prev = M @ Vector(p); d = Vector((0, 0, 0)); d[ax] = e
        for k in range(5): d = (d + Vector((r.gauss(0, .28), r.gauss(0, .28), r.gauss(-.10, .25)))).normalized(); nx = prev + (M.to_3x3() @ d) * r.uniform(.35, .75); rod(prev, nx, .035, REBAR, 'rebar'); prev = nx
    return o
def shard(i):
    """Flat piece of broken floor slab: straight cast faces, ragged broken edge."""
    key = f'shard {i}'
    if key not in bpy.data.meshes:
        r = random.Random(i + 40); n = r.randint(6, 9); P = [(math.cos(a) * q, math.sin(a) * q * .7) for a, q in [((k + r.uniform(-.3, .3)) / n * math.tau, r.uniform(.6, 1)) for k in range(n)]]; me, bm = bpy.data.meshes.new(key), bmesh.new(); v = [[bm.verts.new((x * (1 + (z > 0) * r.uniform(-.08, .08)), y * (1 + (z > 0) * r.uniform(-.08, .08)), z)) for x, y in P] for z in (-.13, .13)]; bm.faces.new(v[0][::-1]); bm.faces.new(v[1]); [bm.faces.new((v[0][k], v[0][(k + 1) % n], v[1][(k + 1) % n], v[1][k])) for k in range(n)]; bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=5, use_grid_fill=True)
        for q in bm.verts:
            e = 1 - min(1, abs(abs(q.co.z) - .13) * 20); w = math.hypot(q.co.x, q.co.y / .7); q.co += Vector((r.gauss(0, .012), r.gauss(0, .012), r.gauss(0, .006 + .014 * (w > .7))))
        bm.to_mesh(me); bm.free(); me.materials.append(CONC); me.update()
    return bpy.data.meshes[key]
def deck(loc, L, rot, w=9.0):
    """Fallen elevated-road span: slab, girders, kerbs and railing, all broken together."""
    M = Matrix.LocRotScale(Vector(loc), Euler(rot), None)
    def at(p, s, m=CONC): o = cube(M @ Vector(p), s, m, rot, 'viaduct'); return o
    at((0, 0, 0), (L, w, 2.6)); [at((L * .02 * k, y, -2.3), (L * (.96 - .05 * abs(k)), 1.1, 2.6)) for k, y in ((-1, -w * .33), (0, 0), (1, w * .33))]
    for s in (-1, 1):
        at((0, s * w * .47, 1.75), (L * .97, .45, .95)); prev = None
        for i in range(int(L / 2.6)): x = -L * .47 + i * 2.6; a, b = M @ Vector((x, s * w * .47, 2.2)), M @ Vector((x + .25 * sn(i * 7), s * w * .47 + .2 * sn(i * 3), 3.4)); rod(a, b, .06, STEEL); rod(prev, b, .05, STEEL) if prev and i % 9 else None; prev = b
def rubble(n, xr, yr, size=(.3, 2.2), seed=3):
    r = random.Random(seed + 90)
    for i in range(int(n * .35)): s = size[1] * r.uniform(.4, 1.25); obj('slab', shard(i % 7), (r.uniform(*xr), r.uniform(*yr), s * r.uniform(.05, .35)), (r.gauss(0, .35), r.gauss(0, .35), r.uniform(0, 6)), s)
    r = random.Random(seed)
    heaps = [(r.uniform(*xr), r.uniform(*yr), r.uniform(.10, .24) * (xr[1] - xr[0])) for _ in range(6)]
    for i in range(n * 9):
        k = r.random() ** 5; s = size[0] * .18 + (size[1] - size[0] * .18) * k; h = r.choice(heaps); x, y = (r.gauss(h[0], h[2] * .5), r.gauss(h[1], h[2] * .35)) if r.random() < .8 else (r.uniform(*xr), r.uniform(*yr)); d = math.hypot((x - h[0]) / h[2], (y - h[1]) / h[2]); z = max(0, 1 - d) * size[1] * .9 * r.random(); obj('rubble', prim('chunk', seed=i), (x, y, z + s * .12), [r.uniform(0, 6) for _ in range(3)], [s * r.uniform(.55, 1.05) for _ in range(3)])
def debris(n, c, spread, size, m, t0, speed, seed=1):
    r = random.Random(seed); mm = None if m is CONC else m
    for i in range(int(n * 1.6)):
        a = r.uniform(0, math.tau); s = size[0] * .5 + (size[1] - size[0] * .5) * r.random() ** 2.5; p = Vector(c) + Vector((cs(a) * spread * r.random(), sn(a) * spread * .6 * r.random(), .2)); k = r.uniform(.3, 1); ballistic(obj('chunk', prim('chunk', seed=i), p, sc=s, m=mm), p, (cs(a) * speed * k * .8, sn(a) * speed * k * .5, speed * r.uniform(.35, 1.1)), t0, [r.uniform(-5, 5) for _ in range(3)], before=False, sc=s)

# ---------- dust, steam, rain ----------
def cloud_mat(name, col, dens, burst, soft, fire=0):
    """Real scattering volume: noise carved out of an ellipsoid; 't' (object colour alpha) drives its life."""
    M = bpy.data.materials.new(name); n = NT(M); P = n.new('ShaderNodeTexCoord').outputs['Object']; W = world_pos(n); oi = n.new('ShaderNodeObjectInfo'); age = oi.outputs['Alpha']; off = n.new('ShaderNodeCombineXYZ'); n.set(off.inputs[2], n.math('MULTIPLY', age, -soft)); mv = n.new('ShaderNodeVectorMath', operation='ADD'); n.set(mv.inputs[0], n.scale(W, 1 / soft)); n.set(mv.inputs[1], n.scale(off.outputs[0], 1 / soft)); q = n.noise(mv.outputs[0], 1.15, 7, .62, .7)
    L = n.new('ShaderNodeVectorMath', operation='LENGTH'); n.set(L.inputs[0], P); r = L.outputs['Value']; shell = n.rng(r, 1.0, .35 if not burst else .55, smooth=True); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); d = n.math('MULTIPLY', n.math('MAXIMUM', n.math('SUBTRACT', n.math('ADD', q, n.math('MULTIPLY', shell, .30)), .66), 0), 6.0); d = n.math('MULTIPLY', n.math('MULTIPLY', d, shell), dens); d = n.math('MULTIPLY', d, n.new('ShaderNodeSeparateColor').outputs[0]) if False else d
    fade_ = n.new('ShaderNodeSeparateColor'); n.set(fade_.inputs[0], oi.outputs['Color']); d = n.math('MULTIPLY', d, fade_.outputs[0]); v = n.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = (*col, 1); v.inputs['Anisotropy'].default_value = .45; n.set(v.inputs['Density'], d); dn = n.math('MULTIPLY', n.math('DIVIDE', d, dens), fade_.outputs[1]); (n.set(v.inputs['Emission Strength'], n.math('MULTIPLY', n.math('MULTIPLY', d, n.math('POWER', dn, 2.0)), fire)), n.set(v.inputs['Emission Color'], n.mix(n.rng(dn, .60, 1.5), n.mix(n.rng(dn, .10, .65), (.60, .030, .002), (1.0, .22, .018)), (1.0, .56, .17)))) if fire else None; o = n.new('ShaderNodeOutputMaterial'); n.l.new(v.outputs[0], o.inputs['Volume']); return M
DUST, STEAM, STEAM_B = 'dust', 'steam', 'steamb'; CLOUD = {'fire': ((.055, .045, .04), .24), 'dust': ((.60, .55, .50), .16), 'steam': ((.95, .90, .84), .035), 'steamb': ((.80, .88, 1.0), .035)}
def steam(n, c, spread, size, m, seed=5, rise=1.2, burst=None, clear=None):
    kind = m if isinstance(m, str) else 'fire' if m.name.startswith('Blast') else 'steam'; col, dens = CLOUD[kind]; c = Vector(c); R = Vector([spread[k] * 1.9 + size[1] * .9 for k in range(3)]); M = cloud_mat(f'cloud {seed} {len(bpy.data.materials)}', col, dens * (5 / size[1]) ** .8, burst is not None, size[1] * .9, 19 if kind == 'fire' else 0); o = obj('cloud', prim('ico', s=4), c, (0, 0, 0), R, M)
    if burst is None: anim(o, lambda t: {'color': (1, 1, 1, t * rise), 'location': c + Vector((.5 * t, 0, rise * t * .4))})
    else: anim(o, lambda t: (lambda u, f: {'color': (f, math.exp(-max(0, t - burst) * .42) if kind == 'fire' else f, f, t * 2.2), 'scale': [max(.01, x * (.12 + 1.15 * u)) for x in R], 'location': c + Vector((0, 0, R.z * .25 * u))})(1 - math.exp(-max(0, t - burst) * 1.7), (0 if t < burst else (1 - .85 * ramp(t, burst + clear * .3, burst + clear)) if clear else 1) * (1 - .45 * ramp(t, burst, burst + 4))))
def rain(n, xr, yr, h, m=None, speed=13, seed=11):
    """Falling butter: stretched, glossy drops; motion blur draws the streaks."""
    r = random.Random(seed); n = n * 3
    for g in range(4):
        with grab() as e:
            for i in range(n // 4): x, y, z = r.uniform(*xr), r.uniform(*yr), r.uniform(0, h + speed * D); s = r.uniform(.012, .034) * (1.7 if r.random() < .12 else 1); obj('butter rain', prim('ico', s=2), (x, y, z), (r.uniform(-.1, .1), r.uniform(-.1, .1), 0), (s, s, s * r.uniform(1.3, 3.0)), BUTTER)
        k = speed * (.86 + g * .09); anim(e, lambda t: {'location': (0, 0, -k * t)})

# ---------- street furniture ----------
def covered(x, y, z=0, yaw=0, tilt=(0, 0), squash=1, col=0):
    M = Matrix.LocRotScale(Vector((x, y, z)), Euler((tilt[0], tilt[1], yaw)), Vector((1.08, 1.08, 1.12 * squash)))
    for i in range(5): me = scan_mesh('covered_car', i); L = ((.04, -.04, 0), (.76, -1.28, .3), (-.68, -1.28, .3), (-.67, 1.3, .3), (.75, 1.3, .3))[i]; o = obj('car', me); o.matrix_basis = M @ Matrix.Translation(L)
def lampglow(n): b = n.new('ShaderNodeEmission'); b.inputs[0].default_value = (1, .60, .27, 1); b.inputs[1].default_value = 18; o = n.new('ShaderNodeOutputMaterial'); n.l.new(b.outputs[0], o.inputs[0])
def lamps(on=True, ys=range(-420, 130, 45)):
    me = scan_mesh('street_lamp_01')
    for y in ys:
        for s in (-1, 1):
            obj('street lamp', me, (s * 27.2, y, .18), (0, 0, y), 1.75)
            if on: ball((s * 27.2, y, 6.05), .13, newmat('Lamp glow', lampglow), 'mantle'); light('POINT', (s * 27.2, y, 6.05), 700, (1, .62, .32), size=.2) if y < 0 else None

def paint(c):
    def f(n): P = n.new('ShaderNodeTexCoord').outputs['Object']; q = n.noise(P, 2.2, 9, .7); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); dirt = n.math('MULTIPLY', n.rng(q, .40, .66), n.rng(s.outputs[2], 1.3, .2, .35, .95)); n.out(n.bsdf(Base_Color=n.mix(dirt, c, (.11, .092, .070)), Metallic=.25, Roughness=n.math('ADD', .28, n.math('MULTIPLY', dirt, .5)), Coat_Weight=.8, Coat_Roughness=.06).outputs[0], n.noise(P, 30, 6), .0015, bump=True)
    return f
def car_mesh(col):
    """A plain family saloon, lofted from cross-sections then subdivided: panels, glasshouse, arches, wheels, lamps."""
    key = f'saloon {col}'
    if key in bpy.data.meshes: return bpy.data.meshes[key]
    ST = [(-2.22, .74, .40, .66, .66, .50), (-2.14, .84, .24, .82, .82, .62), (-1.62, .90, .20, .92, .93, .74), (-1.18, .91, .20, .95, .99, .74), (-.62, .92, .19, .95, 1.40, .62), (.05, .92, .19, .94, 1.46, .62), (.62, .92, .19, .93, 1.41, .61), (1.12, .91, .20, .92, .97, .72), (1.62, .89, .20, .84, .86, .72), (2.10, .84, .24, .72, .73, .62), (2.22, .72, .38, .58, .58, .50)]   # y, half width, sill, belt, roof, roof half width
    bm = bmesh.new(); rings = []
    for y, w, lo, be, rf, rw in ST: p = [(0, lo), (w * .82, lo), (w * .97, lo + .10), (w, (lo + be) / 2), (w * .97, be), (rw + (w * .97 - rw) * .06, be + (rf - be) * .92), (rw * .72, rf + .008), (0, rf + .02)]; rings.append([bm.verts.new((x, -y, z)) for x, z in p] + [bm.verts.new((-x, -y, z)) for x, z in p[-2:0:-1]])
    n = len(rings[0]); gl = bm.faces.layers.int.new('g')
    for i in range(len(rings) - 1):
        for j in range(n): f = bm.faces.new((rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n], rings[i + 1][j])); side = j in (4, 9); top = j in (5, 6, 7, 8); f[gl] = 1 if (side and 3 <= i <= 6) or (top and i in (3, 6)) else 0
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.material_index = 1 if f[gl] else 0; f.smooth = True
    glassf = [f for f in bm.faces if f.material_index == 1]; r = bmesh.ops.inset_individual(bm, faces=glassf, thickness=.035, depth=-.012)
    for f in r['faces']: f.material_index = 0
    me = bpy.data.meshes.new('car loft'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('car loft', me); CUR.collection.objects.link(o); q = o.modifiers.new('s', 'SUBSURF'); q.levels = 3; q.render_levels = 3; cu = []
    for y in (-1.36, 1.36): cy = bpy.data.objects.new('arch', _prim('cone', a=1, b=1)); CUR.collection.objects.link(cy); cy.scale = (.385, .385, 2.4); cy.rotation_euler = (0, math.pi / 2, 0); cy.location = (0, y, .33); cu.append(cy); b = o.modifiers.new('b', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = cy; b.solver = 'EXACT'
    for m in ('paint', 'glass'): me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    bpy.context.window.scene = CUR; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); shell = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bm = bmesh.new(); bm.from_mesh(shell); [bpy.data.objects.remove(x) for x in [o] + cu]
    for f in bm.faces: f.material_index = min(f.material_index, 1)
    def part(verts, faces, mi): vs = [bm.verts.new(v) for v in verts]; [setattr(bm.faces.new([vs[i] for i in f]), 'material_index', mi) for f in faces]
    def ring(prof, c, sgn, mi, N=36): V = [(c[0] + sgn * x, c[1] + rr * math.cos(a), c[2] + rr * math.sin(a)) for rr, x in prof for a in [k / N * math.tau for k in range(N)]]; part(V, [(j * N + k, j * N + (k + 1) % N, (j + 1) * N + (k + 1) % N, (j + 1) * N + k) for j in range(len(prof) - 1) for k in range(N)], mi)
    def box(c, s, mi): V = [(c[0] + a * s[0] / 2, c[1] + b * s[1] / 2, c[2] + d * s[2] / 2) for d in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; part(V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mi)
    for y in (-1.36, 1.36):
        for sg in (-1, 1): ring([(.20, -.10), (.315, -.11), (.325, -.09), (.327, .07), (.315, .09), (.225, .085), (.21, .05)], (sg * .80, y, .33), sg, 2); ring([(.21, .05), (.20, .075), (.10, .045), (.06, .07), (.001, .07)], (sg * .80, y, .33), sg, 3)
    for sg in (-1, 1): box((sg * .60, 2.155, .60), (.34, .09, .13), 4); box((sg * .62, -2.165, .66), (.30, .09, .13), 5); box((sg * .985, .78, 1.0), (.16, .10, .12), 0); box((sg * .935, .10, .83), (.02, .16, .025), 3)
    box((0, 2.19, .40), (1.1, .06, .14), 2); box((0, 2.21, .52), (.8, .05, .07), 2); box((0, -2.20, .52), (.46, .03, .11), 6); box((0, 0, .30), (1.5, 3.9, .16), 2)
    out = bpy.data.meshes.new(key); bm.to_mesh(out); bm.free(); out.materials.clear()
    for m in (newmat(f'Car paint {col}', paint([(.030, .035, .050), (.23, .225, .21), (.20, .030, .024), (.045, .075, .062), (.012, .012, .014), (.10, .115, .14)][col])), newmat('Car glass', lambda n: n.out(n.bsdf(Base_Color=(.006, .008, .010), Roughness=.05, Coat_Weight=1.0, Coat_Roughness=.02).outputs[0])), newmat('Tyre rubber', lambda n: n.out(n.bsdf(Base_Color=(.014, .014, .014), Roughness=.8).outputs[0])), newmat('Alloy', lambda n: n.out(n.bsdf(Base_Color=(.35, .35, .36), Metallic=.9, Roughness=.38).outputs[0])), newmat('Headlamp', lambda n: n.out(n.bsdf(Base_Color=(.55, .55, .52), Roughness=.08, Coat_Weight=1.0).outputs[0])), newmat('Tail lamp', lambda n: n.out(n.bsdf(Base_Color=(.30, .008, .006), Roughness=.1, Coat_Weight=1.0).outputs[0])), newmat('Number plate', lambda n: n.out(n.bsdf(Base_Color=(.5, .5, .46), Roughness=.5).outputs[0]))): out.materials.append(m)
    out.polygons.foreach_set('use_smooth', [True] * len(out.polygons)); out.update(); return out
def car(x, y, z=0, yaw=0, tilt=(0, 0), squash=1, col=0):
    if col % 7 == 3: return covered(x, y, z, yaw, tilt, squash, col)
    o = obj('car', car_mesh(col % 6)); o.matrix_basis = Matrix.LocRotScale(Vector((x, y, z)), Euler((tilt[0], tilt[1], yaw)), Vector((1, 1, squash))); e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = .7
_light = light
def light(kind, *a, **k):
    o = _light(kind, *a, **k)
    if kind == 'AREA': o.data.shape = 'DISK'                               # round softboxes: round catch-lights
    return o

# ---------- bridge ----------
def deck_top(n):
    P = world_pos(n); c, r, h = scan(n, 'asphalt_02', P, 5.2, 0); c = n.mix(1, c, (.46, .46, .49), 'MULTIPLY'); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); yy = n.math('ABSOLUTE', n.math('SUBTRACT', s.outputs[1], 1400)); wear = n.rng(n.noise(P, 2.3, 9, .75), .44, .56); dash = n.math('MULTIPLY', n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', yy, 3.4)), .08), n.math('LESS_THAN', n.math('FRACT', n.math('DIVIDE', s.outputs[0], 9)), .4)); edge = n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', yy, 7.0)), .09); mid = n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', yy, .16)), .05); c = n.mix(n.math('MULTIPLY', n.math('MAXIMUM', n.math('MAXIMUM', dash, edge), mid), n.math('MULTIPLY', wear, .75)), c, (.60, .58, .52)); w = n.rng(n.noise(P, .16, 5, .55), .50, .42); c = n.mix(n.math('MULTIPLY', w, .6), c, (.010, .010, .011)); n.out(n.bsdf(Base_Color=c, Roughness=n.math('SUBTRACT', r, n.math('MULTIPLY', w, .62), clamp=True)).outputs[0], n.math('MULTIPLY', h, n.math('SUBTRACT', 1, w)), .02, bump=True)
def bridge(y=1400, deck=48, top=128):
    """Suspension bridge with laced towers, box-girder truss, paired hangers, kerbs and railings."""
    near = y < 2000; bars = []
    def bar(a, b, r): bars.append((Vector(a), Vector(b), r))
    for x in (-230, 230):
        for d in (-11, 11):
            for ox in (-4, 4):
                for oy in (-2, 2): cube((x + ox, y + d + oy, top / 2), (1.5, 1.2, top), STEEL)
            for k in range(int(top / 7)): z = k * 7; [bar((x + s * 4, y + d + oy, z), (x - s * 4, y + d + oy, z + 7), .28) for s in (-1, 1) for oy in (-2, 2)]
        for z in (deck - 7, 88, top - 4): cube((x, y, z), (10, 26, 4.2), STEEL)
        for z in (88, deck + 1): [bar((x + ox, y - 11 * s, z), (x + ox, y + 11 * s, min(top - 6, z + 38)), .6) for s in (-1, 1) for ox in (-4, 4)]
    _cube((0, y, deck), (1500, 20, 1.2), newmat('Bridge deck', deck_top), name='deck'); _cube((0, y, deck - .75), (1500, 21, .5), STEEL)
    for d in (-1, 1):
        cube((0, y + d * 7.7, deck + .75), (1500, .5, .32), CONC, name='kerb'); [cube((0, y + d * 10, deck + z), (1500, .12, .10), STEEL) for z in (1.1, 1.45, 1.8)]; cube((0, y + d * 9, deck - 6), (1500, .8, .8), STEEL)
        for i in range(-100, 101): x = i * 6.0; bar((x, y + d * 9, deck), (x + 3, y + d * 9, deck - 6), .22); bar((x + 3, y + d * 9, deck - 6), (x + 6, y + d * 9, deck), .22)
        for i in range(-170, 171) if near else (): bar((i * 2.4, y + d * 10, deck + .5), (i * 2.4, y + d * 10, deck + 1.8), .045)
        prev = None
        for i in range(-60, 61):
            x = i * 12; a = abs(x); z = deck + 7 + (top - deck - 7) * (x / 230) ** 2 if a <= 230 else max(deck + 2, top - (a - 230) * .29); p = (x, y + d * 11, z)
            if prev: bar(prev, p, .62)
            [bar((x + q, y + d * 11, deck), (x + q, y + d * 11, z), .07) for q in (-.35, .35)]; ball(p, .85, STEEL, 'clamp', 2) if near and a < 260 else None; prev = p
    V, F = [], []
    for a, b, r in bars:
        q = (b - a).to_track_quat('Z', 'Y'); i0 = len(V); V += [tuple(p + q @ Vector((r * cs(k * math.tau / 10), r * sn(k * math.tau / 10), 0))) for p in (a, b) for k in range(10)]; F += [(i0 + k, i0 + (k + 1) % 10, i0 + 10 + (k + 1) % 10, i0 + 10 + k) for k in range(10)]
    me = bpy.data.meshes.new('bridge steel'); me.from_pydata(V, [], F); me.polygons.foreach_set('use_smooth', [True] * len(F)); obj('bridge steel', me, m=STEEL)

# ---------- toast ----------
def bread(kind, k=3.5):
    def f(n):
        P = n.new('ShaderNodeTexCoord').outputs['Object']; wn = n.new('ShaderNodeTexNoise'); n.set(wn.inputs['Vector'], P); wn.inputs['Scale'].default_value = 3; w = n.new('ShaderNodeVectorMath', operation='ADD'); n.set(w.inputs[0], P); n.set(w.inputs[1], n.scale(wn.outputs['Color'], .16)); W = w.outputs[0]
        def pores(sc, size): v = n.voro(W, sc, 'F1').outputs['Distance']; return n.math('SQRT', n.rng(v, .02, size))
        a, b_, c_ = pores(5.5, .46), pores(13, .50), pores(31, .52); h = n.math('MULTIPLY', n.math('MULTIPLY', a, b_), c_); q = n.noise(P, 1.5, 8, .68); fine = n.noise(P, 40, 8, .75)
        if kind == 'face': c = n.mix(n.rng(q, .30, .66), (.78, .40, .115), (.30, .088, .016)); c = n.mix(n.math('MULTIPLY', n.rng(h, .75, .2), .75), c, (.86, .60, .28)); H = n.math('ADD', n.math('MULTIPLY', h, .055), n.math('MULTIPLY', fine, .018)); rough = .82
        elif kind == 'soft': c = n.mix(n.rng(h, .15, .8), (.56, .33, .13), (.93, .76, .47)); H = n.math('ADD', n.math('MULTIPLY', h, .16), n.math('MULTIPLY', fine, .035)); rough = .92
        else: c = n.mix(n.rng(q, .3, .7), (.30, .098, .022), (.095, .026, .007)); c = n.mix(n.rng(n.noise(P, 14, 8, .7), .55, .75, 0, .6), c, (.42, .18, .055)); H = n.math('ADD', n.math('MULTIPLY', n.noise(P, 6, 9, .68, 1.0), .05), n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', n.noise(P, 3.5, 6, .6, 2), .5)), .10)); rough = .52
        b = n.bsdf(Base_Color=c, Roughness=rough, Subsurface_Weight=.25, Subsurface_Scale=.12); b.inputs['Subsurface Radius'].default_value = (1, .5, .2); n.out(b.outputs[0], H, k)
    return f
FACE, CRUST, SOFT = newmat('Toasted face scan', bread('face')), newmat('Crust scan', bread('crust')), newmat('Crumb scan', bread('soft'))
SLAB = [newmat(f'Slab {q}', bread(q, .42)) for q in ('face', 'crust', 'soft')]
_slab = slab
def slab(loc, rot, sc):
    """The torn corner as a dense, even mesh: rounded crust, ragged crumb."""
    o = _slab(loc, rot, sc); src = o.data; o.modifiers.clear(); N = len(src.vertices) // 2; P = np.array([(v.co.x, v.co.z) for v in src.vertices[:N]]); kinds = np.array([src.polygons[i + 2].material_index for i in range(N)]); me = vremesh(src, .022); co = coords(me); A_, B_ = P, np.roll(P, -1, 0)
    def side(q): d = B_ - A_; t = np.clip(((q[:, None] - A_) * d).sum(-1) / (d * d).sum(-1), 0, 1); D2 = np.linalg.norm(A_ + t[..., None] * d - q[:, None], axis=-1); i = D2.argmin(1); return D2.min(1), kinds[i]
    dist, kd = side(co[:, [0, 2]]); edge = np.exp(-(dist / .075) ** 2) * (kd == 1); y = co[:, 1]; co[:, 1] = y * (1 - .20 * edge); soft = np.exp(-(dist / .10) ** 2) * (kd == 2); nz = np.array([[mathutils.noise.fractal(Vector(q) * 3.1 + Vector((k * 9, 0, 0)), .8, 2.1, 5) for k in range(3)] for q in co]); co += nz * (.012 + .085 * soft)[:, None]; me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update()
    fc = np.array([q.center[:] for q in me.polygons]); fn = np.array([q.normal[:] for q in me.polygons]); dist, kd = side(fc[:, [0, 2]]); flat = (np.abs(fn[:, 1]) > .62) & (dist > .035); me.materials.clear(); [me.materials.append(m) for m in SLAB]; me.polygons.foreach_set('material_index', np.where(flat, 0, kd).astype(np.int32)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update(); o.data = me; return o

# ---------- near-camera ground ----------
def finish(near=(34, 62)):
    """Called once per shot after its camera exists: detailed displaced road and grit where the lens can see them."""
    for o in list(CUR.collection.objects):
        if o.name.startswith('toast corner'): q = o.modifiers.new('dice', 'SUBSURF'); q.subdivision_type = 'SIMPLE'; q.levels = 0; q.render_levels = 6; q.use_adaptive_subdivision = True; q.adaptive_pixel_size = 1.5
    c = CUR.camera
    if not CUR['street'] or c.location.z > 6: return
    p = c.location; f = c.rotation_euler.to_matrix() @ Vector((0, 0, -1)); f.z = 0; f.normalize(); q = p + f * near[1] * .42; me = bpy.data.meshes.new('near'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=near[0], y_segments=near[1], size=.5); bm.to_mesh(me); bm.free(); me.materials.append(STREET_NEAR); o = obj('street near', me, (max(-25.7 + near[0] / 2, min(25.7 - near[0] / 2, q.x)), q.y, -.02), (0, 0, 0), (near[0], near[1], 1)); sub = o.modifiers.new('dice', 'SUBSURF'); sub.subdivision_type = 'SIMPLE'; sub.levels = 0; sub.render_levels = 6; sub.use_adaptive_subdivision = True; sub.adaptive_pixel_size = DICE or 2.5; r = random.Random(1)
    for i in range(1500): d = 1.0 + 30 * r.random() ** 2; a = r.uniform(-.75, .75); v = Matrix.Rotation(a, 3, 'Z') @ f; s = .006 + .035 * r.random() ** 5 + d * .0006; obj('grit', prim('chunk', seed=i), (p.x + v.x * d, p.y + v.y * d, .012 + s * .3), [r.uniform(0, 6) for _ in range(3)], [s * r.uniform(.5, 1.1) for _ in range(3)])
