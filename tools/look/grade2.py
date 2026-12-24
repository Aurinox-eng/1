import sys; from post import *
def noise2(h, w, scale, seed, oct=5, gain=0.55):
    out = np.zeros((h, w), 'f4'); amp = 1; tot = 0; r = np.random.default_rng(seed)
    for o in range(oct):
        n = int(scale * 2 ** o) + 2; g = r.random((max(2, int(n * h / w)) + 3, n + 3)).astype('f4')
        out += cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC) * amp; tot += amp; amp *= gain
    return out / tot
def sky(w, h, cx=0.5, cy=0.44, R=0.27, seed=1, sun=1.0):
    """Ночь, туманность и солнце в затмении: тонкое яркое кольцо, корона нитями, дальше — темнота."""
    k = w / 960; yy, xx = np.mgrid[0:h, 0:w].astype('f4'); u = (xx - w * cx) / h; v = (yy - h * cy) / h; d = np.sqrt(u * u + v * v); ang = np.arctan2(v, u)
    wx, wy = noise2(h, w, 3, seed + 20, 4) - 0.5, noise2(h, w, 3, seed + 21, 4) - 0.5
    mx = (xx + wx * w * 0.22).clip(0, w - 1); my = (yy + wy * w * 0.22).clip(0, h - 1)
    def warped(scale, sd, o=6): return cv2.remap(noise2(h, w, scale, sd, o, 0.6), mx, my, cv2.INTER_LINEAR)
    n1, n2, n3 = warped(3, seed), warped(4, seed + 1), warped(7, seed + 2)
    cloud = lambda n, a, g: np.clip((n - a) * g, 0, 1) ** 1.6
    far = np.clip((d - 0.30) * 1.4, 0, 1)
    bg = np.array([0.0012, 0.0020, 0.0065], 'f4') + 0 * d[..., None]
    bg = bg + (cloud(n1, 0.47, 4.2) * far)[..., None] * np.array([0.010, 0.030, 0.085], 'f4') + (cloud(n2, 0.50, 4.4) * far)[..., None] * np.array([0.045, 0.012, 0.075], 'f4') + (cloud(n3, 0.55, 5) * far * 0.8)[..., None] * np.array([0.004, 0.050, 0.055], 'f4')
    rng = np.random.default_rng(seed + 5)
    def ring(n, s, c): 
        a = np.concatenate([rng.random(n)] * 3).astype('f4')[None]; a = cv2.GaussianBlur(a, (0, 0), s)[0][n:2 * n]; a = (a - a.min()) / (a.max() - a.min()); return np.interp((ang + np.pi) / (2 * np.pi) * n, np.arange(n + 1), np.append(a, a[0])) ** c
    e = np.maximum(d - R, 0)
    rays = ring(1440, 3.0, 2.2) * 0.8 + ring(420, 2.5, 2.0) * 0.6
    disc = 1 / (1 + np.exp(np.clip((d - R) * 260, -50, 50)))
    cor = np.exp(-e * 26) * 1.5 + rays * np.exp(-e * 9) * 0.55 + rays ** 2 * np.exp(-e * 3.6) * 0.16 + np.exp(-e * 5) * 0.05
    bg = bg + sun * ((disc * 5)[..., None] * np.array([1.0, 0.70, 0.30], 'f4') + (np.exp(-e * 26) * 1.5)[..., None] * np.array([1.0, 0.62, 0.22], 'f4') + ((cor - np.exp(-e * 26) * 1.5))[..., None] * np.array([1.0, 0.38, 0.09], 'f4'))
    st = np.zeros((h, w), 'f4'); m = 1100; st[rng.integers(0, h, m), rng.integers(0, w, m)] = rng.random(m) ** 7 * 7 * k * k
    bg = bg + (blur(st, 0.62 * k) * np.clip((d - 0.34) * 3, 0, 1))[..., None] * np.array([0.75, 0.88, 1.0], 'f4')
    return bg, d
def over(dst, a, gain=1.0): return a[..., :3] * gain + dst * (1 - a[..., 3:4])
def finish(out, d, k, sat=0.62, vig=0.75):
    out = out + bloom(out, 1.0, ((2.2 * k, 0.30), (9 * k, 0.20), (34 * k, 0.13)), 1.2)
    out = out * (1 - vig * np.clip(d - 0.5, 0, 1) ** 1.3)[..., None]
    return to8(tone(out, sat))
if __name__ == '__main__':
    t = load('/tmp/bl/out/k2-titan.exr'); c = load('/tmp/bl/out/k2-ships.exr'); h, w = t.shape[:2]
    bg, d = sky(w, h)
    out = over(bg, t); out = over(out, c); out = over(out, c[:, ::-1])
    save('/tmp/bl/out/k2.jpg', finish(out, d, w / 960))
