import sys; sys.path.insert(0, '/tmp/bl')
from germ import *
def tangent(v):
    return v.cross(Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))).normalized()
def spike_mat2(name, base, mid, tip, r0, r1, strength=3.0, rough=0.3, power=3.0):
    """Отросток: по расстоянию от середины тела (в единицах модели) тёмный → цвет → светящийся кончик."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tc = N.new('ShaderNodeTexCoord'); ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = r0; mr.inputs['From Max'].default_value = r1; L.new(ln.outputs['Value'], mr.inputs['Value'])
    mx = N.new('ShaderNodeValToRGB'); cr = mx.color_ramp; cr.elements[0].color = (*base, 1); cr.elements[1].color = (*tip, 1); e = cr.elements.new(0.55); e.color = (*mid, 1); L.new(mr.outputs[0], mx.inputs[0])
    L.new(mx.outputs[0], b.inputs['Base Color']); b.inputs['Emission Color'].default_value = (*tip, 1)
    p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = power; L.new(mr.outputs[0], p.inputs[0])
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = strength; L.new(p.outputs[0], q.inputs[0]); L.new(q.outputs[0], b.inputs['Emission Strength'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = 0.6; b.inputs['Coat Roughness'].default_value = 0.1
    b.inputs['Subsurface Weight'].default_value = 0.35; b.inputs['Subsurface Scale'].default_value = 0.08; b.inputs['Subsurface Radius'].default_value = (0.3, 1.0, 0.5)
    return m
def titan(parent, seed=5, hue='green', hairs=2600, spikes=150, arms=14):
    random.seed(seed)
    C = {'green': dict(deep=(0.0015, 0.012, 0.016), body=(0.004, 0.06, 0.055), glow=(0.06, 1.0, 0.30), tip=(0.25, 1.0, 0.30), mid=(0.01, 0.16, 0.10))}[hue]
    def P(o): o.parent = parent; return o
    P(add(blob(6, 0.14, 1.1, seed), 'body', gel('skin', C['deep'], C['body'], C['glow'], vein=1.5, rim=0.16, scale=2.2, vein_w=0.03, bump=0.7, rough=0.22, sss=0.3)))
    off = Vector((seed * 7.1, seed * 3.3, seed))
    def surf(v): return 1 + noise.noise(v * 1.1 + off) * 0.14 + noise.noise(v * 1.1 * 2.7 + off) * 0.14 * 0.4
    # тонкий ворс: он задаёт масштаб
    hair = []
    for v in fib(hairs, 0.02):
        k = surf(v); L0 = random.uniform(0.07, 0.17); t = tangent(v)
        hair.append(([v * k * 0.99, v * (k + L0 * 0.5) + t * L0 * 0.18, v * (k + L0 * 0.95) + t * L0 * 0.55], [0.0065, 0.0045, 0.0018]))
    P(curves_many(hair, 'hair', spike_mat2('hair', C['deep'], C['mid'], C['tip'], 1.0, 1.24, 0.9, 0.4), bevel_res=1, res_u=2))
    # иглы с каплями
    sm = spike_mat2('spk', C['deep'], C['mid'], C['tip'], 1.02, 1.62, 2.2, 0.22)
    st = []; tips = []
    for v in fib(spikes, 0.07):
        k = surf(v); L0 = random.uniform(0.22, 0.62) ; t = tangent(v); r = random.uniform(0.016, 0.028)
        pts = [v * (k - 0.03 + L0 * q) + t * (0.32 * L0 * q * q) for q in (0, 0.2, 0.45, 0.72, 1.0)]
        st.append((pts, [r * 2.6, r * 1.35, r * 0.9, r * 0.65, r * 0.5])); tips.append((pts[-1], r * random.uniform(1.2, 1.75)))
    P(curves_many(st, 'spikes', sm)); P(balls(tips, 'tips', sm, 3))
    # длинные щупальца по краю силуэта
    am = spike_mat2('arm', C['deep'], C['mid'], C['tip'], 1.05, 2.3, 1.6, 0.25, 2.4)
    arm = []
    for i in range(arms):
        a = 2 * math.pi * (i + random.uniform(-0.25, 0.25)) / arms; v = Vector((math.cos(a), random.uniform(-0.35, 0.35), math.sin(a))).normalized()
        t = Vector((-math.sin(a), random.uniform(-0.3, 0.3), math.cos(a))) * random.choice((-1, 1)); L0 = random.uniform(0.75, 1.25); r = random.uniform(0.045, 0.062); ph = random.uniform(0, 6.28)
        pts = []; rs = []
        for j in range(12):
            q = j / 11; w = math.sin(q * 5.2 + ph) * 0.17 * q
            pts.append(v * (0.95 + L0 * q) + t * (w + 0.25 * q * q)); rs.append(r * (1.9 * (1 - q) ** 1.6 + 0.16 + (0.22 if j == 11 else 0)))
        arm.append((pts, rs))
    P(curves_many(arm, 'arms', am, 4, 6))
