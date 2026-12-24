"""Организм у левого края карты: золотое живое светило. Только край шара; рисуется numpy, 1 точка = 1/K пикселя мира."""
import math, sys; sys.path.insert(0, '/tmp/bl')
from grade2 import *; import export_menu; from export_menu import webp
K = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0; export_menu.OUT = sys.argv[1]
WW, HH, X0 = 1420, 1468, -920; CX, CY, R = -2460, 734, 2600   # край шара у середины — x = 140, у входов сосудов — 117
w, h = int(WW * K), int(HH * K); yy, xx = np.mgrid[0:h, 0:w].astype('f4'); X = xx / K + X0; Y = yy / K; dx, dy = X - CX, Y - CY; d = np.sqrt(dx * dx + dy * dy); z = np.sqrt(np.maximum(R * R - d * d, 0)) / R; ang = np.arctan2(dy, dx)
def warp(scale, sd, o=5): return noise2(h, w, scale, sd, o, 0.55)
# клеточная ткань: ячейки с яркими прожилками, к краю сжимаются как на шаре
rng = np.random.default_rng(4); n = 3700
# глубина от края в «поверхностных» координатах: у края ячейки сжаты
RS = 420; inn = np.clip(R - d, 0, None); u = np.where(inn < RS, np.arccos(np.clip(1 - inn / RS, -1, 1)), math.pi / 2 + (inn - RS) / RS); v = ang * R / RS  # поверхность закруглена так, будто радиус скругления 420
pts = np.stack([rng.uniform(-3.4, 3.4, n), rng.uniform(-0.2, 4.4, n)], 1).astype('f4'); from scipy.spatial import cKDTree as T
wx, wy = (warp(5, 7) - 0.5) * 0.10, (warp(5, 8) - 0.5) * 0.10
q = np.stack([(v + wx).ravel(), (u + wy).ravel()], 1); dd, _ = T(pts).query(q, k=2, workers=4); f = (dd[:, 1] - dd[:, 0]).reshape(h, w).astype('f4') * 6; f1 = dd[:, 0].reshape(h, w).astype('f4') * 6
z = np.sin(np.clip(u, 0, math.pi / 2)); vein = np.exp(-(f / 0.050) ** 1.25); cell = np.clip(1 - f1 / 0.55, 0, 1) ** 1.6; lava = warp(9, 12); limb = (1 - z) ** 3.2; inside = 1 / (1 + np.exp(np.clip((d - R) * 0.9, -60, 60)))
C = lambda *c: np.array(c, 'f4')
body = C(0.022, 0.005, 0.002) + (0.04 + 0.16 * lava)[..., None] * C(0.36, 0.075, 0.012) + (cell * 0.10)[..., None] * C(1.0, 0.24, 0.03) + (vein * (0.10 + 0.55 * lava ** 1.5) * (0.35 + 0.65 * (1 - z)))[..., None] * C(1.7, 0.62, 0.13) + (limb * 1.5)[..., None] * C(1.0, 0.50, 0.15)
body *= (0.12 + 0.88 * np.exp(-np.clip(inn - 170, 0, None) / 300))[..., None]  # вглубь темнеет: светится край
e = np.maximum(d - R, 0); ray = np.interp((ang + 1.2) / 2.4 * 700, np.arange(700), cv2.GaussianBlur(np.random.default_rng(3).random((1, 700)).astype('f4'), (0, 0), 3.0)[0]); ray = np.clip((ray - ray.min()) / (ray.max() - ray.min()), 0, 1) ** 2
air = (np.exp(-e / 7) * 1.7)[..., None] * C(1.0, 0.62, 0.24) + (np.exp(-e / 46) * (0.30 + 0.42 * ray))[..., None] * C(1.0, 0.40, 0.09) + (np.exp(-e / 150) * 0.115)[..., None] * C(1.0, 0.34, 0.07)
fade = np.clip((X0 + WW - X) / 180, 0, 1)[..., None] ** 1.4; out = body * inside[..., None] + air * (1 - inside[..., None]) * fade
out = out + bloom(out, 1.0, ((3 * K, 0.25), (12 * K, 0.16), (40 * K, 0.10)), 1.2) * fade
rgb = to8(tone(out, 0.62)); al = np.maximum(inside, 0); np.save('/tmp/bl/out/org.npy', rgb); solid = np.dstack([rgb, (al * 255).astype('u1')])
cut = int((-120 - X0) * K); webp('organism', solid[:, cut:], 88); far = solid[:, :cut + int(8 * K)]; f = 0.5 / K; webp('organism-far', cv2.resize(far, (round(far.shape[1] * f), round(far.shape[0] * f)), interpolation=cv2.INTER_AREA), 86); air = air[:, cut:]; fade = fade[:, cut:]; inside = inside[:, cut:]; w = air.shape[1]; a = air * fade * (1 - inside[..., None] * 0.9); a = cv2.resize(a, (w // 4, h // 4), interpolation=cv2.INTER_AREA); webp('organism-air', to8(tone(a, 0.62)), 101)
