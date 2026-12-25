# Photoreal render of the cold open. Same shots and animation as blockout.py, rebuilt surfaces, people, food and light.
#
# Rebuild from nothing (Blender 5.1, a GPU with 24 GB for three jobs at once, about three hours for --step 2):
#   1. export-titans.mjs                  the game's own titan models -> <rigDir>   (usage in that file)
#   2. fetch-assets.py <assets>           scans, sky, human base mesh (CC0) and two cars (CC BY, see CREDITS.md), checksummed
#   3. build-people.py  <assets>/human <rigDir> child  |  a,b  |  c,d  |  e,f  |  hand      dressed people, clay to cloth
#   4. blender -b --factory-startup -P hyper.py -- <rigDir> <outDir> <assets>/scans --samples 64 --step 2 [--shots s20,s21]
#      the impact shots s05, s08, s14a and s14b need --step 1: edit.py plays them at the full 24 pictures a second
#   5. edit.py <outDir> <filmDir>         cut, grade and sound
# --step 2 renders 12 pictures a second; running again with --step 1 adds only the in-between frames for 24 (then edit.py ... fps=24).
# A stopped render picks up where it left off. The first run builds and caches each titan's skin in <rigDir>.
# Other options: --width 1920  --probe .5,.9 (single test frames)  --frames 45-69  --dice 2.5  --noise .02
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); part = lambda f: compile(open(os.path.join(HERE, f), encoding='utf8').read().split('# ---------- render ----------')[0], f, 'exec')
exec(part('blockout.py')); ASSETS = A[2]; DICE = float(opt('--dice', 2.5)); FURK = 1 if DICE > 0 else .35   # --dice 0 (far titans): also fewer, thicker hairs on the yeti
for f in ('hyper_titan.py', 'hyper_world.py', 'hyper_people.py', 'hyper_props.py', 'hyper_shots.py', 'hyper_approach.py', 'hyper_stage.py', 'hyper_bridge.py', 'hyper_scenes.py'):
    if os.path.exists(os.path.join(HERE, f)): exec(part(f))
STEP = int(opt('--step', 2)); PROBE = [float(x) for x in opt('--probe', '').split(',') if x]; FRAMES = opt('--frames', '')
for k, (fn, sec) in S.items():
    if ONLY and k not in ONLY: continue
    D = sec; t = time.time(); fn(); finish(); s = CUR; built = time.time() - t; c = s.cycles; s.render.engine = 'CYCLES'; c.device = 'GPU'; c.samples = SAMPLES; c.use_adaptive_sampling = True; c.adaptive_threshold = float(opt('--noise', .02)); c.use_denoising = True; c.denoiser = 'OPTIX' if opt('--denoiser', '') == 'optix' else 'OPENIMAGEDENOISE'; c.transparent_max_bounces = 16; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 4; c.volume_bounces = 1; c.sample_clamp_indirect = 5; c.caustics_reflective = c.caustics_refractive = False; c.offscreen_dicing_scale = 16; s.cycles_curves.shape = 'RIBBONS'
    if s.get('march'): c.volume_biased, c.volume_step_rate, c.volume_max_steps, c.volume_bounces = True, 3.0, 64, 0   # big dust and fire: same look, a third of the time
    try: c.denoising_use_gpu = True
    except Exception: pass
    R = s.render; R.resolution_x = WIDTH; R.resolution_y = round(WIDTH / 2.39 / 2) * 2; R.fps = FPS; s.frame_start = 1; s.frame_end = int(sec * FPS); s.frame_step = STEP; R.use_persistent_data = not PROBE; R.image_settings.file_format = 'JPEG'; R.image_settings.quality = 96; R.use_motion_blur = True; R.motion_blur_shutter = .5
    for o in s.objects:
        if o.name.startswith(('tortoise', 'butterback', 'yeti', 'hydra')) and o.type == 'MESH': o.cycles.use_motion_blur = False
    if k.startswith('s12'): R.resolution_x = round(WIDTH * .42 / 2) * 2
    s.view_settings.look = 'AgX - Medium High Contrast'
    if '--norender' in A: continue
    t = time.time(); os.makedirs(f'{OUT}/{k}', exist_ok=True)
    if PROBE:
        for q in PROBE: s.frame_start = s.frame_end = 1 + int(q * sec * FPS / 2) * 2; R.filepath = f'{OUT}/{k}_{int(q * 100):02d}_'; bpy.ops.render.render(animation=True, scene=s.name)
    else:
        if FRAMES: s.frame_start, s.frame_end = [int(x) for x in FRAMES.split('-')]
        R.use_overwrite = False; R.filepath = f'{OUT}/{k}/'; bpy.ops.render.render(animation=True, scene=s.name)
    print(f'DONE {k} build {built:.1f}s render {time.time() - t:.1f}s', flush=True)
