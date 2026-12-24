"""Геометрия дорожек карты → карты расстояний: D — до осевой линии (пиксели мира), S — путь вдоль дорожки, J — близость развилок. Сетка: шаг пикселей мира."""
import json, numpy as np, cv2
def load_map(level=1, step=2.0, pad=60):
    g = json.load(open(f'/tmp/bl/graph-{level}.json')); W, H = g['world']['w'], g['world']['h']; w, h = int((W + 2 * pad) / step), int((H + 2 * pad) / step)
    mask = np.full((h, w), 255, 'u1'); sval = np.zeros((h, w), 'f4'); sh = 4  # дробные доли точки
    def P(p): return (p[0] + pad) / step, (p[1] + pad) / step
    ends = {}
    for e in g['edges']:
        pts = np.array([P(p) for p in e['pts']]); seg = np.hypot(*(pts[1:] - pts[:-1]).T); cum = np.concatenate([[0], np.cumsum(seg)])
        n = int(cum[-1] * 2) + 1; t = np.linspace(0, cum[-1], n); xs = np.interp(t, cum, pts[:, 0]); ys = np.interp(t, cum, pts[:, 1])
        ix, iy = np.round(xs).astype(int), np.round(ys).astype(int); ok = (ix >= 0) & (iy >= 0) & (ix < w) & (iy < h); mask[iy[ok], ix[ok]] = 0; sval[iy[ok], ix[ok]] = t[ok] * step
        for p in (e['pts'][0], e['pts'][-1]): ends[tuple(np.round(p))] = ends.get(tuple(np.round(p)), 0) + 1
    D, lab = cv2.distanceTransformWithLabels(mask, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    zy, zx = np.where(mask == 0); lut = np.zeros(lab.max() + 1, 'f4'); lut[lab[zy, zx]] = sval[zy, zx]; S = lut[lab]
    yy, xx = np.mgrid[0:h, 0:w].astype('f4'); J = np.full((h, w), 1e9, 'f4')
    for (x, y), n in ends.items():
        if n > 1: px, py = P((x, y)); J = np.minimum(J, np.hypot(xx - px, yy - py) * step)
    return g, D * step, S, J, step, pad
if __name__ == '__main__':
    g, D, S, J, step, pad = load_map(); print(D.shape, D.max(), S.max())
    v = np.clip(1 - np.abs(D - 43) / 4, 0, 1) * 255 + (D < 43) * (np.sin(S / 46 * 2 * np.pi) * 40 + 60) * (J > 90); cv2.imwrite('/tmp/bl/out/geo.png', cv2.resize(np.clip(v, 0, 255).astype('u1'), None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA))
