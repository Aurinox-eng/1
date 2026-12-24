import sys; sys.path.insert(0, '/tmp/bl')
from titan3 import *
W = int(sys.argv[1]); S = int(sys.argv[2]); tag = sys.argv[3]; seed = int(sys.argv[4]) if len(sys.argv) > 4 else 5
s = reset(samples=S, res=(W, W), transparent=True); world((0.004, 0.006, 0.016), 1)
rt = bpy.data.objects.new('t', None); s.collection.objects.link(rt); titan3(rt, seed=seed)
T = (0, 0, 0)
ls = [area((0, 4.6, 0.1), T, 3.0, 2700, (1.0, 0.60, 0.22)), area((0, -6, 3.6), T, 1.6, 170, (0.30, 0.62, 1.0))]
camera((0, -9, 0), T, lens=52); exr(f'/tmp/bl/out/{tag}-base.exr')
for l in ls: bpy.data.objects.remove(l)
world((0, 0, 0), 0); s.cycles.samples = max(12, S // 2); s.render.resolution_percentage = 50; exr(f'/tmp/bl/out/{tag}-glow.exr')
