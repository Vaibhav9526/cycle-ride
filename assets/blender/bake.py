# blender -b -P bake.py -- name : bake AO into vertices and write game buffers
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); import lib; from lib import *
n = sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=f'{ROOT}/assets/blender/out/{n}.blend'); lib.SC = bpy.context.scene; b = next(o for o in bpy.data.objects if 'main' in o); lib.export(n, b, [bpy.data.objects[w] for w in b['wheels']], extra=json.loads(b['extra'])); print('VIEW bake %.1fs' % (time.time() - T0))
