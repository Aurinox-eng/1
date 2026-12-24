"""Карта уровня → файлы игры: сосуд с прозрачностью (четыре части) и блики стекла на чёрном."""
import sys; sys.path.insert(0, '/tmp/bl')
from export_menu import *; import export_menu; from mapgeo import load_map; from scipy.ndimage import gaussian_filter
def edge_mask(level, w, h, r, seed=3):
    """Та же граница, что у модели, посчитанная в точках картинки: край ровный, без ступенек."""
    g, D, S, J, step, pad = load_map(level, 2.0, 120); hh, ww = D.shape; rr = np.random.default_rng(seed); out = np.zeros((hh, ww), 'f4'); a = 1; t = 0
    for k in range(3): n = max(3, int(ww / 150 * 2 ** k)); q = rr.random((int(n * hh / ww) + 3, n + 3)).astype('f4'); out += cv2.resize(q, (ww, hh), interpolation=cv2.INTER_CUBIC) * a; t += a; a *= 0.5
    D = gaussian_filter(D, 3.0) + (out / t - 0.5) * 5; W, H = g['world']['w'], g['world']['h']; k = w / W
    M = np.float32([[step * k, 0, -pad * k], [0, step * k, -pad * k]]); Dw = cv2.warpAffine(D, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); return np.clip((r - Dw) * k + 0.5, 0, 1), Dw, k
if __name__ == '__main__':
    level = int(sys.argv[2]); a = load(f'/tmp/bl/out/map{level}-base.exr'); h, w = a.shape[:2]; m, Dw, k = edge_mask(level, w, h, 60.0)
    a[..., :3] = np.where(a[..., 3:4] > 1e-3, a[..., :3] / np.maximum(a[..., 3:4], 1e-3), 0) * m[..., None]; a[..., 3] = m
    im = solid(a, k=k, inner=0.6, sat=0.62); half = (h + 1) // 2, (w + 1) // 2; ov = 4
    for qy in range(2):
        for qx in range(2): y0, x0 = qy * half[0], qx * half[1]; webp(f'map{level}-{qx}{qy}', im[y0:min(h, y0 + half[0] + ov), x0:min(w, x0 + half[1] + ov)], 86)
    g = load(f'/tmp/bl/out/map{level}-glass.exr'); gh, gw = g.shape[:2]; m2, _, kk = edge_mask(level, gw, gh, 47.0); rgb = np.minimum(g[..., :3], 6) * m2[..., None]; rgb = rgb * 0.8 + bloom(rgb, 0.5, ((3, 0.25), (10, 0.18)), 0.8) ; webp(f'map{level}-glass', to8(tone(rgb, 0.62)), 82)
