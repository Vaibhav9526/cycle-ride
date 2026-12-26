import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from common import *
pt = paint('#e9e2cf', .4); strp = mat('stripe', '#9d1c17', .4); FW, RW, R = 3.05, -2.35, .48; W2 = 1.20
sec = lambda f, w, z1, bow=0, z0=.52, r=.10: rsec(f, w, z0, z1, r, w * .985, .10, bow, rt=.22)
N = [sec(4.78, .95, 2.55, 0, .70), sec(4.78, 1.10, 2.72, .05, .62), sec(4.70, W2, 2.84, .06, .56), sec(4.4, W2, 2.90), sec(3.6, W2, 2.92), sec(1.5, W2, 2.93), sec(-1.5, W2, 2.93), sec(-4.0, W2, 2.92), sec(-4.62, W2, 2.88, -.04), sec(-4.78, 1.14, 2.76, -.05, .6), sec(-4.78, 1.0, 2.6, 0, .7)]
B = Body(N, pt, 84, 72); O = B.O
B.hollow(.05, prism([(4.68, .98), (4.68, 2.84), (-4.68, 2.84), (-4.68, .98)], 'side', -1.15, 1.15), '#8f8c80')
ws = rounded([(-1.06, 1.42), (1.06, 1.42), (1.04, 2.42), (-1.04, 2.42)], .12); B.window(ws, 'front', 4.2, 5.2, frame=.03); O.append(box(0, 4.765, 1.92, .05, .03, 1.0, blk, .01))
B.window(rect(-.92, 1.62, .92, 2.35, .12), 'front', -4.4, -5.2, frame=.03)
wins = [(3.62, 2.72)] + [(2.60 - i * .98, 2.60 - i * .98 - .88) for i in range(7)]
for i, (a, b) in enumerate(wins):
    w = rect(b, 1.52, a, 2.38, .05); [cut(B.o, prism(w, 'side', .8 * s, 1.4 * s)) for s in (1, -1)]
    for s in (1, -1):
        g = cut(panel(B.ref, offset(w, .004), 'side', .8 * s, 1.4 * s, mat('alu', '#a4a6a8', .35, .9), -.003, .03), prism(offset(w, -.022), 'side', .5 * s, 1.6 * s)); O.append(g)
        m = (a + b) / 2; O.append(panel(B.ref, rect(b + .03, 1.55, m + .02, 2.35, .02), 'side', .8 * s, 1.4 * s, B.gl, .012, .005)) if i % 3 != 1 else None; O.append(panel(B.ref, rect(m - .02, 1.55, m + .02, 2.35, .004), 'side', .8 * s, 1.4 * s, mat('alu'), .006, .02))
        for z in (1.64, 1.78, 1.92): O.append(tube([(s * 1.196, a + .02, z), (s * 1.196, b - .02, z)], .009, mat('bar', '#c9b98f', .5, .3), 8, 0))
# folding entrance door on the kerb side (left), driver's door on the right
for s, a, b in ((1, 4.50, 3.74), (-1, 4.45, 3.74)):
    d = rect(b, .66, a, 2.45, .05); B.groove(ring_prism(d, .010, 'side', .7 * s, 1.4 * s)); w = rect(b + .10, 1.42, a - .10, 2.32, .05); cut(B.o, prism(w, 'side', .8 * s, 1.4 * s)); O.append(panel(B.ref, offset(w, -.01), 'side', .8 * s, 1.4 * s, B.gl, .01, .005)); O.append(cut(panel(B.ref, offset(w, .004), 'side', .8 * s, 1.4 * s, B.seal, -.002, .02), prism(offset(w, -.016), 'side', .5 * s, 1.6 * s))); O.append(tube([(s * 1.20, b + .06, 1.0), (s * 1.235, b + .06, 1.03), (s * 1.235, b + .06, 1.27), (s * 1.20, b + .06, 1.30)], .012, chrome, 8, 3))
B.panel(rect(-4.76, 1.24, 4.60, 1.42, .01), 'side', .8, 1.4, strp, .003, .006, 0); B.panel(rect(-4.76, 1.16, 4.60, 1.205, .005), 'side', .8, 1.4, strp, .003, .006, 0); B.panel(rect(-1.2, 1.20, 1.2, 1.33, .01), 'front', 4.2, 5.2, strp, .003, .006, 0)
for z in (.98, 2.52): B.panel(rect(-4.70, z, 4.55, z + .03, .008), 'side', .8, 1.4, mat('alu', '#a4a6a8', .35, .9), .010, .012)
for k in range(9): f = 2.65 - k * .98; B.line([(f, .60), (f, 1.15)], 'side', .8, 1.4, .005)
for f in (FW, RW):
    B.cut(cyl((-1.4, f, R + .02), (1.4, f, R + .02), .60, rubb, 64))
    for s in (1, -1): O.append(cut(cyl((s * 1.17, f, R + .02), (s * 1.235, f, R + .02), .65, blk, 64), join([cyl((s, f, R + .02), (s * 1.5, f, R + .02), .59, blk, 64), box(s * 1.2, f, -.15, .5, 1.6, 1.0, blk, 0)], 'k'))); O.append(lathe([(.60, 0), (.60, .5), (.1, .5), (.1, .49), (.59, .49), (.59, 0)], (s * 1.18, f, R + .02), (-s, 0, 0), under, 40))
g = rect(-.42, .86, .42, 1.14, .04); B.pocket(g, 'front', 4.2, 5.2, .06); O.append(cut(prism(offset(g, .016), 'front', 4.75, 4.80, chrome), prism(offset(g, -.006), 'front', 4.5, 5))); B.louvres(-.41, .41, .87, 1.13, 6, 4.755, blk)
for s in (1, -1):
    O.append(box(s * .74, 4.765, .97, .50, .04, .24, blk, .03, 4)); O += lamp((s * .64, 4.79, .97), .085) + lamp((s * .86, 4.785, .97), .07); O.append(box(s * 1.05, 4.73, .97, .09, .05, .16, amber, .02, 4)); O.append(tube([(s * 1.06, 4.70, 2.52), (s * 1.20, 4.92, 2.56), (s * 1.24, 4.98, 2.30)], .016, blk, 10)); O.append(box(s * 1.24, 4.98, 2.08, .20, .07, .40, blk, .035, 5)); O.append(box(s * 1.24, 4.943, 2.08, .17, .004, .35, mat('mirror', '#c8d0d4', .02, 1), .002)); O.append(box(s * 1.02, -4.80, 1.02, .16, .05, .34, blk, .02, 3)); [O.append(box(s * 1.02, -4.822, z, .13, .03, .095, m, .012, 3)) for z, m in ((.91, clear), (1.02, amber), (1.13, red))]; O.append(box(s * .5, 4.80, 2.70, .05, .04, .05, amber, .012))
O.append(box(0, 4.84, .62, 2.30, .16, .24, mat('bumper', '#2a2b2d', .6), .05, 5)); O.append(box(0, -4.84, .62, 2.30, .14, .20, mat('bumper'), .04, 5)); O += plate((0, 4.925, .60), 'CG 07 E 2214') + plate((0, -4.80, .90), 'CG 07 E 2214', True)
# route board above the windscreen
O.append(box(0, 4.77, 2.59, 1.50, .05, .24, mat('board', '#0d0f12', .4), .02, 3)); O.append(text('RAIPUR - PATAN', .15, (0, 4.80, 2.59), mat('led', '#ffae2b', .4, emit=2.2), 'front')); O.append(text('AMLESHWAR', .13, (0, -4.80, 2.52), strp, 'front', True)); [O.append(text('MAHADEV TRAVELS', .17, (s * 1.215, -1.2, .82), strp, 'side', s < 0, .002)) for s in (1, -1)]
# roof carrier, ladder, luggage, wipers
for s in (1, -1): O.append(tube([(s * .98, 1.9, 3.18), (s * .98, -4.2, 3.18)], .018, steel, 10, 0)); [O.append(tube([(s * .98, f, 2.93), (s * .98, f, 3.18)], .014, steel, 8, 0)) for f in np.arange(1.9, -4.3, -1.22)]
for f in np.arange(1.9, -4.3, -.61): O.append(tube([(-.98, f, 3.06), (.98, f, 3.06)], .012, steel, 8, 0))
for (x, f, w, l, h, c) in ((-.4, .9, .7, .5, .3, '#6a3b22'), (.4, .7, .5, .7, .26, '#2c4a6b'), (.1, -.6, .9, .6, .34, '#7b6a45'), (-.45, -1.8, .6, .8, .28, '#8a2f28')): O.append(box(x, f, 3.08 + h / 2, w, l, h, mat('lug' + c, c, .9), .07, 5))
for s in (1, -1): O.append(tube([(.55 + s * .19, -4.86, .8), (.55 + s * .19, -4.90, 2.9), (.55 + s * .19, -4.70, 3.10)], .015, steel, 8, 3))
for z in np.arange(.95, 3, .32): O.append(tube([(.36, -4.88, z), (.74, -4.88, z)], .012, steel, 8, 0))
for x in (.55, -.35): O.append(tube([(x, 4.80, 1.42), (x - .42, 4.80, 1.95)], .010, blk, 8, 0))
sm = mat('busseat', '#3d5a45', .9); [O.extend(seats_row(f, 1.36, (.74, -.74), .84, sm, .62)) for f in np.arange(2.3, -4.3, -.86)]; O += chair(-.62, 3.7, 1.30, .5, sm) + steering((-.62, 4.15, 1.72), .24, .5); O.append(box(0, 4.5, 1.30, 2.1, .32, .22, dash, .05, 4)); O.append(box(0, 0, .60, 2.0, 9.0, .12, under, .02))
WH = [wheel((s * 1.02, f, R), R, .27, s, mat('rimb', '#8d8478', .6, .5), 'steel', 48, 8) for f in (FW, RW) for s in (1, -1)]
B.finish('bus', WH, dict(L=9.7, W=2.45, H=3.0, wheels=[[1.02 * s, R, f, R] for f in (FW, RW) for s in (1, -1)]))
