import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from lib import *
paint = mat('paint', '#c9ccd0', .34, .08, paint=True, coat=1); blk = mat('trim', '#17181a', .55); rubb = mat('seal', '#0c0c0d', .8); glass = mat('glass', '#141a1c', .04, glass=True); chrome = mat('chrome', '#d8dadc', .08, 1); refl = mat('reflector', '#e8eaec', .12, 1); lens = mat('lens', '#cfd8dc', .03, glass=True); amber = mat('amber', '#d86a10', .15, emit=.4); bulb = mat('headlight', '#fff0cf', .3, emit=4); red = mat('taillight', '#8a0a08', .10, emit=.55); seat = mat('seat', '#3a3c40', .9); dash = mat('dash', '#24262a', .7); under = mat('under', '#0e0d0c', .9); plate = mat('plate', '#e9e6da', .5); mirg = mat('mirror', '#c8d0d4', .02, 1)
# control net: f, half-widths and heights for [under-centre, under-edge, sill, lower door, waist, belt, glass-top(roof rail), roof-edge, top-centre]
def st(f, wu, ws, wd, ww, wb, wr, zu, zs, zd, zw, zb, zr, zt, bow=0): return [(0, f, zu), (wu, f - bow * .3, zu), (ws, f - bow, zs), (wd, f - bow, zd), (ww, f - bow, zw - .006), (ww + .002, f - bow, zw + .012), (wb, f - bow, zb), (wr, f - bow * .5, zr), (wr * .55, f - bow * .15, zt - .008), (0, f, zt)]
N = [st(1.80, .40, .46, .48, .46, .40, .30, .26, .33, .45, .58, .66, .70, .71),
     st(1.80, .60, .68, .70, .66, .58, .42, .24, .31, .46, .62, .74, .80, .81, .06),
     st(1.70, .68, .76, .79, .77, .70, .52, .21, .29, .48, .70, .86, .92, .935, .06),
     st(1.52, .70, .79, .82, .81, .74, .58, .19, .27, .50, .76, .945, 1.00, 1.015),
     st(1.20, .70, .80, .835, .825, .765, .61, .18, .25, .52, .80, 1.005, 1.06, 1.075),
     st(.92, .70, .80, .835, .83, .775, .64, .18, .24, .52, .82, 1.03, 1.105, 1.125),
     st(.80, .70, .80, .835, .83, .775, .64, .18, .24, .52, .82, 1.035, 1.15, 1.185),
     st(.46, .70, .80, .835, .835, .775, .60, .18, .24, .52, .83, 1.045, 1.38, 1.415),
     st(.22, .70, .80, .835, .835, .775, .575, .18, .24, .52, .84, 1.055, 1.475, 1.525),
     st(-.25, .70, .80, .835, .84, .775, .565, .18, .24, .52, .85, 1.07, 1.515, 1.572),
     st(-.80, .70, .80, .835, .84, .775, .56, .18, .24, .52, .86, 1.09, 1.505, 1.562),
     st(-1.22, .70, .80, .835, .84, .765, .545, .19, .25, .52, .87, 1.11, 1.48, 1.532),
     st(-1.42, .69, .79, .825, .825, .745, .53, .21, .27, .52, .87, 1.12, 1.45, 1.50),
     st(-1.55, .67, .77, .81, .80, .71, .52, .23, .28, .52, .86, 1.10, 1.30, 1.34, -.02),
     st(-1.68, .64, .74, .785, .76, .67, .50, .25, .30, .52, .80, .98, 1.10, 1.12, -.05),
     st(-1.80, .60, .69, .73, .68, .58, .42, .27, .33, .50, .64, .70, .74, .75, -.07), st(-1.80, .40, .50, .54, .52, .42, .3, .30, .36, .48, .58, .64, .66, .67)]
body = surface_body(N, 190, 84, paint); ref = dup(body, 'ref'); W = []; O = []
FW, RW, R = 1.16, -1.36, .305
arch = [cyl((-1.2, f, R), (1.2, f, R), .355, rubb, 64) for f in (FW, RW)]
# window outlines in side view (f, z)
fw = rounded([(.56, 1.075), (.10, 1.455), (-.375, 1.475), (-.375, 1.085)], [.05, .10, .03, .03]); rw = rounded([(-.455, 1.09), (-.455, 1.475), (-1.06, 1.455), (-1.26, 1.22), (-1.20, 1.12)], [.03, .03, .12, .06, .06])
ws = rounded([(-.60, 1.145), (.60, 1.145), (.485, 1.475), (-.485, 1.475)], .05); tg = rounded([(-.52, 1.155), (.52, 1.155), (.44, 1.42), (-.44, 1.42)], .06)
import lib; panel_ = lib.panel; panel = lambda *a, **k: panel_(ref, *a, **k)
glassp = []; seals = []
for s in (1, -1):
    for poly in (fw, rw): glassp.append(panel(offset(poly, -.012), 'side', .3 * s, 1.2 * s, glass, .006)); g = panel(offset(poly, .004), 'side', .3 * s, 1.2 * s, rubb, -.001, .012); cut(g, prism(offset(poly, -.013), 'side', .2 * s, 1.3 * s)); seals.append(g)
for poly, a, b in ((ws, .25, 1.05), (tg, -1.2, -1.75)): glassp.append(panel(offset(poly, -.015), 'front', a, b, glass, .004)); g = panel(offset(poly, .006), 'front', a, b, rubb, -.001, .012); cut(g, prism(offset(poly, -.018), 'front', a - .2 * (1 if b > a else -1), b + .2 * (1 if b > a else -1))); seals.append(g)
# shell out the cabin, open the windows and arches
lining = mat('lining', '#4a4846', .95); inner = setmat(shell(ref, .035), lining); cabin = prism([(.84, .30), (.84, 1.10), (.2, 1.56), (-1.45, 1.56), (-1.60, 1.0), (-1.60, .30)], 'side', -1, 1); cut(inner, cabin, 'INTERSECT'); cut(body, inner)
for s in (1, -1):
    for poly in (fw, rw): cut(body, prism(poly, 'side', .3 * s, 1.2 * s))
cut(body, prism(ws, 'front', .25, 1.05)); cut(body, prism(tg, 'front', -1.2, -1.75))
for a in arch: cut(body, a)
# panel gaps: doors, bonnet, tailgate, bumpers, fuel flap
G = .006; gaps = [(curve2([(.70, 1.03), (.735, .80), (.72, .50), (.66, .28)]) + [(.66, .28), (-.41, .28)], 'side'), ([(-.415, .28), (-.415, 1.52)], 'side'), ([(.60, 1.04), (.735, 1.02)], 'side'), ([(-.415, .28), (-.92, .28)] + curve2([(-.92, .28), (-1.02, .50), (-1.24, .80), (-1.335, 1.08), (-1.28, 1.28), (-1.10, 1.50)]), 'side'), (curve2([(1.50, .235), (1.545, .42), (1.60, .60), (1.76, .665)]), 'side'), (curve2([(-1.60, .235), (-1.62, .45), (-1.66, .60), (-1.82, .63)]), 'side')]
skin = shell(ref, .014)
def groove(c): cut(c, skin, keep=True); cut(body, c)
for l, v in gaps:
    for s in (1, -1): groove(ribbon(l, G, v, .45 * s, 1.1 * s))
ff = rounded([(-1.40, .88), (-1.53, .88), (-1.53, 1.02), (-1.40, 1.02)], .03); groove(ring_prism(ff, G, 'side', .5, 1.1))
bonnet = curve2([(-.66, .80), (-.655, 1.0), (-.60, 1.35), (-.50, 1.58), (0, 1.66), (.50, 1.58), (.60, 1.35), (.655, 1.0), (.66, .80)]); groove(ribbon(bonnet, G, 'top', .8, 1.3)); hatch = [(-.60, .665), (.60, .665)]; groove(ribbon(hatch, G, 'front', -1.5, -2)); groove(ribbon(curve2([(-.62, 1.52), (-.60, 1.10), (-.50, .78), (-.49, .66)]), G, 'front', -1.35, -2)); groove(ribbon(curve2([(.62, 1.52), (.60, 1.10), (.50, .78), (.49, .66)]), G, 'front', -1.35, -2)); rm(skin)
pocket_ = lib.pocket; pocket = lambda poly, v, a, b, d, m=None: pocket_(body, ref, poly, v, a, b, d, m)
# headlamps: pocket, chrome bowl, bulbs, indicator, clear lens following the bodywork
for s in (1, -1):
    hl = [(s * x, z) for x, z in curve2([(.36, .70), (.46, .84), (.60, .945), (.735, .965), (.76, .86), (.70, .74), (.55, .675), (.36, .70)], 5)[:-1]]
    pocket(hl, 'front', 1.0, 2, .10, mat('housing', '#5b5e62', .25, .8)); l = panel(offset(hl, -.004), 'front', 1.0, 2, lens, .001, .004); glassp.append(l)
    O.append(lathe([(0, 0), (.02, .001), (.05, .018), (.072, .05), (.078, .075), (.074, .075), (.048, .024), (.02, .008), (0, .006)], (s * .625, 1.555, .835), (0, 1, .04), refl, 40)); O.append(lathe([(0, 0), (.02, 0), (.022, .012), (.014, .024), (0, .028)], (s * .625, 1.565, .836), (0, 1, .04), bulb, 24))
    O.append(lathe([(0, 0), (.018, .001), (.034, .014), (.045, .035), (.041, .035), (.03, .02), (0, .006)], (s * .475, 1.655, .765), (0, 1, .02), refl, 32)); O.append(lathe([(0, 0), (.013, .004), (0, .020)], (s * .475, 1.662, .765), (0, 1, .02), amber, 20))
    # fog lamp
    fg = [(s * .60 + .062 * math.cos(t / 28 * 6.283), .405 + .062 * math.sin(t / 28 * 6.283)) for t in range(28)]; pocket(fg, 'front', 1.3, 2, .05); O.append(lathe([(.040, 0), (.060, .0), (.066, .05), (.061, .05), (.046, .012), (.040, .010)], (s * .60, 1.63, .405), (s * .22, 1, 0), blk, 36)); O.append(lathe([(0, 0), (.041, .0), (.041, .022), (.02, .030), (0, .032)], (s * .60, 1.625, .405), (s * .22, 1, 0), refl, 32))
    # tail lamps: three moulded cells
    tl = [(s * x, z) for x, z in curve2([(.60, .69), (.575, .88), (.60, 1.06), (.655, 1.19), (.73, 1.17), (.80, .98), (.80, .76), (.72, .68), (.60, .69)], 5)[:-1]]
    pocket(tl, 'front', -1.2, -2, .03)
    for lo, hi, mt in ((.6, .835, red), (.845, .945, mat('reverse', '#b9b6b0', .08, .4)), (.955, 1.25, red)): l = panel(offset(tl, -.004), 'front', -1.2, -2, mt, -.004, .02); cut(l, prism([(-2, lo), (2, lo), (2, hi), (-2, hi)], 'front', -1, -2.2), 'INTERSECT'); O.append(bevel(l, .003, 2, 40))
    rf = rounded([(s * .43, .335), (s * .58, .335), (s * .58, .375), (s * .43, .375)], .01); O.append(panel(rf, 'front', -1.4, -2, red, -.004, .012))
# grille + lower intake with honeycomb mesh
def grille(poly, z0, z1, x1):
    pocket(poly, 'front', 1.3, 2, .07); lp = sink(ref, -.004, 'front'); cut(lp, ring_prism(offset(poly, -.004), .014, 'front', 1.3, 2), 'INTERSECT'); cut(lp, sink(ref, .03, 'front')); O.append(setmat(lp, blk)); h = []; s_ = .019; rows = int((z1 - z0) / (s_ * 1.5)) + 2
    sl = sink(ref, .024, 'front'); sl2 = sink(ref, .036, 'front'); cut(sl, sl2); cut(sl, prism(poly, 'front', 1.3, 2), 'INTERSECT')
    for r in range(rows):
        for q in range(-int(x1 / (s_ * 1.732)) - 1, int(x1 / (s_ * 1.732)) + 2): cx = (q + .5 * (r % 2)) * s_ * 1.732; cz = z0 + r * s_ * 1.5; h.append(prism([(cx + math.sin(a / 6 * 6.283) * s_ * .84, cz + math.cos(a / 6 * 6.283) * s_ * .84) for a in range(6)], 'front', 1.2, 2.1))
    cut(sl, join(h, 'hex')); O.append(setmat(sl, blk))
grille(rounded([(-.36, .745), (.36, .745), (.40, .815), (-.40, .815)], .03), .73, .83, .42); grille(rounded([(-.40, .32), (.40, .32), (.46, .42), (.40, .53), (-.40, .53), (-.46, .42)], .04), .31, .54, .47)
O.append(box(0, 1.80, .515, .50, .012, .11, plate, .004)); O.append(box(0, 1.795, .515, .52, .012, .125, blk, .004)); O.append(box(0, -1.80, .50, .50, .02, .11, plate, .004)); O.append(lathe([(0, 0), (.026, 0), (.026, .008), (.016, .010), (0, .009)], (0, 1.725, .865), (0, 1, .5), chrome, 28))
# side trim, handles, mirrors, indicators
def strip(poly, d, m, x0=.6): r = []; [r.append(bevel(panel(poly, 'side', x0 * s, 1.1 * s, m, -d, d + .01), .004, 2, 40)) for s in (1, -1)]; return r
for a, b in ((.68, -.395), (-.435, -1.02)): O += strip(rounded([(a, .575), (a, .625), (b, .635), (b, .585)], .012), .014, blk)
for f0 in (-.19, -1.10):
    for s in (1, -1):
        cx = s * .838; pc = lathe([(0, 0), (.045, 0), (.045, .06), (0, .06)], (s * .80, f0, .935), (s, 0, 0), paint, 24); cut(pc, shell(ref, .022)); cut(body, pc)
        O.append(tube([(s * .815, f0 + .085, .935), (s * .853, f0 + .075, .938), (s * .860, f0, .940), (s * .853, f0 - .075, .938), (s * .815, f0 - .085, .935)], [.010, .012, .013, .012, .010], paint, 14, 6, flat=1.25))
for s in (1, -1):
    m = surface_body([[(0, -.01, -.075), (.03, -.01, -.075), (.055, 0, -.05), (.06, 0, 0), (.055, 0, .05), (.03, -.01, .07), (0, -.01, .07)], [(0, .02, -.08), (.06, .02, -.08), (.095, .02, -.05), (.10, .02, 0), (.095, .02, .05), (.06, .02, .075), (0, .02, .075)], [(0, .08, -.07), (.05, .08, -.07), (.085, .08, -.04), (.09, .08, 0), (.085, .08, .045), (.05, .08, .065), (0, .08, .065)], [(0, .12, -.03), (.02, .12, -.03), (.035, .12, -.01), (.04, .12, 0), (.035, .12, .015), (.02, .12, .025), (0, .12, .025)]], 30, 30, blk); move(m, s * .925, .56, 1.115, s * .12); O.append(m); O.append(tube([(s * .765, .60, 1.05), (s * .82, .61, 1.06), (s * .87, .60, 1.085)], [.028, .024, .022], blk, 14)); mg = box(s * .925, .548, 1.115, .15, .006, .115, mirg, .003, rot=(0, 0, s * .12)); O.append(mg)
    O.append(bevel(panel(rounded([(.91, .845), (.98, .845), (.98, .875), (.91, .875)], .012), 'side', .6 * s, 1.1 * s, amber, -.006, .012), .003, 2, 40))
# arch lips, underbody, wheels
for f in (FW, RW):
    for s in (1, -1): l = shell(ref, -.004); cut(l, shell(ref, .030)); cut(l, cyl((s * .55, f, R), (s * 1.2, f, R), .362, paint, 64), 'INTERSECT'); cut(l, cyl((s * .5, f, R), (s * 1.3, f, R), .347, paint, 64)); O.append(l); O.append(lathe([(.352, 0), (.352, .30), (.10, .30), (.10, .29), (.345, .29), (.345, 0)], (s * .79, f, R), (-s, 0, 0), under, 40))
O.append(box(0, -.1, .24, 1.30, 2.3, .05, under, .02)); O.append(tube([(.35, -.2, .20), (.38, -1.2, .20), (.42, -1.72, .235), (.42, -1.80, .235)], .022, mat('exhaust', '#6b5f55', .5, .8), 14)); O.append(box(.30, -1.55, .235, .32, .36, .12, mat('exhaust'), .05, 4))
# wipers, aerial, high brake light, badge
for x0, x1 in ((.42, -.16), (-.10, -.60)): O.append(tube([(x0, .905, 1.165), (x0 * .6 + x1 * .4, .845, 1.205), (x1 + .06, .83, 1.215)], .006, blk, 8)); O.append(tube([(x0 - .10, .86, 1.196), (x1, .80, 1.22)], .0065, rubb, 8, 0))
O.append(tube([(0, .28, 1.51), (0, .10, 1.66), (0, .02, 1.72)], [.007, .003, .002], blk, 8)); O.append(box(0, -1.475, 1.478, .22, .025, .022, red, .006))
# interior
O.append(surface_body([[(0, .78, .62), (.70, .78, .62), (.72, .78, .85), (.70, .78, .99), (0, .78, 1.03)], [(0, .55, .60), (.70, .55, .60), (.73, .55, .85), (.70, .55, 1.03), (0, .55, 1.05)], [(0, .40, .62), (.70, .40, .62), (.73, .40, .80), (.70, .42, .98), (0, .42, 1.0)], [(0, .36, .66), (.60, .36, .66), (.66, .36, .78), (.60, .38, .90), (0, .38, .92)]], 24, 24, dash))
def chair(x, f, w=.46): O.append(box(x, f, .50, w, .50, .15, seat, .06, 5)); O.append(box(x, f - .29, .80, w, .13, .58, seat, .055, 5, rot=(.22, 0, 0))); O.append(box(x, f - .375, 1.175, .25, .09, .18, seat, .04, 5, rot=(.18, 0, 0))); [O.append(cyl((x + q, f - .355, 1.02), (x + q, f - .375, 1.12), .006, chrome, 8)) for q in (-.05, .05)]
chair(.36, .02); chair(-.36, .02); O.append(box(0, -.95, .50, 1.24, .48, .16, seat, .06, 5)); O.append(box(0, -1.24, .80, 1.24, .13, .58, seat, .055, 5, rot=(.25, 0, 0))); [O.append(box(x, -1.33, 1.16, .24, .08, .14, seat, .035, 4, rot=(.2, 0, 0))) for x in (-.36, .36)]
q = [(.185 * math.cos(a / 40 * 6.283), .185 * math.sin(a / 40 * 6.283)) for a in range(40)]; O.append(tube([(-.36 + u, .335 + v * .42, .93 + v * .9) for u, v in q], .014, dash, 10, 0, closed=True)); O.append(tube([(-.36, .55, .86), (-.36, .335, .93)], .03, dash, 12, 0)); [O.append(tube([(-.36, .34, .93), (-.36 + .18 * math.cos(a), .335 + .18 * math.sin(a) * .42, .93 + .18 * math.sin(a) * .9)], .013, dash, 8, 0)) for a in (.1, 3.04, -1.57)]; O.append(box(0, .30, 1.42, .22, .025, .06, blk, .015, 3))
ref['master'] = 1; ref.hide_render = True
wheels = [wheel((s * .735, f, R), R, .175, s) for f in (FW, RW) for s in (1, -1)]
autosmooth(body, 28); car = join([body, *glassp, *seals, *O], 'hatch'); 
finish('hatch', car, wheels, dict(L=3.6, W=1.68, H=1.57, wheels=[[.735 * s, R, f, R] for f in (FW, RW) for s in (1, -1)]))
