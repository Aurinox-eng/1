"""Продолжение карты за правым краем: сосуды уходят в зелёный туман заразы. map1-far — предметы с прозрачностью, map1-mist — свет тумана."""
import sys; sys.path.insert(0, '/tmp/bl')
from export_menu import *; import export_menu; export_menu.OUT = sys.argv[1]
from grade2 import noise2
W, X0, Y0, w, h = 2004, 1954, 180, 560, 1120
a = load('/tmp/bl/out/mapx-base.exr'); g = load('/tmp/bl/out/mapx-glass.exr')
al = a[..., 3:4]
# лампы у входов стоят прямо в сосуде и дают яркие пятна: яркость вдоль сосуда выравнивается, дальше от карты он темнее
xs = np.arange(w); lum = a[..., 1].sum(0) / np.maximum(al[..., 0].sum(0), 1); lum = cv2.GaussianBlur(lum[None], (0, 0), 3)[0]; aim = lum[50] * np.exp(-np.maximum(xs - 50, 0) / 330.0); gain = np.where(xs < 50, 1, aim / np.maximum(lum, 1e-3)); a[..., :3] *= gain[None, :, None]
a[..., :3] += np.minimum(g[..., :3], 6) * 0.30 * al; im = solid(a, k=0.5, inner=0.6, sat=0.62)
x = np.arange(w)[None, :] + X0; fade = np.clip((W + 470 - x) / 380, 0, 1) ** 1.3; im[..., 3] = (im[..., 3] * fade).astype('u1'); webp('map1-far', im, 86)
# туман: 1 точка = 4 пикселя мира
K = 0.25; mw, mh, mx, my = 1600, 1960, W - 620, -246; gw, gh = int(mw * K), int(mh * K); yy, xx = np.mgrid[0:gh, 0:gw].astype('f4'); X, Y = xx / K + mx, yy / K + my
n1, n2 = noise2(gh, gw, 3.2, 21, 6, 0.55), noise2(gh, gw, 2.6, 22, 5, 0.55)
Xw, Yw = X + (n1 - 0.5) * 420, Y + (n2 - 0.5) * 420; n3 = noise2(gh, gw, 5.5, 23, 6, 0.6)
def blob(cx, cy, rx, ry): return np.exp(-(((Xw - cx) / rx) ** 2 + ((Yw - cy) / ry) ** 2))
d = 0.75 * blob(W + 520, 734, 420, 640) + 0.85 * blob(W + 250, 345, 230, 200) + 0.85 * blob(W + 250, 1122, 230, 200)
sm = lambda v: (lambda q: q * q * (3 - 2 * q))(np.clip(v, 0, 1)); rim = sm((X - mx) / 620) * sm((mx + mw - X) / 300) * sm(np.minimum(Y - my, my + mh - Y) / 260)
d = d * (0.15 + 1.5 * np.clip((n3 - 0.30) * 1.9, 0, 1)) * rim; C = lambda *c: np.array(c, 'f4')
rgb = d[..., None] * C(0.006, 0.115, 0.050) + (d ** 3)[..., None] * C(0.05, 0.42, 0.13)
rng = np.random.default_rng(8)  # споры
sp = np.zeros((gh, gw), 'f4')
for _ in range(240):
    i, j = rng.integers(0, gw), rng.integers(0, gh)
    if rng.random() < d[j, i] * 1.3: sp[j, i] += rng.uniform(0.3, 1) ** 3 * 5
sp = cv2.GaussianBlur(sp, (0, 0), 0.7) * 1.6 + cv2.GaussianBlur(sp, (0, 0), 2.5) * 2; rgb += sp[..., None] * C(0.10, 0.9, 0.32) * rim[..., None]
webp('map1-mist', to8(tone(rgb, 0.62)), 90)
