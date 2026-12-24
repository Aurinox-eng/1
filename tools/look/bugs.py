"""Бактерии боя: объёмные модели и кадры их движения. Вид сверху; палочка, бегун и рой смотрят вверх кадра (игра поворачивает их по ходу)."""
import sys, os; sys.path.insert(0, '/tmp/bl')
from titan3 import *; from pills import *
OUT = '/tmp/bl/frames'
def pal(glow, body, deep, tip=None, mid=None): return dict(glow=glow, body=body, deep=deep, tip=tip or tuple(min(1, c * 1.0 + 0.10) for c in glow), mid=mid or tuple(c * 0.35 for c in body))
P_GREEN = pal((0.05, 1.0, 0.26), (0.010, 0.26, 0.085), (0.002, 0.045, 0.022), (0.22, 1.0, 0.30), (0.004, 0.13, 0.055))
P_BLUE = pal((0.06, 0.42, 1.0), (0.012, 0.13, 0.46), (0.003, 0.022, 0.10), (0.25, 0.70, 1.0), (0.006, 0.07, 0.26))
P_TEAL = pal((0.04, 1.0, 0.82), (0.010, 0.30, 0.27), (0.002, 0.06, 0.07), (0.30, 1.0, 0.90), (0.004, 0.15, 0.14))
P_PINK = pal((1.0, 0.07, 0.62), (0.42, 0.016, 0.24), (0.07, 0.003, 0.05), (1.0, 0.35, 0.80), (0.22, 0.008, 0.13))
P_ORANGE = pal((1.0, 0.30, 0.02), (0.46, 0.11, 0.008), (0.08, 0.016, 0.003), (1.0, 0.55, 0.12), (0.24, 0.055, 0.004))
P_VIOLET = pal((0.46, 0.12, 1.0), (0.105, 0.036, 0.30), (0.020, 0.008, 0.060), (0.70, 0.40, 1.0), (0.055, 0.018, 0.16))
P_LIME = pal((0.52, 1.0, 0.03), (0.24, 0.46, 0.012), (0.05, 0.09, 0.004), (0.85, 1.0, 0.25), (0.12, 0.23, 0.008))
P_RED = pal((1.0, 0.12, 0.05), (0.30, 0.020, 0.018), (0.040, 0.004, 0.006), (1.0, 0.35, 0.18), (0.14, 0.010, 0.010))
def E(name, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e); e.parent = parent; return e
def body_mat(name, C, scale=1.7, vein=1.5, vein_w=0.05, fine=0.25, core=0.10, rim=0.35, bump=0.6):
    m = skin(name, C, scale=scale, vein=vein, vein_w=vein_w, rim=rim, focus=0.0, bump=bump, fine=fine); nt = m.node_tree; N, L = nt.nodes, nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); l = next(l for l in L if l.to_socket == b.inputs['Emission Strength']); src = l.from_socket
    a = N.new('ShaderNodeMath'); a.operation = 'ADD'; a.inputs[1].default_value = core; L.new(src, a.inputs[0]); L.new(a.outputs[0], b.inputs['Emission Strength']); return m
def fur(parent, C, n, L0, r, surf=lambda v: v, normal=lambda v: v, dirs=None, bend=0.45, k=1.2, seed=1, r0=1.0, r1=1.35, power=2.0):
    random.seed(seed); st = []
    for v in (dirs or fib(n, 0.05)):
        p = surf(v); d = normal(v); q = random.uniform(*L0); t = tangent(d); w = random.uniform(*r); st.append(([p - d * 0.03, p + d * q * 0.35 + t * q * 0.08, p + d * q * 0.7 + t * q * bend * 0.45, p + d * q + t * q * bend], [w * 1.5, w * 1.15, w * 0.75, w * 0.3]))
    o = curves_many(st, 'fur', spike_mat2('fur', C['deep'], C['mid'], C['tip'], r0, r1, k, 0.35, power), 1, 2); o.parent = parent; return o
def lights(C, k=1.0, scale=1.0):
    t = (0, 0, 0); s = scale
    area((-3.2 * s, -5 * s, 4.2 * s), t, 3 * s, 330 * k * s * s, (0.86, 0.93, 1.0)); area((-3.6 * s, 2.6 * s, 0.6 * s), t, 2.4 * s, 420 * k * s * s, (1.0, 0.62, 0.28)); area((3.2 * s, 2.8 * s, -2.2 * s), t, 2.4 * s, 380 * k * s * s, tuple(0.35 + 0.65 * c for c in C['glow'])); area((2.6 * s, -4 * s, -3.4 * s), t, 3 * s, 70 * k * s * s, (0.45, 0.6, 1.0))
def redo(o):  # убрать прежнюю кривую перед новым кадром
    d = o.data; bpy.data.objects.remove(o); (bpy.data.curves if isinstance(d, bpy.types.Curve) else bpy.data.meshes).remove(d)
def pillbody(half, r, sub=6, amp=0.05, seed=1):
    """Тело-палочка вдоль Z: шар, растянутый до капсулы, с живой неровностью."""
    me = ico(sub, 1.0); n = len(me.vertices); co = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); off = Vector((seed * 3.1, 0, seed))
    for i in range(n):
        v = Vector(co[i]); k = 1 + noise.noise(v * 1.6 + off) * amp; co[i] = [v.x * r * k, v.y * r * k, v.z * r * k + (half if v.z > 0 else -half) * min(1, abs(v.z) * 2.2)]
    me.vertices.foreach_set('co', co.ravel()); me.update(); return me
def tail(C, roots, L0, r, t, amp=0.16, waves=1.3, seed=1, r0=0.0, r1=2.0, k=1.6, down=Vector((0, 0, -1)), steps=16):
    """Жгуты позади тела: бегущая волна, цикл замкнут по t."""
    random.seed(seed); st = []
    for i, (p, d) in enumerate(roots):
        ln = L0 * random.uniform(0.85, 1.15); ph = i * 2.1 + random.uniform(0, 1); w = random.uniform(0.9, 1.15); d = Vector(d).normalized(); side = Vector((d.z, 0, -d.x)).normalized(); pts, rs = [], []
        for j in range(steps):
            q = j / (steps - 1); a = math.sin(q * waves * w * 2 * math.pi - 2 * math.pi * t + ph) * amp * q ** 0.75; b = math.cos(q * waves * w * 2 * math.pi - 2 * math.pi * t + ph) * amp * 0.45 * q ** 0.75
            pts.append(Vector(p) + d * ln * q + side * a + Vector((0, 1, 0)) * b); rs.append(r * (1.5 * (1 - q) ** 1.6 + 0.75 * (1 - q) + 0.18))
        st.append((pts, rs))
    m = bpy.data.materials.get('tail') or spike_mat2('tail', C['mid'], tuple(min(1, c * 1.6) for c in C['body']), C['tip'], r0, r1, k, 0.3, 1.4); return curves_many(st, 'tail', m, 3, 3)
# ---------- виды: build(root) → функция кадра frame(t); размеры поля — в единицах модели (радиус тела = 1) ----------
def roll(root, tilt=0.35, turns=1):
    root.rotation_mode = 'ZXY'
    def f(t): root.rotation_euler = (tilt, 0, -2 * math.pi * t * turns)
    return f
def coccus(root):
    C = P_GREEN; add(blob(5, 0.10, 1.3, 4), 'b', body_mat('b', C, 1.55, 1.7, 0.055, 0.25, 0.14)).parent = root; fur(root, C, 620, (0.16, 0.38), (0.012, 0.020), k=1.1, r0=0.98, r1=1.36); return roll(root)
def swarm(root):
    C = P_TEAL; me = pillbody(0.62, 0.62, 5, 0.06, 2)
    for v in me.vertices: v.co.x += 0.42 * (v.co.z / 1.2) ** 2 - 0.2  # запятая, как у вибриона
    b = add(me, 'b', body_mat('b', C, 1.5, 1.6, 0.07, 0.2, 0.35, 0.5)); b.parent = root; st = {}
    def f(t):
        if 'o' in st: redo(st['o'])
        st['o'] = tail(C, [((0.05, 0, -1.05), (0.12, 0, -1))], 1.9, 0.085, t, 0.24, 1.2, 1, 1.0, 2.8, 2.0); st['o'].parent = root; b.rotation_euler = (0, 0.16 * math.sin(2 * math.pi * t), 0)
    return f
def rod(root, leader=False):
    C = P_BLUE; H, r = 1.42, 1.0; b = add(pillbody(H, r, 6, 0.06, 3), 'b', body_mat('b', C, 1.35, 1.5, 0.05, 0.22, 0.10, 0.45)); b.parent = root
    # светящийся стержень наследственности внутри читается как полосы на теле
    def on(v): z = v.z * 1.0; return Vector((v.x * r, v.y * r, v.z * r + math.copysign(H, v.z) * min(1, abs(v.z) * 2.2)))
    fur(root, C, 760 if not leader else 900, (0.14, 0.30) if not leader else (0.2, 0.46), (0.012, 0.018), surf=on, normal=lambda v: Vector((v.x, v.y, v.z * 0.7)).normalized(), k=1.0, r0=0.9, r1=2.9)
    if leader:
        gold = mat('crown', Base_Color=(1.0, 0.62, 0.20), Metallic=0.9, Roughness=0.25, Emission_Color=(1.0, 0.45, 0.10), Emission_Strength=0.35)[0]; st = []
        for i in range(9):
            a = 2 * math.pi * i / 9; d = Vector((math.cos(a) * 0.75, math.sin(a) * 0.75, 0.8)); p = Vector((math.cos(a) * 0.62, math.sin(a) * 0.62, H + 0.62)); st.append(([p, p + d * 0.35, p + d * 0.62 + Vector((0, 0, 0.25))], [0.10, 0.065, 0.01]))
        curves_many(st, 'crown', gold, 4, 3).parent = root
        for z in (-0.9, 0.0, 0.9): add(lathe([(-0.09, 0.98), (-0.06, 1.07), (0.06, 1.07), (0.09, 0.98)], 64), 'ring', gold, loc=(0, 0, z), rot=(0, math.pi / 2, 0)).parent = root
    n = 7 if leader else 4; st = {}
    def f(t):
        if 'o' in st: redo(st['o'])
        roots = [((0.55 * math.sin(2.4 * i + 0.5), 0.3 * math.cos(2.4 * i), -H - 0.62), (0.42 * math.sin(2.4 * i + 0.5), 0, -1)) for i in range(n)]; st['o'] = tail(C, roots, 2.5 if leader else 2.1, 0.062, t, 0.20, 1.35, 3, 2.0, 4.6, 1.8); st['o'].parent = root; b.rotation_euler = (0, 0, 2 * math.pi * t / 1.0 * 0); root.rotation_euler = (0, 0.05 * math.sin(2 * math.pi * t), 0)
    return f
def runner(root):
    C = P_PINK; me = pillbody(0.75, 0.86, 6, 0.04, 5)
    for v in me.vertices:  # капля: нос острый, корма узкая
        z = v.co.z / 1.61; k = 1 - 0.42 * max(0, z) ** 1.6 - 0.55 * max(0, -z) ** 1.3; v.co.x *= k; v.co.y *= k; v.co.z *= 1.12 if z > 0 else 1.0
    b = add(me, 'b', body_mat('b', C, 1.6, 1.8, 0.05, 0.25, 0.22, 0.5)); b.parent = root; st = {}
    fin = mat('fin', Base_Color=(0.5, 0.02, 0.28), Roughness=0.25, Emission_Color=C['glow'], Emission_Strength=0.7, Coat_Weight=0.6)[0]; fs = []
    for sx in (-1, 1):
        for k in range(3): p = Vector((sx * 0.70, 0, 0.55 - k * 0.42)); fs.append(([p, p + Vector((sx * 0.40, 0, -0.24)), p + Vector((sx * 0.52, 0, -0.75))], [0.085, 0.05, 0.008]))
    curves_many(fs, 'fins', fin, 3, 4).parent = root
    def f(t):
        if 'o' in st: redo(st['o'])
        st['o'] = tail(C, [((-0.18, 0, -1.3), (-0.10, 0, -1)), ((0.18, 0, -1.3), (0.10, 0, -1)), ((0, 0.1, -1.35), (0, 0, -1))], 2.6, 0.075, t, 0.20, 1.5, 2, 1.2, 4.0, 2.2); st['o'].parent = root; root.rotation_euler = (0, 0.07 * math.sin(2 * math.pi * t), 0)
    return f
def splitter(root):
    C = P_ORANGE; m = body_mat('b', C, 1.6, 1.6, 0.055, 0.25, 0.12); gl = mat('seam', Base_Color=(1, 0.5, 0.1), Emission_Color=(1.0, 0.55, 0.12), Emission_Strength=5.0)[0]; lobes = []
    for sx in (-1, 1):
        e = E('l', root); add(blob(5, 0.09, 1.3, 6 + sx), 'b', m).parent = e; fur(e, C, 420, (0.14, 0.32), (0.014, 0.022), k=1.0, seed=3 + sx, r0=0.98, r1=1.32); e.scale = (0.80,) * 3; lobes.append((e, sx))
    seam = add(uv_sphere(48, 32, 1.0), 'seam', gl); seam.parent = root
    def f(t):
        k = 0.5 + 0.5 * math.sin(2 * math.pi * t)
        for e, sx in lobes: e.location = (sx * (0.60 + 0.13 * k), 0, 0); e.rotation_euler = (0.5 * math.sin(2 * math.pi * t) * sx, sx * 0.12 * math.sin(2 * math.pi * t), 0.35 * math.sin(2 * math.pi * t + 1))
        seam.scale = (0.12 + 0.05 * k, 0.62 - 0.10 * k, 0.62 - 0.10 * k)
    return f
def plated(root, C, seed=2, spikes=False, gold=False):
    """Бронированная: толстые пластины хитина, между ними светятся щели."""
    me = ico(6, 1.0); n = len(me.vertices); co = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); seeds = np.array([list(v) for v in fib(26, 0.10)], 'f'); d = co @ seeds.T; d.sort(1); gap = np.arccos(np.clip(d[:, -2], -1, 1)) - np.arccos(np.clip(d[:, -1], -1, 1))
    h = np.clip(gap / 0.13, 0, 1); h = h * h * (3 - 2 * h); rad = 0.90 + 0.155 * h + 0.03 * np.clip(d[:, -1] - 0.85, 0, 1) * 6; me.vertices.foreach_set('co', (co * rad[:, None]).ravel()); me.update()
    la = me.color_attributes.new('g', 'FLOAT_COLOR', 'POINT'); la.data.foreach_set('color', np.stack([1 - h, h, h, np.ones(n)], 1).astype('f4').ravel())
    m, nt, b = mat('plate', Base_Color=C['body'], Roughness=0.30, Metallic=0.35, Coat_Weight=0.9, Coat_Roughness=0.12, Emission_Color=C['glow']); N, L = nt.nodes, nt.links; a = N.new('ShaderNodeVertexColor'); a.layer_name = 'g'; sp = N.new('ShaderNodeSeparateColor'); L.new(a.outputs[0], sp.inputs[0]); pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.0; L.new(sp.outputs[0], pw.inputs[0]); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 2.6; L.new(pw.outputs[0], mu.inputs[0]); L.new(mu.outputs[0], b.inputs['Emission Strength'])
    nn = N.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 7; nn.inputs['Detail'].default_value = 6; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; bp.inputs['Distance'].default_value = 0.04; tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], nn.inputs['Vector']); L.new(nn.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    add(me, 'p', m).parent = root; fur(root, C, 300, (0.10, 0.26), (0.014, 0.02), surf=lambda v: v * 0.93, k=0.8, r0=0.95, r1=1.25)
    if spikes:
        st = []; gm = mat('horn', Base_Color=(1.0, 0.60, 0.20) if gold else C['mid'], Metallic=0.8, Roughness=0.25, Emission_Color=(1.0, 0.4, 0.08) if gold else C['glow'], Emission_Strength=0.25)[0]
        for v in seeds[::1]: v = Vector([float(c) for c in v]); t = tangent(v); st.append(([v * 0.98, v * 1.18, v * 1.40 + t * 0.05], [0.115, 0.07, 0.006]))
        curves_many(st, 'horns', gm, 4, 3).parent = root
    return roll(root, 0.4)
def brood(root):
    C = P_TEAL; sac = tint_sac(C); add(blob(6, 0.10, 1.2, 9), 'sac', sac).parent = root; random.seed(8); eg = mat('egg', Base_Color=(0.05, 0.6, 0.5), Roughness=0.35, Subsurface_Weight=0.5, Subsurface_Scale=0.1, Emission_Color=C['glow'], Emission_Strength=0.85)[0]; inner = E('in', root); pts = [(p, q) for p, q in packed(lambda p, q: p.length < 0.90 - q, 70, [0.12, 0.155, 0.19], box=(-1, 1), gap=0.02)]; balls(pts, 'eggs', eg, 3).parent = inner
    fur(root, C, 520, (0.12, 0.30), (0.012, 0.018), k=0.9, r0=0.98, r1=1.3); st = {}
    def f(t):
        if 'o' in st: redo(st['o'])
        inner.rotation_mode = 'ZXY'; inner.rotation_euler = (0.3, 0, -2 * math.pi * t); roots = [((math.cos(a) * 0.95, 0.1, math.sin(a) * 0.95), (math.cos(a), 0, math.sin(a))) for a in [2 * math.pi * (i + 0.3) / 9 for i in range(9)]]; st['o'] = tail(C, roots, 0.75, 0.05, t, 0.13, 1.0, 4, 0.9, 1.75, 1.4); st['o'].parent = root; k = 1 + 0.025 * math.sin(2 * math.pi * t); root.scale = (k, k, 2 - k)
    return f
def tint_sac(C):
    m, nt, b = mat('sac', Base_Color=(0.55, 1.0, 0.92), Roughness=0.06, Transmission_Weight=0.92, IOR=1.12, Coat_Weight=0.9, Coat_Roughness=0.04, Emission_Color=C['glow']); N, L = nt.nodes, nt.links; lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.35; p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 2.4; L.new(lw.outputs['Facing'], p.inputs[0]); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = 0.7; L.new(p.outputs[0], q.inputs[0]); L.new(q.outputs[0], b.inputs['Emission Strength']); return m
def colony(root):
    C = P_GREEN; m = body_mat('b', C, 1.7, 1.7, 0.055, 0.25, 0.12); hub = E('h', root); hub.rotation_mode = 'ZXY'; parts = []; random.seed(4)
    for i, v in enumerate([Vector((0, 0, 0))] + fib(11, 0.12)):
        r = 0.62 if i == 0 else random.uniform(0.36, 0.47); e = E('c', hub); add(blob(5, 0.09, 1.3, 20 + i), 'b', m).parent = e; fur(e, C, 260, (0.16, 0.42), (0.016, 0.026), k=1.1, seed=i, r0=0.98, r1=1.42); e.scale = (r,) * 3; parts.append((e, v, 0.66, i))
    def f(t):
        hub.rotation_euler = (0.4, 0, -2 * math.pi * t)
        for e, v, d, i in parts: e.location = v * d * (1 + 0.05 * math.sin(2 * math.pi * t * 2 + i * 1.7))
    return f
def giant(root):
    """Гигантская колония: та самая бактерия с заставки."""
    random.seed(5); C = DARK; off = Vector((35.5, 16.5, 5)); 
    def surf(v): return 1 + noise.noise(v * 1.1 + off) * 0.17 + noise.noise(v * 1.1 * 2.7 + off) * 0.068
    add(blob(6, 0.17, 1.1, 5), 'b', skin('skin', C, axis=(0, -1, 0), vein=1.7, focus=1.0, rim=0.14, bump=0.9, scale=2.0, vein_w=0.036, fine=0.2)).parent = root; st = []
    for v in fib(2600, 0.04):
        q = surf(v); L0 = random.uniform(0.12, 0.42); t = tangent(v); r = random.uniform(0.008, 0.013); st.append(([v * q * 0.98, v * (q + L0 * 0.5) + t * L0 * 0.12, v * (q + L0) + t * L0 * 0.45], [r * 1.6, r, r * 0.3]))
    curves_many(st, 'hair', spike_mat2('hair', C['deep'], C['mid'], C['tip'], 1.0, 1.5, 1.4, 0.35, 2.4), 1, 2).parent = root; arms = {}
    def f(t):
        if 'o' in arms: redo(arms['o'])
        roots = []; random.seed(11)
        for i in range(14): a = 2 * math.pi * (i + random.uniform(-0.2, 0.2)) / 14; d = Vector((math.cos(a), random.uniform(-0.5, 0.1), math.sin(a))).normalized(); roots.append((d * 0.95, d))
        arms['o'] = tail(C, roots, 1.05, 0.055, t, 0.17, 0.95, 7, 1.05, 2.1, 2.0, steps=18); arms['o'].parent = root; k = 1 + 0.02 * math.sin(2 * math.pi * t); root.scale = (k,) * 3
    return f
def slick(root):
    """Слизень: гладкая капля студня с хвостом-мантией; ни волоска, один блик и ядро внутри."""
    C = P_LIME; me = ico(6, 1.0); n = len(me.vertices); base = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', base); base = base.reshape(-1, 3).copy(); jelly, nt, b = mat('jelly', Base_Color=(0.62, 1.0, 0.16), Roughness=0.05, Transmission_Weight=0.86, IOR=1.16, Coat_Weight=1.0, Coat_Roughness=0.03, Emission_Color=C['glow']); N, L = nt.nodes, nt.links; lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.42; q = N.new('ShaderNodeMath'); q.operation = 'POWER'; q.inputs[1].default_value = 1.7; L.new(lw.outputs['Facing'], q.inputs[0]); u = N.new('ShaderNodeMath'); u.operation = 'MULTIPLY_ADD'; u.inputs[1].default_value = 0.85; u.inputs[2].default_value = 0.05; L.new(q.outputs[0], u.inputs[0]); L.new(u.outputs[0], b.inputs['Emission Strength'])
    add(me, 'b', jelly).parent = root; inner = E('in', root); core = mat('nuc', Base_Color=(0.10, 0.34, 0.01), Roughness=0.4, Emission_Color=(0.50, 1.0, 0.06), Emission_Strength=0.9)[0]; nu = add(blob(5, 0.16, 1.8, 3), 'n', core); nu.parent = inner; nu.scale = (0.40, 0.34, 0.46); nu.location = (0.05, 0, 0.22); random.seed(6); balls([(p, r) for p, r in packed(lambda p, r: Vector((p.x / 0.78, p.y / 0.7, (p.z + 0.15) / 1.0)).length < 1 - r and (p - Vector((0.05, 0, 0.22))).length > 0.5 + r, 34, [0.045, 0.07, 0.11], box=(-1.1, 1.0), gap=0.02)], 'bub', mat('gb', Base_Color=(0.30, 0.72, 0.05), Roughness=0.2, Emission_Color=C['glow'], Emission_Strength=0.75)[0], 2).parent = inner
    def f(t):
        x, y, z = base[:, 0], base[:, 1], base[:, 2]; back = np.clip(-z, 0, 1); lobe = np.arctan2(y, x); w = 2 * math.pi * t; taper = 1 - 0.30 * back ** 1.5 + 0.10 * np.sin(lobe * 0 + z * 5 - w) * back
        co = np.stack([x * taper * (1.0 + 0.06 * np.sin(z * 4 - w)) + 0.24 * back ** 1.3 * np.sin(z * 2.2 - w) + 0.10 * back * np.sin(x * 9) * np.sin(w + x * 3), y * 0.72 * taper, z * np.where(z < 0, 1.42 + 0.30 * back * np.cos(x * 8.5 + 0.5 * np.sin(w)), 1.0 + 0.05 * math.sin(w))], 1); me.vertices.foreach_set('co', co.astype('f4').ravel()); me.update(); inner.location = (0.03 * math.sin(w), 0, 0.03 * math.cos(w)); inner.rotation_euler = (0, 0.15 * math.sin(w), 0)
    return f
# имя: (построитель, кадров, ширина и высота поля в радиусах тела, точек на радиус тела, палитра)
KINDS = {
  'slick': (slick, 20, 3.0, 4.4, 52, P_LIME),
  'coccus': (coccus, 32, 2.9, 2.9, 66, P_GREEN), 'swarm': (swarm, 16, 2.6, 5.4, 33, P_TEAL), 'rod': (rod, 20, 3.4, 8.2, 50, P_BLUE), 'runner': (runner, 16, 3.4, 7.8, 44, P_PINK),
  'splitter': (splitter, 24, 4.4, 3.2, 60, P_ORANGE), 'armored': (lambda r: plated(r, P_VIOLET), 32, 2.7, 2.7, 105, P_VIOLET), 'colony': (colony, 32, 3.2, 3.2, 92, P_GREEN), 'leader': (lambda r: rod(r, True), 20, 3.8, 9.4, 70, P_BLUE),
  'armadillo': (lambda r: plated(r, P_VIOLET, 3, True, True), 32, 3.1, 3.1, 130, P_VIOLET), 'queen': (brood, 24, 4.0, 4.0, 110, P_TEAL), 'giant': (giant, 20, 4.6, 4.6, 118, dict(DARK, body=(0.01, 0.2, 0.08))),
}
if __name__ == '__main__':
    kind = sys.argv[1]; K = float(sys.argv[2]); S = int(sys.argv[3]); only = [int(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 else None
    build, n, fw, fh, dens, C = KINDS[kind]; res = (int(round(fw * dens * K / 2) * 2), int(round(fh * dens * K / 2) * 2)); s = reset(samples=S, res=res, transparent=True, bounces=6); s.render.use_persistent_data = True; world((0.008, 0.012, 0.028), 1)
    root = E('root'); frame = build(root); lights(C); shift = {'swarm': -0.75, 'rod': -1.35, 'leader': -1.45, 'runner': -1.15, 'slick': -0.35}.get(kind, 0); camera((0, -14, shift), (0, 0, shift), ortho=max(fw, fh)); os.makedirs(f'{OUT}/{kind}', exist_ok=True); T0 = time.time()
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'DWAA'
    for i in (only or range(n)): frame(i / n); s.render.filepath = f'{OUT}/{kind}/{i:02d}.exr'; bpy.ops.render.render(write_still=True)
    print('SHEET', kind, res, len(only or range(n)), 'кадров', round(time.time() - T0, 1), 'с', flush=True)
