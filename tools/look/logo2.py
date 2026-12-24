"""Объёмный логотип: «ТАБЛЕТКИ» — надутая белая эмаль на сапфире, «БАКТЕРИЙ» — живая ткань с ворсом и горящими прожилками."""
import sys; sys.path.insert(0, '/tmp/bl')
from titan3 import *; from pills import *; from relief import *
lang = sys.argv[1]; K = float(sys.argv[2]); S = int(sys.argv[3])
A, M, B = {'ru': ('ТАБЛЕТКИ', 'ПРОТИВ', 'БАКТЕРИЙ'), 'en': ('PILLS', 'VS', 'BACTERIA')}[lang]
sub = 'cyrillic' if lang == 'ru' else 'latin'; F9 = f'/tmp/fonts/ttf/unbounded-{sub}-900-normal.ttf'
s = reset(samples=S, res=(int(1400 * K), int(560 * K)), transparent=True); world((0.012, 0.016, 0.034), 1)
def base_glow(m, k):
    nt = m.node_tree; N, L = nt.nodes, nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); l = next(l for l in L if l.to_socket == b.inputs['Emission Strength']); src = l.from_socket
    a = N.new('ShaderNodeMath'); a.operation = 'ADD'; a.inputs[1].default_value = k; L.new(src, a.inputs[0]); L.new(a.outputs[0], b.inputs['Emission Strength'])
gold = mat('gold', Base_Color=(1.0, 0.57, 0.17), Metallic=1.0, Roughness=0.22, Emission_Color=(1.0, 0.45, 0.10), Emission_Strength=0.10)[0]; white = enamel('white', (0.92, 0.94, 0.985), 0.12)
sap = mat('sap', Base_Color=(0.003, 0.028, 0.26), Roughness=0.2, Coat_Weight=1.0, Coat_Roughness=0.03, Emission_Color=(0.02, 0.16, 1.0), Emission_Strength=0.16)[0]
C = DARK; flesh = skin('lskin', dict(deep=(0.0015, 0.055, 0.022), body=(0.006, 0.30, 0.085), glow=(0.10, 1.0, 0.28), tip=C['tip'], mid=C['mid']), scale=1.7, vein=1.6, vein_w=0.05, rim=0.0, focus=0.0, bump=0.45, fine=0.22)
base_glow(flesh, 0.13)
dark = mat('dark', Base_Color=(0.0015, 0.014, 0.012), Roughness=0.32, Coat_Weight=0.8, Coat_Roughness=0.12)[0]
rim = mat('rim', Base_Color=(0.004, 0.10, 0.045), Roughness=0.3, Emission_Color=(0.05, 1.0, 0.30), Emission_Strength=0.75)[0]
def put(me, name, m, z, y=0): return add(me, name, m, loc=(0, y, z), smooth=False)
def pill_word(text, width, z):
    m = word(text, F9, 260, 0.035, 90); m = soften(m, 5); u = width / (m.shape[1] - 180)
    put(mesh(bpy, 'w', m, height(m, 34, 34 * u * 0.95), u), 'w', white, z, -0.10)
    g = grow(m, 7); put(mesh(bpy, 'g', g, height(g, 9, 10 * u), u, 0.1), 'g', gold, z, 0.0)
    p = soften(grow(m, 22), 5); put(mesh(bpy, 'p', p, height(p, 14, 14 * u), u, 0.2), 'p', sap, z, 0.12)
def germ_word(text, width, z, hairs=3000):
    m = word(text, F9, 260, 0.035, 90); m = soften(m, 4); u = width / (m.shape[1] - 180); hh, ww = m.shape; r = np.random.default_rng(3)
    wob = cv2.resize(r.random((hh // 26, ww // 26)).astype('f4'), (ww, hh), interpolation=cv2.INTER_CUBIC); h = height(m, 36, 36 * u * 0.9) * (0.82 + 0.4 * wob)
    put(mesh(bpy, 'b', m, h, u), 'b', flesh, z, -0.08); g = grow(m, 7); put(mesh(bpy, 'e', g, height(g, 8, 8 * u), u, 0.1), 'e', rim, z, 0.05)
    p = soften(grow(m, 25), 6); put(mesh(bpy, 'q', p, height(p, 14, 13 * u), u, 0.2), 'q', dark, z, 0.16)
    # ворс по краю букв
    d = edt(m > 0.5); gy, gx = np.gradient(gaussian_filter(edt(m > 0.5) - edt(m < 0.5), 3)); ys, xs = np.where((d > 0) & (d < 10) & (edt(p > 0.5) < 38)); pick = r.choice(len(ys), min(hairs, len(ys)), replace=False); st = []  # ворс только по внешнему краю слова: просветы внутри букв чистые
    for i in pick:
        y, x = ys[i], xs[i]; n = Vector((-gx[y, x], -r.uniform(0.1, 0.9), gy[y, x])).normalized(); L0 = r.uniform(9, 30) * u * (0.6 + 0.8 * wob[y, x]); t = Vector((r.uniform(-1, 1), r.uniform(-0.4, 0.4), r.uniform(-1, 1))); p = Vector(((x - ww / 2) * u, -0.08 - h[y, x] * 0.8, z + (hh / 2 - y) * u))
        st.append((p, p + n * L0 * 0.5 + t * L0 * 0.1, p + n * L0 + t * L0 * 0.42))
    hm, nt, b = mat('lh', Base_Color=(0.01, 0.20, 0.09), Roughness=0.35, Emission_Color=(0.08, 1.0, 0.26), Emission_Strength=0.30)
    curves_many([(p, [0.011, 0.007, 0.002]) for p in st], 'lh', hm, 1, 2)
W1 = 9.7 if lang == 'ru' else 6.6
pill_word(A, W1, 1.17); germ_word(B, 9.7, -1.17)
m = soften(word(M, F9, 120, 0.22, 40), 2); u = (2.55 if lang == 'ru' else 1.15) / (m.shape[1] - 80); put(mesh(bpy, 'v', m, height(m, 10, 9 * u), u), 'v', gold, 0.02, -0.12); hw = (m.shape[1] - 80) * u / 2 + 0.38
for sx in (-1, 1):
    L0 = 4.75 - hw; add(lathe(capsule_profile(L0 / 2 - 0.04, 0.036, 10), 24), 'line', gold, loc=(sx * (hw + L0 / 2), -0.12, 0.02)); add(uv_sphere(32, 20, 0.075), 'dot', gold, loc=(sx * hw, -0.12, 0.02))
t = Vector((0, 0, 0))
area((-4, -9, 9), t, 12, 1900, (0.94, 0.96, 1.0), 'RECTANGLE', 1.4); area((5, -9, -8), t, 11, 420, (0.38, 0.6, 1.0), 'RECTANGLE', 1.2); area((0, -14, 1.5), t, 14, 420, (1.0, 0.86, 0.66), 'RECTANGLE', 1.0)
area((0, 4.5, 6), (0, 0, 0.8), 12, 1500, (1.0, 0.6, 0.25), 'RECTANGLE', 1.5); area((0, 4.5, -7), (0, 0, -0.8), 12, 900, (1.0, 0.58, 0.22), 'RECTANGLE', 1.5)
camera((0, -24, 0), t, lens=50); c = bpy.context.scene.camera.data; c.type = 'ORTHO'; c.ortho_scale = 11.6
exr(f'/tmp/bl/out/logo-{lang}.exr')
