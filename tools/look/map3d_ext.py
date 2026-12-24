"""Карта уровня: сосуд из живого стекла, вид сверху. 1 единица сцены = 100 пикселей мира. part: base — нижняя половина сосуда с рёбрами; glass — блики верхней половины (слой со сложением)."""
import sys; sys.path.insert(0, '/tmp/bl')
from pills import *; from mapgeo import load_map
import numpy as np, cv2
from scipy.ndimage import gaussian_filter
level, part, DENS, S = int(sys.argv[1]), sys.argv[2], float(sys.argv[3]), int(sys.argv[4])
crop = [float(v) for v in sys.argv[5].split(',')] if len(sys.argv) > 5 else None  # x, y, w, h в пикселях мира — кусок для пробы
# продолжение сосудов за край карты: виден, когда поле целиком на экране. Сетка шире, шум тот же, что у карты
import mapgeo, json; g0 = json.load(open(f'/tmp/bl/graph-{level}.json')); W0 = g0['world']['w']
for e in g0['edges']:
    x, y = e['pts'][0]
    if x > W0: e['pts'] = [[W0 + 640, y + (60 if y > g0['world']['h'] / 2 else -60)], [W0 + 420, y + (26 if y > g0['world']['h'] / 2 else -26)], [W0 + 230, y]] + e['pts']
json.dump(g0, open('/tmp/bl/graph-90.json', 'w'))
g, D, Sx, J, step, pad = load_map(90, 2.0, 600)
hh0, ww0 = int((g['world']['h'] + 240) / 2.0), int((g['world']['w'] + 240) / 2.0); OFFS = 240
W, H = g['world']['w'], g['world']['h']; hh, ww = D.shape; U = step / 100
yy, xx = np.mgrid[0:hh, 0:ww].astype('f4'); rng = np.random.default_rng(level)
def nz(sc, sd, o=3):
    r = np.random.default_rng(sd); out = np.zeros((hh0, ww0), 'f4'); a = 1; t = 0
    for k in range(o): n = max(3, int(ww0 / sc * 2 ** k)); q = r.random((int(n * hh0 / ww0) + 3, n + 3)).astype('f4'); out += cv2.resize(q, (ww0, hh0), interpolation=cv2.INTER_CUBIC) * a; t += a; a *= 0.5
    big = cv2.copyMakeBorder(out / t, OFFS, hh - hh0 - OFFS, OFFS, ww - ww0 - OFFS, cv2.BORDER_REFLECT_101); return big
D = gaussian_filter(D, 3.0) + (nz(150, 3) - 0.5) * 5  # стенка живая: ширина чуть гуляет, углы у слияний скруглены
R = 47.0; RO = 60.0
far = np.clip((J - 70) / 60, 0, 1); rib = (0.5 + 0.5 * np.cos(2 * np.pi * (Sx - 0) / 58)) ** 6 * far  # полукольца, как у гортани
def add_mesh(name, inside, z, m):
    pad2 = cv2.dilate(inside.astype('u1'), np.ones((3, 3), 'u1')) > 0; idx = -np.ones((hh, ww), 'i4'); ys, xs = np.where(pad2); idx[ys, xs] = np.arange(len(ys))
    co = np.stack([(xs * step - pad) / 100, -(ys * step - pad) / 100, z[ys, xs]], 1).astype('f4'); a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]; ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
    q = np.stack([a[ok], d[ok], c[ok], b[ok]], 1).astype('i4'); me = bpy.data.meshes.new(name); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel())
    me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.update(calc_edges=True); return add(me, name, m, smooth=False)
s = reset(samples=S, res=(64, 64), transparent=True, bounces=5); world((0.010, 0.014, 0.034), 1)
if part == 'base':
    zf = -np.sqrt(np.clip(1 - (np.minimum(D, R) / R) ** 2, 0, 1)) * 0.36 + rib * 0.035 * np.clip(D / 20, 0, 1)  # дно
    lip = np.sqrt(np.clip(1 - ((D - (R + RO) / 2) / ((RO - R) / 2 + 1.5)) ** 2, 0, 1)) * 0.115 * (1 + 0.35 * rib)
    z = np.where(D < R, np.maximum(zf, lip - 0.0), lip); z = gaussian_filter(z, 0.8); inside = D < RO + 3
    z = np.where(D > RO - 1, z - (D - RO + 1) * 0.05, z)
    m, nt, b = mat('vessel', Roughness=0.32, Subsurface_Weight=0.55, Subsurface_Radius=(0.5, 0.7, 1.0), Subsurface_Scale=0.10, Coat_Weight=0.9, Coat_Roughness=0.10)
    N, L = nt.nodes, nt.links; at = N.new('ShaderNodeVertexColor'); at.layer_name = 'c'; L.new(at.outputs[0], b.inputs['Base Color']); ae = N.new('ShaderNodeVertexColor'); ae.layer_name = 'e'; L.new(ae.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    nn = N.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 9; nn.inputs['Detail'].default_value = 6; tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], nn.inputs['Vector']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.03; L.new(nn.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    o = add_mesh('v', inside, z, m); me = o.data; ys, xs = np.where(cv2.dilate(inside.astype('u1'), np.ones((3, 3), 'u1')) > 0)
    X = xs * step - pad; q = np.clip(X / W, 0, 1)[:, None]; d = D[ys, xs][:, None]; rb = rib[ys, xs][:, None]
    # к организму стенка тёплая, у входа — зелёная зараза; посередине — ночная синева
    warm, mid, sick = np.array([0.30, 0.15, 0.07]), np.array([0.035, 0.070, 0.190]), np.array([0.018, 0.150, 0.085])
    k1 = np.clip(1 - q * 3.4, 0, 1) ** 1.4; k2 = np.clip((q - 0.70) / 0.30, 0, 1) ** 1.3; body = mid * (1 - k1) * (1 - k2) + warm * k1 + sick * k2
    floor = np.clip(1 - d / R, 0, 1); col = body * (0.16 + 0.84 * (1 - floor) ** 2.0) * (1 + 0.6 * rb)
    gl = np.array([0.02, 0.10, 0.42]) * (1 - k1) * (1 - k2) + np.array([0.75, 0.26, 0.05]) * k1 + np.array([0.02, 0.46, 0.16]) * k2
    flow = nz(46, 9, 4)[ys, xs][:, None]; em = gl * (0.30 * np.exp(-((d - R) / 5.0) ** 2) + 0.050 * floor ** 1.2 * (0.35 + 1.4 * np.clip((flow - 0.42) * 3, 0, 1)))
    for nme, c in (('c', col), ('e', em)): la = me.color_attributes.new(nme, 'FLOAT_COLOR', 'POINT'); la.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype('f4').ravel())
else:
    z = np.sqrt(np.clip(1 - (np.minimum(D, R) / R) ** 2, 0, 1)) * 0.46 * (1 + 0.012 * rib); inside = D < R - 0.5
    m = bpy.data.materials.new('gl'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); gs = nt.nodes.new('ShaderNodeBsdfGlossy'); gs.inputs['Roughness'].default_value = 0.09; nt.links.new(gs.outputs[0], out.inputs[0]); world((0, 0, 0), 0)
    add_mesh('g', inside, z, m)
cx, cy = W / 200, -H / 200
# свет: солнце-организм слева, зараза у входов справа, холодный верхний свет — чтобы читались кромки
area((-3.0, cy, 2.6), (6, cy, 0), 9, 2600, (1.0, 0.56, 0.20), 'RECTANGLE', 3)
for e in g['edges']:
    x, y = e['pts'][0]
    if x > W and part == 'base': y = min((p for p in e['pts'] if p[0] > W), key=lambda p: p[0])[1]; area((W / 100 + 1.4, -y / 100, 1.5), (W / 100 - 3, -y / 100, 0), 2, 330, (0.10, 1.0, 0.34)); area((W / 100 + 5.2, -y / 100, 1.5), (W / 100 + 1, -y / 100, 0), 2, 330, (0.10, 1.0, 0.34))
area((cx - 4, cy + 13, 11), (cx, cy, 0), 14, 3000, (0.42, 0.62, 1.0), 'RECTANGLE', 3); area((cx + 5, cy - 14, 8), (cx, cy, 0), 14, 700, (0.50, 0.36, 1.0), 'RECTANGLE', 3)
for ob in bpy.data.objects:
    if ob.type == 'LIGHT': ob.visible_camera = False
x0, y0, w, h = crop or (0, 0, W, H); s.render.resolution_x, s.render.resolution_y = int(round(w * DENS)), int(round(h * DENS))
camera(((x0 + w / 2) / 100, -(y0 + h / 2) / 100, 20), ((x0 + w / 2) / 100, -(y0 + h / 2) / 100 + 1e-5, 0), ortho=max(w, h) / 100)
bpy.context.scene.camera.rotation_euler = (0, 0, 0); exr(f'/tmp/bl/out/mapx-{part}.exr')
