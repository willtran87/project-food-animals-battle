# Cuts the rendered shots into the finished film: triptych, inked impact frames, pixel dissolve, synthesised sound.
# uv run --no-project --with scipy,numpy,pillow python cinematics/cold-open/edit.py <renderDir> <outDir> [sound] [fps=12]     ("sound" writes only the soundtrack)
import sys, os, glob, math, random, subprocess, wave
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); RATE = next((int(a[4:]) for a in sys.argv[3:] if a.startswith('fps=')), 12)   # rendered pictures per second
ONES = {'s08', 's14a', 's14b', 's14c'}                                      # impacts are rendered at the full 24
CUT = [('s01', 6), ('s02', 4), ('s03', 4), ('s06', 4),                                # a queue under a lit bridge, a ripple, heads lift: it is behind the bridge
       ('s07', 7), ('s07b', 5), ('s07c', 5), ('s08', 4),                              # through the bridge, over the quay, up their street, and the foot comes down
       ('s09', 7), ('s04', 3),                                                        # the look up, and what falls out of the sky
       ('s10', 6), ('s11', 3), ('s12', 4), ('s13', 4), ('s15', 1), ('s14a', 2), ('s14c', 3.5), ('s14b', 5),   # it turns, it sees the three, it drinks the light, flash, fire, and what the fire does to them
       ('s16a', 3), ('s16', 6), ('s17', 3), ('s18', 5), ('s19', 3), ('s20', 6), ('s21', 6)]     # what the blast uncovered, what is coming up behind it, and what it decides
SCENES = [n for n, _ in CUT if n not in ('s15', 's14a', 's14b')]              # flash, recoil, hits and explosions are one scene; stills are numbered in film order
AT = {}; T = 0
for n, d in CUT: AT[n] = T; T += d
SR = 48000; rng = np.random.default_rng(7)

# ---------- sound ----------
mix = np.zeros((int((T + 1) * SR), 2)); send = np.zeros_like(mix)
tt = lambda d: np.arange(int(d * SR)) / SR
filt = lambda x, lo=None, hi=None, o=2: sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos') if lo and hi else butter(o, lo or hi, 'high' if lo else 'low', fs=SR, output='sos'), x)
noise = lambda d: rng.standard_normal(int(d * SR))
def env(d, a, r): t = tt(d); return np.clip(t / max(a, 1e-4), 0, 1) * np.clip((d - t) / max(r, 1e-4), 0, 1)
def put(x, t, g=1.0, pan=0.0, wet=.25):
    i = int(t * SR); x = x[:max(0, len(mix) - i)] * g; s = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1); mix[i:i + len(x)] += s; send[i:i + len(x)] += s * wet
def thud(t, g=1.0, f=46, d=2.2):
    x = tt(d); put(np.sin(2 * np.pi * (f * x + 34 * (1 - np.exp(-x * 9)) / 9 * 1.6)) * np.exp(-x * 2.4), t, g, 0, .35); put(filt(noise(d), hi=170) * np.exp(-x * 3.2) * 2.6, t, g * .8, 0, .5); put(filt(noise(.5), 300, 2600) * np.exp(-tt(.5) * 16), t, g * .22, 0, .4)
def roar(t, d, f, g, bend=.35, rough=28, pan=0):
    x = tt(d); p = f * (1 + bend * np.sin(np.pi * np.clip(x / d, 0, 1) ** .7)) * (1 + .03 * np.interp(x, np.linspace(0, d, 40), rng.standard_normal(40))); ph = 2 * np.pi * np.cumsum(p) / SR
    s = sum(np.sin(ph * k + 1.8 * np.sin(ph * .5)) / k ** .8 for k in range(1, 12)); s = s * (.65 + .35 * np.sin(2 * np.pi * rough * x)) + 2.2 * filt(noise(d), 200, 2400)
    s = filt(s, 90, 700) + .7 * filt(s, 900, 2300); put(np.tanh(s * .5) * env(d, .12, d * .55), t, g, pan, .6)
def pad(t, d, notes, g, a=1.5, r=1.5, bright=1400):
    x = tt(d); s = np.zeros((len(x), 2))
    for m in notes:
        f = 440 * 2 ** ((m - 69) / 12)
        for k in range(5): q = ((x * f * (1 + (k - 2) * .0032) * (1 + .0015 * np.sin(2 * np.pi * 5 * x + k)) + k * .37) % 1) * 2 - 1; s[:, k % 2] += q; s[:, 1 - k % 2] += q * .4
    for c, pn in ((0, -.6), (1, .6)): put(filt(s[:, c], hi=bright) * env(d, a, r) / len(notes), t, g, pn, .5)
def pluck(t, m, g, d=2.6, pan=0): x = tt(d); f = 440 * 2 ** ((m - 69) / 12); put(sum(np.sin(2 * np.pi * f * k * x) * np.exp(-x * (1.7 + k * 1.3)) / k ** 1.4 for k in (1, 2, 3, 4.02)), t, g, pan, .7)
def sweep(t, d, a, b, g, lo=0): x = tt(d); put(np.sin(2 * np.pi * np.cumsum(a * (b / a) ** (x / d)) / SR) * env(d, .05, .05), t, g, 0, .4)
def swell(t, d, lo, hi, g, a, r, pan=0): put(filt(noise(d), lo, hi) * env(d, a, r), t, g, pan, .3)
def crunch(t, g):
    for _ in range(70): u = rng.exponential(.12); k = tt(.03); put(filt(noise(.03), 900, 7000) * np.exp(-k * 160), t + min(u, .9), g * rng.uniform(.3, 1), rng.uniform(-.6, .6), .15)
def patter(t, d, g, n=95):
    for u in rng.uniform(0, d, int(n * d)): k = tt(.03); put(np.sin(2 * np.pi * rng.uniform(700, 2400) * k) * np.exp(-k * 190), t + u, g * rng.uniform(.15, 1), rng.uniform(-.9, .9), .2)

def soundtrack():
    a = AT; wind = lambda t, d, g, hi=700: swell(t, d, 120, hi, g, 1.2, 1.2)
    wind(0, 10.5, .10); x = tt(6.4); put((np.sin(2 * np.pi * 60 * x) + .5 * np.sin(2 * np.pi * 120 * x)) * env(6.4, 1.5, .15), 0, .035)
    for i in range(26): u = rng.uniform(.4, 5.7); swell(u, .32, 500, 2600, .035, .1, .2, rng.uniform(-.2, .8))                    # shuffling feet
    thud(a['s02'] + .7, .32); thud(a['s02'] + 2.4, .6)
    t = a['s01'] + 3.3; sweep(t, 1.3, 196, 41, .045); [crunch(t + u, .05) for u in (0, .22, .5, .8, 1.05)]; thud(a['s01'] + 4.9, .22)                       # the bridge lights die, and something far off is why
    wind(a['s03'], 4.6, .07); swell(a['s03'] + .9, 2.6, 700, 3200, .05, 2.0, .5); pad(a['s03'] + 1.2, 4.6, (53, 57, 60, 64), .10, 2.6, 1.2, 1100)   # everyone breathes in
    wind(a['s04'], 3, .06); pad(a['s04'], 3.0, (53, 57, 60, 64), .10, .5, .12, 1100)   # something warm falls from what stands over them
    for u, m in ((1.7, 88), (2.1, 84), (2.5, 91), (2.8, 86)): pluck(a['s04'] + u - .02, m, .05, 1.6, rng.uniform(-.5, .5))
    for i in range(4): k = tt(.24); put(np.sign(np.sin(2 * np.pi * (690 if i % 2 else 560) * k)) * env(.24, .01, .02), t + .9 + i * .3, .018, .5, .5)
    s = a['s06']; wind(s, 10.5, .10, 420); x = tt(2.6); horn = sum(np.sin(2 * np.pi * 87.3 * k * x) / k for k in range(1, 9)); put(filt(horn, hi=620) * env(2.6, .3, .7), s + .25, .11, -.5, .9)
    roar(s + 2.6, 2.4, 34, .20, .2, 17, .3); [thud(s + u, g) for u, g in ((1.7, .4), (3.35, .5))]
    [thud(a['s06'] + u, g) for u, g in ((1.36, .55), (3.06, .7))]
    s = a['s07']; swell(s, 7, 30, 160, .5, .8, .4); [thud(s + u, g) for u, g in ((1.19, .8), (2.89, .9), (4.59, 1.0), (6.29, .9))]; T0 = s + .85                   # steel takes the load, then does not (times from bridge_sim.py)
    for f0, g, d in ((58, .16, 3.4), (87, .10, 2.8), (133, .06, 2.2)): x = tt(d); y = np.cumsum(f0 * (1 + .10 * np.sin(2 * np.pi * 1.7 * x) + .05 * np.sin(2 * np.pi * 6.1 * x)) * (1 - .45 * x / d)) / SR; put(filt(np.tanh(3 * np.sin(2 * np.pi * y) + 1.4 * np.sin(2 * np.pi * 2.03 * y)), 70, 1500) * env(d, .35, .9), T0 - .45, g * .75, 0, .6)
    [crunch(s + u, g) for u, g in ((.92, .55), (1.05, .8), (1.22, .7), (1.42, .5), (1.7, .4), (2.2, .25), (2.8, .25), (3.4, .2), (4.3, .35), (4.8, .3), (5.4, .25))]; [pluck(s + u, m, .14, 2.2, q) for u, m, q in ((1.06, 33, -.5), (1.4, 40, .5), (2.6, 28, .1), (4.3, 26, -.3))]; thud(s + 1.05, .8, 40, 2.4)
    for u, q in ((1.20, .45), (1.81, -.5)):                                                                                # the main cables part: a crack, a falling whip of steel, and the wires singing after it
        k = tt(.10); put(filt(noise(.10), 700, 9000) * np.exp(-k * 55), s + u, .85, q, .7); thud(s + u, .7, 58, 1.2); x = tt(1.5); put(np.sin(2 * np.pi * np.cumsum(170 + 2100 * np.exp(-x * 4.2)) / SR) * np.exp(-x * 3.2), s + u + .02, .075, q, .8); swell(s + u + .05, 1.0, 900, 6000, .16, .03, .9, q)
    for u, g, q in ((3.8, .3, .4), (4.35, .55, -.2), (4.62, .6, .3), (5.05, .55, 0), (5.35, .7, -.4), (5.6, .9, .2), (5.9, .7, -.1), (6.2, .55, .4), (6.55, .7, -.3)): thud(s + u, .8 * g, 34, 1.6); swell(s + u, 1.6, 250, 5200, .24 * g, .02, 1.4, q)      # and it all goes into the water
    roar(s + 4.45, 2.4, 58, .42, .5, 31)
    s = a['s07b']; swell(s, 5, 180, 3600, .16, 1.0, 1.4); swell(s, 5, 30, 130, .5, .4, .4); [(thud(s + u, g, 38, 2.8), crunch(s + u, .5), swell(s + u, 1.9, 300, 6000, .30, .01, 1.7)) for u, g in ((1.35, .85), (3.75, .95))]                 # ashore
    for k in range(20): put(np.sign(np.sin(2 * np.pi * (740 if k % 2 else 988) * tt(.20))) * env(.20, .01, .02), a['s07b'] + 1.75 + k * .44, .0055, .55, .7) if a['s07b'] + 1.95 + k * .44 < a['s08'] + 1.0 else None                    # one car alarm, until the foot
    s = a['s07c']; swell(s, 5, 28, 140, .6, .6, .3); [(thud(s + u, g, 38, 2.6), crunch(s + u, .16 + .07 * k)) for k, (u, g) in enumerate(((.48, .95), (1.98, 1.05), (3.48, 1.15)))]; [put(noise(.05) * env(.05, .002, .04), s + u + q, .10, rng.uniform(-.7, .7), .5) for u in (.48, 1.98, 3.48) for q in (.08, .14, .23)]
    t = a['s08'] + 1.0; swell(a['s08'], 1.0, 40, 420, .30, .9, .06); thud(t, 2.3, 38, 3.0); thud(t + .05, 1.2, 27, 2.6); swell(t, 2.8, 60, 3800, .42, .005, 2.6)
    for i in range(34): u = rng.exponential(.9); k = tt(.09); put(filt(noise(.09), rng.uniform(300, 1500), 5200) * np.exp(-k * 45), t + .25 + u, .16 * rng.uniform(.3, 1), rng.uniform(-.9, .9), .3)
    s = a['s09']; swell(s, 7, 28, 90, .55, 1.5, .6)
    for i in range(4): swell(s + .5 + i * 1.5, .62, 900, 3400, .035, .3, .3, .1); swell(s + 1.2 + i * 1.5, .6, 500, 2200, .025, .2, .4, .1)            # one small person breathing
    roar(s + 4.6, 2.5, 30, .22, .12, 13)
    s = a['s10']; pad(s, 2.0, (41, 53, 57, 60), .20, .5, .5); pad(s + 1.5, 2.3, (46, 53, 58, 62, 65), .26, .5, .4, 2200); pad(s + 3.3, 2.65, (48, 55, 60, 64, 67, 72), .33, .3, .25, 3200)  # full and sincere
    [thud(s + u, .55) for u in (.25, 1.15, 2.2)]; roar(s + 3.35, 2.55, 62, .60, .5, 31)
    s = a['s11']; swell(s, 3, 30, 100, .4, .1, .2)
    for i in range(2): x = tt(.8); put(np.sin(2 * np.pi * 932 * x) * np.exp(-x * 5) + .4 * np.sin(2 * np.pi * 1864 * x) * np.exp(-x * 8), s + .46 + i * 1.848 * .68, .05, 0, .8)
    s = a['s12']
    for i, (u, f, b, r) in enumerate(((.08, 48, .3, 22), (1.0, 92, .7, 46), (1.95, 210, .9, 70))): thud(s + u, 1.1, 64, 1.3); thud(s + u + .22, .6, 74, .9); roar(s + u + .15, 1.75, f, .42, b, r, (-.6, 0, .6)[i])
    s = a['s13']; sweep(s + .35, 2.3, 392, 49, .07); swell(s + .3, 3.4, 60, 300, .22, 2.6, .3)                                                                            # the morning winds down
    x = tt(3.3); r = (x / 3.3) ** 2.6; put(filt(noise(3.3), 300, 7000) * r, s + .7, .34, 0, .1); put(np.sin(2 * np.pi * np.cumsum(70 * (14 ** (x / 3.3))) / SR) * r, s + .7, .16, 0, .1)
    s = a['s14a'] + .34; d = 6.75; x = tt(d); wob = 1 + .10 * np.sin(2 * np.pi * 11 * x) + .06 * np.sin(2 * np.pi * 23 * x + 1); far = np.interp(x, [0, 1.62, 1.70, 5.12, 5.2, d], [1, 1, .72, .72, .55, .5])           # the beam is a pressure, not a note; it steps back at the wider shots
    low = np.tanh(2.2 * (np.sin(2 * np.pi * np.cumsum(43 * wob) / SR) + .6 * np.sin(2 * np.pi * np.cumsum(64.5 * wob) / SR))); mid = np.tanh(3 * filt(noise(d), 180, 900) * (1 + .5 * np.sin(2 * np.pi * 31 * x))); hiss = filt(noise(d), 2200, 9000) * (.7 + .3 * np.abs(filt(noise(d), hi=18)) / .05)
    put((low * .52 + mid * .95 + np.clip(hiss, -2, 2) * .46) * far * env(d, .006, .16), s, .62, 0, .35); thud(s, 1.7, 44, 2.0); swell(s, .5, 400, 7000, .5, .003, .48)
    s = a['s14c']                                                                                                          # what it lands on: the blow, the voice, the blast behind
    for u, f, b, r, q in ((.42, 48, .3, 22, -.3), (1.52, 92, .7, 46, .1), (2.42, 210, .9, 70, .4)): thud(s + u, 1.7, 50, 1.6); swell(s + u, .9, 200, 6500, .55, .004, .85, q); crunch(s + u, .5); roar(s + u + .10, 1.5, f, .62, b, r, q)
    thud(s + .78, 1.3, 36, 2.4); [crunch(s + u, g) for u, g in ((.78, .9), (.95, .6), (1.2, .5), (1.6, .35), (2.1, .3))]; [(thud(s + u, 1.1, 42, 1.8), swell(s + u, 1.7, 40, 3600, .26, .006, 1.5)) for u in (1.18, 2.11, 2.99)]      # the yeti goes into the block behind it
    s = a['s14b']; thud(s + .27, 1.2, 50, 1.4); crunch(s + .27, .4); roar(s + .35, 1.3, 190, .34, .8, 66, .4); [(thud(s + u, .55, 70, .8), crunch(s + u, .22)) for u in (.77, .97, 1.18)]; roar(s + 2.9, 2.0, 44, .26, .2, 20, .3)                                                                                                     # each tower as the beam goes through
    for u, g, f in ((1.50, 1.4, 42), (1.68, 1.4, 38), (1.90, 1.7, 36), (2.08, 1.2, 46), (2.25, 1.2, 50), (2.42, 1.3, 44), (2.55, 1.5, 40)): thud(s + u, g, f, 2.0); swell(s + u, 1.9, 40, 4200, .30, .006, 1.7)
    swell(s + 1.7, 5.6, 30, 260, .8, .05, 4.4); [crunch(s + u, .3) for u in (2.3, 2.7, 3.1, 3.7, 4.3)]
    s = a['s16a']; swell(s, 3, 300, 2400, .12, .05, 2.6); wind(s, 3.4, .06); [swell(s + u, .9, 90, 420, .16, .4, .45) for u in (.7, 1.9)]; patter(s + 1, 2, .02)                       # settling dust, and something large breathing in it
    for i in range(3): thud(a['s15'] + i / 3, .7, 80, .32)
    s = a['s16']; patter(s, 6, .035); wind(s, 6, .06); [thud(s + u, g, 40, 1.8) for u, g in ((.96, .24), (2.56, .34), (4.16, .46), (5.76, .6))]
    for u, m in ((.6, 69), (1.5, 72), (2.4, 76), (3.6, 74), (4.7, 69)): pluck(s + u, m, .10, 3.2)
    for i in range(4): swell(s + .4 + i * 1.35, .7, 160, 700, .09, .35, .3, .25)
    s = a['s17']; x = tt(.8); put(np.sin(2 * np.pi * 932 * x) * np.exp(-x * 6), s + .15, .05, 0, .8); x = tt(2.1); q = np.sign(np.sin(2 * np.pi * np.cumsum(110 + 640 * (x / 2.1) ** 2) / SR)); put(filt(q, 200, 4200) * env(2.1, .01, .02) * (.5 + .5 * (noise(2.1) > .2)), s + .9, .10, 0, .3); roar(s + 1.0, 1.9, 78, .4, .55, 44)
    s = a['s18']; x = tt(2.3); put(filt(noise(2.3), 50, 900) * (x / 2.3) ** 2 * 1.5, s, .75, 0, .02); put(np.sin(2 * np.pi * np.cumsum(120 - 74 * x / 2.3) / SR) * (x / 2.3) ** 1.5, s, .5, 0, .02)      # the roar cuts dead
    for i in range(24): u = rng.uniform(0, 2.4); k = tt(.03); put(filt(noise(.03), 1500, 6000) * np.exp(-k * 170), s + 2.45 + u, .05, rng.uniform(-.5, .5), .5)
    x = tt(2.7); put(np.sin(2 * np.pi * 38 * x) * (.6 + .4 * np.sin(2 * np.pi * 9 * x)) * env(2.7, .2, .1), s + 2.3, .16)
    s = a['s19']; x = tt(2.3); put(filt(np.sign(np.sin(2 * np.pi * np.cumsum(750 * np.exp(-x * 1.5)) / SR)), 100, 1800) * env(2.3, .01, 1.4), s, .035, 0, .5); [thud(s + u, .5, 52, .5) for u in (.6, .85, 1.9, 2.15)]
    s = a['s20']; swell(s, 1.45, 40, 420, .30, .7, .1); thud(s + 1.5, 1.5, 40, 3); swell(s + 1.5, 1.8, 60, 2400, .28, .005, 1.6); patter(s + 1.95, 4.2, .03, 70); pad(s + 2.4, 4.2, (53, 57, 60, 64), .20, 1.6, .8, 1500)
    for u, m in ((2.6, 69), (3.3, 72), (4.0, 77), (4.9, 76)): pluck(s + u, m, .10, 3)
    s = a['s21']; pad(s, 3.4, (41, 53, 60, 65, 69, 72), .30, .5, 1.6, 2600); arp = (65, 69, 72, 77, 81, 77, 72, 69)
    for i in range(30):                                                                                                       # strings hand over to square waves as the picture turns to pixels
        u = 1.9 + i * .125; k = tt(.16); f = 440 * 2 ** ((arp[i % 8] + (12 if i > 15 else 0) - 69) / 12); put(np.sign(np.sin(2 * np.pi * f * k)) * np.exp(-k * 9), s + u, .045 * min(1, i / 12), .4 * (-1) ** i, .25)
    for u in (2.9, 3.9, 4.9): k = tt(.4); put(np.round(2 * np.sin(2 * np.pi * np.cumsum(150 * np.exp(-k * 14) + 42) / SR)) / 2 * np.exp(-k * 8), s + u, .30, 0, .1)
    ir = noise(2.8) * np.exp(-tt(2.8) * 2.3); ir = filt(ir, 90, 5200); ir /= np.sqrt((ir ** 2).sum()); wet = np.stack([fftconvolve(send[:, c], np.roll(ir, c * 331))[:len(mix)] for c in (0, 1)], 1)
    dead = int((a['s18'] + 2.3) * SR); wet[dead:dead + int(.5 * SR)] *= .15
    y = (mix + .55 * wet)[:int(T * SR)]; y = np.tanh(y * 1.15); y[-int(.7 * SR):] *= np.linspace(1, 0, int(.7 * SR))[:, None]; y *= .92 / np.abs(y).max()
    with wave.open(f'{OUT}/sound.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
    rms = [np.sqrt((y[int(AT[n] * SR):int((AT[n] + d) * SR)] ** 2).mean()) for n, d in CUT]; print('loudness per shot', ' '.join(f'{n}:{20 * math.log10(r + 1e-9):.0f}' for (n, _), r in zip(CUT, rms)))

# ---------- picture ----------
W, H = 1920, 804
rate = lambda n: 24 if n in ONES else RATE
def frames(n): return sorted(glob.glob(f'{SRC}/{n}/*.jpg'))
def fit(im): return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
def triptych(t, src):
    """Three panels slam in; each plays from its own cue. The three look left, back across the cut at the titan."""
    sk, o = 90, Image.new('RGB', (W, H))
    for k, (t0, cue) in enumerate(((.08, .1), (1.0, .75), (1.95, 1.65))):
        if t < t0: continue
        im = Image.open(src[k][min(len(src[k]) - 1, int((t - t0 + cue) * RATE + 1e-6))]).convert('RGB'); m = Image.new('L', (W, H), 0); x0, x1 = k * W / 3, (k + 1) * W / 3; slide = int((1 - min(1, (t - t0) / .17)) ** 2 * H * (-1 if k % 2 else 1))
        ImageDraw.Draw(m).polygon([(x0 + (sk if k else -99) + 6, 0), (x1 + (sk if k < 2 else 99) - 6, 0), (x1 - (sk if k < 2 else -99) - 6, H), (x0 - (sk if k else 99) + 6, H)], fill=255)
        c = Image.new('RGB', (W, H)); c.paste(im, (int((x0 + x1) / 2 - im.width / 2), 0)); s = Image.new('RGB', (W, H)); s.paste(c, (0, slide)); q = Image.new('L', (W, H), 0); q.paste(m, (0, slide)); o.paste(s, (0, 0), q)
    return o
def ink(path, k):
    g = ImageOps.autocontrast(Image.open(path).convert('L').filter(ImageFilter.GaussianBlur(1.8))); r = random.Random(4 + k); cx, cy = 1080, 338; hi = (255, 255, 255), (222, 28, 18), (12, 8, 8); lo = (12, 8, 8), (20, 4, 4), (255, 255, 255)
    im = ImageOps.colorize(g.point(lambda v: 255 if v > 105 else 0), lo[k], hi[k]); d = ImageDraw.Draw(im)
    for _ in range(110):
        a = r.uniform(-1.25, 1.25); w = r.uniform(.001, .012); q = r.uniform(255, 630); d.polygon([(cx + q * math.cos(a), cy + q * math.sin(a))] + [(cx + 2250 * math.cos(a + e), cy + 2250 * math.sin(a + e)) for e in (-w, w)], fill=lo[k])
    return im
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .5
PX, CL = 8, 32                                                               # pixel size and dissolve cell at the end of the film
CELL = np.random.default_rng(3).random((H // CL + 1, W // CL))
def pixels(im, p):
    if p <= 0: return im
    s = ImageEnhance.Contrast(ImageEnhance.Color(im.resize((W // PX, H // PX + 1), Image.BOX)).enhance(1.6)).enhance(1.15); a = np.asarray(s, float); b = np.tile(BAYER, (a.shape[0] // 4 + 1, a.shape[1] // 4 + 1))[:a.shape[0], :a.shape[1], None]
    px = Image.fromarray(np.clip(np.round((a + b * 26) / 28) * 28, 0, 255).astype('uint8')).resize((W, a.shape[0] * PX), Image.NEAREST).crop((0, 0, W, H)); x = np.linspace(0, 1, CELL.shape[1])[None, :]
    return Image.composite(px, im, Image.fromarray((((p * 1.5 - (1 - x) * .5) > CELL) * 255).astype('uint8')).resize((W, CELL.shape[0] * CL), Image.NEAREST).crop((0, 0, W, H)))
YY, XX = np.mgrid[0:H, 0:W]; VIG = (1 - .26 * np.clip(((XX - W / 2) / (W / 2)) ** 2 * .62 + ((YY - H / 2) / (H / 2)) ** 2 * .38, 0, 1) ** 1.3)[..., None].astype(np.float32)
def blur(a, r): k = 4; q = a.reshape(H // k, k, W // k, k, 3).mean((1, 3)); q = gaussian_filter(q, (r / k, r / k, 0), truncate=3); return np.stack([np.asarray(Image.fromarray(q[..., c]).resize((W, H), Image.BICUBIC)) for c in range(3)], -1)
def grade(im, seed, strength=1.0):
    """Lens and stock: highlight bloom, warm halation, vignette, a gentle curve, silver grain."""
    a = (np.asarray(im, np.float32) / 255) ** 2.2; hot = np.clip(a - .55, 0, None) * 1.6; a = a + strength * (blur(hot, 12) * .22 + blur(hot, 54) * np.array([.34, .20, .13], np.float32)); a = a * VIG; a = np.clip(a, 0, 1.6); a = np.where(a > .75, .75 + .25 * np.tanh((a - .75) / .25), a) ** (1 / 2.2)
    a = a - .012 * np.sin(np.clip(a, 0, 1) * 2 * np.pi); g = np.random.default_rng(seed).standard_normal((H, W, 1)).astype(np.float32); g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1) + np.roll(g, (1, 1), (0, 1))) / 2; lum = a.mean(-1, keepdims=True); a = a + g * .0075 * (1 - .65 * np.clip(lum, 0, 1)) * strength
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
def one(job):
    n, i, src, k = job; t = i / rate(n); im = triptych(t, src) if n == 's12' else ink(src[i], min(2, i * 12 // RATE // 4)) if n == 's15' else fit(Image.open(src[i]).convert('RGB')); im = im if n == 's15' else grade(im, k)
    return pixels(im, (t - 2.0) / 2.4) if n == 's21' else im
STILL = {'s02': .72, 's06': .8, 's07': .62, 's07b': .5, 's07c': .75, 's01': .4, 's08': .44, 's09': .95, 's10': .9, 's12': .98, 's13': .85, 's14c': .52, 's16a': .9, 's16': .8, 's17': .6, 's18': .7, 's20': .75, 's21': .62}
def picture():
    jobs, keep = [], {}
    for n, d in CUT:
        src = [frames('s12' + c) for c in 'abc'] if n == 's12' else frames(n); have = min(map(len, src)) if n == 's12' else len(src); q = rate(n); m = int(d * q); assert have >= m, f'{n}: {have} of {m} frames'; u = STILL.get(n, .6)
        if n in SCENES: keep[len(jobs) + int(m * u)] = f's{SCENES.index(n) + 1:02d}'
        jobs += [(n, i, src, len(jobs) + i) for i in range(m)]
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-', '-i', f'{OUT}/sound.wav', '-r', '24', '-c:v', 'libx264', '-preset', 'slow', '-crf', next((a[4:] for a in sys.argv[3:] if a.startswith('crf=')), '19'), '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-g', '48', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', f'{OUT}/cold-open.mp4'], stdin=subprocess.PIPE)
    with ProcessPoolExecutor(8) as ex:
        for k, im in enumerate(ex.map(one, jobs, chunksize=4)):
            [ff.stdin.write(im.tobytes()) for _ in range(24 // rate(jobs[k][0]))]
            if k in keep: im.save(f'{OUT}/{keep[k]}.jpg', quality=86, optimize=True)
    ff.stdin.close(); ff.wait(); print('frames', len(jobs), 'size', round(os.path.getsize(f'{OUT}/cold-open.mp4') / 1e6, 1), 'MB')

if __name__ == '__main__':
    soundtrack()
    if 'sound' not in sys.argv[3:]: picture()
