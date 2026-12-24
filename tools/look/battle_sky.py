"""Небо боя: глубокая синяя ночь, туманность органа и редкие тусклые звёзды. Меньше яркого — поле должно читаться."""
import sys; sys.path.insert(0, '/tmp/bl')
from grade2 import *; import export_menu; from export_menu import webp
export_menu.OUT = sys.argv[1]; name = sys.argv[2]; seed = int(sys.argv[3]); w, h = 1600, 960
tint = {'throat': ([0.006, 0.026, 0.092], [0.030, 0.008, 0.052], [0.002, 0.026, 0.044])}[name]
yy, xx = np.mgrid[0:h, 0:w].astype('f4'); wx, wy = noise2(h, w, 3, seed + 20, 4) - 0.5, noise2(h, w, 3, seed + 21, 4) - 0.5; mx = (xx + wx * w * 0.24).clip(0, w - 1); my = (yy + wy * w * 0.24).clip(0, h - 1)
def warped(scale, sd, o=6): return cv2.GaussianBlur(cv2.remap(noise2(h, w, scale, sd, o, 0.5), mx, my, cv2.INTER_LINEAR), (0, 0), 3.0)
soft = lambda n, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((n - a) / (b - a), 0, 1))
bg = np.zeros((h, w, 3), 'f4') + np.array([0.0020, 0.0040, 0.0125], 'f4')
for n, a, b, c in ((warped(2.5, seed), 0.38, 0.74, tint[0]), (warped(3.2, seed + 1), 0.46, 0.80, tint[1]), (warped(4.5, seed + 2), 0.48, 0.80, tint[2])): bg += soft(n, a, b)[..., None] * np.array(c, 'f4')
dust = soft(warped(9, seed + 9), 0.25, 0.75); bg *= (0.45 + 0.85 * dust)[..., None]; lane = soft(warped(5, seed + 14), 0.44, 0.62); bg *= (1 - 0.55 * lane)[..., None]
bg = cv2.resize(cv2.GaussianBlur(bg, (0, 0), 1.5), (1000, 600), interpolation=cv2.INTER_AREA); im = to8(tone(bg, 0.62)); webp(f'space-{name}', im, 96)
