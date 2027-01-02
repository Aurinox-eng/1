"""Надутые буквы: из маски шрифта — карта высот (расстояние до края → профиль подушки) → сетка."""
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
def word(text, font_path, px, track=0.0, pad=60):
    """Маска слова (0…1): буквы высотой px, разрядка track — в долях кегля."""
    f = ImageFont.truetype(font_path, px); x = pad; out = []; asc, desc = f.getmetrics(); H = asc + desc + 2 * pad
    adv = [f.getlength(c) for c in text]; W = int(sum(adv) + track * px * (len(text) - 1) + 2 * pad)
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    for c, a in zip(text, adv): d.text((x, pad), c, font=f, fill=255); x += a + track * px
    a = np.asarray(im, 'f4') / 255; ys, xs = np.where(a > 0.5)
    return a[max(0, ys.min() - pad):ys.max() + pad, max(0, xs.min() - pad):xs.max() + pad]
def soften(m, r):
    """Скруглить углы: размыть и снова обрезать."""
    return (gaussian_filter(m, r) > 0.5).astype('f4')
def grow(m, r): return (edt(m < 0.5) <= r).astype('f4')
def height(m, R, H, flat=0.0):
    """Профиль подушки: у края круто, к середине полого. R — ширина скругления в точках, H — высота."""
    d = edt(m > 0.5); q = np.clip(d / R, 0, 1); return H * np.sqrt(np.clip(1 - (1 - q) ** 2, 0, 1)) * (1 - flat) + H * flat * (d > 0)
def mesh(bpy, name, m, h, unit, back=0.0, step=1):
    """Сетка поверхности в плоскости XZ, высота — к зрителю (−Y). unit — размер точки в единицах сцены."""
    m = m[::step, ::step]; h = h[::step, ::step]; unit = unit * step; hh, ww = m.shape; inside = m > 0.5
    pad = cv2.dilate(inside.astype('u1'), np.ones((3, 3), 'u1')) > 0; idx = -np.ones((hh, ww), 'i4'); ys, xs = np.where(pad); idx[ys, xs] = np.arange(len(ys))
    co = np.stack([(xs - ww / 2) * unit, np.where(inside[ys, xs], -h[ys, xs], back), (hh / 2 - ys) * unit], 1).astype('f4')
    a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]; ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0) & (inside[:-1, :-1] | inside[:-1, 1:] | inside[1:, 1:] | inside[1:, :-1])
    q = np.stack([a[ok], d[ok], c[ok], b[ok]], 1).astype('i4'); me = bpy.data.meshes.new(name); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel())
    me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.update(calc_edges=True); me.validate(); return me
