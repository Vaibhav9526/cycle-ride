# blender -b -P view.py -- name out "x,f,z,lens[,tx,tf,tz]" ... : studio render of a saved model
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from lib import *
a = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.open_mainfile(filepath=f'{ROOT}/assets/blender/out/{a[0]}.blend'); import lib; lib.SC = bpy.context.scene; [MATS.__setitem__(m.name, m) for m in bpy.data.materials if 'g' in m]
V = [[float(q) for q in v.split(',')] for v in a[2:]]; shoot(a[1], [(*v[:4], tuple(v[4:7])) if len(v) > 4 else tuple(v) for v in V], samples=24, res=(960, 600)); print('VIEW %.1fs' % (time.time() - T0))
