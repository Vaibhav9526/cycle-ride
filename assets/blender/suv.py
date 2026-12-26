import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from common import *
pt = paint(); FW, RW, R = 1.28, -1.30, .36
def st(f, w, zt, zb, wr, bow=0, z0=.34, sh=.98): return [(0, f, z0), (w * .86, f - bow * .3, z0), (w, f - bow, z0), (w * 1.0, f - bow, z0 + .10), (w * 1.015, f - bow, .72), (w, f - bow, sh - .02), (w * .985, f - bow, sh + .02), (w * .93, f - bow, zb), (wr, f - bow * .5, zt - .05), (wr * .95, f - bow * .4, zt - .005), (wr * .8, f - bow * .2, zt), (0, f, zt + .03)]
N = [st(1.98, .60, .98, .90, .56, 0, .52, .80), st(1.98, .74, 1.04, .98, .70, .04, .48, .90), st(1.93, .80, 1.08, 1.04, .74, .05, .46), st(1.60, .815, 1.13, 1.08, .74), st(1.05, .82, 1.16, 1.10, .74), st(.86, .82, 1.17, 1.11, .74), st(.80, .82, 1.24, 1.12, .73), st(.52, .82, 1.72, 1.14, .69), st(.42, .82, 1.80, 1.14, .68), st(0, .82, 1.83, 1.14, .68), st(-1.2, .82, 1.83, 1.14, .68), st(-1.90, .82, 1.80, 1.14, .68), st(-1.99, .81, 1.76, 1.14, .68), st(-2.02, .80, 1.70, 1.14, .67), st(-2.02, .66, 1.55, 1.10, .55, 0, .5)]
B = Body(N, pt, 130, 80); O = B.O
fw = rounded([(.66, 1.17), (.415, 1.65), (-.36, 1.67), (-.36, 1.17)], [.05, .06, .03, .03]); rw = rect(-1.13, 1.17, -.45, 1.67, .04); qw = rect(-1.86, 1.17, -1.24, 1.66, .05)
B.hollow(.04, prism([(.82, .5), (.82, 1.12), (.50, 1.82), (-1.95, 1.82), (-1.95, .5)], 'side', -1, 1))
for w in (fw, rw, qw): B.window(w, 'side', .3, 1.2)
B.window(rounded([(-.68, 1.23), (.68, 1.23), (.61, 1.70), (-.61, 1.70)], .05), 'front', .3, 1.2); B.window(rounded([(-.58, 1.22), (.58, 1.22), (.55, 1.66), (-.55, 1.66)], .05), 'front', -1.7, -2.4)
for f in (FW, RW): B.cut(cyl((-1.2, f, R + .02), (1.2, f, R + .02), .43, rubb, 64))
for a, b in ((.75, -.405), (-.405, -1.19)): B.loop(rounded([(a if a > 0 else a - .004, .42), (b + .004, .42), (b + .004, 1.735), (a - (.33 if a > 0 else .004), 1.735)] if a > 0 else [(a - .008, .42), (b + .18, .42), (b, .72), (b, 1.735), (a - .008, 1.735)], .04), 'side', .4, 1.2)
B.line([(-.67, 1.0), (-.67, 1.9), (0, 1.97), (.67, 1.9), (.67, 1.0)][1:4], 'top', .9, 1.4); B.line([(.80, 1.02), (1.95, 1.0)], 'side', .5, 1.1); B.loop(rect(-.70, .60, .70, 1.74, .06), 'front', -1.7, -2.4)
# chrome slotted grille, square lamps with round reflectors
g = rect(-.42, .78, .42, .985, .03); B.pocket(g, 'front', 1.5, 2.5, .07); O.append(cut(prism(offset(g, .014), 'front', 1.93, 1.995, chrome), prism(offset(g, -.004), 'front', 1.8, 2.2))); bevel(O[-1], .004, 2)
for i in range(7): O.append(box(-.36 + i * .12, 1.955, .882, .034, .03, .20, chrome, .008, 3))
for s in (1, -1):
    h = [(s * x, z) for x, z in rect(.47, .77, .72, .985, .03)]; B.pocket(h, 'front', 1.5, 2.5, .09, mat('housing', '#5b5e62', .25, .8)); O += lamp((s * .595, 1.93, .878), .082); O.append(panel(B.ref, offset(h, -.004), 'front', 1.5, 2.5, mat('lens', '#cfd8dc', .03, glass=True), .002, .004)); O.append(box(s * .775, 1.885, .88, .05, .07, .20, amber, .012, 3))
    O += mirror_arm(s, (s * .80, .62, 1.16), (s * .97, .60, 1.27), .17, .13); O.append(box(s * .845, 0, .40, .16, 1.55, .04, blk, .015, 3)); [O.append(tube([(s * .70, f, .44), (s * .82, f, .40)], .015, blk, 8, 0)) for f in (.55, -.5)]
    for lo, hi, m in ((.80, .93, red), (.935, 1.0, amber), (1.005, 1.09, clear)): O.append(box(s * .755, -2.02, (lo + hi) / 2, .10, .05, hi - lo - .006, m, .008, 3))
    for f0 in (-.27, -1.05): O.append(tube([(s * .815, f0 + .08, 1.03), (s * .853, f0 + .07, 1.032), (s * .857, f0, 1.034), (s * .853, f0 - .07, 1.032), (s * .815, f0 - .08, 1.03)], .011, blk, 12)); O.append(box(s * .826, f0, 1.03, .006, .15, .05, blk, .003))
    O.append(box(s * .60, 0, 1.800, .03, 2.0, .025, blk, .01, 3)); [O.append(box(s * .60, f, 1.785, .03, .06, .04, blk, .01)) for f in (.85, 0, -.85)]
    B.panel(rect(-1.98, .70, 1.95, .76, .015), 'side', .5 * 1, 1.2, blk, .012, .02) if s > 0 else None
    for f in (FW, RW): O.append(cut(cyl((s * .79, f, R + .02), (s * .868, f, R + .02), .475, blk, 64), join([cyl((s * .7, f, R + .02), (s * 1, f, R + .02), .425, blk, 64), box(s * .8, f, -.1, .5, 1.2, .72, blk, 0)], 'k'))); bevel(O[-1], .008, 2); O.append(lathe([(.425, 0), (.425, .30), (.1, .30), (.1, .29), (.418, .29), (.418, 0)], (s * .80, f, R + .02), (-s, 0, 0), under, 40))
O.append(box(0, 2.02, .56, 1.66, .17, .20, blk, .045, 5)); O.append(box(0, 2.09, .72, 1.30, .05, .03, chrome, .012, 4)); O.append(box(0, -2.06, .52, 1.66, .14, .17, blk, .04, 5)); O += plate((0, 2.108, .56), 'CG 04 LR 7082'); O += plate((0, -2.045, .72), 'CG 04 LR 7082', True)
# rear spare wheel
O.append(move(wheel((0, 0, 0), .345, .20, 1, mat('rimw', '#b9bbbd', .4, .6), 'steel', 48), 0)); O[-1].data.transform(Matrix.Translation(P(.12, -2.17, 1.02)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z')); O.append(box(0, .1, .36, 1.2, 3.4, .08, under, .02))
for x0, x1 in ((.50, -.05), (-.06, -.58)): O.append(tube([(x0, .835, 1.215), (x1, .80, 1.265)], .0075, blk, 8, 0))
O.append(box(0, .66, .95, 1.50, .36, .28, dash, .07, 5)); O += chair(.38, .05, .74, .5) + chair(-.38, .05, .74, .5) + steering((-.38, .40, 1.13)); O += [box(0, -.85, .74, 1.36, .46, .14, seat, .05, 4), box(0, -1.12, 1.05, 1.36, .12, .6, seat, .05, 4, rot=(.18, 0, 0))]; O.append(box(0, .37, 1.66, .24, .03, .07, blk, .015, 3)); O.append(text('4x4', .10, (0, -2.035, .92), chrome, 'front', True))
W = [wheel((s * .735, f, R), R, .225, s, mat('rimw', '#b9bbbd', .4, .6), 'steel', 56, 6) for f in (FW, RW) for s in (1, -1)]
B.finish('suv', W, dict(L=4.2, W=1.75, H=1.9, wheels=[[.735 * s, R, f, R] for f in (FW, RW) for s in (1, -1)]))
