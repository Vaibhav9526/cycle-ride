"""tileable PBR sets, foliage atlases and facades from the photographic sources"""
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); R = H + '/raw/'; O = H + '/../public/tex/'; os.makedirs(O, exist_ok=True)
rd = lambda n, mode='RGB': np.asarray(Image.open(R + n + '.png').convert(mode)).astype(np.float32) / 255
def wr(a, n, q=86, size=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); im = im.resize(size, Image.LANCZOS) if size else im; im.save(O + n + '.webp', quality=q, method=4, exact=True)
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
def tile(a, stoch):
    n = a.shape[0]; 
    if stoch:
        lo = nd.gaussian_filter(a, (n / 7, n / 7, 0), mode='reflect'); a = a * (lo.mean((0, 1)) / lo) ** .85
        b = np.roll(a, (n // 2, n // 2), (0, 1)); t = np.abs(np.linspace(-1, 1, n)); e = np.maximum(t[:, None], t[None]); rn = nd.gaussian_filter(np.random.default_rng(1).random((n, n)), 9, mode='wrap'); rn = (rn - .5) / rn.std() * .06; w = np.clip((e + rn - .62) / .22, 0, 1)[..., None]; w = w * w * (3 - 2 * w); m = a.mean((0, 1)); return m + ((a - m) * (1 - w) + (b - m) * w) / np.sqrt(w * w + (1 - w) ** 2)
    k = int(n * .05); o = a[:n - k, :n - k].copy(); t = np.linspace(0, 1, k); o[:, :k] = o[:, :k] * t[None, :, None] + a[:n - k, n - k:] * (1 - t)[None, :, None]; o[:k] = o[:k] * t[:, None, None] + np.concatenate([a[n - k:, :n - k]], 1) * (1 - t)[:, None, None]; return o
# name: stochastic?, normal strength
SURF = dict(asphalt=(1, 2.2), dirt=(1, 2.6), turf=(1, 3.0), stubble=(1, 3.0), rock=(1, 3.5), bark=(1, 4.0), concrete=(1, 1.4), mudwall=(1, 1.3), khapra=(0, 4.2), brick=(0, 2.6), plaster=(1, 1.0), tin=(0, 2.4), paver=(0, 2.4))
def surf(n):
    st, k = SURF[n]; a = tile(rd('tx_' + n), st); a = np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255; l = lum(a); g = lambda s: nd.gaussian_filter(l, s, mode='wrap')
    h = (l - g(1.2)) * .5 + (g(1.2) - g(5)) * 1.0 + (g(5) - g(22)) * 1.1 + (0 if st else (g(8) - g(50)) * .8); h = h / (h.std() * 6); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k * 3; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k * 3; L = np.sqrt(dx * dx + dy * dy + 1); ao = np.clip(1 + 2.4 * (h - nd.gaussian_filter(h, 7, mode='wrap')) + 1.2 * (nd.gaussian_filter(h, 3, mode='wrap') - nd.gaussian_filter(h, 24, mode='wrap')), .25, 1)
    wr(a, 's_' + n, 84); wr(np.stack([.5 - dx / L * .5, .5 + dy / L * .5, ao], 2), 'n_' + n, 90, (512, 512)); return a.mean((0, 1)).round(3)
def cut(n, thr=.5):
    a = rd(n, 'RGBA'); c, m = a[..., :3], a[..., 3]; key = (c[..., 1] > .75) & (c[..., 0] < .35) & (c[..., 2] < .3); key |= (c[..., 1] > 1.9 * np.maximum(c[..., 0], c[..., 2])) & (c[..., 1] > .55); m = np.where(key, 0, m); m = nd.grey_erosion(m, size=(2, 2)) if key.sum() > 500 else m
    # despill + bleed colours under the edge
    c = c.copy(); c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2]) * 1.55 + .02); core = m > .85; idx = nd.distance_transform_edt(~core, return_distances=False, return_indices=True); c = np.where(core[..., None], c, c[idx[0], idx[1]]); return np.dstack([c, m])
def bbox(a, pad=2): ys, xs = np.where(a[..., 3] > .3); return a[max(0, ys.min() - pad):ys.max() + 1, max(0, xs.min() - pad):xs.max() + pad]
def fit(a, w, h, anchor='bottom', stretch=False):
    s = min(w / a.shape[1], h / a.shape[0]); W, Hh = (w, h) if stretch else (max(1, int(a.shape[1] * s)), max(1, int(a.shape[0] * s))); im = np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)).astype(np.float32) / 255; o = np.zeros((h, w, 4), np.float32); o[..., :3] = a[a[..., 3] > .85][:, :3].mean(0); y = h - Hh if anchor == 'bottom' else (h - Hh) // 2; x = 0 if anchor == 'left' else (w - W) // 2; y = (h - Hh) // 2 if anchor == 'left' else y; q = im; o[y:y + Hh, x:x + W] = q; return o
def clump(n, cx, cy, r):
    a = cut(n); b = bbox(a); h, w = b.shape[:2]; R_ = int(r * h); y, x = int(cy * h), int(cx * w); c = np.zeros((2 * R_, 2 * R_, 4), np.float32); c[..., :3] = b[b[..., 3] > .85][:, :3].mean(0); y0, x0 = max(0, y - R_), max(0, x - R_); y1, x1 = min(h, y + R_), min(w, x + R_); c[y0 - y + R_:y1 - y + R_, x0 - x + R_:x1 - x + R_] = b[y0:y1, x0:x1]
    yy, xx = np.mgrid[-1:1:2 * R_ * 1j, -1:1:2 * R_ * 1j]; rn = nd.gaussian_filter(np.random.default_rng(3).random((2 * R_, 2 * R_)), R_ / 14); rn = (rn - rn.mean()) / rn.std() * .13; fine = nd.gaussian_filter(np.random.default_rng(4).random((2 * R_, 2 * R_)), 2.5); fine = (fine - fine.mean()) / fine.std() * .06; c[..., 3] *= (np.hypot(xx, yy) + rn + fine < .80); return c
def leaves():
    S = 680; A = np.zeros((2048, 2048, 4), np.float32); cells = [fit(bbox(cut('lf_neem')), S, S), fit(bbox(cut('lf_mango')), S, S), fit(bbox(cut('lf_peepal')), S, S), fit(bbox(cut('lf_palm')), S, S, 'left'), fit(bbox(cut('lf_acacia')), S, S), fit(clump('tr_neem', .72, .28, .16), S, S), fit(clump('tr_mango', .5, .35, .2), S, S), fit(clump('tr_banyan', .45, .3, .27), S, S), fit(clump('tr_sal', .5, .4, .13), S, S)]
    for i, c in enumerate(cells): A[(i // 3) * S:(i // 3) * S + S, (i % 3) * S:(i % 3) * S + S] = c
    wr(A, 'leaves', 90)
def tufts():
    C, Rr = 512, 384; A = np.zeros((Rr * 4, 2048, 4), np.float32)
    for r, n in enumerate(['gr_dry', 'gr_green', 'gr_weeds', 'gr_paddy']):
        a = cut(n) if os.path.exists(R + n + '.png') else cut('gr_green'); m = a[..., 3] > .4; prof = nd.gaussian_filter1d(m.sum(0).astype(float), 6); lab, k = nd.label(nd.binary_dilation(m, iterations=5)); 
        W = a.shape[1]; cuts = [0] + [int(W * q / 4 - W * .06 + np.argmin(prof[int(W * q / 4 - W * .06):int(W * q / 4 + W * .06)])) for q in (1, 2, 3)] + [W]
        for i in range(4): A[r * Rr + 6:(r + 1) * Rr, i * C:(i + 1) * C] = fit(bbox(a[:, cuts[i]:cuts[i + 1]]), C, Rr - 6)
    wr(A, 'tufts', 90)
def trees():
    for n in ['neem', 'mango', 'banyan', 'palm', 'babool', 'sal']: b = bbox(cut('tr_' + n)); s = 1024 / max(b.shape[:2]); print(n, 'aspect', round(b.shape[1] / b.shape[0], 3)); wr(b, 't_' + n, 88, (int(b.shape[1] * s), int(b.shape[0] * s)))
    a = cut('sh_bush'); W = a.shape[1]; p = nd.gaussian_filter1d((a[..., 3] > .4).sum(0).astype(float), 8); c = int(W * .35 + np.argmin(p[int(W * .35):int(W * .65)])); wr(np.concatenate([fit(bbox(a[:, :c]), 512, 512), fit(bbox(a[:, c:]), 512, 512)], 1), 't_bush', 88)
def flat():
    for n in ['fc_city1', 'fc_city2', 'fc_city3', 'fc_house1', 'fc_mud1', 'fc_mud2', 'fc_brickhouse', 'fc_tea', 'fc_office', 'fc_dhaba', 'fc_school']:
        if os.path.exists(R + n + '.png'): im = Image.open(R + n + '.png').convert('RGB'); im.thumbnail((1280, 1280)); im.save(O + n + '.webp', quality=86)
    for n in ['fc_temple', 'ob_pump', 'ob_cart', 'bg_treeline', 'lf_debris']:
        if os.path.exists(R + n + '.png'): b = cut(n) if n != 'ob_pump' else rd(n, 'RGBA'); b = bbox(b); s = 1024 / max(b.shape[:2]); print(n, 'aspect', round(b.shape[1] / b.shape[0], 3)); wr(b, n, 88, (int(b.shape[1] * s), int(b.shape[0] * s)))
    im = Image.open(R + 'sky_sunset.png').convert('RGB'); im.save(O + 'sky.webp', quality=92)
if __name__ == '__main__':
    w = sys.argv[1]
    if w == 'surf': [print(n, surf(n)) for n in sys.argv[2:]]
    else: globals()[w]()
