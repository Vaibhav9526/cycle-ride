"""Photo sheets -> 3D: silhouettes are inflated into a closed surface, photos projected back on.
Outputs public/models/<name>.bin (+json) and public/tex/<name>.webp"""
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import fast_simplification as fs
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = HERE + '/raw/'; OUT = HERE + '/../public/'
os.makedirs(OUT + 'models', exist_ok=True); os.makedirs(OUT + 'tex', exist_ok=True)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def load(n):
    im = np.asarray(Image.open(RAW + n + '.png').convert('RGBA')).astype(np.float32); return im
def bleed(rgb, m, feather=2):
    """push edge colours outwards so projection never samples background"""
    core = nd.binary_erosion(m, iterations=feather); 
    if core.sum() < 50: core = m
    idx = nd.distance_transform_edt(~core, return_distances=False, return_indices=True); return rgb[idx[0], idx[1]]
def views(im, thr=128):
    m = im[..., 3] > thr; m = nd.binary_opening(m, iterations=1); lab, n = nd.label(nd.binary_dilation(m, iterations=6)); ob = nd.find_objects(lab); ar = nd.sum(m, lab, range(1, n + 1)); big = sorted(np.argsort(ar)[::-1][:3]); r = []
    for i in big:
        mk = (lab == i + 1) & m; ys, xs = np.where(mk); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; r.append(dict(m=mk[y0:y1, x0:x1], rgb=im[y0:y1, x0:x1, :3], cx=(x0 + x1) / 2, cy=(y0 + y1) / 2, box=(x0, y0, x1, y1)))
    return r
def nets(F, lo, h):
    """vectorised surface nets; F>0 inside"""
    s = F > 0; X, Y, Z = F.shape; c = np.zeros((X - 1, Y - 1, Z - 1, 3), np.float32); w = np.zeros((X - 1, Y - 1, Z - 1), np.float32)
    for ax in range(3):
        o = [q for q in range(3) if q != ax]; a = F.take(range(0, F.shape[ax] - 1), ax); b = F.take(range(1, F.shape[ax]), ax); cr = (a > 0) != (b > 0); t = np.where(cr, a / np.where(cr, a - b, 1), 0)
        for i in (0, 1):
            for j in (0, 1):
                sl = [slice(None)] * 3; sl[o[0]] = slice(i, F.shape[o[0]] - 1 + i); sl[o[1]] = slice(j, F.shape[o[1]] - 1 + j); q = cr[tuple(sl)]; w += q; c[..., ax] += t[tuple(sl)] * q; c[..., o[0]] += i * q; c[..., o[1]] += j * q
    act = w > 0; idx = np.full(act.shape, -1, np.int64); idx[act] = np.arange(act.sum()); g = np.stack(np.nonzero(act), 1); V = (g + c[act] / w[act][:, None]) * h + lo; T = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; a = F.take(range(0, F.shape[ax] - 1), ax) > 0; b = F.take(range(1, F.shape[ax]), ax) > 0; p = np.stack(np.nonzero(a != b), 1); p = p[(p[:, u] > 0) & (p[:, v] > 0) & (p[:, u] < F.shape[u] - 1) & (p[:, v] < F.shape[v] - 1)]; ins = a[tuple(p.T)]; du = np.eye(3, dtype=int)[u]; dv = np.eye(3, dtype=int)[v]; q = [idx[tuple((p - k).T)] for k in (0 * du, du, du + dv, dv)]
        A = np.stack([q[0], q[1], q[2], q[0], q[2], q[3]], 1); B = np.stack([q[0], q[2], q[1], q[0], q[3], q[2]], 1); T.append(np.where(ins[:, None], A, B).reshape(-1, 3))
    return V.astype(np.float32), np.concatenate(T).astype(np.int64)
def vnormals(V, T):
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, k], f) for k in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def simp(V, T, target):
    if len(T) <= target: return V, T
    v, t = fs.simplify(V, T.astype(np.int32), target_reduction=1 - target / len(T), agg=4); return v.astype(np.float32), t.astype(np.int64)
def samp(A, y, x): return nd.map_coordinates(A.astype(np.float32), [np.clip(y, 0, A.shape[0] - 1), np.clip(x, 0, A.shape[1] - 1)], order=1)
def inflate(m, q=3):
    """distance + local thickness (at reduced res), returned at full res in px"""
    dt = nd.distance_transform_edt(m); s = dt[::q, ::q]; R = np.zeros_like(s); pk = (nd.maximum_filter(s, 3) == s) & (s > 1); P = np.stack(np.nonzero(pk), 1); v = s[pk]; o = np.argsort(v); H, W = s.shape
    for (y, x), r in zip(P[o], v[o]):
        k = int(r / q) + 1; y0, y1, x0, x1 = max(0, y - k), min(H, y + k + 1), max(0, x - k), min(W, x + k + 1); yy, xx = np.ogrid[y0:y1, x0:x1]; d = (yy - y) ** 2 + (xx - x) ** 2 <= (r / q + .8) ** 2; sub = R[y0:y1, x0:x1]; sub[d] = np.maximum(sub[d], r)
    R = np.maximum(R, s); R = np.kron(R, np.ones((q, q)))[:m.shape[0], :m.shape[1]]; R = np.pad(R, ((0, m.shape[0] - R.shape[0]), (0, m.shape[1] - R.shape[1])), mode='edge'); mm = m.astype(np.float32); R = nd.gaussian_filter(R * mm, 5) / np.maximum(nd.gaussian_filter(mm, 5), .05); return dt, np.maximum(R, 1)
def atlas(parts, size):
    """paste images (rgb float) side by side scaled; returns image and per-part (u0,v0,du,dv) in 0..1 (v down)"""
    pad = 8; W = sum(p.shape[1] + pad * 2 for p in parts); H = max(p.shape[0] + pad * 2 for p in parts); A = np.zeros((H, W, 3), np.float32); r = []; x = 0
    for p in parts: q = np.pad(p, ((pad, H - p.shape[0] - pad), (pad, pad), (0, 0)), mode='edge'); A[:, x:x + q.shape[1]] = q; r.append(((x + pad) / W, pad / H, p.shape[1] / W, p.shape[0] / H)); x += q.shape[1]
    im = Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)); sc = size / max(W, H); im = im.resize((int(W * sc) // 4 * 4, int(H * sc) // 4 * 4), Image.LANCZOS); return im, r
def save(name, lods, meta, img):
    bufs = []; off = 0; meta['lods'] = []
    for l in lods:
        d = {}
        for k, a in l.items(): b = a.tobytes(); b += b'\0' * (-len(b) % 4); d[k] = [off, int(a.size), a.dtype.name, int(a.shape[1]) if a.ndim > 1 else 1]; bufs.append(b); off += len(b)
        meta['lods'].append(d)
    open(OUT + f'models/{name}.bin', 'wb').write(b''.join(bufs)); json.dump(meta, open(OUT + f'models/{name}.json', 'w'), allow_nan=False); img.save(OUT + f'tex/{name}.webp', quality=88, method=4); print(name, [l['index'].size // 3 for l in lods], off // 1024, 'KB', img.size, flush=True)

# ------------------------------------------------------------------ people
def person(name, H=1.72, skirt=False, slip=False):
    F, S, B = sorted(views(load(name)), key=lambda v: v['cx']); s = H / F['m'].shape[0]; fm = nd.binary_fill_holes(F['m']) if skirt else F['m']; h, w = fm.shape; rows = np.arange(h)
    # trunk run per row = run containing the head axis
    hx = np.where(fm[int(h * .06)])[0].mean(); hx = np.where(fm[int(h * .1)])[0].mean()
    def run(y):
        r = np.where(np.diff(np.concatenate([[0], fm[y].astype(int), [0]])))[0].reshape(-1, 2); return r
    # armpit: lowest row (from top) where trunk separates from arms
    pit = next(y for y in range(int(h * .2), int(h * .6)) if len(run(y)) >= 3 and any(a < hx < b for a, b in run(y))); a, b = [q for q in run(pit) if q[0] < hx < q[1]][0]; tl, tr = a, b
    arm = np.zeros_like(fm)
    for y in range(int(h * .15), int(h * .75)):
        for q in run(y):
            if y > pit + 1:
                if q[1] < hx - .02 / s and q[1] <= (tl + (hx - tl) * .35) and y < h * .72 and not (a < hx < b and False): 
                    if q[0] < tl or y < h * .62: arm[y, q[0]:q[1]] = q[0] < tl
                if q[0] > hx + .02 / s and q[0] >= tr - (tr - hx) * .35 and (q[1] > tr): arm[y, q[0]:q[1]] = 1
    # a dupatta hanging free of the kurta is not an arm: keep the biggest connected piece on each side
    lb, n = nd.label(arm, np.ones((3, 3)))
    if n:
        cnt = np.bincount(lb.ravel(), minlength=n + 1); cx_ = nd.center_of_mass(arm, lb, range(1, n + 1)); keep = [max((i + 1 for i, c in enumerate(cx_) if (c[1] > hx) == sd), key=lambda i: cnt[i], default=0) for sd in (True, False)]; arm = np.isin(lb, [k for k in keep if k])
    # above the armpit: everything beyond the armpit columns, slanting in
    yy, xx = np.mgrid[0:h, 0:w]; up = (yy <= pit + 1) & (yy > h * .155) & fm; arm |= up & ((xx < tl + (pit - yy) * .10) | (xx > tr - (pit - yy) * .10)); armf = nd.gaussian_filter(arm.astype(np.float32), .012 / s) / np.maximum(nd.gaussian_filter(fm.astype(np.float32), .012 / s), .05)
    dt, R = inflate(fm); t = np.clip(dt / R, 0, 1); prof = np.sqrt(np.clip(1 - (1 - t) ** 2.4, 0, 1))
    # side depth per row (facing left => +z is towards smaller x)
    sm = np.asarray(Image.fromarray(S['m']).resize((int(S['m'].shape[1] * h / S['m'].shape[0]), h))) ; sz = np.array([(np.where(r)[0].min(), np.where(r)[0].max()) if r.any() else (np.nan, np.nan) for r in sm]); 
    for k in (0, 1): bad = np.isnan(sz[:, k]); sz[bad, k] = np.interp(rows[bad], rows[~bad], sz[~bad, k])
    mid = np.median((sz[int(h * .25):int(h * .5)]).mean(1)); zf = (mid - sz[:, 0]) * s; zb = (mid - sz[:, 1]) * s  # front>0, back<0
    head = int(h * .148); zfs = zf.copy(); face = slice(int(h * .035), int(h * .128)); y = rows[face]; base = np.minimum(nd.gaussian_filter1d(nd.minimum_filter1d(zf, int(.05 / s)), .012 / s), zf); zfs[face] = base[face]; zfs = nd.gaussian_filter1d(zfs, .004 / s); nose = np.clip(zf - zfs, 0, .04); zbs = nd.gaussian_filter1d(zb, .006 / s)
    cz = (zfs + zbs) / 2; hd = (zfs - zbs) / 2
    if not skirt: # legs: in profile both legs overlap, fine; clamp shoes separately
        pass
    ra = R * s * .96; ac = np.full(h, cz[pit]) ; # arm centre line depth
    af = np.interp(rows, [pit, h * .5], [0, .02]); ac = ac + af
    D = armf * ra + (1 - armf) * hd[:, None]; C = armf * ac[:, None] + (1 - armf) * cz[:, None]
    if not skirt: # inner legs rounder than whole-body depth when thin
        leg = (yy > h * .55) & (yy < h * .93) & (armf < .5); D = np.where(leg, np.minimum(D, R * s * 1.45), D)
    # hands are broad front-to-back: give them palm depth
    for sd in (1, -1):
        am = arm & ((xx > hx) if sd > 0 else (xx < hx)); tip = np.where(am.any(1))[0].max(); k = (tip - yy) * s; palm = np.interp(k, [0, .02, .07, .12, .17, .21], [.014, .027, .038, .040, .030, 0]); D = np.where((k < .21) & am, np.maximum(D, palm), D)
    front = C + D * prof; back = C - D * prof; X = (xx - hx) * s; front += (nose[:, None] * np.exp(-(X / .0135) ** 2)) * (yy < head)
    ey = h * .066; front -= .009 * np.exp(-((np.abs(X) - .031) / .013) ** 2 - ((yy - ey) * s / .010) ** 2) * (1 if True else 0)
    # volume
    r = .0062; pad = .03; nx, ny = int(w * s / r) + 10, int(H / r) + 10; z0, z1 = min(zb.min(), -.12) - pad, max(zf.max(), .12) + pad; nz = int((z1 - z0) / r); gx = (np.arange(nx) - 5) * r; gy = (np.arange(ny) - 5) * r; gz = z0 + np.arange(nz) * r
    px = gx / s; py = h - gy / s; GY, GX = np.meshgrid(py, px, indexing='ij'); ins = nd.distance_transform_edt(fm) - nd.distance_transform_edt(~fm); f = samp(front, GY, GX); b = samp(back, GY, GX); e = samp(ins, GY, GX) * s; out = (GX < 0) | (GX > w - 1) | (GY < 0) | (GY > h - 1); e[out] = -r
    Fv = np.minimum(np.minimum(f[..., None] - gz, gz - b[..., None]), (e * 1.0)[..., None] + .0) ; Fv = nd.gaussian_filter(Fv, .55); Fv = Fv.transpose(1, 0, 2) # x,y,z
    V, T = nets(Fv, np.array([-5 * r - hx * s, -5 * r, z0]), r)
    # keep x: viewer's right in the front photo = person's left = +x when facing +z -> front photo x to the right is +x  (camera at +z looking -z sees +x on the right)
    # joints
    acen = lambda side, y: (lambda c: c.mean() if len(c) else np.nan)(np.where(arm[int(y)] & ((np.arange(w) > hx) if side > 0 else (np.arange(w) < hx)))[0])
    J = {}
    for side, k in ((1, 'L'), (-1, 'R')):
        ys = np.where((arm & ((xx > hx) if side > 0 else (xx < hx))).any(1))[0]; tip = ys.max(); wy = tip - .175 / s * .80; sy = pit - .055 / s; sx = (tr if side > 0 else tl) - side * .012 / s; ex, wx = None, acen(side, wy); eyy = sy + (wy - sy) * .52; ex = acen(side, eyy); q = lambda xp, yp, z: [float((xp - hx) * s), float((h - yp) * s), float(z)]
        J['kk' + k] = q(acen(side, tip - .085 / s), tip - .085 / s, ac[int(tip - .085 / s)]); J['tip' + k] = q(acen(side, tip - 2), tip, ac[int(tip)])
        J['sh' + k] = q(sx, sy, ac[pit]); J['el' + k] = q(ex, eyy, ac[int(eyy)]); J['wr' + k] = q(wx, wy, ac[int(wy)])
        lx = []
        for yl in (.60, .72, .945): 
            c = np.where(fm[int(h * yl)] & ~arm[int(h * yl)] & ((np.arange(w) > hx) if side > 0 else (np.arange(w) < hx)))[0]; lx.append(c.mean() if len(c) else hx + side * .1 / s)
        J['hip' + k] = q(hx + side * .088 / s, h * .47, cz[int(h * .47)]); J['kn' + k] = q(lx[1], h * .715, cz[int(h * .715)] + .01); J['an' + k] = q(lx[2], h * .95, (zb[int(h * .93)] + .055) if True else 0)
    J['pel'] = [0, .555 * H, float(cz[int(h * .45)])]; J['chest'] = [0, .64 * H, float(cz[int(h * .36)])]; J['neck'] = [0, .855 * H, float(cz[int(h * .15)])]
    # torso side texture with the hanging arm painted out
    Srgb = np.asarray(Image.fromarray(S['rgb'].astype(np.uint8)).resize((sm.shape[1], h), Image.LANCZOS)).astype(np.float32); Sb = bleed(Srgb, sm)
    To = Sb.copy(); sw = sm.shape[1]; acol = mid - 0
    for yq in range(int(h * .19), int(h * .63)):
        a0, a1 = int(sz[yq, 0]), int(sz[yq, 1]); L = a1 - a0; ca = a0 + L * .30; cb = a0 + L * .82; i0, i1 = int(ca), int(cb)
        if i1 - i0 > 4: n = i1 - i0; tq = np.linspace(0, 1, n)[:, None]; lf = Sb[yq, max(a0 + 3, i0 - n):i0][::-1]; rt = Sb[yq, i1:min(a1 - 3, i1 + n)][::-1]; lf = lf[np.arange(n) % max(len(lf), 1)] if len(lf) > 3 else np.repeat(Sb[yq, i0:i0 + 1], n, 0); rt = rt[np.arange(n)[::-1] % max(len(rt), 1)][::1] if len(rt) > 3 else lf; k = ss(.25, .75, tq); To[yq, i0:i1] = lf * (1 - k) + rt * k
    To = np.where((np.arange(h)[:, None, None] < h * .19) | (np.arange(h)[:, None, None] > h * .63), Sb, nd.gaussian_filter(To, (1.2, .6, 0)))
    bh, bw = B['m'].shape; Fb, Bb = bleed(F['rgb'], F['m'], 3), bleed(B['rgb'], B['m'], 3); img, rc = atlas([Fb, To, Bb], 2048)
    barm = B['m']; lods = []
    # row-interval matching for the back photo (mirrored)
    def runs(m, y): return np.where(np.diff(np.concatenate([[0], m[y].astype(int), [0]])))[0].reshape(-1, 2)
    Bm = B['m'][:, ::-1]; mapx = np.zeros((h, w), np.float32)
    for yq in range(h):
        rf = runs(fm, yq); rb = runs(Bm, min(bh - 1, int(yq * bh / h)));
        gl = (np.arange(w) + .5) * bw / w
        if len(rf) == len(rb) and len(rf):
            xa = np.concatenate([[q[0], q[1]] for q in rf]).astype(float); xb = np.concatenate([[q[0], q[1]] for q in rb]).astype(float); mapx[yq] = np.interp(np.arange(w), xa, xb)
        elif len(rf) and len(rb): mapx[yq] = np.interp(np.arange(w), [rf[0][0], rf[-1][1]], [rb[0][0], rb[-1][1]])
        else: mapx[yq] = gl
    mapx = nd.gaussian_filter1d(mapx, 2, axis=0)
    seg = [(J['pel'], J['chest']), (J['chest'], J['neck']), (J['neck'], [0, H * .97, 0]), (J['shL'], J['elL']), (J['elL'], J['wrL']), (J['shR'], J['elR']), (J['elR'], J['wrR']), (J['hipL'], J['knL']), (J['knL'], [J['anL'][0], 0, J['anL'][2] + .05]), (J['hipR'], J['knR']), (J['knR'], [J['anR'][0], 0, J['anR'][2] + .05]), (J['wrL'], J['kkL']), (J['kkL'], J['tipL']), (J['wrR'], J['kkR']), (J['kkR'], J['tipR'])]
    for tgt in (15000, 2600):
        v, tr_ = simp(V, T, tgt); n = vnormals(v, tr_); ppx = v[:, 0] / s + hx; ppy = h - v[:, 1] / s; aw = samp(armf, ppy, ppx)
        # skin weights
        d = np.stack([(lambda A, Bq: np.linalg.norm(v - (A + np.clip(((v - A) @ (Bq - A)) / max((Bq - A) @ (Bq - A), 1e-6), 0, 1)[:, None] * (Bq - A)), axis=1))(np.array(a_), np.array(b_)) for a_, b_ in seg], 1)
        L = v[:, 0] > 0; pen = np.zeros_like(d); A2 = aw[:, None]
        for bi in (3, 4, 5, 6, 11, 12, 13, 14): pen[:, bi] += (1 - aw) * .35
        for bi in (0, 1, 2, 7, 8, 9, 10): pen[:, bi] += np.clip(aw * 1.6 - .5, 0, 1) * .5
        for bi in (3, 4, 7, 8, 11, 12): pen[:, bi] += np.where(L, 0, np.clip(-v[:, 0] / .05, 0, 1) * .2)
        for bi in (5, 6, 9, 10, 13, 14): pen[:, bi] += np.where(L, np.clip(v[:, 0] / .05, 0, 1) * .2, 0)
        hip = J['hipL'][1]; pen[:, [7, 8, 9, 10]] += np.clip((v[:, 1] - hip - .02) / .10, 0, 1)[:, None] * .3; pen[:, [0]] += np.clip((hip - .02 - v[:, 1]) / .12, 0, 1)[:, None] * (.16 if not skirt else .12); pen[:, [1, 2]] += np.clip((J['chest'][1] - v[:, 1]) / .1, 0, 1)[:, None] * .3; pen[:, 2] += np.clip((J['neck'][1] - .01 - v[:, 1]) / .05, 0, 1) * .3; pen[:, [0, 1]] += np.clip((v[:, 1] - J['neck'][1] - .02) / .05, 0, 1)[:, None] * .4
        kn = J['knL'][1]; e = d + pen; wt = np.exp(-(e - e.min(1, keepdims=True)) / np.maximum(np.where(aw > .5, .012, .026 if not skirt else .04), .05 * np.clip(1.25 - np.minimum(np.linalg.norm(v - np.array(J['shL']), axis=1), np.linalg.norm(v - np.array(J['shR']), axis=1)) / .13, 0, 1))[:, None]); wt /= wt.sum(1, keepdims=True); wt = np.concatenate([wt, np.zeros((len(v), 4))], 1)
        for (pa, li, he) in ((1, 3, 15), (1, 5, 16), (0, 7, 17), (0, 9, 18)):
            a_, c_ = wt[:, li].copy(), wt[:, pa].copy(); tt = a_ + c_ + 1e-9; wt[:, li] = a_ * a_ / tt; wt[:, pa] = c_ * c_ / tt; wt[:, he] = 2 * a_ * c_ / tt
        o = np.argsort(-wt, 1)[:, :4]; ww = np.take_along_axis(wt, o, 1); ww /= ww.sum(1, keepdims=True)
        uf = np.stack([rc[0][0] + np.clip(ppx / w, .002, .998) * rc[0][2], rc[0][1] + np.clip(ppy / h, .001, .999) * rc[0][3]], 1); sxp = mid - v[:, 2] / s; us = np.stack([rc[1][0] + np.clip(sxp / sw, .01, .99) * rc[1][2], rc[1][1] + np.clip(ppy / h, .001, .999) * rc[1][3]], 1)
        mx = samp(mapx, ppy, ppx); ub = np.stack([rc[2][0] + np.clip(1 - mx / bw, .002, .998) * rc[2][2], rc[2][1] + np.clip(ppy / h, .001, .999) * rc[2][3]], 1); ws = np.clip(1 - aw * 3, 0, 1)
        lods.append(dict(index=tr_.astype(np.uint32).reshape(-1), position=v, normal=n.astype(np.float32), uvF=uf.astype(np.float32), uvS=us.astype(np.float32), uvB=ub.astype(np.float32), sideW=ws.astype(np.float32), bones=o.astype(np.float32), weights=ww.astype(np.float32)))
    save(name, lods, dict(J=J, H=H), img)

# ------------------------------------------------------------------ vehicles & animals (side silhouette inflated to front-view width)
def beast(name, L, kind='car', tris=(9000, 1800), two=False, wheels=None):
    vs = views(load(name)); S = min(vs, key=lambda v: v['cy']); lo = sorted([v for v in vs if v is not S], key=lambda v: v['cx']); F, B = lo; h, w = S['m'].shape; s = L / w; m = S['m']; m = nd.binary_closing(np.pad(m, 6), iterations=4)[6:-6, 6:-6]
    fh, fw = F['m'].shape; yy, xx = np.mgrid[0:h, 0:w]
    # half width by height from front view, ignoring mirrors for cars (use rear view which has fewer)
    def widths(V, trim):
        mm = V['m']; k = mm.shape[0]; c = np.where(mm.any(0))[0]; r = np.array([(np.where(q)[0].min(), np.where(q)[0].max()) if q.any() else (np.nan, np.nan) for q in mm]); return r, k
    r, k = widths(B if kind == 'car' else F, 1); c = np.nanmedian(r.mean(1)); hw = np.maximum(c - r[:, 0], r[:, 1] - c); hw = np.where(np.isnan(hw), 0, hw); hw = np.interp(np.arange(h) / h, np.arange(k) / k, hw) * (h / k) * s
    if kind == 'car': hw = nd.median_filter(hw, max(3, int(.10 / s) | 1)); body = np.percentile(hw, 88); hw = np.minimum(hw, body); hw[int(h * .80):] = np.maximum(hw[int(h * .80):], body * .96)
    dt, R = inflate(m); 
    if kind == 'car':
        rad = .13 if not two else .1; t = np.clip(dt * s / rad, 0, 1); pr = np.sqrt(np.clip(1 - (1 - t) ** 2.2, 0, 1)); xz = xx * s; end = np.minimum(xz, L - xz); tap = 1 - .16 * (1 - ss(0, .55, end)); half = hw[:, None] * tap * (.80 + .20 * pr) * ss(-.02, .05, dt * s)
    elif kind == 'bike':
        t = np.clip(dt / R, 0, 1); pr = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); cap = np.interp(yy / h, [0, .2, .45, .75, 1], [.05, .15, .17, .13, .06]); half = np.minimum(R * s * .95, cap) * pr
        front_wheel = None
    else:
        t = np.clip(dt / R, 0, 1); pr = np.sqrt(np.clip(1 - (1 - t) ** 2.1, 0, 1)); half = np.minimum(R * s * .92, hw.max() * 1.0) * pr
    legs = kind == 'animal'; r = L / 230 if kind != 'car' else max(L / 210, .018); mxh = float(half.max()); nz = int(2 * mxh / r) + 10; nx, ny = w * s / r + 10, h * s / r + 10; gx = (np.arange(int(nx)) - 5) * r; gy = (np.arange(int(ny)) - 5) * r; gz = (np.arange(nz) - nz / 2) * r
    GY, GX = np.meshgrid(h - gy / s, gx / s, indexing='ij'); ins = samp(nd.distance_transform_edt(m) - nd.distance_transform_edt(~m), GY, GX) * s; ins[(GX < 0) | (GX > w - 1) | (GY < 0) | (GY > h - 1)] = -r; hf = samp(half, GY, GX); az = np.abs(gz)[None, None, :]
    if legs: # split lower legs left/right
        ly = 1 - np.clip(gy / (h * s), 0, 1); off = (ss(.55, .72, ly) * np.interp(ly, [0, 1], [hw.max() * .42] * 2))[:, None]; body = np.minimum(hf[..., None] - az, ins[..., None]); lg = np.minimum(np.minimum(hf, .5)[..., None] - np.abs(az - off[..., None]), ins[..., None]); Fv = np.where((ly > .56)[:, None, None], lg, body)
    else: Fv = np.minimum(hf[..., None] - az, ins[..., None])
    Fv = nd.gaussian_filter(Fv, .8 if kind != 'car' else .7).transpose(1, 0, 2); V, T = nets(Fv, np.array([-5 * r, -5 * r, -nz / 2 * r]), r)
    # to game axes: photo left = front => +z forward ; +x = vehicle's left side. photo shows the left side facing left.
    P = np.stack([V[:, 2], V[:, 1], L / 2 - V[:, 0]], 1).astype(np.float32); T = T[:, ::1]
    e = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); vol = (P[T[:, 0]] * e).sum(); T = T if vol > 0 else T[:, [0, 2, 1]]
    Sb = bleed(S['rgb'], S['m'], 2); Fb = bleed(F['rgb'], F['m'], 2); Bb = bleed(B['rgb'], B['m'], 2); img, rc = atlas([Sb, Fb, Bb], 2048)
    def cen(V_): 
        q = np.array([(np.where(z)[0].min() + np.where(z)[0].max()) / 2 for z in V_['m'] if z.any()]); return np.median(q)
    cf, cb = cen(F), cen(B); lods = []
    # front/rear photos are fitted to the hull's own width
    def fit(V_, c_): 
        mm = V_['m']; ww = np.array([np.where(z)[0].max() - np.where(z)[0].min() if z.any() else 0 for z in mm]); return np.percentile(ww, 60 if kind == 'car' else 95) / 2
    ff, fb = fit(F, cf), fit(B, cb); wmax = np.abs(P[:, 0]).max()
    for tg in tris:
        v, t2 = simp(P, T, tg); n = vnormals(v, t2); px = (L / 2 - v[:, 2]) / s; py = h - v[:, 1] / s; us = np.stack([rc[0][0] + np.clip(px / w, .003, .997) * rc[0][2], rc[0][1] + np.clip(py / h, .004, .996) * rc[0][3]], 1)
        kx = 1 / s if kind != 'car' else None; q = lambda c_, V_, fr, ri, sg: np.stack([rc[ri][0] + np.clip((c_ + sg * v[:, 0] * ((fr / wmax * .97) if kind == 'car' else V_['m'].shape[0] / (h * s))) / V_['m'].shape[1], .004, .996) * rc[ri][2], rc[ri][1] + np.clip(py / h, .004, .996) * rc[ri][3]], 1)
        lods.append(dict(index=t2.astype(np.uint32).reshape(-1), position=v, normal=n.astype(np.float32), uvS=us.astype(np.float32), uvF=q(cf, F, ff, 1, 1).astype(np.float32), uvB=q(cb, B, fb, 2, -1).astype(np.float32)))
    save(name, lods, dict(L=L, H=float(h * s), W=float(wmax * 2), rcS=rc[0]), img)
if __name__ == '__main__':
    a = sys.argv[1:]
    P_ = dict(ch_player=dict(H=1.75), ch_shirt=dict(H=1.70), ch_farmer=dict(H=1.70), ch_young=dict(H=1.74), ch_salwar=dict(H=1.60), ch_saree=dict(H=1.57, skirt=True))
    B_ = dict(vh_hatch=dict(L=3.6), vh_suv=dict(L=4.2), vh_truck=dict(L=7.6), vh_bus=dict(L=9.6), vh_auto=dict(L=2.7), vh_pickup=dict(L=3.8), vh_tractor=dict(L=3.5), vh_scooty=dict(L=1.8, kind='bike', tris=(9000, 1500)), vh_moto=dict(L=2.0, kind='bike', tris=(11000, 1700)), an_cow=dict(L=2.1, kind='animal', tris=(7000, 1200)), an_buffalo=dict(L=2.3, kind='animal', tris=(7000, 1200)), an_dog=dict(L=.95, kind='animal', tris=(4000, 700)))
    for n in a:
        try: person(n, **P_[n]) if n in P_ else beast(n, **B_[n])
        except Exception as ex:
            import traceback; print('FAIL', n); traceback.print_exc()
