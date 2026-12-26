import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from common import *
yel = paint('#e0a010', .35); FW, RW, R = 1.12, -.96, .21; hood = mat('hoodcloth', '#1b1c1e', .93); vin = mat('vinyl', '#1a1a1b', .5)
# front cowl: bowl-shaped steel nose
def c(f, w, z0, z1, k=1): return [(0, f, z0), (w * .55, f - .01, z0), (w * .88, f - .06 * k, z0 + .05), (w, f - .13 * k, z0 + (z1 - z0) * .35), (w, f - .15 * k, z0 + (z1 - z0) * .7), (w * .97, f - .15 * k, z1 - .04), (w * .9, f - .12 * k, z1), (w * .5, f - .03, z1 + .015), (0, f, z1 + .02)]
B = Body([c(1.20, .26, .56, 1.0), c(1.20, .34, .48, 1.05), c(1.17, .42, .36, 1.08), c(1.08, .53, .28, 1.09), c(.92, .585, .25, 1.09), c(.74, .60, .24, 1.09, .3), c(.68, .60, .24, 1.09, 0), c(.68, .5, .3, 1.02, 0)], yel, 90, 64); O = B.O
B.hollow(.018, prism([(1.4, .30), (1.4, 1.2), (.60, 1.2), (.60, .30)], 'side', -.59, .59), '#8a6410'); B.cut(prism([(.80, .30), (.80, 1.3), (.5, 1.3), (.5, .30)], 'side', -.575, .575)); B.cut(box(0, .95, 1.09, 1.06, .6, .12, yel, 0)); B.cut(cyl((-.075, FW, R + .06), (.075, FW, R + .06), .30, rubb, 48))
B.panel(rounded([(-.17, .60), (.17, .60), (.13, .98), (-.13, .98)], .05), 'front', .9, 1.4, blk, .018, .03, .006); O += lamp((0, 1.225, .85), .072, ring=blk); O.append(text('BAJAJ', .045, (0, 1.224, .955), chrome, 'front'))
for s in (1, -1): O.append(box(s * .40, 1.14, .955, .13, .06, .065, amber, .012, 3, rot=(0, 0, s * .35)))
B.line([(-1, .905), (1, .905)], 'front', .7, 1.4, .006)
# mudguard, leading-link fork, wheel hub
O.append(cut(lathe([(.245, -.085), (.262, -.06), (.268, 0), (.262, .06), (.245, .085), (.240, .085), (.258, 0), (.240, -.085)], (0, FW, R), (1, 0, 0), blk, 48), prism([(FW - .5, -.3), (FW + .5, -.3), (FW + .30, R - .02), (FW - .32, R - .10)], 'side', -.5, .5))); O.append(tube([(.10, FW - .02, .50), (.10, FW - .10, .32), (.095, FW, R)], .022, blk, 12)); O.append(tube([(0, .98, .72), (0, FW - .04, .52), (.10, FW - .03, .50)], .026, blk, 12)); O.append(tube([(.13, FW - .06, .50), (.13, FW - .02, .25)], .026, steel, 12, 0))
# windscreen frame + glass, wiper
fr = [(-.50, 1.055, 1.10), (-.505, .70, 1.56), (.505, .70, 1.56), (.50, 1.055, 1.10)]; O.append(tube([fr[0], (-.52, .92, 1.28), (-.49, .72, 1.55), (-.3, .685, 1.61), (.3, .685, 1.61), (.49, .72, 1.55), (.52, .92, 1.28), fr[3]], .020, yel, 12, 5)); O.append(tube([fr[0], (0, 1.10, 1.105), fr[3]], .018, yel, 12, 6)); gv = [(x * (1 - .06 * t), 1.05 + .045 * (1 - x * x * 4) - .37 * t, 1.105 + .49 * t) for t in np.linspace(0, 1, 9) for x in np.linspace(-.50, .50, 17)]; O.append(obj('wsc', [P(*v) for v in gv], [(j * 17 + i, j * 17 + i + 1, j * 17 + 18 + i, j * 17 + 17 + i) for j in range(8) for i in range(16)], mat('glass', '#141a1c', .04, glass=True))); O.append(tube([(.05, 1.10, 1.12), (.26, .98, 1.32)], .006, blk, 8, 0)); O.append(tube([(.12, .99, 1.30), (.38, .93, 1.36)], .008, blk, 8, 0))
# floor, sills, driver seat box, rear tub
O.append(box(0, .10, .27, 1.16, 1.36, .04, yel, .01)); [O.append(box(s * .585, .10, .30, .03, 1.30, .07, yel, .01)) for s in (1, -1)]; O.append(box(0, .10, .293, 1.08, 1.3, .008, rubb, .003)); [O.append(box(0, f, .299, 1.06, .02, .008, rubb, .003)) for f in np.arange(-.45, .70, .09)]
O.append(box(0, .20, .47, .74, .36, .36, yel, .02, 3)); O.append(box(0, .21, .70, .80, .42, .10, vin, .045, 5)); O.append(box(0, -.045, .94, .60, .07, .30, vin, .035, 5, rot=(.12, 0, 0))); [O.append(tube([(s * .24, .02, .62), (s * .24, -.05, 1.05)], .014, blk, 8, 0)) for s in (1, -1)]
def r(f, w, z1): return rsec(f, w, .30, z1, .07, w, .02, 0)
T = Body([r(-.42, .60, .90), r(-.46, .625, .93), r(-.9, .63, .93), r(-1.25, .63, .93), r(-1.33, .61, .92), r(-1.35, .57, .89), r(-1.35, .4, .8)], yel, 60, 60, 'tub'); T.cut(prism([(-.30, .34), (-1.05, .34), (-1.18, 1.3), (-.30, 1.3)], 'side', -.585, .585)); T.cut(cyl((-1, RW, R + .02), (1, RW, R + .02), .30, rubb, 48))
for z in (.62, .72, .82): T.panel(rect(-1.26, z, -.60, z + .035, .012), 'side', .4, 1, yel, .008, .012, .004)
for z in (.55, .66, .77): T.panel(rect(-.36, z, .36, z + .04, .012), 'front', -1, -1.6, yel, .008, .012, .004)
T.loop(rect(-.42, .46, .42, .88, .03), 'front', -1, -1.6)
for s in (1, -1):
    O.append(cut(cyl((s * .60, RW, R + .02), (s * .685, RW, R + .02), .335, yel, 48), join([cyl((s * .5, RW, R + .02), (s * .67, RW, R + .02), .318, yel, 48), cyl((s * .4, RW, R + .02), (s, RW, R + .02), .295, yel, 48), box(s * .64, RW, -.12, .3, .9, .52, yel, 0)], 'k'))); O.append(box(s * .50, -1.365, .72, .09, .035, .20, blk, .012, 3)); O.append(box(s * .50, -1.384, .765, .075, .02, .095, red, .01, 3)); O.append(box(s * .50, -1.384, .665, .075, .02, .075, amber, .01, 3)); O.append(cyl((s * .35, RW - .02, R), (s * .57, RW, R), .035, under, 12))
O.append(box(0, -.72, .60, 1.10, .46, .12, vin, .045, 5)); O.append(box(0, -1.0, .88, 1.10, .10, .48, vin, .045, 5, rot=(.16, 0, 0))); O.append(tube([(-.56, -.42, .92), (-.56, -.40, 1.06), (.56, -.40, 1.06), (.56, -.42, .92)], .014, steel, 10, 3)); O.append(box(0, -1.36, .34, 1.28, .06, .10, yel, .015, 3)); O.append(box(0, -1.0, .27, .7, .6, .14, under, .03)); O += plate((0, -1.372, .50), 'CG 04 T 5561', True)
# folding canvas hood on hoops
hoops = [.70, .40, .08, -.28, -.66, -1.0, -1.26]; nx = 40; V = []; rows = 56; import random
from mathutils import noise as mn
for j in range(rows + 1):
    t = j / rows; f = .74 - t * 2.02; near = min(abs(f - h) for h in hoops); sag = .022 * (1 - math.exp(-(near / .07) ** 2))
    for i in range(nx + 1):
        a = (i / nx - .5) * math.pi * 1.02; x = .60 * math.copysign(abs(math.sin(a)) ** .42, a); z = 1.47 + .20 * abs(math.cos(a)) ** .5 - (.02 if f > .6 else 0); 
        n = mn.noise(Vector((x * 4, f * 4, z * 3))) * .012; V.append(P(x * (1 - sag * .4) + n * .6, f, z - sag + n))
sh = obj('hood', V, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(rows) for i in range(nx)], hood); mod(sh, 'SOLIDIFY', thickness=.012); O.append(autosmooth(apply(sh), 70))
def curtain(pts, nu, nv): # hanging cloth quad with folds
    a, b, c2, d = [Vector(p) for p in pts]; V = []; nrm = (b - a).cross(d - a).normalized()
    for j in range(nv + 1):
        for i in range(nu + 1): u, v = i / nu, j / nv; q = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c2 * u) * v; q = q + nrm * (.012 * math.sin(u * 17 + v * 2) * math.sin(v * math.pi) + mn.noise(q * 5) * .012); V.append(P(*q))
    o = obj('cur', V, [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)], hood); mod(o, 'SOLIDIFY', thickness=.010); return autosmooth(apply(o), 70)
bk = curtain([(-.61, -1.31, .92), (.61, -1.31, .92), (.585, -1.27, 1.56), (-.585, -1.27, 1.56)], 60, 30); w = rect(-.30, 1.16, .30, 1.42, .05); cut(bk, prism(w, 'front', -1, -1.6)); O.append(bk); O.append(box(0, -1.292, 1.29, .60, .003, .26, mat('film', '#6d6a60', .12, glass=True), 0)); O.append(ring_prism(w, .025, 'front', -1.285, -1.312, hood))
for s in (1, -1): O.append(curtain([(s * .625, -1.31, .92), (s * .625, -.52, .92), (s * .60, -.62, 1.52), (s * .59, -1.27, 1.52)], 40, 24)); O.append(tube([(s * .575, .68, 1.08), (s * .56, .70, 1.54)], .018, yel, 10, 0)); O.append(tube([(s * .59, -.09, .30), (s * .585, -.09, 1.55)], .016, blk, 10, 0)); O.append(tube([(s * .585, .72, 1.55), (s * .585, -1.25, 1.55)], .014, blk, 8, 0)); O += mirror_arm(s, (s * .55, .74, 1.42), (s * .70, .84, 1.36), .09, .15); [O.append(lathe([(0, 0), (.009, 0), (.009, .004), (0, .006)], (s * .632, f, .94), (s, 0, 0), steel, 10)) for f in np.arange(-1.28, -.5, .11)]
# handlebar and meter
O.append(tube([(0, .86, .66), (0, .72, .98)], .024, blk, 12, 0)); O.append(tube([(-.30, .60, 1.0), (-.12, .70, 1.0), (.12, .70, 1.0), (.30, .60, 1.0)], .015, blk, 10)); [O.append(tube([(s * .20, .655, 1.0), (s * .31, .595, 1.0)], .021, rubb, 10, 0)) for s in (1, -1)]; O.append(box(.30, .92, 1.17, .16, .09, .12, mat('meter', '#2f3133', .5), .015, 3)); O.append(text('FOR HIRE', .028, (.30, .873, 1.18), red, 'front', True, .001))
[O.append(text('INDIA' if 0 else 'जय भोले' if 0 else 'JAI BHOLE', .10, (0, -1.366, .82), mat('ink', '#0a0a0a', .6), 'front', True, .001))]; T.ref.hide_render = True
O += [T.o, *T.O]; rm(T.skin) if T.skin else None
rimy = mat('rimy', '#b98e2a', .6, .3); WH = [wheel((0, FW, R), R, .10, -1, rimy, 'steel', 44, 5)] + [wheel((s * .55, RW, R), R, .11, s, rimy, 'steel', 44, 5) for s in (1, -1)]
B.finish('auto', WH, dict(L=2.7, W=1.3, H=1.68, wheels=[[0, R, FW, R]] + [[.55 * s, R, RW, R] for s in (1, -1)]))
