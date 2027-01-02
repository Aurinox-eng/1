"""Капсула-герой: белая эмаль, золотой пояс, сапфировое стекло со светящейся начинкой. Нос — по +X."""
import sys; sys.path.insert(0, '/tmp/bl')
from pills import *
def tint_glass(name, color, rough=0.012, ior=1.30):
    m, nt, b = mat(name, Base_Color=color, Roughness=rough, Transmission_Weight=1.0, IOR=ior, Coat_Weight=1.0, Coat_Roughness=0.01, Coat_IOR=1.6)
    # край стекла: собственный синий контур, чтобы нос читался на тёмном фоне
    N, L = nt.nodes, nt.links
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.22
    p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 2.6; L.new(lw.outputs['Facing'], p.inputs[0])
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = 0.55; L.new(p.outputs[0], q.inputs[0])
    b.inputs['Emission Color'].default_value = (0.05, 0.28, 1.0, 1); L.new(q.outputs[0], b.inputs['Emission Strength'])
    return m
def bead_mat(name, color, k, r0=0.2, r1=1.0, cx=1.2):
    """Гранула: сама почти матовая, светится тем сильнее, чем ближе к середине носа."""
    m, nt, b = mat(name, Base_Color=color, Roughness=0.35, Subsurface_Weight=0.5, Subsurface_Radius=(0.3, 0.6, 1.0), Subsurface_Scale=0.06, Coat_Weight=0.6, Coat_Roughness=0.1)
    N, L = nt.nodes, nt.links
    tc = N.new('ShaderNodeTexCoord'); d = N.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; d.inputs[1].default_value = (cx, 0, 0); L.new(tc.outputs['Object'], d.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = r0; mr.inputs['From Max'].default_value = r1; mr.inputs['To Min'].default_value = k; mr.inputs['To Max'].default_value = k * 0.03; L.new(d.outputs['Value'], mr.inputs['Value'])
    b.inputs['Emission Color'].default_value = (*color, 1); L.new(mr.outputs[0], b.inputs['Emission Strength'])
    return m
def hero(parent, half=1.15, r=1.0, back=(0.86, 0.88, 0.93), glass=(0.30, 0.56, 1.0), bead=((0.10, 0.42, 1.0), (0.55, 0.85, 1.0), (1.0, 0.62, 0.20)), k=(0.9, 1.3, 2.2), core=(0.35, 0.72, 1.0), core_k=26, core_p=26, n=260, det=160, seed=3, gold=None, rings=True, fins=False, radii=(0.075, 0.10, 0.125)):
    random.seed(seed); gold = gold or metal('gold', (1.0, 0.57, 0.17), 0.17); steel = metal('steel', (0.50, 0.55, 0.68), 0.28); navy = enamel('navy', (0.012, 0.045, 0.20), 0.2)
    def P(o): o.parent = parent; return o
    P(add(lathe(capsule_profile(half, r, x1=-0.02), det), 'hull', enamel('hull', back, 0.12)))
    P(add(lathe(capsule_profile(half, r * 0.985, x0=0.0), det), 'nose', tint_glass('nose', glass)))
    P(add(lathe([(0.012, 1e-4), (0.012, 0.95)], det), 'wall', enamel('wall', (0.02, 0.06, 0.25), 0.3)))
    P(add(lathe([(-0.17, 0.98), (-0.17, 1.05), (-0.13, 1.09), (0.13, 1.09), (0.17, 1.05), (0.17, 0.98)], det), 'band', gold))
    for x in (-0.095, 0.095): P(add(lathe([(x - 0.016, 1.08), (x - 0.011, 1.115), (x + 0.011, 1.115), (x + 0.016, 1.08)], det), 'edge', gold))
    P(balls([((0, 1.098 * math.cos(2 * math.pi * i / 22), 1.098 * math.sin(2 * math.pi * i / 22)), 0.04) for i in range(22)], 'rivets', gold, 3))
    if rings:
        P(add(lathe([(-half * 0.78, r * 0.99), (-half * 0.78, r * 1.007), (-half * 0.56, r * 1.007), (-half * 0.56, r * 0.99)], det), 'stripe', navy))
        for x in (-half * 0.78, -half * 0.56): P(add(lathe([(x - 0.014, r * 0.996), (x - 0.009, r * 1.014), (x + 0.009, r * 1.014), (x + 0.014, r * 0.996)], det), 'ring', gold))
    cx = half * 0.95
    def inside(p, q):
        x = max(0, p.x - half); d = math.sqrt((p.x - cx) ** 2 + p.y ** 2 + p.z ** 2); return p.x > 0.10 + q and math.sqrt(x * x + p.y ** 2 + p.z ** 2) < 0.88 - q and d > 0.30 + q
    sets = ([], [], [])
    for i, (p, q) in enumerate(packed(inside, n, list(radii), box=(0.1, half + 1), gap=0.015)): sets[0 if i % 7 in (0, 1, 2, 3) else 1 if i % 7 != 6 else 2].append((p, q))
    for i, s in enumerate(sets):
        if s: P(balls(s, f'bead{i}', bead_mat(f'b{i}', bead[i], k[i], cx=cx), 3))
    P(add(uv_sphere(48, 32, 0.24), 'core', glow('core', core, core_k), loc=(cx, 0, 0)))
    l = point((cx, 0, 0), core_p, core, 0.24); l.parent = parent
    return gold
