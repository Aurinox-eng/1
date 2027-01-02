"""Проявка: линейный HDR-кадр (EXR) → картинка. Свечение, тональная кривая с сохранением насыщенности."""
import numpy as np, OpenEXR, cv2, sys
def load(path):
    f = OpenEXR.File(path); ch = f.channels()
    for k in ('RGBA', 'RGB', 'Combined.RGBA'):
        if k in ch: a = np.array(ch[k].pixels, 'f4'); break
    else:
        names = list(ch); pre = ''
        a = np.stack([np.array(ch[pre + c].pixels, 'f4') for c in 'RGBA' if pre + c in ch], -1)
    if a.shape[-1] == 3: a = np.dstack([a, np.ones(a.shape[:2], 'f4')])
    return a
def curve(x):  # плавная кривая: тени плотные, света уходят в белый не сразу
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)
def tone(rgb, sat=0.55):
    """Смесь покадровой кривой по каналам и по яркости: цвет свечения остаётся насыщенным, белеет только самая горячая середина."""
    x = np.maximum(rgb, 0) * 0.72
    m = np.maximum(x.max(-1, keepdims=True), 1e-6)
    keep = x / m * curve(m)
    return keep * sat + curve(x) * (1 - sat)
def srgb(x): return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - 0.055)
def blur(img, s):
    h, w = img.shape[:2]; k = 1
    while s / k > 6 and min(h, w) / k > 64: k *= 2
    small = cv2.resize(img, (max(1, w // k), max(1, h // k)), interpolation=cv2.INTER_AREA) if k > 1 else img
    small = cv2.GaussianBlur(small, (0, 0), s / k, borderType=cv2.BORDER_CONSTANT)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC) if k > 1 else small
def bloom(rgb, thr=0.9, sizes=((4, 0.5), (14, 0.35), (46, 0.25)), knee=0.6):
    m = rgb.max(-1, keepdims=True); w = np.clip((m - thr) / knee, 0, 1); hot = np.minimum(rgb * w, 30)
    out = np.zeros_like(rgb)
    for s, k in sizes: out += blur(hot, s) * k
    return out
def save(path, rgb8):
    cv2.imwrite(path, rgb8[..., [2, 1, 0] + ([3] if rgb8.shape[-1] == 4 else [])], [cv2.IMWRITE_JPEG_QUALITY, 93, cv2.IMWRITE_PNG_COMPRESSION, 4])
def to8(x): return (np.clip(srgb(x), 0, 1) * 255 + 0.5).astype('u1')
