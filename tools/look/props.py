"""Мелочи боя: заряды, лужа, пластырь-ловушка, антитело, монета, сердце, кнопки. props.py <K> <S> <имена…>"""
import sys, os; sys.path.insert(0, '/tmp/bl')
from towers import *; import towers
OUT = '/tmp/bl/props'; os.makedirs(OUT, exist_ok=True)
AMB, MAG, ORG, VIO = (1.0, 0.36, 0.03), (1.0, 0.06, 0.38), (1.0, 0.20, 0.02), (0.46, 0.16, 1.0)
def lit(k=1.0): area((-2.6, -5, 4.4), (0, 0, 0), 2.6, 330 * k, (0.92, 0.95, 1.0)); area((3.4, 2.4, 1.2), (0, 0, 0), 1.8, 240 * k, (1.0, 0.60, 0.24)); area((-3.2, 2.2, -1.0), (0, 0, 0), 1.6, 150 * k, (0.38, 0.60, 1.0))
def cap(p, **kw): e = E('c', p); hero(e, half=0.95, n=110, det=96, core_p=16, radii=(0.12, 0.15, 0.18), rings=False, **kw); e.scale = (0.5,) * 3; e.rotation_euler = (0.5, 0, 0)
def ampoule(p): R = 0.24; tube(p, [(-0.95, 1e-4), (-0.94, R * 0.6), (-0.84, R), (0.10, R), (0.24, R * 0.7), (0.34, R * 0.36), (0.44, R * 0.42), (0.62, R * 0.42), (0.98, 0.01)], glass('og', (1.0, 0.86, 0.74), ORG, 0.6)); tube(p, [(-0.92, 1e-4), (-0.90, R * 0.5), (-0.82, R * 0.82), (0.08, R * 0.82), (0.20, R * 0.5), (0.22, 1e-4)], liquid('ol', ORG, 1.5))
def drop(p):
    me = uv_sphere(96, 64, 1.0)
    for v in me.vertices: x = v.co.x; f = 1 if x > 0 else (1 + x * 0.55) ** 1.2; v.co = Vector((x * (0.42 if x > 0 else 1.15) + 0.35, v.co.y * 0.42 * f, v.co.z * 0.42 * f))
    add(me, 'd', liquid('dl', AMB, 1.5)).parent = p
def bubble(p): add(uv_sphere(96, 64, 0.62), 'b', glass('bg', (1.0, 0.72, 0.86), MAG, 1.0)).parent = p; add(uv_sphere(64, 48, 0.42), 'l', liquid('bl', MAG, 1.5)).parent = p; bubbles(p, lambda v, r: 0.40 < v.length < 0.60 - r * 0.4 and v.y < 0.1, 22, [0.05, 0.08], liquid('fb', (1.0, 0.62, 0.80), 1.6), (-0.6, 0.6))
def puddle(p):
    me = uv_sphere(256, 96, 1.0); off = Vector((3, 1, 7))
    for v in me.vertices:
        a = math.atan2(v.co.z, v.co.x); rr = 0.92 + 0.075 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, 0)) + off); q = math.hypot(v.co.x, v.co.z); h = (1 - q ** 5) ** 0.5 if q < 1 else 0; v.co = Vector((v.co.x * rr, math.copysign(h, v.co.y) * (0.13 + 0.02 * noise.noise(v.co * 3 + off)), v.co.z * rr))
    m, nt, b = mat('pud', Base_Color=(0.36, 0.085, 0.004), Roughness=0.07, Coat_Weight=1.0, Coat_Roughness=0.03, Alpha=0.80); N, L = nt.nodes, nt.links; tc = N.new('ShaderNodeTexCoord'); ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0]); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = 0.35; e[0].color = (0.10, 0.016, 0.001, 1); e[1].position = 0.97; e[1].color = (0.05, 0.008, 0.0, 1); x = e.new(0.86); x.color = (1.0, 0.36, 0.035, 1); L.new(ln.outputs['Value'], r.inputs[0]); L.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.8
    add(me, 'p', m).parent = p; random.seed(9); st = []
    for i in range(26): a = random.uniform(0, 6.28); d = math.sqrt(random.random()) * 0.74; r0 = random.choice([0.03, 0.045, 0.07, 0.10]); st.append((Vector((math.cos(a) * d, -0.12, math.sin(a) * d)), r0))
    balls(st, 'bb', glass('pb', (1.0, 0.80, 0.50), AMB, 1.6), 3).parent = p
def trap(p): k = Kit(1); towers.patch(p, k); [setattr(o, 'hide_render', False) for o in p.children]
def antibody(p): emblem_y(p, liquid('ab', VIO, 1.7), 0.0, 0, 4.6)
def coin(p): e = E('k', p); e.rotation_euler = (0, 0, -math.pi / 2); g = goldm(0.10); add(lathe([(-0.10, 1e-4), (-0.10, 0.86), (-0.06, 0.94), (0.06, 0.94), (0.12, 0.88), (0.12, 0.74), (0.06, 0.70), (0.06, 1e-4)], 128), 'c', g).parent = e; [setattr(add(lathe(capsule_profile(0.28, 0.13, 12), 32), 'x', mat(f'cr{a}', Base_Color=(1.0, 0.70, 0.26), Metallic=1.0, Roughness=0.18, Emission_Color=(1.0, 0.55, 0.12), Emission_Strength=0.5)[0], loc=(0, -0.10, 0), rot=(0, a * math.pi / 2, 0)), 'parent', p) for a in (0, 1)]
def heart(p):
    """Сердце: контур кривой, выпуклый купол с двух сторон."""
    n, m = 120, 28; vs, fs = [], []
    out = [(0.80 * math.sin(a) ** 3, 0.050 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) + 0.10) for a in [2 * math.pi * i / n for i in range(n)]]
    for side in (-1, 1):
        o = len(vs)
        for j in range(m + 1):
            q = math.sin(j / m * math.pi / 2); h = math.cos(j / m * math.pi / 2) ** 0.85 * 0.44
            for x, z in out: vs.append((x * q, side * h, (z + 0.02) * q - 0.02))
        for j in range(m):
            for i in range(n): a0, a1 = o + j * n + i, o + j * n + (i + 1) % n; f = (a0, a1, a1 + n, a0 + n); fs.append(f if side > 0 else f[::-1])
    me = bpy.data.meshes.new('h'); me.from_pydata(vs, [], fs); me.update(); add(me, 'h', liquid('hl', (1.0, 0.04, 0.10), 1.0)).parent = p
def rbox(w, h, r, d, bev, m, p, y=0.0):
    """Скруглённая пластина: ширина, высота, радиус угла, толщина, фаска."""
    cu = bpy.data.curves.new('rb', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = d; cu.bevel_depth = bev; cu.bevel_resolution = 8; sp = cu.splines.new('POLY'); pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)): pts += [(cx + (r - bev) * math.cos(math.radians(a0 + i * 7.5)), cz + (r - bev) * math.sin(math.radians(a0 + i * 7.5))) for i in range(13)]
    sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
    for q, (u, v) in zip(sp.points, pts): q.co = (u, v, 0, 1)
    o = bpy.data.objects.new('rb', cu); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); o.parent = p; o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, y, 0); return o
def rframe(w, h, r, rad, m, p, y=0.0):
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)): pts += [Vector((cx + r * math.cos(math.radians(a0 + i * 6)), y, cz + r * math.sin(math.radians(a0 + i * 6)))) for i in range(16)]
    curve_tube(pts, [1] * len(pts), 'fr', m, 2, rad, True).parent = p
def goldm(k=0.30): return mat('rimg', Base_Color=(1.0, 0.57, 0.17), Metallic=1.0, Roughness=0.24, Emission_Color=(1.0, 0.45, 0.10), Emission_Strength=k)[0]
def grad(name, base, em, lo, hi, z0, z1, rough=0.42):
    m, nt, b = mat(name, Base_Color=base, Roughness=rough, Coat_Weight=0.85, Coat_Roughness=0.16, Emission_Color=em); N, L = nt.nodes, nt.links; g = N.new('ShaderNodeNewGeometry'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sx.inputs[0]); mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = z0; mr.inputs['From Max'].default_value = z1; mr.inputs['To Min'].default_value = hi; mr.inputs['To Max'].default_value = lo; mr.interpolation_type = 'SMOOTHSTEP'; L.new(sx.outputs[2], mr.inputs['Value']); L.new(mr.outputs[0], b.inputs['Emission Strength']); return m
def wave(p): rbox(4.10, 2.30, 0.74, 0.10, 0.30, grad('wv', (0.30, 0.018, 0.006), (1.0, 0.12, 0.02), 0.10, 1.05, -1.1, 0.8), p); rframe(4.14, 2.34, 0.76, 0.055, goldm(0.42), p, -0.18)
def round_(p): e = E('r', p); e.rotation_euler = (0, 0, -math.pi / 2); add(lathe([(-0.10, 1e-4), (-0.10, 0.92), (0.06, 0.92), (0.16, 0.84), (0.20, 0.70), (0.22, 0.40), (0.225, 1e-4)], 160), 'b', mat('nv', Base_Color=(0.010, 0.030, 0.105), Roughness=0.40, Coat_Weight=0.85, Coat_Roughness=0.16, Emission_Color=(0.02, 0.10, 0.6), Emission_Strength=0.10)[0]).parent = e; o = add(lathe([(0.10 + math.cos(t) * 0.052, 0.925 + math.sin(t) * 0.052) for t in [2 * math.pi * i / 24 for i in range(25)]], 192), 'g', goldm(0.34)); o.parent = e
# имя: (модель, точек по ширине и высоте, ширина поля, свет)
P = {'shot-pill': (lambda p: cap(p), 110, 60, 2.6, 1), 'shot-antibiotic': (lambda p: cap(p, back=(0.86, 0.90, 0.88), glass=(0.78, 1.0, 0.42), bead=((0.30, 0.85, 0.06), (0.85, 1.0, 0.45), (1.0, 0.85, 0.25)), core=(0.75, 1.0, 0.30), core_k=18), 110, 60, 2.6, 1), 'shot-ampule': (ampoule, 150, 54, 2.3, 1), 'shot-syrup': (drop, 110, 64, 2.0, 1), 'shot-fizz': (bubble, 96, 96, 1.5, 1),
     'puddle': (puddle, 360, 360, 2.06, 1), 'trap': (trap, 240, 240, 2.0, 1), 'antibody': (antibody, 96, 96, 1.7, 1), 'coin': (coin, 112, 112, 2.1, 1.1), 'heart': (heart, 112, 112, 2.3, 1), 'wave': (wave, 440, 260, 4.6, 0), 'round': (round_, 210, 210, 2.15, 0)}
if __name__ == '__main__':
    K, S = float(sys.argv[1]), int(sys.argv[2])
    for n in sys.argv[3:]:
        f, w, h, W, l = P[n]; s = reset(samples=S, res=(int(w * K), int(h * K)), transparent=True, bounces=8); world((0.030, 0.040, 0.080), 1); root = E('root'); f(root); t0 = time.time()
        if l: lit(l)
        else: t = Vector((0, 0, 0)); area((0, -4.6, 7), t, 7.5, 900, (0.94, 0.96, 1.0), 'RECTANGLE', 3.4); area((0, -7, -6), t, 8, 150, (0.4, 0.62, 1.0), 'RECTANGLE', 2.6); area((0, 5, 4.5), t, 7, 620, (1.0, 0.6, 0.25), 'RECTANGLE', 1.2)
        camera((0, -14, 0), (0, 0, 0), ortho=W); s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; s.render.filepath = f'{OUT}/{n}.exr'; bpy.ops.render.render(write_still=True); print('PROP', n, round(time.time() - t0, 1), flush=True)
