# How the bridge comes down. Pure numpy: rigid pieces of deck, steel bars that buckle and tear, hangers and main cables, pushed by the titan's own body.
# simulate(front, back, grid, fps, seconds) -> dict of arrays; hyper_bridge.py turns it into geometry. Metres, seconds, tonnes.
import numpy as np, math

Y0, DECK, TOP, WATER, G = 1400.0, 48.0, 128.0, -2.5, 9.81
SPAN = 228.0                                                                 # the loose part of the main span is |x| < SPAN; the towers stand at 230
KEEP = (-176.0, 170.0)                                                       # beyond this the deck stays up on what is left
ROWS = (-10.0, -3.5, 3.2, 10.0)
cable_z = lambda x: DECK + 7 + (TOP - DECK - 7) * (x / 230.0) ** 2

def build(seed=5):
    r = np.random.default_rng(seed); xs = [-SPAN]
    while xs[-1] < SPAN - 1: a = abs(xs[-1] + 1.5); xs.append(min(SPAN, xs[-1] + (3.0 if a < 62 else 6.0)))
    xs = np.array(xs); n = len(xs); P = np.zeros((n, 4, 2))                   # plan of the joints: straight along the kerbs, ragged between the lanes
    for j, y in enumerate(ROWS): P[:, j, 0] = xs; P[:, j, 1] = y
    P[1:-1, 1:3, 0] += r.uniform(-1.0, 1.0, (n - 2, 2)); P[1:-1, 1:3, 1] += r.uniform(-.9, .9, (n - 2, 2))
    X, M, chunk, cid = [], [], [], np.full((n - 1, 3), -1)
    for i in range(n - 1):
        for j in range(3):
            c = [P[i, j], P[i + 1, j], P[i + 1, j + 1], P[i, j + 1]]; cid[i, j] = len(chunk); b = len(X); area = .5 * abs(sum(c[k][0] * c[(k + 1) % 4][1] - c[(k + 1) % 4][0] * c[k][1] for k in range(4)))
            for z in (DECK - .6, DECK + .6): X += [(q[0], Y0 + q[1], z) for q in c]
            M += [area * 1.2 * 2.4 / 8] * 8; chunk.append(range(b, b + 8))
    chunk = np.array(chunk); links = []                                       # coincident corners of neighbours: rebar holds them until it tears
    for i in range(n - 1):
        for j in range(3):
            a = chunk[cid[i, j]]
            if i < n - 2: b = chunk[cid[i + 1, j]]; links += [(a[1 + z], b[0 + z]) for z in (0, 4)] + [(a[2 + z], b[3 + z]) for z in (0, 4)]
            if j < 2: b = chunk[cid[i, j + 1]]; links += [(a[3 + z], b[0 + z]) for z in (0, 4)] + [(a[2 + z], b[1 + z]) for z in (0, 4)]
    links = np.array(links); edge = {-1: [], 1: []}                           # deck-edge corners the steel hangs on: (x, bottom particle, top particle)
    for i in range(n - 1): edge[-1].append((xs[i], chunk[cid[i, 0]][0], chunk[cid[i, 0]][4])); edge[1].append((xs[i], chunk[cid[i, 2]][3], chunk[cid[i, 2]][7]))
    def node(p, m): X.append(p); M.append(m); return len(X) - 1
    seg, L, kind, brk, strut = [], [], [], [], []
    def dist(a, b): return math.dist(X[a], X[b])
    def bar(a, b, k, m=.25):                                                  # two halves and a joint in the middle, so that it can fold
        q = [(u + v) / 2 for u, v in zip(X[a], X[b])]; q[1] += r.uniform(-.03, .03); q[2] += r.uniform(-.03, .03); c = node(q, m); l = dist(a, b); strut.append((a, b, l))
        for u, v in ((a, c), (c, b)): seg.append((u, v)); L.append(dist(u, v)); kind.append(k); brk.append(1.045 + r.uniform(0, .05))
    side = np.zeros(0)
    for s in (-1, 1):
        near = lambda x: min(edge[s], key=lambda e: abs(e[0] - x)); bot = [(x, node((x, Y0 + s * 9, DECK - 6), .5)) for x in np.arange(-SPAN + 3, SPAN, 6)]
        for (x, a), (x2, b) in zip(bot, bot[1:]): bar(a, b, 1, .35)
        for x, a in bot: bar(near(x - 3)[1], a, 0); bar(a, near(x + 3)[1], 0)
    cab = {}
    for s in (-1, 1):
        cx = np.arange(-228, 229, 6.0); cab[s] = [node((x, Y0 + s * 11, cable_z(x)), .9) for x in cx]
        for a, b in zip(cab[s], cab[s][1:]): seg.append((a, b)); L.append(dist(a, b)); kind.append(3); brk.append(9)
        for x, a in zip(cx, cab[s]):
            if round(x) % 12 or abs(x) > 222: continue
            e = min(edge[s], key=lambda e: abs(e[0] - x))[2]; prev = a; p0, p1 = np.array(X[a]), np.array(X[e])
            for k in (1, 2, 3, 4): b = e if k == 4 else node(tuple(p0 + (p1 - p0) * k / 4), .03); seg.append((prev, b)); L.append(dist(prev, b)); kind.append(2); brk.append(1.05 + r.uniform(0, .04)); prev = b
    cs_ = [(c[i], c[i + k], dist(c[i], c[i + k])) for c in cab.values() for k in (2, 3, 5) for i in range(len(c) - k)]
    return dict(cstrut=np.array([q[:2] for q in cs_]), CSL=np.array([q[2] for q in cs_]), x=np.array(X), m=np.array(M), chunk=chunk, links=links, seg=np.array(seg), L=np.array(L), kind=np.array(kind), brk=np.array(brk), strut=np.array([s[:2] for s in strut]), SL=np.array([s[2] for s in strut]), cab={s: np.array(v) for s, v in cab.items()}, xs=xs, plan=P, cid=cid)

def simulate(front, back, grid, fps=24, seconds=7.0, sub=20, its=6, seed=5, wave=105.0, snap=(1.0050, 1.0062), latest=(2.35, 2.75), log=print):
    """front/back[f, ix, iz]: the body's nearest and farthest y on a grid (x0, dx, z0, dz), one per picture."""
    grow = lambda a, op: op.reduce([np.roll(np.roll(a, i, 1), k, 2) for i in (-1, 0, 1) for k in (-1, 0, 1)]); front, back = grow(front, np.minimum), grow(back, np.maximum)      # close the gaps between sampled points
    B = build(seed); x = B['x'].copy(); rest = x.copy(); w = 1 / B['m']; N = len(x); v = np.zeros_like(x); ch = B['chunk']; nc = len(ch); r = np.random.default_rng(seed + 1); D = nc * 8; dt = 1 / fps / sub
    q0 = rest[ch] - rest[ch].mean(1, keepdims=True); lk, seg, L = B['links'], B['seg'], B['L']; la = np.ones(len(lk), bool); sa = np.ones(len(seg), bool); st = np.ones(len(B['strut']), bool); half = np.full(len(seg), -1); half[:2 * len(st)] = np.repeat(np.arange(len(st)), 2); cst = np.ones(len(B['cstrut']), bool)
    sd = np.sign(rest[:, 1] - Y0); lat = np.clip((rest[:, 1] - Y0) / 10, -1, 1); Ts, xb = {-1: 1e9, 1: 1e9}, {-1: -19.0, 1: 22.0}; cable = np.zeros(N, bool); [cable.__setitem__(B['cab'][s], True) for s in (-1, 1)]; pin = np.concatenate([[B['cab'][s][0], B['cab'][s][-1]] for s in (-1, 1)]); w[pin] = 0
    keep = (rest[:, 0] < KEEP[0]) | (rest[:, 0] > KEEP[1]); cl = {s: L[(B['kind'] == 3) & np.isin(seg[:, 0], B['cab'][s])].sum() for s in (-1, 1)}; csum = {s: np.where((B['kind'] == 3) & np.isin(seg[:, 0], B['cab'][s]))[0] for s in (-1, 1)}
    x0, dx, z0, dz = grid; nf = int(fps * seconds) + 1; out_x = np.zeros((nf, N, 3), np.float32); out_a = np.zeros((nf, len(seg)), bool); out_R = np.zeros((nf, nc, 3, 3), np.float32); out_c = np.zeros((nf, nc, 3), np.float32); ev = []; wet = np.zeros(nc, bool); loose = np.zeros(nc, bool); R = np.tile(np.eye(3), (nc, 1, 1))
    def scatter(i, d, n): return np.stack([np.bincount(i, d[:, k], n) for k in range(3)], 1)
    for f in range(nf):
        out_x[f] = x; out_a[f] = sa; out_R[f] = R; out_c[f] = x[ch].mean(1)
        for k in range(sub):
            t = (f + k / sub) / fps; F = min(f + k / sub, len(front) - 1.001); i0 = int(F); a_ = F - i0
            up = {s: np.where(keep & ~cable, 1.0, (t < Ts[s] + np.abs(rest[:, 0] - xb[s]) / wave).astype(float)) for s in (-1, 1)}; hold = np.where(cable | (np.abs(rest[:, 1] - Y0) > 10.5), np.where(sd < 0, up[-1], up[1]), up[-1] * (.5 - lat / 2) + up[1] * (.5 + lat / 2))
            v[:, 2] -= G * (1 - hold) * dt; v[w == 0] = 0; uw = x[:, 2] < WATER; v[uw] *= .86; v[uw, 2] = np.maximum(v[uw, 2], -7.0); p = x + v * dt
            gx = np.clip((x[:, 0] - x0) / dx, 0, front.shape[1] - 1.001); gz = np.clip((x[:, 2] - z0) / dz, 0, front.shape[2] - 1.001); ix, iz = np.round(gx).astype(int), np.round(gz).astype(int); fy = front[i0, ix, iz] * (1 - a_) + front[i0 + 1, ix, iz] * a_ - .35; by = back[i0, ix, iz]; inx = (x[:, 0] > x0) & (x[:, 0] < x0 + dx * front.shape[1]) & (x[:, 2] > z0)
            for it in range(its):
                c = x if False else p; hz = hold * .055 / its * 2; hl = hold * np.where(cable, .0009, .0016) * np.clip(np.abs(rest[:, 0]) / 60, .02, 1); p[:, 2] += (rest[:, 2] - p[:, 2]) * hz; p[:, :2] += (rest[:, :2] - p[:, :2]) * hl[:, None]; p[pin] = rest[pin]
                i, j = lk[la].T; d = p[j] - p[i]; wi, wj = w[i], w[j]; dd = d / (wi + wj)[:, None]; cnt = np.bincount(np.concatenate([i, j]), minlength=N); s1 = scatter(np.concatenate([i, j]), np.concatenate([dd * wi[:, None], -dd * wj[:, None]]), N); p += s1 / np.maximum(cnt, 1)[:, None] * 1.25
                on = np.where(sa)[0]; i, j = seg[on].T; d = p[j] - p[i]; l = np.linalg.norm(d, axis=1) + 1e-9; tie = B['kind'][on] >= 2; C = l - L[on]; C[tie & (C < 0)] = 0; ws = w[i] + w[j] + 1e-9; dd = d * (C / l / ws)[:, None]; cnt = np.bincount(np.concatenate([i, j]), minlength=N); s1 = scatter(np.concatenate([i, j]), np.concatenate([dd * w[i][:, None], -dd * w[j][:, None]]), N); p += s1 / np.maximum(cnt, 1)[:, None] * 1.3
                i, j = B['strut'][st].T; d = p[j] - p[i]; l = np.linalg.norm(d, axis=1) + 1e-9; C = np.minimum(0, l - .985 * B['SL'][st]) * .12; dd = d * (C / l / (w[i] + w[j]))[:, None]; p += scatter(np.concatenate([i, j]), np.concatenate([dd * w[i][:, None], -dd * w[j][:, None]]), N) * .5
                i, j = B['cstrut'][cst].T; d = p[j] - p[i]; l = np.linalg.norm(d, axis=1) + 1e-9; C = np.minimum(0, l - .975 * B['CSL'][cst]) * .5; dd = d * (C / l / (w[i] + w[j] + 1e-9))[:, None]; p += scatter(np.concatenate([i, j]), np.concatenate([dd * w[i][:, None], -dd * w[j][:, None]]), N) * .5
                if it % 3 == 2 or it == its - 1:
                    q = p[ch]; c = q.mean(1, keepdims=True); A = np.einsum('nki,nkj->nij', q - c, q0); U, S, Vt = np.linalg.svd(A); U[:, :, 2] *= np.sign(np.linalg.det(U @ Vt))[:, None]; R = U @ Vt; p[ch.ravel()] = (c + np.einsum('nij,nkj->nki', R, q0)).reshape(-1, 3)
                hit = inx & (p[:, 1] > fy) & (p[:, 1] < np.minimum(by, fy + 13)) & (fy < 1e5); p[hit, 1] = fy[hit]; p[pin] = rest[pin]
            vn = (p - x) / dt; vb = (front[i0 + 1, ix, iz] - front[i0, ix, iz])[hit] * fps; vn[hit, 0] *= .985; vn[hit, 2] *= .992; vn[:D, 2] = np.minimum(vn[:D, 2], 4.5); vn[hit, 2] = np.minimum(vn[hit, 2], 6.0); vn[hit, 1] = np.maximum(vn[hit, 1], np.clip(vb, -16, 0) * 1.05); v = np.clip(vn, -60, 60) * (1 - .10 * dt); x = p
            # what tears
            d = np.linalg.norm(x[lk[:, 1]] - x[lk[:, 0]], axis=1); bad = la & (d > .34); near = np.abs(rest[lk[:, 0], 0]) < 70
            if bad.any():
                la[bad] = False; [ev.append((t, *x[lk[b, 0]], 0)) for b in np.where(bad)[0][::3]]; g = np.arange(len(lk)) // 4; few = np.bincount(g, la, minlength=g[-1] + 1); la[(few[g] <= 2)] = False
            l = np.linalg.norm(x[seg[:, 1]] - x[seg[:, 0]], axis=1) / L; bad = sa & (l > B['brk'])
            if bad.any(): sa[bad] = False; [ev.append((t, *x[seg[b, 0]], 1)) for b in np.where(bad)[0][::2]]; h = half[bad]; st[h[h >= 0]] = False
            for s, thr, tl in ((1, snap[0], latest[0]), (-1, snap[1], latest[1])):
                if Ts[s] > 1e8:
                    e = l[csum[s]] * L[csum[s]]; strain = e.sum() / cl[s]
                    if (strain > thr and t > 1.2) or t > tl:
                        m = csum[s][np.argmin(np.abs(rest[seg[csum[s], 0], 0] + 3 - xb[s]))]; sa[m] = False; Ts[s] = t; cx_ = rest[seg[m, 0], 0] + 3; cst &= ~((np.sign(rest[B['cstrut'][:, 0], 1] - Y0) == s) & (rest[B['cstrut'][:, 0], 0] < cx_) & (rest[B['cstrut'][:, 1], 0] > cx_)); ev.append((t, *x[seg[m, 0]], 2)); cn = B['cab'][s]; far = np.sign(rest[cn, 0] - xb[s]); near = np.exp(-np.abs(rest[cn, 0] - xb[s]) / 55); v[cn, 0] += far * 22 * near; v[cn, 2] += r.uniform(9, 14) * near; v[cn, 1] -= 7 * near; log(f'cable {s:+d} snaps at {t:.2f} s, strain {strain:.4f}')
        cz = x[ch].mean(1)[:, 2]; new = (cz < WATER) & ~wet; [ev.append((f / fps, *x[ch[c]].mean(0), 3)) for c in np.where(new)[0]]; wet |= new
    B.update(X=out_x, alive=out_a, R=out_R, C=out_c, events=np.array(ev), q0=q0, snaps=(Ts[1], Ts[-1])); return B

if __name__ == '__main__':                                                   # python bridge_sim.py body.npz sheet.jpg : a quick look, no Blender
    import sys, time
    from PIL import Image, ImageDraw
    b = np.load(sys.argv[1]); t0 = time.time(); S = simulate(b['front'], b['back'], b['grid'], seconds=float(b['front'].shape[0] - 1) / 24); print(f'{time.time() - t0:.0f} s', len(S['chunk']), 'pieces,', len(S['seg']), 'bars,', len(S['events']), 'events; joints torn', int((S['events'][:, 4] == 0).sum()), 'steel', int((S['events'][:, 4] == 1).sum()), 'splashes', int((S['events'][:, 4] == 3).sum()))
    cam, tgt, f = np.array([-64, 1192, 10.]), np.array([4, 1400, 60.]), 24.5 / 36 * 640; fw = (tgt - cam) / np.linalg.norm(tgt - cam); rt = np.cross(fw, [0, 0, 1]); rt /= np.linalg.norm(rt); u = np.cross(rt, fw)
    def pr(p): d = p - cam; z = np.maximum(d @ fw, 1); return np.stack([320 + f * (d @ rt) / z, 134 - f * (d @ u) / z], -1)
    ims = []; x0, dx, z0, dz = b['grid']; nf = len(S['X'])
    for k in range(20):
        i = min(nf - 1, int(k * (nf - 1) / 19)); im = Image.new('RGB', (640, 268), (205, 190, 195)); d = ImageDraw.Draw(im); fr = b['front'][i]; ii, jj = np.where(fr < 1e5); pts = pr(np.stack([x0 + ii * dx, fr[ii, jj], z0 + jj * dz], 1)); [d.rectangle((a - 1.6, c - 1.6, a + 1.6, c + 1.6), fill=(120, 150, 110)) for a, c in pts]
        Q = np.einsum('nij,nkj->nki', S['R'][i], S['q0']) + S['C'][i][:, None]; pq = pr(Q.reshape(-1, 3)).reshape(-1, 8, 2); order = np.argsort(-(S['C'][i] - cam) @ fw)
        for c in order:
            if S['C'][i][c, 2] < -3: continue
            for face, col in (((0, 1, 2, 3), (70, 66, 66)), ((4, 5, 6, 7), (52, 50, 52)), ((0, 1, 5, 4), (120, 112, 106)), ((1, 2, 6, 5), (100, 94, 90)), ((3, 0, 4, 7), (100, 94, 90))): d.polygon([tuple(pq[c][q]) for q in face], fill=col)
        a, c = pr(S['X'][i][S['seg'][:, 0]]), pr(S['X'][i][S['seg'][:, 1]])
        for s in np.where(S['alive'][i])[0]: d.line((*a[s], *c[s]), fill=(40, 44, 50), width=2 if S['kind'][s] == 3 else 1)
        d.line((0, *(pr(np.array([[0, 9e4, -2.5]]))[0][1:]), 640, pr(np.array([[0, 9e4, -2.5]]))[0][1]), fill=(150, 130, 140)); d.text((6, 4), f'{i / 24:.2f}', fill=(0, 0, 0)); ims.append(im)
    W = Image.new('RGB', (640 * 4, 268 * 5)); [W.paste(im, (640 * (k % 4), 268 * (k // 4))) for k, im in enumerate(ims)]; W.save(sys.argv[2], quality=88)
