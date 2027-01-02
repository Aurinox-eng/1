"""Кровяные клетки: тёмные диски, подсвеченные солнцем со спины. Шесть ракурсов одним листом 3×2."""
import sys; sys.path.insert(0, '/tmp/bl')
from kit import *
W = int(sys.argv[1]); S = int(sys.argv[2]); s = reset(samples=S, res=(W, W * 2 // 3), transparent=True); world((0.004, 0.006, 0.016), 1)
prof = []
for i in range(41):  # двояковогнутый диск вокруг оси X
    r = i / 40; h = 0.5 * math.sqrt(max(0, 1 - r * r)) * (0.207 + 2.0 * r * r - 1.12 * r ** 4); prof.append((h, r))
top = [(h, max(r, 1e-4)) for h, r in prof]; full = [(-h, r) for h, r in top] + [(h, r) for h, r in reversed(top[:-1])]
m, nt, b = mat('rbc', Base_Color=(0.16, 0.012, 0.018), Roughness=0.34, Subsurface_Weight=0.7, Subsurface_Radius=(1.0, 0.22, 0.12), Subsurface_Scale=0.35, Coat_Weight=0.35, Coat_Roughness=0.2)
N, L = nt.nodes, nt.links; n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Detail'].default_value = 5; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.22; bp.inputs['Distance'].default_value = 0.05; L.new(n.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
random.seed(4); rots = [(0.3, 0.5, 1.2), (1.1, -0.7, 0.4), (0.2, 1.2, 0.9), (0.9, 0.2, 2.0), (0.5, -0.35, 1.5), (0.0, 0.9, 0.35)]
for i, r in enumerate(rots):
    me = lathe(full, 96); c = Vector(((i % 3 - 1) * 2.5, 0, (0.5 - i // 3) * 2.5))
    for v in me.vertices:
        p = v.co.normalized(); v.co *= 1 + 0.07 * noise.noise(p * 1.7 + Vector((i * 3.1, 0, 0)))
    add(me, f'c{i}', m, loc=c, rot=r, scale=(0.98,) * 3)
    area(c + Vector((3.2, 3.6, 0.8)), c, 1.6, 170, (1.0, 0.58, 0.24)); area(c + Vector((-2.4, -4, 3.4)), c, 1.6, 26, (0.55, 0.72, 1.0))
camera((0, -14, 0), (0, 0, 0), ortho=7.5); exr('/tmp/bl/out/cells.exr')
