"""Исполинская бактерия: тёмное тело с горящими прожилками, густой ворс, длинные жгуты. Без «капель» на концах: капли — признак вируса."""
import sys; sys.path.insert(0, '/tmp/bl')
from titan import *
def skin(name, C, scale=2.2, vein=2.4, vein_w=0.028, rim=0.16, axis=(0, -1, 0), focus=1.0, bump=0.7, fine=0.0):
    """Тело: прожилки горят ярче к середине, обращённой к зрителю (axis), — оттуда и взгляд."""
    m = gel(name, C['deep'], C['body'], C['glow'], vein=vein, rim=rim, scale=scale, vein_w=vein_w, bump=bump, rough=0.22, sss=0.3)
    nt = m.node_tree; N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); link = next(l for l in L if l.to_socket == b.inputs['Emission Strength']); src = link.from_socket
    tc = N.new('ShaderNodeTexCoord'); nm = N.new('ShaderNodeVectorMath'); nm.operation = 'NORMALIZE'; L.new(tc.outputs['Object'], nm.inputs[0])
    dt = N.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = Vector(axis).normalized(); L.new(nm.outputs[0], dt.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.55; mr.inputs['From Max'].default_value = 1.0; mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 1.0 + focus * 3; mr.interpolation_type = 'SMOOTHSTEP'; L.new(dt.outputs['Value'], mr.inputs['Value'])
    if fine:
        v2 = N.new('ShaderNodeTexVoronoi'); v2.feature = 'DISTANCE_TO_EDGE'; v2.inputs['Scale'].default_value = scale * 2.7
        w2 = N.new('ShaderNodeTexNoise'); w2.inputs['Scale'].default_value = 3.1; w2.inputs['Detail'].default_value = 3; L.new(tc.outputs['Object'], w2.inputs['Vector'])
        a2 = N.new('ShaderNodeVectorMath'); a2.operation = 'MULTIPLY_ADD'; a2.inputs[1].default_value = (0.4, 0.4, 0.4); L.new(w2.outputs['Color'], a2.inputs[0]); L.new(tc.outputs['Object'], a2.inputs[2]); L.new(a2.outputs[0], v2.inputs['Vector'])
        r2 = N.new('ShaderNodeValToRGB'); r2.color_ramp.interpolation = 'EASE'; r2.color_ramp.elements[0].color = (1, 1, 1, 1); r2.color_ramp.elements[1].position = vein_w * 2.0; r2.color_ramp.elements[1].color = (0, 0, 0, 1); L.new(v2.outputs['Distance'], r2.inputs[0])
        s2 = N.new('ShaderNodeMath'); s2.operation = 'MULTIPLY_ADD'; s2.inputs[1].default_value = fine; L.new(r2.outputs[0], s2.inputs[0]); L.new(src, s2.inputs[2]); src = s2.outputs[0]
    mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(src, mu.inputs[0]); L.new(mr.outputs[0], mu.inputs[1]); L.new(mu.outputs[0], b.inputs['Emission Strength'])
    return m
HUES = {
  'green': dict(deep=(0.0012, 0.010, 0.013), body=(0.004, 0.055, 0.050), glow=(0.05, 1.0, 0.30), tip=(0.22, 1.0, 0.28), mid=(0.008, 0.15, 0.09)),
}
def whip(v, t, n, r, L0, ph, waves=1.6, amp=0.20, curl=0.25, steps=22, base=0.95, helix=0.35):
    """Жгут: волна растёт к концу; толщина плавно сходит на нет."""
    pts, rs = [], []
    for j in range(steps):
        q = j / (steps - 1); w = math.sin(q * waves * 2 * math.pi + ph) * amp * q ** 0.8; u = math.cos(q * waves * 2 * math.pi + ph) * amp * helix * q ** 0.8
        pts.append(v * (base + L0 * q) + t * (w + curl * q * q) + n * u); rs.append(r * (2.1 * (1 - q) ** 2.2 + 0.85 * (1 - q) + 0.13))
    return pts, rs
def titan2(parent, seed=5, C=HUES['green'], short=5200, long=1100, whips=13, flat=0.30, axis=(0, -1, 0), parts=('body', 'hair', 'whips')):
    random.seed(seed)
    def P(o): o.parent = parent; return o
    off = Vector((seed * 7.1, seed * 3.3, seed))
    def surf(v): return 1 + noise.noise(v * 1.1 + off) * 0.14 + noise.noise(v * 1.1 * 2.7 + off) * 0.14 * 0.4
    if 'body' in parts: P(add(blob(6, 0.14, 1.1, seed), 'body', skin('skin', C, axis=axis)))
    if 'hair' in parts:
        hair = []
        for v in fib(short, 0.02):
            k = surf(v); L0 = random.uniform(0.07, 0.19); t = tangent(v)
            hair.append(([v * k * 0.99, v * (k + L0 * 0.5) + t * L0 * 0.18, v * (k + L0 * 0.95) + t * L0 * 0.55], [0.0062, 0.0042, 0.0014]))
        P(curves_many(hair, 'hair', spike_mat2('hair', C['deep'], C['mid'], C['tip'], 1.0, 1.24, 0.8, 0.4), bevel_res=1, res_u=2))
        lh = []
        for v in fib(long, 0.06):
            k = surf(v); L0 = random.uniform(0.24, 0.62) * (0.75 + 0.5 * noise.noise(v * 2.3 + off)); t = tangent(v); r = random.uniform(0.0052, 0.0095)
            pts = [v * (k - 0.02 + L0 * q) + t * (0.42 * L0 * q * q) for q in (0, 0.2, 0.45, 0.72, 1.0)]
            lh.append((pts, [r * 1.9, r * 1.35, r, r * 0.7, r * 0.35]))
        P(curves_many(lh, 'long', spike_mat2('long', C['deep'], C['mid'], C['tip'], 1.03, 1.62, 2.4, 0.3, 2.2), bevel_res=1, res_u=3))
    if 'whips' in parts:
        am = spike_mat2('arm', C['deep'], C['mid'], C['tip'], 1.05, 2.5, 2.2, 0.25, 2.0); arm = []
        for i in range(whips):
            a = 2 * math.pi * (i + 0.5 + random.uniform(-0.22, 0.22)) / whips; v = Vector((math.cos(a), random.uniform(-flat, flat), math.sin(a))).normalized()
            n = Vector((0, 1, 0)); t = v.cross(n).normalized() * random.choice((-1, 1))
            arm.append(whip(v, t, n, random.uniform(0.030, 0.043), random.uniform(1.15, 1.75), random.uniform(0, 6.28), random.uniform(1.1, 1.9), random.uniform(0.12, 0.20)))
        P(curves_many(arm, 'arms', am, 4, 4))
