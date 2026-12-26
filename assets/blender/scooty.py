import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from common import *
pt = paint('#5b6a78', .2); FW, RW, R = .62, -.62, .215; inner = mat('plastic', '#1c1d20', .6); V3 = Vector
def pill(f, w, z0, z1, k=.5): h = z1 - z0; return [(0, f, z0), (w * .6, f, z0), (w, f, z0 + h * .18), (w * 1.02, f, z0 + h * k), (w * .9, f, z1 - h * .14), (w * .5, f, z1), (0, f, z1)]
O = []; 
# tail body: side cowls sweeping up to the tail lamp
B = Body([pill(-.10, .10, .34, .46), pill(-.10, .13, .30, .55), pill(-.16, .155, .28, .64), pill(-.30, .165, .32, .70), pill(-.50, .17, .44, .74), pill(-.70, .16, .56, .78), pill(-.86, .13, .66, .81), pill(-.94, .09, .71, .82), pill(-.95, .05, .74, .80)], pt, 90, 56); O = B.O
B.line([(-.18, .62), (-.45, .60), (-.92, .735)], 'side', .02, .4, .006); B.panel(rounded([(-.42, .60), (-.90, .745), (-.90, .76), (-.42, .625)], .008), 'side', .02, .4, chrome, .004, .01, .002); B.panel(rounded([(-.11, .70), (.11, .70), (.085, .80), (-.085, .80)], .02), 'front', -.7, -1.2, red, .005, .02, .004); [B.panel([(s * x, z) for x, z in rounded([(.095, .70), (.15, .69), (.14, .79), (.10, .79)], .01)], 'front', -.7, -1.2, amber, .004, .02, .003) for s in (1, -1)]
# seat
O.append(surface_body([pill(-.10, .08, .72, .76), pill(-.10, .11, .70, .775), pill(-.16, .135, .685, .80), pill(-.36, .14, .70, .805), pill(-.50, .135, .725, .83), pill(-.72, .125, .765, .87), pill(-.84, .10, .79, .875), pill(-.86, .06, .81, .86)], 70, 40, mat('seatv', '#222326', .62)))
O.append(tube([(.14, -.62, .80), (.155, -.80, .87), (.13, -.95, .92), (0, -.99, .93), (-.13, -.95, .92), (-.155, -.80, .87), (-.14, -.62, .80)], .014, mat('grab', '#b7babd', .3, .7), 14, 6, flat=1.4))
# front apron: curved shield in two layers + lamp nacelle
def ap(f, w, z): return (w, f, z)
S = [[(-1, 0)]]
def shield(off, m, scale=1):
    prof = [(.30, .20, .10), (.36, .26, .17), (.44, .34, .21), (.47, .46, .225), (.455, .60, .215), (.42, .74, .185), (.385, .86, .13), (.36, .94, .08)]; pr = catmull([(a, b, c) for a, b, c in prof], 6); V = []; n = 24
    for q in pr:
        for i in range(n + 1): t = i / n * 2 - 1; V.append(P(q.z * scale * math.sin(t * 1.25) / math.sin(1.25), q.x + off + .10 * (math.cos(t * 1.5) - .55) * min(1, q.z / .15), q.y))
    o = obj('shield', V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(len(pr) - 1) for i in range(n)], m); mod(o, 'SOLIDIFY', thickness=.012, offset=0); return autosmooth(apply(o), 60)
O.append(shield(.02, pt)); O.append(shield(-.03, inner, .94)); O.append(surface_body([[(0, .50, .44), (.03, .50, .44), (.045, .49, .52), (.05, .47, .62), (.03, .45, .70), (0, .45, .72)], [(0, .55, .46), (.03, .55, .46), (.04, .55, .54), (.04, .53, .62), (.025, .50, .69), (0, .50, .70)]], 16, 24, pt)); [O.append(prism([(s * x, z) for x, z in rounded([(.075, .60), (.14, .66), (.165, .76), (.11, .72)], .015)], 'front', .455, .52, mat('indl', '#d99a4a', .12))) for s in (1, -1)]
O.append(prism(rounded([(-.05, .635), (0, .60), (.05, .635), (0, .655)], .006), 'front', .50, .545, blk))
# floorboard with rubber mat, side skirts
O.append(box(0, .10, .285, .34, .50, .05, inner, .02, 4)); [O.append(box(x, .10, .313, .018, .42, .008, rubb, .003)) for x in np.linspace(-.13, .13, 8)]; [O.append(box(s * .165, .08, .27, .04, .62, .08, pt, .02, 4)) for s in (1, -1)]
# handlebar cowl with headlamp, speedo, grips, levers, mirrors
H = Body([pill(.40, .04, .95, 1.00), pill(.40, .09, .92, 1.03), pill(.36, .125, .90, 1.055), pill(.28, .13, .895, 1.06), pill(.20, .11, .91, 1.05), pill(.17, .06, .94, 1.02)], pt, 50, 48, 'cowl'); O += lamp((0, .404, .975), .046, em=5, depth=.04); [O.append(prism(rounded([(s * .055, .945), (s * .085, .95), (s * .082, 1.0), (s * .055, 1.005)], .008), 'front', .36, .405, amber)) for s in (1, -1)]; O += [H.o, *H.O]
O.append(lathe([(0, 0), (.055, 0), (.055, .008), (0, .008)], (0, .235, 1.05), (0, -.5, 1), mat('dialb', '#dfe3e6', .2), 28)); O.append(tube([(0, .30, .92), (0, .40, .62), (0, .47, .44)], .024, blk, 12, 0))
for s in (1, -1): O.append(tube([(s * .10, .28, .975), (s * .20, .26, .985), (s * .335, .20, .985)], .013, steel, 10)); O.append(tube([(s * .215, .255, .986), (s * .34, .197, .985)], .0185, rubb, 14, 0)); O.append(tube([(s * .17, .30, .985), (s * .25, .285, .98), (s * .33, .245, .975)], .006, mat('alu', '#a4a6a8', .35, .9), 8)); O.append(tube([(s * .12, .27, 1.03), (s * .19, .27, 1.14), (s * .235, .25, 1.20)], .006, blk, 8)); O.append(lathe([(0, -.012), (.045, -.010), (.058, 0), (.056, .012), (0, .013)], (s * .25, .245, 1.235), (0, -1, 0), blk, 32)); O.append(lathe([(0, 0), (.051, 0), (0, .002)], (s * .25, .231, 1.235), (0, -1, 0), mat('mirror', '#c8d0d4', .02, 1), 32))
# front fender, fork, rear hugger, engine, exhaust, stand
def fender(c, r, w, a0, a1, m, t=.008): 
    V = []; n = 30; k = 10
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n); e = math.sin(i / n * math.pi) ** .35
        for j in range(k + 1): u = j / k * 2 - 1; rr = r + .030 * (1 - u * u) ; V.append(P(u * w * (.65 + .35 * e), c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr))
    o = obj('fender', V, [(i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j) for i in range(n) for j in range(k)], m); mod(o, 'SOLIDIFY', thickness=t); return autosmooth(apply(o), 60)
O.append(fender((FW, R), .235, .085, 12, 168, pt)); O.append(fender((RW, R), .245, .08, 60, 200, inner)); [O.append(tube([(s * .075, .53, .46), (s * .075, .575, .33), (s * .072, FW, R)], .015, steel, 10)) for s in (1, -1)]; O.append(tube([(-.075, .50, .46), (.075, .50, .46)], .018, blk, 10, 0))
O.append(surface_body([pill(-.22, .05, .20, .27), pill(-.22, .075, .17, .30), pill(-.34, .085, .15, .31), pill(-.52, .06, .16, .29), pill(-.70, .05, .17, .27), pill(-.72, .03, .19, .25)], 40, 32, mat('engine', '#54575a', .5, .6))); move(O[-1], -.09); [O.append(box(-.175, -.30 - i * .035, .235, .012, .02, .10, mat('engine'), .003)) for i in range(8)]; O.append(tube([(.06, -.25, .20), (.12, -.36, .17), (.135, -.55, .20)], .017, rust, 12)); O.append(cyl((.14, -.50, .20), (.145, -.90, .30), .045, mat('muff', '#232427', .45, .5), 24, .012)); O.append(cyl((.145, -.90, .30), (.146, -.925, .306), .018, steel, 14)); O.append(tube([(.135, RW, .22), (.13, -.60, .56)], .022, mat('spring', '#b01c16', .4), 12, 0)); [O.append(cyl((-.03, RW, R), (.10, RW, R), .05, mat('engine'), 20)) for _ in (0,)]
O.append(tube([(-.12, -.18, .22), (-.20, -.24, .02), (-.20, -.30, .012)], .010, blk, 8, 0)); O.append(box(0, -.965, .60, .20, .012, .15, mat('plate', '#e9e6da', .5), .004)); O.append(text('CG 04', .05, (0, -.973, .63), mat('ink', '#0a0a0a', .6), 'front', True, .001)); O.append(text('HK 8123', .05, (0, -.973, .575), mat('ink'), 'front', True, .001)); O.append(tube([(0, -.90, .70), (0, -.955, .62), (0, -.93, .48)], .035, inner, 10, 4, flat=.3))
WH = [wheel((0, f, R), R, .085, s, mat('rims', '#9a9da0', .35, .7), 'steel', 40, 5) for f, s in ((FW, 1), (RW, 1))]; rm(H.skin) if H.skin else None
B.finish('scooty', WH, dict(L=1.8, W=.7, H=1.28, wheels=[[0, R, f, R] for f in (FW, RW)]))
