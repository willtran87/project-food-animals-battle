# Photoreal titans: fuses the game's rigid rig parts into one skinned, displaced body and swaps each food layer for a realistic one.
# exec'd by hyper.py after blockout.py, so it shares its names (np, bpy, Titan, prim, obj, ...).
import glob
import mathutils, mathutils.noise
from mathutils import Quaternion, kdtree

# ---------- image textures ----------
def img(slug, m, data=False):
    p = next(iter(glob.glob(f'{ASSETS}/{slug}/{m}.*'))); im = bpy.data.images.load(p, check_existing=True)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im
class NT:
    """Small node-tree helper: n.math('ADD', a, b) returns a socket."""
    def __init__(s, M): 
        s.M = M
        try: M.use_nodes = True
        except Exception: pass
        s.t = M.node_tree; s.n, s.l = s.t.nodes, s.t.links; s.n.clear()
    def new(s, t, **k):
        x = s.n.new(t)
        for a, b in k.items(): setattr(x, a, b)
        return x
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.l.new(v, sock)
        elif v is not None: sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and len(getattr(sock, 'default_value', ())) == 4 else v
    def math(s, op, a, b=None, c=None, clamp=False):
        x = s.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): s.set(x.inputs[i], v)
        return x.outputs[0]
    def mix(s, f, a, b, mode='MIX'): x = s.new('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True); s.set(x.inputs[0], f); s.set(x.inputs[6], a); s.set(x.inputs[7], b); return x.outputs[2]
    def rng(s, v, a, b, c=0.0, d=1.0, smooth=False): x = s.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR'); [s.set(x.inputs[i], q) for i, q in enumerate((v, a, b, c, d))]; return x.outputs[0]
    def attr(s, name, kind='GEOMETRY'): return s.new('ShaderNodeAttribute', attribute_name=name, attribute_type=kind)
    def scale(s, v, k): x = s.new('ShaderNodeVectorMath', operation='SCALE'); s.set(x.inputs[0], v); s.set(x.inputs['Scale'], k); return x.outputs[0]
    def noise(s, v, sc, det=6, rough=.55, dist=0): x = s.new('ShaderNodeTexNoise'); s.set(x.inputs['Vector'], v); x.inputs['Scale'].default_value = sc; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist; return x.outputs[0]
    def voro(s, v, sc, feat='DISTANCE_TO_EDGE', rand=1): x = s.new('ShaderNodeTexVoronoi', feature=feat); s.set(x.inputs['Vector'], v); x.inputs['Scale'].default_value = sc; x.inputs['Randomness'].default_value = rand; return x
    def image(s, im, v, box=.25): x = s.new('ShaderNodeTexImage', image=im, projection='BOX' if box else 'FLAT'); x.projection_blend = box or 0; s.set(x.inputs[0], v); return x.outputs[0]
    def lum(s, c): x = s.new('ShaderNodeRGBToBW'); s.set(x.inputs[0], c); return x.outputs[0]
    def out(s, shader, disp=None, scale=1, fog=True, bump=False):
        o = s.new('ShaderNodeOutputMaterial'); f = shader
        if fog: g = s.new('ShaderNodeGroup'); g.node_tree = FOG; s.l.new(shader, g.inputs[0]); f = g.outputs[0]
        s.l.new(f, o.inputs[0])
        if disp is not None: d = s.new('ShaderNodeDisplacement'); s.set(d.inputs['Height'], disp); d.inputs['Midlevel'].default_value = 0; s.set(d.inputs['Scale'], scale); s.l.new(d.outputs[0], o.inputs['Displacement']); s.M.displacement_method = 'BUMP' if bump else 'BOTH'
    def bsdf(s, **k):
        b = s.new('ShaderNodeBsdfPrincipled')
        for a, v in k.items(): s.set(b.inputs[a.replace('_', ' ')], v)
        return b
def newmat(name, fn):
    if name not in bpy.data.materials: M = bpy.data.materials.new(name); fn(NT(M)); M.cycles.emission_sampling = 'NONE'   # nothing here is a light source worth sampling
    return bpy.data.materials[name]

def skin_mat(unit, fs=1.0, amp=1.0, face=.85):
    """unit = metres per rig unit; fs = how many scales per rig unit; heights are in rig units."""
    def f(n):
        P0 = n.attr('rest').outputs['Vector']; P = n.scale(P0, fs); C = n.attr('col').outputs['Color']; crust = n.attr('crust').outputs['Fac']; fold = n.attr('fold').outputs['Fac']; calm = n.attr('calm').outputs['Fac']; mouth = n.attr('mouth').outputs['Fac']
        warp = n.new('ShaderNodeVectorMath', operation='ADD'); nn = n.new('ShaderNodeTexNoise'); n.set(nn.inputs['Vector'], P); nn.inputs['Scale'].default_value = 1.1; nn.inputs['Detail'].default_value = 3; n.set(warp.inputs[0], P); n.set(warp.inputs[1], n.scale(nn.outputs['Color'], .55)); W = warp.outputs[0]
        def plates(v, sc, groove): d = n.voro(v, sc).outputs['Distance']; return n.math('ADD', n.math('MULTIPLY', n.rng(d, 0, groove, smooth=True), .45), n.math('MULTIPLY', n.rng(d, 0, .36, smooth=True), .55))
        big, mid, fine = plates(W, 1.45, .055), plates(W, 4.6, .075), plates(P, 15, .11); sel = n.math('MULTIPLY', n.math('MULTIPLY', n.rng(n.noise(P, .30, 3), .42, .58, smooth=True), n.math('SUBTRACT', 1, fold, clamp=True)), n.math('SUBTRACT', 1, n.math('MULTIPLY', n.attr('face').outputs['Fac'], face))); cell = n.new('ShaderNodeSeparateColor'); n.set(cell.inputs[0], n.voro(W, 1.45, 'F1').outputs['Color']); cel2 = n.new('ShaderNodeSeparateColor'); n.set(cel2.inputs[0], n.voro(W, 4.6, 'F1').outputs['Color'])
        ridge = n.math('SUBTRACT', 1, n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', n.noise(W, .95, 5, .5, 2.4), .5)), 6), clamp=True); red = n.lum(n.image(img('cracked_red_ground', 'Displacement', True), n.scale(P, .42)))
        scale_h = n.new('ShaderNodeMix'); n.set(scale_h.inputs[0], sel); n.set(scale_h.inputs[2], n.math('MULTIPLY', mid, .042)); n.set(scale_h.inputs[3], n.math('ADD', n.math('MULTIPLY', big, .085), n.math('MULTIPLY', mid, .010)))
        h = n.math('ADD', scale_h.outputs[0], n.math('MULTIPLY', fine, .008)); h = n.math('ADD', h, n.math('MULTIPLY', red, .022)); h = n.math('SUBTRACT', h, n.math('MULTIPLY', ridge, n.math('ADD', .018, n.math('MULTIPLY', fold, .10)))); h = n.math('ADD', h, n.math('MULTIPLY', n.noise(P, 7, 8, .62), .022))
        ch = n.math('ADD', n.math('MULTIPLY', n.noise(W, 2.2, 10, .64), .15), n.math('MULTIPLY', n.rng(n.voro(W, .8).outputs['Distance'], 0, .05, smooth=True), .04)); hh = n.new('ShaderNodeMix'); n.set(hh.inputs[0], crust); n.set(hh.inputs[2], h); n.set(hh.inputs[3], ch)
        H = n.math('MULTIPLY', hh.outputs[0], n.math('SUBTRACT', 1, n.math('MULTIPLY', calm, .8))); H = n.math('SUBTRACT', H, n.math('MULTIPLY', mouth, .11)); H = n.math('MULTIPLY', H, amp); cav = n.rng(hh.outputs[0], .035, .095)
        hsv = n.new('ShaderNodeHueSaturation'); hsv.inputs['Hue'].default_value = .492; hsv.inputs['Saturation'].default_value = .90; hsv.inputs['Value'].default_value = .95; n.set(hsv.inputs['Color'], C); base = hsv.outputs[0]
        c = n.mix(1, base, n.mix(cell.outputs[0], (.62, .66, .58), (1.12, 1.10, .92)), 'MULTIPLY'); c = n.mix(1, c, n.mix(cel2.outputs[1], (.78, .80, .74), (1.12, 1.10, 1.04)), 'MULTIPLY'); c = n.mix(n.rng(n.noise(P, .8, 7, .62), .48, .72, 0, .55), c, (.052, .060, .022)); c = n.mix(n.rng(n.noise(P, 3.3, 8, .7), .56, .76, 0, .5), c, (.20, .17, .075)); c = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, cav), .80), c, (.026, .027, .012))
        cr = n.mix(n.rng(n.noise(P, 1.7, 9, .68), .34, .68), (.075, .022, .007), (.40, .155, .038)); cr = n.mix(n.rng(n.noise(P, 6, 6), .56, .74, 0, .6), cr, (.52, .27, .09)); c = n.mix(crust, c, n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, n.rng(ch, .06, .13)), .75), cr, (.018, .006, .002)))
        geo = n.new('ShaderNodeNewGeometry'); nz = n.new('ShaderNodeSeparateXYZ'); n.set(nz.inputs[0], geo.outputs['Normal']); dust = n.math('MULTIPLY', n.rng(nz.outputs[2], .35, .98), n.rng(n.noise(P, 1.2, 7, .7), .44, .66, 0, .42)); c = n.mix(dust, c, (.27, .23, .165)); c = n.mix(n.math('MULTIPLY', mouth, .9), c, (.02, .010, .007))
        wet = n.rng(n.noise(P, .55, 6, .6, .8), .40, .60); rough = n.math('ADD', n.math('MULTIPLY', wet, .30), n.math('ADD', .25, n.math('MULTIPLY', n.math('SUBTRACT', 1, cav), .3)))
        b = n.bsdf(Base_Color=c, Roughness=rough, Specular_IOR_Level=.5, Subsurface_Weight=.08, Subsurface_Scale=.3); b.inputs['Subsurface Radius'].default_value = (1, .5, .25); n.set(b.inputs['Coat Weight'], n.math('MULTIPLY', n.math('SUBTRACT', 1, wet), .4)); b.inputs['Coat Roughness'].default_value = .18
        n.out(b.outputs[0], H, unit)
    return newmat(f'Titan skin {unit:.2f} {fs}', f)
def treat(k):
    sss, coat, rough, bumpy, dark = k
    def f(n):
        P = rest_or_object(n); C = n.attr('col').outputs['Color']; g = n.attr('glow').outputs['Fac']; q = n.noise(P, 2.1, 9, .66, .5); c = n.mix(1, C, n.mix(n.rng(q, .3, .7), tuple(.45 * dark * x for x in (1, 1.04, .96)), tuple(1.15 * dark * x for x in (1, .98, .94))), 'MULTIPLY'); c = n.mix(n.rng(n.noise(P, 7, 8, .7), .50, .70, 0, .6), c, n.mix(1, c, (.30, .24, .16), 'MULTIPLY')); edge_ = n.rng(n.voro(P, 2.6).outputs['Distance'], 0, .045); c = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, edge_), .55), c, n.mix(1, c, (.18, .15, .10), 'MULTIPLY')); pit = n.rng(n.voro(P, 11, 'F1').outputs['Distance'], .0, .35)
        b = n.bsdf(Base_Color=c, Roughness=n.rng(q, .3, .7, rough, rough + .28), Subsurface_Weight=sss, Subsurface_Scale=.35, Coat_Weight=coat, Coat_Roughness=.07, Emission_Color=C); n.set(b.inputs['Emission Strength'], n.math('MULTIPLY', g, .9)); n.out(b.outputs[0], n.math('ADD', n.math('ADD', n.math('MULTIPLY', q, .10), n.math('MULTIPLY', pit, .018)), n.math('ADD', n.math('MULTIPLY', edge_, .035), n.math('MULTIPLY', n.noise(P, 16, 7, .65), .03))), 1.6 * bumpy, bump=True)
    return f
def hide(n):
    P = n.attr('rest').outputs['Vector']; C = n.attr('col').outputs['Color']; q = n.noise(P, 1.2, 8, .65); n.out(n.bsdf(Base_Color=n.mix(1, C, n.mix(q, (.40, .46, .55), (.80, .86, .95)), 'MULTIPLY'), Roughness=.8, Subsurface_Weight=.3, Subsurface_Scale=.8).outputs[0], q, .3, bump=True)
def fur_mat(n):
    h = n.new('ShaderNodeHairInfo'); P = n.new('ShaderNodeTexCoord').outputs['Object']; grime = n.rng(n.noise(P, .55, 7, .68), .42, .66); tip = n.mix(grime, n.mix(h.outputs['Random'], (.30, .37, .47), (.60, .66, .73)), n.mix(h.outputs['Random'], (.10, .125, .16), (.26, .29, .32))); b = n.bsdf(Base_Color=n.mix(n.rng(h.outputs['Intercept'], 0, .8), (.045, .065, .11), tip), Roughness=.42, Subsurface_Weight=0.0, Coat_Weight=.35, Coat_Roughness=.2); n.out(b.outputs[0])
def fur(o, unit, count):
    """Long frosted coat, combed down by gravity; it follows the armature because it grows from the deformed skin."""
    k = unit; o.data.materials.append(newmat('Yeti fur', fur_mat)) if len(o.data.materials) < 2 else None; m = o.modifiers.new('fur', 'PARTICLE_SYSTEM'); st = m.particle_system.settings; st.type = 'HAIR'; st.count = count; st.hair_length = 2.1 * k; st.hair_step = 4; st.render_step = 3; st.use_advanced_hair = True; st.emit_from = 'FACE'; st.normal_factor = .030 * k; st.object_align_factor = (0, 0, -.085 * k); st.factor_random = .022 * k; st.child_type = 'INTERPOLATED'; st.rendered_child_count = max(3, round(26 * FURK)); st.clump_factor = .90; st.clump_shape = .35; st.roughness_1 = .06 * k; st.roughness_1_size = .8 * k; st.roughness_2 = .05 * k; st.roughness_endpoint = .04 * k; st.child_length = 1; st.length_random = .5; st.root_radius = .020 * k * FURK ** -.5; st.tip_radius = .003 * k; st.radius_scale = 1; st.material = 2
def rest_or_object(n): return n.new('ShaderNodeTexCoord').outputs['Object']
def horn(n):
    P = rest_or_object(n); s = n.noise(P, 3, 8, .7, 2.2); c = n.mix(n.rng(s, .3, .7), (.20, .13, .07), (.62, .52, .36)); c = n.mix(n.rng(n.noise(P, 9, 8, .75), .5, .75, 0, .7), c, (.06, .04, .025)); b = n.bsdf(Base_Color=c, Roughness=n.rng(s, .3, .7, .22, .5), Subsurface_Weight=.25, Subsurface_Scale=.5, Coat_Weight=.3); n.out(b.outputs[0], n.math('ADD', n.math('MULTIPLY', s, .06), n.math('MULTIPLY', n.noise(P, 14, 6), .02)), 1, bump=True)
def eye_mat(n):  # object +Z looks out of the socket, slit runs along Y
    s = n.new('ShaderNodeSeparateXYZ'); P = rest_or_object(n); n.set(s.inputs[0], P); x, y, z = s.outputs; r = n.math('SQRT', n.math('ADD', n.math('POWER', x, 2), n.math('POWER', y, 2))); a = n.math('ARCTAN2', y, x); cb = n.new('ShaderNodeCombineXYZ'); n.set(cb.inputs[0], n.math('MULTIPLY', a, 3.2)); n.set(cb.inputs[1], n.math('MULTIPLY', r, 1.3))
    fib = n.noise(cb.outputs[0], 5, 9, .7, .5); c = n.mix(n.rng(fib, .33, .68), (.16, .045, .004), (.95, .52, .05)); c = n.mix(n.rng(r, .16, .42, .75, 0), c, (.30, .62, .10)); c = n.mix(n.rng(r, .58, .74), c, (.012, .010, .006)); slit = n.math('MULTIPLY', n.math('SUBTRACT', 1, n.math('POWER', n.math('DIVIDE', y, .62), 2)), .085); c = n.mix(n.rng(n.math('SUBTRACT', slit, n.math('ABSOLUTE', x)), -.008, .014), c, (.001, .001, .001))
    n.out(n.bsdf(Base_Color=c, Roughness=.32, Coat_Weight=1.0, Coat_Roughness=.015, Subsurface_Weight=.08, Subsurface_Scale=.2).outputs[0])
def bun(n):
    uv = n.new('ShaderNodeTexCoord').outputs['UV']; o = rest_or_object(n); T = lambda k: next(p for p in glob.glob(f'{ASSETS}/hamburger_buns/**/*', recursive=True) if k in os.path.basename(p).lower())
    d = bpy.data.images.load(T('diff'), check_existing=True); c = n.image(d, uv, 0); big = n.noise(o, 22, 9, .7); c = n.mix(1, c, n.mix(n.rng(big, .32, .7), (.62, .38, .22), (1.0, .82, .62)), 'MULTIPLY'); c = n.mix(n.rng(n.noise(o, 70, 8, .75), .55, .75, 0, .6), c, (.10, .035, .010)); h = n.math('ADD', n.math('MULTIPLY', n.lum(n.image(d, uv, 0)), .5), n.math('ADD', n.math('MULTIPLY', n.noise(o, 60, 12, .72), .7), n.math('MULTIPLY', n.rng(n.voro(o, 160).outputs['Distance'], 0, .1), .12)))
    b = n.bsdf(Base_Color=c, Roughness=n.rng(big, .35, .65, .30, .62), Subsurface_Weight=.22, Subsurface_Scale=.6, Coat_Weight=.25, Coat_Roughness=.25); b.inputs['Subsurface Radius'].default_value = (1, .45, .18); n.out(b.outputs[0], h, .9, bump=True)
def crumb(n):  # cut bread face
    P = rest_or_object(n); v = n.math('MULTIPLY', n.rng(n.voro(P, 5, 'F1').outputs['Distance'], .05, .5), n.rng(n.voro(P, 13, 'F1').outputs['Distance'], .05, .5)); c = n.mix(v, (.36, .19, .07), (.82, .60, .34)); n.out(n.bsdf(Base_Color=c, Roughness=.8, Subsurface_Weight=.3, Subsurface_Scale=.6).outputs[0], v, .35, bump=True)
def lettuce(n):
    a = n.attr('leaf').outputs['Vector']; s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], a); rim = s.outputs[1]; P = n.attr('rest').outputs['Vector']; vein = n.math('POWER', n.math('SUBTRACT', 1, n.rng(n.voro(P, 2.1).outputs['Distance'], 0, .07)), 2); v2 = n.math('SUBTRACT', 1, n.rng(n.voro(P, 7).outputs['Distance'], 0, .08)); vv = n.math('ADD', vein, n.math('MULTIPLY', v2, .4), clamp=True)
    c = n.mix(n.rng(n.math('ADD', rim, n.math('MULTIPLY', n.noise(P, 1.5, 6), .5)), .4, 1.25), (.34, .46, .10), (.045, .17, .018)); c = n.mix(n.math('MULTIPLY', vv, .55), c, (.42, .52, .20)); c = n.mix(n.rng(n.noise(P, 4, 8, .7), .62, .78, 0, .7), c, (.16, .10, .03)); b = n.bsdf(Base_Color=c, Roughness=.24, Coat_Weight=.35, Coat_Roughness=.08, Specular_IOR_Level=.6); t = n.new('ShaderNodeBsdfTranslucent'); n.set(t.inputs[0], n.mix(.4, c, (.45, .75, .06))); m = n.new('ShaderNodeMixShader'); m.inputs[0].default_value = .42; n.l.new(b.outputs[0], m.inputs[1]); n.l.new(t.outputs[0], m.inputs[2]); n.out(m.outputs[0], n.math('ADD', n.math('MULTIPLY', vv, .10), n.math('MULTIPLY', n.noise(P, 5, 8), .10)), 1.6, bump=True)
def tomato(n):
    P = rest_or_object(n); s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], P); fl = n.new('ShaderNodeCombineXYZ'); n.set(fl.inputs[0], s.outputs[0]); n.set(fl.inputs[1], s.outputs[1]); n.set(fl.inputs[2], n.math('MULTIPLY', s.outputs[2], .12)); P = fl.outputs[0]; face = n.rng(n.math('ABSOLUTE', s.outputs[2]), .62, .9); r = n.math('SQRT', n.math('ADD', n.math('POWER', s.outputs[0], 2), n.math('POWER', s.outputs[1], 2))); gel = n.math('MULTIPLY', n.rng(n.voro(P, 2.2).outputs['Distance'], .1, .25), n.rng(r, .82, .72)); c = n.mix(face, n.mix(n.rng(n.noise(P, 2, 6), .3, .7), (.42, .012, .006), (.62, .045, .012)), n.mix(gel, (.72, .11, .04), (.55, .10, .015)))
    b = n.bsdf(Base_Color=c, Roughness=n.rng(n.noise(P, 6, 7), .3, .7, .06, .28), Subsurface_Weight=.55, Subsurface_Scale=1.1, Coat_Weight=.9, Coat_Roughness=.04); b.inputs['Subsurface Radius'].default_value = (1, .16, .06); n.out(b.outputs[0], n.math('ADD', n.math('MULTIPLY', n.noise(P, 3, 8), .3), n.math('MULTIPLY', gel, -.12)), .8, bump=True)
def cheese(n):
    P = rest_or_object(n); q = n.noise(P, 1.2, 7, .6); b = n.bsdf(Base_Color=n.mix(n.rng(q, .3, .7), (.86, .36, .035), (.95, .52, .09)), Roughness=n.rng(n.noise(P, 5, 7), .3, .7, .16, .42), Subsurface_Weight=.6, Subsurface_Scale=1.3, Coat_Weight=.55, Coat_Roughness=.1); b.inputs['Subsurface Radius'].default_value = (1, .5, .12); n.out(b.outputs[0], n.math('MULTIPLY', q, .5), .9, bump=True)
def butter_(n):
    P = rest_or_object(n); q = n.noise(P, 2, 6); b = n.bsdf(Base_Color=n.mix(q, (.95, .60, .12), (1.0, .76, .28)), Roughness=n.rng(q, .3, .7, .05, .2), Subsurface_Weight=.75, Subsurface_Scale=1.6, Coat_Weight=1.0, Coat_Roughness=.03); b.inputs['Subsurface Radius'].default_value = (1, .7, .25); n.out(b.outputs[0], n.math('MULTIPLY', q, .4), .8, bump=True)
def ham(n):
    P = rest_or_object(n); q = n.noise(P, 1.6, 8, .65, 1.2); b = n.bsdf(Base_Color=n.mix(n.rng(q, .35, .65), (.52, .16, .11), (.80, .42, .32)), Roughness=.22, Subsurface_Weight=.5, Subsurface_Scale=.8, Coat_Weight=.5); n.out(b.outputs[0], q, .4, bump=True)
def flesh_(n): P = rest_or_object(n); q = n.noise(P, 4, 8); n.out(n.bsdf(Base_Color=n.mix(q, (.30, .05, .045), (.55, .16, .13)), Roughness=.2, Subsurface_Weight=.4, Subsurface_Scale=.5, Coat_Weight=.8).outputs[0], q, .3, bump=True)

# ---------- food geometry, unit-sized ----------
_prim = prim
def prim(kind, **k):
    if kind != 'rbox': return _prim(kind, **k)
    if 'p_rbox' not in bpy.data.meshes:                                    # softened, slightly slumped block
        me, bm = bpy.data.meshes.new('p_rbox'), bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.11, segments=6, profile=.6, affect='EDGES'); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .2], cuts=12, use_grid_fill=True); g = random.Random(2)
        for v in bm.verts: q = .03 * sn(v.co.x * 7 + 1) * cs(v.co.y * 6); v.co.z += q; v.co.x *= 1 + .05 * (.5 - v.co.z); v.co.y *= 1 + .05 * (.5 - v.co.z)
        for f in bm.faces: f.smooth = True
        bm.to_mesh(me); bm.free()
    return bpy.data.meshes['p_rbox']
def tube_mesh(name, V, nu, nv, closed_u=True, attrs=None):
    if name in bpy.data.meshes: return bpy.data.meshes[name]
    F = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu if closed_u else nu - 1)]; me = bpy.data.meshes.new(name); me.from_pydata(V.reshape(-1, 3).tolist(), [], F); me.polygons.foreach_set('use_smooth', [True] * len(F))
    for k, a in (attrs or {}).items(): t = me.attributes.new(k, 'FLOAT_VECTOR', 'POINT'); t.data.foreach_set('vector', np.asarray(a, np.float32).ravel())
    me.update(); return me
def lettuce_mesh(seed, rx, ry, inner=.2):
    """Ruffled leaf ring lying in XY; the rim folds over itself the way green-leaf lettuce does."""
    g = np.random.default_rng(seed); nu, nv = 2600, 60; u = np.linspace(0, 2 * np.pi, nu, endpoint=False)[None, :]; v = np.linspace(0, 1, nv)[:, None]
    def per(f, k=5): return sum(np.sin(u * (f + q) + g.uniform(0, 6.28)) * g.uniform(.5, 1) for q in range(-k, k + 1, 2)) / (k + 1) ** .75
    lobe, a, b, c = per(5, 2), per(14, 4), per(52, 9), per(131, 17); e = np.clip((v - .35) / .65, 0, 1) ** 2; e2 = np.clip((v - .7) / .3, 0, 1) ** 1.5
    R = inner + (1 - inner) * v + e * (.05 * lobe + .012 * a) - .035 * e2 * b; z = e * .11 * a + e2 * (.15 * b + .065 * c) - .20 * np.clip(v - .5, 0, 1) ** 1.3 + .02 * np.sin(9 * u + 4 * v) * v; sw = e2 * (.013 * np.roll(b, nu // 208, 1) + .0055 * np.roll(c, nu // 524, 1))
    s = (rx + ry) / 2; X = np.stack([rx * R * np.cos(u + sw), ry * R * np.sin(u + sw), np.broadcast_to(z * s * .36, R.shape)], -1); return tube_mesh(f'lettuce {seed} {rx:.2f}', X, nu, nv, True, {'rest': X * 4 / s, 'leaf': np.stack([np.broadcast_to(u, R.shape), np.broadcast_to(v, R.shape), z], -1)})
def disc_mesh(name, seed, n=220, bulge=.35):  # radius 1, half-thickness 1
    g = np.random.default_rng(seed); u = np.linspace(0, 2 * np.pi, n, endpoint=False)[None, :]; t = np.linspace(-np.pi / 2, np.pi / 2, 23)[:, None]; w = 1 + .035 * np.sin(3 * u + g.uniform(0, 6)) + .025 * np.sin(5 * u + g.uniform(0, 6)) + .015 * np.sin(9 * u); rad = np.concatenate([np.linspace(0, .86, 14)[:, None], .86 + .14 * np.cos(t) ** .6, np.linspace(.86, 0, 14)[:, None]]); z = np.concatenate([-np.ones((14, 1)), np.sin(t), np.ones((14, 1))]); return tube_mesh(name, np.stack([rad * w * np.cos(u), rad * w * np.sin(u), np.broadcast_to(z, (z.shape[0], n)) * (1 + .1 * np.sin(2 * u + g.uniform(0, 6)))], -1), n, rad.shape[0])
def melt_mesh(name, seed, drip=1.0, sq=4.0):  # softened slice, corners sag and drip; radius 1, thin
    g = np.random.default_rng(seed); n = 520; u = np.linspace(0, 2 * np.pi, n, endpoint=False)[None, :]; v = np.linspace(0, 1, 40)[:, None]; R = (np.abs(np.cos(u)) ** sq + np.abs(np.sin(u)) ** sq) ** (-1 / sq); d = sum(np.clip(np.cos(u - g.uniform(0, 6.28)), 0, 1) ** g.uniform(120, 420) * g.uniform(.4, 1.3) for _ in range(17)); e = np.clip((v - .8) / .2, 0, 1)
    top = np.stack([v * R * np.cos(u) * (1 - .03 * e * d), v * R * np.sin(u) * (1 - .03 * e * d), -.55 * np.clip(v * R - .82, 0, 9) ** 1.4 - e ** 1.6 * d * .24 * drip + .012 * np.sin(5 * u + 3 * v)], -1); bot = top[::-1].copy(); bot[..., 2] -= .055; bot[..., :2] *= .985; return tube_mesh(name, np.concatenate([top, bot]), n, 80)
def bun_mesh(k, lo=-9., hi=9.):
    """Scanned roll, sliced flat at lo/hi (unit heights, before scaling); the slice shows toasted crumb."""
    key = f'bun {k} {lo} {hi}'
    if key in bpy.data.meshes: return bpy.data.meshes[key]
    if f'hamburger_buns_{k:02d}' not in bpy.data.meshes:
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{ASSETS}/hamburger_buns/*.gltf')[0])
        for o in set(bpy.data.objects) - before:
            if o.type == 'MESH':
                me = o.data; me.name = o.name.split('.')[0]; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); a, b = co.min(0), co.max(0); co = (co - (a + b) / 2) / (b - a) * 2; u = co / np.maximum(np.linalg.norm(co, axis=1), 1e-6)[:, None]; e = 2.35; R = (np.abs(u) ** e).sum(1) ** (-1 / e); th = np.arctan2(u[:, 1], u[:, 0]); R = R * (1 + .022 * np.sin(3 * th + len(co)) * (1 - u[:, 2] ** 2) + .014 * np.sin(5 * th + 1) * (1 - u[:, 2] ** 2) + .012 * np.sin(9 * u[:, 0] + 2) * np.cos(8 * u[:, 1])); co = u * R[:, None] * .97 + co * .03; me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.use_fake_user = True   # the scan is a split roll: keep its crust, lose the crease
            bpy.data.objects.remove(o)
    me = bpy.data.meshes[f'hamburger_buns_{k:02d}'].copy(); me.name = key; me.materials.clear(); me.materials.append(newmat('Bun', bun)); me.materials.append(newmat('Crumb', crumb)); bm = bmesh.new(); bm.from_mesh(me)
    for z, up in ((lo, -1), (hi, 1)):
        if abs(z) > 1: continue
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, up), clear_outer=True); ed = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]; f = bmesh.ops.contextual_create(bm, geom=ed)['faces']
        for q in f: q.material_index = 1; q.smooth = False
    bm.to_mesh(me); bm.free(); me.update(); return me

# ---------- body: components -> one skin ----------
def _euler(r): return Euler((r[0], r[1], r[2]), 'ZYX').to_matrix().to_4x4()
def comps(name):
    d = rig_data(name); raw = np.fromfile(f'{TDIR}/{name}.bin', np.float32).reshape(-1, 10); W, out = [], []; up = Matrix.Translation((0, 0, -d['min'])) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    for i, n in enumerate(d['nodes']):
        M = (W[n['parent']] if n['parent'] >= 0 else up) @ Matrix.LocRotScale(Vector(n['p']), Euler(n['r'], 'ZYX'), Vector(n['s'])); W.append(M)
        if 'start' not in n: continue
        a = raw[n['start']:n['start'] + n['count']]; A3 = np.array(M); p = a[:, :3] @ A3[:3, :3].T + A3[:3, 3]; _, first, inv = np.unique(np.round(p * 400).astype(np.int64), axis=0, return_index=True, return_inverse=True); t = inv.reshape(-1, 3); par = np.arange(len(first)); e = np.vstack([t[:, :2], t[:, 1:]])
        while True:
            q = np.minimum(par[e[:, 0]], par[e[:, 1]]); np.minimum.at(par, par[e[:, 0]].copy(), q); np.minimum.at(par, par[e[:, 1]].copy(), q); par = par[par]
            if (par[e[:, 0]] == par[e[:, 1]]).all(): break
        lab = par[t[:, 0]]
        for c in np.unique(lab):
            f = t[lab == c]; ids, fi = np.unique(f, return_inverse=True); co = p[first][ids]; vc = a[first][ids, 6:9]; out.append(dict(glow=float(a[first][ids, 9].mean()), node=i, v=co, f=fi.reshape(-1, 3), c=vc, rgb=np.clip(a[inv.argsort()[:0]] if 0 else vc, 0, 1).mean(0) ** (1 / 2.2) * 255, ctr=(co.min(0) + co.max(0)) / 2, size=np.ptp(co, axis=0)))
    return d, W, out
FOODNODES = {'butterback': {3, 6}, 'tortoise': {42, 51, 54, 57, 60, 63}}
def classify(name, c, nm):
    r, g, b = c['rgb']; s = np.sort(c['size'])
    if name in ('yeti', 'hydra', 'mantis'):
        hi, lo = max(r, g, b), min(r, g, b); sat = (hi - lo) / max(hi, 1)
        if name == 'mantis' or c['glow'] > .1: return 'rigid'
        if name == 'yeti': return 'flesh' if sat < .30 and 85 < hi < 238 and s[2] > 1.0 and s[0] > .3 else 'rigid'
        return 'flesh' if s[0] > .3 and s[2] > 1.2 and ((b > g * 1.22 and b >= r and hi > 70) or (sat < .30 and 140 < r < 232 and b > 105 and c['ctr'][1] < 2.2)) else 'rigid'
    food = c['node'] in FOODNODES.get(name, ())
    if name == 'butterback' and food and c['ctr'][2] > 5.0: return 'drop'
    if name == 'tortoise' and (c['node'] in (51, 54, 57, 60, 63) or (c['node'] == 42 and c['ctr'][1] > 2.9 and not (abs(c['ctr'][0]) > 5 and r > g * 1.28 and r < 150))): return 'drop'
    if nm in ('eyeL', 'eyeR', 'head') and s[2] < 1.6:
        if r > 200 and g > 165 and b < 120: return 'eye'
        if max(r, g, b) < 40: return 'pupil'
        if min(r, g, b) > 235: return 'spec'
    if food and g > r * 1.55: return 'drop'
    if name == 'butterback' and nm == 'jaw': return 'flesh' if g > 120 else 'drop'
    if name == 'butterback' and nm == 'head' and s[2] < .2: return 'nostril'
    if s[1] < 1.6 and r > 160 and g > 135 and b > 95 and r < g * 1.3: return 'horn'
    if 150 < r < 205 and g < 100 and 55 < b < 100: return 'tongue'
    return 'crust' if r > g * 1.28 and s[2] < 3.4 else 'flesh'

def joint_names(d):
    out = []
    for n in d['nodes']: out.append(n['names'][0] if n['names'] else out[n['parent']] if n['parent'] >= 0 else '')
    return out
def coords(me): co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); return co.reshape(-1, 3).astype(np.float64)
def normals(me): co = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', co); return co.reshape(-1, 3).astype(np.float64)
def vremesh(me, voxel):
    o = bpy.data.objects.new('remesh', me); CUR.collection.objects.link(o); md = o.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = voxel; md.use_smooth_shade = True; bpy.context.window.scene = CUR; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); out = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return out
def nearest(V, Q): kd = kdtree.KDTree(len(V)); [kd.insert(v, i) for i, v in enumerate(V)]; kd.balance(); return np.array([kd.find(q)[1] for q in Q])
CLOSE = {'tortoise': (.55, {'head': .05, 'handL': .06, 'handR': .06, 'clawL': .03, 'clawR': .03, 'ankleL': .12, 'ankleR': .12, 'tail5': .15, 'neck1': .3, 'neck2': .3, 'gillL': .1, 'gillR': .1}), 'butterback': (.26, {'head': .07, 'jaw': .10, 'tail': .12})}
VOXEL = {'tortoise': .085, 'butterback': .034, 'yeti': .10, 'hydra': .085, 'mantis': None}
def socket(name, co, eyes):
    """Open a lid around each eyeball."""
    for c, r, dr in eyes:
        q = co - c; L = np.linalg.norm(q, axis=1); u = q / np.maximum(L, 1e-6)[:, None]; an = np.arccos(np.clip(u @ dr, -1, 1)) + (np.clip(u[:, 2], 0, 1) * .34 if name == 'butterback' else 0); hit = L < r * 1.9; lid = hit & (an < 1.45); inside = an < .80; t = np.clip((an - .80) / .22, 0, 1); tgt = np.where(inside, r * .82, r * (.86 + .30 * t - .10 * np.clip((an - 1.1) / .35, 0, 1))); k = np.where(inside, 1.0, np.clip(1.45 - an, 0, .4) / .4) * lid; co = co + u * ((tgt - L) * k)[:, None]
    return co
def lid_mesh(r, edge, span, seed=0):
    """One eyelid as a thick shell on the eyeball. Local Z looks out, Y is up; rotating it about X closes the eye."""
    key = f'lid {r:.3f} {edge} {span}'
    if key in bpy.data.meshes: return bpy.data.meshes[key]
    n, m = 90, 34; a = np.linspace(-1.42, 1.42, n)[None, :]; E = edge * np.clip(1 - (a / 1.04) ** 2, 0, 1) ** .62; th = E + np.linspace(0, 1, m)[:, None] * span; first = np.arange(m)[:, None] == 0; edge0, edge = edge, E; ro = 1.10 + .055 * np.exp(-((th - edge) / .13) ** 2) - .05 * np.clip(np.abs(th - edge) / abs(span), 0, 1); wr = .012 * np.sin((th - edge) * 26 + 1.5 * np.sin(a * 3)) * np.exp(-((th - edge) / .5) ** 2); ro = (ro + wr) * (1 - .36 * np.clip((np.abs(a) - 1.0) / .36, 0, 1) ** 1.5); ri = np.full_like(ro, 1.015)
    def sh(R): return np.stack([R * np.sin(a) + 0 * th, R * np.cos(a) * np.sin(th), R * np.cos(a) * np.cos(th)], -1)
    V = np.concatenate([sh(ri)[::-1], sh(np.where(first, 1.06, ro))]) * r; me = tube_mesh(key, V, n, 2 * m, False, {'rest': V + 3.7 + seed}); k = n * 2 * m
    for q, v in (('crust', 0), ('fold', .55), ('calm', .45), ('mouth', 0), ('face', 1)): x = me.attributes.new(q, 'FLOAT', 'POINT'); x.data.foreach_set('value', np.full(k, v, np.float32))
    x = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); g = np.concatenate([np.ones((m, n)), np.broadcast_to(np.exp(-((th - E) / .07) ** 2), (m, n))]).reshape(-1, 1); x.data.foreach_set('color', np.hstack([np.array([[.12, .165, .062]]) * (1 - g) + np.array([[.05, .022, .016]]) * g, np.ones((k, 1))]).astype(np.float32).ravel()); return me   # wet dark rim
def fuse(name, parts, d, eyes, tag, close):
    voxel = VOXEL[name]; bm = bmesh.new()
    for c in parts:
        vs = [bm.verts.new(v) for v in c['v']]
        for f in c['f']:
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    for c in parts if name == 'tortoise' else ():                          # the big torso shells are open: give them a solid core so the remesh cannot leak
        if min(c['size']) > 5:
            h = bmesh.new(); hv = [h.verts.new(c['ctr'] + (v - c['ctr']) * .93) for v in c['v']]; g = bmesh.ops.convex_hull(h, input=hv); bmesh.ops.delete(h, geom=list({v for v in h.verts if not v.link_faces}), context='VERTS'); m_ = {v: bm.verts.new(v.co) for v in h.verts}; [bm.faces.new([m_[v] for v in f.verts]) for f in h.faces]; h.free()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); src = bpy.data.meshes.new('union'); bm.to_mesh(src); bm.free()
    V = np.vstack([c['v'] for c in parts]); vc = np.vstack([c['c'] for c in parts]); vn = np.concatenate([np.full(len(c['v']), c['node']) for c in parts]); vk = np.concatenate([np.full(len(c['v']), c['k'] == 'crust') for c in parts]).astype(float); nm = joint_names(d)
    me = vremesh(src, voxel)
    if close:                                                              # morphological closing: fills the seams between limb segments with flesh
        r0, over = CLOSE.get(name, (.5, {})); small = lambda j: any(q in j for q in ('head', 'hand', 'claw', 'foot', 'ankle', 'jaw', 'finger', 'horn')); rv = np.array([over.get(nm[k], .06 if small(nm[k]) and name not in CLOSE else r0) for k in vn]); co = coords(me); r = rv[nearest(V, co)][:, None]; co2 = co + normals(me) * r; me.vertices.foreach_set('co', co2.astype(np.float32).ravel()); me.update(); fat = vremesh(me, voxel * 1.25); fc = coords(fat); r2 = r[nearest(co2[::3], fc) * 3]; fc -= normals(fat) * r2; fat.vertices.foreach_set('co', socket(name, fc, eyes).astype(np.float32).ravel()); fat.update(); me = vremesh(fat, voxel)
    n = len(me.vertices); co = coords(me); E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); deg = np.maximum(np.bincount(E.ravel(), minlength=n), 1)[:, None]
    def smooth(x, it, k=.5):
        for _ in range(it): y = np.stack([np.bincount(E[:, 0], x[E[:, 1], j], n) + np.bincount(E[:, 1], x[E[:, 0], j], n) for j in range(x.shape[1])], 1) / deg; x = x + (y - x) * k
        return x
    near = nearest(V, co); joints = sorted(set(vn.tolist())); ji = {j: i for i, j in enumerate(joints)}; w = np.zeros((n, len(joints))); w[np.arange(n), [ji[j] for j in vn[near]]] = 1; it = int((1.6 if name == 'tortoise' else .75) / voxel); w = smooth(w, it * 2); fold = np.clip((1 - w.max(1)) * 2.2, 0, 1)[:, None]
    col = smooth(vc[near], 7); crust = smooth(vk[near][:, None], 3); co = co - normals(me) * (.10 if tag == 'jaw' else 0); fine = np.array([nm[k] in ('head', 'handL', 'handR', 'clawL', 'clawR') for k in vn[near]])[:, None]; soft = smooth(co, 14); soft = soft + (soft - smooth(soft, 8)) * .4; co = np.where(fine, smooth(co, 6 if name == 'butterback' else 3), soft); calm = np.zeros((n, 1)); mouth = np.zeros((n, 1))
    for c, r, dr in eyes: calm = np.maximum(calm, np.clip(2.4 - np.linalg.norm(co - c, axis=1) / r, 0, 1)[:, None])
    if tag == 'skin' and name == 'butterback':                             # the cub's mouth stays closed: draw it as a crease where head meets jaw
        x, y, z = np.abs(co[:, 0]), co[:, 1], co[:, 2]; line = 4.06 + .30 * np.clip(x / 1.05, 0, 1.2) ** 2; m = np.exp(-((z - line) / .040) ** 2) * np.clip((-3.45 - y) / .30, 0, 1); mouth = smooth(m[:, None], 1); nn = normals(me); lip = np.exp(-((z - line - .10) / .06) ** 2) * np.clip((-3.45 - y) / .30, 0, 1); co = co + nn * (lip[:, None] * .035 - m[:, None] * .085)
    me.vertices.foreach_set('co', co.astype(np.float32).ravel())
    for k, a, t in (('col', np.hstack([col, np.ones((n, 1))]), 'FLOAT_COLOR'), ('rest', co, 'FLOAT_VECTOR'), ('crust', crust, 'FLOAT'), ('fold', fold, 'FLOAT'), ('calm', calm, 'FLOAT'), ('mouth', mouth, 'FLOAT'), ('face', smooth(np.isin(np.array([nm[k] for k in vn[near]]), ('head', 'jaw', 'eyelidL', 'eyelidR')).astype(float)[:, None], 6), 'FLOAT')):
        x = (me.color_attributes if t == 'FLOAT_COLOR' else me.attributes).new(k, t, 'POINT'); x.data.foreach_set({'FLOAT_COLOR': 'color', 'FLOAT_VECTOR': 'vector', 'FLOAT': 'value'}[t], np.asarray(a, np.float32).ravel())
    me.materials.clear(); me.name = f'{name} {tag}'; me.update(); o = bpy.data.objects.new('groups', me)
    for k, j in enumerate(joints):
        g = o.vertex_groups.new(name=f'j{j}'); q = np.round(w[:, k] * 24).astype(int)
        for lv in range(1, 25):
            ids = np.nonzero(q == lv)[0]
            if len(ids): g.add(ids.tolist(), lv / 24, 'REPLACE')
    bpy.data.objects.remove(o); print(f'{name} {tag}: {n} verts, holes {1 - (n - len(me.edges) + len(me.polygons)) // 2}', flush=True); return me

def tooth(v, f):
    """Swap a faceted spike for a smooth, slightly curved cone on the same axis."""
    w, X = np.linalg.eigh(np.cov(v.T)); ax = X[:, 2]; s = v @ ax; rad = np.linalg.norm(v - s[:, None] * ax, axis=1); L = np.ptp(s); lo, hi = rad[s < s.min() + .25 * L], rad[s > s.max() - .25 * L]
    if L < 1.25 * 2 * rad.max(): return v, f
    if lo.max() < hi.max(): ax = -ax; s = -s
    e1, e2 = X[:, 1], X[:, 0]; N, M = 20, 14; R1, R2 = np.abs(v @ e1).max(), np.abs(v @ e2).max(); u = np.linspace(0, 1, M)[:, None]; a = np.arange(N)[None, :] * math.tau / N; r = np.clip(1.0 - u, .012, 1) ** .70 * (1 - .10 * np.exp(-(u / .10) ** 2)); P = (s.min() + u * L)[..., None] * ax + (r * R1 * np.cos(a))[..., None] * e1 + (r * R2 * np.sin(a))[..., None] * e2 + (.10 * L * (u ** 2 - u))[..., None] * e2; V = P.reshape(-1, 3); F = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N) for j in range(M - 1) for i in range(N)] + [(j * N + i, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(M - 1) for i in range(N)]; return V, np.array(F)
def claw(v):
    """Turn an egg-shaped toe into a hooked claw: thick at the root, pointed at the tip."""
    ax = np.array([0, -.80, -.60]); s = v @ ax; u = (s - s.min()) / max(np.ptp(s), 1e-6); rad = v - s[:, None] * ax; taper = np.clip(1.06 - u, .02, 1) ** .62 * 1.08; L = np.ptp(s); out = rad * taper[:, None] + ((u - .45) * L * 1.12)[:, None] * ax; out[:, 1] -= .20 * L * u ** 2; out[:, 2] += .06 * L * u ** 2; return out
SKINS = {}; SKINV = 8; SKINVS = {'yeti': 9, 'tortoise': 10, 'hydra': 9}
ARMS = {n: {f'{q}{s}': f'arm {s}' for s in 'LR' for q in ('arm', 'forearm', 'hand', 'claw')} for n in ('yeti', 'tortoise', 'hydra')}
def eye_dir(c, pup):
    near = min(pup, key=lambda p: np.linalg.norm(p['ctr'] - c['ctr'])) if pup else None; dr = Vector(near['ctr'] - c['ctr']) if near is not None else Vector((0, -1, 0)); dr.z *= .2; return dr.normalized()
EYER = {'yeti': .5, 'hydra': .5, 'mantis': .5, 'tortoise': .56, 'butterback': .70}
def body(name):
    """Fused skins (main, jaw, lids) with weights, cached on disk; plus the leftover rigid parts."""
    if name in SKINS: return SKINS[name]
    d, W, C = comps(name); nm = joint_names(d)
    for c in C: c['k'] = classify(name, c, nm[c['node']])
    pup = [c for c in C if c['k'] == 'pupil']; eyes = [(c['ctr'], max(c['size']) * EYER[name], np.array(eye_dir(c, pup))) for c in C if c['k'] == 'eye']
    if name == 'butterback': eyes = [(c + dr * r * .02, r, dr) for c, r, dr in eyes]
    cache = os.path.join(TDIR, f'{name}.skin{SKINVS.get(name, SKINV)}.blend'); split = {} if name == 'butterback' else {**{j: j for j in ('jaw', 'jawL', 'jawR') if any(c['k'] in ('flesh', 'crust') and nm[c['node']] == j for c in C)}, **ARMS.get(name, {})}; tags = (['skin'] + list(dict.fromkeys(split.values()))) if VOXEL[name] else []
    if not tags: ms = []
    elif not os.path.exists(cache):
        F = [c for c in C if c['k'] in ('flesh', 'crust') and not nm[c['node']].startswith('eyelid')]; ms = [fuse(name, [c for c in F if split.get(nm[c['node']], 'skin') == t], d, eyes if t == 'skin' else [], t, t == 'skin' or t.startswith('arm ')) for t in tags]; tmp = f'{cache}.{os.getpid()}'; bpy.data.libraries.write(tmp, set(ms), fake_user=True); os.replace(tmp, cache)
    else:
        with bpy.data.libraries.load(cache) as (a, b): b.meshes = [f'{name} {t}' for t in tags]
        ms = list(b.meshes)
    SKINS[name] = (ms, tags, d, W, C, eyes); return SKINS[name]

FEAT = {'tortoise': (1.65, .66, .85), 'butterback': (2.5, .40, .30), 'hydra': (1.8, .50, .8), 'yeti': (1.3, .5, .8)}
RawTitan = Titan
class Titan(RawTitan):
    def __init__(s, name, loc=(0, 0, 0), yaw=0, sc=U, collar=None, pose=None, dice=None):
        if name not in VOXEL: return RawTitan.__init__(s, name, loc, yaw, sc, collar, pose)
        ms, tags, d, W, C, eyes = body(name); s.J, s.rest, s.sc = {}, {}, sc; s.root = empty(loc, (0, 0, yaw), name=name); s.root.scale = (sc,) * 3; up = empty((0, 0, -d['min']), (math.pi / 2, 0, 0), s.root, name + ' y-up'); s.nodes = []
        for i, n in enumerate(d['nodes']):
            o = link(bpy.data.objects.new((n['names'] or [f'{name}_{i}'])[0], None)); o.parent = up if n['parent'] < 0 else s.nodes[n['parent']]; o.rotation_mode = 'ZYX'; o.location = n['p']; o.rotation_euler = n['r']; o.scale = n['s']; o.empty_display_size = .2; s.nodes.append(o)
            for k in n['names']: s.J[k] = o; s.rest[k] = tuple(n['r'])
        for k, v in ({'tail1': -.20, 'tail2': -.12, 'tail3': .02, 'tail4': .12, 'tail5': .16} if name == 'tortoise' else {}).items(): q = s.rest[k]; s.rest[k] = (q[0] + v, q[1], q[2]); s.J[k].rotation_euler = s.rest[k]   # let the tail hang with weight
        s.lids = {}; s.name = name; nm = joint_names(d); joints = set()
        for me, t in zip(ms, tags):
            if t == 'skin' or t.startswith('arm '): pr = bpy.data.objects.new('probe', me); joints |= {int(g.name[1:]) for g in pr.vertex_groups}; bpy.data.objects.remove(pr)
        joints = sorted(joints)
        # armature bones follow the rig's joints rigidly; the skin blends between them
        arm = bpy.data.armatures.new(name + ' bones'); ao = link(bpy.data.objects.new(name + ' bones', arm)); ao.hide_render = True; bpy.context.window.scene = CUR; CUR.view_layers[0].objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
        for j in joints: b = arm.edit_bones.new(f'j{j}'); b.head = W[j].translation; b.tail = b.head + Vector((0, 0, .5))
        bpy.ops.object.mode_set(mode='OBJECT')
        for j in joints: c = ao.pose.bones[f'j{j}'].constraints.new('CHILD_OF'); c.target = s.nodes[j]; c.inverse_matrix = W[j].inverted()
        def rigid(o, node, M): o.parent = s.nodes[node]; o.matrix_basis = W[node].inverted() @ M; return o
        s.rigid = rigid; M = (newmat('Yeti hide', hide) if name == 'yeti' else skin_mat(sc, *FEAT[name])) if ms else None; s.skin = None
        for me, t in zip(ms, tags):
            if not me.materials: me.materials.append(M if t == 'skin' or t.startswith('arm ') or name == 'yeti' else skin_mat(1.0, *FEAT[name]))   # rigid parts already inherit the titan's scale
            o = link(bpy.data.objects.new(f'{name} {t}', me)); a = None; bent = t == 'skin' or t.startswith('arm ')
            if bent: a = o.modifiers.new('bones', 'ARMATURE'); a.object = ao; s.skin = o if t == 'skin' else s.skin
            else: rigid(o, nm.index(t), Matrix())
            sub = o.modifiers.new('dice', 'SUBSURF'); sub.levels = 0; sub.render_levels = 2
            fine = dice or DICE; sub.use_adaptive_subdivision = name != 'yeti' and fine > 0; sub.adaptive_pixel_size = max(.5, fine); sub.render_levels = (0 if fine <= 0 else 1) if name == 'yeti' else 2 if fine > 0 else 0   # --dice 0: far away, the mesh is already finer than a pixel
            if name == 'yeti': fur(o, sc if bent else 1.0, 7000 if t == 'skin' else 2600 if bent else 700)
        for i, c in enumerate(C):
            if c['k'] in ('horn', 'tongue'):
                key = f'{name} part {i}'
                if key not in bpy.data.meshes:
                    v = c['v'] - c['ctr']; v = claw(v) if name == 'tortoise' and nm[c['node']] in ('ankleL', 'ankleR') else v; fc = c['f']; v, fc = tooth(v, fc) if name == 'tortoise' and c['k'] == 'horn' and nm[c['node']] in ('jaw', 'head', 'upperLip', 'muzzle') and max(c['size']) < 2.4 else (v, fc); q = bpy.data.meshes.new(key); q.from_pydata(v.tolist(), [], fc.tolist()); bb = bmesh.new(); bb.from_mesh(q); bmesh.ops.holes_fill(bb, edges=[e for e in bb.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bb, faces=bb.faces); bb.to_mesh(q); bb.free(); q.polygons.foreach_set('use_smooth', [True] * len(q.polygons)); q.materials.append(newmat('Horn', horn) if c['k'] == 'horn' else newmat('Tongue', flesh_)); q.update()
                o = link(bpy.data.objects.new(c['k'], bpy.data.meshes[key])); z = o.modifiers.new('s', 'SUBSURF'); z.levels = 0; z.render_levels = 2; z.subdivision_type = 'SIMPLE' if max(c['size']) < 1.9 else 'CATMULL_CLARK'; rigid(o, c['node'], Matrix.Translation(Vector(c['ctr'])))
        for c in C:
            if c['k'] == 'nostril': rigid(obj('nostril', prim('ico', s=3), m=newmat('Nostril', lambda n: n.out(n.bsdf(Base_Color=(.006, .005, .004), Roughness=.5).outputs[0]))), c['node'], Matrix.LocRotScale(Vector(c['ctr']) + Vector((.30 * (1 if c['ctr'][0] > 0 else -1), -.03, .02)), Quaternion((0, 1, 0), .5 * (1 if c['ctr'][0] > 0 else -1)), Vector((.05, .11, .06))))
        for ni in sorted({c['node'] for c in C if c['k'] == 'rigid'}):       # rivals: every hard or sweet part keeps its colour, gets a real surface
            key = f'{name} rigid {ni}'
            if key not in bpy.data.meshes:
                L = [c for c in C if c['k'] == 'rigid' and c['node'] == ni]; off = np.cumsum([0] + [len(c['v']) for c in L]); V = np.vstack([c['v'] for c in L]); q = bpy.data.meshes.new(key); q.from_pydata(V.tolist(), [], np.vstack([c['f'] + o for c, o in zip(L, off)]).tolist()); q.polygons.foreach_set('use_smooth', [True] * len(q.polygons))
                x = q.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); x.data.foreach_set('color', np.hstack([np.vstack([c['c'] for c in L]), np.ones((len(V), 1))]).astype(np.float32).ravel()); x = q.attributes.new('glow', 'FLOAT', 'POINT'); x.data.foreach_set('value', np.concatenate([np.full(len(c['v']), c['glow']) for c in L]).astype(np.float32)); q.materials.append(newmat({'mantis': 'Chitin', 'yeti': 'Parfait ice', 'hydra': 'Glaze'}[name], treat({'mantis': (.05, .35, .30, .55, .42), 'yeti': (.45, .7, .12, .45, .75), 'hydra': (.16, .5, .22, .8, .7)}[name]))); q.update()
            o = link(bpy.data.objects.new('rigid', bpy.data.meshes[key])); z = o.modifiers.new('b', 'SUBSURF'); z.levels = 0; z.render_levels = 1; rigid(o, ni, Matrix())
        if name in ('tortoise', 'butterback'):
            for (c, r, dr), src in zip(eyes, [c for c in C if c['k'] == 'eye']):
                side = 'L' if nm[src['node']] == 'eyeL' or (name == 'butterback' and c[0] > 0) else 'R'; q = Vector(dr).to_track_quat('Z', 'Y'); rigid(obj('eyeball', prim('ico', s=6), m=newmat('Reptile eye', eye_mat)), src['node'], Matrix.LocRotScale(Vector(c), q, Vector((r,) * 3))); tilt = (.20 if name == 'tortoise' else -.12) * (1 if c[0] > 0 else -1); hold = empty(name='lid frame'); rigid(hold, nm.index('head'), Matrix.LocRotScale(Vector(c), q @ Quaternion((0, 0, 1), tilt), None)); up_, lo_ = (.60, -.72) if name == 'tortoise' else (.98, -1.05)
                for k, (e, sp) in enumerate(((up_, 1.9), (lo_, -1.7))):
                    lm = lid_mesh(r, e, sp, k * 5); lm.materials.append(skin_mat(1.0, FEAT[name][0] * 1.5, FEAT[name][1] * .36, 1.0)) if not lm.materials else None; o = obj('lid', lm); o.parent = hold; z = o.modifiers.new('dice', 'SUBSURF'); z.levels = 0; z.render_levels = 2 if (dice or DICE) > 0 else 1; z.use_adaptive_subdivision = (dice or DICE) > 0; z.adaptive_pixel_size = max(.5, dice or DICE)
                    if k == 0: s.lids['eyelid' + side] = o
            (s.cub_food if name == 'butterback' else s.shell_food)(C)
        s.set(pose or {}); s.collar = {}
        for key, m in (collar or {}).items(): s.collar[key] = s.ring(m)
    def set(s, pose, f=None):
        RawTitan.set(s, pose, f)
        for k, o in getattr(s, 'lids', {}).items():
            if k in pose: o.rotation_euler = (pose[k][0] * 1.25, 0, 0); o.keyframe_insert('rotation_euler', frame=f) if f else None
    def play(s, fn):
        if s.name != 'butterback' if hasattr(s, 'name') else True: return RawTitan.play(s, fn)
        blink = lambda t: max(math.exp(-((t - q) / .085) ** 2) for q in (1.15, 3.55, 3.95, 6.4))   # the cub is alive: it blinks
        RawTitan.play(s, lambda t: {**fn(t), 'eyelidL': (1.35 * blink(t), 0, 0), 'eyelidR': (1.35 * blink(t), 0, 0)})
    def food(s, me, node, m, loc, rot, size): return s.rigid(obj('food', me, m=None if me.materials else m), node, Matrix.LocRotScale(Vector(loc), rot, Vector(size)))
    def stack(s, node, M, R, seed, thick):
        """The game's sandwich, bottom to top, in a local frame whose +Z is 'up' the sandwich. R = (rx, ry)."""
        r = random.Random(seed); rx, ry = R; k = (rx + ry) / 2; Z = lambda a: Quaternion((0, 0, 1), a); mt = newmat
        def F(me, m, loc, rot, size): return s.rigid(obj('food', me, m=None if me.materials else m), node, M @ Matrix.LocRotScale(Vector((loc[0], loc[1], loc[2] * thick)), rot, Vector((size[0], size[1], size[2] * thick))))
        F(bun_mesh(2, hi=.35), None, (0, 0, .36 * k), Z(.6), (rx, ry, .40 * k)); F(lettuce_mesh(3, rx * 1.10, ry * 1.10), mt('Lettuce', lettuce), (0, 0, .545 * k), Z(0), (1, 1, 1)); F(lettuce_mesh(8, rx * 1.02, ry * 1.02), mt('Lettuce', lettuce), (0, 0, .60 * k), Z(.9), (1, 1, 1))
        for i in range(8): a = i / 8 * math.tau + .2; F(disc_mesh(f'tomato {i % 4}', i % 4), mt('Tomato', tomato), (.56 * rx * cs(a), .58 * ry * sn(a), (.675 + .035 * (i % 2)) * k), Quaternion((r.uniform(-1, 1), r.uniform(-1, 1), 0), .05), (.43 * k, .43 * k, .048 * k))
        for q in (-1, 1): F(melt_mesh('ham', 9, .1, 2.2), mt('Ham', ham), (.42 * q * rx, 0, .765 * k), Quaternion((0, 1, 0), .03 * q), (.62 * rx, .84 * ry, .25 * k))
        F(melt_mesh('cheese a', 2), mt('Cheese', cheese), (0, 0, .815 * k), Z(.35), (.93 * rx, .93 * ry, .95 * k)); F(bun_mesh(1 if seed == 4 else 2, lo=-.42), None, (0, 0, 1.08 * k), Z(2.2), (rx * .99, ry * .99, .58 * k)); top = 1.62 * k
        F(melt_mesh('butter', 5, 1.9, 5), mt('Butter pat', butter_), (0, 0, top + .03 * k), Z(.4), (.40 * k, .40 * k, .62 * k)); F(prim('rbox'), mt('Butter pat', butter_), (0, 0, top + .09 * k), Z(.4), (.46 * k, .46 * k, .17 * k))
    def cub_food(s, C): s.stack(3, Matrix.Translation((0, .15, 4.55)), (2.75, 3.25), 4, .98)
    def shell_food(s, C): s.stack(42, Matrix.Translation((0, 1.5, 24.3)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), (6.4, 7.5), 2, .82)

def collar_light(c, e):
    def f(n):
        s = n.new('ShaderNodeSeparateXYZ'); n.set(s.inputs[0], n.new('ShaderNodeTexCoord').outputs['Object']); a = n.math('ARCTAN2', s.outputs[1], s.outputs[0]); seg = n.rng(n.math('SINE', n.math('MULTIPLY', a, 64)), -.82, -.55, .06, 1); b = n.bsdf(Base_Color=(.02, .02, .022), Roughness=.25, Coat_Weight=1.0, Emission_Color=c); n.set(b.inputs['Emission Strength'], n.math('MULTIPLY', seg, e)); n.out(b.outputs[0], fog=False)
    return f
BLUEC['blue'] = newmat('Collar diodes', collar_light((.01, .42, 1.0), 2.4)); REDC['red'] = newmat('Collar fault diodes', collar_light((1.0, .02, .008), 2.6))
