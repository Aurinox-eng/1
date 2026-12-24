"""Слои меню → файлы игры: непрозрачные вещи — WebP с прозрачностью, свет — WebP на чёрном (складывается со сценой)."""
import sys; sys.path.insert(0, '/tmp/bl')
from comp3 import *
OUT = sys.argv[1]
def webp(name, img8, q=90):
    a = img8[..., [2, 1, 0] + ([3] if img8.shape[-1] == 4 else [])]; p = f'{OUT}/{name}.webp'; cv2.imwrite(p, a, [cv2.IMWRITE_WEBP_QUALITY, q]); import os; print(name, img8.shape[1], 'x', img8.shape[0], os.path.getsize(p) // 1024, 'КБ')
def solid(a, gain=1.0, sat=0.62, inner=0.35, k=1.0, size=None, thr=1.0):
    """Предмет: внутренний отсвет, проявка, прямая альфа."""
    if size: a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    al = np.clip(a[..., 3:4], 0, 1); rgb = a[..., :3] * gain
    if inner: rgb = rgb + bloom(rgb, thr, ((2 * k, 0.28), (9 * k, 0.17), (30 * k, 0.09)), 1.2) * inner * al
    c = np.where(al > 1e-3, rgb / np.maximum(al, 1e-3), 0); c8 = to8(tone(c, sat)); return np.dstack([c8, (al[..., 0] * 255 + 0.5).astype('u1')])
def light(a, k=1.0, self_gain=0.5, gains=((3, 0.5), (12, 0.35), (44, 0.28)), sat=0.7, thr=0.25, knee=0.6, size=None):
    if size: a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    rgb = a[..., :3]; g = rgb * self_gain + bloom(rgb, thr, tuple((s * k, v) for s, v in gains), knee); return to8(tone(g, sat))
def halo(a, k=1.0, **kw):
    """Свечение вокруг предмета: то, что выходит за его край (для слоя со сложением)."""
    al = np.clip(a[..., 3:4], 0, 1); b = bloom(a[..., :3], 1.0, ((3 * k, 0.3), (12 * k, 0.2), (40 * k, 0.12)), 1.2); return to8(tone(b * (1 - al * 0.75), 0.62))
as8 = lambda x: (np.clip(x, 0, 1) * 255 + 0.5).astype('u1')  # слои складываются в игре уже после проявки, поэтому и здесь
DIM = lambda r: np.clip((r - 0.3) / 0.32, 0, 1) * 0.72  # затемнение краёв кадра: r — расстояние от середины в долях ширины
if __name__ == '__main__':
    what = sys.argv[2:]
    if 'titan' in what:
        t = load('/tmp/bl/out/titan-base.exr'); webp('titan', solid(t, k=1.7, size=(1500, 1500)), 88); g = load('/tmp/bl/out/titan-glow.exr'); webp('titan-glow', light(g, k=0.85, size=(850, 850)), 86)
        h = halo(cv2.resize(t, (850, 850), interpolation=cv2.INTER_AREA), 0.9); webp('titan-halo', h, 80)
    if 'sky' in what:
        import grade2
        W, H = 1600, 900; bg, d = sky(W, H, 0.5, 0.516, 0.265, sun=0.0)
        rng = np.random.default_rng(6); sk = tone(cv2.GaussianBlur(bg, (0, 0), 2.2) * 1.15 + rng.normal(0, 0.00022, bg.shape).astype('f4'), 0.62)
        gy, gx = np.mgrid[0:H, 0:W].astype('f4'); dim = DIM(np.hypot((gx / W - 0.5) * 1.06, (gy / H - 0.5) * 1.06))[..., None]; webp('sky', as8(srgb(sk) * (1 - dim) + np.array([2, 3, 9], 'f4') / 255 * dim), 90)  # края темнее: взгляд держится на середине
        N = 1200; yy, xx = np.mgrid[0:N, 0:N].astype('f4'); u = (xx - N / 2) / N; v = (yy - N / 2) / N; d = np.sqrt(u * u + v * v); ang = np.arctan2(v, u); R = 0.265 * 720 / 1200  # картинка 1200 точек на 1200 игровых пикселей
        e = np.maximum(d - R, 0) * 1200 / 720; fade = np.clip((0.5 - d) * 5, 0, 1) ** 1.5
        def ring(n, s, c, sd):
            r = np.random.default_rng(sd); a = np.concatenate([r.random(n)] * 3).astype('f4')[None]; a = cv2.GaussianBlur(a, (0, 0), s)[0][n:2 * n]; a = (a - a.min()) / (a.max() - a.min()); return np.interp((ang + np.pi) / (2 * np.pi) * n, np.arange(n + 1), np.append(a, a[0])) ** c
        disc = 1 / (1 + np.exp(np.clip((d - R) * 430, -50, 50)))
        sun = (disc * 4)[..., None] * np.array([1.0, 0.70, 0.30], 'f4') + (np.exp(-e * 24) * 1.5)[..., None] * np.array([1.0, 0.60, 0.21], 'f4') + (np.exp(-e * 5.2) * 0.16 * fade)[..., None] * np.array([1.0, 0.40, 0.10], 'f4')
        px = d * 1200 / 1280; edge = 1 - np.mean([DIM(px * np.hypot(np.cos(q), np.sin(q) * 16 / 9)) for q in np.linspace(0, np.pi / 2, 9)], 0)[..., None]  # то же затемнение, усреднённое по кругу: лучи вращаются
        for i, sd in enumerate((5, 9)):
            rays = ring(1440, 3.0, 2.2, sd) * 0.8 + ring(420, 2.5, 2.0, sd + 1) * 0.6; r = rays * np.exp(-e * 8) * 0.42 + rays ** 2 * np.exp(-e * 3.2) * 0.13; lit = srgb(tone((r * fade)[..., None] * np.array([1.0, 0.40, 0.10], 'f4'), 0.62))
            if i == 0: lit = lit * 0.7 + srgb(tone(sun, 0.62))  # само солнце — в одной картинке с первым слоем лучей: на один полный слой меньше
            webp(f'rays{i}', as8(lit * edge), 86)
    for c in 'abc':
        if f'cap{c}' in what:
            a = load(f'/tmp/bl/out/cap-{c}.exr'); webp(f'cap-{c}', solid(a, k={'a': 1.0, 'b': 0.75, 'c': 0.55}[c]), 90)
    if 'cells' in what:  # тёмные: красным остаётся только край на свету
        a = load('/tmp/bl/out/cells.exr'); r = np.maximum(a[..., 0:1], 1e-4); warm = np.clip(a[..., 1:2] / r * 2.0, 0, 1); a[..., :3] *= 0.13 + 1.0 * warm; a[..., 2:3] += a[..., 0:1] * 0.10 * (1 - warm); webp('cells', solid(a, k=0.6, inner=0.5), 88)
    for b in ('play', 'small'):
        if b in what: webp(f'btn-{b}', solid(load(f'/tmp/bl/out/btn-{b}.exr'), k=1.0, inner=0.6), 92)
    for l in ('ru', 'en'):
        if f'logo-{l}' in what:  # три части: слова влетают в кадр порознь
            im = solid(load(f'/tmp/bl/out/logo-{l}.exr'), k=1.1, inner=0.7, gain=1.12); h = im.shape[0]; al = im[..., 3].max(1); cut1 = round(h * 0.43); cut2 = round(h * 0.55)
            for part, (y0, y1) in (('a', (0, cut1)), ('m', (cut1, cut2)), ('b', (cut2, h))):
                q = im[y0:y1].copy()
                if part == 'b':  # зелёные буквы светлее сверху вниз: прожилки остаются рисунком, а слово читается с первого взгляда
                    c = q[..., :3].astype('f4') / 255; g = np.clip((c[..., 1] - c[..., 0] * 1.25 - 0.05) * 6, 0, 1); g = cv2.GaussianBlur(g, (0, 0), 1.2)[..., None]; lum = np.clip(c[..., 1:2], 0, 1)
                    rows = np.where(q[..., 3].max(1) > 200)[0]; v = np.clip((np.arange(q.shape[0]) - rows[0]) / (rows[-1] - rows[0]), 0, 1)[:, None, None]
                    grad = np.array([0.80, 1.0, 0.72], 'f4') * (1 - v) + np.array([0.10, 0.86, 0.40], 'f4') * v; lit = grad * (0.50 + 0.62 * lum)
                    c = c * (1 - g * 0.74) + lit * g * 0.74; q[..., :3] = (np.clip(c, 0, 1) * 255).astype('u1')
                ys = np.where(q[..., 3].max(1) > 2)[0]; xs = np.where(im[..., 3].max(0) > 2)[0]; webp(f'logo-{l}-{part}', q[max(0, ys[0] - 4):ys[-1] + 5, max(0, xs[0] - 4):xs[-1] + 5], 92)
