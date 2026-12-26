# Modelling toolkit. Author space: x = left/right, f = forward, z = up (metres). Blender point = (x, -f, z).
import bpy, bmesh, math, sys, os, json, time, numpy as np; T0 = time.time()
from mathutils import Vector, Matrix
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene
P = lambda x, f, z: Vector((x, -f, z))
MATS = {}
LAYER = dict(none=0, asphalt=1, dirt=2, turf=3, stubble=4, rock=5, bark=6, concrete=7, mudwall=8, khapra=9, brick=10, plaster=11, tin=12, paver=13)
def lin(h): h = h.lstrip('#'); return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 3294.6 for i in (0, 2, 4)]
def mat(name, c='#888888', rough=.5, metal=0, emit=0, layer='none', glass=False, paint=False, coat=0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); L = lin(c)
    b.inputs['Base Color'].default_value = (*L, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*L, 1); b.inputs['Emission Strength'].default_value = emit
    if glass: b.inputs['Alpha'].default_value = .32; m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    m['g'] = json.dumps(dict(c=L, r=rough, m=metal, e=emit, l=LAYER[layer], glass=glass, paint=paint)); MATS[name] = m; return m
def obj(name, verts, faces, m=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth: me.shade_smooth()
    return o
def normals_out(o): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def mod(o, t, **k):
    m = o.modifiers.new(t, t)
    for a, b in k.items(): setattr(m, a, b)
    return m
def bevel(o, w=.01, seg=3, ang=30): mod(o, 'BEVEL', width=w, segments=seg, limit_method='ANGLE', angle_limit=math.radians(ang), harden_normals=False); return apply(o)
SELF = {'k', 'slots', 'holes', 'hex'}
def cut(a, b, op='DIFFERENCE', keep=False):
    """boolean with a safety net: a result that loses most of the part means the solver failed, so nudge and retry"""
    src = a.data.copy(); n0 = len(src.vertices)
    ext = lambda me: (lambda c: float(np.prod(np.maximum(c.max(0) - c.min(0), 1e-4))) if len(c) else 0)(np.array([v.co[:] for v in me.vertices]).reshape(-1, 3))
    BB = lambda o: (lambda c: (c.min(0), c.max(0)))(np.array([v.co[:] for v in o.data.vertices]).reshape(-1, 3)); touch = False
    if n0 and len(b.data.vertices): (l0, h0), (l1, h1) = BB(a), BB(b); touch = bool((l0 < h1).all() and (l1 < h0).all())
    main = a.name.split('.')[0] in ('body', 'cowl', 'tail', 'tub'); e0 = ext(src) if op == 'DIFFERENCE' and main else None; best = None
    for k, (sol, off) in enumerate((('EXACT', 0), ('EXACT', .0007), ('MANIFOLD', 0), ('EXACT', -.0013), ('FLOAT', .0004))):
        if off: b.data.transform(Matrix.Translation((off, off * .7, off * 1.3)))
        mod(a, 'BOOLEAN', object=b, operation=op, solver=sol)
        if sol == 'EXACT': a.modifiers[-1].material_mode = 'TRANSFER'; a.modifiers[-1].use_self = b.name.split('.')[0] in SELF
        apply(a); bad = (main and op == 'DIFFERENCE' and len(a.data.vertices) == n0 and k < 3 and touch) or len(a.data.vertices) == 0 or (e0 and (ext(a.data) < e0 * .55 or len(a.data.vertices) < n0 * .25))
        if not bad: break
        if len(a.data.vertices) and best is None and not e0: best = a.data
        print('Warn retry boolean', a.name, sol, len(a.data.vertices), 'of', n0, flush=True); a.data = src.copy()
    else:
        if best is not None: a.data = best
        elif op == 'INTERSECT' and touch is False: a.data = bpy.data.meshes.new('empty')
    if not keep: bpy.data.objects.remove(b)
    return a
def dup(o, name=None): c = o.copy(); c.data = o.data.copy(); SC.collection.objects.link(c); c.name = name or o.name; return c
def setmat(o, m): o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); return o
def rm(o): bpy.data.objects.remove(o)
def autosmooth(o, deg=35):
    o.data.shade_smooth(); bm = bmesh.new(); bm.from_mesh(o.data); a = math.radians(deg)
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > a)
    bm.to_mesh(o.data); bm.free(); return o
# ---- primitives ----
def box(cx, cf, cz, w, l, h, m, bev=.01, seg=2, rot=None, name='box'):
    v = [(sx * w / 2, sy * l / 2, sz * h / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]; o = obj(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m)
    if bev: bevel(o, min(bev, .45 * min(w, l, h)), seg)
    R = Matrix.Identity(4) if rot is None else Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); o.data.transform(Matrix.Translation(P(cx, cf, cz)) @ R); autosmooth(o); return o
def axisM(c, d):
    z = Vector(d).normalized(); return Matrix.Translation(c) @ z.to_track_quat('Z', 'Y').to_matrix().to_4x4()
def lathe(prof, c, d, m, seg=48, name='lathe'):
    """prof [(r, h)] revolved about axis d (author-space dir as x,f,z)"""
    n = len(prof); V = []; F = []
    for i in range(seg):
        a = i / seg * 2 * math.pi
        for r, h in prof: V.append((r * math.cos(a), r * math.sin(a), h))
    for i in range(seg):
        for j in range(n - 1): a = i * n + j; b = ((i + 1) % seg) * n + j; F.append((a, b, b + 1, a + 1))
    o = obj(name, V, F, m); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.transform(axisM(P(*c), P(*d))); return autosmooth(o)
def cyl(a, b, r, m, seg=24, bev=0, r2=None):
    A, B = P(*a), P(*b); L = (B - A).length; r2 = r2 or r; e = min(bev or .0, r * .5); d = B - A; pr = [(0, 0), (r - e, 0), (r, e), (r2, L - e), (r2 - e, L), (0, L)] if e else [(0, 0), (r, 0), (r2, L), (0, L)]; return lathe(pr, a, (d.x, -d.y, d.z), m, seg)
def catmull(pts, n=8, closed=False):
    p = [Vector(q) for q in pts]; N = len(p); out = []
    for i in range(N if closed else N - 1):
        g = lambda k: p[k % N] if closed else p[max(0, min(N - 1, k))]
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return out
def tube(pts, r, m, seg=12, smooth=6, closed=False, flat=1.0, cap=True, name='tube'):
    """swept tube through author-space points; r scalar or list"""
    q = [P(*p) for p in pts]; R = list(r) if hasattr(r, '__len__') else [r] * len(q)
    if smooth: k = len(q); rr = [Vector((v, 0, 0)) for v in R]; q = catmull(q, smooth, closed); R = [max(v.x, 1e-4) for v in catmull(rr, smooth, closed)]
    N = len(q); V = []; F = []; up = None
    for i in range(N):
        t = ((q[(i + 1) % N] - q[i - 1]) if closed else (q[min(N - 1, i + 1)] - q[max(0, i - 1)])).normalized()
        if up is None: up = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        up = (up - t * up.dot(t)).normalized(); s = t.cross(up)
        for j in range(seg): a = j / seg * 2 * math.pi; V.append(q[i] + s * math.cos(a) * R[i] + up * math.sin(a) * R[i] * flat)
    for i in range(N if closed else N - 1):
        for j in range(seg): a = i * seg + j; b = ((i + 1) % N) * seg + j; j2 = (j + 1) % seg; F.append((a, i * seg + j2, ((i + 1) % N) * seg + j2, b))
    if cap and not closed: F.append(tuple(range(seg))[::-1]); F.append(tuple((N - 1) * seg + j for j in range(seg)))
    o = normals_out(obj(name, V, F, m)); return autosmooth(o, 50)
# ---- 2D polygon prisms: view 'side' (f,z) extruded in x, 'front' (x,z) extruded in f, 'top' (x,f) extruded in z ----
def rounded(poly, r=.03, n=5):
    out = []; N = len(poly)
    for i in range(N):
        a, b, c = Vector((*poly[i - 1], 0)), Vector((*poly[i], 0)), Vector((*poly[(i + 1) % N], 0)); rr = r[i] if hasattr(r, '__len__') else r; u = a - b; v = c - b; k = min(rr, u.length * .45, v.length * .45)
        if k < 1e-4: out.append(tuple(b[:2])); continue
        p0 = b + u.normalized() * k; p1 = b + v.normalized() * k
        for j in range(n + 1): t = j / n; q = p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t; out.append((q.x, q.y))
    return out
def prism(poly, view, a, b, m=None, name='prism'):
    f3 = dict(side=lambda p, d: P(d, p[0], p[1]), front=lambda p, d: P(p[0], d, p[1]), top=lambda p, d: P(p[0], p[1], d))[view]; n = len(poly); V = [f3(p, a) for p in poly] + [f3(p, b) for p in poly]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = normals_out(obj(name, V, F, m, smooth=False)); return o
def offset(poly, d):
    """grow (d>0) a closed 2D polygon"""
    A = sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly))); s = 1 if A > 0 else -1; out = []; N = len(poly)
    for i in range(N):
        a, b, c = poly[i - 1], poly[i], poly[(i + 1) % N]; n1 = Vector((b[1] - a[1], a[0] - b[0])).normalized() if a != b else Vector((0, 0)); n2 = Vector((c[1] - b[1], b[0] - c[0])).normalized() if b != c else n1; k = n1 + n2; k = k / max(.4, k.dot(n1)) if k.length > 1e-6 else n1; out.append((b[0] + k.x * d * s, b[1] + k.y * d * s))
    return out
def ring_prism(poly, w, view, a, b, m=None):
    """closed band around an outline, built directly so it cannot fail"""
    f3 = dict(side=lambda p, d: P(d, p[0], p[1]), front=lambda p, d: P(p[0], d, p[1]), top=lambda p, d: P(p[0], p[1], d))[view]; A, B = offset(poly, w / 2), offset(poly, -w / 2); n = len(poly); V = [f3(p, d) for L in (A, B) for d in (a, b) for p in L]; F = []
    for i in range(n): k = (i + 1) % n; F += [(i, k, n + k, n + i), (2 * n + i, 3 * n + i, 3 * n + k, 2 * n + k), (i, 2 * n + i, 2 * n + k, k), (n + i, n + k, 3 * n + k, 3 * n + i)]
    return normals_out(obj('ring', V, F, m, smooth=False))
def flat(pts, d, m):
    """single painted polygon whose face is guaranteed to look along author-space direction d"""
    v = [P(*p) for p in pts]; n = Vector((0, 0, 0))
    for i in range(len(v)): n += v[i - 1].cross(v[i])
    if n.dot(P(*d)) < 0: v = v[::-1]
    return obj('flat', v, [tuple(range(len(v)))], m, False)
def outward(place): a, b = Vector(place(0, 0, 0)), Vector(place(0, 0, 1)); return tuple(b - a)
def ribbon(line, w, view, a, b):
    """thin cutter along an open 2D polyline (panel gap)"""
    L = [Vector(p) for p in line]; l = []; r = []
    for i in range(len(L)): t = (L[min(len(L) - 1, i + 1)] - L[max(0, i - 1)]).normalized(); n = Vector((-t.y, t.x)) * w / 2; l.append(tuple(L[i] + n)); r.append(tuple(L[i] - n))
    return prism(l + r[::-1], view, a, b)
def curve2(pts, n=6): return [(v.x, v.y) for v in catmull([(p[0], p[1], 0) for p in pts], n)]
# ---- B-spline body ----
def bspl(C, n):
    """uniform clamped-ish cubic B-spline along axis 0"""
    C = np.asarray(C, float); C = np.concatenate([C[:1] * 2 - C[1:2] if False else C[:1], C[:1], C, C[-1:], C[-1:]]); k = len(C) - 3; t = np.linspace(0, k - 1e-9, n); i = t.astype(int); u = (t - i).reshape(-1, *[1] * (C.ndim - 1))
    return ((1 - u) ** 3 * C[i] + (3 * u ** 3 - 6 * u ** 2 + 4) * C[i + 1] + (-3 * u ** 3 + 3 * u ** 2 + 3 * u + 1) * C[i + 2] + u ** 3 * C[i + 3]) / 6
def surface_body(net, nu=150, nv=64, m=None, name='body'):
    """net[station][k] = (x>=0, f, z), k from bottom centre round to top centre; mirrored and capped into a closed solid"""
    S = bspl(net, nu); S = np.swapaxes(bspl(np.swapaxes(S, 0, 1), nv), 0, 1); S[:, 0, 0] = 0; S[:, -1, 0] = 0; V = []; F = []; ring = 2 * (nv - 1)
    for i in range(nu):
        for j in range(nv): V.append(P(*S[i, j]))
        for j in range(nv - 2, 0, -1): V.append(P(-S[i, j, 0], S[i, j, 1], S[i, j, 2]))
    for i in range(nu - 1):
        for j in range(ring): a = i * ring + j; b = i * ring + (j + 1) % ring; F.append((a, b, b + ring, a + ring))
    F.append(tuple(range(ring))[::-1]); F.append(tuple((nu - 1) * ring + j for j in range(ring))); return normals_out(obj(name, V, F, m))
def shell(o, t, name=None):
    """solid -> inner solid offset by t"""
    c = dup(o, name or 'inner'); bm = bmesh.new(); bm.from_mesh(c.data); bm.normal_update()
    N = [v.normal.copy() for v in bm.verts]
    for v, n in zip(bm.verts, N): v.co -= n * t
    bm.to_mesh(c.data); bm.free(); return c
def sink(ref, d, view, a=0, b=1):
    if view == 'side': return shell(ref, d)
    c = dup(ref, 'sink'); s = -1 if (a + b) > 0 else 1; move(c, f=s * d) if view == 'front' else move(c, z=-d); return c
def panel(ref, poly, view, a, b, m, inset=.004, thick=.006):
    """piece of the body surface inside an outline, sunk by inset (negative stands proud), real thickness"""
    o = sink(ref, inset, view, a, b); cut(o, prism(poly, view, a, b), 'INTERSECT'); k = sink(ref, inset + thick, view, a, b); area = lambda q: sum(f.area for f in q.data.polygons); a0 = area(o); cut(o, k)
    c = np.array([v.co[:] for v in o.data.vertices]).reshape(-1, 3); r = np.array(ref.bound_box); e = max(.03, -inset + .02)
    if len(c) and ((c.min(0) < r.min(0) - e).any() or (c.max(0) > r.max(0) + e).any()): print('Warn dropped stray panel', m.name, flush=True); o.data = bpy.data.meshes.new('empty')
    return setmat(o, m)
def pocket(body, ref, poly, view, a, b, depth, m=None):
    c = prism(poly, view, a, b, m or mat('gap', '#050505', .9)); k = sink(ref, depth, view, a, b); setmat(k, m or mat('gap')); cut(c, k); return cut(body, c)
def push(o, d): bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); N = [v.normal.copy() for v in bm.verts]; [setattr(v, 'co', v.co + n * d) for v, n in zip(bm.verts, N)]; bm.to_mesh(o.data); bm.free(); return o
def mirror(o): c = dup(o); c.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); c.data.flip_normals(); return c
def both(fn): return [fn(1), fn(-1)]
def move(o, x=0, f=0, z=0, rz=0): o.data.transform(Matrix.Translation(P(x, f, z)) @ Matrix.Rotation(rz, 4, 'Z')); return o
def join(objs, name):
    objs = [o for o in objs if o]; act(objs[0])
    for o in objs: o.select_set(True)
    bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; return o
# ---- wheels ----
def wheel(c, r, w, side=1, rim=None, style='cap', tread=64, hub=None):
    """c centre, returns joined object; side = which way it faces (+x / -x)"""
    rub, dk = mat('rubber', '#141414', .9), mat('dark', '#0b0b0c', .6); rim = rim or mat('rim', '#a9abad', .35, .8); ri = r * .64; h = w / 2; X = (side, 0, 0); o = []
    o.append(lathe([(ri, -h * .86), (ri + .012, -h * .95), (r * .82, -h * 1.0), (r * .93, -h * .95), (r * .985, -h * .80), (r, -h * .55), (r, -h * .22), (r - .007, -h * .21), (r - .007, -h * .15), (r, -h * .14), (r, h * .14), (r - .007, h * .15), (r - .007, h * .21), (r, h * .22), (r, h * .55), (r * .985, h * .80), (r * .93, h * .95), (r * .86, h * 1.0), (r * .855, h * .985), (r * .82, h * 1.0), (ri + .012, h * .95), (ri, h * .86)], c, X, rub, 72))
    a = []
    for i in range(tread): # shoulder blocks
        t = i / tread * 2 * math.pi
        for s in (-1, 1): b = box(0, 0, 0, w * .20, r * 2 * math.pi / tread * .62, .010, rub, 0); b.data.transform(Matrix.Translation(P(*c)) @ Matrix.Rotation(t + (.5 * s) * math.pi / tread, 4, 'X') @ Matrix.Translation((s * w * .39, 0, r * .985 + .001)) @ Matrix.Rotation(-s * .32, 4, 'Y')); a.append(b)
    o.append(join(a, 'tread')); at = lambda p: (c[0] + side * p, c[1], c[2])
    o.append(lathe([(ri, -h * .86), (ri * .97, -h * .5), (ri * .93, -h * .3), (ri * .93, h * .45), (ri * .97, h * .62), (ri * 1.015, h * .84), (ri * 1.03, h * .90), (ri * .985, h * .88), (ri * .95, h * .66), (ri * .90, h * .40)], c, X, rim, 64)); o.append(lathe([(0, 0), (ri * .92, 0), (ri * .92, .004), (0, .004)], at(-h * .1), X, dk, 32)); o.append(lathe([(0, 0), (ri * .72, 0), (ri * .72, .012), (0, .012)], at(0), X, mat('disc', '#6a6460', .4, .9), 40))
    if style == 'cap': # plastic wheel cover with real slots
        cv = lathe([(ri * .985, h * .60), (ri * .97, h * .80), (ri * .80, h * .92), (ri * .45, h * .86), (ri * .30, h * .92), (0, h * .95), (0, h * .80), (ri * .30, h * .78), (ri * .45, h * .72), (ri * .80, h * .74), (ri * .95, h * .60), (ri * .985, h * .60)], c, X, rim, 96); sl = []
        for i in range(9): t = i / 9 * 2 * math.pi; poly = rounded([(-.018, ri * .46), (.018, ri * .46), (.036, ri * .86), (-.036, ri * .86)], .014, 4); p = prism(poly, 'side', -h * 2, h * 2); p.data.transform(Matrix.Translation(P(*c)) @ Matrix.Rotation(t, 4, 'X')); sl.append(p)
        cut(cv, join(sl, 'slots')); bevel(cv, .003, 2, 50); o.append(autosmooth(cv))
    else: # pressed steel disc with ventilation holes and nuts
        cv = lathe([(ri * .93, h * .20), (ri * .84, h * .42), (ri * .62, h * .46), (ri * .50, h * .20), (ri * .34, h * .16), (ri * .30, h * .5), (0, h * .52), (0, h * .40), (ri * .26, h * .1), (ri * .52, h * .08), (ri * .64, h * .34), (ri * .84, h * .30), (ri * .93, h * .20)], c, X, rim, 72); sl = [cyl((0, 0, 0), (1, 0, 0), .001, rim, 8)]
        for i in range(8): t = i / 8 * 2 * math.pi; q = (c[0] - 1, c[1] + math.cos(t) * ri * .73, c[2] + math.sin(t) * ri * .73); sl.append(cyl(q, (q[0] + 2, q[1], q[2]), ri * .085, rim, 16))
        cut(cv, join(sl, 'holes')); o.append(autosmooth(cv))
        for i in range(hub or 5): t = i / (hub or 5) * 2 * math.pi; q = (c[0] + side * h * .14, c[1] + math.cos(t) * ri * .42, c[2] + math.sin(t) * ri * .42); o.append(cyl(q, (q[0] + side * h * .20, q[1], q[2]), ri * .045, mat('nut', '#77726c', .4, .9), 6))
    return join(o, 'wheel')
# ---- output ----
def ref_normals(p, nn, ok):
    """painted panels take their normals from the uncut master surface, so cut-outs never ripple the reflections"""
    from mathutils.bvhtree import BVHTree
    R = [o for o in bpy.data.objects if o.get('master')]
    for o in R:
        me = o.data; me.calc_loop_triangles(); vn = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3); co = [v.co.copy() for v in me.vertices]; tr = [tuple(t.vertices) for t in me.loop_triangles]; bv = BVHTree.FromPolygons(co, tr); pc = {}
        for i in np.nonzero(ok)[0]:
            k = p[i].tobytes(); h = pc.get(k)
            if h is None:
                q = Vector(p[i].tolist()); loc, _, fi, d = bv.find_nearest(q); h = False
                if d is not None and d < .0045:
                    a, b, c = tr[fi]; A, B, C = co[a], co[b], co[c]; e0, e1, e2 = B - A, C - A, loc - A; d00, d01, d11, d20, d21 = e0.dot(e0), e0.dot(e1), e1.dot(e1), e2.dot(e0), e2.dot(e1); D = d00 * d11 - d01 * d01
                    if D > 1e-16: v = (d11 * d20 - d01 * d21) / D; w = (d00 * d21 - d01 * d20) / D; h = vn[a] * (1 - v - w) + vn[b] * v + vn[c] * w; h = h / max(np.linalg.norm(h), 1e-6)
                pc[k] = h
            if h is not False and (h * nn[i]).sum() > .82: nn[i] = h
    return nn
def dense(o, L=.09):
    """split long thin boolean triangles so baked shading stays clean"""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for _ in range(3):
        e = [q for q in bm.edges if q.calc_length() > L]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(o.data); bm.free()
def export(name, body, wheels=(), H=None, ao=True, lods=(230000, 30000, 6000), extra=None):
    """bakes ambient occlusion to vertices, writes game buffers: opaque + glass per LOD, wheels kept separate so they spin"""
    OUT = os.path.join(ROOT, 'public/models'); meta = dict(name=name, parts=[], extra=extra or {}); blob = bytearray(); Q = 32000 / max(abs(c) for o in [body, *wheels] for v in o.bound_box for c in v); meta['q'] = Q
    for o in [body, *wheels]:
        for v in o.data.color_attributes[:]: o.data.color_attributes.remove(v)
        if ao: dense(o); c = o.data.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER'); o.data.color_attributes.active_color = c
    if ao:
        SC.render.engine = 'CYCLES'; SC.cycles.samples = 16; SC.cycles.device = 'CPU'; SC.world = SC.world or bpy.data.worlds.new('w'); SC.world.light_settings.distance = .8
        for q in bpy.data.objects: q.hide_render = bool(q.get('master'))
        g = box(0, 0, -.02, 30, 30, .02, None, 0)
        for o in [body, *wheels]: act(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        rm(g)
    for pi, o in enumerate([body, *wheels]):
        nt = done(o)
        for li, r in enumerate([min(1, q / nt) for q in lods] if pi == 0 else (.8, .3, .06)):
            c = dup(o)
            if r < 1: mod(c, 'DECIMATE', ratio=r, use_collapse_triangulate=True)
            mod(c, 'TRIANGULATE'); apply(c); me = c.data; n = len(me.loops); T = np.empty(n, int); me.loops.foreach_get('vertex_index', T); co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nr = np.empty(n * 3, 'f4'); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3)
            col = np.ones(n * 4, 'f4')
            if ao and me.color_attributes: me.color_attributes[0].data.foreach_get('color', col)
            col = col.reshape(-1, 4)[:, 0]; mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi); M = [json.loads(m['g']) if m else dict(c=[.004, .004, .004], r=.8, m=0, e=0, l=0, glass=False, paint=False) for m in me.materials]; mi = np.repeat(mi, 3); p = co[T]; nr = ref_normals(p, nr, np.array([M[i]['paint'] for i in mi]) & (np.repeat(np.abs(np.linalg.norm(np.cross(p[1::3] - p[::3], p[2::3] - p[::3]), axis=1)) > 0, 3))) if pi == 0 else nr; p = np.stack([p[:, 0], p[:, 2], p[:, 1] * -1], 1); nn = np.stack([nr[:, 0], nr[:, 2], nr[:, 1] * -1], 1); fn = np.repeat(np.abs(np.cross(p[1::3] - p[::3], p[2::3] - p[::3])).argmax(1), 3)
            uv = np.where(fn[:, None] == 0, p[:, [2, 1]], np.where(fn[:, None] == 1, p[:, [0, 2]], p[:, [0, 1]])).astype('f4')
            for gl in (False, True):
                k = np.array([bool(M[i]['glass']) == gl for i in mi]) if len(mi) else np.zeros(0, bool)
                if not k.any(): continue
                rec = np.concatenate([p[k], nn[k].round(2), uv[k], col[k][:, None].round(2), mi[k][:, None]], 1).astype('f4'); u, inv = np.unique(rec.round(4), axis=0, return_inverse=True); inv = inv.reshape(-1).astype('u4')
                e_m = np.array([[*( [-1, 0, 0] if m['paint'] else m['c']), m['r'], m['m'], m['e'], m['l']] for m in M], 'f4').round(4).tolist()
                e = dict(part=pi, lod=li, glass=gl, nv=len(u), ni=len(inv), mats=e_m, at={})
                for nm, arr in (('position', (np.clip(u[:, :3] * Q, -32767, 32767)).round().astype('i2')), ('normal', (np.clip(u[:, 3:6], -1, 1) * 127).round().astype('i1')), ('uv', (u[:, 6:8] * 1000).round().astype('i2')), ('mat', u[:, 9].astype('u1')), ('aAO', (np.clip(u[:, 8:9], 0, 1) * 255).astype('u1')), ('index', inv)):
                    while len(blob) % 4: blob.append(0)
                    e['at'][nm] = [len(blob), arr.size, arr.dtype.name, arr.shape[1] if arr.ndim > 1 else 1]; blob += arr.tobytes()
                meta['parts'].append(e)
            rm(c)
    open(f'{OUT}/m_{name}.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/m_{name}.json', 'w')); print('EXPORT', name, [(e['part'], e['lod'], e['ni'] // 3) for e in meta['parts'] if not e['glass']], len(blob) // 1024, 'KB', flush=True)
def gpu():
    p = bpy.context.preferences.addons.get('cycles')
    if not p: bpy.ops.preferences.addon_enable(module='cycles'); p = bpy.context.preferences.addons['cycles']
    p.preferences.compute_device_type = 'METAL'; p.preferences.get_devices()
    for d in p.preferences.devices: d.use = d.type == 'METAL'
    SC.cycles.device = 'GPU'
def shoot(name, views, res=(960, 600), samples=40, target=(0, 0, .7), paint='#c9ccd0'):
    """studio render straight from Blender: views [(x,f,z,lens)]"""
    for m in MATS.values():
        if json.loads(m['g'])['paint']: b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*lin(paint), 1)
    SC.render.engine = 'CYCLES'; gpu(); SC.cycles.samples = samples; SC.cycles.use_denoising = True; SC.render.resolution_x, SC.render.resolution_y = res; SC.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('sky'); SC.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); img = w.node_tree.nodes.new('ShaderNodeTexGradient'); bg.inputs[0].default_value = (.55, .62, .72, 1); bg.inputs[1].default_value = .8
    fl = box(0, 0, -.05, 60, 60, .1, mat('floor', '#6f6a63', .8), 0)
    for (loc, e, sz) in (((4, 3, 5), 500, 3), ((-5, 1, 3), 220, 4), ((0, -5, 4), 260, 3)): l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = sz; lo = bpy.data.objects.new('a', l); SC.collection.objects.link(lo); lo.location = P(*loc); lo.rotation_euler = (P(*target) - lo.location).to_track_quat('-Z', 'Y').to_euler()
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); SC.collection.objects.link(cam); SC.camera = cam
    for i, v in enumerate(views): cam.location = P(*v[:3]); cd.lens = v[3]; t = v[4] if len(v) > 4 else target; cam.rotation_euler = (P(*t) - cam.location).to_track_quat('-Z', 'Y').to_euler(); SC.render.filepath = f'{ROOT}/renders/models/{name}_{i}.png'; bpy.ops.render.render(write_still=True)
    rm(fl)
FONT = {}
def text(s, size, c, m, view='front', back=False, depth=.004, font='/System/Library/Fonts/Supplemental/Arial Bold.ttf', wide=1.0):
    """raised lettering as geometry, centred at c, facing forward or backward or sideways"""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3
    if font not in FONT: FONT[font] = bpy.data.fonts.load(font)
    cu.font = FONT[font]; o = bpy.data.objects.new('t', cu); SC.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); rm(o); q = bpy.data.objects.new('text', me); SC.collection.objects.link(q); setmat(q, m)
    A = {('front', False): 0, ('front', True): math.pi, ('side', False): math.pi / 2, ('side', True): -math.pi / 2}[(view, back)]; q.data.transform(Matrix.Translation(P(*c)) @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(wide, 4, (1, 0, 0))); return q
def rsec(f, w, z0, z1, r=.12, wt=None, crown=.03, bow=0, mid=None, rt=None):
    """rounded-box section for boxy vehicles"""
    wt = wt or w; rt = rt or r; m = (z0 + z1) / 2; wm = mid or (w + wt) / 2
    return [(0, f, z0), (w - r, f - bow * .3, z0), (w, f - bow, z0), (w, f - bow, z0 + r), (wm, f - bow, m), (wt, f - bow, z1 - rt), (wt, f - bow, z1), (wt - rt, f - bow * .3, z1 + crown * .3), (0, f, z1 + crown)]
class Body:
    """one master surface plus everything cut into or mounted on it"""
    def __init__(s, net, m, nu=150, nv=72, name='body'):
        s.net = net; s.o = surface_body(net, nu, nv, m, name); s.ref = dup(s.o, name + '_master'); s.ref['master'] = 1; s.O = []; s.seal = mat('seal', '#0c0c0d', .8); s.gl = mat('glass', '#141a1c', .04, glass=True); s.skin = None
    def cut(s, c): cut(s.o, c); return s
    def hollow(s, t, region, lining='#4a4846'):
        """cabin space from an inset copy of the control net (offsetting the finished skin folds at tight corners)"""
        net = []; fs = [p[1] for st in s.net for p in st]; f0, f1 = min(fs), max(fs); fm = (f0 + f1) / 2; kf = 1 - 2 * t / (f1 - f0)
        for st in s.net: z = [p[2] for p in st]; a, b = min(z), max(z); c = (a + b) / 2; kz = max(.05, 1 - 2 * t / (b - a)); wm = max(p[0] for p in st); kx = max(.05, 1 - t / wm); net.append([(p[0] * kx, fm + (p[1] - fm) * kf, c + (p[2] - c) * kz) for p in st])
        i = surface_body(net, 70, 52, mat('lining' + lining, lining, .95), 'inner'); cut(i, region, 'INTERSECT'); cut(s.o, i)
    def sides(s, view, a, b): return [(a, b), (-a, -b)] if view == 'side' else [(a, b)]
    def window(s, poly, view, a, b, m=None, frame=.013, proud=.001):
        for A, B in s.sides(view, a, b):
            s.O.append(panel(s.ref, offset(poly, -frame * .9), view, A, B, m or s.gl, .006, .005)); g = panel(s.ref, offset(poly, .004), view, A, B, s.seal, -proud, .012); e = .3 if B > A else -.3; cut(g, prism(offset(poly, -frame), view, A - e, B + e)); s.O.append(g); cut(s.o, prism(poly, view, A, B))
    def groove(s, c):
        if not s.skin: s.skin = shell(s.ref, .014)
        cut(c, s.skin, keep=True); cut(s.o, c)
    def line(s, l, view, a, b, w=.006): [s.groove(ribbon(l, w, view, A, B)) for A, B in s.sides(view, a, b)]
    def loop(s, poly, view, a, b, w=.006): [s.groove(ring_prism(poly, w, view, A, B)) for A, B in s.sides(view, a, b)]
    def pocket(s, poly, view, a, b, d, m=None): [pocket(s.o, s.ref, poly, view, A, B, d, m) for A, B in s.sides(view, a, b)]
    def panel(s, poly, view, a, b, m, proud=.006, thick=.012, bev=.003): 
        r = [panel(s.ref, poly, view, A, B, m, -proud, thick + proud * .5) for A, B in s.sides(view, a, b)]; [bevel(q, bev, 2, 40) for q in r if bev]; s.O += r; return r
    def louvres(s, x0, x1, z0, z1, n, f, m, view='front', d=.03): s.O += [box((x0 + x1) / 2, f, z0 + (z1 - z0) * (i + .5) / n, x1 - x0, d, (z1 - z0) / n * .45, m, .003, rot=(.35, 0, 0)) for i in range(n)]
    def finish(s, name, wheels, extra):
        if s.skin: rm(s.skin)
        s.ref.hide_render = True; autosmooth(s.o, 28); finish(name, join([s.o, *s.O], name), wheels, extra)
def lamp(c, r, d=(0, 1, 0), m=None, depth=.05, ring=None, em=4):
    """round lamp: bezel, reflector bowl, bulb, domed ribbed glass"""
    refl = mat('reflector', '#e8eaec', .12, 1); b = m or mat('headlight', '#fff0cf', .3, emit=em); D = Vector(d).normalized(); at = lambda k: tuple(Vector(c) + D * k)
    return [lathe([(r * .98, -depth), (r * 1.10, -depth), (r * 1.13, .004), (r * 1.07, .012), (r, .006), (r * .98, -.004)], c, d, ring or mat('chrome', '#d8dadc', .08, 1), 40), lathe([(0, -depth * .9), (r * .3, -depth * .86), (r * .7, -depth * .55), (r * .99, 0)], c, d, refl, 40), lathe([(0, 0), (r * .22, 0), (r * .2, r * .25), (0, r * .32)], at(-depth * .85), d, b, 20), lathe([(r, .002), (r * .8, .014), (r * .4, .022), (0, .025)], c, d, mat('lens', '#cfd8dc', .03, glass=True), 40)]
def plate(c, s, back=False): w = mat('plate', '#e9e6da', .5); k = -1 if back else 1; return [box(*c, .50, .010, .11, w, .003), text(s, .085, (c[0], c[1] + k * .007, c[2]), mat('ink', '#0a0a0a', .6), 'front', back, .001)]
def mirror_arm(s, base, c, w=.13, h=.20, m=None): m = m or mat('trim', '#17181a', .55); return [tube([base, ((base[0] + c[0]) / 2, base[1] + .03, max(base[2], c[2]) + .02), c], .009, m, 10), box(*c, w, .05, h, m, .022, 5, rot=(0, 0, s * .15)), box(c[0], c[1] - .027, c[2], w * .84, .004, h * .86, mat('mirror', '#c8d0d4', .02, 1), .002, rot=(0, 0, s * .15))]
def chair(x, f, z=.5, w=.46, m=None, back=.58, head=True, lean=.22):
    m = m or mat('seat', '#3a3c40', .9); o = [box(x, f, z, w, .48, .13, m, .055, 5), box(x, f - .27, z + .30, w, .12, back, m, .05, 5, rot=(lean, 0, 0))]
    if head: o.append(box(x, f - .35, z + .30 + back / 2 + .11, .25, .09, .17, m, .04, 5, rot=(lean * .8, 0, 0)))
    return o
def steering(c, r=.19, tilt=.9, m=None, col=None):
    m = m or mat('dash', '#24262a', .7); ca, sa = math.cos(tilt), math.sin(tilt); pt = lambda a, k=1: (c[0] + r * k * math.cos(a), c[1] + r * k * math.sin(a) * ca, c[2] + r * k * math.sin(a) * sa)
    return [tube([pt(i / 36 * 6.28318) for i in range(36)], .013, m, 10, 0, closed=True), *[tube([c, pt(a, .97)], .011, m, 8, 0) for a in (.1, 3.04, 4.71)], lathe([(0, 0), (.045, 0), (.04, .03), (0, .035)], c, (0, -sa, ca), m, 24), tube([c, col or (c[0], c[1] + .28, c[2] - .3)], .02, m, 10, 0)]
def lotus(cx, cz, s, place, cols):
    """painted lotus motif built from thin raised petals; place(u, v, d) maps to 3D"""
    o = []
    for ring, (n, L, w, spread) in enumerate(((7, 1.0, .20, 1.25), (5, .78, .18, .95), (3, .55, .15, .5))):
        for i in range(n):
            a = (i / (n - 1) - .5) * 2 * spread; pts = [(0, 0), (w * .5, .35), (w * .42, .65), (0, 1), (-w * .42, .65), (-w * .5, .35)]; pts = curve2(pts + [pts[0]], 4)[:-1]; q = [(cx + s * L * (x * math.cos(a) + y * math.sin(a)), cz + s * L * (y * math.cos(a) - x * math.sin(a))) for x, y in pts]; d = .002 + ring * .0012 + (i % 2) * .0006; V = [place(u, v, d) for u, v in q]; o.append(flat(V, outward(place), cols[(ring + i) % len(cols)]))
    return o
def finish(name, body, wheels, extra):
    print('TRIS', name, done(body) + sum(done(w) for w in wheels), 'build %.1fs' % (time.time() - T0), flush=True)
    for m in MATS.values(): m.use_fake_user = True
    body['wheels'] = [w.name for w in wheels]; body['extra'] = json.dumps(extra); body['main'] = 1; bpy.ops.wm.save_as_mainfile(filepath=f'{ROOT}/assets/blender/out/{name}.blend')
def done(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
