"""Кнопки меню — пилюли: главная (сапфировое стекло между двумя белыми половинами) и малые (тёмная эмаль в золоте). Надписи ставит игра."""
import sys; sys.path.insert(0, '/tmp/bl')
from hero import *
which = sys.argv[1]; K = float(sys.argv[2]); S = int(sys.argv[3])
def soft(name, color, **kw): return mat(name, Base_Color=color, Roughness=0.42, Coat_Weight=0.85, Coat_Roughness=0.16, **kw)[0]
def pill(half, r=1.0, x0=None, x1=None): return lathe(capsule_profile(half, r, x0=x0, x1=x1, n=32), 160)
if which == 'play':
    s = reset(samples=S, res=(int(1040 * K), int(330 * K)), transparent=True, bounces=8); world((0.01, 0.014, 0.03), 1); H = 2.75; B = 2.2
    gold = metal('gold', (1.0, 0.57, 0.17), 0.18)
    add(pill(H, 1.0, x1=-B), 'l', soft('w', (0.90, 0.92, 0.97))); add(pill(H, 1.0, x0=B), 'r', soft('w2', (0.90, 0.92, 0.97)))
    core = mat('core', Base_Color=(0.006, 0.05, 0.34), Roughness=0.42, Coat_Weight=0.85, Coat_Roughness=0.16, Emission_Color=(0.02, 0.17, 1.0), Emission_Strength=0.55)[0]
    nt = core.node_tree; N, L = nt.nodes, nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sx.inputs[0]); mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1.0; mr.inputs['From Max'].default_value = 0.7; mr.inputs['To Min'].default_value = 1.35; mr.inputs['To Max'].default_value = 0.16; mr.interpolation_type = 'SMOOTHSTEP'; L.new(sx.outputs[2], mr.inputs['Value']); L.new(mr.outputs[0], b.inputs['Emission Strength'])
    add(pill(H, 0.985, x0=-B, x1=B), 'c', core)
    for x in (-B, B):
        add(lathe([(x - 0.10, 0.97), (x - 0.10, 1.045), (x - 0.07, 1.075), (x + 0.07, 1.075), (x + 0.10, 1.045), (x + 0.10, 0.97)], 160), 'band', gold)
    W = 8.1
elif which == 'small':
    s = reset(samples=S, res=(int(900 * K), int(260 * K)), transparent=True, bounces=6); world((0.01, 0.014, 0.03), 1); H = 2.9
    gold = metal('gold', (1.0, 0.57, 0.17), 0.18)
    add(pill(H, 1.0), 'c', mat('navy', Base_Color=(0.006, 0.018, 0.075), Roughness=0.42, Coat_Weight=0.85, Coat_Roughness=0.16, Emission_Color=(0.02, 0.10, 0.6), Emission_Strength=0.06)[0])
    # золотой обод по контуру, видимому игроку
    pts = [(-H + math.cos(a) * 1.0, 0, math.sin(a) * 1.0) for a in [math.pi / 2 + math.pi * i / 40 for i in range(41)]] + [(H + math.cos(a) * 1.0, 0, math.sin(a) * 1.0) for a in [-math.pi / 2 + math.pi * i / 40 for i in range(41)]]
    rimg = mat('rimg', Base_Color=(1.0, 0.57, 0.17), Metallic=1.0, Roughness=0.25, Emission_Color=(1.0, 0.45, 0.10), Emission_Strength=0.42)[0]; curve_tube([(x, -0.12, z) for x, y, z in pts], [1] * len(pts), 'rim', rimg, 2, 0.05, True)
    W = 8.4
t = Vector((0, 0, 0))
area((0, -4.6, 7), t, 7.5, 980, (0.94, 0.96, 1.0), 'RECTANGLE', 3.4); area((0, -7, -6), t, 8, 150, (0.4, 0.62, 1.0), 'RECTANGLE', 2.6)
area((0, 5, 4.5), t, 7, 620, (1.0, 0.6, 0.25), 'RECTANGLE', 1.2)
camera((0, -14, 0), t, ortho=W); exr(f'/tmp/bl/out/btn-{which}.exr')
