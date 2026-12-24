"""Башни боя: вид сверху, оружие смотрит вправо. 1 единица сцены = 40 пикселей мира (радиус основания). what: head | base | icon."""
import sys, os; sys.path.insert(0, '/tmp/bl')
from hero import *; from titan2 import whip
from germ import blob
from mathutils import Matrix, Vector
OUT = '/tmp/bl/tw'
def E(name, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e); e.parent = parent; return e
class Kit:
    """Общие материалы одной башни."""
    def __init__(s, lv):
        s.lv = lv; s.gold = metal('gold', (1.0, 0.57, 0.17), 0.2); s.steel = metal('steel', (0.62, 0.68, 0.80), 0.22); s.dark = mat('gun', Base_Color=(0.085, 0.110, 0.190), Metallic=0.75, Roughness=0.38, Coat_Weight=0.5, Coat_Roughness=0.1)[0]; s.white = enamel('white', (0.88, 0.90, 0.95), 0.14); s.trim = s.steel if lv <= 1 else s.gold
def ring(p, x, r, w, m, h=0.05, det=96):
    o = add(lathe([(x - w, r * 0.96), (x - w, r + h * 0.6), (x - w * 0.6, r + h), (x + w * 0.6, r + h), (x + w, r + h * 0.6), (x + w, r * 0.96)], det), 'ring', m); o.parent = p; return o
def rod_(p, a, b, r, m, seg=24):
    a, b = Vector(a), Vector(b); d = b - a; o = add(lathe(capsule_profile(max(1e-3, d.length / 2), r, 10), seg), 'rod', m, loc=(a + b) / 2); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('X', 'Z'); o.parent = p; return o
def tube(p, prof, m, det=96): o = add(lathe(prof, det), 'tube', m); o.parent = p; return o
def glass(name, color, glow=(0.05, 0.28, 1.0), k=0.5, ior=1.25):
    m, nt, b = mat(name, Base_Color=color, Roughness=0.03, Transmission_Weight=0.95, IOR=ior, Coat_Weight=0.8, Coat_Roughness=0.03); N, L = nt.nodes, nt.links; lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.3; pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2; L.new(lw.outputs['Facing'], pw.inputs[0]); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = k; L.new(pw.outputs[0], mu.inputs[0]); b.inputs['Emission Color'].default_value = (*glow, 1); L.new(mu.outputs[0], b.inputs['Emission Strength']); return m
def liquid(name, color, k=0.8):
    """Светящаяся жидкость: ярче к середине, темнее и гуще к краю, чтобы читался объём."""
    m, nt, b = mat(name, Base_Color=tuple(c ** 1.3 * 0.22 for c in color), Roughness=0.16, Coat_Weight=0.8, Coat_Roughness=0.05); N, L = nt.nodes, nt.links; lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.5; r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    hot = tuple(min(1.0, c * 0.72 + h * 0.28) for c, h in zip(color, (1.0, 0.88, 0.62))); e[0].position = 0.0; e[0].color = (*hot, 1); e[1].position = 0.62; e[1].color = (*(c * 0.05 for c in color), 1); x = e.new(0.16); x.color = (*(c ** 1.2 for c in color), 1); y = e.new(0.34); y.color = (*(c ** 1.5 * 0.34 for c in color), 1); L.new(lw.outputs['Facing'], r.inputs[0]); L.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = k * 0.95; return m
def bubbles(p, inside, n, radii, m, box=(-1, 1), seed=2): random.seed(seed); pts = packed(inside, n, radii, box=box, gap=0.02); (balls(pts, 'bub', m, 2) if pts else None); o = bpy.context.scene.collection.objects[-1]; o.parent = p
CRADLE = [True]
def cradle(p, k, x0, x1, r):
    """Станок: две щеки и поперечины держат оружие над основанием. На рисунках для кнопок его нет."""
    if not CRADLE[0]: return
    for sz in (-1, 1): rod_(p, (x0, 0.12, sz * r), (x1, 0.12, sz * r), 0.055, k.dark)
    for x in (x0 + 0.34, x1 - 0.16): rod_(p, (x, 0.20, -r), (x, 0.20, r), 0.05, k.dark)
    for sz in (-1, 1): rod_(p, (x0 + 0.02, 0.10, sz * r), (x0 + 0.12, 0.10, sz * r), 0.075, k.trim); rod_(p, (x1 - 0.12, 0.10, sz * r), (x1 - 0.02, 0.10, sz * r), 0.075, k.trim)
def pill_at(p, k, x, z, scale, seed=3, n=150):
    e = E('cap', p); hero(e, half=1.15, n=n, det=96, seed=seed, core_p=14, radii=(0.12, 0.15, 0.18)); e.location = (x, 0, z); e.scale = (scale,) * 3; e.rotation_euler = (0.5, 0, 0); return e
def pill(p, k):
    lv = k.lv; tip = (40 + 7 * (min(lv, 4) - 1)) / 40
    if lv == 1: pill_at(p, k, tip - 2.15 * 0.40, 0, 0.40); cradle(p, k, -0.52, 0.42, 0.50)
    elif lv == 2:
        for sz in (-1, 1): pill_at(p, k, tip - 2.15 * 0.335, sz * 0.40, 0.335, 3 + sz, 110)
        cradle(p, k, -0.45, 0.62, 0.80)
    elif lv == 3:
        for sz in (-1, 1): pill_at(p, k, tip - 0.32 - 2.15 * 0.28, sz * 0.60, 0.28, 3 + sz, 90)
        pill_at(p, k, tip - 2.15 * 0.42, 0, 0.42); cradle(p, k, -0.50, 0.75, 0.92)
    elif lv == 4:
        for sz in (-1, 1): pill_at(p, k, tip - 0.30 - 2.15 * 0.33, sz * 0.62, 0.33, 3 + sz, 110)
        pill_at(p, k, tip - 2.15 * 0.48, 0, 0.48); cradle(p, k, -0.55, 0.9, 1.0)
    else:
        for sz in (-1, 1): pill_at(p, k, tip - 0.74 - 2.15 * 0.23, sz * 0.99, 0.23, 7 + sz, 70); pill_at(p, k, tip - 0.32 - 2.15 * 0.33, sz * 0.60, 0.33, 3 + sz, 110)
        pill_at(p, k, tip - 2.15 * 0.50, 0, 0.50); cradle(p, k, -0.62, 0.62, 1.22)
def syrup(p, k):
    lv = k.lv; tip = (36 + 8 * (min(lv, 4) - 1)) / 40; R = 0.46 + 0.045 * (lv - 1); amber = (1.0, 0.36, 0.03); L0 = -0.72 - 0.05 * lv
    g = glass('ag', (1.0, 0.55, 0.20), (1.0, 0.30, 0.03), 0.22); body = [(L0, 1e-4), (L0, R * 0.80), (L0 + 0.07, R * 0.97), (L0 + 0.14, R), (0.18, R), (0.34, R * 0.88), (0.46, R * 0.52), (0.52, R * 0.40), (tip - 0.16, R * 0.40)]
    tube(p, body, g); tube(p, [(x + 0.02, max(1e-4, r * 0.86)) for x, r in body[1:]] + [(tip - 0.18, 1e-4)], liquid('al', amber, 0.75)); bubbles(p, lambda q, r: L0 + 0.1 + r < q.x < 0.2 - r and math.hypot(q.y, q.z) < R * 0.97 and math.hypot(q.y, q.z) > R * 0.6, 26, [0.035, 0.055], liquid('ab', (1.0, 0.75, 0.35), 1.6), (L0, 0.3))
    tube(p, [(-0.44, R * 1.005), (-0.44, R * 1.03), (0.0, R * 1.03), (0.0, R * 1.005)], enamel('label', (0.90, 0.86, 0.76), 0.35)); ring(p, -0.46, R, 0.03, k.trim); ring(p, 0.02, R, 0.03, k.trim)
    for a in ((0, 0.13), (1, 0.13)):
        o = add(lathe(capsule_profile(0.09, 0.035, 6), 16), 'x', mat(f'red{a[0]}', Base_Color=(0.75, 0.05, 0.04), Roughness=0.4)[0], loc=(-0.22, -R * 1.02, 0), rot=(0, a[0] * math.pi / 2, 0)); o.parent = p
    tube(p, [(tip - 0.26, R * 0.44), (tip - 0.24, R * 0.56), (tip - 0.05, R * 0.50), (tip, R * 0.36), (tip, R * 0.20)], k.gold)
    for i in range(min(3, lv - 1)):
        for sz in (-1, 1): z = sz * (R + 0.15 + 0.0 * i); x = 0.18 - i * 0.40; rod_(p, (x - 0.16, 0.05, z), (x + 0.12, 0.05, z), 0.085, liquid(f'sv{i}{sz}', amber, 0.9)); ring_o = rod_(p, (x + 0.12, 0.05, z), (x + 0.20, 0.05, z), 0.095, k.gold)
    cradle(p, k, L0 + 0.12, 0.36, R + 0.06)
def fizz(p, k):
    lv = k.lv; tip = (34 + 6 * (min(lv, 4) - 1)) / 40; R = 0.60 + 0.04 * (lv - 1); mag = (1.0, 0.06, 0.38)
    s = add(uv_sphere(64, 48, R), 'bowl', glass('fg', (1.0, 0.66, 0.82), mag, 0.35)); s.parent = p; s.location = (-0.12, 0, 0); q = add(uv_sphere(64, 48, R * 0.84), 'fl', liquid('fl', mag, 0.42)); q.parent = p; q.location = (-0.12, 0.05, 0)
    bubbles(p, lambda v, r: (v - Vector((-0.12, 0, 0))).length < R * 0.97 - r * 0.3 and (v - Vector((-0.12, 0, 0))).length > R * 0.80 and v.y < 0.1, 60 + lv * 10, [0.035, 0.06, 0.09], liquid('fb', (1.0, 0.62, 0.80), 1.1), (-1, 0.8))
    tab = add(lathe([(-0.07, 1e-4), (-0.07, 0.24), (-0.04, 0.28), (0.04, 0.28), (0.07, 0.24), (0.07, 1e-4)], 64), 'tab', mat('tb', Base_Color=(0.95, 0.92, 0.90), Roughness=0.5, Emission_Color=(1.0, 0.86, 0.90), Emission_Strength=0.55)[0], loc=(-0.12, -R * 0.70, 0), rot=(0, 0, math.pi / 2)); tab.parent = p
    B = 0.30 + 0.03 * lv; tube(p, [(R * 0.62 - 0.12, B * 0.95), (tip - 0.20, B * 0.95), (tip - 0.18, B * 1.16), (tip - 0.02, B * 1.16), (tip, B * 1.05), (tip, B * 0.72), (tip - 0.16, B * 0.70)], k.dark); ring(p, tip - 0.10, B * 1.14, 0.05, k.gold, 0.04); ring(p, R * 0.80 - 0.12, B, 0.05, k.trim, 0.05); mz = add(uv_sphere(32, 24, B * 0.66), 'mz', liquid('mz', mag, 1.6)); mz.parent = p; mz.location = (tip - 0.18, 0, 0); mz.scale = (0.4, 1, 1)
    o = add(lathe([(-0.05, R * 1.01), (-0.05, R * 1.10), (0.05, R * 1.10), (0.05, R * 1.01)], 96), 'eq', k.trim, loc=(-0.12, 0, 0), rot=(0, 0, math.pi / 2)); o.parent = p
    for i in range(lv - 1): a = math.pi + (i - (lv - 2) / 2) * 0.62; c = Vector((-0.12 + math.cos(a) * (R + 0.16), 0, math.sin(a) * (R + 0.16))); b = add(uv_sphere(32, 24, 0.12), 'sat', liquid(f'st{i}', mag, 1.0)); b.parent = p; b.location = c; h = add(lathe([(-0.02, 0.12), (-0.02, 0.15), (0.02, 0.15), (0.02, 0.12)], 48), 'sr', k.gold, loc=c, rot=(0, 0, math.pi / 2)); h.parent = p
def syringe(p, k):
    lv = k.lv; tip = (56 + 9 * (min(lv, 4) - 1)) / 40; R = 0.27 + 0.03 * (lv - 1); teal = (0.03, 0.85, 0.80); x0, x1 = -0.72, 0.58 + 0.10 * min(lv, 4)
    tube(p, [(x0, 1e-4), (x0, R), (x1 - 0.12, R), (x1, R * 0.42), (x1 + 0.05, R * 0.30), (x1 + 0.05, 1e-4)], glass('sg', (0.80, 1.0, 1.0), teal, 0.3)); tube(p, [(x0 + 0.34, 1e-4), (x0 + 0.34, R * 0.84), (x1 - 0.13, R * 0.84), (x1 - 0.02, R * 0.34), (x1 - 0.02, 1e-4)], liquid('sl', teal, 0.8)); tube(p, [(x0 + 0.20, 1e-4), (x0 + 0.20, R * 0.90), (x0 + 0.33, R * 0.90), (x0 + 0.33, 1e-4)], mat('rub', Base_Color=(0.02, 0.025, 0.04), Roughness=0.5)[0])
    for i in range(7): x = x0 + 0.46 + i * (x1 - x0 - 0.68) / 6; ring(p, x, R * 0.985, 0.010, mat(f'mk{i}', Base_Color=(0.9, 0.95, 1.0), Roughness=0.4, Emission_Color=(0.6, 0.9, 1.0), Emission_Strength=0.25)[0], 0.012, 64)
    rod_(p, (x0 - 0.36, 0, 0), (x0 + 0.22, 0, 0), 0.075, k.steel); tube(p, [(x0 - 0.42, 1e-4), (x0 - 0.42, 0.25), (x0 - 0.34, 0.25), (x0 - 0.34, 1e-4)], k.trim); ring(p, x0 + 0.02, R, 0.05, k.trim, 0.10); tube(p, [(x1 + 0.0, R * 0.44), (x1 + 0.02, R * 0.56), (x1 + 0.16, R * 0.46), (x1 + 0.18, 0.05), (tip, 0.022), (tip + 0.06, 0.004)], k.steel); ring(p, x1 + 0.08, R * 0.5, 0.04, k.gold, 0.03)
    for i in range(min(2, lv - 1)):
        for sz in (-1, 1): z = sz * (R + 0.13 + i * 0.17); rod_(p, (x0 + 0.1 + i * 0.12, 0.04, z), (x1 - 0.16 - i * 0.22, 0.04, z), 0.062, liquid(f'st{i}{sz}', teal, 1.0)); rod_(p, (x1 - 0.18 - i * 0.22, 0.04, z), (x1 + 0.02 - i * 0.22, 0.04, z), 0.045, k.gold)
    if lv >= 4: ring(p, 0.02, R, 0.07, k.gold, 0.06)
    cradle(p, k, -0.46, 0.34, R + 0.08 + 0.17 * min(2, lv - 1))
def ampule(p, k):
    lv = k.lv; tip = (54 + 8 * (min(lv, 4) - 1)) / 40; R = 0.36 + 0.03 * (lv - 1); org = (1.0, 0.20, 0.02); x0 = -0.80
    prof = [(x0, 1e-4), (x0 + 0.01, R * 0.55), (x0 + 0.08, R * 0.90), (x0 + 0.18, R), (0.22, R), (0.34, R * 0.80), (0.42, R * 0.40), (0.50, R * 0.34), (0.60, R * 0.46), (0.70, R * 0.50), (tip - 0.22, R * 0.30), (tip - 0.04, R * 0.10), (tip, 1e-4)]
    tube(p, prof, glass('og', (1.0, 0.80, 0.66), org, 0.25)); tube(p, [(x + 0.012, max(1e-4, r * 0.84)) for x, r in prof[1:8]] + [(0.48, 1e-4)], liquid('ol', org, 0.85)); ring(p, 0.46, R * 0.38, 0.035, k.gold, 0.05); ring(p, x0 + 0.24, R, 0.05, k.trim); ring(p, 0.12, R, 0.05, k.trim)
    for sz in (-1, 1): rod_(p, (-0.55, 0.06, sz * (R + 0.09)), (tip - 0.42, 0.06, sz * (0.20 + 0.04 * lv)), 0.052, k.dark); rod_(p, (tip - 0.46, 0.06, sz * (0.20 + 0.04 * lv)), (tip - 0.28, 0.06, sz * (0.19 + 0.04 * lv)), 0.062, k.gold)
    for i in range(min(3, lv - 1)): ring(p, -0.36 + i * 0.17, R, 0.035, liquid(f'or{i}', org, 2.2), 0.035)
    cradle(p, k, -0.62, 0.30, R + 0.10)
def antibiotic(p, k):
    lv = k.lv; tip = (44 + 6 * (min(lv, 4) - 1)) / 40; lime = (0.52, 1.0, 0.10); sc = 0.42 + 0.03 * min(lv, 4)
    def cap(x, z, sc, n, sd): e = E('ab', p); hero(e, half=0.80, n=n, det=96, seed=sd, back=(0.86, 0.90, 0.88), glass=(0.78, 1.0, 0.42), bead=((0.30, 0.85, 0.06), (0.85, 1.0, 0.45), (1.0, 0.85, 0.25)), k=(0.7, 1.2, 1.8), core=(0.75, 1.0, 0.30), core_k=18, core_p=10, radii=(0.12, 0.15, 0.18), rings=False); e.location = (x, 0, z); e.scale = (sc,) * 3; e.rotation_euler = (0.4, 0, 0)
    if lv in (1, 2): cap(tip - 1.8 * sc, 0, sc, 120, 4)
    else:
        for sz in (-1, 1): cap(tip - 0.24 - 1.8 * 0.33, sz * 0.52, 0.33, 80, 5 + sz)
        cap(tip - 1.8 * sc, 0, sc, 120, 4)
    red = mat('cr', Base_Color=(0.10, 0.62, 0.12), Roughness=0.35, Emission_Color=(0.2, 1.0, 0.2), Emission_Strength=0.35)[0]; cx = tip - 1.8 * sc - 0.62 * sc
    for a in (0, 1): o = add(lathe(capsule_profile(0.10, 0.045, 6), 16), 'x', red, loc=(cx, -sc * 1.0, 0), rot=(0, a * math.pi / 2, 0)); o.parent = p
    cradle(p, k, -0.55, 0.45, 0.56 if lv < 3 else 0.92)
    if lv == 2 or lv >= 4: ring(p, tip - 1.8 * sc - 0.30 * sc, sc, 0.05, k.gold, 0.06)
def lamp(p, k):
    lv = k.lv; tip = (40 + 6 * (min(lv, 4) - 1)) / 40; yel = (1.0, 0.72, 0.16); R = 0.52 + 0.04 * lv
    tube(p, [(-0.62, 1e-4), (-0.62, 0.30), (-0.30, 0.34), (-0.05, 0.36), (tip - 0.28, R), (tip - 0.06, R * 1.06), (tip - 0.04, R * 0.98), (tip - 0.26, R * 0.90), (-0.02, 0.26)], k.gold if lv > 1 else k.steel); le = add(uv_sphere(48, 32, R * 0.93), 'lens', liquid('ln', yel, 3.2)); le.parent = p; le.location = (tip - 0.20, 0, 0); le.scale = (0.34, 1, 1); ring(p, tip - 0.10, R * 1.04, 0.06, k.trim, 0.05)
    for i in range(3): ring(p, -0.52 + i * 0.14, 0.31 + i * 0.01, 0.035, k.dark, 0.06)
    for i in range(min(3, lv - 1)):
        for sz in (-1, 1): a = 0.35 + i * 0.30; rod_(p, (0.02 - i * 0.12, 0.03, sz * (0.42 + i * 0.05)), (0.02 - i * 0.12 + 0.30, 0.03, sz * (0.62 + i * 0.16)), 0.05, liquid(f'll{i}{sz}', yel, 1.6))
    cradle(p, k, -0.55, 0.20, 0.50)
def vitamin(p, k):
    lv = k.lv; R = 0.74 + 0.035 * lv; org = (1.0, 0.36, 0.02); e = E('v', p); e.rotation_euler = (0, 0, -math.pi / 2)
    add(lathe([(-0.16, 1e-4), (-0.16, R * 0.92), (-0.10, R), (0.10, R), (0.16, R * 0.92), (0.16, 1e-4)], 128), 'peel', enamel('pl', (0.72, 0.12, 0.004), 0.3)).parent = e
    add(lathe([(0.10, 1e-4), (0.10, R * 0.90), (0.175, R * 0.88), (0.175, 1e-4)], 128), 'pith', mat('pith', Base_Color=(1.0, 0.74, 0.36), Roughness=0.6, Emission_Color=(1.0, 0.62, 0.22), Emission_Strength=0.16)[0]).parent = e
    n = 8; juice = mat('jc', Base_Color=(0.80, 0.20, 0.004), Roughness=0.55, Emission_Color=(1.0, 0.30, 0.012), Emission_Strength=0.62, Specular_IOR_Level=0.15)[0]
    for i in range(n):
        am = 2 * math.pi * (i + 0.5) / n; ha = math.pi / n; ins = 0.035; ro = R * 0.83; cu = bpy.data.curves.new('sg', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.03; cu.bevel_depth = 0.035; cu.bevel_resolution = 5; sp = cu.splines.new('POLY'); r0 = 0.22
        pts = [(r0 + ins, -(r0 * math.sin(ha) - ins) * 0.6)] + [(math.cos(t) * (ro - ins), math.sin(t) * (ro - ins)) for t in [(-ha + (ins + 0.035) / ro) + j * 2 * (ha - (ins + 0.035) / ro) / 10 for j in range(11)]] + [(r0 + ins, (r0 * math.sin(ha) - ins) * 0.6)]
        sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for q, (u, v) in zip(sp.points, pts): q.co = (u, v, 0, 1)
        o = bpy.data.objects.new('sg', cu); bpy.context.scene.collection.objects.link(o); o.data.materials.append(juice); o.parent = e; o.matrix_local = Matrix.Translation((0.20, 0, 0)) @ Matrix(((0, 0, 1, 0), (math.cos(am), -math.sin(am), 0, 0), (math.sin(am), math.cos(am), 0, 0), (0, 0, 0, 1)))
    co = add(uv_sphere(48, 32, 0.12), 'c', liquid('vc', (1.0, 0.80, 0.35), 2.4)); co.parent = e; co.location = (0.20, 0, 0); ring(e, 0.0, R, 0.05, k.trim, 0.05)
    for i in range(lv): a = 2 * math.pi * i / max(lv, 1) + math.pi / 2; b = add(uv_sphere(24, 16, 0.075), 'g', liquid(f'vg{i}', (1.0, 0.75, 0.25), 2.2)); b.parent = e; b.location = (0.10, math.cos(a) * (R + 0.02), math.sin(a) * (R + 0.02))
def frost(p, k):
    lv = k.lv; ice = (0.36, 0.80, 1.0); R = 0.80 + 0.05 * lv; g = glass('ig', (0.72, 0.93, 1.0), (0.15, 0.62, 1.0), 1.0, 1.31); st = []
    for i in range(6):
        a = math.pi * i / 3; d = Vector((math.cos(a), 0, math.sin(a))); s = Vector((-math.sin(a), 0, math.cos(a))); rod_(p, d * 0.16, d * R, 0.085, g, 6)
        for q, l in ((0.46, 0.26), (0.70, 0.18)) if lv > 1 else ((0.58, 0.24),):
            for sg in (-1, 1): rod_(p, d * R * q, d * (R * q + l * 0.62) + s * sg * l * 0.86, 0.056, g, 6)
        if lv >= 3: b = add(uv_sphere(24, 16, 0.075), 'gd', liquid(f'fd{i}', ice, 2.4)); b.parent = p; b.location = d * (R + 0.03)
    c = add(ico(1, 0.30), 'core', liquid('fc', ice, 1.7), smooth=False); c.parent = p
    if lv >= 4: o = add(lathe([(-0.03, R * 0.60), (-0.03, R * 0.66), (0.03, R * 0.66), (0.03, R * 0.60)], 96), 'fr', k.gold, rot=(0, 0, math.pi / 2)); o.parent = p
def patch(p, k):
    lv = k.lv; skinc = enamel('sk', (0.86, 0.55, 0.36), 0.5); pad = mat('pad', Base_Color=(0.93, 0.93, 0.95), Roughness=0.7)[0]; L0 = 0.62 + 0.04 * lv
    def strip(a, y):
        me = lathe(capsule_profile(L0, 0.30, 16), 48); o = add(me, 'st', skinc, loc=(0, y, 0), rot=(0, a, 0)); o.scale = (1, 0.34, 1); o.parent = p; d = Vector((math.cos(a), 0, -math.sin(a))); n = Vector((-d.z, 0, d.x)); st = [((d * (sx * (0.42 + 0.16 * i)) + n * (j * 0.12) + Vector((0, y - 0.105, 0))), 0.022) for sx in (-1, 1) for i in range(3) for j in (-1, 0, 1)]; balls(st, 'h', mat('hole', Base_Color=(0.35, 0.16, 0.09), Roughness=0.8)[0], 1).parent = p
    strip(math.pi / 4, 0.05)
    if lv > 1: strip(-math.pi / 4, -0.02)
    o = add(uv_sphere(48, 32, 0.27), 'pd', pad, loc=(0, -0.10 - 0.04 * (lv > 1), 0)); o.scale = (1, 0.35, 1); o.parent = p; red = liquid('rc', (1.0, 0.10, 0.06), 0.9)
    for a in (0, 1): q = add(lathe(capsule_profile(0.095, 0.042, 6), 16), 'x', red, loc=(0, -0.21 - 0.04 * (lv > 1), 0), rot=(0, a * math.pi / 2, 0)); q.parent = p
    if lv >= 3:
        for i in range(4): a = math.pi / 2 * i; b = add(uv_sphere(24, 16, 0.07 + 0.01 * lv), 'g', liquid(f'pg{i}', (1.0, 0.55, 0.25), 1.6)); b.parent = p; b.location = (math.cos(a) * 0.62, -0.05, math.sin(a) * 0.62)
def emblem_y(p, m, x, y, s=1.0):
    """Знак антитела: Y из трёх палочек."""
    for a, b in (((0, 0, 0), (-0.13, 0, 0)), ((0, 0, 0), (0.10, 0, 0.10)), ((0, 0, 0), (0.10, 0, -0.10))): rod_(p, (x + a[0] * s, y, a[2] * s), (x + b[0] * s, y, b[2] * s), 0.030 * s, m, 12)
def serum(p, k):
    lv = k.lv; tip = (40 + 4 * (min(lv, 4) - 1)) / 40; R = 0.44 + 0.035 * (lv - 1); vio = (0.46, 0.16, 1.0); x0 = -0.74
    tube(p, [(x0, 1e-4), (x0, R * 0.86), (x0 + 0.06, R), (0.24, R), (0.36, R * 0.86), (0.44, R * 0.50), (tip - 0.34, R * 0.46)], glass('eg', (0.90, 0.84, 1.0), vio, 0.3)); tube(p, [(x0 + 0.03, 1e-4), (x0 + 0.03, R * 0.80), (0.22, R * 0.86), (0.32, R * 0.74), (0.40, R * 0.42), (0.40, 1e-4)], liquid('el', vio, 0.85))
    tube(p, [(-0.40, R * 1.005), (-0.40, R * 1.03), (0.04, R * 1.03), (0.04, R * 1.005)], enamel('label', (0.90, 0.88, 0.95), 0.35)); emblem_y(p, liquid('ey', (0.55, 0.25, 1.0), 1.0), -0.19, -R * 1.05, 1.35); ring(p, -0.42, R, 0.03, k.trim); ring(p, 0.06, R, 0.03, k.trim)
    tube(p, [(tip - 0.36, R * 0.50), (tip - 0.34, R * 0.68), (tip - 0.08, R * 0.68), (tip - 0.04, R * 0.60), (tip, R * 0.40), (tip, R * 0.22)], k.gold); mz = add(uv_sphere(24, 16, R * 0.26), 'mz', liquid('mz', vio, 1.8)); mz.parent = p; mz.location = (tip - 0.02, 0, 0); mz.scale = (0.5, 1, 1)
    for i in range(min(3, lv - 1)):
        for sz in (-1, 1): z = sz * (R + 0.14); x = 0.10 - i * 0.34; o = E('y', p); emblem_y(o, liquid(f'yy{i}{sz}', vio, 1.4), 0, 0, 1.5); o.location = (x, 0.02, z)
    cradle(p, k, x0 + 0.12, 0.34, R + 0.06)
def spray(p, k):
    lv = k.lv; tip = (44 + 4 * (min(lv, 4) - 1)) / 40; R = 0.40 + 0.035 * (lv - 1); grn = (0.30, 1.0, 0.22); x0 = -0.86; can = mat('can', Base_Color=(0.02, 0.30, 0.16), Metallic=0.5, Roughness=0.28, Coat_Weight=1.0, Coat_Roughness=0.08)[0]
    tube(p, [(x0, 1e-4), (x0 + 0.02, R * 0.90), (x0 + 0.08, R), (0.10, R), (0.24, R * 0.80), (0.32, R * 0.52), (0.36, R * 0.50)], can); tube(p, [(-0.56, R * 1.004), (-0.56, R * 1.02), (-0.18, R * 1.02), (-0.18, R * 1.004)], liquid('gb', grn, 0.55)); ring(p, -0.58, R, 0.03, k.trim); ring(p, -0.16, R, 0.03, k.trim); ring(p, x0 + 0.06, R * 0.98, 0.05, k.trim, 0.04)
    tube(p, [(0.34, R * 0.54), (0.36, R * 0.66), (0.54, R * 0.62), (0.58, R * 0.40), (tip - 0.22, R * 0.36), (tip - 0.02, R * 0.86), (tip, R * 0.84), (tip - 0.16, R * 0.30), (tip - 0.16, 1e-4)], enamel('nz', (0.90, 0.93, 0.95), 0.2)); mz = add(uv_sphere(24, 16, R * 0.42), 'mz', liquid('mz', grn, 1.7)); mz.parent = p; mz.location = (tip - 0.14, 0, 0); mz.scale = (0.35, 1, 1)
    for i in range(min(2, lv - 1)):
        for sz in (-1, 1): z = sz * (R + 0.13 + i * 0.18); rod_(p, (-0.62 + i * 0.16, 0.05, z), (0.12 - i * 0.12, 0.05, z), 0.080, liquid(f'gs{i}{sz}', grn, 0.9)); rod_(p, (0.14 - i * 0.12, 0.05, z), (0.24 - i * 0.12, 0.05, z), 0.06, k.gold)
    if lv >= 4: ring(p, 0.02, R, 0.05, k.gold, 0.06)
    cradle(p, k, x0 + 0.16, 0.20, R + 0.08 + 0.18 * min(2, lv - 1))
def dish(p, k, R, liq):
    """Круглая чаша, вид сверху: стеклянная стенка и светящееся дно."""
    e = E('d', p); e.rotation_euler = (0, 0, -math.pi / 2); add(lathe([(-0.10, 1e-4), (-0.10, R * 0.98), (0.0, R * 0.98), (0.0, 1e-4)], 128), 'bot', liq).parent = e; add(lathe([(-0.10, R), (0.16, R), (0.19, R * 0.985), (0.19, R * 0.94), (0.16, R * 0.925), (0.0, R * 0.925)], 128), 'wall', glass('dg', (0.95, 0.97, 1.0), (0.3, 0.5, 1.0), 0.5)).parent = e; ring(e, 0.17, R * 0.985, 0.035, k.trim, 0.03, 128); return e
def probiotic(p, k):
    lv = k.lv; R = 0.72 + 0.035 * lv; e = dish(p, k, R, mat('pd', Base_Color=(0.040, 0.010, 0.050), Roughness=0.5, Emission_Color=(0.8, 0.06, 0.40), Emission_Strength=0.035, Specular_IOR_Level=0.2)[0]); random.seed(5); placed = []; cols = [(1.0, 0.16, 0.50), (0.26, 1.0, 0.24), (1.0, 0.72, 0.25), (1.0, 0.16, 0.50)]
    for tr in range(900):
        if len(placed) >= 11 + lv * 2: break
        a = random.uniform(0, 2 * math.pi); d = math.sqrt(random.uniform(0.05, 1)) * (R - 0.20); an = random.uniform(0, math.pi); c = Vector((math.cos(a) * d, 0, math.sin(a) * d)); ends = [c + Vector((math.cos(an), 0, math.sin(an))) * q for q in (-0.11, 0, 0.11)]
        if c.length < 0.27 or any((u - v).length < 0.175 for q in placed for u in q for v in ends): continue
        placed.append(ends); rod_(p, ends[0] + Vector((0, -0.10, 0)), ends[2] + Vector((0, -0.10, 0)), 0.070, liquid(f'pb{len(placed)}', cols[len(placed) % 4], 0.95), 20)
    c = add(lathe([(-0.05, 1e-4), (-0.05, 0.19), (-0.02, 0.215), (0.02, 0.215), (0.05, 0.19), (0.05, 0.15), (0.03, 0.14), (0.03, 1e-4)], 64), 'coin', k.gold, loc=(0, -0.16, 0), rot=(0, 0, -math.pi / 2)); c.parent = p
def drip(p, k):
    lv = k.lv; tip = (34 + 3 * (min(lv, 4) - 1)) / 40; blu = (0.10, 0.42, 1.0); L0 = 0.44 + 0.03 * lv; W = 0.46 + 0.035 * lv; cx = -0.26
    def pad(sx, sy, sz, m, n=3.2):
        me = uv_sphere(96, 64, 1.0)
        for v in me.vertices: q = (abs(v.co.x) ** n + abs(v.co.z) ** n + abs(v.co.y) ** 2) ** (-1 / n) if (abs(v.co.x) + abs(v.co.z)) > 1e-6 else 1; v.co = Vector((v.co.x * q * sx, v.co.y * sy, v.co.z * q * sz))
        o = add(me, 'pad', m); o.parent = p; o.location = (cx, 0, 0); return o
    pad(L0, 0.30, W, glass('bg', (0.86, 0.93, 1.0), blu, 0.55)); pad(L0 * 0.86, 0.22, W * 0.84, liquid('bl', blu, 0.8)); bubbles(p, lambda q, r: abs(q.x - cx) < L0 * 0.7 and abs(q.z) < W * 0.68 and -0.30 < q.y < -0.20, 16, [0.03, 0.045], liquid('bb', (0.65, 0.88, 1.0), 1.3))
    for i in range(4): rod_(p, (cx - L0 * 0.45 + i * L0 * 0.28, -0.285, W * 0.44), (cx - L0 * 0.45 + i * L0 * 0.28, -0.285, W * (0.66 if i % 2 else 0.74)), 0.014, enamel('mk', (0.95, 0.97, 1.0), 0.4), 8)
    for sz in (-1, 1): rod_(p, (cx - L0 * 0.96, 0.02, sz * W * 0.62), (cx + L0 * 0.96, 0.02, sz * W * 0.62 * 1.0), 0.03, k.trim) if lv > 1 else None
    tube(p, [(cx + L0 * 0.92, 0.10), (cx + L0 * 0.94, 0.17), (tip - 0.22, 0.17), (tip - 0.18, 0.12), (tip - 0.02, 0.10), (tip, 0.05)], k.gold if lv > 1 else k.steel); mz = add(uv_sphere(24, 16, 0.085), 'mz', liquid('mz', (0.3, 0.66, 1.0), 2.0)); mz.parent = p; mz.location = (tip + 0.02, 0, 0); mz.scale = (1.3, 1, 1)
    for i in range(min(3, lv - 1)):
        for sz in (-1, 1): b = add(uv_sphere(24, 16, 0.075), 'dr', liquid(f'dd{i}{sz}', blu, 1.5)); b.parent = p; b.location = (0.10 - i * 0.30, 0.02, sz * (W + 0.14)); b.scale = (1.5, 1, 1)
def vaccine(p, k):
    lv = k.lv; tl = (0.03, 0.90, 0.68); R = 0.66 + 0.035 * lv; e = E('x', p); e.rotation_euler = (0, 0, -math.pi / 2); hexa = add(lathe([(-0.12, 1e-4), (-0.12, R * 0.94), (-0.04, R), (0.06, R), (0.15, R * 0.86), (0.17, R * 0.78), (0.17, 1e-4)], 6), 'hex', mat('hx', Base_Color=(0.004, 0.17, 0.13), Roughness=0.55, Emission_Color=tl, Emission_Strength=0.10, Specular_IOR_Level=0.15)[0], smooth=False); hexa.parent = e; hexa.rotation_euler = (math.pi / 6, 0, 0); fr = add(lathe([(-0.10, R * 1.01), (-0.02, R * 1.10), (0.08, R * 1.10), (0.12, R * 1.00), (0.08, R * 0.985)], 6), 'fr', k.trim, smooth=False); fr.parent = e; fr.rotation_euler = (math.pi / 6, 0, 0)
    w = mat('wc', Base_Color=(0.95, 1.0, 0.98), Roughness=0.3, Emission_Color=(0.75, 1.0, 0.92), Emission_Strength=0.75)[0]
    for a in (0, 1): o = add(lathe(capsule_profile(0.20, 0.105, 10), 32), 'c', w, loc=(0, -0.21, 0), rot=(0, a * math.pi / 2, 0)); o.parent = p
    for i in range(6 if lv >= 4 else 3 if lv >= 2 else 0): n = 6 if lv >= 4 else 3; a = 2 * math.pi * i / n + math.pi / 2; b = add(uv_sphere(24, 16, 0.075 + 0.005 * lv), 'g', liquid(f'vg{i}', tl, 1.9)); b.parent = p; b.location = (math.cos(a) * R * 1.07, -0.08, math.sin(a) * R * 1.07)
def sorbent(p, k):
    lv = k.lv; vi = (0.42, 0.30, 1.0); R = 0.42 + 0.03 * lv; coal = mat('coal', Base_Color=(0.010, 0.010, 0.014), Roughness=0.75, Coat_Weight=0.35, Coat_Roughness=0.35)[0]; add(blob(5, 0.10, 2.2, 5), 'c', coal).parent = p; bpy.context.scene.collection.objects[-1].scale = (R, R, R); random.seed(3)
    for i in range(3): r0 = R + 0.12 + i * 0.085; o = add(lathe([(math.cos(t) * 0.024, r0 + math.sin(t) * (0.034 - i * 0.006)) for t in [2 * math.pi * j / 12 for j in range(13)]], 128), 'ac', liquid(f'ac{i}', [(1.0, 0.72, 0.42), (0.80, 0.42, 1.0), vi][i], [2.6, 1.5, 0.9][i]), rot=(0, 0, -math.pi / 2)); o.parent = p; o.location = (0, 0.02 * i, 0)
    for i in range(12 + 5 * lv): a = random.uniform(0, 2 * math.pi); d = random.uniform(R + 0.18, 0.92); b = add(ico(2, random.uniform(0.022, 0.05)), 'gr', coal if i % 3 else liquid(f'gl{i}', vi, 1.6), loc=(math.cos(a) * d, random.uniform(-0.12, 0.05), math.sin(a) * d)); b.parent = p
    if lv >= 3: o = add(lathe([(-0.03, 0.92), (-0.03, 0.97), (0.03, 0.97), (0.03, 0.92)], 128), 'or', k.gold, rot=(0, 0, math.pi / 2)); o.parent = p
HEADS = dict(serum=serum, spray=spray, probiotic=probiotic, drip=drip, vaccine=vaccine, sorbent=sorbent, pill=pill, syrup=syrup, fizz=fizz, syringe=syringe, ampule=ampule, antibiotic=antibiotic, lamp=lamp, vitamin=vitamin, frost=frost, patch=patch)
def overhead(k=1.0):
    """Свет без выбранной стороны: рисунок поворачивается вместе с оружием, и блики не должны «ехать»."""
    t = (0, 0, 0); area((0, -6, 0.9), t, 2.6, 210 * k, (0.95, 0.97, 1.0)); area((0, -4.5, -1.6), t, 2.2, 34 * k, (0.5, 0.68, 1.0))
    for i in range(6): a = math.pi / 3 * i + 0.26; area((math.cos(a) * 4.2, 1.4, math.sin(a) * 4.2), t, 1.5, 85 * k, (1.0, 0.74, 0.46) if i % 2 else (0.52, 0.70, 1.0))
def base(p, lv):
    """Основание: тёмный металл, обод по уровню, камни по числу уровня; свет — сверху слева, основание не поворачивается."""
    k = Kit(lv); e = E('b', p); e.rotation_euler = (0, 0, -math.pi / 2); R = 1.0; rimm = {1: k.steel, 2: k.steel, 3: k.gold, 4: k.gold, 5: k.gold}[lv]
    add(lathe([(-0.30, 1e-4), (-0.30, R * 0.98), (-0.12, R * 1.04), (0.0, R * 1.04), (0.06, R * 0.99), (0.06, R * 0.90), (0.0, R * 0.86), (-0.02, R * 0.60), (0.03, R * 0.56), (0.03, 1e-4)], 160), 'body', k.dark).parent = e
    add(lathe([(0.02, R * 0.905), (0.075, R * 0.925), (0.085, R * 0.955), (0.075, R * 0.985), (0.02, R * 1.0)], 160), 'rim', rimm).parent = e; add(lathe([(0.0, R * 0.555), (0.045, R * 0.565), (0.045, R * 0.585), (0.0, R * 0.60)], 128), 'inner', rimm).parent = e
    for i in range(12): a = 2 * math.pi * i / 12 + 0.26; o = add(uv_sphere(16, 12, 0.032), 'r', rimm, loc=(0.0, math.cos(a) * 0.73, math.sin(a) * 0.73)); o.parent = e
    lugs = {1: 0, 2: 2, 3: 3, 4: 4, 5: 6}[lv]
    for i in range(lugs): a = 2 * math.pi * i / lugs + math.pi / 2 + (math.pi / lugs if lugs % 2 == 0 else 0); d = Vector((0, math.cos(a), math.sin(a))); c = Vector((0, -math.sin(a), math.cos(a))); curves_many([([d * 0.98 - c * 0.20, d * 1.17, d * 0.98 + c * 0.20], [0.07, 0.10, 0.07])], 'lug', rimm, 4, 4).parent = e
    gem = {1: (0.55, 0.80, 1.0), 2: (0.30, 0.72, 1.0), 3: (1.0, 0.72, 0.22), 4: (0.72, 0.34, 1.0), 5: (1.0, 0.95, 0.80)}[lv]
    for i in range(lv): a = -math.pi / 2 + (i - (lv - 1) / 2) * 0.30; o = add(uv_sphere(24, 16, 0.075), 'gem', mat(f'gm{i}', Base_Color=gem, Roughness=0.1, Emission_Color=gem, Emission_Strength=1.9, Coat_Weight=1.0)[0], loc=(0.05, -math.cos(a) * 0.955 * -1, math.sin(a) * 0.955)); o.parent = e
if __name__ == '__main__':
    what, K, S = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); ids = sys.argv[4].split(',') if len(sys.argv) > 4 else list(HEADS); lvs = [int(v) for v in sys.argv[5].split(',')] if len(sys.argv) > 5 else [1, 2, 3, 4, 5]; os.makedirs(OUT, exist_ok=True)
    jobs = [('base', l) for l in lvs] if what == 'base' else [(i, l) for i in ids for l in lvs]
    for i, l in jobs:
        res = {'head': (333, 225), 'base': (250, 250), 'icon': (300, 240)}[what]; s = reset(samples=S, res=tuple(int(v * K) for v in res), transparent=True, bounces=8); world((0.034, 0.046, 0.090), 1); root = E('root'); t = time.time()
        if what == 'base': base(root, l); area((-2.6, -5, 4.2), (0, 0, 0), 2.6, 330, (0.90, 0.95, 1.0)); area((-3.4, 1.8, 0.4), (0, 0, 0), 1.6, 150, (1.0, 0.62, 0.28)); area((3.2, 1.6, -2.4), (0, 0, 0), 1.6, 130, (0.40, 0.60, 1.0)); camera((0, -14, 0), (0, 0, 0), ortho=250 / 2.25 / 40)
        elif what == 'head': HEADS[i](root, Kit(l)); overhead(); cx = (-50 + 74) / 40; camera((cx, -14, 0), (cx, 0, 0), ortho=148 / 40)
        else:
            k = Kit(l); CRADLE[0] = False; HEADS[i](root, k); fl = i in ('vitamin', 'frost', 'patch', 'probiotic', 'vaccine', 'sorbent'); root.rotation_mode = 'XYZ'; root.rotation_euler = (math.radians(-18), math.radians(-24), math.radians(0)) if not fl else (math.radians(-24), 0, math.radians(22)); root.location = (-0.30, 0, -0.10) if not fl else (0, 0, 0); area((-2.6, -5, 4.4), (0, 0, 0), 2.6, 340, (0.92, 0.95, 1.0)); area((3.4, 2.4, 1.2), (0, 0, 0), 1.8, 330, (1.0, 0.60, 0.24)); area((-3.2, 2.2, -1.0), (0, 0, 0), 1.6, 170, (0.38, 0.60, 1.0)); camera((0, -14, 0), (0, 0, 0), ortho=2.9)
        s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'DWAA'; s.render.filepath = f'{OUT}/{what}-{i}-{l}.exr'; bpy.ops.render.render(write_still=True); print('TOWER', what, i, l, round(time.time() - t, 1), 'с', flush=True)
