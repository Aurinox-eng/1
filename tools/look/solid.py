"""Плотные куски картинок: где рисунок пуст, видеокарта ничего не закрашивает.   python solid.py src/look
Пишет src/look/solid.json: имя картинки → прямоугольники x, y, ширина, высота подряд (точки картинки)."""
import sys, json, cv2, numpy as np
ROOT = sys.argv[1]
# картинка: сторона клетки сетки, запас вокруг рисунка (бактерия меню шевелится), точек, и слои, которые рисуются вместе с ней (src/look/onePass.ts)
WHAT = {'maps/map1-00': (96, 0), 'maps/map1-01': (96, 0), 'maps/map1-10': (96, 0), 'maps/map1-11': (96, 0), 'maps/map1-glass': (64, 0), 'maps/map1-far': (80, 0), 'menu/titan': (100, 60, 'menu/titan-halo', 'menu/titan-glow')}
def drawn(name):
    im = cv2.imread(f'{ROOT}/{name}.webp', cv2.IMREAD_UNCHANGED); return ((im[:, :, 3] if im.shape[2] == 4 and im[:, :, 3].min() < 255 else im[:, :, :3].max(2)) > 3).astype(np.uint8)
out = {}
for name, (cell, spare, *more) in WHAT.items():
    full = drawn(name)
    for m in more: full |= cv2.resize(drawn(m), full.shape[::-1], interpolation=cv2.INTER_NEAREST)
    if spare: full = cv2.dilate(full, np.ones((spare * 2 + 1, spare * 2 + 1), np.uint8))
    h, w = full.shape; rects, used = [], 0
    for y in range(0, h, cell):
        ch, x = min(cell, h - y), 0; row = [full[y:y + ch, i:i + cell].any() for i in range(0, w, cell)]
        while x < len(row):
            if not row[x]: x += 1; continue
            end = x
            while end < len(row) and row[end]: end += 1
            x0, x1 = x * cell, min(end * cell, w); rects += [x0, y, x1 - x0, ch]; used += (x1 - x0) * ch; x = end
    out[name.split('/')[1]] = rects; print(name, len(rects) // 4, 'кусков,', round(used / w / h * 100), '% площади')
json.dump(out, open(f'{ROOT}/solid.json', 'w'), separators=(',', ':'))
