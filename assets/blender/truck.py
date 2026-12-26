import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from common import *
import random; random.seed(7); org = paint('#c8480f', .45); FW, RW, R = 2.30, -2.05, .50; w = 1.13
C = {k: mat('art_' + k, c, .5) for k, c in dict(y='#e8b416', r='#b3140f', g='#1f6b35', b='#1d4f9c', p='#d2447a', w='#efe8d4', o='#d8570f').items()}; wood = mat('orangewood', '#a83c0e', .62); iron = mat('iron', '#4a3d34', .7, .5)
sec = lambda f, w_, z1, bow=0, z0=.80, wt=None: rsec(f, w_, z0, z1, .10, wt or w_ * .97, .05, bow, rt=.14)
N = [sec(3.62, .95, 1.80, 0, .92), sec(3.62, 1.05, 1.95, .03, .84), sec(3.58, w, 2.02, .03), sec(3.50, w, 2.10), sec(3.40, w, 2.62), sec(3.34, w, 2.76), sec(2.9, w, 2.80), sec(2.2, w, 2.80), sec(2.10, w, 2.76), sec(2.10, 1.0, 2.6, 0, .92)]
B = Body(N, org, 100, 72); O = B.O; B.hollow(.04, prism([(3.50, 1.12), (3.40, 2.74), (2.15, 2.74), (2.15, 1.12)], 'side', -1.09, 1.09), '#3c4a3f')
for s in (1, -1): B.window([(s * x, z) for x, z in rounded([(.05, 1.88), (1.02, 1.88), (.99, 2.55), (.05, 2.55)], .07)], 'front', 3.1, 4, frame=.022)
B.window(rounded([(3.30, 1.84), (3.24, 2.52), (2.62, 2.52), (2.62, 1.84)], .05), 'side', .6, 1.4, frame=.018); B.window(rect(2.24, 1.84, 2.44, 2.50, .06), 'side', .6, 1.4, frame=.016); B.loop(rounded([(3.36, 1.30), (3.36, 1.8), (3.30, 2.60), (2.56, 2.60), (2.56, .95), (2.9, .95), (3.0, 1.25)], .05), 'side', .6, 1.4, .009); B.cut(cyl((-1.4, FW, R + .05), (1.4, FW, R + .05), .64, rubb, 64))
g = rect(-.56, 1.12, .56, 1.60, .04); B.pocket(g, 'front', 3.2, 4, .07); O.append(cut(prism(offset(g, .022), 'front', 3.59, 3.645, C['y']), prism(offset(g, -.006), 'front', 3.3, 4))); B.louvres(-.55, .55, 1.13, 1.59, 10, 3.60, iron)
side = lambda s: (lambda u, v, d: (s * (1.232 + d), u, v)); frontp = lambda F_: (lambda u, v, d: (u, F_ + d, v)); backp = lambda F_: (lambda u, v, d: (-u, F_ - d, v))
def petals(cx, cz, r, pl, a, b, n=8): # simple painted flower
    o = []
    for i in range(n): t = i / n * 6.283; q = curve2([(0, 0), (.22, .5), (0, 1), (-.22, .5), (0, 0)], 4)[:-1]; o.append(flat([pl(cx + r * (x * math.cos(t) + y * math.sin(t)), cz + r * (y * math.cos(t) - x * math.sin(t)), .002 + .0008 * (i % 2)) for x, y in q], outward(pl), a))
    o.append(flat([pl(cx + r * .28 * math.cos(k / 10 * 6.283), cz + r * .28 * math.sin(k / 10 * 6.283), .004) for k in range(10)], outward(pl), b)); return o
def vine(u0, u1, z, h, pl, step=.16): # flower-and-leaf border
    n = max(2, int((u1 - u0) / step)); 
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n; O.extend(petals(u, z, h * .42, pl, C['r'] if i % 2 else C['p'], C['y'], 6)) if i % 2 == 0 else O.extend(petals(u, z, h * .34, pl, C['g'], C['g'], 4))
def band(u0, u1, z0, z1, pl, m, d=0): O.append(flat([pl(u0, z0, d), pl(u1, z0, d), pl(u1, z1, d), pl(u0, z1, d)], outward(pl), m))
fp = frontp(3.628); B.panel(rect(-1.0, 1.66, 1.0, 1.82, .02), 'front', 3.2, 4, C['w'], .003, .006, 0); vine(-.92, .92, 1.74, .15, frontp(3.632)); O += petals(0, 1.74, .10, frontp(3.636), C['r'], C['y'], 10)
# crown board over the cab
cr = curve2([(-1.10, 2.72), (-1.02, 3.02), (-.5, 3.16), (0, 3.20), (.5, 3.16), (1.02, 3.02), (1.10, 2.72)], 8); O.append(bevel(prism(cr, 'front', 3.22, 3.36, C['w']), .015, 3)); O.append(cut(prism(offset(cr, .012), 'front', 3.24, 3.38, C['r']), prism(offset(cr, -.035), 'front', 3, 3.6))); O += lotus(0, 2.82, .26, frontp(3.368), [C['r'], C['p'], C['y']]); vine(-.88, -.28, 2.89, .17, frontp(3.366)); vine(.28, .88, 2.89, .17, frontp(3.366))
for i in range(22): x = -1.0 + i * .0952; O.append(prism([(x - .044, 2.74), (x + .044, 2.74), (x, 2.655)], 'front', 3.44, 3.455, [C['r'], C['y'], C['g'], C['w']][i % 4])) # tassel fringe
for s in (1, -1):
    O.append(box(s * .82, 3.62, 1.36, .34, .06, .28, iron, .03, 4)); O += lamp((s * .82, 3.655, 1.36), .10); O.append(box(s * 1.09, 3.56, 1.36, .07, .10, .14, amber, .02, 3)); O += mirror_arm(s, (s * 1.12, 3.36, 2.42), (s * 1.36, 3.46, 2.16), .16, .34); O.append(tube([(s * 1.12, 3.4, 1.78), (s * 1.30, 3.46, 1.82), (s * 1.36, 3.46, 2.0)], .010, blk, 8)); pl = lambda u, v, d, s=s: (s * (1.142 + d), u, v); band(2.62, 3.34, 1.50, 1.68, pl, C['w'], .002); vine(2.68, 3.28, 1.59, .15, lambda u, v, d, s=s: (s * (1.146 + d), u, v), .12); O.append(tube([(s * 1.135, 2.80, 1.74), (s * 1.17, 2.78, 1.745), (s * 1.17, 2.68, 1.745), (s * 1.135, 2.66, 1.74)], .012, steel, 8)); O.append(tube([(s * 1.14, 2.20, 1.4), (s * 1.18, 2.18, 1.42), (s * 1.18, 2.18, 2.3), (s * 1.14, 2.20, 2.32)], .013, steel, 8, 3)); O.append(box(s * 1.03, 3.30, .60, .34, .5, .05, iron, .01)); O.append(box(s * 1.03, 3.05, .86, .30, .3, .04, iron, .01))
    O.append(cut(cyl((s * .98, FW, R + .05), (s * 1.20, FW, R + .05), .67, blk, 64), join([cyl((s * .8, FW, R + .05), (s * 1.4, FW, R + .05), .645, blk, 64), box(s * 1.1, FW, -.12, .6, 1.8, .86, blk, 0)], 'k'))); O.append(lathe([(.64, 0), (.64, .42), (.1, .42), (.1, .41), (.63, .41), (.63, 0)], (s * 1.12, FW, R + .05), (-s, 0, 0), under, 40))
    O.append(tube([(s * .62, 3.44, 1.86), (s * .30, 3.44, 2.18)], .009, blk, 8, 0))
def chevron(f, z, back=False):
    O.append(box(0, f, z, 2.36, .14, .26, C['w'], .02, 3)); k = -1 if back else 1
    for i in range(7):
        for s in (1, -1): x = s * (.42 + i * .115) if i < 7 else 0; O.append(prism([(x, z - .115), (x + .055, z - .115), (x + .055 + s * .08, z + .115), (x + s * .08, z + .115)], 'front', f + k * .066, f + k * .0745, C['r'])) if abs(x) < 1.02 else None
chevron(3.72, .84); O += plate((0, 3.80, .84), 'CG 04 MK 2107')
# chassis
for s in (1, -1): O.append(box(s * .42, -.3, .93, .09, 7.4, .22, iron, .01)); O.append(cyl((s * .92, .55, .78), (s * .92, -.35, .78), .24, iron, 32, .02)) if s > 0 else O.append(box(s * .92, .2, .78, .42, .8, .4, iron, .03, 3))
[O.append(box(0, f, 1.02, 2.2, .09, .10, iron, .01)) for f in np.arange(1.9, -3.9, -.55)]; O.append(cyl((-.95, RW, R), (.95, RW, R), .08, iron, 16)); O.append(lathe([(0, -.2), (.12, -.17), (.21, -.05), (.21, .05), (.12, .17), (0, .2)], (0, RW, R), (0, 1, 0), iron, 24)); O.append(cyl((0, RW, R + .1), (0, 1.6, .82), .045, iron, 12))
for s in (1, -1): [O.append(box(s * .52, RW, .74 + i * .022, .08, 1.3 - i * .16, .018, iron, .004)) for i in range(6)]
# cargo body: planks, posts, painted panels
x0, F0, F1, Z0, Z1 = 1.20, 1.95, -3.72, 1.10, 2.62; O.append(box(0, (F0 + F1) / 2, Z0, 2.40, F0 - F1, .08, mat('plank', '#7b5a3c', .85, layer='bark'), .01)); nb = 7; L = (F0 - F1) / nb
for s in (1, -1):
    for k in range(8): O.append(box(s * x0, (F0 + F1) / 2, Z0 + .13 + k * .19, .045, F0 - F1, .183, wood if k not in (0, 2) else mat('bandw', '#d9c48a', .6), .006))
    for i in range(nb + 1): f = F0 - i * L; O.append(box(s * 1.245, f, (Z0 + Z1) / 2, .07, .085, Z1 - Z0 + .16, C['y'] if i % 2 else C['o'], .012, 3)); [O.append(cyl((s * 1.28, f, z), (s * 1.292, f, z), .012, steel, 8)) for z in (1.25, 1.75, 2.3)]
    pl = lambda u, v, d, s=s: (s * (1.2245 + d), u, v)
    for i in range(nb):
        a, b = F0 - (i + 1) * L + .06, F0 - i * L - .06; m = (a + b) / 2; O += lotus(m, 1.80, .30, pl, [C['p'], C['y'], C['r'], C['b']]); [O.extend(petals(m + t, 1.77, .10, pl, C['g'], C['g'], 4)) for t in (-.22, .22)]; vine(a + .06, b - .06, 1.615, .13, pl, .15); band(a, b, 1.13, 1.32, pl, C['w'], .0006)
        for q in range(4): c = a + (b - a) * (q + .5) / 4; e = (b - a) / 9; O.append(flat([pl(c - e, 1.225, .003), pl(c, 1.14, .003), pl(c + e, 1.225, .003), pl(c, 1.31, .003)], outward(pl), [C['r'], C['g'], C['b'], C['r']][q]))
        for q in range(6): c0, c1 = a + (b - a) * q / 6, a + (b - a) * (q + 1) / 6; arc = [(c0, 2.56)] + [(c0 + (c1 - c0) * t / 6, 2.56 - .07 * math.sin(t / 6 * math.pi)) for t in range(7)] + [(c1, 2.56)]; O.append(flat([pl(u, v, .003) for u, v in arc[1:-1]], outward(pl), [C['y'], C['g'], C['r']][q % 3]))
    O.append(box(s * 1.25, (F0 + F1) / 2, Z1 + .02, .09, F0 - F1 + .06, .07, C['g'], .012, 3)); O.append(box(s * 1.05, FW - 4.35, 1.03, .34, 1.35, .03, blk, .01)); [O.append(box(s * 1.05, RW + t, .68, .34, .025, .66, blk, .01, rot=(-t * .12, 0, 0))) for t in (.70, -.72)]
bp = backp(-3.756)
for k in range(8): O.append(box(0, -3.73, Z0 + .13 + k * .19, 2.40, .045, .183, wood if k not in (2, 3) else C['y'], .006))
for x in (-1.2, -.4, .4, 1.2): O.append(box(x, -3.765, (Z0 + Z1) / 2, .085, .06, Z1 - Z0 + .16, C['o'], .012, 3))
O.append(box(0, -3.78, 1.585, 2.2, .012, .34, C['y'], .004)); O.append(text('HORN OK PLEASE', .235, (0, -3.79, 1.585), C['r'], 'front', True, .003)); [O.extend(lotus(-x, 1.86, .34, bp, [C['p'], C['y'], C['b']])) for x in (-.8, 0, .8)]; vine(-1.0, 1.0, 1.24, .15, bp); O.append(box(0, -3.73, Z1 + .02, 2.55, .09, .07, C['g'], .012, 3)); chevron(-3.86, .72, True)
O.append(text('CG 04 MK 2107', .10, (0, -3.945, .72), mat('ink', '#0a0a0a', .6), 'front', True, .001)); [O.append(box(s * .98, -3.83, .98, .26, .05, .11, iron, .01)) for s in (1, -1)]; [O.append(box(s * .98 + q * .08, -3.86, .98, .07, .03, .085, m, .012, 3)) for s in (1, -1) for q, m in ((-1, red), (0, amber), (1, clear))]; O.append(text('HORN OK', .12, (0, -3.79, 2.36), C['w'], 'front', True, .002)) if False else None
# tarpaulin: sagging cloth over the load, folded over the sides, lashed with rope
nx, nf = 44, 90; V = []; rng = np.random.default_rng(5); from mathutils import noise as mn
for j in range(nf + 1):
    f = F0 + .06 - (F0 - F1 + .12) * j / nf
    for i in range(nx + 1):
        t = i / nx * 2 - 1; a = abs(t); 
        if a < .72: x = t / .72 * 1.24; z = Z1 + .10 + .44 * (1 - (a / .72) ** 4) + .05 * math.sin(f * 2.1 + 1)
        else: k = (a - .72) / .28; x = math.copysign(1.24 + .055 + .015 * math.sin(f * 7), t); z = Z1 + .10 - k * .36 - .04 * math.sin(f * 5.5) * k
        rp = min(abs(((f - F0) / .81) % 1), 1 - abs(((f - F0) / .81) % 1)) * .81; pinch = math.exp(-(rp / .07) ** 2) * .045; d = mn.noise(Vector((x * 2.2, f * 2.2, z))) * .055 + mn.noise(Vector((x * 7, f * 5, z * 6))) * .022; V.append(P(x * (1 + (d - pinch) * .25), f, z + (d - pinch) * (1 if a < .75 else .2)))
F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nf) for i in range(nx)]; tp = obj('tarp', V, F, mat('tarp', '#5d5138', .95)); mod(tp, 'SOLIDIFY', thickness=.012); mod(tp, 'SUBSURF', levels=1); apply(tp); O.append(autosmooth(tp, 70))
rope = mat('rope', '#a08a5c', .95)
for j in range(8): f = F0 - j * .81; f -= .02; O.append(tube([(-1.33, f, 1.95), (-1.325, f, 2.45), (-1.26, f, 2.74), (-.95, f, 2.98), (0, f, 3.14), (.95, f, 2.98), (1.26, f, 2.74), (1.325, f, 2.45), (1.33, f, 1.95)], .011, rope, 8, 5))
for j in range(7): f = F0 - j * .81; [O.append(tube([(s * 1.335, f, 1.95), (s * 1.34, f - .40, 2.36), (s * 1.335, f - .81, 1.95)], .009, rope, 6, 4)) for s in (1, -1)]
O.append(box(0, 3.24, 1.52, 2.0, .34, .3, dash, .06, 4)); O += chair(-.62, 2.62, 1.45, .56, mat('rex', '#5a2520', .6)) + steering((-.62, 3.02, 1.92), .24, .55); O += [box(.4, 2.55, 1.45, .95, .5, .14, mat('rex'), .05, 4)]
for s in (1, -1): [O.append(lathe([(0, 0), (.016, .006), (.022, .02), (.016, .034), (0, .04)], (s * (.2 + i * .06), 3.36, 2.50 - .03 * i), (0, 0, -1), C[k], 10)) for i, k in enumerate('yryryry')]
WH = []
for f, xs in ((FW, (.99,)), (RW, (.99, .68))):
    for s in (1, -1): WH.append(join([wheel((s * x, f, R), R, .27, s if (x > .8 and f > 0) or x < .8 else -s if False else s, mat('rimr', '#7a5c46', .7, .4), 'steel', 44, 8) for x in xs], 'wheel'))
B.finish('truck', WH, dict(L=7.7, W=2.5, H=3.2, wheels=[[.99 * s, R, f, R] for f in (FW, RW) for s in (1, -1)]))
